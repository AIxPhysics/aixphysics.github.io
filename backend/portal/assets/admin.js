"use strict";

const $ = (id) => document.getElementById(id);
const ROOT = "/api/v1/admin";

const ROLES = {
  pi: "课题组负责人 · PI",
  copi: "青年导师 · Co-PI",
  postdoc: "博士后研究员",
  phd: "博士研究生",
  master: "硕士研究生",
  undergrad: "本科科研实习",
  alumni: "毕业校友",
};

const SUB_STATES = {
  pending: "待审核",
  approved: "已通过",
  rejected: "已驳回",
  all: "全部记录",
};

const AUDIT_LABELS = {
  "login.success": "管理员登录成功",
  "login.failed": "账号或密码错误",
  "login.invalid_captcha": "登录验证码校验失败",
  "login.locked": "触发防爆破登录锁定",
  "submission.invalid_captcha": "公开提交验证码错误",
  "submission.invalid_invite": "公开提交口令错误",
  "submission.created": "收到新成员档案申请",
  "submission.updated": "编辑待审成员档案",
  "submission.avatar_updated": "替换待审成员头像",
  "submission.approved": "审批通过成员申请",
  "submission.rejected": "驳回成员申请",
  "member.created": "新建课题组成员",
  "member.updated": "更新课题组成员状态/资料",
  "member.deleted": "删除课题组成员",
  "settings.invite_changed": "轮换课题组提交口令",
  "settings.password_failed": "修改密码时原密码错误",
  "settings.password_changed": "更新管理员登录密码",
  "settings.link_updated": "更新公网链路与同步配置",
  "tunnel.auto_healed": "隧道重启自动自愈同步",
  "submission.imported_offline": "导入离线应急档案包",
  "github.sync_success": "GitHub 成员档案自动归档成功",
  "github.frontend_url_synced": "一键同步后端地址至前端 GitHub",
};

let captchaId = "";
let activeTab = "members";
let memberFilter = "all";
let memberQuery = "";
let submissionFilter = "pending";
let auditQuery = "";
let viewSeq = 0;
let previewObjectUrl = "";

const avatarVersionMap = {};
const appState = {
  username: "admin",
  members: null,
  submissionsByStatus: {},
  linkReport: null,
  settings: null,
  logs: null,
};

function el(tag, text, className) {
  const element = document.createElement(tag);
  if (text !== undefined && text !== null) element.textContent = text;
  if (className) element.className = className;
  return element;
}

function toast(text, isError = false) {
  const stack = $("toast-stack");
  if (!stack || !text) return;
  const item = el("div", text, isError ? "toast error" : "toast");
  stack.append(item);
  window.setTimeout(() => {
    item.remove();
  }, 3400);
}

function showLoginError(text) {
  const box = $("login-alert");
  if (!box) return;
  box.textContent = text || "";
  box.hidden = !text;
}

function setBgSync(busyState) {
  const indicator = $("bg-sync-indicator");
  if (indicator) indicator.hidden = !busyState;
}

async function withBusy(control, task, errorBox = null) {
  if (control) control.disabled = true;
  try {
    if (errorBox) {
      errorBox.textContent = "";
      errorBox.hidden = true;
    }
    await task();
  } catch (err) {
    if (errorBox) {
      errorBox.textContent = err.message || "操作失败";
      errorBox.hidden = false;
    } else {
      toast(err.message || "请求失败", true);
    }
  } finally {
    if (control) control.disabled = false;
  }
}

async function apiRequest(path, method = "GET", payload) {
  const isJson = payload !== undefined && !(payload instanceof FormData);
  const response = await fetch(path, {
    method,
    credentials: "same-origin",
    cache: "no-store",
    headers: isJson ? { "Content-Type": "application/json" } : undefined,
    body: isJson ? JSON.stringify(payload) : payload,
  });
  if (response.status === 204) return null;
  const result = await response.json().catch(() => ({}));
  if (!response.ok) {
    const error = new Error(result.detail || `请求失败 (${response.status})`);
    error.status = response.status;
    if (
      response.status === 401 &&
      path !== ROOT + "/login" &&
      path !== ROOT + "/settings/password" &&
      !$("console").hidden
    ) {
      if ($("editor").open) $("editor").close();
      await enterSignIn();
    }
    throw error;
  }
  return result;
}

function formatTime(value) {
  return value ? new Date(value).toLocaleString("zh-CN", { hour12: false }) : "—";
}

function initialsOf(name = "", nameEn = "") {
  if (/[\u4e00-\u9fa5]/.test(name)) return name.slice(-2);
  return (nameEn || name || "AI")
    .split(/\s+/)
    .map((part) => part[0] || "")
    .join("")
    .toUpperCase()
    .slice(0, 2);
}

function buildAvatarNode(url, name, nameEn, bustKey = "") {
  const clean = (url || "").split("?")[0];
  const safe = /^\/api\/v1\/(admin|files\/public)\//.test(clean) || clean.startsWith("blob:");
  if (!safe) {
    return el("div", initialsOf(name, nameEn), "member-avatar");
  }
  const img = el("img", undefined, "member-avatar");
  img.alt = name || "成员头像";
  const ver = bustKey && avatarVersionMap[bustKey] ? `?v=${avatarVersionMap[bustKey]}` : "";
  img.src = clean.startsWith("blob:") ? url : clean + ver;
  return img;
}

function actionBtn(label, handler, className = "secondary-btn") {
  const btn = el("button", label, className);
  btn.type = "button";
  btn.onclick = () => withBusy(btn, handler);
  return btn;
}

/**
 * 行内二次确认按钮（替代阻塞页面的 window.confirm 弹窗）
 */
function confirmBtn(label, confirmLabel, onConfirm, className = "danger-btn") {
  const wrap = el("span", undefined, "row-actions");
  const trigger = el("button", label, className);
  trigger.type = "button";

  let resetTimer = 0;
  const restore = () => {
    window.clearTimeout(resetTimer);
    wrap.replaceChildren(trigger);
  };

  trigger.onclick = () => {
    const yes = el("button", confirmLabel, "danger-solid-btn sm-btn");
    yes.type = "button";
    const no = el("button", "取消", "secondary-btn sm-btn");
    no.type = "button";
    no.onclick = restore;
    yes.onclick = () =>
      withBusy(yes, async () => {
        window.clearTimeout(resetTimer);
        await onConfirm();
      });
    wrap.replaceChildren(yes, no);
    resetTimer = window.setTimeout(restore, 4500);
  };

  wrap.append(trigger);
  return wrap;
}

/* ================= 顶部 KPI 与链路胶囊实时同步 ================= */

