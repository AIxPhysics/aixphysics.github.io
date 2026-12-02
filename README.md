# AI × PHYSICS 课题组门户网站

本仓库为 **AI + Physics（物理智能与自主系统课题组）** 宣传门户网站源码，采用 **暗调 4K 首屏 + 瑞士美术馆白底画册风** 视觉设计体系。支持课题组成员通过提交独立 Markdown 文件与自选头像自动更新网站。

---

## 一、 目录结构

```text
AI-Physics-homepage/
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

## 三、 课题组成员自助提交/更新个人主页指南

1. **方式一：在网页上可视化生成（推荐）**
   打开门户网站滚动至「学术团队」板块，点击 **`+ 成员自助导出个人档案 (.md)`** 按钮，填写个人信息并导出 `姓名拼音.md`：
   - 将 `.md` 文件上传至仓库 `01-content/members/` 目录；
   - 将自选头像照片上传至 `01-content/members/avatars/` 目录；
   - 提交（Commit / Pull Request）合并至 `main` 分支后，GitHub Actions 将在约 30 秒内自动更新公网主页。

2. **方式二：复制模板直接编写 Markdown**
   复制 `01-content/members/_TEMPLATE.md` 并重命名为 `你的姓名拼音.md`（去掉开头的 `_`），修改头部字段与 Markdown 正文即可。
