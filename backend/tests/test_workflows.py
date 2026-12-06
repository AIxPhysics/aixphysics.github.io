import io
import json
import re
from dataclasses import replace
from pathlib import Path

import pytest
from fastapi.testclient import TestClient
from PIL import Image
from sqlalchemy import select, text
from sqlalchemy.orm import Session

from portal import sync
from portal.db import SyncJob

from portal.main import create_app

from .conftest import ADMIN, PROFILE, challenge, login, submit


def picture(fmt="JPEG", color="blue"):
    stream = io.BytesIO()
    image = Image.new("RGB", (1920, 1200), color)
    exif = Image.Exif()
    exif[315] = "not-for-publication"
    image.save(stream, format=fmt, exif=exif)
    return stream.getvalue()


def assert_clean(payload, fmt):
    with Image.open(io.BytesIO(payload)) as image:
        image.load()
        assert image.format == fmt and max(image.size) == 1024
        assert not image.getexif()
        assert b"not-for-publication" not in payload


@pytest.mark.parametrize("fmt", ["JPEG", "PNG", "WEBP"])
def test_uploaded_image_is_fully_reencoded(client, settings, fmt):
    response = submit(client, file=("fake-extension.txt", picture(fmt) + b"trailing marker", "text/plain"))
    assert response.status_code == 201, response.text
    files = list((settings.storage / "pending").iterdir())
    assert len(files) == 1 and re.fullmatch(r"[0-9a-f-]{36}\.(jpg|png|webp)", files[0].name)
    data = files[0].read_bytes()
    assert_clean(data, fmt)
    assert b"trailing marker" not in data
    assert client.get("/api/v1/files/public/" + files[0].name).status_code == 404


@pytest.mark.parametrize("payload,status", [
    (b"<svg xmlns='http://www.w3.org/2000/svg'/>", 422),
    (b"\xff\xd8\xffinvalid-compressed-image", 422),
    (b"\x89PNG\r\n\x1a\n" + b"x" * (5 * 1024 * 1024), 413),
])
def test_rejects_spoofed_truncated_and_oversized_images(client, settings, payload, status):
    response = submit(client, file=("fake.jpg", payload, "image/jpeg"))
    assert response.status_code == status, response.text
    assert response.json()["code"] == "VALIDATION_ERROR"
    assert list((settings.storage / "pending").iterdir()) == []


def test_pending_edit_replace_approve_and_publish(client, settings):
    submitted = submit(client, {"bodyRaw": "<script>alert(1)</script>\n\n[不安全](javascript:alert(1))"},
                       ("orig.jpg", picture(), "image/jpeg"))
    assert submitted.status_code == 201, submitted.text
    identifier = submitted.json()["submissionId"]
    route = ADMIN + "/submissions/" + identifier
    assert client.get(route + "/avatar").status_code == 401
    before = client.get("/api/v1/public/members")
    assert before.json()["members"] == []
    assert login(client).status_code == 200
    pending = client.get(ADMIN + "/submissions").json()["submissions"]
    assert pending[0]["avatarUrl"] == route + "/avatar"
    assert_clean(client.get(route + "/avatar").content, "JPEG")
    assert client.put(route, json={"name": "编辑后的成员", "order": 10, "role": "copi"}).status_code == 200
    replacement = client.post(route + "/avatar", files={"avatarFile": ("new.png", picture("PNG"), "image/png")})
    assert replacement.status_code == 200, replacement.text
    assert len(list((settings.storage / "pending").iterdir())) == 1
    approval = client.post(route + "/approve")
    assert approval.status_code == 200, approval.text
    assert client.post(route + "/approve").json() == approval.json()
    assert client.post(route + "/reject").status_code == 409
    assert list((settings.storage / "pending").iterdir()) == []
    assert client.get(route + "/avatar").status_code == 404
    after = client.get("/api/v1/public/members", headers={"If-None-Match": before.headers["etag"]})
    assert after.status_code == 200
    assert after.json()["updatedAt"] > before.json()["updatedAt"]
    [member] = after.json()["members"]
    assert member["id"] == approval.json()["memberId"]
    assert member["name"] == "编辑后的成员" and member["order"] == 10 and member["role"] == "copi"
    assert "&lt;script&gt;" in member["bodyHtml"] and 'href="javascript:' not in member["bodyHtml"]
    assert member["avatarUrl"].startswith("https://public.example/api/v1/files/public/")
    assert_clean(client.get(member["avatarUrl"].removeprefix("https://public.example")).content, "PNG")
    [done] = client.get(ADMIN + "/submissions?status=approved").json()["submissions"]
    assert done["memberId"] == member["id"] and done["reviewedAt"]


