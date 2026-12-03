from contextlib import asynccontextmanager

from starlette.concurrency import run_in_threadpool
from starlette.datastructures import Headers, UploadFile
from starlette.exceptions import HTTPException
from starlette.formparsers import MultiPartException
from starlette.responses import JSONResponse

from .security import APIError, limit as rate_limit


class BodyLimit:
    def __init__(self, app, upload_limit, engine, clock):
        self.app = app
        self.upload_limit = upload_limit
        self.engine = engine
        self.clock = clock

    async def __call__(self, scope, receive, send):
        if scope["type"] != "http" or scope["method"] not in {"POST", "PUT", "PATCH"}:
            return await self.app(scope, receive, send)
        if scope["method"] == "POST" and scope["path"] == "/api/v1/submissions":
            try:
                await run_in_threadpool(rate_limit, self.engine, "submit",
                                        scope["state"]["client_ip"], self.clock(), 5, 3600)
            except APIError as error:
                response = JSONResponse({"detail": error.detail, "code": error.code}, error.status,
                                        headers={"Cache-Control": "no-store", **error.headers})
                return await response(scope, receive, send)
        headers = Headers(scope=scope)
        multipart = headers.get("content-type", "").lower().startswith("multipart/form-data")
        limit = self.upload_limit if multipart else 65536
        declared = headers.get("content-length", "")
        if declared.isascii() and declared.isdigit() and (len(declared) > 12 or int(declared) > limit):
            return await JSONResponse({"detail": "请求内容超出大小限制", "code": "VALIDATION_ERROR"},
                                      413)(scope, receive, send)
        total = 0

        async def bounded():
            nonlocal total
            message = await receive()
            total += len(message.get("body", b""))
            if total > limit:
                if multipart:
                    raise MultiPartException("PORTAL_BODY_LIMIT")
                raise HTTPException(413, "请求内容超出大小限制")
            return message

        await self.app(scope, bounded, send)


@asynccontextmanager
async def form_parts(request):
    if not request.headers.get("content-type", "").lower().startswith("multipart/form-data"):
        raise APIError(415, "VALIDATION_ERROR", "请使用 multipart/form-data")
    try:
        async with request.form(max_files=1, max_fields=30, max_part_size=24 * 1024) as form:
            fields, image = {}, None
            for key, value in form.multi_items():
                if key in fields or (key == "avatarFile" and image is not None):
                    raise APIError(422, "VALIDATION_ERROR", "表单字段重复")
                if isinstance(value, UploadFile):
                    if key != "avatarFile":
                        raise APIError(422, "VALIDATION_ERROR", "文件字段必须为 avatarFile")
                    image = value
                elif key == "avatarFile":
                    raise APIError(422, "VALIDATION_ERROR", "请选择头像文件")
                else:
                    fields[key] = value
            yield fields, image
    except (MultiPartException, HTTPException) as error:
        detail = getattr(error, "detail", getattr(error, "message", ""))
        status = 413 if detail == "PORTAL_BODY_LIMIT" else 422
        raise APIError(status, "VALIDATION_ERROR", "上传内容超出限制或表单格式错误") from error


@asynccontextmanager
async def form_parts_with_extras(request, max_extras: int = 5):
    if not request.headers.get("content-type", "").lower().startswith("multipart/form-data"):
        raise APIError(415, "VALIDATION_ERROR", "请使用 multipart/form-data")
    try:
        async with request.form(max_files=1 + max_extras, max_fields=36, max_part_size=24 * 1024) as form:
            fields, image, extras = {}, None, []
            for key, value in form.multi_items():
                if key in fields or (key == "avatarFile" and image is not None):
                    raise APIError(422, "VALIDATION_ERROR", "表单字段重复")
                if isinstance(value, UploadFile):
                    if key == "avatarFile":
                        image = value
                    elif key == "extraAvatarFiles":
                        if len(extras) >= max_extras:
                            raise APIError(422, "VALIDATION_ERROR", f"生活照最多可上传 {max_extras} 张")
                        extras.append(value)
                    else:
                        raise APIError(422, "VALIDATION_ERROR", "未知的文件上传字段")
                elif key in {"avatarFile", "extraAvatarFiles"}:
                    raise APIError(422, "VALIDATION_ERROR", "请选择有效的图片文件")
                else:
                    fields[key] = value
            yield fields, image, extras
    except (MultiPartException, HTTPException) as error:
        detail = getattr(error, "detail", getattr(error, "message", ""))
        status = 413 if detail == "PORTAL_BODY_LIMIT" else 422
        raise APIError(status, "VALIDATION_ERROR", "上传内容超出限制或表单格式错误") from error


async def json_object(request):
    if request.headers.get("content-type", "").split(";")[0].lower() != "application/json":
        raise APIError(415, "VALIDATION_ERROR", "请使用 application/json")
    try:
        data = await request.json()
    except (ValueError, UnicodeError) as error:
        raise APIError(422, "VALIDATION_ERROR", "JSON 格式错误") from error
    if not isinstance(data, dict):
        raise APIError(422, "VALIDATION_ERROR", "请提交 JSON 对象")
    return data
