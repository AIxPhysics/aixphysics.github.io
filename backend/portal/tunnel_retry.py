"""Recover missed Quick Tunnel publications without touching member sync jobs."""
import logging
import time

from sqlalchemy import select
from sqlalchemy.orm import Session

from portal import sync
from portal.db import Audit, LinkConfig, audit, write_session

LOGGER = logging.getLogger(__name__)


def _pending_url(db, settings, now):
    detected = sync.read_auto_tunnel_url(settings)
    if not detected:
        return None
    link = db.get(LinkConfig, 1)
    if not link or link.public_base_override != detected:
        return None
    # The address change and its audit entry commit together. A later
    # successful push or manual edit ends this retry, even after a restart.
    event = db.scalar(select(Audit).where(Audit.action.in_((
        "tunnel.auto_healed", "settings.link_updated", "github.frontend_url_synced",
    ))).order_by(Audit.id.desc()).limit(1))
    if (event and event.action == "tunnel.auto_healed" and event.target == detected
            and link.updated_at == event.time and now * 1000 - event.time >= 90000):
        return detected
    return None


def pending_url(engine, settings, now):
    with Session(engine) as db:
        return _pending_url(db, settings, now)


def retry_pending_tunnel(engine, settings, clock=time.time):
    """Return without network I/O when the last automatic update was confirmed."""
    try:
        url = pending_url(engine, settings, clock())
        if not url:
            return None
        cfg = sync.effective_settings(engine, settings)
        if cfg.public_base != url or not cfg.github_pat:
            return None
        code, body, _ = sync.probe_url_json(url + "/api/v1/health", timeout=8)
        if code != 200 or body.get("status") != "ok":
            return None
        remote, source = sync.fetch_frontend_configured_api(cfg, cfg.github_pat)
        # Do not replace a fixed domain or act on a cached fallback.
        if source != "github_api" or remote is None or (remote and not sync.QUICK_TUNNEL_RE.fullmatch(remote)):
            return None
        if pending_url(engine, settings, clock()) != url:
            return None
        if remote == url:
            # A previous PATCH may have succeeded just before a timeout.
            with write_session(engine) as db:
                if _pending_url(db, settings, clock()) == url:
                    audit(db, clock(), "local", "github.frontend_url_synced", url, "tunnel-retry")
            return None
        return sync.push_api_url_to_github(engine, settings, clock(), "local", "tunnel-retry")
    except Exception as exc:
        # Keep the next attempt pending and let independent archive jobs run.
        LOGGER.warning("临时隧道同步未确认，将重试（%s）", type(exc).__name__)
        return None


if __name__ == "__main__":
    # A read-only deployment of the previous image can run this file on
    # stdin until its next build. Never run beside the native retry loop.
    import hashlib
    from pathlib import Path
    if hashlib.sha256(Path(sync.__file__).read_bytes()).hexdigest() != (
        "a9187f4e67a115cccb2efd872b25007a2bb0bee459e009411980fc0ad8b2a18b"
    ):
        raise SystemExit(0)
    from portal.config import Settings
    from portal.db import make_engine
    config = Settings.from_env()
    engine = make_engine(config.database_url)
    try:
        retry_pending_tunnel(engine, config)
    finally:
        engine.dispose()