def test_reject_cleans_pending_file(client, settings):
    identifier = submit(client, file=("one.jpg", picture(), "image/jpeg")).json()["submissionId"]
    assert login(client).status_code == 200
    route = ADMIN + "/submissions/" + identifier
    assert client.post(route + "/reject").json()["status"] == "rejected"
    assert client.post(route + "/reject").json()["status"] == "rejected"
    assert client.post(route + "/approve").status_code == 409
    assert list((settings.storage / "pending").iterdir()) == []
    assert client.get("/api/v1/public/members").json()["members"] == []
    assert client.get(ADMIN + "/submissions?status=all").json()["submissions"][0]["status"] == "rejected"


def test_member_crud_update_submission_sort_and_switch(client):
    assert login(client).status_code == 200
    members = ADMIN + "/members"
    for identifier, order in [("zulu", 1), ("alpha", 1), ("first", 0)]:
        assert client.post(members, json={**PROFILE, "id": identifier, "order": order}).status_code == 201
    assert client.post(members, json={**PROFILE, "id": "pi-boss", "role": "pi", "order": -10}).status_code == 201
    assert submit(client, {"targetMemberId": "pi-boss", "name": "越权修改"}).status_code == 403
    assert client.delete(members + "/pi-boss").status_code == 204
    target = submit(client, {"targetMemberId": "zulu", "name": "更新", "bodyRaw": "### 最新发表\n- 新增顶会论文 1 篇"})
    assert target.status_code == 201, target.text
    assert submit(client, {"role": "pi"}).status_code == 422
    assert submit(client, {"targetMemberId": "missing"}).status_code == 404
    result = client.post(ADMIN + "/submissions/" + target.json()["submissionId"] + "/approve")
    assert result.json()["memberId"] == "zulu"
    pub_rows = client.get("/api/v1/public/members").json()["members"]
    current = [member["id"] for member in pub_rows]
    assert current == ["first", "alpha", "zulu"]
    assert pub_rows[2]["bodyRaw"] == "### 最新发表\n- 新增顶会论文 1 篇"
    assert client.put(members + "/zulu", json={"isActive": False}).status_code == 200
    assert [member["id"] for member in client.get("/api/v1/public/members").json()["members"]] == ["first", "alpha"]
    assert client.put(members + "/zulu", json={"isActive": True, "order": -1}).status_code == 200
    assert client.get("/api/v1/public/members").json()["members"][0]["name"] == "更新"
    assert client.delete(members + "/zulu").status_code == 204
    assert len(client.get(members).json()["members"]) == 2


def test_settings_update_password_revokes_sessions_and_invite_rotates(client):
    assert login(client).status_code == 200
    assert client.put(ADMIN + "/settings/invite-code", json={"inviteCode": "rotated-invite"}).status_code == 200
    assert submit(client).json()["code"] == "INVALID_INVITE_CODE"
    assert submit(client, {"inviteCode": "rotated-invite"}).status_code == 201
    stale = client.cookies.get("portal_session")
    assert client.put(ADMIN + "/settings/password", json={
        "currentPassword": "wrong", "newPassword": "brand-new-password"}).status_code == 401
    assert client.put(ADMIN + "/settings/password", json={
        "currentPassword": "test-password-2026", "newPassword": "brand-new-password"}).status_code == 200
    assert client.get(ADMIN + "/settings", headers={"Authorization": "Bearer " + stale}).status_code == 401
    assert login(client).status_code == 401
    assert login(client, "brand-new-password").status_code == 200


