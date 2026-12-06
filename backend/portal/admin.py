from pathlib import Path
from typing import Annotated, Literal
from uuid import uuid4

from fastapi import APIRouter, Depends, Query, Request
from fastapi.responses import FileResponse, JSONResponse, Response
from sqlalchemy import select
from sqlalchemy.orm import Session
from starlette.concurrency import run_in_threadpool

from .content import (MIME, apply_member, member_sort_key, member_view, new_files, normalize_avatar,
                      remove_pending, submission_view, validate_references)
from .db import Audit, Config, LinkConfig, Member, Submission, audit, touch_members, write_session
from .schemas import (AdminProfile, FileName, InviteChange, LinkConfigUpdate, Login,
                      MemberCreate, MemberId, PasswordChange, Profile, ReviewProfile)
from .security import APIError, COOKIE, SESSION_SECONDS, check_session, hash_secret, login, matches
from .sync import (effective_settings, enqueue_delete_sync, enqueue_sync, get_or_init_link_config,
                   has_github_pat, inspect_link_status, push_api_url_to_github)
from .transport import form_parts, form_parts_with_extras, json_object

router = APIRouter()
api = APIRouter(prefix="/api/v1/admin")
Admin = Annotated[str, Depends(check_session)]
ASSETS = Path(__file__).with_name("assets")
NO_STORE = {"Cache-Control": "no-store", "X-Content-Type-Options": "nosniff"}


def resources(request):
    state = request.app.state
    return state.engine, state.settings.storage, request.state.client_ip, state.clock()


@router.get("/admin")
def admin_page():
    return FileResponse(ASSETS / "admin.html", media_type="text/html", headers={
        **NO_STORE,
        "Content-Security-Policy": "default-src 'none'; script-src 'self'; style-src 'self'; "
                                   "img-src 'self' data: blob:; connect-src 'self'; "
                                   "form-action 'self'; base-uri 'none'; frame-ancestors 'none'",
        "Referrer-Policy": "no-referrer",
    })


@router.get("/admin/assets/{name}")
def admin_asset(name: Literal["admin.js", "admin.css"]):
    return FileResponse(ASSETS / name, headers=NO_STORE)


@api.post("/login")
def admin_login(payload: Login, request: Request):
    engine, _, ip, now = resources(request)
    origin = request.headers.get("origin")
    if origin and origin != str(request.base_url).rstrip("/"):
        raise APIError(403, "UNAUTHORIZED", "管理操作仅允许同源请求")
    settings = request.app.state.settings
    token = login(engine, settings, payload, ip, now)
    response = JSONResponse({"username": settings.username, "expiresIn": SESSION_SECONDS}, headers=NO_STORE)
    response.set_cookie(COOKIE, token, httponly=True, secure=request.url.scheme == "https",
                        samesite="strict", max_age=SESSION_SECONDS, path="/api/v1/admin")
    return response


@api.post("/logout")
def logout(_actor: Admin):
    response = Response(status_code=204, headers=NO_STORE)
    response.delete_cookie(COOKIE, path="/api/v1/admin")
    return response


def lookup(db, model, identifier):
    item = db.get(model, identifier)
    if not item:
        raise APIError(404, "NOT_FOUND", "记录不存在")
    return item


def pending_item(db, identifier):
    item = lookup(db, Submission, identifier)
    if item.status != "pending":
        raise APIError(409, "VALIDATION_ERROR", "该申请已审核")
    return item


@api.get("/submissions")
def list_submissions(request: Request, _actor: Admin,
                     status: Literal["pending", "approved", "rejected", "all"] = "pending"):
    engine, _, _, _ = resources(request)
    with Session(engine) as db:
        stmt = select(Submission).order_by(Submission.created_at.desc(), Submission.id)
        if status != "all":
            stmt = stmt.where(Submission.status == status)
        output = [submission_view(item) for item in db.scalars(stmt)]
        for entry in output:
            target = db.get(Member, entry["targetMemberId"]) if entry["targetMemberId"] else None
            if target and target.avatar and not entry["avatarUrl"]:
                entry["avatarUrl"] = f"/api/v1/admin/media/{target.avatar}"
    return JSONResponse({"submissions": output}, headers=NO_STORE)


