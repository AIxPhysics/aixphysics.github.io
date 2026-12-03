"use strict";

const $ = (id) => document.getElementById(id);
const root = "/api/v1/admin";
const roles = {pi: "负责人", copi: "青年导师", postdoc: "博士后", phd: "博士", master: "硕士",
  undergrad: "本科生", alumni: "校友"};
const states = {pending: "待审核", approved: "已通过", rejected: "已驳回", all: "全部"};
let captchaId = "";
let tab = "submissions";
let status = "pending";
let viewRevision = 0;

function node(tag, text, className) {
  const element = document.createElement(tag);
  if (text !== undefined) element.textContent = text;
  if (className) element.className = className;
  return element;
}

function message(text, error = false) {
  const box = $("notice");
  box.textContent = text;
  box.classList.toggle("error", error);
  box.hidden = !text;
}

function button(text, action, style = "secondary") {
  const item = node("button", text, style);
  item.type = "button";
  item.onclick = () => busy(item, action);
  return item;
}

async function busy(control, action, errorTarget = null) {
  control.disabled = true;
  try {
    if (errorTarget) errorTarget.textContent = "";
    await action();
  } catch (error) {
    if (errorTarget) errorTarget.textContent = error.message;
    else message(error.message, true);
  } finally {
    control.disabled = false;
  }
}

async function request(path, method = "GET", data) {
  const json = data !== undefined && !(data instanceof FormData);
  const response = await fetch(path, {
    method, credentials: "same-origin",
    headers: json ? {"Content-Type": "application/json"} : undefined,
    body: json ? JSON.stringify(data) : data
  });
  if (response.status === 204) return null;
  const result = await response.json();
  if (!response.ok) {
    const error = new Error(result.detail || "请求失败");
    error.status = response.status;
    if (response.status === 401 && path !== root + "/login" &&
        path !== root + "/settings/password" && !$("console").hidden) {
      if ($("editor").open) $("editor").close();
      await signIn();
    }
    throw error;
  }
  return result;
}

async function refreshCaptcha() {
  captchaId = "";
  $("captcha").removeAttribute("src");
  const result = await request("/api/v1/captcha");
  if (!result.svgDataUri.startsWith("data:image/svg+xml;base64,")) throw new Error("验证码响应无效");
  $("captcha").src = result.svgDataUri;
  captchaId = result.captchaId;
  $("login-form").elements.captchaCode.value = "";
}

async function signIn() {
  $("console").hidden = true;
  $("logout").hidden = true;
  $("signin").hidden = false;
  $("login-form").elements.password.value = "";
  await refreshCaptcha();
}

async function signOut() {
  await request(root + "/logout", "POST");
  await signIn();
  message("");
}

async function consoleView() {
  $("signin").hidden = true;
  $("console").hidden = false;
  $("logout").hidden = false;
  await loadTab();
}

function toolbar(title, control) {
  const top = node("div", undefined, "toolbar");
  top.append(node("h2", title));
  if (control) top.append(control);
  return top;
}

function date(value) {
  return value ? new Date(value).toLocaleString("zh-CN", {hour12: false}) : "—";
}

function imageFor(url) {
  const safe = /^\/api\/v1\/(admin|files\/public)\//.test(url || "");
  if (!safe) return node("span", undefined, "avatar");
  const avatar = node("img", undefined, "avatar");
  avatar.alt = "成员头像";
  avatar.src = url;
  return avatar;
}

function itemRow(entry, description, actions, avatar) {
  const row = node("div", undefined, "row");
  const info = node("div");
  info.append(node("strong", entry.name), node("div", description, "meta"));
  const controls = node("div", undefined, "actions");
  controls.append(...actions);
  row.append(imageFor(avatar || entry.avatarUrl), info, controls);
  return row;
}

async function loadTab() {
  const revision = ++viewRevision;
  document.querySelectorAll("[data-tab]").forEach((item) => {
    if (item.dataset.tab === tab) item.setAttribute("aria-current", "page");
    else item.removeAttribute("aria-current");
  });
  const panel = $("panel");
  panel.replaceChildren(node("p", "正在加载…"));
  const result = await request(root + "/" + tab + (tab === "submissions" ? "?status=" + status : ""));
  if (revision !== viewRevision) return;
  panel.replaceChildren();
  if (tab === "submissions") showSubmissions(panel, result.submissions);
  if (tab === "members") showMembers(panel, result.members);
  if (tab === "settings") showSettings(panel, result);
  if (tab === "audit-logs") showAudit(panel, result.logs);
}

function selectFor(values, current) {
  const select = node("select");
  for (const [key, label] of Object.entries(values)) {
    const option = node("option", label);
    option.value = key;
    select.append(option);
  }
  select.value = current;
  return select;
}

