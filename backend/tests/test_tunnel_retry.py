import base64
import json
from dataclasses import replace
from urllib.error import URLError

import pytest
from sqlalchemy import select
from sqlalchemy.orm import Session

from portal import sync
from portal.db import Audit, Base, LinkConfig, audit, make_engine, write_session
from portal.tunnel_retry import pending_url, retry_pending_tunnel

OLD = "https://old-link.trycloudflare.com"
NEW = "https://current-link.trycloudflare.com"


@pytest.fixture
def outage(settings, monkeypatch):
    cfg = replace(settings, github_pat="test-only", public_base=OLD)
    db = make_engine(cfg.database_url)
    Base.metadata.create_all(db)
    state = cfg.storage / "tunnel" / "current_url.txt"
    state.parent.mkdir(parents=True)
    state.write_text(NEW, encoding="utf-8")
    # Local change succeeds, but the initial remote push loses connectivity.
    with monkeypatch.context() as m:
        def offline(*args):
            raise URLError("offline")
        m.setattr(sync, "github", offline)
        assert sync.reconcile_tunnel_url(db, cfg, lambda: 1000) == NEW
    try:
        yield db, cfg, state
    finally:
        db.dispose()


def test_durable_retry_after_restart_only_once(outage, monkeypatch):
    db, cfg, _ = outage
    sites = {"apiBaseUrl": OLD, "other": "unchanged"}
    writes = []
    probes = []

    def probe(url, headers=None, timeout=3.5):
        probes.append(url)
        if url == NEW + "/api/v1/health":
            return 200, {"status": "ok"}, 5
        assert "contents/01-content/site.json" in url
        return 200, {"content": base64.b64encode(json.dumps(sites).encode()).decode()}, 5

    def git(settings, method, path, data=None):
        if path == "trees":
            writes.append(json.loads(data["tree"][0]["content"]))
        return {"object": {"sha": "head"}, "tree": {"sha": "prev"}, "sha": "next"}

    monkeypatch.setattr(sync, "probe_url_json", probe)
    monkeypatch.setattr(sync, "github", git)
    assert retry_pending_tunnel(db, cfg, lambda: 1089) is None
    assert not probes
    db.dispose()
    restarted = make_engine(cfg.database_url)
    try:
        assert sync.reconcile_tunnel_url(restarted, cfg, lambda: 1120) is None
        assert retry_pending_tunnel(restarted, cfg, lambda: 1120)["changed"]
        assert writes == [{"apiBaseUrl": NEW, "other": "unchanged"}]
        probes.clear()
        assert retry_pending_tunnel(restarted, cfg, lambda: 1500) is None
        assert not probes
        with Session(restarted) as s:
            assert list(s.scalars(select(Audit.action).order_by(Audit.id))) == [
                "tunnel.auto_healed", "github.frontend_url_synced",
            ]
    finally:
        restarted.dispose()


def test_lost_github_ack_does_not_publish_a_second_time(outage, monkeypatch):
    db, cfg, _ = outage
    monkeypatch.setattr(sync, "probe_url_json", lambda *a, **kw: (200, {"status": "ok"}, 1))
    monkeypatch.setattr(sync, "fetch_frontend_configured_api", lambda *a: (NEW, "github_api"))
    monkeypatch.setattr(sync, "github", lambda *a: pytest.fail("unexpected Git write"))
    retry_pending_tunnel(db, cfg, lambda: 1120)
    assert pending_url(db, cfg, 1300) is None


@pytest.mark.parametrize("case", ["rotated", "fixed_site"])
def test_automatic_sync_does_not_repoint_a_newer_configuration(outage, monkeypatch, case):
    db, cfg, state = outage

    def git(settings, method, path, data=None):
        assert method != "PATCH"
        if path == "commits":
            state.write_text("https://changed-again.trycloudflare.com", encoding="utf-8")
        return {"object": {"sha": "pinned"}, "tree": {"sha": "before"}, "sha": "after"}

    def probe(url, headers):
        assert url.endswith("?ref=pinned")
        body = {"apiBaseUrl": "https://fixed.example.org" if case == "fixed_site" else OLD}
        return 200, {"content": base64.b64encode(json.dumps(body).encode()).decode()}, 1

    monkeypatch.setattr(sync, "github", git)
    monkeypatch.setattr(sync, "probe_url_json", probe)
    with pytest.raises(ValueError):
        sync.push_api_url_to_github(db, cfg, 1120, "local", "auto-healer")


@pytest.mark.parametrize("mode", ["down", "offline", "raw", "custom", "rotated", "manual", "missing_pat", "failed_push"])
def test_retry_never_publishes_stale_or_unverified_url(outage, monkeypatch, mode):
    db, cfg, state = outage
    calls = []
    if mode == "missing_pat":
        cfg = replace(cfg, github_pat="")
    if mode == "manual":
        with write_session(db) as s:
            row = s.get(LinkConfig, 1)
            row.public_base_override = "https://api.example.org"
            audit(s, 1020, "local", "settings.link_updated", row.public_base_override)

    def probe(*args, **kwargs):
        calls.append("probe")
        if mode == "offline":
            raise URLError("offline")
        return 200, {"status": "error" if mode == "down" else "ok"}, 1

    def read(*args):
        if mode == "rotated":
            state.write_text("https://next-link.trycloudflare.com", encoding="utf-8")
        return ("https://fixed.example.org" if mode == "custom" else OLD,
                "github_raw" if mode == "raw" else "github_api")

    def publish(*args):
        calls.append("push")
        raise URLError("temporary")

    monkeypatch.setattr(sync, "probe_url_json", probe)
    monkeypatch.setattr(sync, "fetch_frontend_configured_api", read)
    monkeypatch.setattr(sync, "push_api_url_to_github", publish)
    assert retry_pending_tunnel(db, cfg, lambda: 1120) is None
    assert ("push" in calls) == (mode == "failed_push")
    if mode in ("manual", "missing_pat"):
        assert not calls
    if mode not in ("manual", "rotated"):
        assert pending_url(db, cfg, 1500) == NEW
