import base64
import re

import pytest
from fastapi.testclient import TestClient

from portal.config import Settings
from portal.main import create_app

ADMIN = "/api/v1/admin"
VALID_PASSWORD = "test-password-2026"
INVITE = "test-invite-2026"
PROFILE = {"name": "测试成员", "nameEn": "Test Member", "role": "master"}


@pytest.fixture
def now():
    import time
    return [time.time()]


@pytest.fixture
def settings(tmp_path):
    return Settings(storage=tmp_path, seed=tmp_path / "no-seeds",
                    database_url="sqlite:///" + (tmp_path / "portal.db").as_posix(),
                    secret="s" * 64, username="admin", initial_password=VALID_PASSWORD,
                    initial_invite=INVITE, public_base="https://public.example",
                    admin_cidrs=("127.0.0.1/32", "10.53.86.0/24"),
                    proxy_cidrs=("172.31.89.3/32",))


@pytest.fixture
def app(settings, now):
    return create_app(settings, lambda: now[0])


@pytest.fixture
def client(app):
    with TestClient(app, client=("127.0.0.1", 45000)) as http:
        yield http


def challenge(client, headers=None):
    data = client.get("/api/v1/captcha", headers=headers).json()
    svg = base64.b64decode(data["svgDataUri"].split(",")[1]).decode()
    values = [int(value) for value in re.findall(r">(\d+)</text>", svg)]
    assert len(values) == 2 and "<path" in svg and data["expiresIn"] == 180
    return {"captchaId": data["captchaId"], "captchaCode": str(sum(values))}


def login(client, password=VALID_PASSWORD, challenge_data=None, **kwargs):
    if challenge_data is None:
        challenge_data = challenge(client)
    return client.post(ADMIN + "/login", json={
        "username": "admin", "password": password, **challenge_data}, **kwargs)


def submit(client, extra=None, file=None, challenge_data=None):
    fields = {**PROFILE, "inviteCode": INVITE, **(extra or {})}
    fields.update(challenge_data if challenge_data is not None else challenge(client))
    parts = {key: (None, str(value)) for key, value in fields.items()}
    if file:
        parts["avatarFile"] = file
    return client.post("/api/v1/submissions", files=parts)
