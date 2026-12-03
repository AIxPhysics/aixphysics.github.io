"""Optional durable approval archive using one Git commit per review."""
import asyncio
import base64
import json
import logging
from urllib.parse import quote
from urllib.request import Request, urlopen

from sqlalchemy import select
from sqlalchemy.orm import Session

from .db import SyncJob, audit, write_session

LOGGER = logging.getLogger(__name__)


def enqueue_sync(db, member):
    profile = {**member.profile}
    body = profile.pop("bodyRaw")
    profile["order"] = member.order
    profile["avatar"] = member.avatar or ""
    profile["altAvatar"] = member.alt_avatar or ""
    profile["portraits"] = [f'{item["label"]}|{item["filename"]}' for item in member.portraits]
    lines = ["---"]
    for key, value in profile.items():
        if isinstance(value, list):
            if value:
                lines.append(f"{key}:")
                lines.extend("  - " + json.dumps(item, ensure_ascii=False) for item in value)
        else:
            lines.append(f"{key}: {json.dumps(value, ensure_ascii=False)}")
    files = {f"01-content/members/{member.id}.md": "\n".join([*lines, "---", "", body, ""])}
    avatars = sorted({name for name in (member.avatar, member.alt_avatar,
                                        *(item["filename"] for item in member.portraits)) if name})
    db.add(SyncJob(member_id=member.id, files={"markdown": files, "avatars": avatars}))


def github(settings, method, path, data=None):
    request = Request("https://api.github.com/repos/" + settings.github_repo + "/git/" + path,
                      method=method, data=json.dumps(data).encode() if data is not None else None,
                      headers={"Authorization": "Bearer " + settings.github_pat,
                               "Content-Type": "application/json",
                               "Accept": "application/vnd.github+json",
                               "User-Agent": "ai-physics-portal"})
    with urlopen(request, timeout=8) as response:
        return json.load(response)


def run_one(engine, settings, clock):
    with Session(engine) as db:
        job = db.scalar(select(SyncJob).where(~SyncJob.committed).order_by(SyncJob.id).limit(1))
    if job is None:
        return
    branch = quote(settings.github_branch, safe="/")
    head = github(settings, "GET", "ref/heads/" + branch)["object"]["sha"]
    base_tree = github(settings, "GET", "commits/" + head)["tree"]["sha"]
    entries = [{"path": name, "content": text, "type": "blob", "mode": "100644"}
               for name, text in job.files["markdown"].items()]
    for filename in job.files["avatars"]:
        data = (settings.storage / "public" / filename).read_bytes()
        blob = github(settings, "POST", "blobs",
                      {"content": base64.b64encode(data).decode(), "encoding": "base64"})
        entries.append({"path": "01-content/members/avatars/" + filename, "type": "blob",
                        "mode": "100644", "sha": blob["sha"]})
    new_tree = github(settings, "POST", "trees", {"base_tree": base_tree, "tree": entries})["sha"]
    if new_tree != base_tree:
        commit = github(settings, "POST", "commits", {
            "message": f"Archive approved member {job.member_id}", "tree": new_tree, "parents": [head]})
        github(settings, "PATCH", "refs/heads/" + branch, {"sha": commit["sha"], "force": False})
    with write_session(engine) as db:
        db.get(SyncJob, job.id).committed = True
        audit(db, clock(), "local", "github.sync_success", job.member_id)


async def sync_loop(engine, settings, clock, stopped):
    while not stopped.is_set():
        try:
            await asyncio.to_thread(run_one, engine, settings, clock)
        except (OSError, ValueError, KeyError) as error:
            LOGGER.warning("GitHub 归档失败，稍后重试（%s）", type(error).__name__)
        try:
            await asyncio.wait_for(stopped.wait(), timeout=30)
        except TimeoutError:
            continue
