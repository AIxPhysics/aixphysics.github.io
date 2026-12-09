import os
from dataclasses import dataclass
from ipaddress import ip_network
from pathlib import Path
from urllib.parse import urlsplit

from dotenv import load_dotenv

ROOT = Path(__file__).resolve().parents[1]
DEFAULT_CIDRS = "127.0.0.1/32,::1/128,10.0.0.0/8,172.16.0.0/12,192.168.0.0/16"
DEFAULT_ORIGINS = "https://aixphysics.github.io,https://mrjq-huang.github.io,http://localhost:5173,http://127.0.0.1:5173"


def csv(value):
    return tuple(item.strip() for item in value.split(",") if item.strip())


@dataclass(frozen=True)
class Settings:
    storage: Path
    seed: Path
    database_url: str
    secret: str
    username: str
    initial_password: str
    initial_invite: str
    public_base: str = ""
    admin_cidrs: tuple = csv(DEFAULT_CIDRS)
    origins: tuple = csv(DEFAULT_ORIGINS)
    proxy_cidrs: tuple = ()
    github_repo: str = "AIxPhysics/aixphysics.github.io"
    github_branch: str = "main"
    github_pat: str = ""

    def __post_init__(self):
        if len(self.secret) < 32 or len(self.initial_password) < 12 or len(self.initial_invite) < 8:
            raise ValueError("配置 SECRET_KEY（至少 32 字符）、初始密码（12）和提交口令（8）")
        if not self.database_url.startswith("sqlite:///"):
            raise ValueError("DATABASE_URL 必须使用 SQLite 文件")
        for value in self.admin_cidrs + self.proxy_cidrs:
            ip_network(value)
        for value in self.origins + ((self.public_base,) if self.public_base else ()):
            parsed = urlsplit(value)
            if (parsed.scheme not in {"http", "https"} or not parsed.hostname
                    or parsed.username or parsed.path or parsed.query or parsed.fragment):
                raise ValueError("配置地址必须是 HTTP(S) 源")

    @classmethod
    def from_env(cls):
        load_dotenv(ROOT / ".env")
        storage = Path(os.getenv("STORAGE_DIR", ROOT / "storage")).resolve()
        return cls(
            storage=storage,
            seed=Path(os.getenv("SEED_MEMBERS_DIR", ROOT.parent / "01-content" / "members")),
            database_url=os.getenv("DATABASE_URL", "sqlite:///" + (storage / "portal.db").as_posix()),
            secret=os.getenv("SECRET_KEY", ""),
            username=os.getenv("ADMIN_USERNAME", "admin"),
            initial_password=os.getenv("ADMIN_INITIAL_PASSWORD", ""),
            initial_invite=os.getenv("INITIAL_INVITE_CODE", ""),
            public_base=os.getenv("PUBLIC_BASE_URL", "").rstrip("/"),
            admin_cidrs=csv(os.getenv("ADMIN_ALLOWED_CIDRS", DEFAULT_CIDRS)),
            origins=csv(os.getenv("CORS_ORIGINS", DEFAULT_ORIGINS)),
            proxy_cidrs=csv(os.getenv("PUBLIC_PROXY_CIDRS", "")),
            github_repo=os.getenv("GITHUB_REPO", "AIxPhysics/aixphysics.github.io"),
            github_branch=os.getenv("GITHUB_BRANCH", "main"),
            github_pat=os.getenv("GITHUB_PAT", ""),
        )