def test_admin_multipart_avatar_and_deactivation(client):
    assert login(client).status_code == 200
    created = client.post(ADMIN + "/members", files={
        "profile": (None, json.dumps({**PROFILE, "id": "portrait"})),
        "avatarFile": ("portrait.jpg", picture(), "image/jpeg"),
    })
    assert created.status_code == 201, created.text
    filename = created.json()["avatar"]
    assert client.get("/api/v1/files/public/" + filename).status_code == 200
    assert client.put(ADMIN + "/members/portrait", json={"isActive": False}).status_code == 200
    assert client.get("/api/v1/files/public/" + filename).status_code == 404
    assert client.get(ADMIN + "/media/" + filename).status_code == 200


def test_optional_github_archive_uses_one_commit(client, app, settings, now, monkeypatch):
    agreed = replace(settings, github_pat="test-only")
    app.state.settings = agreed
    identifier = submit(client, file=("avatar.jpg", picture(), "image/jpeg")).json()["submissionId"]
    assert login(client).status_code == 200
    approval = client.post(ADMIN + "/submissions/" + identifier + "/approve")
    assert approval.status_code == 200
    member_id = approval.json()["memberId"]
    calls = []
    replies = iter([{"object": {"sha": "head"}}, {"tree": {"sha": "base-tree"}},
                    {"sha": "image"}, {"sha": "new-tree"}, {"sha": "new-commit"}, {}])

    def github(_settings, method, path, data=None):
        calls.append((method, path, data))
        return next(replies)

    monkeypatch.setattr(sync, "github", github)
    sync.run_one(app.state.engine, agreed, lambda: now[0])
    assert [path for _, path, _ in calls] == [
        "ref/heads/main", "commits/head", "blobs", "trees", "commits", "refs/heads/main"]
    assert [entry["path"] for entry in calls[3][2]["tree"]][0] == f"01-content/members/{member_id}.md"
    assert calls[3][2]["tree"][1]["path"].startswith("01-content/members/avatars/")
    assert calls[-1][2] == {"sha": "new-commit", "force": False}
    with Session(app.state.engine) as db:
        assert db.scalar(select(SyncJob)).committed


def test_seed_import_original_data_and_wal(settings):
    seed = Path(__file__).resolve().parents[2] / "01-content" / "members"
    originals = {file: file.read_bytes() for file in seed.rglob("*") if file.is_file()}
    app = create_app(replace(settings, seed=seed))
    with TestClient(app, client=("127.0.0.1", 45000)) as client:
        members = client.get("/api/v1/public/members").json()["members"]
        assert len(members) >= 3
        initial_count = len(members)
        pi, yang, ge = members[:3]
        assert [row["name"] for row in (pi, yang, ge)] == ["姜文", "杨泽芊", "葛江诚"]
        assert yang["email"] == "zeqianyang1997@163.com"
        assert ge["email"] == "gejc04@outlook.com"
        assert pi["portraitVariants"] == [] and pi["avatarUrl"].endswith("jiang-wen-editorial.jpg")
        assert yang["altAvatarUrl"].endswith("yang-zeqian-candid.jpg")
        for row in (pi, yang, ge):
            avatar = row["avatarUrl"].removeprefix("https://public.example")
            assert client.get(avatar).status_code == 200
        assert login(client).status_code == 200
        assert client.delete(ADMIN + "/members/" + pi["id"]).status_code == 204
        with app.state.engine.connect() as connection:
            assert connection.execute(text("PRAGMA journal_mode")).scalar() == "wal"
    with TestClient(app, client=("127.0.0.1", 45000)) as client:
        assert len(client.get("/api/v1/public/members").json()["members"]) == initial_count - 1
    assert all(path.read_bytes() == data for path, data in originals.items())