function syncHeaderAndKpis() {
  const members = appState.members;
  const report = appState.linkReport;

  let activeCount = report?.stats?.activeMembers ?? null;
  let offlineCount = report?.stats?.inactiveMembers ?? null;
  if (Array.isArray(members)) {
    activeCount = members.filter((m) => m.isActive).length;
    offlineCount = members.filter((m) => !m.isActive).length;
  }
  const pendingSubs = Array.isArray(appState.submissionsByStatus.pending)
    ? appState.submissionsByStatus.pending.length
    : report?.stats?.pendingSubmissions ?? 0;

  if (activeCount !== null) {
    $("kpi-active").textContent = String(activeCount);
    $("badge-members").textContent = String(activeCount + (offlineCount || 0));
  }
  if (offlineCount !== null) {
    $("kpi-offline").textContent = String(offlineCount);
  }

  $("kpi-pending").textContent = String(pendingSubs);
  const subBadge = $("badge-submissions");
  subBadge.textContent = String(pendingSubs);
  subBadge.hidden = pendingSubs === 0;
  const pendingCard = document.querySelector('[data-jump-tab="submissions"]');
  if (pendingCard) pendingCard.classList.toggle("has-pending", pendingSubs > 0);
  $("kpi-pending-foot").textContent = pendingSubs > 0 ? `有 ${pendingSubs} 份待您审批` : "当前无积压申请";

  // 更新链路状态展示
  const pill = $("header-link-pill");
  const pillText = $("header-link-text");
  const kpiSync = $("kpi-sync");
  const kpiSyncFoot = $("kpi-sync-foot");
  const tabDot = $("badge-link-dot");

  pill.className = "link-pill";
  kpiSync.className = "kpi-value kpi-status-text";
  tabDot.className = "tab-dot";

  if (!report) {
    pill.classList.add("state-unknown");
    pillText.textContent = "正在探测链路…";
    kpiSync.textContent = "探测中…";
    return;
  }

  if (report.frontendPortalUrl) {
    $("open-portal-link").href = report.frontendPortalUrl;
  }

  const latency = report.backendHealth?.latencyMs != null ? ` · ${report.backendHealth.latencyMs}ms` : "";
  if (report.syncState === "synced") {
    if (report.domainType === "quick_tunnel") {
      pill.classList.add("state-quick");
      pillText.textContent = `临时隧道已同步${latency}`;
      kpiSync.textContent = "已同步 (临时域名)";
      kpiSync.classList.add("warn");
      kpiSyncFoot.textContent = "建议绑定固定域名防重启跳变";
      tabDot.classList.add("warn");
    } else {
      pill.classList.add("state-synced");
      pillText.textContent = `固定域名已同步${latency}`;
      kpiSync.textContent = "固定域名已绑定";
      kpiSync.classList.add("ok");
      kpiSyncFoot.textContent = `公网健康连通${latency}`;
      tabDot.classList.add("ok");
    }
  } else if (report.syncState === "mismatch") {
    pill.classList.add("state-error");
    pillText.textContent = "前后端地址不一致！";
    kpiSync.textContent = "地址待同步";
    kpiSync.classList.add("err");
    kpiSyncFoot.textContent = "点击一键推送新地址至前端";
    tabDot.classList.add("err");
  } else if (report.syncState === "tunnel_down") {
    pill.classList.add("state-error");
    pillText.textContent = "公网隧道离线 / 已跳变";
    kpiSync.textContent = "隧道未连通";
    kpiSync.classList.add("err");
    kpiSyncFoot.textContent = "内网正常 · 公网地址需更新";
    tabDot.classList.add("err");
  } else if (report.syncState === "unconfigured") {
    pill.classList.add("state-quick");
    pillText.textContent = "仅内网模式";
    kpiSync.textContent = "仅内网直连";
    kpiSync.classList.add("warn");
    kpiSyncFoot.textContent = "未配置公网隧道地址";
    tabDot.classList.add("warn");
  } else {
    pill.classList.add("state-unknown");
    pillText.textContent = "点击检测公网链路";
    kpiSync.textContent = "待探测";
    kpiSyncFoot.textContent = "点击核验前后端对齐状态";
  }
}

async function refreshLinkStatusInBackground(probe = true) {
  try {
    setBgSync(true);
    const report = await apiRequest(`${ROOT}/link-status?probe=${probe ? "true" : "false"}`);
    appState.linkReport = report;
    syncHeaderAndKpis();
    if (activeTab === "link") {
      renderLinkTab($("panel"));
    }
  } catch {
    // 后台静默探测不打断当前操作
  } finally {
    setBgSync(false);
  }
}

/* ================= 登录与退出流程 ================= */

async function refreshCaptcha() {
  captchaId = "";
  $("captcha").removeAttribute("src");
  const result = await apiRequest("/api/v1/captcha");
  if (!result.svgDataUri || !result.svgDataUri.startsWith("data:image/svg+xml;base64,")) {
    throw new Error("验证码响应格式异常");
  }
  $("captcha").src = result.svgDataUri;
  captchaId = result.captchaId;
  $("login-form").elements.captchaCode.value = "";
}

async function enterSignIn() {
  $("console").hidden = true;
  $("topbar-actions").hidden = true;
  $("signin").hidden = false;
  $("login-form").elements.password.value = "";
  showLoginError("");
  await refreshCaptcha();
}

async function signOut() {
  await apiRequest(ROOT + "/logout", "POST");
  appState.members = null;
  appState.submissionsByStatus = {};
  appState.linkReport = null;
  await enterSignIn();
  toast("已安全退出管理会话");
}

async function enterConsole(initialSettings) {
  if (initialSettings?.username) {
    appState.username = initialSettings.username;
    appState.settings = initialSettings;
  }
  $("admin-badge").textContent = appState.username;
  $("signin").hidden = true;
  $("topbar-actions").hidden = false;
  $("console").hidden = false;

  // 先极速读取本地统计，随后异步发起真实公网探测，绝不阻塞首屏渲染
  refreshLinkStatusInBackground(false).then(() => refreshLinkStatusInBackground(true));
  await switchTab(activeTab, false);
}

/* ================= 页签切换（缓存优先 + 无闪烁更新） ================= */

async function switchTab(nextTab, forceReload = false) {
  activeTab = nextTab;
  const seq = ++viewSeq;
  document.querySelectorAll("[data-tab]").forEach((btn) => {
    if (btn.dataset.tab === activeTab) btn.setAttribute("aria-current", "page");
    else btn.removeAttribute("aria-current");
  });

  const panel = $("panel");

  if (activeTab === "members") {
    if (appState.members && !forceReload) {
      renderMembersTab(panel);
      // 后台静默校验最新成员数据
      setBgSync(true);
      apiRequest(ROOT + "/members")
        .then((res) => {
          if (seq === viewSeq) {
            appState.members = res.members;
            syncHeaderAndKpis();
          }
        })
        .catch(() => {})
        .finally(() => setBgSync(false));
      return;
    }
    if (!appState.members) panel.replaceChildren(el("div", "正在加载学者名录…", "empty-state"));
    setBgSync(true);
    try {
      const res = await apiRequest(ROOT + "/members");
      if (seq !== viewSeq) return;
      appState.members = res.members;
      syncHeaderAndKpis();
      renderMembersTab(panel);
    } finally {
      setBgSync(false);
    }
    return;
  }

  if (activeTab === "submissions") {
    const cached = appState.submissionsByStatus[submissionFilter];
    if (cached && !forceReload) {
      renderSubmissionsTab(panel, cached);
    } else if (!cached) {
      panel.replaceChildren(el("div", "正在读取申请队列…", "empty-state"));
    }
    setBgSync(true);
    try {
      const [res, memRes] = await Promise.all([
        apiRequest(`${ROOT}/submissions?status=${submissionFilter}`),
        appState.members ? Promise.resolve({ members: appState.members }) : apiRequest(ROOT + "/members"),
      ]);
      if (seq !== viewSeq) return;
      appState.members = memRes.members;
      appState.submissionsByStatus[submissionFilter] = res.submissions;
      syncHeaderAndKpis();
      renderSubmissionsTab(panel, res.submissions);
    } finally {
      setBgSync(false);
    }
    return;
  }

  if (activeTab === "link") {
    if (appState.linkReport && !forceReload) {
      renderLinkTab(panel);
      return;
    }
    panel.replaceChildren(el("div", "正在探测公网隧道与 GitHub 前端配置…", "empty-state"));
    setBgSync(true);
    try {
      appState.linkReport = await apiRequest(ROOT + "/link-status?probe=true");
      if (seq !== viewSeq) return;
      syncHeaderAndKpis();
      renderLinkTab(panel);
    } finally {
      setBgSync(false);
    }
    return;
  }

  if (activeTab === "settings") {
    if (!appState.settings || forceReload) {
      appState.settings = await apiRequest(ROOT + "/settings");
    }
    if (seq !== viewSeq) return;
    renderSettingsTab(panel, appState.settings);
    return;
  }

  if (activeTab === "audit-logs") {
    if (!appState.logs || forceReload) {
      if (!appState.logs) panel.replaceChildren(el("div", "正在加载安全审计流水…", "empty-state"));
      setBgSync(true);
      try {
        const res = await apiRequest(ROOT + "/audit-logs");
        appState.logs = res.logs;
      } finally {
        setBgSync(false);
      }
    }
    if (seq !== viewSeq) return;
    renderAuditTab(panel, appState.logs || []);
  }
}

