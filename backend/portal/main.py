import asyncio
import hashlib
import json
import time
from contextlib import asynccontextmanager
from uuid import uuid4

from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import FileResponse, JSONResponse, Response
from pydantic import ValidationError
from sqlalchemy import select
from sqlalchemy.orm import Session
from starlette.concurrency import run_in_threadpool
from starlette.exceptions import HTTPException
from starlette.middleware.cors import CORSMiddleware

from .admin import router as admin_router
from .config import Settings
from .content import MAX_AVATAR, MIME, member_sort_key, member_view, new_files, startup
from .db import Config, Member, Submission, audit, make_engine, write_session
from .schemas import FileName, Profile, PublicProfile
from .security import APIError, NetworkBoundary, consume_captcha, issue_captcha, matches
from .sync import effective_settings, sync_loop
from .transport import BodyLimit, form_parts, form_parts_with_extras


def create_app(settings=None, clock=time.time):
    settings = settings or Settings.from_env()
    engine = make_engine(settings.database_url)

    @asynccontextmanager
    async def lifespan(app):
        await run_in_threadpool(startup, engine, settings, clock())
        stopped = asyncio.Event()
        task = asyncio.create_task(sync_loop(engine, settings, clock, stopped))
        try:
            yield
        finally:
            stopped.set()
            if task:
                await task
            engine.dispose()

    app = FastAPI(title="AI × Physics", lifespan=lifespan, docs_url=None, redoc_url=None,
                  openapi_url=None, redirect_slashes=False)
    app.state.settings, app.state.engine, app.state.clock = settings, engine, clock
    app.add_middleware(BodyLimit, upload_limit=MAX_AVATAR + 65536, engine=engine, clock=clock)
    app.add_middleware(CORSMiddleware, allow_origins=list(settings.origins),
                       allow_methods=["GET", "POST"], allow_headers=["Content-Type", "If-None-Match"],
                       expose_headers=["ETag", "Retry-After"], allow_credentials=False)
    app.add_middleware(NetworkBoundary, settings=settings)
    app.include_router(admin_router)

    @app.exception_handler(APIError)
    async def api_error(_request, error):
        return JSONResponse({"detail": error.detail, "code": error.code}, error.status,
                            headers={"Cache-Control": "no-store", **error.headers})

    @app.exception_handler(HTTPException)
    async def http_error(_request, error):
        code = "NOT_FOUND" if error.status_code == 404 else "VALIDATION_ERROR"
        return JSONResponse({"detail": str(error.detail), "code": code}, error.status_code,
                            headers=error.headers)

    @app.exception_handler(RequestValidationError)
    @app.exception_handler(ValidationError)
    async def validation_error(_request, error):
        field = ".".join(str(part) for part in error.errors()[0]["loc"] if part != "body")
        detail = f"请检查字段 {field}" if field else "请检查输入字段"
        return JSONResponse({"detail": detail, "code": "VALIDATION_ERROR"}, 422)

    @app.get("/api/v1/health")
    def health():
        return {"status": "ok", "version": "1.0.0"}

    @app.get("/api/v1/captcha")
    def captcha(request: Request):
        result = issue_captcha(engine, settings.secret, request.state.client_ip, clock())
        return JSONResponse(result, headers={"Cache-Control": "no-store"})

    @app.get("/api/v1/public/members")
    def public_members(request: Request):
        eff = effective_settings(engine, request.app.state.settings)
        base = eff.public_base or str(request.base_url).rstrip("/")
        with Session(engine) as db:
            rows = sorted(db.scalars(select(Member).where(Member.is_active)), key=member_sort_key)
            members = [member_view(row, base) for row in rows]
            data = {"updatedAt": db.get(Config, 1).updated_at, "members": members}
        body = json.dumps(data, ensure_ascii=False, separators=(",", ":")).encode()
        etag = '"' + hashlib.sha256(body).hexdigest() + '"'
        candidates = {value.strip().removeprefix("W/") for value in
                      request.headers.get("if-none-match", "").split(",")}
        headers = {"ETag": etag, "Cache-Control": "no-cache, max-age=0, must-revalidate"}
        if etag in candidates or "*" in candidates:
            return Response(status_code=304, headers=headers)
        return Response(body, headers=headers, media_type="application/json")

    @app.get("/api/v1/files/public/{filename}")
    def public_file(filename: FileName):
        with Session(engine) as db:
            active = db.scalars(select(Member).where(Member.is_active))
            referenced = any(
                filename in (row.avatar, row.alt_avatar, *(row.profile.get("extraAvatars") or []))
                or any(item["filename"] == filename for item in row.portraits)
                for row in active
            )
        path = settings.storage / "public" / filename
        if not referenced or not path.is_file():
            raise APIError(404, "NOT_FOUND", "Not Found")
        return FileResponse(path, media_type=MIME[path.suffix], headers={
            "X-Content-Type-Options": "nosniff",
            "Cache-Control": "public, max-age=3600, stale-while-revalidate=86400",
        })

    @app.post("/api/v1/submissions", status_code=201)
    async def submit(request: Request):
        from .content import normalize_avatar

        ip, now = request.state.client_ip, clock()
        async with form_parts_with_extras(request) as (fields, upload, extra_uploads):
            await run_in_threadpool(check_submission, engine, settings, fields, ip, now)
            keep_raw = fields.pop("keepExtraAvatars", None)
            payload = PublicProfile.model_validate(fields)
            image = await run_in_threadpool(normalize_avatar, upload.file) if upload else None
            extra_images = [
                await run_in_threadpool(normalize_avatar, item.file) for item in extra_uploads
            ]
        submission_id = await run_in_threadpool(
            save_submission, engine, settings, payload, image, extra_images, keep_raw, ip, now
        )
        return {"submissionId": submission_id, "status": "pending",
                "message": "提交成功，待管理员审核通过后将在门户展示。"}

    return app


