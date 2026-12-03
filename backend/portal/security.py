import base64
import hashlib
import hmac
import math
import secrets
from ipaddress import ip_address, ip_network
from threading import BoundedSemaphore
from uuid import uuid4

import jwt
from fastapi import Request
from argon2 import PasswordHasher
from argon2.exceptions import VerificationError
from sqlalchemy import delete, func, select
from sqlalchemy.orm import Session
from starlette.datastructures import Headers
from starlette.responses import JSONResponse

from .db import Captcha, Config, LoginLock, RateEvent, audit, write_session

COOKIE = "portal_session"
SESSION_SECONDS = 8 * 3600
HASHER = PasswordHasher(time_cost=2, memory_cost=19456, parallelism=1)
HASH_SLOTS = BoundedSemaphore(2)


class APIError(Exception):
    def __init__(self, status, code, detail, headers=None):
        self.status, self.code, self.detail = status, code, detail
        self.headers = headers or {}


def rate_error(seconds):
    return APIError(429, "RATE_LIMITED", "请求过于频繁，请稍后重试",
                    {"Retry-After": str(max(1, math.ceil(seconds)))})


def hash_secret(value):
    with HASH_SLOTS:
        return HASHER.hash(value)


def matches(encoded, supplied):
    with HASH_SLOTS:
        try:
            return HASHER.verify(encoded, supplied)
        except VerificationError:
            return False


def normalize_ip(value):
    try:
        address = ip_address(value)
        return getattr(address, "ipv4_mapped", None) or address
    except ValueError:
        return None


def in_networks(address, networks):
    return address is not None and any(address in network for network in networks)


class NetworkBoundary:
    def __init__(self, app, settings):
        self.app = app
        self.admin = tuple(map(ip_network, settings.admin_cidrs))
        self.proxies = tuple(map(ip_network, settings.proxy_cidrs))

    async def __call__(self, scope, receive, send):
        if scope["type"] != "http":
            return await self.app(scope, receive, send)

        headers = Headers(scope=scope)
        peer = normalize_ip(scope["client"][0]) if scope.get("client") else None
        path = scope["path"].lower()
        admin = path.startswith("/admin") or path == "/api/v1/admin" or path.startswith("/api/v1/admin/")
        from_proxy = in_networks(peer, self.proxies)
        tunnel = any(name in headers for name in (
            "cf-connecting-ip", "cf-ray", "cf-connecting-ipv6", "true-client-ip", "x-portal-client-ip",
            "x-portal-public", "forwarded", "x-real-ip",
        ))
        forwarded = [part.strip() for value in headers.getlist("x-forwarded-for") for part in value.split(",")]
        unsafe_forward = any(not in_networks(normalize_ip(part), self.admin) for part in forwarded)
        if admin and (tunnel or unsafe_forward or from_proxy or not in_networks(peer, self.admin)):
            return await JSONResponse({"detail": "Not Found", "code": "NOT_FOUND"}, 404)(scope, receive, send)

        client = peer
        if from_proxy:
            values = headers.getlist("x-portal-client-ip")
            if len(values) == 1:
                client = normalize_ip(values[0]) or peer
        scope.setdefault("state", {})["client_ip"] = str(client or "unknown")
        return await self.app(scope, receive, send)


def limit(engine, scope, ip, now, count, seconds):
    with write_session(engine) as db:
        db.execute(delete(RateEvent).where(RateEvent.at <= now - 3600))
        query = select(RateEvent.at).where(
            RateEvent.scope == scope, RateEvent.ip == ip, RateEvent.at > now - seconds)
        attempts = db.scalars(query.order_by(RateEvent.at).limit(count)).all()
        if len(attempts) >= count:
            raise rate_error(attempts[0] + seconds - now)
        db.add(RateEvent(scope=scope, ip=ip, at=now))


def captcha_digest(secret, captcha_id, code):
    return hmac.digest(secret.encode(), f"{captcha_id}:{code}".encode(), hashlib.sha256).hex()


