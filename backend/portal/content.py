import io
import logging
import re
from contextlib import contextmanager
from pathlib import Path
from threading import BoundedSemaphore
from urllib.parse import quote
from uuid import uuid4

import yaml
from markdown_it import MarkdownIt
from PIL import Image, ImageOps, UnidentifiedImageError
from pydantic import TypeAdapter
from sqlalchemy import select

from .db import Config, Member, write_session
from .schemas import FileName, Profile
from .security import APIError, hash_secret

MAX_AVATAR = 5 * 1024 * 1024
MAX_PIXELS = 12_000_000
PUBLIC_FILES = "/api/v1/files/public/"
IMAGE_SLOT = BoundedSemaphore(1)
FORMATS = {"JPEG": "jpg", "PNG": "png", "WEBP": "webp"}
MIME = {".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".png": "image/png",
        ".webp": "image/webp", ".avif": "image/avif"}
MARKDOWN = MarkdownIt("commonmark", {"html": False}).disable("image")
SAFE_NAME = TypeAdapter(FileName)


def declared_format(data):
    if data.startswith(b"\xff\xd8\xff"):
        return "JPEG"
    if data.startswith(b"\x89PNG\r\n\x1a\n"):
        return "PNG"
    if data.startswith(b"RIFF") and data[8:12] == b"WEBP":
        return "WEBP"
    return None


def normalize_avatar(file):
    with IMAGE_SLOT:
        payload = file.read(MAX_AVATAR + 1)
        if len(payload) > MAX_AVATAR:
            raise APIError(413, "VALIDATION_ERROR", "头像不得超过 5 MB")
        signature = declared_format(payload)
        if not signature:
            raise APIError(422, "VALIDATION_ERROR", "头像须为 JPEG、PNG 或 WebP 图片")
        try:
            with Image.open(io.BytesIO(payload), formats=tuple(FORMATS)) as image:
                if image.format != signature or image.width * image.height > MAX_PIXELS:
                    raise ValueError("invalid dimensions or format")
                if getattr(image, "n_frames", 1) != 1:
                    raise ValueError("animation")
                image.load()
                corrected = ImageOps.exif_transpose(image)
                corrected.thumbnail((1024, 1024), Image.Resampling.LANCZOS)
                mode = "RGBA" if signature != "JPEG" and corrected.has_transparency_data else "RGB"
                clean = Image.new(mode, corrected.size)
                clean.paste(corrected.convert(mode))
                output = io.BytesIO()
                clean.save(output, format=signature, quality=86)
                return f"{uuid4()}.{FORMATS[signature]}", output.getvalue()
        except (OSError, ValueError, UnidentifiedImageError, Image.DecompressionBombError) as error:
            raise APIError(422, "VALIDATION_ERROR", "无法解码头像或图片尺寸超出限制") from error


def atomic_file(path, data):
    temporary = path.with_name(f".{uuid4()}.tmp")
    try:
        temporary.write_bytes(data)
        temporary.replace(path)
    finally:
        temporary.unlink(missing_ok=True)


@contextmanager
def new_files():
    added = []

    def add(path, data):
        if not path.exists():
            atomic_file(path, data)
            added.append(path)

    try:
        yield add
    except Exception:
        for path in reversed(added):
            remove_pending(path)
        raise


def remove_pending(path):
    try:
        path.unlink(missing_ok=True)
    except OSError:
        logging.getLogger(__name__).warning("无法清理文件 %s", path.name)


ROLE_SENIORITY = {
    "pi": 0,
    "copi": 1,
    "postdoc": 2,
    "phd": 3,
    "master": 4,
    "undergrad": 5,
    "alumni": 6,
}
YEAR_4_RE = re.compile(r"(?<!\d)((?:19|20)\d{2})(?!\d)")
YEAR_2_RE = re.compile(r"(?<!\d)(\d{2})\s*[级届]")
CN_GRADE_MAP = (("五", 5), ("四", 4), ("三", 3), ("二", 2), ("一", 1))


def extract_cohort_year(title: str | None) -> int:
    text = (title or "").strip()
    if not text:
        return 9999
    m4 = YEAR_4_RE.search(text)
    if m4:
        return int(m4.group(1))
    m2 = YEAR_2_RE.search(text)
    if m2:
        return 2000 + int(m2.group(1))
    for cn_num, num in CN_GRADE_MAP:
        if re.search(rf"[博研硕本大]\s*{cn_num}", text):
            return 3000 - num
    return 9999


def member_sort_key(member) -> tuple:
    role = member.profile.get("role", "")
    title = member.profile.get("title", "")
    has_photo = bool(
        member.avatar
        or member.alt_avatar
        or (member.profile.get("extraAvatars") or [])
        or member.portraits
    )
    return (
        int(member.order if member.order is not None else 999),
        ROLE_SENIORITY.get(role, 99),
        extract_cohort_year(title),
        0 if has_photo else 1,
        str(member.id),
    )


def avatar_url(filename, base=""):
    return base + PUBLIC_FILES + quote(filename) if filename else ""


def member_extras(member) -> list[str]:
    ordered = []
    for name in [member.alt_avatar, *(member.profile.get("extraAvatars") or [])]:
        if name and name != member.avatar and name not in ordered:
            ordered.append(name)
    return ordered