def check_submission(engine, settings, fields, ip, now):
    with write_session(engine) as db:
        captcha_id = str(fields.get("captchaId", ""))[:80]
        code = str(fields.get("captchaCode", ""))[:32]
        valid = consume_captcha(db, settings.secret, captcha_id, code, now)
        if not valid:
            audit(db, now, ip, "submission.invalid_captcha")
        hashed_invite = db.get(Config, 1).invite
    if not valid:
        raise APIError(400, "INVALID_CAPTCHA", "验证码错误或已过期，请点击刷新重试")
    invite = str(fields.get("inviteCode", "")).strip()
    if len(invite) > 160 or not matches(hashed_invite, invite):
        with write_session(engine) as db:
            audit(db, now, ip, "submission.invalid_invite")
        raise APIError(403, "INVALID_INVITE_CODE", "课题组提交口令错误")


def save_submission(engine, settings, payload, image, extra_images, keep_raw, ip, now):
    identifier = str(uuid4())
    with new_files() as add_file, write_session(engine) as db:
        kept_extras = None
        if payload.targetMemberId:
            target_member = db.get(Member, payload.targetMemberId)
            if not target_member:
                raise APIError(404, "NOT_FOUND", "要更新的成员不存在")
            if target_member.profile.get("role") == "pi":
                raise APIError(403, "VALIDATION_ERROR", "课题组负责人档案仅限管理员在后台直接编辑")
            owned = [
                x for x in [target_member.alt_avatar, *(target_member.profile.get("extraAvatars") or [])] if x
            ]
            if keep_raw is not None:
                try:
                    raw_list = json.loads(keep_raw)
                    if not isinstance(raw_list, list):
                        raise ValueError("expected list")
                except ValueError as exc:
                    raise APIError(422, "VALIDATION_ERROR", "保留生活照列表格式错误") from exc
                kept_extras = []
                for entry in raw_list:
                    base_name = str(entry).split("?")[0].rstrip("/").split("/")[-1]
                    if base_name in owned and base_name not in kept_extras:
                        kept_extras.append(base_name)
            else:
                kept_extras = list(owned)
        if len(kept_extras or []) + len(extra_images) > 5:
            raise APIError(422, "VALIDATION_ERROR", "生活照总数最多可保留 5 张")

        name = None
        if image:
            name, data = image
            add_file(settings.storage / "pending" / name, data)

        extra_names = []
        for ex_name, ex_data in extra_images:
            add_file(settings.storage / "pending" / ex_name, ex_data)
            extra_names.append(ex_name)

        profile_dict = payload.model_dump(include=set(Profile.model_fields), exclude_unset=True)
        if extra_names:
            profile_dict["pendingExtraAvatars"] = extra_names
        if kept_extras is not None:
            profile_dict["keepExtraAvatars"] = kept_extras

        db.add(Submission(id=identifier, profile=profile_dict,
                          status="pending", avatar=name, target_id=payload.targetMemberId,
                          created_at=int(now * 1000)))
        audit(db, now, ip, "submission.created", identifier)
    return identifier
