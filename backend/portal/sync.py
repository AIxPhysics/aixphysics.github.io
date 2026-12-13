"""Optional durable approval archive using one Git commit per review."""
import asyncio
import base64
import json
import logging
import re
import time
from dataclasses import replace
from urllib.error import HTTPError, URLError
from urllib.parse import quote, urlsplit
from urllib.request import Request, urlopen

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from .db import Config, LinkConfig, Member, Submission, SyncJob, audit, write_session

LOGGER = logging.getLogger(__name__)


def has_github_pat(db: Session, settings) -> bool:
    row = db.get(LinkConfig, 1)
    pat = row.github_pat_override if row and row.github_pat_override else settings.github_pat
    return bool(pat)


def enqueue_sync(db, member):
    profile = {**member.profile}
    body = profile.pop("bodyRaw")
    profile["order"] = member.order
    profile["isActive"] = bool(member.is_active)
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
    avatars = sorted({name for name in (
        member.avatar,
        member.alt_avatar,
        *(member.profile.get("extraAvatars") or []),
        *(item["filename"] for item in member.portraits),
    ) if name})
    db.add(SyncJob(member_id=member.id, files={"markdown": files, "avatars": avatars}))


def enqueue_delete_sync(db, member_id: str):
    db.add(SyncJob(
        member_id=member_id,
        files={
            "markdown": {},
            "avatars": [],
            "deletePaths": [f"01-content/members/{member_id}.md"],
        },
    ))


def repo_file_exists(settings, path: str, branch: str) -> bool:
    url = f"https://api.github.com/repos/{settings.github_repo}/contents/{quote(path)}?ref={branch}"
    req = Request(url, headers={
        "Authorization": "Bearer " + settings.github_pat,
        "Accept": "application/vnd.github+json",
        "User-Agent": "ai-physics-portal",
    })
    try:
        with urlopen(req, timeout=8) as resp:
            return resp.status == 200
    except HTTPError as err:
        if err.code == 404:
            return False
        raise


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
    delete_paths = list(job.files.get("deletePaths") or [])
    existing_deletes = [p for p in delete_paths if repo_file_exists(settings, p, branch)]
    markdown_items = dict(job.files.get("markdown") or {})
    avatar_items = [
        fn for fn in (job.files.get("avatars") or [])
        if (settings.storage / "public" / fn).is_file()
    ]
    if not markdown_items and not avatar_items and not existing_deletes:
        with write_session(engine) as db:
            db.get(SyncJob, job.id).committed = True
        return

    head = github(settings, "GET", "ref/heads/" + branch)["object"]["sha"]
    base_tree = github(settings, "GET", "commits/" + head)["tree"]["sha"]
    entries = [{"path": name, "content": text, "type": "blob", "mode": "100644"}
               for name, text in markdown_items.items()]
    for filename in avatar_items:
        data = (settings.storage / "public" / filename).read_bytes()
        blob = github(settings, "POST", "blobs",
                      {"content": base64.b64encode(data).decode(), "encoding": "base64"})
        entries.append({"path": "01-content/members/avatars/" + filename, "type": "blob",
                        "mode": "100644", "sha": blob["sha"]})
    for del_path in existing_deletes:
        entries.append({"path": del_path, "type": "blob", "mode": "100644", "sha": None})

    new_tree = github(settings, "POST", "trees", {"base_tree": base_tree, "tree": entries})["sha"]
    if new_tree != base_tree:
        commit_msg = (
            f"Remove deleted member {job.member_id}"
            if existing_deletes and not markdown_items
            else f"Archive approved member {job.member_id}"
        )
        commit = github(settings, "POST", "commits", {
            "message": commit_msg, "tree": new_tree, "parents": [head]})
        github(settings, "PATCH", "refs/heads/" + branch, {"sha": commit["sha"], "force": False})
    with write_session(engine) as db:
        db.get(SyncJob, job.id).committed = True
        audit(db, clock(), "local", "github.sync_success", job.member_id)


QUICK_TUNNEL_RE = re.compile(r"^https://[a-z0-9-]{4,120}\.trycloudflare\.com$")