@api.post("/submissions/import-offline", status_code=201)
async def import_offline_submission(request: Request, actor: Admin):
    """管理员一键导入学生在断联期间导出的应急离线档案包（multipart: profile JSON + 可选 avatarFile + extraAvatarFiles）。"""
    import json
    from pydantic import TypeAdapter

    image = None
    extra_images = []
    async with form_parts_with_extras(request) as (fields, upload, extra_uploads):
        raw = fields.get("profile", "")
        try:
            parsed = json.loads(raw)
            if not isinstance(parsed, dict):
                raise ValueError("expected object")
        except ValueError as error:
            raise APIError(422, "VALIDATION_ERROR", "离线应急包 JSON 内容无效") from error

        target_raw = parsed.pop("targetMemberId", None) or fields.get("targetMemberId") or None
        keep_extras_raw = parsed.pop("keepExtraAvatars", None)
        target_id = TypeAdapter(MemberId | None).validate_python(target_raw)
        profile = Profile.model_validate(parsed)
        if upload:
            image = await run_in_threadpool(normalize_avatar, upload.file)
        extra_images = [
            await run_in_threadpool(normalize_avatar, ex.file) for ex in extra_uploads
        ]

    return await run_in_threadpool(
        save_imported_submission, request, actor, profile, target_id, image, extra_images, keep_extras_raw
    )


def save_imported_submission(
    request, actor, profile: Profile, target_id: str | None, image, extra_images, keep_extras_raw
):
    engine, storage, ip, now = resources(request)
    identifier = str(uuid4())
    with new_files() as add_file, write_session(engine) as db:
        kept_extras = None
        if target_id:
            target_member = db.get(Member, target_id)
            if not target_member:
                raise APIError(404, "NOT_FOUND", f"目标更新成员 {target_id} 不存在")
            owned = [
                x for x in [target_member.alt_avatar, *(target_member.profile.get("extraAvatars") or [])] if x
            ]
            if isinstance(keep_extras_raw, list):
                kept_extras = []
                for entry in keep_extras_raw:
                    base_name = str(entry).split("?")[0].rstrip("/").split("/")[-1]
                    if base_name in owned and base_name not in kept_extras:
                        kept_extras.append(base_name)
            else:
                kept_extras = list(owned)

        avatar_name = None
        if image:
            avatar_name, body = image
            add_file(storage / "pending" / avatar_name, body)

        extra_names = []
        for ex_name, ex_body in extra_images:
            add_file(storage / "pending" / ex_name, ex_body)
            extra_names.append(ex_name)

        profile_dict = profile.model_dump(exclude_unset=True)
        if extra_names:
            profile_dict["pendingExtraAvatars"] = extra_names
        if kept_extras is not None:
            profile_dict["keepExtraAvatars"] = kept_extras

        item = Submission(
            id=identifier,
            profile=profile_dict,
            status="pending",
            avatar=avatar_name,
            target_id=target_id,
            created_at=int(now * 1000),
        )
        db.add(item)
        audit(db, now, ip, "submission.imported_offline", identifier, actor)
        result = submission_view(item)
    return JSONResponse(result, status_code=201, headers=NO_STORE)


@api.put("/submissions/{identifier}")
def update_submission(identifier: str, data: dict, request: Request, actor: Admin):
    engine, storage, ip, now = resources(request)
    with write_session(engine) as db:
        item = pending_item(db, identifier)
        pending_extras = item.profile.get("pendingExtraAvatars")
        keep_extras = item.profile.get("keepExtraAvatars")
        clean_existing = {
            k: v for k, v in item.profile.items()
            if k not in {"pendingExtraAvatars", "keepExtraAvatars"}
        }
        profile = ReviewProfile.model_validate({**clean_existing, "targetMemberId": item.target_id, **data})
        if profile.targetMemberId:
            lookup(db, Member, profile.targetMemberId)
        validate_references(profile, storage / "public")
        item.target_id = profile.targetMemberId
        dumped = profile.model_dump(exclude_unset=True, exclude={"targetMemberId"})
        if pending_extras is not None:
            dumped["pendingExtraAvatars"] = pending_extras
        if keep_extras is not None:
            dumped["keepExtraAvatars"] = keep_extras
        item.profile = dumped
        audit(db, now, ip, "submission.updated", identifier, actor)
    return submission_view(item)