/* ================= 01. 成员管理（零刷新上下线拨动开关 + 实时检索） ================= */

function filterMembersList(list) {
  const q = memberQuery.trim().toLowerCase();
  return list.filter((m) => {
    if (memberFilter === "active" && !m.isActive) return false;
    if (memberFilter === "offline" && m.isActive) return false;
    if (memberFilter === "faculty" && m.role !== "pi" && m.role !== "copi") return false;
    if (memberFilter === "phd" && m.role !== "postdoc" && m.role !== "phd") return false;
    if (memberFilter === "master" && m.role !== "master") return false;
    if (memberFilter === "other" && m.role !== "undergrad" && m.role !== "alumni") return false;

    if (!q) return true;
    const hay = [m.name, m.nameEn, m.title, m.research, m.id, ROLES[m.role]].join(" ").toLowerCase();
    return hay.includes(q);
  });
}

function renderMembersTab(panel) {
  const prevScroll = window.scrollY;
  panel.replaceChildren();

  const head = el("div", undefined, "panel-head");
  const titleGroup = el("div", undefined, "panel-title-group");
  titleGroup.append(
    el("h2", "课题组成员与展示状态管理"),
    el("p", "点击右侧「在展 / 已下线」开关即可零刷新实时控制门户展示状态，无需重载页面。")
  );
  const headControls = el("div", undefined, "panel-controls");
  headControls.append(
    actionBtn("刷新列表", () => switchTab("members", true), "secondary-btn"),
    actionBtn("+ 新增学者档案", () => openEditor({}, "/members", false), "primary-btn")
  );
  head.append(titleGroup, headControls);

  // 筛选胶囊 + 搜索框
  const filterBar = el("div", undefined, "filter-bar");
  const pills = el("div", undefined, "pill-group");
  const filterDefs = [
    ["all", "全部"],
    ["active", "在展中"],
    ["offline", "已下线"],
    ["faculty", "PI & 青年导师"],
    ["phd", "博后 & 博士"],
    ["master", "硕士生"],
    ["other", "本科 & 校友"],
  ];

  const listWrap = el("div", undefined, "member-list");

  const repaintRowsOnly = () => {
    listWrap.replaceChildren();
    const filtered = filterMembersList(appState.members || []);
    if (!filtered.length) {
      listWrap.append(el("div", "没有匹配的成员档案。", "empty-state"));
      return;
    }
    for (const entry of filtered) {
      listWrap.append(createMemberRow(entry, repaintRowsOnly));
    }
  };

  for (const [key, label] of filterDefs) {
    const pill = el("button", label, key === memberFilter ? "filter-pill active" : "filter-pill");
    pill.type = "button";
    pill.onclick = () => {
      memberFilter = key;
      pills.querySelectorAll(".filter-pill").forEach((b, idx) => {
        b.classList.toggle("active", filterDefs[idx][0] === memberFilter);
      });
      repaintRowsOnly();
    };
    pills.append(pill);
  }

  const search = el("input", undefined, "search-input");
  search.type = "search";
  search.placeholder = "搜索姓名 / 拼音 / 研究方向 / ID…";
  search.value = memberQuery;
  search.oninput = () => {
    memberQuery = search.value;
    repaintRowsOnly();
  };

  filterBar.append(pills, search);
  repaintRowsOnly();
  panel.append(head, filterBar, listWrap);
  window.scrollTo({ top: prevScroll, behavior: "instant" });
}

function createMemberRow(entry, repaintRowsOnly) {
  const endpoint = "/members/" + entry.id;
  const row = el("div", undefined, entry.isActive ? "member-row" : "member-row is-offline");

  const avatarUrl = entry.avatar ? `${ROOT}/media/${encodeURIComponent(entry.avatar)}` : "";
  const avatarNode = buildAvatarNode(avatarUrl, entry.name, entry.nameEn, entry.id);

  const main = el("div", undefined, "member-main");
  const titleLine = el("div", undefined, "member-title-line");
  titleLine.append(
    el("span", entry.name, "member-name"),
    el("span", entry.nameEn || "", "member-en"),
    el("span", ROLES[entry.role] || entry.role, `role-tag role-${entry.role}`),
    el("span", `排序 #${entry.order}`, "order-chip")
  );
  const sub = el("div", [entry.title, entry.research].filter(Boolean).join(" · ") || "暂未填写头衔与研究方向", "member-sub");
  const idLine = el("div", `ID: ${entry.id}`, "member-id-line");
  main.append(titleLine, sub, idLine);

  // 原地乐观更新上下线开关（0ms 响应，绝不重刷面板）
  const presenceCell = el("div", undefined, "presence-cell");
  const switchBtn = el("button", undefined, entry.isActive ? "switch-btn is-on" : "switch-btn");
  switchBtn.type = "button";
  switchBtn.setAttribute("role", "switch");
  switchBtn.setAttribute("aria-checked", String(Boolean(entry.isActive)));
  const track = el("span", undefined, "switch-track");
  track.append(el("span", undefined, "switch-thumb"));
  const switchLabel = el("span", entry.isActive ? "主页在展" : "已下线隐藏");
  switchBtn.append(track, switchLabel);

  const applyVisualPresence = (online) => {
    entry.isActive = online;
    row.classList.toggle("is-offline", !online);
    switchBtn.classList.toggle("is-on", online);
    switchBtn.setAttribute("aria-checked", String(online));
    switchLabel.textContent = online ? "主页在展" : "已下线隐藏";
    syncHeaderAndKpis();
  };

  switchBtn.onclick = async () => {
    const prev = Boolean(entry.isActive);
    const next = !prev;
    switchBtn.disabled = true;
    applyVisualPresence(next);
    try {
      const updated = await apiRequest(ROOT + endpoint, "PUT", { isActive: next });
      Object.assign(entry, updated);
      applyVisualPresence(Boolean(updated.isActive));
      toast(
        updated.isActive
          ? `✓ 已将「${entry.name}」恢复上线展示`
          : `✓ 已将「${entry.name}」下线隐藏（档案已保留）`
      );
      if ((memberFilter === "active" && !updated.isActive) || (memberFilter === "offline" && updated.isActive)) {
        row.classList.add("is-removing");
        window.setTimeout(repaintRowsOnly, 200);
      }
    } catch (err) {
      applyVisualPresence(prev);
      toast(err.message || "切换展示状态失败", true);
    } finally {
      switchBtn.disabled = false;
    }
  };
  presenceCell.append(switchBtn);

  const actions = el("div", undefined, "row-actions");
  actions.append(
    actionBtn("编辑档案", () => openEditor(entry, endpoint, false), "secondary-btn sm-btn"),
    confirmBtn("删除", "确认删除", async () => {
      await apiRequest(ROOT + endpoint, "DELETE");
      row.classList.add("is-removing");
      appState.members = (appState.members || []).filter((m) => m.id !== entry.id);
      syncHeaderAndKpis();
      toast(`已永久删除成员「${entry.name}」`);
      window.setTimeout(() => {
        row.remove();
        if (!(appState.members || []).length) repaintRowsOnly();
      }, 200);
    }, "danger-btn sm-btn")
  );

  row.append(avatarNode, main, presenceCell, actions);
  return row;
}

