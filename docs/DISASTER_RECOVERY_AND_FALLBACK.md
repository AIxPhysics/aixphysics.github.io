# 服务器整机断电重启灾难恢复与双保险保底运维手册

本文档记录 **AI × Physics 课题组门户系统** 在极端基础设施故障（如宿主机彻底断电重启、校园网中断、公网随机隧道跳变、服务器迁移）下的**双保险自动兜底机制**与**标准灾难恢复流程（SOP / Standard Operating Procedure）**。

---

## 一、全链路双平面隔离与双保险架构

```mermaid
flowchart LR
  subgraph Public["公网访客与学生端"]
    Browser["访客 / 学生浏览器\n(localStorage 实时草稿箱 +\n断联应急离线包导出)"]
    GHP["GitHub Pages 静态门户\n(内置静态成员快照兜底)"]
    RawGH["GitHub Raw 最新配置\n(01-content/site.json)"]
  end

  subgraph Edge["公网接入平面 (仅放行公开 API)"]
    CF["Cloudflare Tunnel\n(临时隧道自愈 / 固定域名)"]
  end

  subgraph Server["ZeroTier 内网服务器 node01 (10.53.86.75)"]
    Portal["portal 容器\n(:8788 公开平面 / :8787 管理平面)"]
    TunnelFile["data/tunnel/current_url.txt\n(自动捕获最新隧道地址)"]
    DB[("data/portal.db\nSQLite WAL + 头像存储")]
  end

  subgraph AdminLAN["管理员本机 (ZeroTier 局域网)"]
    AdminUI["管理中枢 /admin\n(链路监控 + 一键导入离线包)"]
  end

  Browser -->|1. 秒级首屏与静态兜底| GHP
  Browser -->|2. 验证码与资料直推| CF
  Browser -.->|3. 旧隧道失效时动态寻址| RawGH
  CF -->|仅转发公开路由 /admin 物理 404| Portal
  CF -.->|重启生成新域名时写入| TunnelFile
  TunnelFile -.->|后台守护轮询自动热更新| Portal
  Portal -.->|若配置 GITHUB_PAT 自动推送新地址| RawGH
  Portal --> DB
  AdminUI -->|ZeroTier 内网直连 10.53.86.75:8787| Portal
```

---

## 二、双保险日常自动保底机制（无需人工介入）

### 1. 第一重保险：隧道容器重启自动自愈寻址
- **服务端自动捕获**：`cloudflared` 启动脚本 [run-tunnel.sh](../backend/deploy/run-tunnel.sh) 会在容器启动或重启时实时提取最新的 `https://*.trycloudflare.com` 随机公网域名，原子写入共享卷 `data/tunnel/current_url.txt`。
- **后端自动热覆盖与 GitHub 回写**：`portal` 后台协程 `sync_loop` 每 20 秒巡检一次 `current_url.txt`。一旦发现临时隧道域名发生变更（且管理员未手动锁定自定义固定域名）：
  1. 自动热更新 SQLite `portal_link_config` 中的公网根地址，无需重启后端容器；
  2. 若已配置 `GITHUB_PAT`，自动提交一次 Git Commit 更新 GitHub 仓库 `main` 分支的 `01-content/site.json`。
- **前端秒级动态热重连**：门户前端 [src/main.js](../src/main.js) 在请求默认 `apiBaseUrl` 超时或连接失败时，会自动拉取 GitHub `main` 分支最新 `01-content/site.json` 中的新地址并在浏览器端无感重试，无需等待 GitHub Pages 重新编译完成。

### 2. 第二重保险：前端实时防丢草稿箱 + 断联智能离线包导出导入
- **`localStorage` 实时草稿箱**：学生在「在线提交个人档案」弹窗中输入的文字与所选头像预览均实时保存在浏览器本地（不含口令与验证码），刷新网页、断网或误关浏览器重新打开后自动恢复，仅在在线推送成功后自动清空。
- **隐藏式断联应急通道**：平时后端在线时，界面仅展示干净的「验证码 + 口令直推后端」；**唯独当服务器物理断电或网络彻底中断导致无法回传时**，表单底部自动展开「服务器维护 · 导出应急离线档案包（`.aiphysics.json`）」卡片，将个人资料与头像图片打包为单文件下载。
- **管理台一键导入**：服务器恢复后，管理员在 `/admin` ->「成员申请审核」点击 **「导入离线应急包」** 选择学生发来的 `.aiphysics.json` 文件，系统将自动执行安全校验、剥离图片隐私 EXIF 并入库待审，一键审批上线。

---

## 三、极端场景一：服务器整机彻底断电重启恢复流程（SOP）

即便未来实验室停电或物理机被意外重启，恢复流程也极为简单：

