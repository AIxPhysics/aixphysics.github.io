from typing import Annotated, Literal
from urllib.parse import urlsplit

from pydantic import BaseModel, ConfigDict, Field, StringConstraints, field_validator

Role = Literal["pi", "copi", "postdoc", "phd", "master", "undergrad", "alumni"]
PublicRole = Literal["postdoc", "phd", "master", "undergrad", "alumni"]
MemberId = Annotated[str, StringConstraints(pattern=r"^[a-z0-9][a-z0-9-]{0,79}$")]
FileName = Annotated[str, StringConstraints(pattern=r"^[A-Za-z0-9][A-Za-z0-9_.-]{0,110}\.(jpg|jpeg|png|webp|avif)$")]
Highlight = Annotated[str, StringConstraints(max_length=240)]
Order = Annotated[int, Field(ge=-999999, le=999999)]


class Profile(BaseModel):
    model_config = ConfigDict(str_strip_whitespace=True)
    name: str = Field(min_length=1, max_length=40)
    nameEn: str = Field(min_length=1, max_length=60)
    role: Role
    title: str = Field(default="", max_length=80)
    research: str = Field(default="", max_length=160)
    motto: str = Field(default="", max_length=200)
    email: str = Field(default="", max_length=100)
    github: str = Field(default="", max_length=500)
    scholar: str = Field(default="", max_length=500)
    website: str = Field(default="", max_length=500)
    bodyRaw: str = Field(default="", max_length=5000)

    @field_validator("github", "scholar", "website")
    @classmethod
    def web_url(cls, value):
        if value:
            parsed = urlsplit(value)
            if (parsed.scheme not in {"http", "https"} or not parsed.hostname or parsed.username
                    or any(c.isspace() for c in value)):
                raise ValueError("链接必须是 HTTP(S) 地址")
        return value

    @field_validator("email")
    @classmethod
    def email_address(cls, value):
        if value and (value.count("@") != 1 or any(c.isspace() or c in '?&#:"<>' for c in value)):
            raise ValueError("请输入有效邮箱")
        return value


class PublicProfile(Profile):
    role: PublicRole
    targetMemberId: MemberId | None = None
    captchaId: str = Field(min_length=1, max_length=80)
    captchaCode: str = Field(min_length=1, max_length=32)
    inviteCode: str = Field(min_length=1, max_length=160)


class Portrait(BaseModel):
    label: str = Field(min_length=1, max_length=80)
    filename: FileName


class AdminProfile(Profile):
    order: Order = 999
    isActive: bool = True
    highlights: list[Highlight] = Field(default_factory=list, max_length=20)
    avatar: FileName | None = None
    altAvatar: FileName | None = None
    portraits: list[Portrait] = Field(default_factory=list, max_length=12)


class MemberCreate(AdminProfile):
    id: MemberId | None = None


class ReviewProfile(AdminProfile):
    targetMemberId: MemberId | None = None


class Login(BaseModel):
    username: str = Field(min_length=1, max_length=100)
    password: str = Field(min_length=1, max_length=200)
    captchaId: str = Field(min_length=1, max_length=80)
    captchaCode: str = Field(min_length=1, max_length=32)


class InviteChange(BaseModel):
    inviteCode: str = Field(min_length=8, max_length=160)


class PasswordChange(BaseModel):
    currentPassword: str = Field(min_length=1, max_length=200)
    newPassword: str = Field(min_length=12, max_length=200)