/* ================= 02. 成员申请审核（原地卡片折叠动画 + 离线应急包导入） ================= */

function dataUriToBlob(dataUri) {
  const match = /^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/=\s]+)$/.exec(dataUri || "");
  if (!match) throw new Error("离线包内嵌头像格式不支持");
  const mime = match[1];
  const binary = window.atob(match[2].replace(/\s+/g, ""));
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  const ext = mime === "image/png" ? "png" : mime === "image/webp" ? "webp" : "jpg";
  return { blob: new Blob([bytes], { type: mime }), ext };
}

function renderSubmissionsTab(panel, entries) {
  const prevScroll = window.scrollY;
  panel.replaceChildren();

  const head = el("div", undefined, "panel-head");
  const titleGroup = el("div", undefined, "panel-title-group");
  titleGroup.append(
    el("h2", "成员自助提交审核中心"),
    el("p", "成员通过公开门户验证码与内部口令提交的档案将在此排队；若遇断网导出的 .aiphysics.json 应急包可在此一键导入。")
  );

  const filePicker = el("input");
  filePicker.type = "file";
  filePicker.accept = ".json,application/json";
  filePicker.multiple = true;
  filePicker.hidden = true;

  const importBtn = actionBtn("↥ 导入离线应急包", () => filePicker.click(), "primary-btn");
  filePicker.onchange = () => {
    const files = Array.from(filePicker.files || []);
    if (!files.length) return;
    withBusy(importBtn, async () => {
      let importedCount = 0;
      for (const file of files) {
        const rawText = await file.text();
        let pkg;
        try {
          pkg = JSON.parse(rawText);
        } catch {
          throw new Error(`文件「${file.name}」不是有效的 JSON 应急档案包`);
        }
        const profileObj = pkg?.profile && typeof pkg.profile === "object" ? pkg.profile : pkg;
        if (!profileObj || !profileObj.name || !profileObj.nameEn) {
          throw new Error(`文件「${file.name}」缺少姓名或英文名字段`);
        }
        const fd = new FormData();
        fd.set("profile", JSON.stringify(profileObj));
        if (pkg.avatarDataUri) {
          const { blob, ext } = dataUriToBlob(pkg.avatarDataUri);
          fd.set("avatarFile", blob, `offline-avatar.${ext}`);
        }
        if (Array.isArray(pkg.extraAvatarDataUris)) {
          pkg.extraAvatarDataUris.slice(0, 5).forEach((uri, idx) => {
            if (!uri) return;
            const { blob, ext } = dataUriToBlob(uri);
            fd.append("extraAvatarFiles", blob, `offline-extra-${idx + 1}.${ext}`);
          });
        }
        const created = await apiRequest(ROOT + "/submissions/import-offline", "POST", fd);
        if (!Array.isArray(appState.submissionsByStatus.pending)) {
          appState.submissionsByStatus.pending = [];
        }
        appState.submissionsByStatus.pending.unshift(created);
        delete appState.submissionsByStatus.all;
        importedCount += 1;
      }
      filePicker.value = "";
      submissionFilter = "pending";
      syncHeaderAndKpis();
      renderSubmissionsTab(panel, appState.submissionsByStatus.pending || []);
      toast(`✓ 已成功导入 ${importedCount} 份离线应急档案包，请核对后点击审批通过`);
    });
  };

  const headControls = el("div", undefined, "panel-controls");
  headControls.append(
    filePicker,
    importBtn,
    actionBtn("刷新队列", () => switchTab("submissions", true), "secondary-btn")
  );
  head.append(titleGroup, headControls);

  const filterBar = el("div", undefined, "filter-bar");
  const pills = el("div", undefined, "pill-group");
  for (const [key, label] of Object.entries(SUB_STATES)) {
    const pill = el("button", label, key === submissionFilter ? "filter-pill active" : "filter-pill");
    pill.type = "button";
    pill.onclick = () => {
      submissionFilter = key;
      switchTab("submissions", true);
    };
    pills.append(pill);
  }
  filterBar.append(pills);

  const list = el("div", undefined, "member-list");
  if (!entries.length) {
    list.append(el("div", `当前「${SUB_STATES[submissionFilter]}」列表为空。`, "empty-state"));
  } else {
    for (const entry of entries) {
      list.append(createSubmissionCard(entry, list));
    }
  }

  panel.append(head, filterBar, list);
  window.scrollTo({ top: prevScroll, behavior: "instant" });
}

function createSubmissionCard(entry, listContainer) {
  const endpoint = "/submissions/" + entry.id;
  const card = el("article", undefined, "submission-card");

  const top = el("div", undefined, "submission-top");
  const avatarNode = buildAvatarNode(entry.avatarUrl, entry.name, entry.nameEn, entry.id);

  const info = el("div", undefined, "member-main");
  const titleLine = el("div", undefined, "member-title-line");
  const matchedTarget = entry.targetMemberId
    ? (appState.members || []).find((m) => m.id === entry.targetMemberId)
    : null;
  const modeLabel = entry.targetMemberId
    ? `↻ 修改已有档案（${matchedTarget ? matchedTarget.name : entry.targetMemberId}）`
    : "✦ 新增成员申请";
  titleLine.append(
    el("span", entry.name, "member-name"),
    el("span", entry.nameEn || "", "member-en"),
    el("span", ROLES[entry.role] || entry.role, `role-tag role-${entry.role}`),
    el("span", SUB_STATES[entry.status] || entry.status, `status-badge st-${entry.status}`),
    el("span", modeLabel, entry.targetMemberId ? "status-badge st-pending" : "order-chip")
  );
  const sub = el(
    "div",
    [entry.title, entry.research, entry.email, `提交于 ${formatTime(entry.createdAt)}`].filter(Boolean).join(" · "),
    "member-sub"
  );
  info.append(titleLine, sub);

  const actions = el("div", undefined, "row-actions");
  if (entry.status === "pending") {
    actions.append(
      actionBtn("审阅 / 编辑", async () => {
        if (!appState.members) {
          const res = await apiRequest(ROOT + "/members");
          appState.members = res.members;
        }
        const target = entry.targetMemberId
          ? appState.members.find((m) => m.id === entry.targetMemberId)
          : null;
        openEditor({ ...target, ...entry }, endpoint, true);
      }, "secondary-btn sm-btn"),
      actionBtn("✓ 审批通过并上线", async () => {
        await apiRequest(ROOT + endpoint + "/approve", "POST");
        card.classList.add("is-removing");
        appState.submissionsByStatus.pending = (appState.submissionsByStatus.pending || []).filter(
          (item) => item.id !== entry.id
        );
        delete appState.submissionsByStatus.approved;
        delete appState.submissionsByStatus.all;
        // 同步刷新内存中的成员列表
        apiRequest(ROOT + "/members")
          .then((res) => {
            appState.members = res.members;
            syncHeaderAndKpis();
          })
          .catch(() => {});
        syncHeaderAndKpis();
        toast(`✓ 已批准「${entry.name}」并发布至公开门户`);
        window.setTimeout(() => {
          card.remove();
          if (!listContainer.children.length) {
            listContainer.append(el("div", "所有待审申请已处理完毕！", "empty-state"));
          }
        }, 210);
      }, "emerald-btn sm-btn"),
      confirmBtn("驳回", "确认驳回", async () => {
        await apiRequest(ROOT + endpoint + "/reject", "POST");
        card.classList.add("is-removing");
        appState.submissionsByStatus.pending = (appState.submissionsByStatus.pending || []).filter(
          (item) => item.id !== entry.id
        );
        delete appState.submissionsByStatus.rejected;
        delete appState.submissionsByStatus.all;
        syncHeaderAndKpis();
        toast(`已驳回「${entry.name}」的提交申请`);
        window.setTimeout(() => {
          card.remove();
          if (!listContainer.children.length) {
            listContainer.append(el("div", "所有待审申请已处理完毕！", "empty-state"));
          }
        }, 210);
      }, "danger-btn sm-btn")
    );
  }

  top.append(avatarNode, info, actions);
  card.append(top);

  if (Array.isArray(entry.extraAvatarUrls) && entry.extraAvatarUrls.length) {
    const strip = el("div", undefined, "extra-photo-strip");
    strip.append(el("span", `附带点击切换生活照 (${entry.extraAvatarUrls.length} 张)：`));
    for (const u of entry.extraAvatarUrls) {
      if (/^\/api\/v1\/admin\//.test(u)) {
        const thumb = el("img", undefined, "extra-thumb");
        thumb.alt = "生活照预览";
        thumb.src = u;
        strip.append(thumb);
      }
    }
    card.append(strip);
  }

  if (entry.bodyRaw || entry.motto) {
    const previewText = [entry.motto ? `「${entry.motto}」` : "", entry.bodyRaw || ""].filter(Boolean).join("\n\n");
    card.append(el("div", previewText, "submission-excerpt"));
  }
  return card;
}