function showSubmissions(panel, entries) {
  const filter = selectFor(states, status);
  filter.setAttribute("aria-label", "筛选审核状态");
  filter.onchange = () => {
    status = filter.value;
    loadTab().catch((error) => message(error.message, true));
  };
  panel.append(toolbar("成员申请", filter));
  const list = node("div", undefined, "rows");
  for (const entry of entries) {
    const endpoint = "/submissions/" + entry.id;
    const actions = [];
    if (entry.status === "pending") {
      actions.push(button("编辑", async () => {
        const target = entry.targetMemberId ?
          (await request(root + "/members")).members.find((row) => row.id === entry.targetMemberId) : null;
        openEditor({...target, ...entry}, endpoint, true);
      }));
      actions.push(button("审批通过", () => act(endpoint + "/approve", "申请已通过"), ""));
      actions.push(button("驳回", async () => {
        if (window.confirm("驳回这份申请？")) await act(endpoint + "/reject", "申请已驳回");
      }, "danger"));
    }
    const summary = [roles[entry.role], states[entry.status], date(entry.createdAt),
      entry.targetMemberId ? "更新 " + entry.targetMemberId : "新增"].join(" · ");
    list.append(itemRow(entry, summary, actions));
  }
  panel.append(entries.length ? list : node("p", "当前筛选没有申请。", "meta"));
}

async function act(path, note, method = "POST", data) {
  await request(root + path, method, data);
  message(note);
  await loadTab();
}

function showMembers(panel, entries) {
  panel.append(toolbar("成员管理", button("新增成员", () => openEditor({}, "/members", false), "")));
  const list = node("div", undefined, "rows");
  for (const entry of entries) {
    const endpoint = "/members/" + entry.id;
    list.append(itemRow(entry, [roles[entry.role], "排序 " + entry.order,
      entry.isActive ? "已上线" : "已下线"].join(" · "), [
      button("编辑", () => openEditor(entry, endpoint, false)),
      button(entry.isActive ? "下线" : "上线",
        () => act(endpoint, entry.isActive ? "成员已下线" : "成员已上线", "PUT", {isActive: !entry.isActive})),
      button("删除", async () => {
        if (window.confirm("删除成员 " + entry.name + "？")) await act(endpoint, "成员已删除", "DELETE");
      }, "danger")
    ], entry.avatar ? root + "/media/" + encodeURIComponent(entry.avatar) : ""));
  }
  panel.append(entries.length ? list : node("p", "暂无成员。", "meta"));
}

function addField(parent, name, label, value, options = {}) {
  const wrapper = node("label", label, options.wide ? "wide" : undefined);
  const input = options.values ? selectFor(options.values, value) : node(options.multiline ? "textarea" : "input");
  input.name = name;
  if (input.tagName === "INPUT") input.type = options.type || "text";
  if (input.type === "checkbox") input.checked = value;
  else if (input.type !== "file") input.value = value ?? "";
  if (options.max) input.maxLength = options.max;
  if (options.min) input.minLength = options.min;
  if (options.required) input.required = true;
  if (options.autocomplete) input.autocomplete = options.autocomplete;
  wrapper.append(input);
  parent.append(wrapper);
  return input;
}

function openEditor(entry, endpoint, review) {
  const fields = $("fields");
  fields.replaceChildren();
  $("editor-title").textContent = review ? "编辑待审申请" : entry.id ? "编辑成员" : "新增成员";
  const details = [["name", "姓名", 40], ["nameEn", "英文名", 60], ["title", "职称", 80],
    ["research", "研究方向", 160], ["motto", "个人签名", 200], ["email", "电子邮箱", 100],
    ["github", "GitHub", 500], ["scholar", "Google Scholar", 500], ["website", "个人主页", 500]];
  for (const [key, label, max] of details) {
    addField(fields, key, label, entry[key], {max, required: key === "name" || key === "nameEn"});
  }
  addField(fields, "role", "角色", entry.role || "master", {values: roles});
  addField(fields, "order", "排序", entry.order ?? 999, {type: "number", required: true});
  addField(fields, "isActive", "上线", entry.isActive ?? true, {type: "checkbox"});
  if (review) addField(fields, "targetMemberId", "更新目标 ID（可空）", entry.targetMemberId, {max: 80});
  addField(fields, "avatar", "主头像文件名（可空）", entry.avatar, {max: 115});
  addField(fields, "altAvatar", "备用头像文件名（可空）", entry.altAvatar, {max: 115});
  addField(fields, "portraits", "肖像方案（每行 标签|文件名）",
    (entry.portraits || []).map(({label, filename}) => label + "|" + filename).join("\n"),
    {wide: true, multiline: true});
  addField(fields, "highlights", "亮点（每行一项）", (entry.highlights || []).join("\n"),
    {wide: true, multiline: true});
  addField(fields, "bodyRaw", "个人简介 Markdown", entry.bodyRaw, {wide: true, multiline: true, max: 5000});
  const avatar = addField(fields, "avatarFile", "上传新头像", "", {type: "file", wide: true});
  avatar.accept = "image/jpeg,image/png,image/webp";
  const preview = imageFor(entry.avatarUrl);
  fields.append(preview);
  const editorError = node("div", "", "wide error");
  editorError.setAttribute("role", "status");
  fields.append(editorError);

  $("editor-form").onsubmit = (event) => {
    event.preventDefault();
    busy($("save"), async () => {
      const data = Object.fromEntries(new FormData(event.target));
      delete data.avatarFile;
      data.order = Number(data.order);
      data.isActive = event.target.elements.isActive.checked;
      for (const key of ["avatar", "altAvatar", "targetMemberId"]) if (key in data) data[key] ||= null;
      data.highlights = data.highlights.split("\n").map((line) => line.trim()).filter(Boolean);
      data.portraits = data.portraits.split("\n").filter((line) => line.trim()).map((line) => {
        const separator = line.indexOf("|");
        if (separator < 1) throw new Error("肖像方案应为 标签|文件名");
        return {label: line.slice(0, separator).trim(), filename: line.slice(separator + 1).trim()};
      });
      const file = avatar.files[0];
      if (review) {
        await request(root + endpoint, "PUT", data);
        if (file) {
          const upload = new FormData();
          upload.set("avatarFile", file);
          await request(root + endpoint + "/avatar", "POST", upload);
        }
      } else if (file) {
        const upload = new FormData();
        upload.set("profile", JSON.stringify(data));
        upload.set("avatarFile", file);
        await request(root + endpoint, entry.id ? "PUT" : "POST", upload);
      } else {
        await request(root + endpoint, entry.id ? "PUT" : "POST", data);
      }
      $("editor").close();
      message("已保存");
      await loadTab();
    }, editorError);
  };
  $("editor").showModal();
}