def test_link_status_override_and_frontend_github_sync(client, monkeypatch):
    import base64

    assert login(client).status_code == 200
    created = client.post(ADMIN + "/members", files={
        "profile": (None, json.dumps({**PROFILE, "id": "link-check"})),
        "avatarFile": ("portrait.jpg", picture(), "image/jpeg"),
    })
    assert created.status_code == 201

    # 默认 probe=false 本地快速统计
    fast = client.get(ADMIN + "/link-status?probe=false").json()
    assert fast["backendPublicUrl"] == "https://public.example"
    assert fast["stats"]["activeMembers"] == 1

    # 非法带路径 URL 校验拦截
    assert client.put(ADMIN + "/link-config", json={
        "publicBaseUrl": "https://api.fixed-domain.cn/subpath",
        "frontendPortalUrl": "https://mrjq-huang.github.io/AI-Physics-homepage/",
    }).status_code == 422

    # 模拟探测：先返回旧隧道导致 mismatch，随后一键推送同步至 GitHub
    remote_site = {"brand": "AI × PHYSICS", "apiBaseUrl": "https://old-random.trycloudflare.com"}

    def fake_probe(url, headers=None, timeout=3.5):
        if url.endswith("/api/v1/health"):
            return 200, {"status": "ok"}, 18
        if "contents/01-content/site.json" in url or "raw.githubusercontent.com" in url:
            if "api.github.com" in url:
                encoded = base64.b64encode(json.dumps(remote_site).encode("utf-8")).decode("ascii")
                return 200, {"content": encoded}, 25
            return 200, remote_site, 22
        raise AssertionError(f"unexpected url: {url}")

    monkeypatch.setattr(sync, "probe_url_json", fake_probe)

    updated_cfg = client.put(ADMIN + "/link-config", json={
        "publicBaseUrl": "https://api.fixed-domain.cn",
        "frontendPortalUrl": "https://mrjq-huang.github.io/AI-Physics-homepage/",
        "githubPat": "ghp_test_token_123",
    })
    assert updated_cfg.status_code == 200
    report = updated_cfg.json()
    assert report["syncState"] == "mismatch"
    assert report["domainType"] == "custom_domain"
    assert report["githubPatConfigured"] is True

    # 验证公开成员接口的头像域名已热更新，无需重启服务
    pub_members = client.get("/api/v1/public/members").json()["members"]
    assert pub_members[0]["avatarUrl"].startswith("https://api.fixed-domain.cn/api/v1/files/public/")

    # 验证一键将新后端地址推送至前端 GitHub 仓库 site.json
    git_calls = []
    git_replies = iter([
        {"object": {"sha": "head-sha"}},
        {"tree": {"sha": "tree-sha"}},
        {"sha": "new-tree-sha"},
        {"sha": "commit-999"},
        {},
    ])

    def fake_github(_settings, method, path, data=None):
        git_calls.append((method, path, data))
        return next(git_replies)

    monkeypatch.setattr(sync, "github", fake_github)
    sync_resp = client.post(ADMIN + "/link-sync-frontend")
    assert sync_resp.status_code == 200, sync_resp.text
    sync_body = sync_resp.json()
    assert sync_body["changed"] is True
    assert sync_body["newApiBaseUrl"] == "https://api.fixed-domain.cn"
    pushed_json = json.loads(git_calls[2][2]["tree"][0]["content"])
    assert pushed_json["apiBaseUrl"] == "https://api.fixed-domain.cn"
    remote_site["apiBaseUrl"] = "https://api.fixed-domain.cn"

    after_sync = client.get(ADMIN + "/link-status?probe=true").json()
    assert after_sync["syncState"] == "synced"