/* ================= 03. 前后端链路与固定域名同步中心 ================= */

function renderLinkTab(panel) {
  panel.replaceChildren();
  const r = appState.linkReport || {};

  const head = el("div", undefined, "panel-head");
  const titleGroup = el("div", undefined, "panel-title-group");
  titleGroup.append(
    el("h2", "前后端链路拓扑与固定域名同步中心"),
    el("p", "实时监测 GitHub Pages 静态前端与 ZeroTier 内网后端的公网隧道对齐状态；即便临时域名跳变也可在此一键修复。")
  );
  const headBtns = el("div", undefined, "panel-controls");
  headBtns.append(
    actionBtn("立即重新探测链路", async () => {
      appState.linkReport = await apiRequest(ROOT + "/link-status?probe=true");
      syncHeaderAndKpis();
      renderLinkTab(panel);
      toast("✓ 已完成公网隧道与 GitHub 配置实时核验");
    }, "secondary-btn"),
    actionBtn("一键同步当前后端地址至前端 GitHub", async () => {
      const res = await apiRequest(ROOT + "/link-sync-frontend", "POST");
      toast(
        res.changed
          ? `✓ 已推送至 GitHub (${res.commitSha.slice(0, 7)})，约 40 秒后前端部署生效`
          : "✓ 前端 GitHub 配置已与当前后端地址完全一致，无需重复提交"
      );
      appState.linkReport = await apiRequest(ROOT + "/link-status?probe=true");
      syncHeaderAndKpis();
      renderLinkTab(panel);
    }, "accent-btn")
  );
  head.append(titleGroup, headBtns);

  // 诊断横幅
  let diagClass = "diagnosis-banner";
  let diagTitle = "链路状态待核验";
  if (r.syncState === "synced") {
    diagClass += r.domainType === "quick_tunnel" ? " diag-warn" : " diag-ok";
    diagTitle =
      r.domainType === "quick_tunnel"
        ? "当前前后端通信正常 · 正在使用 Cloudflare 临时随机隧道"
        : "前后端固定域名已绑定且通信健康";
  } else if (r.syncState === "mismatch") {
    diagClass += " diag-err";
    diagTitle = "检测到前后端 API 地址不一致（前端仍指向旧地址）";
  } else if (r.syncState === "tunnel_down") {
    diagClass += " diag-err";
    diagTitle = "后端公网隧道当前无法访问（可能已重启跳变）";
  } else if (r.syncState === "unconfigured") {
    diagClass += " diag-warn";
    diagTitle = "当前处于纯 ZeroTier 内网模式";
  }

  const banner = el("div", undefined, diagClass);
  const diagCopy = el("div", undefined, "diagnosis-copy");
  diagCopy.append(el("strong", diagTitle), el("p", r.diagnosis || "点击右上角「立即重新探测链路」查看详情。"));
  banner.append(diagCopy);

  // 三节点可视化拓扑图
  const topo = el("div", undefined, "topology-grid");

  // 节点 1：GitHub Pages 前端
  const frontendMatched = r.frontendConfiguredApiUrl && r.frontendConfiguredApiUrl === r.backendPublicUrl;
  const nodeFront = el("div", undefined, `topo-node ${frontendMatched ? "node-ok" : r.frontendConfiguredApiUrl !== null ? "node-err" : ""}`);
  nodeFront.append(
    el("div", "NODE 01 // 公开静态门户 (GitHub Pages)", "topo-step"),
    el("div", "访客端浏览器前端", "topo-title"),
    el("div", `前端当前读取 API: ${r.frontendConfiguredApiUrl || "(未读取或未配置)"}`, "topo-url"),
    el("div", `仓库: ${r.githubRepo || "—"} (${r.githubBranch || "main"}) · 来源: ${r.frontendReadSource || "—"}`, "topo-meta")
  );

  const arrow1 = el("div", undefined, `topo-arrow ${frontendMatched ? "arrow-ok" : "arrow-err"}`);
  arrow1.append(el("span", frontendMatched ? "⇄ 地址一致" : "✕ 地址失步"), el("span", "CORS / HTTPS"));

  // 节点 2：公网网关 / 固定域名
  const healthOk = Boolean(r.backendHealth?.ok);
  const nodeGateway = el(
    "div",
    undefined,
    `topo-node ${healthOk ? (r.domainType === "quick_tunnel" ? "node-warn" : "node-ok") : "node-err"}`
  );
  const domainLabel =
    r.domainType === "custom_domain"
      ? "固定自定义域名（永久不变）"
      : r.domainType === "quick_tunnel"
        ? "临时随机隧道（容器重启会变）"
        : "未配置公网网关";
  const healthText = r.backendHealth?.checked
    ? healthOk
      ? `✓ 公网探测正常 (HTTP 200 · ${r.backendHealth.latencyMs}ms)`
      : `✕ 公网探测失败 (${r.backendHealth.error || "连接超时"})`
    : "尚未探测公网连通性";
  nodeGateway.append(
    el("div", "NODE 02 // 公网接入层 (Cloudflare Tunnel)", "topo-step"),
    el("div", domainLabel, "topo-title"),
    el("div", r.backendPublicUrl || "(未配置 PUBLIC_BASE_URL)", "topo-url"),
    el("div", healthText, "topo-meta")
  );

  const arrow2 = el("div", undefined, "topo-arrow arrow-ok");
  arrow2.append(el("span", "⇄ 安全反代"), el("span", "/admin 已拦截"));

  // 节点 3：ZeroTier 内网服务器
  const nodeServer = el("div", undefined, "topo-node node-ok");
  nodeServer.append(
    el("div", "NODE 03 // ZeroTier 内网后端 (node01)", "topo-step"),
    el("div", "本机管理直连 · 永不掉线", "topo-title"),
    el("div", window.location.origin + "/admin", "topo-url"),
    el(
      "div",
      `SQLite WAL 在线 · 隧道自愈监听: ${r.autoTunnelDetectedUrl ? "已就绪 ✓" : "待触发"} · GitHub Token: ${r.githubPatConfigured ? "已配置 ✓" : "未配置"}`,
      "topo-meta"
    )
  );

  topo.append(nodeFront, arrow1, nodeGateway, arrow2, nodeServer);

  // 下方双栏：左栏热修改配置，右栏固定域名原理与应急指南
  const cols = el("div", undefined, "two-col-cards");

  const configCard = el("div", undefined, "sub-card");
  configCard.append(
    el("h3", "公网网关地址与 GitHub 自动同步配置"),
    el("p", "在此保存新隧道域名或固定域名无需重启服务器容器，将立即热更新成员头像公网 URL。", "hint")
  );

  const form = el("form", undefined, "form-stack");
  const pubInput = createLabeledInput(
    form,
    "publicBaseUrl",
    "当前后端公网根地址（不含末尾斜杠与路径）",
    r.publicBaseOverride || r.backendPublicUrl || "",
    { placeholder: "例如 https://api.yourdomain.com 或 https://xxx.trycloudflare.com", max: 300 }
  );
  const portalInput = createLabeledInput(
    form,
    "frontendPortalUrl",
    "公开静态门户地址",
    r.frontendPortalUrl || "https://mrjq-huang.github.io/AI-Physics-homepage/",
    { placeholder: "https://mrjq-huang.github.io/AI-Physics-homepage/", max: 300 }
  );
  const patInput = createLabeledInput(
    form,
    "githubPat",
    r.githubPatConfigured
      ? "GitHub Fine-grained PAT（已配置 ✓ 留空则保持原 Token 不变）"
      : "GitHub Fine-grained PAT（选填，开启一键同步前端与自动归档需配置）",
    "",
    {
      type: "password",
      placeholder: r.githubPatConfigured ? "••••••••（留空保持不变，输入新值则覆盖）" : "github_pat_...（仅需仓库 Contents 读写权限）",
      max: 300,
    }
  );

  const formBtns = el("div", undefined, "row-actions");
  const saveCfgBtn = el("button", "保存配置并立即探测", "primary-btn");
  saveCfgBtn.type = "submit";
  const copyJsonBtn = actionBtn("复制 site.json 配置行", async () => {
    const snippet = `"apiBaseUrl": "${(pubInput.value || r.backendPublicUrl || "").trim().replace(/\/+$/, "")}"`;
    await navigator.clipboard.writeText(snippet);
    toast("✓ 已复制 apiBaseUrl 配置片段到剪贴板");
  }, "secondary-btn");
  formBtns.append(saveCfgBtn, copyJsonBtn);
  form.append(formBtns);

  form.onsubmit = (ev) => {
    ev.preventDefault();
    withBusy(saveCfgBtn, async () => {
      const payload = {
        publicBaseUrl: pubInput.value.trim(),
        frontendPortalUrl: portalInput.value.trim(),
      };
      if (patInput.value.trim()) {
        payload.githubPat = patInput.value.trim();
      }
      appState.linkReport = await apiRequest(ROOT + "/link-config", "PUT", payload);
      syncHeaderAndKpis();
      renderLinkTab(panel);
      toast("✓ 链路配置已热更新生效");
    });
  };
  configCard.append(form);

  // 右栏说明卡片
  const guideCard = el("div", undefined, "sub-card");
  guideCard.append(
    el("h3", "关于绑定固定域名与跳变恢复机制"),
    el("p", "解答「绑定什么」「跳变后是否失联」以及「如何永久固定」：", "hint")
  );
  const ul = el("ul", undefined, "guide-list");

  const li1 = el("li");
  li1.append(
    el("strong", "1. 绑定固定域名绑的是什么？"),
    document.createTextNode(
      "绑的是您名下的任意自定义域名（例如在阿里云/腾讯云/Cloudflare 注册的二级子域名 api.aiphysics.cn），通过 Cloudflare Zero Trust 创建具名隧道（Named Tunnel）指向本服务器容器 8787 端口。绑定后公网地址永久恒定，断电重启绝不跳变。"
    )
  );

  const li2 = el("li");
  li2.append(
    el("strong", "2. 临时域名变化了会导致怎么改都连不上前端吗？"),
    document.createTextNode(
      "绝不会！您的管理后台走的是 ZeroTier 内网（10.53.86.75:8787/admin），永远直连可控。临时域名跳变只会导致公网静态网页仍请求旧地址；此时只需在左侧填入新隧道地址保存，再点右上角「一键同步至前端 GitHub」，约 40 秒即可恢复如初！"
    )
  );

  const li3 = el("li");
  li3.append(
    el("strong", "3. 前端 site.json 对齐预览"),
    document.createTextNode("前端仓库 01-content/site.json 只需与当前后端公网根地址一致："),
    el("div", `{\n  "apiBaseUrl": "${r.backendPublicUrl || "https://api.yourdomain.com"}"\n}`, "code-snippet")
  );

  ul.append(li1, li2, li3);
  guideCard.append(ul);

  cols.append(configCard, guideCard);
  panel.append(head, banner, topo, cols);
}