function showSettings(panel, result) {
  panel.append(toolbar("安全设置"), node("p", "当前账号 " + result.username, "meta"));
  const area = node("div", undefined, "settings");
  const invite = node("form");
  invite.append(node("h3", "课题组提交口令"));
  addField(invite, "inviteCode", "新口令", "", {type: "password", required: true, min: 8, max: 160});
  const inviteSave = node("button", "更新口令");
  invite.append(inviteSave);
  invite.onsubmit = (event) => {
    event.preventDefault();
    busy(inviteSave, async () => {
      await request(root + "/settings/invite-code", "PUT", Object.fromEntries(new FormData(invite)));
      invite.reset();
      message("提交口令已更新");
    });
  };
  const password = node("form");
  password.append(node("h3", "管理员密码"));
  addField(password, "currentPassword", "当前密码", "", {type: "password", required: true, autocomplete: "current-password"});
  addField(password, "newPassword", "新密码（至少 12 字符）", "", {
    type: "password", required: true, min: 12, max: 200, autocomplete: "new-password"});
  const passwordSave = node("button", "更新密码");
  password.append(passwordSave);
  password.onsubmit = (event) => {
    event.preventDefault();
    busy(passwordSave, async () => {
      await request(root + "/settings/password", "PUT", Object.fromEntries(new FormData(password)));
      await signIn();
      message("密码已更新，请重新登录");
    });
  };
  area.append(invite, password);
  panel.append(area);
}

const auditLabels = {
  "login.success": "登录成功", "login.failed": "密码或账号错误", "login.invalid_captcha": "登录验证码失败",
  "login.locked": "登录锁定", "submission.invalid_captcha": "提交验证码失败",
  "submission.invalid_invite": "提交口令错误", "submission.created": "收到成员申请",
  "submission.updated": "编辑成员申请", "submission.avatar_updated": "替换待审头像",
  "submission.approved": "审批通过", "submission.rejected": "驳回申请", "member.created": "创建成员",
  "member.updated": "更新成员", "member.deleted": "删除成员", "settings.invite_changed": "更新提交口令",
  "settings.password_failed": "验证当前密码失败", "settings.password_changed": "更新管理员密码",
  "github.sync_success": "GitHub 归档成功"
};

function showAudit(panel, logs) {
  panel.append(toolbar("安全审计日志", button("刷新", loadTab)));
  const list = node("div", undefined, "rows");
  for (const row of logs) {
    const line = node("div", undefined, "row");
    line.append(node("strong", auditLabels[row.action] || row.action),
      node("div", [date(row.time), row.ip, row.actor, row.target].filter(Boolean).join(" · "), "meta"));
    list.append(line);
  }
  panel.append(logs.length ? list : node("p", "暂无审计记录。", "meta"));
}

$("close-editor").onclick = () => $("editor").close();
$("logout").onclick = () => busy($("logout"), signOut);
$("captcha-refresh").onclick = () => busy($("captcha-refresh"), refreshCaptcha);
$("login-form").onsubmit = (event) => {
  event.preventDefault();
  busy(event.submitter, async () => {
    if (!captchaId) throw new Error("请先刷新验证码");
    try {
      const data = Object.fromEntries(new FormData(event.target));
      await request(root + "/login", "POST", {...data, captchaId});
    } catch (error) {
      await refreshCaptcha().catch(() => {});
      throw error;
    }
    message("");
    await consoleView();
  });
};
document.querySelectorAll("[data-tab]").forEach((item) => {
  item.onclick = () => busy(item, async () => {
    tab = item.dataset.tab;
    message("");
    await loadTab();
  });
});
request(root + "/settings").then(consoleView).catch(async (error) => {
  if (error.status !== 401) message(error.message, true);
  await signIn();
}).catch((error) => message(error.message, true));
