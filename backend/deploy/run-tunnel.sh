#!/bin/sh
set -eu

if [ -n "${TUNNEL_TOKEN:-}" ]; then
  exec ./cloudflared tunnel --no-autoupdate --protocol http2 run
fi

UPSTREAM="${PORTAL_PUBLIC_UPSTREAM:-http://127.0.0.1:8788}"
STATE_FILE="${TUNNEL_STATE_FILE:-/app/tunnel-state/current_url.txt}"

if command -v python3.11 >/dev/null 2>&1; then
  exec python3.11 - "$UPSTREAM" "$STATE_FILE" <<'PY'
import os
import re
import signal
import subprocess
import sys
from pathlib import Path

upstream, state_path = sys.argv[1], Path(sys.argv[2])
pattern = re.compile(r"https://[a-z0-9-]{4,120}\.trycloudflare\.com")

proc = subprocess.Popen(
    ["./cloudflared", "tunnel", "--no-autoupdate", "--protocol", "http2", "--url", upstream],
    stdout=subprocess.PIPE,
    stderr=subprocess.STDOUT,
    text=True,
    bufsize=1,
)

def forward_signal(signum, _frame):
    if proc.poll() is None:
        proc.send_signal(signum)

signal.signal(signal.SIGTERM, forward_signal)
signal.signal(signal.SIGINT, forward_signal)

assert proc.stdout is not None
for line in proc.stdout:
    sys.stderr.write(line)
    sys.stderr.flush()
    lowered = line.lower()
    if "tunnel not found" in lowered or "unauthorized: tunnel" in lowered:
        sys.stderr.write("[tunnel-watcher] Quick tunnel expired on Cloudflare edge; exiting for auto-restart...\n")
        sys.stderr.flush()
        proc.terminate()
        sys.exit(1)
    match = pattern.search(line)
    if match:
        url = match.group(0)
        try:
            state_path.parent.mkdir(parents=True, exist_ok=True)
            tmp = state_path.with_suffix(".tmp")
            tmp.write_text(url + "\n", encoding="utf-8")
            os.replace(tmp, state_path)
        except OSError as exc:
            sys.stderr.write(f"[tunnel-watcher] failed writing state file: {exc}\n")
            sys.stderr.flush()

sys.exit(proc.wait())
PY
fi

exec ./cloudflared tunnel --no-autoupdate --protocol http2 --url "$UPSTREAM"