@api.get("/submissions/{identifier}/avatar")
def preview_avatar(identifier: str, request: Request, _actor: Admin):
    engine, storage, _, _ = resources(request)
    with Session(engine) as db:
        item = lookup(db, Submission, identifier)
        if not item.avatar or item.status != "pending":
            raise APIError(404, "NOT_FOUND", "头像不存在")
        return image_response(storage / "pending" / item.avatar)


@api.get("/submissions/{identifier}/extra-avatar/{index}")
def preview_extra_avatar(identifier: str, index: int, request: Request, _actor: Admin):
    engine, storage, _, _ = resources(request)
    with Session(engine) as db:
        item = lookup(db, Submission, identifier)
        pending_list = list(item.profile.get("pendingExtraAvatars") or [])
        if item.status != "pending" or index < 0 or index >= len(pending_list):
            raise APIError(404, "NOT_FOUND", "生活照不存在")
        return image_response(storage / "pending" / pending_list[index])


@api.get("/media/{filename}")
def admin_media(filename: FileName, request: Request, _actor: Admin):
    return image_response(request.app.state.settings.storage / "public" / filename)


def image_response(path):
    if not path.is_file():
        raise APIError(404, "NOT_FOUND", "头像不存在")
    return FileResponse(path, media_type=MIME[path.suffix], headers=NO_STORE)


@api.post("/submissions/{identifier}/avatar")
async def replace_avatar(identifier: str, request: Request, actor: Admin):
    async with form_parts(request) as (_, upload):
        if upload is None:
            raise APIError(422, "VALIDATION_ERROR", "请选择头像文件")
        image = await run_in_threadpool(normalize_avatar, upload.file)
    return await run_in_threadpool(save_review_avatar, request, actor, identifier, image)


def save_review_avatar(request, actor, identifier, image):
    engine, storage, ip, now = resources(request)
    name, data = image
    pending = storage / "pending"
    with new_files() as add_file, write_session(engine) as db:
        item = pending_item(db, identifier)
        old = item.avatar
        add_file(pending / name, data)
        item.avatar = name
        audit(db, now, ip, "submission.avatar_updated", identifier, actor)
    if old:
        remove_pending(pending / old)
    return submission_view(item)


@api.post("/submissions/{identifier}/approve")
def approve(identifier: str, request: Request, actor: Admin):
    engine, storage, ip, now = resources(request)
    with new_files() as add_file, write_session(engine) as db:
        item = lookup(db, Submission, identifier)
        if item.status == "approved":
            return {"status": "approved", "memberId": item.member_id}
        if item.status != "pending":
            raise APIError(409, "VALIDATION_ERROR", "该申请已驳回")
        if item.target_id:
            member = lookup(db, Member, item.target_id)
            baseline = admin_data(member)
        else:
            member = Member(id=str(uuid4()))
            db.add(member)
            baseline = {}

        pending_extras = list(item.profile.get("pendingExtraAvatars") or [])
        keep_extras = item.profile.get("keepExtraAvatars")
        clean_sub_profile = {
            k: v for k, v in item.profile.items()
            if k not in {"pendingExtraAvatars", "keepExtraAvatars"}
        }
        data = {**baseline, **clean_sub_profile}

        if item.avatar:
            path = storage / "pending" / item.avatar
            if not path.is_file():
                raise APIError(409, "VALIDATION_ERROR", "待审头像丢失，请重新上传")
            add_file(storage / "public" / item.avatar, path.read_bytes())
            data["avatar"] = item.avatar
            if "portraits" not in clean_sub_profile:
                data["portraits"] = []

        for ex_name in pending_extras:
            ex_path = storage / "pending" / ex_name
            if not ex_path.is_file():
                raise APIError(409, "VALIDATION_ERROR", "待审生活照丢失，请重新上传")
            add_file(storage / "public" / ex_name, ex_path.read_bytes())

        if keep_extras is not None or pending_extras:
            base_kept = list(keep_extras) if keep_extras is not None else list(baseline.get("extraAvatars") or [])
            if item.target_id and keep_extras is not None and baseline.get("altAvatar"):
                if baseline["altAvatar"] not in base_kept:
                    data["altAvatar"] = None
            merged_extras = []
            for fn in [*base_kept, *pending_extras]:
                if fn and fn != data.get("avatar") and fn != data.get("altAvatar") and fn not in merged_extras:
                    merged_extras.append(fn)
            data["extraAvatars"] = merged_extras[:5]

        profile = AdminProfile.model_validate(data)
        validate_references(profile, storage / "public")
        apply_member(member, profile)
        item.status, item.member_id, item.reviewed_at = "approved", member.id, int(now * 1000)
        old = item.avatar
        item.avatar = None
        item.profile = clean_sub_profile
        touch_members(db, now)
        audit(db, now, ip, "submission.approved", identifier, actor)
        if has_github_pat(db, request.app.state.settings):
            enqueue_sync(db, member)
    if old:
        remove_pending(storage / "pending" / old)
    for ex_name in pending_extras:
        remove_pending(storage / "pending" / ex_name)
    return {"status": "approved", "memberId": member.id}


