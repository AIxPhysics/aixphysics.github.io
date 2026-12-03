from contextlib import contextmanager

from sqlalchemy import Boolean, Float, Index, JSON, String, Text, create_engine, event
from sqlalchemy.orm import DeclarativeBase, Mapped, Session, mapped_column


class Base(DeclarativeBase):
    pass


class Config(Base):
    __tablename__ = "portal_settings"
    id: Mapped[int] = mapped_column(primary_key=True)
    password: Mapped[str] = mapped_column(Text)
    invite: Mapped[str] = mapped_column(Text)
    session_version: Mapped[int] = mapped_column(default=0)
    updated_at: Mapped[int]
    seeded: Mapped[bool] = mapped_column(Boolean, default=False)


class Captcha(Base):
    __tablename__ = "captchas"
    id: Mapped[str] = mapped_column(String, primary_key=True)
    answer: Mapped[str]
    expires: Mapped[float] = mapped_column(Float, index=True)


class RateEvent(Base):
    __tablename__ = "rate_events"
    __table_args__ = (Index("ix_rate_scope_ip_time", "scope", "ip", "at"),)
    id: Mapped[int] = mapped_column(primary_key=True)
    scope: Mapped[str]
    ip: Mapped[str]
    at: Mapped[float] = mapped_column(Float, index=True)


class LoginLock(Base):
    __tablename__ = "login_locks"
    ip: Mapped[str] = mapped_column(String, primary_key=True)
    until: Mapped[float] = mapped_column(Float, index=True)


class Submission(Base):
    __tablename__ = "submissions"
    id: Mapped[str] = mapped_column(String, primary_key=True)
    profile: Mapped[dict] = mapped_column(JSON)
    status: Mapped[str] = mapped_column(String, index=True)
    avatar: Mapped[str | None]
    target_id: Mapped[str | None]
    member_id: Mapped[str | None]
    created_at: Mapped[int]
    reviewed_at: Mapped[int | None]


class Member(Base):
    __tablename__ = "approved_members"
    id: Mapped[str] = mapped_column(String, primary_key=True)
    order: Mapped[int] = mapped_column(index=True)
    is_active: Mapped[bool]
    profile: Mapped[dict] = mapped_column(JSON)
    avatar: Mapped[str | None]
    alt_avatar: Mapped[str | None]
    portraits: Mapped[list] = mapped_column(JSON, default=list)


class Audit(Base):
    __tablename__ = "audit_logs"
    id: Mapped[int] = mapped_column(primary_key=True)
    time: Mapped[int]
    ip: Mapped[str]
    action: Mapped[str]
    target: Mapped[str | None]
    actor: Mapped[str | None]


class SyncJob(Base):
    __tablename__ = "github_sync_jobs"
    id: Mapped[int] = mapped_column(primary_key=True)
    member_id: Mapped[str]
    files: Mapped[dict] = mapped_column(JSON)
    committed: Mapped[bool] = mapped_column(default=False)


class LinkConfig(Base):
    __tablename__ = "portal_link_config"
    id: Mapped[int] = mapped_column(primary_key=True)
    public_base_override: Mapped[str] = mapped_column(Text, default="")
    frontend_portal_url: Mapped[str] = mapped_column(
        Text, default="https://mrjq-huang.github.io/AI-Physics-homepage/"
    )
    github_pat_override: Mapped[str] = mapped_column(Text, default="")
    updated_at: Mapped[int] = mapped_column(default=0)


def make_engine(url):
    engine = create_engine(url, connect_args={"timeout": 15, "check_same_thread": False})

    @event.listens_for(engine, "connect")
    def configure(connection, _record):
        connection.execute("PRAGMA busy_timeout=15000")
        connection.execute("PRAGMA foreign_keys=ON")
        connection.execute("PRAGMA journal_mode=WAL")
        connection.execute("PRAGMA synchronous=FULL")

    return engine


@contextmanager
def write_session(engine):
    with Session(engine, expire_on_commit=False) as session, session.begin():
        session.connection().exec_driver_sql("BEGIN IMMEDIATE")
        yield session


def audit(session, now, ip, action, target=None, actor=None):
    session.add(Audit(time=int(now * 1000), ip=ip, action=action, target=target, actor=actor))


def touch_members(session, now):
    cfg = session.get(Config, 1)
    cfg.updated_at = max(cfg.updated_at + 1, int(now * 1000))