/* ================= 04. 安全与口令设置 ================= */

function renderSettingsTab(panel, result) {
  panel.replaceChildren();
  const head = el("div", undefined, "panel-head");
  const titleGroup = el("div", undefined, "panel-title-group");
  titleGroup.append(
    el("h2", "门户安全凭证与提交口令管理"),
    el("p", `当前登录管理员：${result.username} · 所有口令均采用 Argon2id 抗暴力破解哈希存储。`)
  );
  head.append(titleGroup);

  const cols = el("div", undefined, "two-col-cards");

  // 提交口令卡片
  const inviteCard = el("div", undefined, "sub-card");
  inviteCard.append(
    el("h3", "轮换课题组内部提交口令"),
    el("p", "学生在门户点击「+ 成员在线提交个人档案」时必须输入此口令才能推送至待审队列。", "hint")
  );
  const inviteForm = el("form", undefined, "form-stack");
  const inviteInput = createLabeledInput(inviteForm, "inviteCode", "新提交口令（至少 8 个字符）", "", {
    type: "password",
    required: true,
    min: 8,
    max: 160,
    placeholder: "例如 Xidian-AI-Physics-2026",
  });
  const inviteBtns = el("div", undefined, "row-actions");
  const toggleShow = el("button", "显示明文", "secondary-btn");
  toggleShow.type = "button";
  toggleShow.onclick = () => {
    const showing = inviteInput.type === "text";
    inviteInput.type = showing ? "password" : "text";
    toggleShow.textContent = showing ? "显示明文" : "隐藏明文";
  };
  const inviteSave = el("button", "更新提交口令", "primary-btn");
  inviteSave.type = "submit";
  inviteBtns.append(inviteSave, toggleShow);
  inviteForm.append(inviteBtns);

  inviteForm.onsubmit = (ev) => {
    ev.preventDefault();
    withBusy(inviteSave, async () => {
      await apiRequest(ROOT + "/settings/invite-code", "PUT", { inviteCode: inviteInput.value });
      inviteForm.reset();
      inviteInput.type = "password";
      toggleShow.textContent = "显示明文";
      toast("✓ 课题组提交口令已更新并即刻生效");
    });
  };
  inviteCard.append(inviteForm);

  // 管理员密码卡片
  const pwdCard = el("div", undefined, "sub-card");
  pwdCard.append(
    el("h3", "修改管理员登录密码"),
    el("p", "更新密码后将自动吊销所有旧浏览器 Cookie 会话，需使用新密码重新登录。", "hint")
  );
  const pwdForm = el("form", undefined, "form-stack");
  createLabeledInput(pwdForm, "currentPassword", "当前管理员密码", "", {
    type: "password",
    required: true,
    autocomplete: "current-password",
  });
  createLabeledInput(pwdForm, "newPassword", "新管理员密码（至少 12 个字符）", "", {
    type: "password",
    required: true,
    min: 12,
    max: 200,
    autocomplete: "new-password",
  });
  const pwdSave = el("button", "更新密码并重新登录", "primary-btn");
  pwdSave.type = "submit";
  pwdForm.append(pwdSave);
  pwdForm.onsubmit = (ev) => {
    ev.preventDefault();
    withBusy(pwdSave, async () => {
      const data = Object.fromEntries(new FormData(pwdForm));
      await apiRequest(ROOT + "/settings/password", "PUT", data);
      await enterSignIn();
      toast("✓ 管理员密码已更新，请使用新密码登录");
    });
  };
  pwdCard.append(pwdForm);

  cols.append(inviteCard, pwdCard);
  panel.append(head, cols);
}