def member_view(member, base="", admin=False):
    profile = {k: v for k, v in member.profile.items() if k != "extraAvatars"}
    extras = member_extras(member)
    result = {
        **profile, "id": member.id, "order": member.order,
        "avatarUrl": avatar_url(member.avatar, base),
        "altAvatarUrl": avatar_url(extras[0], base) if extras else "",
        "extraAvatarUrls": [avatar_url(name, base) for name in extras],
        "portraitVariants": [
            {"label": item["label"], "url": avatar_url(item["filename"], base)}
            for item in member.portraits
        ],
        "bodyHtml": MARKDOWN.render(profile["bodyRaw"]),
    }
    result.setdefault("highlights", [])
    if admin:
        result.update(isActive=member.is_active, avatar=member.avatar,
                      altAvatar=member.alt_avatar,
                      extraAvatars=list(member.profile.get("extraAvatars") or []),
                      portraits=member.portraits)
    return result


def submission_view(item, member=None):
    clean_profile = {
        k: v for k, v in item.profile.items()
        if k not in {"pendingExtraAvatars", "keepExtraAvatars"}
    }
    keep_extras = list(item.profile.get("keepExtraAvatars") or [])
    pending_extras = list(item.profile.get("pendingExtraAvatars") or [])
    extra_urls = [
        *[f"/api/v1/admin/media/{quote(fn)}" for fn in keep_extras],
        *[f"/api/v1/admin/submissions/{item.id}/extra-avatar/{idx}" for idx in range(len(pending_extras))],
    ]
    return {
        **clean_profile, "id": item.id, "status": item.status,
        "targetMemberId": item.target_id, "memberId": item.member_id,
        "createdAt": item.created_at, "reviewedAt": item.reviewed_at,
        "avatarUrl": f"/api/v1/admin/submissions/{item.id}/avatar"
        if item.avatar else avatar_url(member.avatar) if member else "",
        "extraAvatarUrls": extra_urls,
    }


def apply_member(member, payload):
    member.profile = payload.model_dump(include=set(Profile.model_fields) | {"highlights", "extraAvatars"})
    member.order = payload.order
    member.is_active = payload.isActive
    member.avatar = payload.avatar
    member.alt_avatar = payload.altAvatar
    member.portraits = [item.model_dump() for item in payload.portraits]


def validate_references(payload, public_dir):
    names = [payload.avatar, payload.altAvatar, *payload.extraAvatars, *(item.filename for item in payload.portraits)]
    if any(name and not (public_dir / name).is_file() for name in names):
        raise APIError(422, "VALIDATION_ERROR", "指定头像文件不存在")


def startup(engine, settings, now):
    from .db import Base

    pending = settings.storage / "pending"
    public = settings.storage / "public"
    pending.mkdir(parents=True, exist_ok=True)
    public.mkdir(parents=True, exist_ok=True)
    Base.metadata.create_all(engine)

    def image_for(avatars, name):
        if not name:
            return None
        SAFE_NAME.validate_python(name)
        source = avatars / name
        if not source.is_file():
            return None
        if source.resolve().parent != avatars.resolve():
            raise ValueError("种子头像必须位于 avatars 目录")
        target = public / name
        if not target.exists():
            atomic_file(target, source.read_bytes())
        return name

    with write_session(engine) as db:
        config = db.get(Config, 1)
        if not config:
            config = Config(id=1, password=hash_secret(settings.initial_password),
                            invite=hash_secret(settings.initial_invite), updated_at=int(now * 1000))
            db.add(config)
        if config.seeded or not settings.seed.is_dir():
            return
        if db.scalar(select(Member.id).limit(1)) is None:
            avatars = settings.seed / "avatars"
            for path in sorted(settings.seed.glob("*.md")):
                if path.name.startswith("_"):
                    continue
                raw = path.read_text(encoding="utf-8-sig")
                parts = re.split(r"^---[ \t]*$", raw, maxsplit=2, flags=re.MULTILINE)
                if len(parts) != 3 or parts[0].strip():
                    raise ValueError(f"种子档案缺少 Front Matter {path.name}")
                fields = yaml.safe_load(parts[1])
                profile = Profile.model_validate({**fields, "bodyRaw": parts[2].strip()}).model_dump()
                profile["highlights"] = fields.get("highlights", [])
                extra_avatars = [
                    found for raw in (fields.get("extraAvatars") or [])
                    if (found := image_for(avatars, str(raw).strip()))
                ]
                if extra_avatars:
                    profile["extraAvatars"] = extra_avatars
                portraits = []
                for variant in fields.get("portraits", []):
                    label, separator, name = variant.partition("|")
                    found = image_for(avatars, name.strip()) if separator else None
                    if label.strip() and found:
                        portraits.append({"label": label.strip(), "filename": found})
                avatar = image_for(avatars, fields.get("avatar"))
                if not avatar:
                    short = re.sub(r"^\d+-", "", path.stem)
                    avatar = next((name for slug in (path.stem, short) for ext in MIME
                                   if (name := image_for(avatars, slug + ext))), None)
                db.add(Member(id=path.stem, order=int(fields.get("order", 999)), profile=profile,
                              is_active=bool(fields.get("isActive", True)), portraits=portraits,
                              avatar=portraits[0]["filename"] if portraits else avatar,
                              alt_avatar=image_for(avatars, fields.get("altAvatar"))))
        config.seeded = True