@api.post("/submissions/{identifier}/reject")
def reject(identifier: str, request: Request, actor: Admin):
    engine, storage, ip, now = resources(request)
    with write_session(engine) as db:
        item = lookup(db, Submission, identifier)
        if item.status == "rejected":
            return {"status": "rejected"}
        if item.status != "pending":
            raise APIError(409, "VALIDATION_ERROR", "该申请已通过")
        old, item.avatar = item.avatar, None
        pending_extras = list(item.profile.get("pendingExtraAvatars") or [])
        item.profile = {
            k: v for k, v in item.profile.items()
            if k not in {"pendingExtraAvatars", "keepExtraAvatars"}
        }
        item.status, item.reviewed_at = "rejected", int(now * 1000)
        audit(db, now, ip, "submission.rejected", identifier, actor)
    if old:
        remove_pending(storage / "pending" / old)
    for ex_name in pending_extras:
        remove_pending(storage / "pending" / ex_name)
    return {"status": "rejected"}


def admin_data(member):
    return {**member.profile, "order": member.order, "isActive": member.is_active,
            "avatar": member.avatar, "altAvatar": member.alt_avatar, "portraits": member.portraits}


@api.get("/members")
def list_members(request: Request, _actor: Admin):
    engine, _, _, _ = resources(request)
    with Session(engine) as db:
        rows = sorted(db.scalars(select(Member)), key=member_sort_key)
        result = [member_view(row, admin=True) for row in rows]
    return JSONResponse({"members": result}, headers=NO_STORE)


@api.post("/members", status_code=201)
async def create_member(request: Request, actor: Admin):
    return await change_member(request, actor, None)


@api.put("/members/{identifier}")
async def update_member(identifier: str, request: Request, actor: Admin):
    return await change_member(request, actor, identifier)


async def change_member(request, actor, identifier):
    image = None
    extra_images = []
    if request.headers.get("content-type", "").startswith("multipart/form-data"):
        async with form_parts_with_extras(request) as (fields, upload, extra_uploads):
            raw = fields.pop("profile", "{}")
            import json
            try:
                data = json.loads(raw)
                if not isinstance(data, dict):
                    raise ValueError("expected object")
            except ValueError as error:
                raise APIError(422, "VALIDATION_ERROR", "成员资料 JSON 无效") from error
            data.update(fields)
            if upload:
                image = await run_in_threadpool(normalize_avatar, upload.file)
            extra_images = [
                await run_in_threadpool(normalize_avatar, item.file) for item in extra_uploads
            ]
    else:
        data = await json_object(request)
    return await run_in_threadpool(save_member, request, actor, identifier, data, image, extra_images)


def save_member(request, actor, identifier, data, image, extra_images=()):
    engine, storage, ip, now = resources(request)
    with new_files() as add_file, write_session(engine) as db:
        if image:
            filename, body = image
            add_file(storage / "public" / filename, body)
            data["avatar"] = filename
        if extra_images:
            base_extras = list(data.get("extraAvatars") or [])
            for ex_name, ex_body in extra_images:
                add_file(storage / "public" / ex_name, ex_body)
                base_extras.append(ex_name)
            data["extraAvatars"] = base_extras[:5]
        if identifier:
            member = lookup(db, Member, identifier)
            payload = AdminProfile.model_validate({**admin_data(member), **data})
        else:
            payload = MemberCreate.model_validate(data)
            member = Member(id=payload.id or str(uuid4()))
            if db.get(Member, member.id):
                raise APIError(409, "VALIDATION_ERROR", "成员 ID 已存在")
            db.add(member)
        validate_references(payload, storage / "public")
        apply_member(member, payload)
        touch_members(db, now)
        audit(db, now, ip, "member.updated" if identifier else "member.created", member.id, actor)
        if has_github_pat(db, request.app.state.settings):
            enqueue_sync(db, member)
    return member_view(member, admin=True)