/* ================= 05. 安全审计日志 ================= */

function renderAuditTab(panel, logs) {
  panel.replaceChildren();
  const head = el("div", undefined, "panel-head");
  const titleGroup = el("div", undefined, "panel-title-group");
  titleGroup.append(
    el("h2", "全链路安全审计日志"),
    el("p", "完整记录登录鉴权、验证码防刷拦截、成员上下线变更与 GitHub 同步流水。")
  );
  head.append(titleGroup, actionBtn("刷新日志", () => switchTab("audit-logs", true), "secondary-btn"));

  const filterBar = el("div", undefined, "filter-bar");
  const search = el("input", undefined, "search-input");
  search.type = "search";
  search.placeholder = "筛选事件 / IP / 目标 ID…";
  search.value = auditQuery;
  filterBar.append(el("span", `共加载最近 ${logs.length} 条记录`, "kpi-foot"), search);

  const table = el("div", undefined, "audit-table");
  const renderRows = () => {
    table.replaceChildren();
    const q = auditQuery.trim().toLowerCase();
    const filtered = logs.filter((r) => {
      if (!q) return true;
      const label = AUDIT_LABELS[r.action] || r.action;
      return [label, r.action, r.ip, r.actor, r.target].filter(Boolean).join(" ").toLowerCase().includes(q);
    });
    if (!filtered.length) {
      table.append(el("div", "暂无匹配的审计记录。", "empty-state"));
      return;
    }
    for (const row of filtered) {
      const line = el("div", undefined, "audit-row");
      const isAlert = /failed|invalid|locked/.test(row.action);
      const badge = el(
        "span",
        isAlert ? "安全拦截" : row.action.startsWith("github.") ? "链路同步" : "管理操作",
        `status-badge ${isAlert ? "st-rejected" : row.action.startsWith("github.") ? "st-approved" : "st-pending"}`
      );
      const detail = el("div");
      detail.append(
        el("strong", AUDIT_LABELS[row.action] || row.action),
        el("div", [row.actor ? `操作人: ${row.actor}` : "", row.target ? `目标: ${row.target}` : "", `IP: ${row.ip}`].filter(Boolean).join(" · "), "member-id-line")
      );
      line.append(badge, detail, el("span", formatTime(row.time), "audit-time"));
      table.append(line);
    }
  };

  search.oninput = () => {
    auditQuery = search.value;
    renderRows();
  };

  renderRows();
  panel.append(head, filterBar, table);
}

/* ================= 通用表单构建与弹窗编辑器 ================= */

function createSelect(values, selectedValue) {
  const select = el("select");
  for (const [key, label] of Object.entries(values)) {
    const opt = el("option", label);
    opt.value = key;
    select.append(opt);
  }
  select.value = selectedValue;
  return select;
}

function createLabeledInput(parent, name, label, value, options = {}) {
  if (options.type === "checkbox") {
    const wrap = el("label", undefined, "checkbox-row");
    const input = el("input");
    input.type = "checkbox";
    input.name = name;
    input.checked = Boolean(value);
    wrap.append(input, el("span", label));
    parent.append(wrap);
    return input;
  }

  const wrap = el("label", undefined, options.wide ? "field wide" : "field");
  wrap.append(el("span", label));
  const input = options.values
    ? createSelect(options.values, value)
    : el(options.multiline ? "textarea" : "input");
  input.name = name;
  if (input.tagName === "INPUT") input.type = options.type || "text";
  if (input.type !== "file") input.value = value ?? "";
  if (options.max) input.maxLength = options.max;
  if (options.min) input.minLength = options.min;
  if (options.required) input.required = true;
  if (options.placeholder) input.placeholder = options.placeholder;
  if (options.autocomplete) input.autocomplete = options.autocomplete;
  wrap.append(input);
  parent.append(wrap);
  return input;
}

