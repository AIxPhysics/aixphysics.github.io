# AI × Physics 门户网站前后端分离接口契约、安全与服务器隔离部署规范 (BACKEND_SPEC v2.0)

本文档为前端（GitHub Pages 门户）与后端（部署于 ZeroTier 连接的实验室服务器 Docker 沙箱）之间的权威工程契约。
**严格边界要求**：本地后端全部代码必须位于 `e:\汽车电子\AI+physics\backend\` 目录内，严禁修改根目录下的前端代码及 `01-content/`、`02-media/` 原始文件。

---

## 1. 部署拓扑与双平面物理隔离要求

1. **服务器容器沙箱隔离**：
   - 独立部署目录（如 `/opt/ai-physics-portal` 或 `~/ai-physics-portal`），严禁污染宿主机科研 Python / Conda / CUDA 环境。
   - Docker 容器限制：`mem_limit: 256m`，`cpus: 0.50`，`restart: unless-stopped`，内部非特权用户运行，数据持久化挂载至 `./data:/app/storage`。
2. **管理平面（仅限 ZeroTier 虚拟内网直连）**：
   - 后端自托管响应式可视化管理控制台页面 `GET /admin`，供管理员在本机浏览器直接访问 `http://<服务器ZeroTier_IP>:8787/admin` 完成登录、审核、在线编辑成员资料、调整排序与修改课题组提交口令。
   - **中间件强制网段锁死**：所有 `/admin*` 与 `/api/v1/admin/*` 路由必须验证真实客户端来源：若请求带有公网隧道转发头（如 `CF-Connecting-IP`、`X-Forwarded-For` 非内网段）或来源 IP 不在 `ADMIN_ALLOWED_CIDRS`（默认 ZeroTier 网段与 `127.0.0.1`）内，一律直接返回 `404 Not Found`。
3. **公开平面（面向成员提交与门户读取）**：
   - 仅允许公开访问以下路径前缀：
     - `GET /api/v1/health`
     - `GET /api/v1/captcha`
     - `POST /api/v1/submissions`
     - `GET /api/v1/public/members`
     - `GET /api/v1/files/public/{filename}`
   - 配置严格 `CORS_ORIGINS`（默认包含 `https://aixphysics.github.io`、`https://mrjq-huang.github.io`、`http://localhost:5173`、`http://127.0.0.1:5173`）。

---

## 2. 数据结构契约 (`MemberPublicItem`)

`GET /api/v1/public/members` 返回如下 JSON 结构（与前端门户无缝兼容）：

```json
{
  "updatedAt": 1796265000000,
  "members": [
    {
      "id": "01-jiang-wen",
      "order": 1,
      "name": "姜文",
      "nameEn": "Wen Jiang",
      "role": "pi",
      "title": "西安电子科技大学“华山学者”领军教授 · 博士生导师 · 西电杭州研究院执行院长",
      "avatarUrl": "https://<public-api-host>/api/v1/files/public/jiang-wen-editorial.jpg",
      "altAvatarUrl": "",
      "portraitVariants": [
        { "label": "学术画境", "url": "..." },
        { "label": "大师棚拍", "url": "..." }
      ],
      "research": "AI × Physics 物理智能 · 智能汽车电子与多模态感知 · 复杂空间物理场调控与测量",
      "motto": "以物理第一性原理夯实智能感知底座...",
      "highlights": [
        "国家级领军人才 · 国家级青年人才 · 华山学者领军教授"
      ],
      "email": "jiangwen@mail.xidian.edu.cn",
      "github": "",
      "scholar": "https://scholar.google.com/...",
      "website": "https://faculty.xidian.edu.cn/JW1/zh_CN/index.htm",
      "bodyRaw": "Markdown 原始文本...",
      "bodyHtml": "<p>服务端安全转义渲染后的 HTML...</p>"
    }
  ]
}
```

合法 `role` 枚举值：`pi | copi | postdoc | phd | master | undergrad | alumni`（公开提交接口仅允许提交 `postdoc | phd | master | undergrad | alumni`，管理员可在后台修改为任意角色）。

---

## 3. REST API 详细规约