def test_tunnel_auto_heal_and_offline_emergency_import(client, app, settings, now, monkeypatch):
    import base64

    # 1. 验证离线应急档案包导入权限与完整入库、剥离 EXIF、审批上线闭环
    assert client.post(ADMIN + "/submissions/import-offline").status_code == 401
    assert login(client).status_code == 200

    imported = client.post(
        ADMIN + "/submissions/import-offline",
        files={
            "profile": (None, json.dumps({**PROFILE, "name": "离线保底同学", "nameEn": "Offline Scholar"})),
            "avatarFile": ("offline.jpg", picture(), "image/jpeg"),
        },
    )
    assert imported.status_code == 201, imported.text
    sub_id = imported.json()["id"]
    assert imported.json()["name"] == "离线保底同学"
    assert_clean(client.get(f"{ADMIN}/submissions/{sub_id}/avatar").content, "JPEG")

    approved = client.post(f"{ADMIN}/submissions/{sub_id}/approve")
    assert approved.status_code == 200
    public_list = client.get("/api/v1/public/members").json()["members"]
    assert [m["name"] for m in public_list] == ["离线保底同学"]

    # 2. 验证隧道容器重启写入新临时域名后，后端自动自愈并同步至 GitHub
    remote_site = {"brand": "AI × PHYSICS", "apiBaseUrl": "https://old-dead.trycloudflare.com"}

    def fake_probe(url, headers=None, timeout=3.5):
        if "contents/01-content/site.json" in url:
            encoded = base64.b64encode(json.dumps(remote_site).encode("utf-8")).decode("ascii")
            return 200, {"content": encoded}, 15
        return 200, {"status": "ok"}, 12

    git_calls = []
    git_replies = iter([
        {"object": {"sha": "h1"}},
        {"tree": {"sha": "t1"}},
        {"sha": "t2"},
        {"sha": "c2"},
        {},
    ])

    monkeypatch.setattr(sync, "probe_url_json", fake_probe)
    monkeypatch.setattr(sync, "github", lambda _s, m, p, d=None: (git_calls.append((m, p, d)), next(git_replies))[1])

    # 先配置 PAT 且保持临时隧道模式
    assert client.put(ADMIN + "/link-config", json={
        "publicBaseUrl": "https://old-dead.trycloudflare.com",
        "frontendPortalUrl": "https://mrjq-huang.github.io/AI-Physics-homepage/",
        "githubPat": "ghp_auto_heal_pat",
    }).status_code == 200

    tunnel_dir = settings.storage / "tunnel"
    tunnel_dir.mkdir(parents=True, exist_ok=True)
    new_tunnel = "https://fresh-auto-healed-tunnel.trycloudflare.com"
    (tunnel_dir / "current_url.txt").write_text(new_tunnel + "\n", encoding="utf-8")

    healed = sync.reconcile_tunnel_url(app.state.engine, settings, lambda: now[0])
    assert healed == new_tunnel
    assert json.loads(git_calls[2][2]["tree"][0]["content"])["apiBaseUrl"] == new_tunnel

    # 公开成员头像 URL 已自动切换至自愈后的新隧道域名
    refreshed_member = client.get("/api/v1/public/members").json()["members"][0]
    assert refreshed_member["avatarUrl"].startswith(new_tunnel + "/api/v1/files/public/")

    # 3. 若管理员已锁定自定义固定域名，临时隧道文件绝不会覆盖固定域名
    assert client.put(ADMIN + "/link-config", json={
        "publicBaseUrl": "https://api.permanent-lab.cn",
        "frontendPortalUrl": "https://mrjq-huang.github.io/AI-Physics-homepage/",
    }).status_code == 200
    (tunnel_dir / "current_url.txt").write_text("https://another-random-url.trycloudflare.com\n", encoding="utf-8")
    assert sync.reconcile_tunnel_url(app.state.engine, settings, lambda: now[0]) is None
    assert client.get(ADMIN + "/link-status?probe=false").json()["backendPublicUrl"] == "https://api.permanent-lab.cn"