@api.delete("/members/{identifier}", status_code=204)
def delete_member(identifier: str, request: Request, actor: Admin):
    engine, _, ip, now = resources(request)
    with write_session(engine) as db:
        member = lookup(db, Member, identifier)
        db.delete(member)
        touch_members(db, now)
        audit(db, now, ip, "member.deleted", identifier, actor)
        if has_github_pat(db, request.app.state.settings):
            enqueue_delete_sync(db, identifier)
    return Response(status_code=204)


@api.get("/settings")
def settings(request: Request, actor: Admin):
    engine = request.app.state.engine
    eff = effective_settings(engine, request.app.state.settings)
    result = {
        "username": actor,
        "githubSyncEnabled": bool(eff.github_pat),
        "publicBaseUrl": eff.public_base,
    }
    return JSONResponse(result, headers=NO_STORE)


@api.get("/link-status")
def link_status(request: Request, _actor: Admin, probe: bool = Query(default=True)):
    engine = request.app.state.engine
    report = inspect_link_status(engine, request.app.state.settings, probe=probe)
    return JSONResponse(report, headers=NO_STORE)


@api.put("/link-config")
def update_link_config(payload: LinkConfigUpdate, request: Request, actor: Admin):
    engine, _, ip, now = resources(request)
    with write_session(engine) as db:
        row = get_or_init_link_config(db, request.app.state.settings)
        row.public_base_override = payload.publicBaseUrl
        row.frontend_portal_url = payload.frontendPortalUrl
        if payload.githubPat is not None:
            row.github_pat_override = payload.githubPat
        row.updated_at = int(now * 1000)
        audit(db, now, ip, "settings.link_updated", payload.publicBaseUrl or "(default)", actor)
    report = inspect_link_status(engine, request.app.state.settings, probe=True)
    return JSONResponse(report, headers=NO_STORE)


@api.post("/link-sync-frontend")
def sync_frontend_api_url(request: Request, actor: Admin):
    engine, _, ip, now = resources(request)
    try:
        result = push_api_url_to_github(engine, request.app.state.settings, now, ip, actor)
    except ValueError as exc:
        raise APIError(400, "VALIDATION_ERROR", str(exc)) from exc
    except Exception as exc:
        raise APIError(502, "SYNC_FAILED", f"推送至 GitHub 失败：{exc}") from exc
    return JSONResponse(result, headers=NO_STORE)


@api.put("/settings/invite-code")
def change_invite(payload: InviteChange, request: Request, actor: Admin):
    engine, _, ip, now = resources(request)
    secret = payload.inviteCode.strip()
    if len(secret) < 8:
        raise APIError(422, "VALIDATION_ERROR", "提交口令至少需要 8 字符")
    hashed = hash_secret(secret)
    with write_session(engine) as db:
        db.get(Config, 1).invite = hashed
        audit(db, now, ip, "settings.invite_changed", actor=actor)
    return {"status": "ok"}


@api.put("/settings/password")
def change_password(payload: PasswordChange, request: Request, actor: Admin):
    engine, _, ip, now = resources(request)
    error = False
    with write_session(engine) as db:
        cfg = db.get(Config, 1)
        if not matches(cfg.password, payload.currentPassword):
            audit(db, now, ip, "settings.password_failed", actor=actor)
            error = True
        else:
            cfg.password = hash_secret(payload.newPassword)
            cfg.session_version += 1
            audit(db, now, ip, "settings.password_changed", actor=actor)
    if error:
        raise APIError(401, "UNAUTHORIZED", "当前管理员密码错误")
    response = JSONResponse({"status": "ok"}, headers=NO_STORE)
    response.delete_cookie(COOKIE, path="/api/v1/admin")
    return response


@api.get("/audit-logs")
def audit_logs(request: Request, _actor: Admin, limit: int = Query(default=100, ge=1, le=1000)):
    engine, _, _, _ = resources(request)
    with Session(engine) as db:
        rows = db.scalars(select(Audit).order_by(Audit.id.desc()).limit(limit))
        return JSONResponse({"logs": [
            {"id": row.id, "time": row.time, "ip": row.ip, "action": row.action,
             "target": row.target, "actor": row.actor} for row in rows
        ]}, headers=NO_STORE)


router.include_router(api)
