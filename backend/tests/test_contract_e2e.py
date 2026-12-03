import base64
import io
import re
import time
from contextlib import contextmanager
from dataclasses import replace
from pathlib import Path

import pytest
from fastapi.testclient import TestClient
from PIL import Image
from sqlalchemy import text

from portal.config import Settings
from portal.dual_plane import PublicListener
from portal.main import create_app

ADMIN_PASS = "Test-Only-Password-93"
INVITE = "Invite-For-Test-54"
BASE = "/api/v1"
ADMIN = BASE + "/admin"


@pytest.fixture
def env(tmp_path):
    settings = Settings(
        storage=tmp_path, seed=tmp_path / "none", database_url=f"sqlite:///{tmp_path / 'portal.db'}",
        secret="a" * 64, username="admin", initial_password=ADMIN_PASS, initial_invite=INVITE,
        public_base="https://api.example.test",
        admin_cidrs=("127.0.0.0/8", "10.53.86.0/24"),
    )
    clock = [time.time()]
    return settings, clock


@contextmanager
def client_for(env, ip="127.0.0.1", *, public=False, trusted=False):
    settings, clock = env
    app = create_app(settings, lambda: clock[0])
    listener = PublicListener(app, 8788) if public else app
    host = "http://example.test:8788" if public else "http://example.test:8787"
    with TestClient(listener, base_url=host, client=(ip, 1234)) as client:
        yield client, app


def captcha(client):
    response = client.get(BASE + "/captcha")
    assert response.status_code == 200, response.text
    data = response.json()
    svg = base64.b64decode(data["svgDataUri"].split(",", 1)[1]).decode()
    digits = re.findall(r"<text[^>]*>(\d)</text>", svg)
    assert len(digits) == 2 and "<path" in svg and data["expiresIn"] == 180
    return {"captchaId": data["captchaId"], "captchaCode": str(sum(map(int, digits)))}


def login(client, password=ADMIN_PASS):
    return client.post(ADMIN + "/login", json={"username": "admin", "password": password, **captcha(client)})


def submit(client, *, proof=None, invite=INVITE, filename=None, data=None, **fields):
    payload = {"name": "测试成员", "nameEn": "Test Member", "role": "master",
               "inviteCode": invite, **(captcha(client) if proof is None else proof), **fields}
    parts = {key: (None, value) for key, value in payload.items()}
    if filename is not None:
        parts["avatarFile"] = (filename, data, "application/octet-stream")
    return client.post(BASE + "/submissions", files=parts)


def jpeg():
    stream = io.BytesIO()
    exif = Image.Exif()
    exif[0x010E] = "remove this private metadata"
    Image.new("RGB", (1600, 800), "teal").save(stream, "JPEG", exif=exif)
    return stream.getvalue()


def test_admin_network_boundary_and_cors(env):
    with client_for(env, "203.0.113.7") as (client, _):
        for path in ("/admin", "/admin/assets/admin.js", ADMIN + "/settings"):
            assert client.get(path, headers={"X-Forwarded-For": "10.53.86.1"}).status_code == 404
        assert client.get(BASE + "/health").json() == {"status": "ok", "version": "1.0.0"}
        headers = {"Origin": "https://mrjq-huang.github.io", "Access-Control-Request-Method": "POST",
                   "Access-Control-Request-Headers": "Content-Type"}
        assert client.options(BASE + "/submissions", headers=headers).headers["access-control-allow-origin"] == headers["Origin"]
        assert client.options(BASE + "/submissions", headers={**headers, "Origin": "https://other.test"}).status_code == 400
    with client_for(env, "10.53.86.23") as (client, _):
        assert client.get("/admin").status_code == 200
        assert client.get("/admin", headers={"CF-Connecting-IP": "10.53.86.21"}).status_code == 404
        assert client.get("/admin", headers={"X-Forwarded-For": "10.53.86.21, 203.0.113.7"}).status_code == 404
        assert client.get(ADMIN + "/members").status_code == 401
        assert client.post(ADMIN + "/login", json={"username": "admin", "password": ADMIN_PASS, **captcha(client)},
                           headers={"Origin": "http://external.example.test"}).status_code == 403