def test_multi_lifestyle_photos_submit_preview_approve_and_update(client):
    # 1. 提交 1 张封面正照 + 3 张生活照
    cap1 = challenge(client)
    resp1 = client.post(
        "/api/v1/submissions",
        data={**PROFILE, "inviteCode": "test-invite-2026", **cap1},
        files=[
            ("avatarFile", ("cover.jpg", picture("JPEG", "navy"), "image/jpeg")),
            ("extraAvatarFiles", ("life1.jpg", picture("JPEG", "green"), "image/jpeg")),
            ("extraAvatarFiles", ("life2.png", picture("PNG", "orange"), "image/png")),
            ("extraAvatarFiles", ("life3.webp", picture("WEBP", "purple"), "image/webp")),
        ],
    )
    assert resp1.status_code == 201, resp1.text
    sub1_id = resp1.json()["submissionId"]

    assert login(client).status_code == 200
    [pending_view] = client.get(ADMIN + "/submissions").json()["submissions"]
    assert len(pending_view["extraAvatarUrls"]) == 3
    assert_clean(client.get(pending_view["extraAvatarUrls"][0]).content, "JPEG")
    assert_clean(client.get(pending_view["extraAvatarUrls"][1]).content, "PNG")
    assert_clean(client.get(pending_view["extraAvatarUrls"][2]).content, "WEBP")

    # 2. 审批通过后检查公开接口返回全部 3 张生活照，且图片均对外可访问
    approved1 = client.post(f"{ADMIN}/submissions/{sub1_id}/approve")
    assert approved1.status_code == 200
    member_id = approved1.json()["memberId"]
    [pub_member] = client.get("/api/v1/public/members").json()["members"]
    assert len(pub_member["extraAvatarUrls"]) == 3
    assert pub_member["altAvatarUrl"] == pub_member["extraAvatarUrls"][0]
    for extra_url in pub_member["extraAvatarUrls"]:
        rel = extra_url.removeprefix("https://public.example")
        assert client.get(rel).status_code == 200

    # 下线隐藏后生活照同样被拦截返回 404
    assert client.put(f"{ADMIN}/members/{member_id}", json={"isActive": False}).status_code == 200
    assert client.get(pub_member["extraAvatarUrls"][0].removeprefix("https://public.example")).status_code == 404
    assert client.put(f"{ADMIN}/members/{member_id}", json={"isActive": True}).status_code == 200

    # 3. 在原有基础上修改：保留前 2 张生活照 + 新增 1 张生活照（不重新传封面则保留原封面）
    kept_two = pub_member["extraAvatarUrls"][:2]
    cap2 = challenge(client)
    resp2 = client.post(
        "/api/v1/submissions",
        data={
            **PROFILE,
            "name": "多图更新同学",
            "targetMemberId": member_id,
            "keepExtraAvatars": json.dumps(kept_two),
            "inviteCode": "test-invite-2026",
            **cap2,
        },
        files=[
            ("extraAvatarFiles", ("life4.jpg", picture("JPEG", "teal"), "image/jpeg")),
        ],
    )
    assert resp2.status_code == 201, resp2.text
    sub2_id = resp2.json()["submissionId"]
    assert client.post(f"{ADMIN}/submissions/{sub2_id}/approve").status_code == 200

    [updated_pub] = client.get("/api/v1/public/members").json()["members"]
    assert updated_pub["name"] == "多图更新同学"
    assert updated_pub["avatarUrl"] == pub_member["avatarUrl"]
    assert len(updated_pub["extraAvatarUrls"]) == 3
    assert updated_pub["extraAvatarUrls"][:2] == kept_two
    assert updated_pub["extraAvatarUrls"][2] != pub_member["extraAvatarUrls"][2]


