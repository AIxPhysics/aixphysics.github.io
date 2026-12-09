from concurrent.futures import ThreadPoolExecutor

import pytest
from fastapi.testclient import TestClient

from .conftest import ADMIN, challenge, login, submit


def test_health_cors_and_etag(client):
    assert client.get("/api/v1/health").json() == {"status": "ok", "version": "1.0.0"}
    for origin in ["https://aixphysics.github.io", "https://mrjq-huang.github.io", "http://localhost:5173", "http://127.0.0.1:5173"]:
        headers = {"Origin": origin}
        response = client.get("/api/v1/public/members", headers=headers)
        assert response.headers["access-control-allow-origin"] == origin
        tag = response.headers["etag"]
        cached = client.get("/api/v1/public/members", headers={**headers, "If-None-Match": "W/" + tag})
        assert cached.status_code == 304 and cached.content == b""
    assert "access-control-allow-origin" not in client.get(
        "/api/v1/health", headers={"Origin": "https://unapproved.invalid"}).headers
    preflight = {"Origin": "https://aixphysics.github.io", "Access-Control-Request-Method": "POST"}
    assert client.options("/api/v1/submissions", headers=preflight).status_code == 200
    assert client.options("/admin", headers={**preflight, "CF-Connecting-IP": "203.0.113.1"}).status_code == 404


@pytest.mark.parametrize("peer,headers", [
    ("203.0.113.44", {}), ("203.0.113.44", {"X-Forwarded-For": "127.0.0.1"}),
    ("127.0.0.1", {"CF-Connecting-IP": "10.53.86.31"}),
    ("10.53.86.31", {"X-Forwarded-For": "10.53.86.31, 8.8.8.8"}),
    ("10.53.86.31", {"X-Portal-Public": "1"}),
    ("172.31.89.3", {"X-Portal-Client-IP": "127.0.0.1"}),
])
def test_admin_network_boundary(client, app, peer, headers):
    other = TestClient(app, client=(peer, 50000))
    for path in ["/admin", "/admin/assets/admin.js", ADMIN, ADMIN + "/settings", ADMIN + "/login"]:
        result = other.get(path, headers=headers)
        assert result.status_code == 404
    assert other.get("/api/v1/health", headers=headers).status_code == 200


def test_admin_ui_and_cookie(client):
    page = client.get("/admin")
    assert page.status_code == 200 and "管理员登录" in page.text
    assert "frame-ancestors 'none'" in page.headers["content-security-policy"]
    for asset in ["admin.css", "admin.js"]:
        assert client.get("/admin/assets/" + asset).status_code == 200
    assert client.get(ADMIN + "/members").status_code == 401
    assert login(client, headers={"Origin": "http://untrusted.invalid"}).status_code == 403
    result = login(client)
    assert result.status_code == 200
    cookie = result.headers["set-cookie"].lower()
    assert "httponly" in cookie and "samesite=strict" in cookie
    assert client.get(ADMIN + "/settings").json()["username"] == "admin"
    assert client.put(ADMIN + "/settings/invite-code", json={"inviteCode": "unused-pass"},
                      headers={"Origin": "http://untrusted.invalid"}).status_code == 403
    assert client.post(ADMIN + "/logout").status_code == 204
    assert client.get(ADMIN + "/settings").status_code == 401


def test_captcha_rate_window_and_ip_identity(client, app, now):
    for attempt in range(15):
        assert client.get("/api/v1/captcha", headers={"X-Forwarded-For": f"192.0.2.{attempt}"}).status_code == 200
    result = client.get("/api/v1/captcha")
    assert result.status_code == 429 and result.json()["code"] == "RATE_LIMITED"
    assert result.headers["retry-after"] == "60"
    other = TestClient(app, client=("10.53.86.110", 50000))
    assert other.get("/api/v1/captcha").status_code == 200
    now[0] += 60
    assert client.get("/api/v1/captcha").status_code == 200


def test_proxy_only_trusts_expected_peer(client, app):
    edge = TestClient(app, client=("172.31.89.3", 41234))
    for _ in range(15):
        assert edge.get("/api/v1/captcha", headers={"X-Portal-Client-IP": "203.0.113.20"}).status_code == 200
    assert edge.get("/api/v1/captcha", headers={"X-Portal-Client-IP": "203.0.113.20"}).status_code == 429
    assert edge.get("/api/v1/captcha", headers={"X-Portal-Client-IP": "203.0.113.21"}).status_code == 200
    assert client.get("/api/v1/captcha", headers={"X-Portal-Client-IP": "203.0.113.20"}).status_code == 200


def test_captcha_expiry_failure_replay_and_invite(client, now):
    expired = challenge(client)
    now[0] += 180
    assert submit(client, challenge_data=expired).json()["code"] == "INVALID_CAPTCHA"

    valid = challenge(client)
    wrong = {**valid, "captchaCode": "999"}
    assert submit(client, challenge_data=wrong).json()["code"] == "INVALID_CAPTCHA"
    assert submit(client, challenge_data=valid).json()["code"] == "INVALID_CAPTCHA"

    after_invite = challenge(client)
    assert submit(client, {"inviteCode": "incorrect"}, challenge_data=after_invite).json()["code"] == "INVALID_INVITE_CODE"
    assert submit(client, challenge_data=after_invite).json()["code"] == "INVALID_CAPTCHA"
    assert client.get("/api/v1/public/members").json()["members"] == []


def test_single_captcha_consumed_under_concurrency(client):
    token = challenge(client)
    with ThreadPoolExecutor(max_workers=4) as workers:
        results = list(workers.map(lambda _: submit(client, challenge_data=token).status_code, range(4)))
    assert sorted(results) == [201, 400, 400, 400]


def test_submission_rate_window(client, app, now):
    for _ in range(5):
        assert submit(client, {"inviteCode": "invalid"}).status_code == 403
    denied = submit(client)
    assert denied.status_code == 429 and denied.headers["retry-after"] == "3600"
    second = TestClient(app, client=("10.53.86.51", 50000))
    assert submit(second).status_code == 201
    now[0] += 3600
    assert submit(client).status_code == 201


def test_oversized_requests_also_count_against_submission_budget(client):
    for _ in range(5):
        response = client.post("/api/v1/submissions", content=b"", headers={
            "Content-Type": "multipart/form-data; boundary=test",
            "Content-Length": "8000000",
        })
        assert response.status_code == 413
    assert submit(client).status_code == 429


def test_login_lock_and_expiration(client, app, now):
    for _ in range(4):
        assert login(client, "wrong").status_code == 401
    locked = login(client, "wrong")
    assert locked.status_code == 429 and locked.headers["retry-after"] == "1800"
    assert login(client).status_code == 429
    second = TestClient(app, client=("10.53.86.55", 50000))
    assert login(second).status_code == 200
    now[0] += 1799
    assert login(client).status_code == 429
    now[0] += 1
    assert login(client).status_code == 200
    logs = client.get(ADMIN + "/audit-logs").json()["logs"]
    assert "login.locked" in {entry["action"] for entry in logs}


def test_login_sliding_window_and_consecutive_reset(client, now):
    for _ in range(4):
        assert login(client, "wrong").status_code == 401
    now[0] += 900
    for _ in range(4):
        assert login(client, "wrong").status_code == 401
    used = challenge(client)
    assert login(client, challenge_data=used).status_code == 200
    assert login(client, challenge_data=used).json()["code"] == "INVALID_CAPTCHA"
    for _ in range(3):
        assert login(client, "wrong").status_code == 401
    assert login(client, "wrong").status_code == 429