def issue_captcha(engine, secret, ip, now):
    limit(engine, "captcha", ip, now, 15, 60)
    left, right = secrets.randbelow(8) + 2, secrets.randbelow(8) + 2
    captcha_id = str(uuid4())
    with write_session(engine) as db:
        db.execute(delete(Captcha).where(Captcha.expires <= now))
        db.add(Captcha(id=captcha_id, expires=now + 180,
                       answer=captcha_digest(secret, captcha_id, str(left + right))))
    noise = "".join(
        f'<path d="M{secrets.randbelow(148)} {secrets.randbelow(50)} '
        f'L{secrets.randbelow(148)} {secrets.randbelow(50)}" stroke="#829bb4" opacity=".48"/>'
        for _ in range(9))
    question = f"{left} + {right} = ?"
    chars = "".join(
        f'<text x="{12 + i * 14}" y="{31 + secrets.randbelow(6)}" '
        f'transform="rotate({secrets.randbelow(17) - 8} {12 + i * 14} 31)">{char}</text>'
        for i, char in enumerate(question) if char != " ")
    svg = (f'<svg xmlns="http://www.w3.org/2000/svg" width="150" height="50" viewBox="0 0 150 50">'
           f'<rect width="150" height="50" fill="#eaf3f8"/>{noise}'
           f'<g font-family="monospace" font-size="23" font-weight="bold" fill="#142d42">{chars}</g></svg>')
    return {"captchaId": captcha_id, "svgDataUri": "data:image/svg+xml;base64," +
            base64.b64encode(svg.encode()).decode(), "expiresIn": 180}


def consume_captcha(db, secret, captcha_id, code, now):
    record = db.get(Captcha, captcha_id)
    if not record:
        return False
    db.delete(record)
    return record.expires > now and hmac.compare_digest(
        record.answer, captcha_digest(secret, captcha_id, code.strip()))


def login(engine, settings, payload, ip, now):
    error = None
    token = None
    with write_session(engine) as db:
        lock = db.get(LoginLock, ip)
        if lock and lock.until > now:
            raise rate_error(lock.until - now)
        db.execute(delete(LoginLock).where(LoginLock.until <= now))
        db.execute(delete(RateEvent).where(RateEvent.scope == "login", RateEvent.at <= now - 900))
        cfg = db.get(Config, 1)
        captcha_ok = consume_captcha(db, settings.secret, payload.captchaId, payload.captchaCode, now)
        matched = captcha_ok and matches(cfg.password, payload.password)
        if matched and hmac.compare_digest(payload.username.encode(), settings.username.encode()):
            db.execute(delete(RateEvent).where(RateEvent.scope == "login", RateEvent.ip == ip))
            audit(db, now, ip, "login.success", actor=settings.username)
            token = jwt.encode({"sub": settings.username, "ver": cfg.session_version,
                                "iat": int(now), "exp": int(now) + SESSION_SECONDS,
                                "aud": "ai-physics-admin"}, settings.secret, algorithm="HS256")
        else:
            failures = db.scalar(select(func.count()).select_from(RateEvent).where(
                RateEvent.scope == "login", RateEvent.ip == ip))
            audit(db, now, ip, "login.invalid_captcha" if not captcha_ok else "login.failed")
            if failures >= 4:
                db.add(LoginLock(ip=ip, until=now + 1800))
                db.execute(delete(RateEvent).where(RateEvent.scope == "login", RateEvent.ip == ip))
                audit(db, now, ip, "login.locked")
                error = rate_error(1800)
            else:
                db.add(RateEvent(scope="login", ip=ip, at=now))
                error = APIError(400, "INVALID_CAPTCHA", "验证码错误或已过期，请刷新重试") if not captcha_ok else (
                    APIError(401, "UNAUTHORIZED", "账号或密码错误"))
    if error:
        raise error
    return token


def check_session(request: Request):
    settings = request.app.state.settings
    origin = request.headers.get("origin")
    if request.method not in {"GET", "HEAD"} and origin and origin != str(request.base_url).rstrip("/"):
        raise APIError(403, "UNAUTHORIZED", "管理操作仅允许同源请求")
    authorization = request.headers.get("authorization", "")
    token = authorization[7:] if authorization.startswith("Bearer ") else request.cookies.get(COOKIE)
    if token:
        try:
            claims = jwt.decode(token, settings.secret, algorithms=["HS256"], audience="ai-physics-admin",
                                options={"require": ["exp", "iat", "sub", "ver"],
                                         "verify_iat": False, "verify_exp": False})
            now = request.app.state.clock()
            if (type(claims["iat"]) is not int or type(claims["exp"]) is not int
                    or not claims["iat"] <= now < claims["exp"]):
                raise jwt.InvalidTokenError("session outside validity period")
            with Session(request.app.state.engine) as db:
                cfg = db.get(Config, 1)
                if claims["sub"] == settings.username and claims["ver"] == cfg.session_version:
                    return settings.username
        except jwt.InvalidTokenError:
            pass
    raise APIError(401, "UNAUTHORIZED", "请先登录管理后台")