def read_auto_tunnel_url(settings) -> str:
    state_file = settings.storage / "tunnel" / "current_url.txt"
    try:
        if not state_file.is_file():
            return ""
        raw = state_file.read_text(encoding="utf-8").strip().rstrip("/")
        return raw if QUICK_TUNNEL_RE.fullmatch(raw) else ""
    except OSError:
        return ""


def reconcile_tunnel_url(engine, settings, clock) -> str | None:
    """检测共享卷中由 cloudflared 重启产生的新临时隧道地址，自动热更新并可选同步至 GitHub。"""
    try:
        (settings.storage / "tunnel").mkdir(parents=True, exist_ok=True)
    except OSError:
        pass
    detected = read_auto_tunnel_url(settings)
    if not detected:
        return None

    changed = False
    now = clock()
    with write_session(engine) as db:
        row = get_or_init_link_config(db, settings)
        # 若管理员已手动绑定自定义固定域名，绝不覆盖
        if row.public_base_override and classify_domain_type(row.public_base_override) == "custom_domain":
            return None
        current_url = (row.public_base_override or settings.public_base or "").rstrip("/")
        if detected != current_url:
            row.public_base_override = detected
            row.updated_at = int(now * 1000)
            audit(db, now, "local", "tunnel.auto_healed", detected, "auto-healer")
            changed = True

    if changed:
        eff = effective_settings(engine, settings)
        if eff.github_pat:
            try:
                push_api_url_to_github(engine, settings, clock(), "local", "auto-healer")
            except Exception as exc:
                LOGGER.warning("自动推送新隧道地址至 GitHub 失败，稍后重试（%s）", type(exc).__name__)
        return detected
    return None


async def sync_loop(engine, settings, clock, stopped):
    from .tunnel_retry import retry_pending_tunnel

    next_retry = 0.0
    while not stopped.is_set():
        try:
            await asyncio.to_thread(reconcile_tunnel_url, engine, settings, clock)
            if time.monotonic() >= next_retry:
                next_retry = time.monotonic() + 120
                await asyncio.to_thread(retry_pending_tunnel, engine, settings, clock)
            eff = effective_settings(engine, settings)
            if eff.github_pat:
                await asyncio.to_thread(run_one, engine, eff, clock)
        except (OSError, ValueError, KeyError) as error:
            LOGGER.warning("后台同步巡检异常，稍后重试（%s）", type(error).__name__)
        try:
            await asyncio.wait_for(stopped.wait(), timeout=20)
        except TimeoutError:
            continue


def get_or_init_link_config(db: Session, settings):
    row = db.get(LinkConfig, 1)
    if row is None:
        row = LinkConfig(
            id=1,
            public_base_override="",
            frontend_portal_url="https://aixphysics.github.io/",
            github_pat_override="",
            updated_at=0,
        )
        db.add(row)
        db.flush()
    return row


def effective_settings(engine, settings):
    with Session(engine) as db:
        row = db.get(LinkConfig, 1)
        if not row:
            return settings
        pub = row.public_base_override.rstrip("/") if row.public_base_override else settings.public_base
        pat = row.github_pat_override if row.github_pat_override else settings.github_pat
        return replace(settings, public_base=pub, github_pat=pat)


def classify_domain_type(url: str) -> str:
    if not url:
        return "unconfigured"
    host = (urlsplit(url).hostname or "").lower()
    if any(host.endswith(suffix) for suffix in (".trycloudflare.com", ".ngrok-free.app", ".ngrok.io", ".loca.lt")):
        return "quick_tunnel"
    if host in {"localhost", "127.0.0.1"} or host.startswith(("10.", "192.168.", "172.")):
        return "lan_only"
    return "custom_domain"


def probe_url_json(url: str, headers: dict | None = None, timeout: float = 3.5):
    t0 = time.perf_counter()
    req = Request(url, headers={"User-Agent": "ai-physics-link-monitor/1.0", **(headers or {})})
    with urlopen(req, timeout=timeout) as resp:
        raw = resp.read().decode("utf-8", errors="replace")
        ms = int((time.perf_counter() - t0) * 1000)
        return resp.status, json.loads(raw), ms


