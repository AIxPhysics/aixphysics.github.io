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
.\.venv\Scripts\python.exe -m pytest -q --basetemp=.pytest_cache/fixtures
```

管理接口接受同源 HttpOnly 会话 Cookie。成员修改接口也接受包含 JSON `profile` 与 `avatarFile` 的 multipart 表单。管理端的 `isActive` 决定成员是否出现在公开列表。公开调用方应将 `avatarUrl`、`altAvatarUrl` 和 `portraitVariants[].url` 作为完整资源地址使用。

## ZeroTier 部署

在已有 SSH 访问权限的 Windows PowerShell 运行以下命令。脚本首先检查目标地址是否在 ZeroTier 网卡上、Docker Compose 是否可用，以及 80、443、8787 端口的监听情况。默认账号是 `mrjq`，应用部署目录为 `~/ai-physics-portal`。

```powershell
.\deploy_to_server.ps1 -PreflightOnly
.\deploy_to_server.ps1
```

Compose 将管理入口绑定在 `10.53.86.75:8787`，后端容器以非 root 账号运行，资源上限为 256 MB、0.5 CPU。SQLite、待审头像和公开头像均保存在部署目录的 `data/` 中。首次部署使用随机凭据，保存于本机 `backend/.deploy/initial-settings.env` 和服务器独立目录的 `.env`。重复部署保留服务器已有的密码、口令和签名密钥。使用不同 ZeroTier 地址时，通过 `-Server` 和 `-AdminCidrs` 同步调整服务器地址与允许访问的网段。

## 可选公网 HTTPS

在 Cloudflare 命名隧道里将公开 API 域名指向容器网络的 `http://public-proxy:8080`。通过当前 PowerShell 的 `TUNNEL_TOKEN` 环境变量传入该隧道的令牌，然后带公开源地址执行部署脚本。

```powershell
.\deploy_to_server.ps1 -PublicBaseUrl 'https://api.example.org'
```

将该 HTTPS 源地址配置为门户的 `PUBLIC_API_BASE_URL`。脚本会核查健康检查、验证码、成员接口的 GitHub Pages CORS，并检查公网的 `/admin` 和管理 API 返回 404。公开代理和管理监听位于不同入口。代理路径允许列表放在 [deploy/nginx-public.conf](deploy/nginx-public.conf) 中。

审批后可选归档到 GitHub。在部署目录的 `.env` 配置 `GITHUB_PAT`、`GITHUB_REPO` 和 `GITHUB_BRANCH` 后重新创建后端容器。归档记录与审批结果同时落库，后台任务用一次 Git 提交同步档案和头像，遇到临时失败会重试。