### 第 1 步：确认宿主机通电后容器自动拉起
`portal` 与 `cloudflared` 在 [compose.portable.yml](../backend/deploy/compose.portable.yml) 中均已配置 `restart: unless-stopped`。宿主机开机启动 Docker 服务后，两个容器会自动后台恢复运行。可通过 SSH 登录服务器核验：

```bash
cd /home/user/ai-physics-portal
# 检查 ZeroTier 虚拟网卡是否已分配 10.53.86.75
ip -4 addr show | grep 10.53.86.75

# 检查双容器是否均为 Up / healthy 状态
docker compose --project-directory . -f deploy/compose.portable.yml --profile public ps
```

> 若因宿主机刚开机时网卡未就绪导致容器未启动，执行以下命令一键拉起：
> ```bash
> docker compose --project-directory . -f deploy/compose.portable.yml --profile public up -d
> ```

### 第 2 步：核验前后端公网链路对齐状态
1. 在管理员电脑浏览器打开 ZeroTier 内网管理台：`http://10.53.86.75:8787/admin`
2. 查看右上角状态胶囊或进入 **「链路与域名同步」** 页签：
   - **情况 A（已配置固定域名，或已配置 `GITHUB_PAT` 开启自动回写）**：系统已在开机后约 20～40 秒内全自动完成地址对齐，右上角显示绿色/琥珀色「已同步」，**无需任何手动操作**。
   - **情况 B（使用临时隧道且未配置 `GITHUB_PAT`）**：后端已自动从 `data/tunnel/current_url.txt` 读取到重启后的新隧道地址并填入输入框；您只需点击页面上的 **「复制 site.json 配置行」** 更新至前端仓库（或在页面下方填入一次 GitHub PAT 后点 **「一键同步当前后端地址至前端 GitHub」**）。

### 第 3 步：导入停电期间的离线应急档案包（如有）
若停电期间有同学通过应急通道导出了 `.aiphysics.json` 文件发给您：
1. 进入 `/admin` -> **「成员申请审核」** 页签；
2. 点击右上角 **「导入离线应急包」**，选中对应 `.aiphysics.json` 文件（支持多选批量导入）；
3. 核对无误后点击 **「✓ 审批通过并上线」** 即可完成发布。

---

## 四、极端场景二：服务器备份与整机迁移恢复

整套系统的全部持久化状态仅集中在 `/home/user/ai-physics-portal/` 下的两个位置：
- `.env`：管理员签名密钥、网络白名单配置（权限 `600`）
- `data/`：包含 `portal.db`（SQLite 数据库，含成员状态、待审记录、口令哈希与审计流水）及 `data/public/`（高清成员头像）

### 1. 冷备打包命令（在原服务器执行）
```bash
cd /home/user/ai-physics-portal
tar -czf ~/ai-physics-backup-$(date +%Y%m%d).tar.gz .env data/
```

### 2. 迁移至新服务器恢复命令
1. 在开发机运行 [deploy_to_server.ps1](../backend/deploy_to_server.ps1) 指向新服务器新的 ZeroTier IP 完成环境初始化；
2. 将备份包中的 `data/` 解压覆盖新服务器 `/home/user/ai-physics-portal/data/` 并重启 `portal` 容器即可无损恢复全部历史数据。

---

## 五、终极根治方案：绑定 Cloudflare 具名固定域名（Named Tunnel）

当课题组拥有任意一个自定义域名（例如 `xidian-aiphysics.cn`）时，可按以下 4 步将临时随机隧道升级为**终身永久不变**的固定域名：

1. 将域名 NS 接入 Cloudflare 免费版控制台，进入 **Zero Trust -> Networks -> Tunnels**；
2. 点击 **Create a tunnel -> Cloudflared**，命名为 `ai-physics-portal`，复制生成的 `TUNNEL_TOKEN`（以 `eyJ...` 开头的长字符串）；
3. 在该 Tunnel 的 **Public Hostname** 页面添加一条映射：
   - **Subdomain**: `api`（即最终固定地址为 `https://api.xidian-aiphysics.cn`）
   - **Service**: `HTTP` -> `172.31.92.2:8788`（对应 `compose.portable.yml` 中的公开平面监听地址；若使用标准 `docker-compose.yml` 则填 `public-proxy:8080`）
4. SSH 登录服务器编辑 `/home/user/ai-physics-portal/.env`，写入：
   ```ini
   PUBLIC_BASE_URL=https://api.xidian-aiphysics.cn
   TUNNEL_TOKEN=粘贴刚才复制的_eyJ_令牌
   ```
   随后执行：
   ```bash
   cd /home/user/ai-physics-portal
   docker compose --project-directory . -f deploy/compose.portable.yml --profile public up -d
   ```
   最后在 `/admin` 的「链路与域名同步」页将前端同步为 `https://api.xidian-aiphysics.cn`。自此以后，无论服务器或容器重启多少次，公网 API 域名永久恒定不变！