def fetch_frontend_configured_api(settings, pat: str) -> tuple[str | None, str]:
    """读取 GitHub 仓库 main 分支 01-content/site.json 中当前配置的 apiBaseUrl"""
    branch = quote(settings.github_branch, safe="/")
    if pat:
        try:
            api_url = f"https://api.github.com/repos/{settings.github_repo}/contents/01-content/site.json?ref={branch}"
            _, data, _ = probe_url_json(api_url, {
                "Authorization": f"Bearer {pat}",
                "Accept": "application/vnd.github+json",
            })
            content = base64.b64decode(data["content"]).decode("utf-8")
            parsed = json.loads(content)
            return str(parsed.get("apiBaseUrl", "")).strip().rstrip("/"), "github_api"
        except Exception:
            pass
    try:
        raw_url = f"https://raw.githubusercontent.com/{settings.github_repo}/{branch}/01-content/site.json?t={int(time.time())}"
        _, parsed, _ = probe_url_json(raw_url)
        return str(parsed.get("apiBaseUrl", "")).strip().rstrip("/"), "github_raw"
    except Exception as exc:
        return None, f"unreachable ({type(exc).__name__})"


def inspect_link_status(engine, settings, probe: bool = True) -> dict:
    reconcile_tunnel_url(engine, settings, time.time)
    auto_tunnel_url = read_auto_tunnel_url(settings)
    with Session(engine) as db:
        row = db.get(LinkConfig, 1)
        pub_override = row.public_base_override if row else ""
        portal_url = row.frontend_portal_url if (row and row.frontend_portal_url) else "https://aixphysics.github.io/"
        pat_override = row.github_pat_override if row else ""
        pending_subs = db.scalar(select(func.count()).select_from(Submission).where(Submission.status == "pending")) or 0
        active_members = db.scalar(select(func.count()).select_from(Member).where(Member.is_active)) or 0
        inactive_members = db.scalar(select(func.count()).select_from(Member).where(~Member.is_active)) or 0
        pending_sync = db.scalar(select(func.count()).select_from(SyncJob).where(~SyncJob.committed)) or 0
        cfg = db.get(Config, 1)
        updated_at = cfg.updated_at if cfg else 0

    backend_url = (pub_override or settings.public_base or "").rstrip("/")
    pat = pat_override or settings.github_pat
    domain_type = classify_domain_type(backend_url)

    backend_health = {"checked": False, "ok": False, "latencyMs": None, "error": ""}
    frontend_api_url = None
    frontend_source = "skipped"

    if probe:
        if backend_url:
            backend_health["checked"] = True
            try:
                code, body, ms = probe_url_json(f"{backend_url}/api/v1/health")
                backend_health["ok"] = (code == 200 and body.get("status") == "ok")
                backend_health["latencyMs"] = ms
            except (HTTPError, URLError, TimeoutError, OSError, ValueError) as exc:
                backend_health["ok"] = False
                backend_health["error"] = f"{type(exc).__name__}: {exc}"

        frontend_api_url, frontend_source = fetch_frontend_configured_api(settings, pat)

    if not backend_url:
        sync_state = "unconfigured"
        diagnosis = "尚未配置后端公网访问地址，当前仅限 ZeroTier 内网访问。"
    elif probe and not backend_health["ok"]:
        sync_state = "tunnel_down"
        diagnosis = "当前后端公网地址无法连通！若重启过 cloudflared 临时隧道导致域名变化，请填入新隧道地址或绑定固定域名。"
    elif probe and frontend_api_url is not None and frontend_api_url != backend_url:
        sync_state = "mismatch"
        diagnosis = f"前后端地址不一致！前端门户当前指向「{frontend_api_url or '空'}」，而后端地址为「{backend_url}」，请立即同步更新前端。"
    elif probe and backend_health["ok"] and frontend_api_url == backend_url:
        sync_state = "synced"
        diagnosis = (
            "前后端地址一致且公网通信正常（当前为临时随机隧道，重启隧道容器可能改变域名；绑定固定域名后可永久不变）。"
            if domain_type == "quick_tunnel"
            else "前后端已绑定一致且公网通信正常。"
        )
    else:
        sync_state = "unknown"
        diagnosis = "已加载本地配置，点击「立即检测链路」可实时核验公网连通与前端对齐状态。"

    return {
        "syncState": sync_state,
        "diagnosis": diagnosis,
        "domainType": domain_type,
        "backendPublicUrl": backend_url,
        "autoTunnelDetectedUrl": auto_tunnel_url,
        "publicBaseOverride": pub_override,
        "envPublicBaseUrl": settings.public_base,
        "backendHealth": backend_health,
        "frontendPortalUrl": portal_url,
        "frontendConfiguredApiUrl": frontend_api_url,
        "frontendReadSource": frontend_source,
        "githubRepo": settings.github_repo,
        "githubBranch": settings.github_branch,
        "githubPatConfigured": bool(pat),
        "stats": {
            "pendingSubmissions": pending_subs,
            "activeMembers": active_members,
            "inactiveMembers": inactive_members,
            "pendingSyncJobs": pending_sync,
            "updatedAt": updated_at,
        },
    }