def test_public_listener_only_exposes_allowed_routes(env):
    with client_for(env, public=True) as (client, _):
        for path in ("/admin", ADMIN + "/login", "/", "/docs", BASE + "/files/public/../private.jpg"):
            assert client.get(path).status_code == 404
        assert client.post(BASE + "/health").status_code == 404
        assert client.get(BASE + "/health").status_code == 200
        assert client.get(BASE + "/public/members").status_code == 200
        headers = {"Origin": "https://mrjq-huang.github.io", "Access-Control-Request-Method": "POST"}
        assert client.options(BASE + "/submissions", headers=headers).status_code == 200
        for _ in range(15):
            assert client.get(BASE + "/captcha", headers={"CF-Connecting-IP": "203.0.113.21"}).status_code == 200
        assert client.get(BASE + "/captcha", headers={"CF-Connecting-IP": "203.0.113.21"}).status_code == 429
        assert client.get(BASE + "/captcha", headers={"CF-Connecting-IP": "203.0.113.22"}).status_code == 200


def test_captcha_single_use_expiry_and_limits(env):
    _, clock = env
    with client_for(env) as (client, _):
        proof = captcha(client)
        assert submit(client, proof={**proof, "captchaCode": "999"}).json()["code"] == "INVALID_CAPTCHA"
        assert submit(client, proof=proof).json()["code"] == "INVALID_CAPTCHA"
        old = captcha(client)
        clock[0] += 180
        assert submit(client, proof=old).json()["code"] == "INVALID_CAPTCHA"
        assert submit(client, invite="wrong").json()["code"] == "INVALID_INVITE_CODE"
        assert submit(client, role="pi").status_code == 422
        blocked = submit(client)
        assert blocked.status_code == 429 and int(blocked.headers["retry-after"]) > 0
        clock[0] += 3601
        assert submit(client).status_code == 201


def test_login_lockout_and_success_resets_streak(env):
    _, clock = env
    with client_for(env) as (client, _):
        for _ in range(4):
            assert login(client, "bad").status_code == 401
        good = login(client)
        assert good.status_code == 200 and "httponly" in good.headers["set-cookie"].lower()
        for _ in range(4):
            assert login(client, "bad").status_code == 401
        blocked = login(client, "bad")
        assert blocked.status_code == 429 and blocked.headers["retry-after"] == "1800"
        assert login(client).status_code == 429
        clock[0] += 1801
        assert login(client).status_code == 200


def test_upload_file_guards_and_cleanup(env):
    settings, _ = env
    with client_for(env) as (client, _):
        assert submit(client, filename="bad.jpg", data=b"<svg onload='1'/>").status_code == 422
        assert submit(client, filename="bad.jpg", data=b"\xff\xd8\xff" + b"garbage").status_code == 422
        assert submit(client, filename="huge.png", data=b"x" * (5 * 1024 * 1024 + 1)).status_code == 413
        assert not list((settings.storage / "pending").iterdir())
        response = submit(client, filename="random", data=jpeg())
        assert response.status_code == 201, response.text
        filename, = (settings.storage / "pending").iterdir()
        assert re.fullmatch(r"[0-9a-f-]{36}\.jpg", filename.name)
        assert client.get(BASE + "/files/public/" + filename.name).status_code == 404
        with Image.open(filename) as image:
            assert max(image.size) == 1024 and not image.getexif()
        assert login(client).status_code == 200
        item_id = response.json()["submissionId"]
        path = ADMIN + "/submissions/" + item_id
        assert client.get(path + "/avatar").status_code == 200
        replacement = client.post(path + "/avatar", files={"avatarFile": ("new.png", jpeg(), "image/png")})
        assert replacement.status_code == 200 and not filename.exists()
        assert client.post(path + "/reject").status_code == 200
        assert not list((settings.storage / "pending").iterdir())
        assert client.get(path + "/avatar").status_code == 404