def test_member_toggle_edit_and_delete_sync_to_github(client, app, settings, now, monkeypatch):
    agreed = replace(settings, github_pat="pat-sync-lifecycle")
    app.state.settings = agreed
    assert login(client).status_code == 200

    # 1. 管理员新增成员 -> 入队第 1 条 SyncJob (isActive: true)
    created = client.post(
        f"{ADMIN}/members",
        json={**PROFILE, "id": "lifecycle-student", "name": "上下架测试同学", "order": 15},
    )
    assert created.status_code == 201

    # 2. 管理员拨开关点击下架 (isActive: False) -> 入队第 2 条 SyncJob (isActive: false)
    offlined = client.put(f"{ADMIN}/members/lifecycle-student", json={"isActive": False})
    assert offlined.status_code == 200

    # 3. 管理员重新上架并调整排序 -> 入队第 3 条 SyncJob (isActive: true, order: 8)
    relived = client.put(f"{ADMIN}/members/lifecycle-student", json={"isActive": True, "order": 8})
    assert relived.status_code == 200

    # 4. 管理员删除成员 -> 入队第 4 条删除 SyncJob (deletePaths)
    deleted = client.delete(f"{ADMIN}/members/lifecycle-student")
    assert deleted.status_code == 204

    pushed_trees = []

    def fake_github(_settings, method, path, data=None):
        if method == "GET" and path.startswith("ref/heads/"):
            return {"object": {"sha": "head-1"}}
        if method == "GET" and path.startswith("commits/"):
            return {"tree": {"sha": "base-1"}}
        if method == "POST" and path == "trees":
            pushed_trees.append(data["tree"])
            return {"sha": f"tree-{len(pushed_trees)}"}
        if method == "POST" and path == "commits":
            return {"sha": f"commit-{len(pushed_trees)}"}
        return {}

    monkeypatch.setattr(sync, "github", fake_github)
    monkeypatch.setattr(sync, "repo_file_exists", lambda _s, _p, _b: True)

    for _ in range(4):
        sync.run_one(app.state.engine, agreed, lambda: now[0])

    assert len(pushed_trees) == 4
    assert "isActive: true" in pushed_trees[0][0]["content"]
    assert "isActive: false" in pushed_trees[1][0]["content"]
    assert "isActive: true" in pushed_trees[2][0]["content"] and "order: 8" in pushed_trees[2][0]["content"]
    assert pushed_trees[3] == [{
        "path": "01-content/members/lifecycle-student.md",
        "type": "blob",
        "mode": "100644",
        "sha": None,
    }]
    with Session(app.state.engine) as db:
        assert db.query(SyncJob).filter_by(committed=False).count() == 0


def test_seniority_and_cohort_year_sorting(client):
    assert login(client).status_code == 200
    entries = [
        {"id": "m-26", "name": "二六级硕", "role": "master", "title": "2026级硕士研究生", "order": 999},
        {"id": "u-27", "name": "本科实习", "role": "undergrad", "title": "2027级本科生", "order": 999},
        {"id": "m-25", "name": "二五级硕", "role": "master", "title": "2025 级硕士研究生", "order": 999},
        {"id": "p-26", "name": "二六级博", "role": "phd", "title": "2026级博士研究生", "order": 999},
        {"id": "p-24", "name": "二四级博", "role": "phd", "title": "24级直博生", "order": 999},
        {"id": "pd-1", "name": "博后学者", "role": "postdoc", "title": "博士后研究员", "order": 999},
        {"id": "al-1", "name": "毕业师兄", "role": "alumni", "title": "2022级校友", "order": 999},
        {"id": "pin-1", "name": "手动置顶", "role": "master", "title": "2026级硕士研究生", "order": 10},
    ]
    for row in entries:
        resp = client.post(f"{ADMIN}/members", json={**PROFILE, **row})
        assert resp.status_code == 201, resp.text

    pub_ids = [m["id"] for m in client.get("/api/v1/public/members").json()["members"]]
    assert pub_ids == ["pin-1", "pd-1", "p-24", "p-26", "m-25", "m-26", "u-27", "al-1"]