function openEditor(entry, endpoint, isReview) {
  const fields = $("fields");
  fields.replaceChildren();
  const errorBox = $("editor-error");
  errorBox.hidden = true;
  errorBox.textContent = "";

  if (previewObjectUrl) {
    URL.revokeObjectURL(previewObjectUrl);
    previewObjectUrl = "";
  }

  $("editor-kicker").textContent = isReview
    ? "SUBMISSION REVIEW // 审核与修订申请"
    : entry.id
      ? `EDIT MEMBER // ${entry.id}`
      : "CREATE MEMBER // 新增课题组成员";
  $("editor-title").textContent = isReview ? `审阅申请：${entry.name || ""}` : entry.id ? `编辑档案：${entry.name}` : "新增课题组成员";

  if (!isReview && !entry.id) {
    createLabeledInput(fields, "id", "自定义成员 ID（选填，英文小写与连字符，如 zhang-san）", "", {
      max: 80,
      placeholder: "留空则自动生成唯一 UUID",
    });
  }

  const basicSpecs = [
    ["name", "中文姓名 *", 40, true],
    ["nameEn", "英文名 / 拼音 *", 60, true],
    ["title", "年级 / 学术头衔", 80, false],
    ["research", "核心研究方向", 160, false],
    ["motto", "学术格言 / 一句话签名", 200, false],
    ["email", "电子邮箱", 100, false],
    ["website", "个人主页 / 西电教师主页 URL", 500, false],
    ["scholar", "Google Scholar 链接", 500, false],
    ["github", "GitHub 主页链接", 500, false],
  ];

  for (const [key, label, max, req] of basicSpecs) {
    createLabeledInput(fields, key, label, entry[key], { max, required: req });
  }

  createLabeledInput(fields, "role", "学术梯队角色", entry.role || "master", { values: ROLES });
  createLabeledInput(fields, "order", "主页展示排序权重（越小越靠前）", entry.order ?? 100, {
    type: "number",
    required: true,
  });
  createLabeledInput(fields, "isActive", "立即在公开门户上线展示", entry.isActive ?? true, { type: "checkbox" });

  if (isReview) {
    createLabeledInput(fields, "targetMemberId", "关联覆盖已有成员 ID（留空则为新增成员）", entry.targetMemberId || "", {
      max: 80,
    });
  }

  createLabeledInput(fields, "avatar", "主头像文件名（选填，上传新头像后会自动填充）", entry.avatar || "", { max: 115 });
  createLabeledInput(fields, "altAvatar", "备用彩蛋头像文件名（选填，点击头像切换第 1 张）", entry.altAvatar || "", { max: 115 });
  if (!isReview) {
    createLabeledInput(
      fields,
      "extraAvatars",
      "更多生活照文件名列表（选填，每行一个已入库文件名，最多 5 张）",
      (entry.extraAvatars || []).join("\n"),
      { wide: true, multiline: true }
    );
  }

  createLabeledInput(
    fields,
    "portraits",
    "多风格肖像切换（PI 专用，每行格式：风格名称|图片文件名）",
    (entry.portraits || []).map(({ label, filename }) => `${label}|${filename}`).join("\n"),
    { wide: true, multiline: true }
  );

  createLabeledInput(
    fields,
    "highlights",
    "代表性学术亮点徽章（每行一条）",
    (entry.highlights || []).join("\n"),
    { wide: true, multiline: true }
  );

  createLabeledInput(fields, "bodyRaw", "个人详情介绍（支持 Markdown 语法）", entry.bodyRaw || "", {
    wide: true,
    multiline: true,
    max: 5000,
  });

  // 头像即时预览与上传栏
  const uploadWrap = el("div", undefined, "wide avatar-upload-row");
  const initialAvatarUrl = isReview
    ? entry.avatarUrl || ""
    : entry.avatar
      ? `${ROOT}/media/${encodeURIComponent(entry.avatar)}`
      : entry.avatarUrl || "";
  let previewNode = buildAvatarNode(initialAvatarUrl, entry.name, entry.nameEn, entry.id);

  const fileFieldWrap = el("div", undefined, "member-main");
  const fileInput = createLabeledInput(fileFieldWrap, "avatarFile", "上传 / 替换高清头像（JPG、PNG、WebP，自动剥离隐私 EXIF）", "", {
    type: "file",
  });
  fileInput.accept = "image/jpeg,image/png,image/webp";
  fileInput.onchange = () => {
    const file = fileInput.files?.[0];
    if (!file) return;
    if (previewObjectUrl) URL.revokeObjectURL(previewObjectUrl);
    previewObjectUrl = URL.createObjectURL(file);
    const nextPreview = buildAvatarNode(previewObjectUrl, entry.name, entry.nameEn);
    uploadWrap.replaceChild(nextPreview, previewNode);
    previewNode = nextPreview;
  };
  uploadWrap.append(previewNode, fileFieldWrap);
  fields.append(uploadWrap);

  $("editor-form").onsubmit = (event) => {
    event.preventDefault();
    withBusy(
      $("save"),
      async () => {
        const raw = Object.fromEntries(new FormData(event.target));
        delete raw.avatarFile;
        if ("id" in raw && !raw.id.trim()) delete raw.id;
        raw.order = Number(raw.order);
        raw.isActive = event.target.elements.isActive.checked;
        for (const key of ["avatar", "altAvatar", "targetMemberId"]) {
          if (key in raw) raw[key] = raw[key].trim() || null;
        }
        raw.highlights = raw.highlights
          .split("\n")
          .map((line) => line.trim())
          .filter(Boolean);
        if ("extraAvatars" in raw) {
          raw.extraAvatars = raw.extraAvatars
            .split("\n")
            .map((line) => line.trim())
            .filter(Boolean)
            .slice(0, 5);
        }
        raw.portraits = raw.portraits
          .split("\n")
          .filter((line) => line.trim())
          .map((line) => {
            const sep = line.indexOf("|");
            if (sep < 1) throw new Error("多风格肖像每行格式必须为：风格名称|文件名");
            return { label: line.slice(0, sep).trim(), filename: line.slice(sep + 1).trim() };
          });

        const file = fileInput.files?.[0];
        if (isReview) {
          let updatedSub = await apiRequest(ROOT + endpoint, "PUT", raw);
          if (file) {
            const fd = new FormData();
            fd.set("avatarFile", file);
            updatedSub = await apiRequest(ROOT + endpoint + "/avatar", "POST", fd);
            avatarVersionMap[entry.id] = Date.now();
          }
          const list = appState.submissionsByStatus[submissionFilter];
          if (Array.isArray(list)) {
            const idx = list.findIndex((item) => item.id === entry.id);
            if (idx >= 0) list[idx] = { ...list[idx], ...updatedSub };
          }
          $("editor").close();
          toast("✓ 待审申请内容已保存更新");
          renderSubmissionsTab($("panel"), appState.submissionsByStatus[submissionFilter] || []);
        } else {
          let savedMember;
          const method = entry.id ? "PUT" : "POST";
          if (file) {
            const fd = new FormData();
            fd.set("profile", JSON.stringify(raw));
            fd.set("avatarFile", file);
            savedMember = await apiRequest(ROOT + endpoint, method, fd);
          } else {
            savedMember = await apiRequest(ROOT + endpoint, method, raw);
          }
          avatarVersionMap[savedMember.id] = Date.now();
          if (!Array.isArray(appState.members)) appState.members = [];
          const existingIdx = appState.members.findIndex((m) => m.id === savedMember.id);
          if (existingIdx >= 0) {
            appState.members[existingIdx] = savedMember;
          } else {
            appState.members.push(savedMember);
          }
          appState.members.sort((a, b) => a.order - b.order || a.id.localeCompare(b.id));
          syncHeaderAndKpis();
          $("editor").close();
          toast(entry.id ? `✓ 已保存「${savedMember.name}」的档案修改` : `✓ 已新增成员「${savedMember.name}」`);
          if (activeTab === "members") renderMembersTab($("panel"));
        }
      },
      errorBox
    );
  };

  $("editor").showModal();
}

/* ================= 事件绑定与启动引导 ================= */

$("close-editor").onclick = () => $("editor").close();
$("cancel-editor").onclick = () => $("editor").close();
$("logout").onclick = () => withBusy($("logout"), signOut);
$("captcha-refresh").onclick = () => withBusy($("captcha-refresh"), refreshCaptcha);
$("header-link-pill").onclick = () => switchTab("link", false);

document.querySelectorAll("[data-jump-tab]").forEach((card) => {
  card.onclick = () => {
    const targetTab = card.dataset.jumpTab;
    if (card.dataset.jumpFilter) {
      memberFilter = card.dataset.jumpFilter;
    }
    switchTab(targetTab, false);
  };
});

document.querySelectorAll("[data-tab]").forEach((btn) => {
  btn.onclick = () => {
    switchTab(btn.dataset.tab, false).catch((err) => toast(err.message, true));
  };
});

$("login-form").onsubmit = (event) => {
  event.preventDefault();
  withBusy(
    event.submitter,
    async () => {
      if (!captchaId) throw new Error("请先点击刷新获取验证码");
      try {
        const data = Object.fromEntries(new FormData(event.target));
        await apiRequest(ROOT + "/login", "POST", { ...data, captchaId });
      } catch (err) {
        await refreshCaptcha().catch(() => {});
        throw err;
      }
      const initialSettings = await apiRequest(ROOT + "/settings");
      await enterConsole(initialSettings);
      toast("✓ 欢迎回来，已进入门户管理中枢");
    },
    $("login-alert")
  );
};

// 初始化探测会话
apiRequest(ROOT + "/settings")
  .then((settingsData) => enterConsole(settingsData))
  .catch(async (err) => {
    if (err.status !== 401) toast(err.message, true);
    await enterSignIn();
  })
  .catch((err) => showLoginError(err.message));