def test_submission_review_publication_edit_order_and_etag(env):
    settings, _ = env
    with client_for(env) as (client, app):
        with app.state.engine.connect() as conn:
            assert conn.execute(text("PRAGMA journal_mode")).scalar_one() == "wal"
        before = client.get(BASE + "/public/members")
        assert before.json()["members"] == []
        assert client.get(BASE + "/public/members", headers={"If-None-Match": "W/" + before.headers["etag"]}).status_code == 304
        entry = submit(client, filename="avatar.jpg", data=jpeg(), bodyRaw="**介绍**\n\n<script>bad()</script>")
        assert entry.status_code == 201
        item_id = entry.json()["submissionId"]
        path = ADMIN + "/submissions/" + item_id
        assert client.get(BASE + "/public/members").json()["members"] == []
        assert login(client).status_code == 200
        assert client.put(path, json={"name": "校核后姓名", "order": 5, "role": "copi", "highlights": ["奖项"]}).status_code == 200
        approval = client.post(path + "/approve")
        assert approval.status_code == 200, approval.text
        member_id = approval.json()["memberId"]
        assert client.post(path + "/approve").json()["memberId"] == member_id
        assert not list((settings.storage / "pending").iterdir())
        public = client.get(BASE + "/public/members")
        member, = public.json()["members"]
        assert member["name"] == "校核后姓名" and member["role"] == "copi" and member["order"] == 5
        assert member["highlights"] == ["奖项"] and "<strong>介绍</strong>" in member["bodyHtml"]
        assert "<script>" not in member["bodyHtml"] and public.headers["etag"] != before.headers["etag"]
        avatar_path = member["avatarUrl"].removeprefix(settings.public_base)
        assert client.get(avatar_path).headers["content-type"] == "image/jpeg"
        member_url = ADMIN + "/members/" + member_id
        assert client.put(member_url, json={"order": 1, "isActive": False}).status_code == 200
        assert client.get(BASE + "/public/members").json()["members"] == []
        assert client.get(avatar_path).status_code == 404
        assert client.put(member_url, json={"isActive": True}).status_code == 200
        update = submit(client, targetMemberId=member_id, name="更新的成员")
        assert update.status_code == 201, update.text
        review = client.post(ADMIN + "/submissions/" + update.json()["submissionId"] + "/approve")
        assert review.json()["memberId"] == member_id
        assert client.get(BASE + "/public/members").json()["members"][0]["name"] == "更新的成员"
        assert client.delete(member_url).status_code in {200, 204}


def test_seed_existing_people_and_cookie_rotation(env):
    settings, clock = env
    seed = Path(__file__).resolve().parents[2] / "01-content" / "members"
    assert seed.is_dir()
    with client_for((replace(settings, seed=seed), clock)) as (client, _):
        members = client.get(BASE + "/public/members").json()["members"]
        people = {item["name"]: item for item in members}
        for name in ("姜文", "杨泽芊", "葛江诚"):
            assert people[name]["avatarUrl"].startswith(settings.public_base)
        assert len(people["姜文"]["portraitVariants"]) == 2 and people["杨泽芊"]["altAvatarUrl"]
        assert login(client).status_code == 200
        assert client.put(ADMIN + "/settings/invite-code", json={"inviteCode": "replacement-invite"}).status_code == 200
        assert submit(client, invite=INVITE).json()["code"] == "INVALID_INVITE_CODE"
        assert submit(client, invite="replacement-invite").status_code == 201
        session = next(iter(client.cookies.jar)).value
        assert client.put(ADMIN + "/settings/password", json={
            "currentPassword": ADMIN_PASS, "newPassword": "test-new-password-55",
        }).status_code == 200
        assert client.get(ADMIN + "/settings", headers={"Authorization": "Bearer " + session}).status_code == 401
        assert login(client, "test-new-password-55").status_code == 200
        assert client.get(ADMIN + "/audit-logs").json()["logs"]