### 3.1 公开接口
- `GET /api/v1/health` -> `{"status": "ok", "version": "1.0.0"}`
- `GET /api/v1/captcha`（限流：15 次 / 分钟 / IP）
  -> `{"captchaId": "uuid", "svgDataUri": "data:image/svg+xml;base64,...", "expiresIn": 180}`
- `GET /api/v1/public/members`（支持 `ETag` 缓存，仅输出已审批且 `is_active=true` 的成员，按 `order ASC, id ASC` 排序）
- `POST /api/v1/submissions`（`multipart/form-data`，限流：5 次 / 小时 / IP）
  - 必填校验字段：`captchaId`, `captchaCode`（单次验证即销毁）, `inviteCode`（匹配系统当前课题组提交口令）
  - 业务字段：`name` (1..40), `nameEn` (1..60), `role`, `title` (<=80), `research` (<=160), `motto` (<=200), `email` (<=100), `github`, `scholar`, `website`, `bodyRaw` (<=5000), `targetMemberId` (选填，用于更新已有成员), `avatarFile` (选填图片 <=5MB，经魔数检测 + Pillow 重编码去 EXIF 存入 `storage/pending/`)
  - 返回 (`201 Created`)：`{"submissionId": "uuid", "status": "pending", "message": "提交成功，待管理员审核通过后将在门户展示。"}`

### 3.2 内网管理接口与自托管管理页（仅限 ZeroTier 内网 IP 访问）
- `GET /admin`：返回自包含的可视化管理员单页应用（支持登录、待审审批、在线编辑全部字段与头像、已上线成员增删改排序、修改提交口令与管理员密码、查看安全审计日志）。
- `POST /api/v1/admin/login`：校验 `username`, `password`, `captchaId`, `captchaCode`；同一 IP 15 分钟内失败满 5 次锁定 30 分钟返回 `429`；成功签发 JWT / HttpOnly Cookie。
- `GET /api/v1/admin/submissions?status=pending|approved|rejected|all`
- `PUT /api/v1/admin/submissions/{id}` & `POST /api/v1/admin/submissions/{id}/avatar`：管理员审核前在线编辑字段与替换头像。
- `POST /api/v1/admin/submissions/{id}/approve`：审批通过，将头像移入 `storage/public/`，写入或更新 `approved_members` 表（若配置了 `GITHUB_PAT` 则可选自动同步 `.md` 与头像至 GitHub 仓库）。
- `POST /api/v1/admin/submissions/{id}/reject`：驳回申请并清理待审临时图片。
- `GET /api/v1/admin/members` / `POST /api/v1/admin/members` / `PUT /api/v1/admin/members/{id}` / `DELETE /api/v1/admin/members/{id}`：全量已上线成员在线管理。
- `GET /api/v1/admin/settings` / `PUT /api/v1/admin/settings/invite-code` / `PUT /api/v1/admin/settings/password`
- `GET /api/v1/admin/audit-logs?limit=100`

---

## 4. 统一错误格式与环境变量模板

错误 JSON 格式：
```json
{
  "detail": "验证码错误或已过期，请点击刷新重试",
  "code": "INVALID_CAPTCHA | INVALID_INVITE_CODE | RATE_LIMITED | UNAUTHORIZED | VALIDATION_ERROR"
}
```

`.env.example` 模板：
```env
APP_ENV=production
SECRET_KEY=replace-with-64-char-random-hex
ADMIN_USERNAME=admin
ADMIN_INITIAL_PASSWORD=ChangeMe_Xidian_2026!
INITIAL_INVITE_CODE=XDU-AI-2026
ADMIN_ALLOWED_CIDRS=127.0.0.1/32,10.0.0.0/8,172.16.0.0/12,192.168.0.0/16
CORS_ORIGINS=https://aixphysics.github.io,https://mrjq-huang.github.io,http://localhost:5173,http://127.0.0.1:5173
PUBLIC_BASE_URL=http://<server-zerotier-or-public-host>:8787
DATABASE_URL=sqlite:///./storage/portal.db
# 可选：审批通过后自动同步归档至 GitHub 仓库触发静态站更新
GITHUB_REPO=AIxPhysics/aixphysics.github.io
GITHUB_BRANCH=main
GITHUB_PAT=
```
