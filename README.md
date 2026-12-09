# AI × PHYSICS 课题组门户网站

本仓库为 **AI + Physics（物理智能与自主系统课题组）** 宣传门户网站源码，采用 **暗调 4K 首屏 + 瑞士美术馆白底画册风** 视觉设计体系。支持课题组成员通过提交独立 Markdown 文件与自选头像自动更新网站。

---

## 一、 目录结构

```text
aixphysics.github.io/
├── 01-content/                  # 【日常内容维护目录】所有人只改这里！
│   ├── site.json                # 实验室名称、首屏标语、三大研究方向、地址与联系邮箱
│   ├── members/                 # 团队成员独立档案夹（每人一份 .md）
│   │   ├── _TEMPLATE.md         # 成员填写模板（复制改名即可，_ 开头文件不会显示）
│   │   ├── avatars/             # 成员自己挑选上传的头像文件夹（jpg / png / webp）
│   │   └── *.md                 # 大老板 (pi)、小老板 (copi)、博后/博士/硕士/校友档案
│   ├── resources/               # 实验室设备平台与算力设施 (.md)
│   └── moments/                 # 实验室学术交流与团建活动记录 (.md)
├── 02-media/                    # 【高清媒体目录】
│   ├── hero/                    # 首屏真 4K 视频 (hero-4k.mp4)、1080p 轻量流与首帧海报
│   ├── resources/               # 实验室硬件设施实拍照片
│   └── moments/                 # 实验室活动与日常纪实照片
├── src/                         # 网站前端视图与样式源码
├── scripts/                     # 实时内容加载插件与 4K 视频 FFmpeg 一键压缩脚本
└── .github/workflows/deploy.yml # 推送 main 分支后自动构建发布公网 GitHub Pages
```

---

## 二、 本地开发与构建

```bash
npm install      # 首次安装依赖
npm run dev      # 启动本地实时热更新预览 (http://localhost:5173)
npm run build    # 构建纯静态产物至 dist/
```

---

## 三、 课题组成员在线提交与后台审核体系

1. **成员在线安全提交（验证码 + 内部口令直推后端）**
   打开门户网站滚动至「学术团队」板块，点击 **`+ 成员在线提交个人档案`** 按钮，填写学术简介、上传个人头像，并输入课题组内部口令与算术验证码即可加密推送至服务器待审队列：
   - 表单内置 **`localStorage` 实时防丢草稿箱**，刷新或误关网页自动恢复已填内容；
   - 若遇服务器临时离线维护，表单会自动展开 **应急离线档案包（`.aiphysics.json`）** 导出通道，交由管理员在后台一键导入。

2. **管理员内网控制台与灾难恢复手册**
   - 管理员通过 ZeroTier 局域网访问 `/admin` 管理中枢，支持零刷新上下线拨动开关、在线审阅编辑、前后端链路健康监测与一键同步、离线应急包导入及全链路安全审计。
   - 服务器整机断电重启恢复、隧道自愈机制与固定域名绑定操作详见：[docs/DISASTER_RECOVERY_AND_FALLBACK.md](docs/DISASTER_RECOVERY_AND_FALLBACK.md) 与 [backend/README.md](backend/README.md)。
