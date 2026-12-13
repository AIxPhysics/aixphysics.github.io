# AI × Physics 门户后端

接口和部署边界见 [BACKEND_SPEC.md](BACKEND_SPEC.md)。管理页面、API、测试和部署代码都在本目录。导入程序只读上级目录的 `01-content/members`，在新库首次启动时将档案与头像导入后端存储。

## 本地运行

在本目录使用 Python 3.11。

```powershell
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements-test.txt
$env:SECRET_KEY = & .\.venv\Scripts\python.exe -c "import secrets; print(secrets.token_hex(32))"
$env:ADMIN_INITIAL_PASSWORD = & .\.venv\Scripts\python.exe -c "import secrets; print(secrets.token_urlsafe(24))"
$env:INITIAL_INVITE_CODE = & .\.venv\Scripts\python.exe -c "import secrets; print(secrets.token_urlsafe(15))"
.\.venv\Scripts\python.exe -m uvicorn portal.main:create_app --factory --host 127.0.0.1 --port 8787 --no-proxy-headers
```

打开 `http://127.0.0.1:8787/admin`，用 `admin` 和上面生成的密码登录。首次完成应用启动后，数据库中的口令与密码由管理页面更新。需要在重启后保留同一个签名密钥时，使用仅自己可读的 `backend/.env` 保存配置。

```powershell
New-Item -ItemType Directory -Force .pytest_cache | Out-Null
.\.venv\Scripts\python.exe -m pytest -q --basetemp=.pytest_cache/fixtures
```

管理接口接受同源 HttpOnly 会话 Cookie。成员修改接口也接受包含 JSON `profile` 与 `avatarFile` 的 multipart 表单。管理端的 `isActive` 决定成员是否出现在公开列表。公开调用方应将 `avatarUrl`、`altAvatarUrl` 和 `portraitVariants[].url` 作为完整资源地址使用。

## ZeroTier 部署

在已有 SSH 访问权限的 Windows PowerShell 运行以下命令。脚本首先检查目标地址是否在 ZeroTier 网卡上、Docker Compose 是否可用，以及 80、443、8787 端口的监听情况。默认账号是 `mrjq`，应用部署目录为 `~/ai-physics-portal`。

```powershell
.\deploy_to_server.ps1 -User user -PreflightOnly
.\deploy_to_server.ps1 -User user
```

Compose 将管理入口绑定在 `10.53.86.75:8787`，后端容器以非 root 账号运行，资源上限为 256 MB、0.5 CPU。SQLite、待审头像和公开头像均保存在部署目录的 `data/` 中。首次部署使用随机凭据，保存于本机 `backend/.deploy/initial-settings.env` 和服务器独立目录的 `.env`。重复部署保留服务器已有的密码、口令和签名密钥。使用不同 ZeroTier 地址时，通过 `-Server` 和 `-AdminCidrs` 同步调整服务器地址与允许访问的网段。

## 可选公网 HTTPS

在 Cloudflare 命名隧道里将公开 API 域名指向容器网络的 `http://public-proxy:8080`。通过当前 PowerShell 的 `TUNNEL_TOKEN` 环境变量传入该隧道的令牌，然后带公开源地址执行部署脚本。

```powershell
.\deploy_to_server.ps1 -PublicBaseUrl 'https://api.example.org'
```

将该 HTTPS 源地址配置为门户的 `PUBLIC_API_BASE_URL`。脚本会核查健康检查、验证码、成员接口的 GitHub Pages CORS，并检查公网的 `/admin` 和管理 API 返回 404。公开代理和管理监听位于不同入口。代理路径允许列表放在 [deploy/nginx-public.conf](deploy/nginx-public.conf) 中。

审批后可选归档到 GitHub。在部署目录的 `.env` 配置 `GITHUB_PAT`、`GITHUB_REPO` 和 `GITHUB_BRANCH` 后重新创建后端容器。归档记录与审批结果同时落库，后台任务用一次 Git 提交同步档案和头像，遇到临时失败会重试。

## Quick Tunnel 地址同步

新地址写入共享卷后，门户先记录 `tunnel.auto_healed`，再向官网发布。成功时记录 `github.frontend_url_synced`。第一次推送失败后，后台每两分钟检查一次。仅当最近一次自动切换已超过 90 秒、未被后续人工设置或同步成功记录取代，而且共享卷和本地地址仍一致时，才探测公网和读取 GitHub。已同步的地址只补回执。固定域名或无法确认的远端配置不会被重试任务改写。

核验时在管理页选择「链路与域名同步」并立即检测，确认公网健康、前端地址与后台一致。再用全新页面打开官网，检查在线成员和提交表单的验证码能否加载。静态成员列表可以离线显示，单看成员数量无法确认提交服务正常。

旧版只读镜像可由部署账号用带互斥锁的定时任务将 `portal/tunnel_retry.py` 通过标准输入交给容器内的 `python -B -` 执行。脚本只兼容指定旧版本，使用容器内已有配置。部署包含内置重试的新镜像后，旧任务会跳过执行。确认内置循环运行后，可在该部署账号的 `crontab -e` 中移除带 `ai-physics-portal: temporary tunnel retry` 标记的单行任务。


## node01 离线构建与维护

node01 当前使用 `/home/user/ai-physics-portal` 内的 [deploy/compose.portable.yml](deploy/compose.portable.yml)。离线构建读取该部署目录 `.incoming/` 中的 Ubuntu 基础文件系统、校验过的独立 Python 3.11 安装包、CA 证书与 Linux wheels。运行数据在 `data/`，首次导入的资料与头像快照在 `seed-members/`。

```sh
cd /home/user/ai-physics-portal
docker compose --project-directory . -f deploy/compose.portable.yml --profile public ps
docker compose --project-directory . -f deploy/compose.portable.yml up -d --build --wait portal
docker compose --project-directory . -f deploy/compose.portable.yml --profile public logs cloudflared
```

公开连接器只连到公开网段内的 `http://172.31.92.2:8788`。使用当前 Quick Tunnel 时，重建或重启连接器可能生成新域名。以容器日志中的 HTTPS 地址更新服务器 `.env` 的 `PUBLIC_BASE_URL`，重新创建后端容器，并同步门户的 `PUBLIC_API_BASE_URL`。固定域名需要命名隧道，将其源站设置为同一个公开监听地址。
