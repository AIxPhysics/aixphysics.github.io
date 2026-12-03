import argparse
import re
import socket
from ipaddress import ip_address

import uvicorn
from starlette.datastructures import Headers
from starlette.responses import JSONResponse

from .main import create_app

PUBLIC_ROUTES = {
    "/api/v1/health": "GET",
    "/api/v1/captcha": "GET",
    "/api/v1/submissions": "POST",
    "/api/v1/public/members": "GET",
}
PUBLIC_FILE = re.compile(r"/api/v1/files/public/[A-Za-z0-9][A-Za-z0-9_.-]{0,110}\.(?:jpg|jpeg|png|webp|avif)")


def public_method(path):
    return PUBLIC_ROUTES.get(path) or ("GET" if PUBLIC_FILE.fullmatch(path) else None)


class PublicListener:
    """The public port only accepts the configured HTTPS connector peer."""

    def __init__(self, app, public_port, connector=None):
        self.app = app
        self.public_port = public_port
        self.connector = ip_address(connector) if connector else None

    async def __call__(self, scope, receive, send):
        listener = scope.get("server")
        if scope["type"] not in {"http", "websocket"} or not listener or listener[1] != self.public_port:
            return await self.app(scope, receive, send)
        if scope["type"] == "websocket":
            return await send({"type": "websocket.close", "code": 1008})
        headers = Headers(scope=scope)
        peer = scope.get("client")
        allowed = public_method(scope["path"])
        method = headers.get("access-control-request-method") if scope["method"] == "OPTIONS" else scope["method"]
        address = ip_address(peer[0]) if peer else None
        connector = address == self.connector if self.connector else bool(address and address.is_loopback)
        if not allowed or method != allowed or not connector:
            return await JSONResponse({"detail": "Not Found", "code": "NOT_FOUND"}, 404)(scope, receive, send)

        # Cloudflare sets this header at the edge, and the connector reaches only this dedicated listener.
        values = headers.getlist("cf-connecting-ip")
        scope = {**scope, "headers": [*scope["headers"], (b"x-portal-public", b"1")]}
        if len(values) == 1:
            try:
                address = ip_address(values[0])
            except ValueError:
                pass
            else:
                scope["client"] = (str(address), 0)
                scope["scheme"] = "https"
        await self.app(scope, receive, send)


def listen(host, port):
    address = ip_address(host)
    sock = socket.socket(socket.AF_INET6 if address.version == 6 else socket.AF_INET, socket.SOCK_STREAM)
    try:
        sock.setsockopt(socket.SOL_SOCKET, socket.SO_REUSEADDR, 1)
        sock.bind((host, port))
        sock.listen(256)
        return sock
    except OSError:
        sock.close()
        raise


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--admin-host", required=True)
    parser.add_argument("--admin-port", type=int, default=8787)
    parser.add_argument("--public-host", default="127.0.0.1")
    parser.add_argument("--public-port", type=int, default=8788)
    parser.add_argument("--trusted-public-peer")
    args = parser.parse_args()
    if not ip_address(args.public_host).is_loopback and not args.trusted_public_peer:
        parser.error("公开监听器需要设置 HTTPS 连接器来源 IP")
    if args.admin_port == args.public_port:
        parser.error("管理与公开端口必须不同")
    sockets = [listen(args.admin_host, args.admin_port)]
    try:
        sockets.append(listen(args.public_host, args.public_port))
        app = PublicListener(create_app(), args.public_port, args.trusted_public_peer)
        config = uvicorn.Config(app, proxy_headers=False, limit_concurrency=32, server_header=False,
                                timeout_keep_alive=4, timeout_graceful_shutdown=10)
        uvicorn.Server(config).run(sockets=sockets)
    finally:
        for sock in sockets:
            sock.close()


if __name__ == "__main__":
    main()