def push_api_url_to_github(engine, settings, now, ip: str, actor: str) -> dict:
    eff = effective_settings(engine, settings)
    if not eff.public_base:
        raise ValueError("请先配置有效的后端公网地址（PUBLIC_BASE_URL）再执行同步")
    if not eff.github_pat:
        raise ValueError("尚未配置 GitHub Personal Access Token，请先在下方保存具有仓库 Contents 写权限的 Token")

    branch = quote(eff.github_branch, safe="/")
    head = github(eff, "GET", "ref/heads/" + branch)["object"]["sha"]
    commit_info = github(eff, "GET", "commits/" + head)
    base_tree = commit_info["tree"]["sha"]

    # Read the exact revision used as the parent of the non-forced update.
    contents_url = f"https://api.github.com/repos/{eff.github_repo}/contents/01-content/site.json?ref={head}"
    _, file_meta, _ = probe_url_json(contents_url, {
        "Authorization": f"Bearer {eff.github_pat}",
        "Accept": "application/vnd.github+json",
    })
    site_obj = json.loads(base64.b64decode(file_meta["content"]).decode("utf-8"))
    old_url = site_obj.get("apiBaseUrl", "")
    automatic = actor in {"auto-healer", "tunnel-retry"}
    if automatic and old_url and not QUICK_TUNNEL_RE.fullmatch(old_url.rstrip("/")):
        raise ValueError("自动同步不能覆盖前端手动配置的固定域名")
    site_obj["apiBaseUrl"] = eff.public_base
    new_text = json.dumps(site_obj, ensure_ascii=False, indent=2) + "\n"

    new_tree = github(eff, "POST", "trees", {
        "base_tree": base_tree,
        "tree": [{"path": "01-content/site.json", "content": new_text, "type": "blob", "mode": "100644"}],
    })["sha"]

    commit_sha = head
    if new_tree != base_tree:
        new_commit = github(eff, "POST", "commits", {
            "message": f"chore(sync): update frontend apiBaseUrl to {eff.public_base}",
            "tree": new_tree,
            "parents": [head],
        })
        commit_sha = new_commit["sha"]
        if automatic and (read_auto_tunnel_url(settings) != eff.public_base
                          or effective_settings(engine, settings).public_base != eff.public_base):
            raise ValueError("隧道地址已变化，跳过旧地址的发布")
        github(eff, "PATCH", "refs/heads/" + branch, {"sha": commit_sha, "force": False})

    with write_session(engine) as db:
        audit(db, now, ip, "github.frontend_url_synced", eff.public_base, actor)

    return {
        "status": "synced",
        "oldApiBaseUrl": old_url,
        "newApiBaseUrl": eff.public_base,
        "commitSha": commit_sha,
        "changed": new_tree != base_tree,
    }
