#!/bin/sh
set -eu
if [ -n "${TUNNEL_TOKEN:-}" ]; then
  exec ./cloudflared tunnel --no-autoupdate --protocol http2 run
fi
exec ./cloudflared tunnel --no-autoupdate --protocol http2 --url "${PORTAL_PUBLIC_UPSTREAM:-http://127.0.0.1:8788}"
