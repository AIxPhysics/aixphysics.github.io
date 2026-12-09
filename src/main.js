import initialLabData from 'virtual:lab-content';

let labData = initialLabData;
let activeMemberFilter = 'all';
let isVideoPaused = false;
let currentCaptchaId = '';
let isSubmittingOnline = false;
let lastBackendUpdatedAt = 0;
let lastBackendSyncTick = 0;
let draftSaveTimer = 0;
let cropCommitTimer = 0;
let kitSubmissionMode = 'create';
let selectedTargetMemberId = '';

// 照片工作台状态：1 张封面正照 + 最多 5 张点击切换生活照
const MAX_EXTRA_PHOTOS = 5;
const CROP_EXPORT_SIZE = 840;
let kitCoverPhoto = {
  sourceDataUri: '',
  croppedDataUri: '',
  existingUrl: '',
  zoom: 1,
  panX: 0,
  panY: 0,
  rotation: 0,
};
let kitExtraPhotos = []; // 元素为 { kind: 'existing', url, rawRef } 或 { kind: 'new', sourceDataUri, croppedDataUri, zoom, panX, panY, rotation }
let activeCropTarget = { type: 'cover', index: -1 };
let activeCropImgObj = null;
let livePreviewCycleIdx = 0;

const DRAFT_STORAGE_KEY = 'ai_physics_submission_draft_v2';
const MEMBERS_CACHE_KEY = 'ai_physics_cached_members_v1';
const RUNTIME_API_KEY = 'ai_physics_runtime_api_base';
const REMOTE_SITE_JSON_URL =
  'https://raw.githubusercontent.com/AIxPhysics/aixphysics.github.io/main/01-content/site.json';

let runtimeApiBaseOverride = '';
try {
  runtimeApiBaseOverride = sessionStorage.getItem(RUNTIME_API_KEY) || '';
} catch {
  runtimeApiBaseOverride = '';
}

const activePortraitIndexMap = {};
const memberPhotoIndexMap = {};
const warmDecodedImages = new Map();
const staticMembersById = Object.fromEntries(
  (initialLabData.members || []).map((m) => [m.id, m])
);

const ROLE_SENIORITY = {
  pi: 0,
  copi: 1,
  postdoc: 2,
  phd: 3,
  master: 4,
  undergrad: 5,
  alumni: 6,
};

const CN_GRADE_MAP = [
  ['五', 5],
  ['四', 4],
  ['三', 3],
  ['二', 2],
  ['一', 1],
];

function extractCohortYear(title) {
  const text = String(title || '').trim();
  if (!text) return 9999;
  const m4 = text.match(/(?<!\d)((?:19|20)\d{2})(?!\d)/);
  if (m4) return Number(m4[1]);
  const m2 = text.match(/(?<!\d)(\d{2})\s*[级届]/);
  if (m2) return 2000 + Number(m2[1]);
  for (const [cn, num] of CN_GRADE_MAP) {
    if (new RegExp(`[博研硕本大]\\s*${cn}`).test(text)) {
      return 3000 - num;
    }
  }
  return 9999;
}

function compareMembers(a, b) {
  const orderA = typeof a.order === 'number' ? a.order : 999;
  const orderB = typeof b.order === 'number' ? b.order : 999;
  if (orderA !== orderB) return orderA - orderB;

  const roleA = ROLE_SENIORITY[a.role] ?? 99;
  const roleB = ROLE_SENIORITY[b.role] ?? 99;
  if (roleA !== roleB) return roleA - roleB;

  const yearA = extractCohortYear(a.title);
  const yearB = extractCohortYear(b.title);
  if (yearA !== yearB) return yearA - yearB;

  const photoA = a.avatarUrl ? 0 : 1;
  const photoB = b.avatarUrl ? 0 : 1;
  if (photoA !== photoB) return photoA - photoB;

  return String(a.id).localeCompare(String(b.id));
}

// 启动第 0 毫秒优先读取本地缓存的上一次真实后端名单，彻底消除刷新时先闪旧静态快照再跳变的问题
try {
  const rawCached = localStorage.getItem(MEMBERS_CACHE_KEY);
  if (rawCached) {
    const parsedCache = JSON.parse(rawCached);
    if (Array.isArray(parsedCache?.members) && parsedCache.members.length > 0) {
      const cachedIds = new Set(parsedCache.members.map((m) => m.id));
      const hydrated = parsedCache.members.map((m) => {
        const staticRef = staticMembersById[m.id];
        if (!staticRef) return m;
        if (staticRef.role === 'pi') return staticRef;
        return {
          ...m,
          email: m.email || staticRef.email || '',
          avatarUrl: staticRef.avatarUrl || m.avatarUrl || '',
          altAvatarUrl: staticRef.altAvatarUrl || m.altAvatarUrl || '',
          extraAvatarUrls:
            Array.isArray(staticRef.extraAvatarUrls) && staticRef.extraAvatarUrls.length > 0
              ? staticRef.extraAvatarUrls
              : m.extraAvatarUrls || [],
        };
      });
      // 仅当静态包构建时间晚于本地缓存时间（例如新静态构建上线）时补入新增静态成员，避免刚在后台下架的成员被旧静态包回填闪烁
      if (Number(initialLabData.updatedAt || 0) > Number(parsedCache.updatedAt || 0)) {
        for (const sm of initialLabData.members || []) {
          if (!cachedIds.has(sm.id)) {
            hydrated.push(sm);
          }
        }
      }
      hydrated.sort(compareMembers);
      labData = { ...initialLabData, members: hydrated };
      lastBackendUpdatedAt = Number(parsedCache.updatedAt || 0);
    }
  }
} catch {
  // 忽略缓存解析错误，自动回退内置静态快照
}

function getApiBaseUrl() {
  const params = new URLSearchParams(window.location.search);
  const fromQuery = params.get('api');
  if (fromQuery) return fromQuery.replace(/\/+$/, '');
  if (window.__LAB_API_BASE__) return String(window.__LAB_API_BASE__).replace(/\/+$/, '');
  if (runtimeApiBaseOverride) return runtimeApiBaseOverride.replace(/\/+$/, '');
  const fromSite = labData?.site?.apiBaseUrl;
  return fromSite ? String(fromSite).trim().replace(/\/+$/, '') : '';
}

/**
 * 第一重保险（前端动态寻址）：当内置隧道地址失效时，实时读取 GitHub main 分支最新 site.json 热切换新隧道地址
 */
async function discoverLatestApiBaseUrl() {
  try {
    const resp = await fetch(`${REMOTE_SITE_JSON_URL}?t=${Date.now()}`, { cache: 'no-store' });
    if (!resp.ok) return false;
    const data = await resp.json();
    const fresh = String(data?.apiBaseUrl || '').trim().replace(/\/+$/, '');
    if (!fresh || !/^https?:\/\//i.test(fresh)) return false;
    const prev = getApiBaseUrl();
    runtimeApiBaseOverride = fresh;
    try {
      sessionStorage.setItem(RUNTIME_API_KEY, fresh);
    } catch {
      // 忽略隐私模式写入限制
    }
    return fresh !== prev;
  } catch {
    return false;
  }
}

function loadMasterImageDataUri(file) {
  return new Promise((resolve) => {
    const reader = new FileReader();
    reader.onerror = () => resolve('');
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => resolve(typeof reader.result === 'string' ? reader.result : '');
      img.onload = () => {
        const maxSide = 1600;
        let { width, height } = img;
        if (width > maxSide || height > maxSide) {
          const ratio = Math.min(maxSide / width, maxSide / height);
          width = Math.max(1, Math.round(width * ratio));
          height = Math.max(1, Math.round(height * ratio));
        }
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve('');
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        const outMime = file.type === 'image/png' ? 'image/png' : 'image/jpeg';
        resolve(canvas.toDataURL(outMime, 0.92));
      };
      img.src = String(reader.result || '');
    };
    reader.readAsDataURL(file);
  });
}

function dataUriToFile(dataUri, filename = 'restored-avatar.jpg') {
  try {
    const match = /^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/=]+)$/.exec(dataUri || '');
    if (!match) return null;
    const mime = match[1];
    const bin = window.atob(match[2]);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i += 1) bytes[i] = bin.charCodeAt(i);
    return new File([bytes], filename, { type: mime });
  } catch {
    return null;
  }
}

const ROLE_LABELS = {
  pi: '课题组负责人 · PI',
  copi: '青年导师 · Co-PI',
  postdoc: '博士后研究员',
  phd: '博士研究生',
  master: '硕士研究生',
  undergrad: '本科科研实习',
  alumni: '毕业校友',
};

const PILLAR_SVGS = [
  // 01: 车载多模态感知
  `<svg viewBox="0 0 64 64" fill="none" stroke="currentColor" stroke-width="1.2">
    <circle cx="14" cy="50" r="3.5" fill="currentColor"/>
    <path d="M14 50 L54 12 M14 50 L58 38" stroke-dasharray="2.5 2.5"/>
    <path d="M27 50 A13 13 0 0 0 23.2 40.8"/>
    <path d="M38 50 A24 24 0 0 0 31 33"/>
    <path d="M49 50 A35 35 0 0 0 38.8 25.2" stroke-opacity="0.55"/>
    <circle cx="42" cy="27" r="2.5" fill="currentColor"/>
  </svg>`,
  // 02: UAV-UGV 空地联合感知
  `<svg viewBox="0 0 64 64" fill="none" stroke="currentColor" stroke-width="1.2">
    <rect x="28" y="9" width="8" height="4" fill="currentColor"/>
    <path d="M19 11 H45 M22 8 V14 M42 8 V14"/>
    <path d="M32 14 L14 49 H50 Z" stroke-dasharray="2.5 2.5" stroke-opacity="0.65"/>
    <rect x="16" y="46" width="14" height="6"/>
    <path d="M30 49 L54 41 V55 Z" stroke-opacity="0.8"/>
  </svg>`,
  // 03: 物理内嵌具身智能
  `<svg viewBox="0 0 64 64" fill="none" stroke="currentColor" stroke-width="1.2">
    <ellipse cx="32" cy="32" rx="24" ry="10" transform="rotate(-26 32 32)" stroke-opacity="0.5"/>
    <ellipse cx="32" cy="32" rx="24" ry="10" transform="rotate(30 32 32)" stroke-opacity="0.3"/>
    <path d="M17 49 L26 27 L42 21 L50 34" stroke-width="1.5"/>
    <circle cx="17" cy="49" r="3" fill="currentColor"/>
    <circle cx="26" cy="27" r="2.6" fill="#ffffff" stroke="currentColor" stroke-width="1.4"/>
    <circle cx="42" cy="21" r="2.6" fill="#ffffff" stroke="currentColor" stroke-width="1.4"/>
    <circle cx="50" cy="34" r="2.5" fill="currentColor"/>
  </svg>`,
];

function escapeHtml(str = '') {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

/**
 * 自适应解析静态媒体与头像路径（兼容本地根路径、GitHub Pages 二级子路径与独立域名）
 */
function assetUrl(rawPath = '') {
  if (!rawPath) return '';
  if (/^(https?:|data:|blob:|mailto:)/i.test(rawPath)) return rawPath;
  const clean = String(rawPath).replace(/^\.?\//, '');
  const base = import.meta.env.BASE_URL || './';
  return base.endsWith('/') ? `${base}${clean}` : `${base}/${clean}`;
}

function getInitials(name = '', nameEn = '') {
  if (name && /[\u4e00-\u9fa5]/.test(name)) {
    return name.slice(-2);
  }
  return (nameEn || name || 'AI')
    .split(/\s+/)
    .map((s) => s[0])
    .join('')
    .toUpperCase()
    .slice(0, 2);
}

function getMemberPhotoReel(member) {
  if (!member) return [];
  const rawExtras =
    Array.isArray(member.extraAvatarUrls) && member.extraAvatarUrls.length
      ? member.extraAvatarUrls
      : member.altAvatarUrl
        ? [member.altAvatarUrl]
        : [];
  const reel = [];
  for (const raw of [member.avatarUrl, ...rawExtras]) {
    if (!raw) continue;
    const resolved = assetUrl(raw);
    if (resolved && !reel.includes(resolved)) reel.push(resolved);
  }
  return reel;
}

function formatPhotoCycleBadge(idx, total) {
  if (total <= 1) return '';
  if (total === 2) return idx === 0 ? '📷' : '↺ 还原';
  if (idx === 0) return `📷 1/${total}`;
  if (idx === total - 1) return `↺ ${idx + 1}/${total}`;
  return `📷 ${idx + 1}/${total}`;
}

function warmDecodeUrl(url) {
  if (!url || warmDecodedImages.has(url)) return;
  const img = new Image();
  img.decoding = 'async';
  img.src = url;
  warmDecodedImages.set(url, img);
  if (typeof img.decode === 'function') {
    img.decode().catch(() => {});
  }
}

async function copyTextToClipboard(text) {
  if (!text) return false;
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // fallback below
  }
  try {
    const area = document.createElement('textarea');
    area.value = text;
    area.setAttribute('readonly', 'true');
    area.style.cssText = 'position:fixed;left:-9999px;top:-9999px;opacity:0';
    document.body.appendChild(area);
    area.select();
    const ok = document.execCommand('copy');
    area.remove();
    return ok;
  } catch {
    return false;
  }
}

function renderAvatar(member, forcedSrc = '') {
  const src = forcedSrc || (member.avatarUrl ? assetUrl(member.avatarUrl) : '');
  if (src) {
    return `<img src="${escapeHtml(src)}" alt="${escapeHtml(member.name)}" decoding="async" />`;
  }
  return `
    <div class="paper-monogram">
      <span class="glyph">${escapeHtml(getInitials(member.name, member.nameEn))}</span>
      <span class="role-tag">${escapeHtml((member.role || 'SCHOLAR').toUpperCase())}</span>
    </div>
  `;
}

/**
 * 多图层预解码叠放：所有封面与生活照在 DOM 内叠放并后台预解码，点击切换仅触发纯 GPU 透明度过渡，实现 0ms 瞬时切换
 */
function renderPhotoDeck(member, reel, activeIdx = 0) {
  if (!reel.length) return renderAvatar(member);
  reel.forEach((u) => warmDecodeUrl(u));
  return reel
    .map(
      (u, idx) =>
        `<img class="reel-img ${idx === activeIdx ? 'is-active' : ''}" data-reel-idx="${idx}" src="${escapeHtml(u)}" alt="${escapeHtml(member.name)}" decoding="async" />`
    )
    .join('');
}

function renderLinks(member) {
  const items = [];
  if (member.email) {
    items.push(
      `<button type="button" class="swiss-link" data-copy-email="${escapeHtml(member.email)}" title="点击复制邮箱到剪贴板">✉ ${escapeHtml(member.email)} · 点击复制</button>`
    );
  }
  if (member.website) items.push(`<a class="swiss-link" href="${escapeHtml(member.website)}" target="_blank" rel="noopener">西电教师主页 ↗</a>`);
  if (member.scholar) items.push(`<a class="swiss-link" href="${escapeHtml(member.scholar)}" target="_blank" rel="noopener">GOOGLE SCHOLAR ↗</a>`);
  if (member.github) items.push(`<a class="swiss-link" href="${escapeHtml(member.github)}" target="_blank" rel="noopener">GITHUB ↗</a>`);
  return items.join('');
}

function renderPiPhotoColumn(pi) {
  const variants = Array.isArray(pi.portraitVariants) && pi.portraitVariants.length > 0
    ? pi.portraitVariants
    : pi.avatarUrl
      ? [{ label: '官方肖像', url: pi.avatarUrl }]
      : [];

  const currentIdx = Math.min(activePortraitIndexMap[pi.id] || 0, Math.max(variants.length - 1, 0));
  const currentVariant = variants[currentIdx];

  if (!currentVariant) {
    return `<div class="pi-photo-column"><div class="pi-photo">${renderAvatar(pi)}</div></div>`;
  }

  // 预加载其余风格图片，确保点击切换零延迟瞬时响应
  variants.forEach((v) => {
    const preloadImg = new Image();
    preloadImg.src = assetUrl(v.url);
  });

  return `
    <div class="pi-photo-column" data-pi-portrait-root="${escapeHtml(pi.id)}">
      <div class="pi-photo">
        <img
          data-pi-img="${escapeHtml(pi.id)}"
          src="${escapeHtml(assetUrl(currentVariant.url))}"
          alt="${escapeHtml(pi.name)}"
        />
        ${
          variants.length > 1
            ? `<span class="pi-edition-badge" data-pi-badge="${escapeHtml(pi.id)}">STYLE 0${currentIdx + 1} // ${escapeHtml(currentVariant.label)}</span>`
            : ''
        }
      </div>
      ${
        variants.length > 1
          ? `
        <div class="pi-style-switcher" role="tablist" aria-label="切换学者肖像风格">
          ${variants
            .map(
              (v, i) => `
            <button
              class="pi-style-btn ${i === currentIdx ? 'active' : ''}"
              type="button"
              data-pi-switch="${escapeHtml(pi.id)}"
              data-variant-idx="${i}"
              data-variant-url="${escapeHtml(assetUrl(v.url))}"
              data-variant-label="${escapeHtml(v.label)}"
            >
              ${escapeHtml(v.label)}
            </button>
          `
            )
            .join('')}
        </div>
        <div class="pi-style-hint">
          <span>PORTRAIT EDITIONS</span>
          <span>点击上方按钮可切换肖像风格</span>
        </div>
      `
          : ''
      }
    </div>
  `;
}

function getFilteredMembers(regularMembers) {
  if (activeMemberFilter === 'all') return regularMembers;
  if (activeMemberFilter === 'phd') return regularMembers.filter((m) => m.role === 'postdoc' || m.role === 'phd');
  if (activeMemberFilter === 'master') return regularMembers.filter((m) => m.role === 'master');
  if (activeMemberFilter === 'other') return regularMembers.filter((m) => m.role === 'undergrad' || m.role === 'alumni');
  return regularMembers;
}

function buildGalleryHtml() {
  const { site, resources, moments, members } = labData;
  const hero = site.hero || {};
  const pillars = site.pillars || [];
  const joinUs = site.joinUs || {};

  const piList = members.filter((m) => m.role === 'pi');
  const copiList = members.filter((m) => m.role === 'copi');
  const regularMembers = members.filter((m) => m.role !== 'pi' && m.role !== 'copi').sort(compareMembers);
  const filteredMembers = getFilteredMembers(regularMembers);

  const countPhd = regularMembers.filter((m) => m.role === 'postdoc' || m.role === 'phd').length;
  const countMaster = regularMembers.filter((m) => m.role === 'master').length;
  const countOther = regularMembers.filter((m) => m.role === 'undergrad' || m.role === 'alumni').length;

  const posterSrc = assetUrl(hero.poster || '/media/hero/hero-poster.jpg');
  const video4kSrc = assetUrl(hero.video4k || '/media/hero/hero-4k.mp4');
  const video1080Src = assetUrl(hero.video1080p || '/media/hero/hero-1080p.mp4');
  const cols = ['col-7', 'col-5', 'col-5', 'col-7'];

  return `
    <!-- 自适应双极导航栏：首屏暗调 4K 视频上为通透白字，滚入白底画册后自动切换为宣纸毛玻璃墨字 -->
    <header class="navbar" id="navbar">
      <div class="container nav-inner">
        <a href="#" class="brand-mark">
          <span class="brand-square"></span>
          <span class="brand-title">${escapeHtml(site.brand || 'AI × PHYSICS')}</span>
          <span class="brand-sub">${escapeHtml(site.labName || '')}</span>
        </a>

        <nav class="nav-links">
          <a href="#focus"><span>01</span>核心方向</a>
          <a href="#resources"><span>02</span>实验设施</a>
          <a href="#moments"><span>03</span>纪实画册</a>
          <a href="#people"><span>04</span>学术团队</a>
        </nav>

        <div class="nav-actions">
          <a class="nav-cta" href="#contact">加入我们</a>
        </div>
      </div>
    </header>

    <!-- 00 // 暗调 4K 电影首屏 -->
    <section class="hero" id="heroSection">
      <div class="hero-media">
        <img class="hero-poster" src="${escapeHtml(posterSrc)}" alt="AI + Physics" />
        <video
          class="hero-video"
          id="heroVideo"
          autoplay
          muted
          loop
          playsinline
          preload="auto"
          poster="${escapeHtml(posterSrc)}"
        >
          <source src="${escapeHtml(video4kSrc)}" type="video/mp4" media="(min-width: 769px)" />
          <source src="${escapeHtml(video1080Src)}" type="video/mp4" />
        </video>
        <div class="hero-shade"></div>
      </div>

      <div class="container hero-main">
        <div class="hero-kicker">${escapeHtml(hero.eyebrow || 'AI + PHYSICS RESEARCH INITIATIVE')}</div>
        <h1 class="hero-title">
          ${escapeHtml(hero.titleLine1 || '')}
          <span>${escapeHtml(hero.titleLine2 || '')}</span>
        </h1>
        <p class="hero-desc">${escapeHtml(hero.description || '')}</p>
        <div class="hero-btns">
          <a href="#focus" class="swiss-btn-light">阅读研究体系 ↓</a>
          <a href="#people" class="swiss-btn-outline">访问团队名录</a>
        </div>
      </div>

      <div class="hero-index-strip">
        <div class="container hero-strip-inner">
          <div class="hero-strip-metrics">
            ${(hero.telemetry || [])
              .map((t) => `<span>${escapeHtml(t.label)}: <strong style="color:#fff">${escapeHtml(t.value)}</strong></span>`)
              .join('')}
          </div>
          <button class="hero-video-btn" id="videoToggleBtn" type="button">
            ${isVideoPaused ? '▶ PLAY 4K STREAM' : '❚❚ PAUSE 4K'}
          </button>
        </div>
      </div>
    </section>

    <!-- 01 // 瑞士建筑细线三联矩阵：三大核心研究方向 -->
    <section class="gallery-section" id="focus">
      <div class="container">
        <div class="swiss-header reveal">
          <div class="swiss-index">SECTION 01 // FOCUS</div>
          <div>
            <h2 class="swiss-heading">以物理规律锚定智能的边界</h2>
            <p class="swiss-lead">
              从车载全天候多模态成像、无人机与智能车异构视场耦合，到遵循刚柔体接触力学的具身世界模型，我们在第一性原理与大规模表征学习之间架设桥梁。
            </p>
          </div>
        </div>

        <div class="pillars-matrix reveal">
          ${pillars
            .map(
              (p, idx) => `
            <article class="matrix-cell">
              <div>
                <div class="matrix-cell-top">
                  <span class="matrix-num">${escapeHtml(p.id)}.</span>
                  <div class="matrix-svg">${PILLAR_SVGS[idx % PILLAR_SVGS.length]}</div>
                </div>
                <div class="matrix-code" style="margin-top:26px">${escapeHtml(p.code)}</div>
                <h3 class="matrix-title">${escapeHtml(p.title)}</h3>
                <div class="matrix-sub">${escapeHtml(p.subtitle)}</div>
                <p class="matrix-desc">${escapeHtml(p.description)}</p>
              </div>
              <div class="matrix-tags">
                ${(p.tags || []).map((tag) => `<span class="matrix-tag">${escapeHtml(tag)}</span>`).join('')}
              </div>
            </article>
          `
            )
            .join('')}
        </div>
      </div>
    </section>

    <!-- 02 // 美术馆无遮挡展签式画廊：实验室硬件与算力资源 -->
    <section class="gallery-section" id="resources">
      <div class="container">
        <div class="swiss-header reveal">
          <div class="swiss-index">SECTION 02 // INFRASTRUCTURE</div>
          <div>
            <h2 class="swiss-heading">实验载体与精密算力设施</h2>
            <p class="swiss-lead">
              每一项理论创新均在真实物理载具与受控标定空间中接受闭环检验。点击任意摄影展板可放大检视完整设备参数。
            </p>
          </div>
        </div>

        <div class="exhibit-grid">
          ${resources
            .map(
              (res, idx) => `
            <article
              class="exhibit-item ${cols[idx % cols.length]} reveal"
              data-lightbox-type="resource"
              data-item-id="${escapeHtml(res.id)}"
            >
              <div class="exhibit-frame">
                <img src="${escapeHtml(assetUrl(res.image))}" alt="${escapeHtml(res.title)}" loading="lazy" />
              </div>
              <div class="exhibit-plinth">
                <div class="exhibit-meta-row">
                  <span>${escapeHtml(res.code || `PLATE 0${idx + 1}`)} — ${escapeHtml(res.category || '')}</span>
                  <span>点击检视 ↗</span>
                </div>
                <h3 class="exhibit-title">${escapeHtml(res.title)}</h3>
                <div class="exhibit-specs">${escapeHtml(res.specs || '')}</div>
              </div>
            </article>
          `
            )
            .join('')}
        </div>
      </div>
    </section>

    <!-- 03 // 错落纪实摄影画册：实验室文化与活动瞬间 -->
    <section class="gallery-section" id="moments" style="background:var(--paper-warm)">
      <div class="container">
        <div class="swiss-header reveal">
          <div class="swiss-index">SECTION 03 // CHRONICLES</div>
          <div>
            <h2 class="swiss-heading">学术共同体的日常与远行</h2>
            <p class="swiss-lead">
              从清晨试验跑道的传感器联调、国际顶会展厅的思想交锋，到周五白板前手推公式的咖啡香与秋日山脊的清风。
            </p>
          </div>
        </div>

        <div class="essay-grid">
          ${moments
            .map(
              (m) => `
            <article class="essay-card reveal" data-lightbox-type="moment" data-item-id="${escapeHtml(m.id)}">
              <div class="essay-photo">
                <img src="${escapeHtml(assetUrl(m.image))}" alt="${escapeHtml(m.title)}" loading="lazy" />
              </div>
              <div class="essay-caption-meta">
                <span>${escapeHtml(m.date || '')} // ${escapeHtml(m.tag || '')}</span>
                <span>${escapeHtml(m.location || '')}</span>
              </div>
              <h3 class="essay-title">${escapeHtml(m.title)}</h3>
              <p class="essay-text">${escapeHtml(m.bodyRaw || '')}</p>
            </article>
          `
            )
            .join('')}
        </div>
      </div>
    </section>

    <!-- 04 // 学术人物特刊：大老板、小老板与自维护成员名录 -->
    <section class="gallery-section" id="people">
      <div class="container">
        <div class="swiss-header reveal">
          <div class="swiss-index">SECTION 04 // DIRECTORY</div>
          <div>
            <h2 class="swiss-heading">课题组学者与青年研究团队</h2>
            <p class="swiss-lead">
              所有成员档案均通过 <code>01-content/members/</code> 下的独立 Markdown 与自选头像驱动。点击任意学者卡片可展开完整个人主页。
            </p>
          </div>
        </div>

        <!-- 大老板 (PI) -->
        ${piList
          .map(
            (pi) => `
          <div class="pi-editorial reveal">
            ${renderPiPhotoColumn(pi)}
            <div>
              <div class="pi-kicker">PRINCIPAL INVESTIGATOR // 课题组负责人</div>
              <h3 class="pi-name">
                ${escapeHtml(pi.name)}
                <small>${escapeHtml(pi.nameEn || '')}</small>
              </h3>
              <div class="pi-pos">${escapeHtml(pi.title || '')}</div>
              ${pi.motto ? `<blockquote class="pi-quote">“${escapeHtml(pi.motto)}”</blockquote>` : ''}
              ${
                Array.isArray(pi.highlights) && pi.highlights.length
                  ? `<ul class="pi-badges">${pi.highlights.map((h) => `<li>${escapeHtml(h)}</li>`).join('')}</ul>`
                  : ''
              }
              <div class="pi-prose">${enhanceRichHtml(pi.bodyHtml || '')}</div>
              <div class="link-row">${renderLinks(pi)}</div>
            </div>
          </div>
        `
          )
          .join('')}

        <!-- 小老板 (Co-PIs) -->
        ${
          copiList.length
            ? `
          <div class="tier-divider">
            <span>POSTDOCTORAL FELLOWS & CO-ADVISORS</span>
            <span>核心青年导师团队</span>
          </div>
          <div class="copi-row">
            ${copiList
              .map((copi) => {
                const reel = getMemberPhotoReel(copi);
                const hasEgg = reel.length > 1;
                const curIdx = hasEgg ? (memberPhotoIndexMap[copi.id] || 0) % reel.length : 0;
                return `
              <article class="copi-sheet reveal" data-member-id="${escapeHtml(copi.id)}">
                <div
                  class="copi-pic ${hasEgg ? 'has-easter-egg' : ''}"
                  ${hasEgg ? `data-cycle-member="${escapeHtml(copi.id)}" title="点击切换生活照 (${curIdx + 1}/${reel.length})"` : ''}
                >
                  ${renderPhotoDeck(copi, reel, curIdx)}
                  ${hasEgg ? `<span class="easter-egg-dot">${escapeHtml(formatPhotoCycleBadge(curIdx, reel.length))}</span>` : ''}
                </div>
                <div>
                  <h3 class="copi-sheet-name">
                    ${escapeHtml(copi.name)}<span>${escapeHtml(copi.nameEn || '')}</span>
                  </h3>
                  <div class="copi-sheet-role">${escapeHtml(copi.title || '')}</div>
                  <p class="copi-sheet-topic">${escapeHtml(copi.research || '')}</p>
                  ${
                    Array.isArray(copi.highlights) && copi.highlights.length
                      ? `<ul class="copi-highlights">${copi.highlights.map((h) => `<li>${escapeHtml(h)}</li>`).join('')}</ul>`
                      : ''
                  }
                  <div class="copi-foot-actions">
                    <span class="copi-sheet-cta">查看完整成果与简介 ↗</span>
                    ${
                      copi.email
                        ? `<button type="button" class="copi-mail-link" data-copy-email="${escapeHtml(copi.email)}" title="点击复制邮箱到剪贴板">✉ ${escapeHtml(copi.email)}</button>`
                        : ''
                    }
                  </div>
                </div>
              </article>
            `;
              })
              .join('')}
          </div>
        `
            : ''
        }

        <!-- 课题组成员网格 -->
        <div class="tier-divider">
          <span>POSTDOCS, GRADUATE RESEARCHERS & ALUMNI</span>
          <span>研究员与研究生名录</span>
        </div>

        <div class="directory-bar">
          <div class="swiss-tabs" id="memberFilters">
            <button class="swiss-tab ${activeMemberFilter === 'all' ? 'active' : ''}" data-filter="all" type="button">
              全部<span class="num">${regularMembers.length}</span>
            </button>
            <button class="swiss-tab ${activeMemberFilter === 'phd' ? 'active' : ''}" data-filter="phd" type="button">
              博后 & 博士<span class="num">${countPhd}</span>
            </button>
            <button class="swiss-tab ${activeMemberFilter === 'master' ? 'active' : ''}" data-filter="master" type="button">
              硕士生<span class="num">${countMaster}</span>
            </button>
            <button class="swiss-tab ${activeMemberFilter === 'other' ? 'active' : ''}" data-filter="other" type="button">
              本科 & 校友<span class="num">${countOther}</span>
            </button>
          </div>

          <button class="kit-trigger-btn" id="openMemberKitBtn" type="button">
            + 成员提交 / 修改个人档案
          </button>
        </div>

        <div class="scholars-grid">
          ${filteredMembers
            .map((m) => {
              const reel = getMemberPhotoReel(m);
              const hasEgg = reel.length > 1;
              const curIdx = hasEgg ? (memberPhotoIndexMap[m.id] || 0) % reel.length : 0;
              return `
            <article class="scholar-card reveal visible" data-member-id="${escapeHtml(m.id)}">
              <div
                class="scholar-portrait ${hasEgg ? 'has-easter-egg' : ''}"
                ${hasEgg ? `data-cycle-member="${escapeHtml(m.id)}" title="点击切换照片 (${curIdx + 1}/${reel.length})"` : ''}
              >
                ${renderPhotoDeck(m, reel, curIdx)}
                ${hasEgg ? `<span class="easter-egg-dot">${escapeHtml(formatPhotoCycleBadge(curIdx, reel.length))}</span>` : ''}
              </div>
              <div>
                <div class="scholar-meta">${escapeHtml(m.title || ROLE_LABELS[m.role] || '')}</div>
                <h4 class="scholar-name">${escapeHtml(m.name)}</h4>
              </div>
              <p class="scholar-topic">${escapeHtml(m.research || m.motto || '')}</p>
            </article>
          `;
            })
            .join('')}
        </div>
      </div>
    </section>

    <!-- 05 // 瑞士画册风页脚 -->
    <footer class="swiss-footer" id="contact">
      <div class="container">
        <div class="footer-grid">
          <div>
            <div class="swiss-index">SECTION 05 // CONTACT & ADMISSIONS</div>
            <h2 class="footer-heading">${escapeHtml(joinUs.title || '')}</h2>
            <p style="color:var(--ink-secondary);font-size:0.94rem;max-width:540px">${escapeHtml(joinUs.description || '')}</p>
            <button class="copy-mail-box" id="copyEmailBtn" data-email="${escapeHtml(joinUs.email || '')}" type="button">
              <span>✉ ${escapeHtml(joinUs.email || '')}</span>
              <span id="copyHint" style="opacity:0.75">点击复制邮箱</span>
            </button>
          </div>

          <div style="display:flex;flex-direction:column;justify-content:space-between;gap:16px;font-size:0.9rem;color:var(--ink-secondary)">
            <div>
              <strong style="color:var(--ink-primary);display:block;margin-bottom:6px">${escapeHtml(site.brand || 'AI × PHYSICS')} — ${escapeHtml(site.labName || '')}</strong>
              <div>地址：${escapeHtml(joinUs.address || '')}</div>
            </div>
            ${
              joinUs.github
                ? `<div><a href="${escapeHtml(joinUs.github)}" target="_blank" rel="noopener" style="color:var(--swiss-accent);font-family:var(--font-mono);font-size:0.78rem">GITHUB ORGANIZATION / REPOSITORY ↗</a></div>`
                : ''
            }
          </div>
        </div>

        <div class="colophon">
          <span>© ${new Date().getFullYear()} ${escapeHtml(site.brand || 'AI × PHYSICS')}. ALL RIGHTS RESERVED.</span>
          <span>PHYSICAL INTELLIGENCE & AUTONOMOUS SYSTEMS</span>
        </div>
      </div>
    </footer>

    <!-- 灯箱 -->
    <div class="modal-mask" id="lightboxModal">
      <div class="paper-lightbox" role="dialog" aria-modal="true">
        <div class="paper-lightbox-img-wrap">
          <img id="lightboxImg" src="" alt="" />
        </div>
        <div class="paper-lightbox-foot">
          <div>
            <div id="lightboxMeta" style="font-family:var(--font-mono);font-size:0.72rem;color:var(--swiss-accent);margin-bottom:6px"></div>
            <h3 id="lightboxTitle" style="font-family:var(--font-serif);font-size:1.3rem;margin-bottom:6px"></h3>
            <p id="lightboxDesc" style="color:var(--ink-secondary);font-size:0.9rem;max-width:760px"></p>
          </div>
          <button class="close-square" data-close-modal="lightboxModal" type="button">✕</button>
        </div>
      </div>
    </div>

    <!-- 成员侧滑个人档案页 -->
    <div class="modal-mask drawer-mask" id="memberDrawerModal">
      <aside class="paper-drawer" role="dialog" aria-modal="true">
        <button class="close-square" data-close-modal="memberDrawerModal" type="button">✕</button>
        <div id="memberDrawerBody"></div>
      </aside>
    </div>

    <!-- 成员在线安全提交弹窗（验证码 + 课题组口令校验直推后端待审队列） -->
    <div class="modal-mask" id="memberKitModal">
      <div class="paper-kit" role="dialog" aria-modal="true">
        <div style="display:flex;justify-content:space-between;align-items:center">
          <div>
            <div class="swiss-index" style="margin-bottom:6px">ONLINE MEMBER SUBMISSION &amp; UPDATE</div>
            <h3 style="font-family:var(--font-serif);font-size:1.35rem">
              在线提交或修改个人主页档案（管理员审核后上线）
            </h3>
          </div>
          <button class="close-square" data-close-modal="memberKitModal" type="button">✕</button>
        </div>
        <p style="color:var(--ink-secondary);font-size:0.86rem;margin-top:8px">
          新成员可直接填写提交；<strong>已上线的同学请切换至「在已有档案基础上修改」并选择自己的姓名</strong>，系统将自动回填您当前的全部内容，修改局部后输入课题组口令与验证码即可推送更新。
        </p>

        <form class="kit-grid" id="memberKitForm">
          <div class="kit-mode-bar" role="tablist" aria-label="选择提交模式">
            <button type="button" class="kit-mode-btn active" id="kitModeCreateBtn" data-kit-mode="create">
              ✦ 新成员首次提交
            </button>
            <button type="button" class="kit-mode-btn" id="kitModeUpdateBtn" data-kit-mode="update">
              ✎ 在已有档案基础上修改
            </button>
          </div>

          <div class="kit-target-picker" id="kitTargetPicker">
            <label for="kitTargetMemberSelect">选择您的姓名以自动回填现有档案 *</label>
            <select id="kitTargetMemberSelect">
              <option value="">— 请选择您要修改的个人档案 —</option>
              ${regularMembers
                .map(
                  (m) =>
                    `<option value="${escapeHtml(m.id)}">${escapeHtml(m.name)} (${escapeHtml(m.nameEn || '')}) · ${escapeHtml(m.title || ROLE_LABELS[m.role] || '')}</option>`
                )
                .join('')}
            </select>
            <span class="kit-target-hint">
              选中后将自动带出您现有的全部文字与当前头像；只需改动需要更新的段落即可（不重新选图则默认保留原头像）。
            </span>
          </div>

          <div class="kit-draft-bar" id="kitDraftBar">
            <span id="kitDraftStatus">✓ 本机草稿实时防丢保护已开启（断网或关闭页面不会丢失已填内容）</span>
            <button type="button" class="kit-secondary-action" id="kitClearDraftBtn">清空草稿</button>
          </div>
          <div class="kit-item">
            <label>中文姓名 *</label>
            <input name="name" required maxlength="40" placeholder="例如：李知行" />
          </div>
          <div class="kit-item">
            <label>英文名 / 拼音 *</label>
            <input name="nameEn" required maxlength="60" placeholder="例如：Zhixing Li" />
          </div>
          <div class="kit-item">
            <label>角色分组 *</label>
            <select name="role">
              <option value="phd">博士研究生 (phd)</option>
              <option value="master" selected>硕士研究生 (master)</option>
              <option value="postdoc">博士后研究员 (postdoc)</option>
              <option value="undergrad">本科科研实习 (undergrad)</option>
              <option value="alumni">毕业校友 (alumni)</option>
            </select>
          </div>
          <div class="kit-item">
            <label>入学年级 / 职称头衔（自动按资历排序）</label>
            <input name="title" maxlength="80" placeholder="例如：2025 级硕士研究生 / 2024 级博士研究生" />
          </div>
          <div class="kit-photo-workbench" id="kitPhotoWorkbench">
            <div class="kit-photo-slots">
              <div class="kit-slot-group">
                <div class="kit-slot-title">
                  <span>① 封面正照 (主页默认展示)</span>
                </div>
                <div class="kit-thumbs-row">
                  <div class="kit-thumb-tile active" id="kitCoverThumbTile" title="点击在下方画布中裁剪调整封面构图">
                    <span style="font-size:0.7rem;color:var(--ink-muted)">待上传</span>
                  </div>
                  <label class="kit-mini-btn" style="cursor:pointer">
                    上传 / 更换封面
                    <input type="file" id="kitAvatarFile" accept="image/jpeg,image/png,image/webp" style="display:none" />
                  </label>
                </div>
              </div>

              <div class="kit-slot-group">
                <div class="kit-slot-title">
                  <span>② 点击切换生活照 / 彩蛋照 (选填，最多 5 张，主页点照片循环切换)</span>
                </div>
                <div class="kit-thumbs-row" id="kitExtraThumbsRow"></div>
                <input type="file" id="kitExtraFilesInput" accept="image/jpeg,image/png,image/webp" multiple style="display:none" />
              </div>
            </div>

            <div class="kit-studio-grid">
              <div class="kit-crop-column">
                <div class="kit-slot-title">
                  <span id="kitCropTargetLabel">✂ 1:1 构图裁剪台（鼠标按住画面拖动移位 · 滚轮或滑块缩放）</span>
                </div>
                <div class="kit-crop-stage" id="kitCropStage">
                  <canvas id="kitCropCanvas" width="840" height="840"></canvas>
                  <div class="kit-crop-grid-overlay"></div>
                  <div class="kit-crop-empty" id="kitCropEmptyHint">上传照片或点击上方缩略图后<br/>可在此自由拖动与缩放裁剪</div>
                </div>
                <div class="kit-crop-controls">
                  <div class="kit-zoom-row">
                    <span>缩放</span>
                    <input type="range" id="kitCropZoom" min="100" max="300" step="2" value="100" />
                    <span id="kitCropZoomVal">100%</span>
                  </div>
                  <div class="kit-mini-btns">
                    <button type="button" class="kit-mini-btn" id="kitCropResetBtn">↺ 居中复原</button>
                    <button type="button" class="kit-mini-btn" id="kitCropRotateBtn">⟳ 旋转 90°</button>
                  </div>
                </div>
              </div>

              <div class="kit-preview-column">
                <div class="kit-slot-title">
                  <span>👁 主页卡片 1:1 实景预览（点击卡片头像可测试切换）</span>
                </div>
                <div class="kit-live-card-shell" id="kitLiveCardPreview"></div>
              </div>
            </div>
          </div>
          <div class="kit-item full">
            <label>研究课题关键词</label>
            <input name="research" maxlength="160" placeholder="例如：车载多模态感知 · 空地异构协同 · 具身智能" />
          </div>
          <div class="kit-item full">
            <label>学术信念 / 一句话签名</label>
            <input name="motto" maxlength="200" placeholder="例如：以物理先验照亮未知视界。" />
          </div>
          <div class="kit-item">
            <label>电子邮箱</label>
            <input name="email" type="email" maxlength="100" placeholder="yourname@stu.xidian.edu.cn" />
          </div>
          <div class="kit-item">
            <label>GitHub / 个人主页链接</label>
            <input name="github" type="url" placeholder="https://github.com/..." />
          </div>
          <div class="kit-item full">
            <label>个人主页正文 (支持 Markdown 标题、列表、加粗与链接)</label>
            <textarea name="body" rows="5" maxlength="5000" placeholder="### 研究方向&#10;- 简述你的研究课题与代表成果...&#10;&#10;### 兴趣爱好&#10;- 平时喜欢运动、摄影或开源项目..."></textarea>
          </div>

          <div class="security-box">
            <div class="kit-item">
              <label>课题组提交口令 (群内获取) *</label>
              <input name="inviteCode" required placeholder="请输入课题组内部口令" autocomplete="off" />
            </div>
            <div class="kit-item">
              <label>图形验证码 (点击图片可刷新) *</label>
              <div class="captcha-row">
                <input name="captchaCode" id="kitCaptchaInput" required placeholder="输入右侧验证码结果" autocomplete="off" style="flex:1" />
                <div class="captcha-img-box" id="kitCaptchaBox" title="点击刷新验证码">加载中...</div>
              </div>
            </div>
          </div>

          <div class="kit-feedback" id="kitFeedbackBox"></div>

          <div class="kit-offline-fallback" id="kitOfflineFallbackBox">
            <h4>⚡ 审核服务器暂时离线或隧道重连中 · 已开启应急保底通道</h4>
            <p>
              您填写的全部内容与头像已安全保存在本机草稿箱中。您可点击下方按钮尝试重连最新服务器地址，或<strong>一键导出应急离线档案包（含资料与头像图片）</strong>发送给课题组管理员，由管理员在后台一键导入上线。
            </p>
            <div class="kit-offline-actions">
              <button type="button" class="kit-offline-btn" id="kitRetryConnectBtn">
                ↻ 重新寻址并连接后端
              </button>
              <button type="button" class="kit-offline-btn primary" id="kitExportOfflineBtn">
                ⬇ 导出应急离线档案包 (.aiphysics.json)
              </button>
            </div>
          </div>

          <div class="kit-item full">
            <button class="copy-mail-box" id="kitSubmitBtn" type="submit" style="justify-content:center;width:100%">
              验证并推送至后端审核
            </button>
          </div>
        </form>
      </div>
    </div>
  `;
}

function openModal(id) {
  const el = document.getElementById(id);
  if (el) {
    el.classList.add('open');
    document.body.style.overflow = 'hidden';
  }
}

function closeModal(id) {
  const el = document.getElementById(id);
  if (el) {
    el.classList.remove('open');
    document.body.style.overflow = '';
  }
}

function enhanceRichHtml(rawHtml) {
  if (!rawHtml) return '';
  return String(rawHtml).replace(
    /<a\s+href="(https?:\/\/[^"]+)"(?![^>]*\btarget=)/gi,
    '<a href="$1" target="_blank" rel="noopener noreferrer"'
  );
}

function showMemberDrawer(memberId) {
  const member = labData.members.find((m) => m.id === memberId);
  if (!member) return;
  const body = document.getElementById('memberDrawerBody');
  if (!body) return;

  const reel = getMemberPhotoReel(member);
  const hasMulti = reel.length > 1;
  let drawerIdx = hasMulti ? (memberPhotoIndexMap[member.id] || 0) % reel.length : 0;

  body.innerHTML = `
    <div style="display:flex;gap:22px;align-items:center;margin:14px 0 24px">
      <div
        id="drawerAvatarBox"
        class="drawer-avatar-box ${hasMulti ? 'has-easter-egg' : ''}"
        ${hasMulti ? `title="点击切换照片 (${drawerIdx + 1}/${reel.length})"` : ''}
      >
        ${renderPhotoDeck(member, reel, drawerIdx)}
        ${hasMulti ? `<span class="easter-egg-dot" style="opacity:1;transform:none">${escapeHtml(formatPhotoCycleBadge(drawerIdx, reel.length))}</span>` : ''}
      </div>
      <div>
        <div class="scholar-meta">${escapeHtml(ROLE_LABELS[member.role] || member.role)}</div>
        <h3 style="font-family:var(--font-serif);font-size:1.6rem;margin:2px 0">${escapeHtml(member.name)}</h3>
        <div style="color:var(--ink-muted);font-size:0.86rem">${escapeHtml(member.nameEn || '')} · ${escapeHtml(member.title || '')}</div>
      </div>
    </div>
    ${member.motto ? `<blockquote class="pi-quote" style="font-size:0.98rem">“${escapeHtml(member.motto)}”</blockquote>` : ''}
    ${member.research ? `<div style="font-size:0.88rem;margin-bottom:16px"><strong>研究方向：</strong>${escapeHtml(member.research)}</div>` : ''}
    <div class="link-row">${renderLinks(member)}</div>
    <div class="paper-markdown">
      ${enhanceRichHtml(member.bodyHtml) || '<p>暂未添加详细个人介绍。</p>'}
    </div>
    <div class="drawer-foot-bar">
      <div style="font-family:var(--font-mono);font-size:0.7rem;color:var(--ink-muted)">
        FILE // 01-content/members/${escapeHtml(member.fileName || `${member.id}.md`)}
      </div>
      ${
        member.role !== 'pi' && member.role !== 'copi'
          ? `<button type="button" class="drawer-edit-btn" id="drawerEditMemberBtn" data-edit-id="${escapeHtml(member.id)}">✎ 在此基础上修改我的档案</button>`
          : ''
      }
    </div>
  `;
  body.querySelectorAll('[data-copy-email]').forEach((btn) => bindCopyEmailButton(btn));
  if (hasMulti) {
    document.getElementById('drawerAvatarBox')?.addEventListener('click', () => {
      drawerIdx = (drawerIdx + 1) % reel.length;
      memberPhotoIndexMap[member.id] = drawerIdx;
      const box = document.getElementById('drawerAvatarBox');
      box?.querySelectorAll('.reel-img').forEach((imgEl, idx) => {
        imgEl.classList.toggle('is-active', idx === drawerIdx);
      });
      const dot = box?.querySelector('.easter-egg-dot');
      if (dot) dot.textContent = formatPhotoCycleBadge(drawerIdx, reel.length);
    });
  }
  document.getElementById('drawerEditMemberBtn')?.addEventListener('click', () => {
    closeModal('memberDrawerModal');
    openModal('memberKitModal');
    applyKitMode('update', member.id, true);
    saveKitDraftNow();
    loadCaptcha();
  });
  openModal('memberDrawerModal');
}

function showLightbox(type, id) {
  const list = type === 'resource' ? labData.resources : labData.moments;
  const item = list.find((x) => x.id === id);
  if (!item) return;

  document.getElementById('lightboxImg').src = assetUrl(item.image || '');
  document.getElementById('lightboxImg').alt = item.title || '';
  document.getElementById('lightboxMeta').textContent =
    type === 'resource' ? `${item.code || ''} — ${item.specs || ''}` : `${item.date || ''} · ${item.location || ''}`;
  document.getElementById('lightboxTitle').textContent = item.title || '';
  document.getElementById('lightboxDesc').textContent = item.bodyRaw || '';
  openModal('lightboxModal');
}

function bindCopyEmailButton(btn) {
  if (!btn || btn._copyBound) return;
  btn._copyBound = true;
  const origText = btn.textContent;
  btn.addEventListener('click', async (e) => {
    e.preventDefault();
    e.stopPropagation();
    const email = btn.dataset.copyEmail || '';
    if (!email) return;
    await copyTextToClipboard(email);
    btn.classList.add('is-copied');
    btn.textContent = `✓ 已复制 ${email}`;
    showSyncNotice(`✓ 已复制邮箱：${email}`);
    clearTimeout(btn._resetTimer);
    btn._resetTimer = setTimeout(() => {
      btn.classList.remove('is-copied');
      btn.textContent = origText;
    }, 2200);
  });
}

function bindEvents() {
  const navbar = document.getElementById('navbar');
  const heroSection = document.getElementById('heroSection');
  const updateNavTone = () => {
    if (!navbar || !heroSection) return;
    const threshold = heroSection.offsetHeight - 80;
    navbar.classList.toggle('on-paper', window.scrollY > Math.max(80, threshold * 0.25));
  };
  updateNavTone();
  window.addEventListener('scroll', updateNavTone, { passive: true });

  const video = document.getElementById('heroVideo');
  const videoBtn = document.getElementById('videoToggleBtn');
  if (video) {
    const onReady = () => video.classList.add('ready');
    if (video.readyState >= 2) onReady();
    video.addEventListener('loadeddata', onReady);
    video.addEventListener('canplay', onReady);
    if (isVideoPaused) video.pause();
  }
  if (video && videoBtn) {
    videoBtn.addEventListener('click', () => {
      if (video.paused) {
        video.play();
        isVideoPaused = false;
        videoBtn.textContent = '❚❚ PAUSE 4K';
      } else {
        video.pause();
        isVideoPaused = true;
        videoBtn.textContent = '▶ PLAY 4K STREAM';
      }
    });
  }

  document.querySelectorAll('[data-lightbox-type]').forEach((el) => {
    el.addEventListener('click', () => showLightbox(el.dataset.lightboxType, el.dataset.itemId));
  });

  document.querySelectorAll('[data-member-id]').forEach((el) => {
    el.addEventListener('click', () => showMemberDrawer(el.dataset.memberId));
  });

  document.querySelectorAll('[data-stop-drawer]').forEach((linkEl) => {
    linkEl.addEventListener('click', (e) => e.stopPropagation());
  });

  document.querySelectorAll('[data-copy-email]').forEach((btn) => bindCopyEmailButton(btn));

  // 导师与学者头像多张生活照点击循环切换（多图层预解码叠放，0ms 纯 GPU 透明度切换）
  document.querySelectorAll('[data-cycle-member]').forEach((picBox) => {
    picBox.addEventListener('click', (e) => {
      e.stopPropagation();
      const id = picBox.dataset.cycleMember;
      const member = (labData.members || []).find((m) => m.id === id);
      const reel = getMemberPhotoReel(member);
      if (reel.length <= 1) return;
      const nextIdx = ((memberPhotoIndexMap[id] || 0) + 1) % reel.length;
      memberPhotoIndexMap[id] = nextIdx;
      picBox.querySelectorAll('.reel-img').forEach((imgEl, idx) => {
        imgEl.classList.toggle('is-active', idx === nextIdx);
      });
      const dot = picBox.querySelector('.easter-egg-dot');
      if (dot) dot.textContent = formatPhotoCycleBadge(nextIdx, reel.length);
      picBox.title = `点击切换照片 (${nextIdx + 1}/${reel.length})`;
    });
  });

  // 大老板多风格肖像丝滑切换
  document.querySelectorAll('[data-pi-switch]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const piId = btn.dataset.piSwitch;
      const idx = Number(btn.dataset.variantIdx || 0);
      const nextUrl = btn.dataset.variantUrl;
      const nextLabel = btn.dataset.variantLabel;
      if (activePortraitIndexMap[piId] === idx) return;
      activePortraitIndexMap[piId] = idx;

      const root = document.querySelector(`[data-pi-portrait-root="${piId}"]`);
      const img = document.querySelector(`[data-pi-img="${piId}"]`);
      const badge = document.querySelector(`[data-pi-badge="${piId}"]`);
      root?.querySelectorAll('[data-pi-switch]').forEach((b) => {
        b.classList.toggle('active', Number(b.dataset.variantIdx) === idx);
      });

      if (img && nextUrl) {
        img.classList.add('switching');
        setTimeout(() => {
          img.src = nextUrl;
          if (badge) badge.textContent = `STYLE 0${idx + 1} // ${nextLabel}`;
          img.onload = () => img.classList.remove('switching');
          setTimeout(() => img.classList.remove('switching'), 120);
        }, 140);
      }
    });
  });

  document.querySelectorAll('#memberFilters [data-filter]').forEach((btn) => {
    btn.addEventListener('click', () => {
      activeMemberFilter = btn.dataset.filter;
      renderApp(true);
    });
  });

  const copyBtn = document.getElementById('copyEmailBtn');
  copyBtn?.addEventListener('click', async () => {
    const email = copyBtn.dataset.email || '';
    await copyTextToClipboard(email);
    const hint = document.getElementById('copyHint');
    if (hint) {
      hint.textContent = '已复制 ✓';
      setTimeout(() => (hint.textContent = '点击复制邮箱'), 2200);
    }
    showSyncNotice(`✓ 已复制课题组邮箱：${email}`);
  });

  document.getElementById('openMemberKitBtn')?.addEventListener('click', () => {
    openModal('memberKitModal');
    restoreKitDraft();
    refreshPhotoWorkbenchUI();
    loadCaptcha();
  });

  document.querySelectorAll('[data-kit-mode]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const nextMode = btn.dataset.kitMode === 'update' ? 'update' : 'create';
      if (nextMode === 'create' && kitSubmissionMode === 'update') {
        clearKitDraft(true);
      }
      applyKitMode(nextMode, selectedTargetMemberId, false);
      refreshPhotoWorkbenchUI();
      scheduleSaveKitDraft();
    });
  });

  document.getElementById('kitTargetMemberSelect')?.addEventListener('change', (ev) => {
    const chosenId = String(ev.target.value || '').trim();
    selectedTargetMemberId = chosenId;
    if (chosenId) {
      populateKitFormFromMember(chosenId);
      saveKitDraftNow();
    }
  });

  document.getElementById('kitCaptchaBox')?.addEventListener('click', () => {
    loadCaptcha();
  });

  document.getElementById('kitClearDraftBtn')?.addEventListener('click', () => {
    clearKitDraft(true);
  });

  document.getElementById('kitRetryConnectBtn')?.addEventListener('click', async () => {
    const retryBtn = document.getElementById('kitRetryConnectBtn');
    if (retryBtn) retryBtn.textContent = '正在寻址重连...';
    await discoverLatestApiBaseUrl();
    const ok = await loadCaptcha();
    if (retryBtn) retryBtn.textContent = '↻ 重新寻址并连接后端';
    if (ok) {
      showKitFeedback('✓ 已成功连接至后端审核服务！请输入验证码后直接点击下方推送。', true);
    } else {
      showKitFeedback('当前仍未连接上审核服务器，建议直接点击「导出应急离线档案包」发给管理员。', false);
    }
  });

  document.getElementById('kitExportOfflineBtn')?.addEventListener('click', () => {
    exportOfflineEmergencyPackage();
  });

  const kitFormEl = document.getElementById('memberKitForm');
  kitFormEl?.addEventListener('input', () => {
    renderLiveHomepageCardPreview();
    scheduleSaveKitDraft();
  });
  kitFormEl?.addEventListener('change', () => {
    renderLiveHomepageCardPreview();
    scheduleSaveKitDraft();
  });

  bindPhotoWorkbenchEvents();

  document.getElementById('memberKitForm')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const formEl = e.currentTarget;
    let apiBase = getApiBaseUrl();

    if (!apiBase) {
      await discoverLatestApiBaseUrl();
      apiBase = getApiBaseUrl();
    }

    if (!apiBase) {
      setOfflineFallbackVisible(true);
      showKitFeedback('未检测到在线审核地址，已为您开启下方应急离线档案包导出通道。', false);
      return;
    }

    if (isSubmittingOnline) return;
    if (kitSubmissionMode === 'update' && !selectedTargetMemberId) {
      showKitFeedback('请先在上方下拉框中选择您要修改的个人档案。', false);
      document.getElementById('kitTargetMemberSelect')?.focus();
      return;
    }
    if (!currentCaptchaId) {
      showKitFeedback('正在获取安全验证码，若服务器维护中可使用下方应急离线包通道...', false);
      const ok = await loadCaptcha();
      if (!ok) setOfflineFallbackVisible(true);
      return;
    }

    const buildSubmissionPayload = () => {
      const fd = new FormData(formEl);
      const payload = new FormData();
      payload.append('captchaId', currentCaptchaId);
      payload.append('captchaCode', String(fd.get('captchaCode') || '').trim());
      payload.append('inviteCode', String(fd.get('inviteCode') || '').trim());
      if (kitSubmissionMode === 'update' && selectedTargetMemberId) {
        payload.append('targetMemberId', selectedTargetMemberId);
        const keptRefs = kitExtraPhotos
          .filter((item) => item.kind === 'existing' && item.rawRef)
          .map((item) => item.rawRef);
        payload.append('keepExtraAvatars', JSON.stringify(keptRefs));
      }
      payload.append('name', String(fd.get('name') || '').trim());
      payload.append('nameEn', String(fd.get('nameEn') || '').trim());
      payload.append('role', String(fd.get('role') || 'master'));
      payload.append('title', String(fd.get('title') || '').trim());
      payload.append('research', String(fd.get('research') || '').trim());
      payload.append('motto', String(fd.get('motto') || '').trim());
      payload.append('email', String(fd.get('email') || '').trim());
      payload.append('github', String(fd.get('github') || '').trim());
      payload.append('bodyRaw', String(fd.get('body') || '').trim());

      if (kitCoverPhoto.croppedDataUri) {
        const coverFile = dataUriToFile(kitCoverPhoto.croppedDataUri, 'cover-portrait.jpg');
        if (coverFile) payload.append('avatarFile', coverFile);
      }
      kitExtraPhotos
        .filter((item) => item.kind === 'new' && item.croppedDataUri)
        .slice(0, MAX_EXTRA_PHOTOS)
        .forEach((item, idx) => {
          const exFile = dataUriToFile(item.croppedDataUri, `lifestyle-${idx + 1}.jpg`);
          if (exFile) payload.append('extraAvatarFiles', exFile);
        });
      return payload;
    };

    const submitBtn = document.getElementById('kitSubmitBtn');
    isSubmittingOnline = true;
    if (submitBtn) submitBtn.textContent = '正在校验验证码并加密推送...';

    try {
      let resp;
      try {
        resp = await fetch(`${apiBase}/api/v1/submissions`, {
          method: 'POST',
          body: buildSubmissionPayload(),
        });
      } catch {
        // 首次连接失败时尝试动态读取 GitHub 最新隧道地址重连
        const switched = await discoverLatestApiBaseUrl();
        if (switched) {
          apiBase = getApiBaseUrl();
          resp = await fetch(`${apiBase}/api/v1/submissions`, {
            method: 'POST',
            body: buildSubmissionPayload(),
          });
        } else {
          throw new Error('network_unreachable');
        }
      }

      if (resp.status >= 502 || resp.status === 404) {
        const switched = await discoverLatestApiBaseUrl();
        if (switched) {
          await loadCaptcha();
          showKitFeedback('检测到服务器隧道已更新，验证码已自动刷新，请重新输入验证码提交。', false);
          return;
        }
        setOfflineFallbackVisible(true);
        showKitFeedback(
          `审核网关暂时不可达 (HTTP ${resp.status})，草稿已自动保存，您可使用下方「导出应急离线档案包」保底回传。`,
          false
        );
        return;
      }

      const resJson = await resp.json().catch(() => ({}));
      if (!resp.ok) {
        showKitFeedback(resJson.detail || `提交未通过校验 (HTTP ${resp.status})，请重试。`, false);
        await loadCaptcha();
        const capInput = document.getElementById('kitCaptchaInput');
        if (capInput) capInput.value = '';
      } else {
        setOfflineFallbackVisible(false);
        const wasUpdate = kitSubmissionMode === 'update';
        clearKitDraft(true);
        showKitFeedback(
          `✓ ${wasUpdate ? '档案修改申请已提交！管理员审核通过后将自动更新您的主页内容与生活照。' : resJson.message || '提交成功！待管理员审核通过后将在门户展示。'}（回执单号：${resJson.submissionId || 'OK'}）`,
          true
        );
        await loadCaptcha();
      }
    } catch {
      setOfflineFallbackVisible(true);
      showKitFeedback(
        '连接后端审核服务器失败！您的资料已保存在本机草稿箱，可直接点击下方「导出应急离线档案包」发给管理员导入。',
        false
      );
    } finally {
      isSubmittingOnline = false;
      if (submitBtn) {
        submitBtn.textContent = kitSubmissionMode === 'update' ? '验证并提交修改申请' : '验证并推送至后端审核';
      }
    }
  });

  document.querySelectorAll('[data-close-modal]').forEach((btn) => {
    btn.addEventListener('click', () => closeModal(btn.dataset.closeModal));
  });
  document.querySelectorAll('.modal-mask').forEach((mask) => {
    mask.addEventListener('click', (e) => {
      if (e.target === mask) closeModal(mask.id);
    });
  });

  const io = new IntersectionObserver(
    (entries) => {
      entries.forEach((en) => {
        if (en.isIntersecting) {
          en.target.classList.add('visible');
          io.unobserve(en.target);
        }
      });
    },
    { threshold: 0.08 }
  );
  document.querySelectorAll('.reveal:not(.visible)').forEach((el) => io.observe(el));
}

window.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') {
    ['lightboxModal', 'memberDrawerModal', 'memberKitModal'].forEach(closeModal);
  }
});

function showSyncNotice(msg) {
  let el = document.getElementById('paperSyncToast');
  if (!el) {
    el = document.createElement('div');
    el.id = 'paperSyncToast';
    el.style.cssText =
      'position:fixed;bottom:24px;right:24px;z-index:400;padding:10px 18px;background:#111317;color:#fff;font-family:var(--font-mono);font-size:0.74rem;transition:opacity 0.3s ease;';
    document.body.appendChild(el);
  }
  el.textContent = msg;
  el.style.opacity = '1';
  clearTimeout(el._t);
  el._t = setTimeout(() => (el.style.opacity = '0'), 2600);
}

function renderApp(keepScroll = false) {
  const prevScroll = window.scrollY;
  document.getElementById('app').innerHTML = buildGalleryHtml();
  if (keepScroll) {
    document.querySelectorAll('.reveal').forEach((el) => el.classList.add('visible'));
    window.scrollTo({ top: prevScroll, behavior: 'instant' });
  }
  bindEvents();
}

function showKitFeedback(msg, isSuccess = false) {
  const box = document.getElementById('kitFeedbackBox');
  if (!box) return;
  box.textContent = msg;
  box.style.display = 'block';
  box.classList.toggle('success', isSuccess);
}

/* ================= 照片交互裁剪、多生活照管理与主页卡片 1:1 实时预览 ================= */

function getActiveEditablePhotoObj() {
  if (activeCropTarget.type === 'cover') {
    return kitCoverPhoto.sourceDataUri ? kitCoverPhoto : null;
  }
  const item = kitExtraPhotos[activeCropTarget.index];
  return item && item.kind === 'new' && item.sourceDataUri ? item : null;
}

function clampCropPan(photoObj, imgEl) {
  if (!photoObj || !imgEl) return { panX: 0, panY: 0, scale: 1 };
  const S = CROP_EXPORT_SIZE;
  const srcW = imgEl.naturalWidth || 1;
  const srcH = imgEl.naturalHeight || 1;
  const rotW = photoObj.rotation % 180 === 0 ? srcW : srcH;
  const rotH = photoObj.rotation % 180 === 0 ? srcH : srcW;
  const baseScale = Math.max(S / rotW, S / rotH);
  const scale = baseScale * (photoObj.zoom || 1);
  const maxPanX = Math.max(0, (rotW * scale - S) / 2);
  const maxPanY = Math.max(0, (rotH * scale - S) / 2);
  photoObj.panX = Math.max(-maxPanX, Math.min(maxPanX, photoObj.panX || 0));
  photoObj.panY = Math.max(-maxPanY, Math.min(maxPanY, photoObj.panY || 0));
  return { panX: photoObj.panX, panY: photoObj.panY, scale };
}

function drawActiveCropCanvas(commitOutput = true) {
  const canvas = document.getElementById('kitCropCanvas');
  const emptyHint = document.getElementById('kitCropEmptyHint');
  const zoomInput = document.getElementById('kitCropZoom');
  const zoomVal = document.getElementById('kitCropZoomVal');
  const targetLabel = document.getElementById('kitCropTargetLabel');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const photoObj = getActiveEditablePhotoObj();
  if (targetLabel) {
    targetLabel.textContent =
      activeCropTarget.type === 'cover'
        ? '✂ 正在调整：封面正照（按住画面拖动移位 · 滚轮/滑块缩放）'
        : `✂ 正在调整：生活照 #${activeCropTarget.index + 1}（按住画面拖动移位 · 滚轮/滑块缩放）`;
  }

  if (!photoObj || !activeCropImgObj) {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    if (emptyHint) {
      emptyHint.style.display = 'grid';
      emptyHint.innerHTML =
        activeCropTarget.type === 'cover' && kitCoverPhoto.existingUrl
          ? '当前正在使用线上已有封面<br/>上传新照片后可在此自由拖动与裁剪'
          : '上传新照片或点击上方新图片缩略图<br/>可在此自由拖动移位与缩放构图';
    }
    if (zoomInput) {
      zoomInput.value = '100';
      zoomInput.disabled = true;
    }
    if (zoomVal) zoomVal.textContent = '100%';
    return;
  }

  if (emptyHint) emptyHint.style.display = 'none';
  if (zoomInput) {
    zoomInput.disabled = false;
    zoomInput.value = String(Math.round((photoObj.zoom || 1) * 100));
  }
  if (zoomVal) zoomVal.textContent = `${Math.round((photoObj.zoom || 1) * 100)}%`;

  const S = CROP_EXPORT_SIZE;
  const { panX, panY, scale } = clampCropPan(photoObj, activeCropImgObj);
  ctx.clearRect(0, 0, S, S);
  ctx.fillStyle = '#f6f5f0';
  ctx.fillRect(0, 0, S, S);
  ctx.save();
  ctx.translate(S / 2 + panX, S / 2 + panY);
  ctx.rotate(((photoObj.rotation || 0) * Math.PI) / 180);
  ctx.drawImage(
    activeCropImgObj,
    (-activeCropImgObj.naturalWidth * scale) / 2,
    (-activeCropImgObj.naturalHeight * scale) / 2,
    activeCropImgObj.naturalWidth * scale,
    activeCropImgObj.naturalHeight * scale
  );
  ctx.restore();

  if (commitOutput) {
    window.clearTimeout(cropCommitTimer);
    cropCommitTimer = window.setTimeout(() => {
      photoObj.croppedDataUri = canvas.toDataURL('image/jpeg', 0.88);
      renderPhotoSlotsStrip();
      renderLiveHomepageCardPreview();
      scheduleSaveKitDraft();
    }, 50);
  }
}

function selectCropTarget(type, index = -1) {
  activeCropTarget = { type, index };
  if (type === 'cover') {
    livePreviewCycleIdx = 0;
  } else if (index >= 0) {
    const hasCover = Boolean(kitCoverPhoto.croppedDataUri || kitCoverPhoto.existingUrl);
    livePreviewCycleIdx = (hasCover ? 1 : 0) + index;
  }
  const photoObj = getActiveEditablePhotoObj();
  if (!photoObj) {
    activeCropImgObj = null;
    renderPhotoSlotsStrip();
    drawActiveCropCanvas(false);
    renderLiveHomepageCardPreview();
    return;
  }
  const img = new Image();
  img.onload = () => {
    activeCropImgObj = img;
    if (!photoObj.croppedDataUri) {
      // 首次载入默认生成裁剪结果
      drawActiveCropCanvas(true);
    } else {
      drawActiveCropCanvas(false);
    }
    renderPhotoSlotsStrip();
    renderLiveHomepageCardPreview();
  };
  img.src = photoObj.sourceDataUri;
}

function renderPhotoSlotsStrip() {
  const coverTile = document.getElementById('kitCoverThumbTile');
  if (coverTile) {
    coverTile.classList.toggle('active', activeCropTarget.type === 'cover');
    const coverSrc = kitCoverPhoto.croppedDataUri || kitCoverPhoto.existingUrl;
    if (coverSrc) {
      coverTile.innerHTML = `<img src="${escapeHtml(coverSrc)}" alt="封面" /><span class="kit-thumb-tag">封面</span>`;
    } else {
      coverTile.innerHTML = `<span style="font-size:0.7rem;color:var(--ink-muted)">待上传</span>`;
    }
  }

  const row = document.getElementById('kitExtraThumbsRow');
  if (!row) return;
  row.innerHTML = '';

  kitExtraPhotos.forEach((item, idx) => {
    const tile = document.createElement('div');
    tile.className = `kit-thumb-tile ${activeCropTarget.type === 'extra' && activeCropTarget.index === idx ? 'active' : ''}`;
    const src = item.kind === 'new' ? item.croppedDataUri || item.sourceDataUri : item.url;
    tile.title = item.kind === 'new' ? `点击在下方裁剪调整生活照 #${idx + 1}` : `已上线生活照 #${idx + 1}`;
    tile.innerHTML = `
      <img src="${escapeHtml(src)}" alt="生活照 ${idx + 1}" />
      <span class="kit-thumb-tag">生活 ${idx + 1}</span>
    `;
    const delBtn = document.createElement('button');
    delBtn.type = 'button';
    delBtn.className = 'kit-thumb-del';
    delBtn.textContent = '✕';
    delBtn.title = '移除这张生活照';
    delBtn.addEventListener('click', (ev) => {
      ev.stopPropagation();
      kitExtraPhotos.splice(idx, 1);
      livePreviewCycleIdx = 0;
      selectCropTarget('cover', -1);
      scheduleSaveKitDraft();
    });
    tile.appendChild(delBtn);
    tile.addEventListener('click', () => {
      if (item.kind === 'new') {
        selectCropTarget('extra', idx);
      } else {
        const hasCover = Boolean(kitCoverPhoto.croppedDataUri || kitCoverPhoto.existingUrl);
        livePreviewCycleIdx = (hasCover ? 1 : 0) + idx;
        renderLiveHomepageCardPreview();
      }
    });
    row.appendChild(tile);
  });

  if (kitExtraPhotos.length < MAX_EXTRA_PHOTOS) {
    const addBtn = document.createElement('button');
    addBtn.type = 'button';
    addBtn.className = 'kit-thumb-add';
    addBtn.innerHTML = `<strong style="font-size:1rem;line-height:1">+</strong><span>生活照 (${kitExtraPhotos.length}/${MAX_EXTRA_PHOTOS})</span>`;
    addBtn.addEventListener('click', () => {
      document.getElementById('kitExtraFilesInput')?.click();
    });
    row.appendChild(addBtn);
  }
}

function getPreviewPhotoReel() {
  const coverSrc = kitCoverPhoto.croppedDataUri || kitCoverPhoto.existingUrl;
  const extras = kitExtraPhotos
    .map((p) => (p.kind === 'new' ? p.croppedDataUri || p.sourceDataUri : p.url))
    .filter(Boolean);
  return [coverSrc, ...extras].filter(Boolean);
}

function renderLiveHomepageCardPreview() {
  const wrap = document.getElementById('kitLiveCardPreview');
  const form = document.getElementById('memberKitForm');
  if (!wrap || !form) return;

  const fd = new FormData(form);
  const name = String(fd.get('name') || '').trim() || '您的姓名';
  const nameEn = String(fd.get('nameEn') || '').trim() || 'Your Name';
  const role = String(fd.get('role') || 'master');
  const title = String(fd.get('title') || '').trim() || ROLE_LABELS[role] || '课题组成员';
  const topic = String(fd.get('research') || fd.get('motto') || '').trim() || '在此实时预览主页展示效果…';

  const reel = getPreviewPhotoReel();
  if (livePreviewCycleIdx >= reel.length) livePreviewCycleIdx = 0;
  const currentSrc = reel[livePreviewCycleIdx] || '';
  const hasMulti = reel.length > 1;

  wrap.innerHTML = `
    <article class="scholar-card">
      <div
        class="scholar-portrait ${hasMulti ? 'has-easter-egg' : ''}"
        id="kitPreviewCardPortrait"
        ${hasMulti ? 'title="点击测试多张照片切换效果"' : ''}
      >
        ${
          reel.length
            ? renderPhotoDeck({ name, nameEn, role }, reel, livePreviewCycleIdx)
            : `<div class="paper-monogram"><span class="glyph">${escapeHtml(getInitials(name, nameEn))}</span><span class="role-tag">${escapeHtml(role.toUpperCase())}</span></div>`
        }
        ${
          hasMulti
            ? `<span class="easter-egg-dot" style="opacity:1;transform:none">${escapeHtml(formatPhotoCycleBadge(livePreviewCycleIdx, reel.length))} 点击测试</span>`
            : ''
        }
      </div>
      <div>
        <div class="scholar-meta">${escapeHtml(title)}</div>
        <h4 class="scholar-name">${escapeHtml(name)}</h4>
      </div>
      <p class="scholar-topic">${escapeHtml(topic)}</p>
    </article>
  `;

  if (hasMulti) {
    document.getElementById('kitPreviewCardPortrait')?.addEventListener('click', () => {
      livePreviewCycleIdx = (livePreviewCycleIdx + 1) % reel.length;
      const box = document.getElementById('kitPreviewCardPortrait');
      box?.querySelectorAll('.reel-img').forEach((imgEl, idx) => {
        imgEl.classList.toggle('is-active', idx === livePreviewCycleIdx);
      });
      const dot = box?.querySelector('.easter-egg-dot');
      if (dot) dot.textContent = `${formatPhotoCycleBadge(livePreviewCycleIdx, reel.length)} 点击测试`;
    });
  }
}

function refreshPhotoWorkbenchUI() {
  selectCropTarget(activeCropTarget.type, activeCropTarget.index);
}

function bindPhotoWorkbenchEvents() {
  document.getElementById('kitCoverThumbTile')?.addEventListener('click', () => {
    selectCropTarget('cover', -1);
  });

  const coverInput = document.getElementById('kitAvatarFile');
  coverInput?.addEventListener('change', async () => {
    const file = coverInput.files?.[0];
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) {
      showKitFeedback('封面照片体积不能超过 5 MB，请压缩后重试。', false);
      coverInput.value = '';
      return;
    }
    const masterUri = await loadMasterImageDataUri(file);
    coverInput.value = '';
    if (!masterUri) return;
    kitCoverPhoto = {
      sourceDataUri: masterUri,
      croppedDataUri: '',
      existingUrl: '',
      zoom: 1,
      panX: 0,
      panY: 0,
      rotation: 0,
    };
    selectCropTarget('cover', -1);
  });

  const extraInput = document.getElementById('kitExtraFilesInput');
  extraInput?.addEventListener('change', async () => {
    const files = Array.from(extraInput.files || []);
    extraInput.value = '';
    if (!files.length) return;
    const remain = MAX_EXTRA_PHOTOS - kitExtraPhotos.length;
    if (remain <= 0) {
      showKitFeedback(`生活照最多可添加 ${MAX_EXTRA_PHOTOS} 张。`, false);
      return;
    }
    let lastAddedIdx = -1;
    for (const file of files.slice(0, remain)) {
      if (file.size > 5 * 1024 * 1024) {
        showKitFeedback(`图片「${file.name}」超过 5 MB，已跳过。`, false);
        continue;
      }
      const masterUri = await loadMasterImageDataUri(file);
      if (!masterUri) continue;
      kitExtraPhotos.push({
        kind: 'new',
        sourceDataUri: masterUri,
        croppedDataUri: '',
        zoom: 1,
        panX: 0,
        panY: 0,
        rotation: 0,
      });
      lastAddedIdx = kitExtraPhotos.length - 1;
      // 立即同步生成初始 1:1 裁剪图，确保多选上传时每一张都有高清预览图
      await new Promise((resolve) => {
        const tempImg = new Image();
        tempImg.onload = () => {
          const item = kitExtraPhotos[lastAddedIdx];
          const c = document.createElement('canvas');
          c.width = CROP_EXPORT_SIZE;
          c.height = CROP_EXPORT_SIZE;
          const cctx = c.getContext('2d');
          const { panX, panY, scale } = clampCropPan(item, tempImg);
          cctx.fillStyle = '#f6f5f0';
          cctx.fillRect(0, 0, CROP_EXPORT_SIZE, CROP_EXPORT_SIZE);
          cctx.save();
          cctx.translate(CROP_EXPORT_SIZE / 2 + panX, CROP_EXPORT_SIZE / 2 + panY);
          cctx.drawImage(
            tempImg,
            (-tempImg.naturalWidth * scale) / 2,
            (-tempImg.naturalHeight * scale) / 2,
            tempImg.naturalWidth * scale,
            tempImg.naturalHeight * scale
          );
          cctx.restore();
          item.croppedDataUri = c.toDataURL('image/jpeg', 0.88);
          resolve();
        };
        tempImg.onerror = () => resolve();
        tempImg.src = masterUri;
      });
    }
    if (lastAddedIdx >= 0) {
      selectCropTarget('extra', lastAddedIdx);
    }
  });

  const stage = document.getElementById('kitCropStage');
  let dragging = false;
  let lastX = 0;
  let lastY = 0;

  stage?.addEventListener('pointerdown', (e) => {
    const photoObj = getActiveEditablePhotoObj();
    if (!photoObj || !activeCropImgObj) return;
    dragging = true;
    lastX = e.clientX;
    lastY = e.clientY;
    stage.setPointerCapture?.(e.pointerId);
  });

  stage?.addEventListener('pointermove', (e) => {
    if (!dragging) return;
    const photoObj = getActiveEditablePhotoObj();
    if (!photoObj || !activeCropImgObj) return;
    const rect = stage.getBoundingClientRect();
    const ratio = CROP_EXPORT_SIZE / Math.max(rect.width, 1);
    photoObj.panX += (e.clientX - lastX) * ratio;
    photoObj.panY += (e.clientY - lastY) * ratio;
    lastX = e.clientX;
    lastY = e.clientY;
    drawActiveCropCanvas(true);
  });

  const stopDrag = () => {
    dragging = false;
  };
  stage?.addEventListener('pointerup', stopDrag);
  stage?.addEventListener('pointercancel', stopDrag);

  stage?.addEventListener(
    'wheel',
    (e) => {
      const photoObj = getActiveEditablePhotoObj();
      if (!photoObj || !activeCropImgObj) return;
      e.preventDefault();
      const delta = e.deltaY < 0 ? 0.08 : -0.08;
      photoObj.zoom = Math.max(1, Math.min(3, (photoObj.zoom || 1) + delta));
      drawActiveCropCanvas(true);
    },
    { passive: false }
  );

  const zoomInput = document.getElementById('kitCropZoom');
  zoomInput?.addEventListener('input', () => {
    const photoObj = getActiveEditablePhotoObj();
    if (!photoObj || !activeCropImgObj) return;
    photoObj.zoom = Math.max(1, Math.min(3, Number(zoomInput.value || 100) / 100));
    drawActiveCropCanvas(true);
  });

  document.getElementById('kitCropResetBtn')?.addEventListener('click', () => {
    const photoObj = getActiveEditablePhotoObj();
    if (!photoObj || !activeCropImgObj) return;
    photoObj.zoom = 1;
    photoObj.panX = 0;
    photoObj.panY = 0;
    photoObj.rotation = 0;
    drawActiveCropCanvas(true);
  });

  document.getElementById('kitCropRotateBtn')?.addEventListener('click', () => {
    const photoObj = getActiveEditablePhotoObj();
    if (!photoObj || !activeCropImgObj) return;
    photoObj.rotation = ((photoObj.rotation || 0) + 90) % 360;
    photoObj.panX = 0;
    photoObj.panY = 0;
    drawActiveCropCanvas(true);
  });
}

function applyKitMode(mode, preselectMemberId = '', autoFill = true) {
  kitSubmissionMode = mode === 'update' ? 'update' : 'create';
  document.getElementById('kitModeCreateBtn')?.classList.toggle('active', kitSubmissionMode === 'create');
  document.getElementById('kitModeUpdateBtn')?.classList.toggle('active', kitSubmissionMode === 'update');
  document.getElementById('kitTargetPicker')?.classList.toggle('visible', kitSubmissionMode === 'update');

  const selectEl = document.getElementById('kitTargetMemberSelect');
  const submitBtn = document.getElementById('kitSubmitBtn');
  if (submitBtn && !isSubmittingOnline) {
    submitBtn.textContent = kitSubmissionMode === 'update' ? '验证并提交修改申请' : '验证并推送至后端审核';
  }

  if (kitSubmissionMode === 'create') {
    selectedTargetMemberId = '';
    if (selectEl) selectEl.value = '';
    kitCoverPhoto.existingUrl = '';
    kitExtraPhotos = kitExtraPhotos.filter((p) => p.kind === 'new');
    return;
  }

  if (preselectMemberId) {
    selectedTargetMemberId = preselectMemberId;
    if (selectEl) selectEl.value = preselectMemberId;
    if (autoFill) {
      populateKitFormFromMember(preselectMemberId);
    }
  }
}

function populateKitFormFromMember(memberId) {
  const form = document.getElementById('memberKitForm');
  const m = (labData.members || []).find((item) => item.id === memberId);
  if (!form || !m) return;

  form.elements.name.value = m.name || '';
  form.elements.nameEn.value = m.nameEn || '';
  if (['postdoc', 'phd', 'master', 'undergrad', 'alumni'].includes(m.role)) {
    form.elements.role.value = m.role;
  }
  form.elements.title.value = m.title || '';
  form.elements.research.value = m.research || '';
  form.elements.motto.value = m.motto || '';
  form.elements.email.value = m.email || '';
  form.elements.github.value = m.github || '';
  form.elements.body.value = m.bodyRaw || '';

  kitCoverPhoto = {
    sourceDataUri: '',
    croppedDataUri: '',
    existingUrl: m.avatarUrl ? assetUrl(m.avatarUrl) : '',
    zoom: 1,
    panX: 0,
    panY: 0,
    rotation: 0,
  };
  const rawExtras =
    Array.isArray(m.extraAvatarUrls) && m.extraAvatarUrls.length
      ? m.extraAvatarUrls
      : m.altAvatarUrl
        ? [m.altAvatarUrl]
        : [];
  kitExtraPhotos = rawExtras
    .filter(Boolean)
    .slice(0, MAX_EXTRA_PHOTOS)
    .map((u) => ({
      kind: 'existing',
      url: assetUrl(u),
      rawRef: u,
    }));

  livePreviewCycleIdx = 0;
  selectCropTarget('cover', -1);

  const statusEl = document.getElementById('kitDraftStatus');
  if (statusEl) {
    statusEl.textContent = `✓ 已自动载入「${m.name}」的当前主页内容与照片，直接修改即可`;
  }
}

function setOfflineFallbackVisible(visible) {
  const box = document.getElementById('kitOfflineFallbackBox');
  if (box) box.classList.toggle('visible', Boolean(visible));
}

function saveKitDraftNow() {
  const form = document.getElementById('memberKitForm');
  if (!form) return;
  const fd = new FormData(form);
  const draft = {
    mode: kitSubmissionMode,
    targetMemberId: kitSubmissionMode === 'update' ? selectedTargetMemberId : '',
    name: String(fd.get('name') || ''),
    nameEn: String(fd.get('nameEn') || ''),
    role: String(fd.get('role') || 'master'),
    title: String(fd.get('title') || ''),
    research: String(fd.get('research') || ''),
    motto: String(fd.get('motto') || ''),
    email: String(fd.get('email') || ''),
    github: String(fd.get('github') || ''),
    body: String(fd.get('body') || ''),
    coverCropped: kitCoverPhoto.croppedDataUri || '',
    extraItems: kitExtraPhotos.map((p) =>
      p.kind === 'existing'
        ? { kind: 'existing', url: p.url, rawRef: p.rawRef }
        : { kind: 'new', croppedDataUri: p.croppedDataUri || '' }
    ),
    savedAt: Date.now(),
  };
  const hasContent =
    draft.name ||
    draft.nameEn ||
    draft.title ||
    draft.research ||
    draft.motto ||
    draft.email ||
    draft.body ||
    draft.coverCropped ||
    draft.extraItems.length > 0;
  if (!hasContent) return;
  try {
    localStorage.setItem(DRAFT_STORAGE_KEY, JSON.stringify(draft));
    const statusEl = document.getElementById('kitDraftStatus');
    if (statusEl) {
      const t = new Date(draft.savedAt).toLocaleTimeString('zh-CN', { hour12: false });
      statusEl.textContent = `✓ 草稿已实时暂存于本机 (${t})`;
    }
  } catch {
    try {
      localStorage.setItem(
        DRAFT_STORAGE_KEY,
        JSON.stringify({ ...draft, coverCropped: '', extraItems: [] })
      );
    } catch {
      // ignore
    }
  }
}

function scheduleSaveKitDraft() {
  window.clearTimeout(draftSaveTimer);
  draftSaveTimer = window.setTimeout(saveKitDraftNow, 260);
}

function restoreKitDraft() {
  const form = document.getElementById('memberKitForm');
  if (!form) return;
  try {
    const raw = localStorage.getItem(DRAFT_STORAGE_KEY);
    if (!raw) return;
    const draft = JSON.parse(raw);
    if (!draft || typeof draft !== 'object') return;
    if (draft.mode === 'update') {
      applyKitMode('update', draft.targetMemberId || '', false);
      if (draft.targetMemberId) {
        const existing = (labData.members || []).find((x) => x.id === draft.targetMemberId);
        if (existing?.avatarUrl && !draft.coverCropped) {
          kitCoverPhoto.existingUrl = assetUrl(existing.avatarUrl);
        }
      }
    } else {
      applyKitMode('create', '', false);
    }
    const fields = ['name', 'nameEn', 'role', 'title', 'research', 'motto', 'email', 'github', 'body'];
    let restoredAny = false;
    for (const key of fields) {
      if (draft[key] && form.elements[key]) {
        form.elements[key].value = draft[key];
        restoredAny = true;
      }
    }
    if (draft.coverCropped) {
      kitCoverPhoto = {
        sourceDataUri: draft.coverCropped,
        croppedDataUri: draft.coverCropped,
        existingUrl: '',
        zoom: 1,
        panX: 0,
        panY: 0,
        rotation: 0,
      };
      restoredAny = true;
    }
    if (Array.isArray(draft.extraItems) && draft.extraItems.length) {
      kitExtraPhotos = draft.extraItems
        .map((it) =>
          it.kind === 'existing'
            ? { kind: 'existing', url: it.url, rawRef: it.rawRef }
            : it.croppedDataUri
              ? {
                  kind: 'new',
                  sourceDataUri: it.croppedDataUri,
                  croppedDataUri: it.croppedDataUri,
                  zoom: 1,
                  panX: 0,
                  panY: 0,
                  rotation: 0,
                }
              : null
        )
        .filter(Boolean)
        .slice(0, MAX_EXTRA_PHOTOS);
      restoredAny = true;
    }
    if (restoredAny) {
      const statusEl = document.getElementById('kitDraftStatus');
      if (statusEl && draft.savedAt) {
        const t = new Date(draft.savedAt).toLocaleString('zh-CN', { hour12: false });
        statusEl.textContent = `✓ 已为您自动恢复上次未提交的草稿（保存于 ${t}）`;
      }
    }
  } catch {
    // 忽略损坏草稿
  }
}

function clearKitDraft(resetForm = false) {
  window.clearTimeout(draftSaveTimer);
  kitCoverPhoto = {
    sourceDataUri: '',
    croppedDataUri: '',
    existingUrl: '',
    zoom: 1,
    panX: 0,
    panY: 0,
    rotation: 0,
  };
  kitExtraPhotos = [];
  activeCropImgObj = null;
  activeCropTarget = { type: 'cover', index: -1 };
  livePreviewCycleIdx = 0;
  try {
    localStorage.removeItem(DRAFT_STORAGE_KEY);
  } catch {
    // ignore
  }
  if (resetForm) {
    const form = document.getElementById('memberKitForm');
    form?.reset();
    applyKitMode('create', '', false);
    refreshPhotoWorkbenchUI();
    const statusEl = document.getElementById('kitDraftStatus');
    if (statusEl) statusEl.textContent = '✓ 已清空本地草稿';
  }
}

function exportOfflineEmergencyPackage() {
  const form = document.getElementById('memberKitForm');
  if (!form) return;
  if (kitSubmissionMode === 'update' && !selectedTargetMemberId) {
    showKitFeedback('请先在上方下拉框中选择您要修改的个人档案后再导出。', false);
    return;
  }
  const fd = new FormData(form);
  const name = String(fd.get('name') || '').trim();
  const nameEn = String(fd.get('nameEn') || '').trim();
  if (!name || !nameEn) {
    showKitFeedback('请至少填写「中文姓名」和「英文名 / 拼音」后再导出应急档案包。', false);
    return;
  }
  const keptRefs =
    kitSubmissionMode === 'update'
      ? kitExtraPhotos.filter((p) => p.kind === 'existing' && p.rawRef).map((p) => p.rawRef)
      : undefined;
  const pkg = {
    schema: 'ai-physics-offline-submission/v1',
    exportedAt: new Date().toISOString(),
    profile: {
      ...(kitSubmissionMode === 'update' && selectedTargetMemberId
        ? { targetMemberId: selectedTargetMemberId, keepExtraAvatars: keptRefs }
        : {}),
      name,
      nameEn,
      role: String(fd.get('role') || 'master'),
      title: String(fd.get('title') || '').trim(),
      research: String(fd.get('research') || '').trim(),
      motto: String(fd.get('motto') || '').trim(),
      email: String(fd.get('email') || '').trim(),
      github: String(fd.get('github') || '').trim(),
      bodyRaw: String(fd.get('body') || '').trim(),
    },
    avatarDataUri: kitCoverPhoto.croppedDataUri || '',
    extraAvatarDataUris: kitExtraPhotos
      .filter((p) => p.kind === 'new' && p.croppedDataUri)
      .map((p) => p.croppedDataUri),
  };
  const blob = new Blob([JSON.stringify(pkg, null, 2)], { type: 'application/json;charset=utf-8' });
  const safeSlug =
    nameEn
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '') || 'member';
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `member-submission-${safeSlug}.aiphysics.json`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  showKitFeedback(
    `✓ 已导出应急离线包「member-submission-${safeSlug}.aiphysics.json」（内含文字资料、裁剪封面与生活照），请直接发送给课题组管理员在后台一键导入！`,
    true
  );
}

async function loadCaptcha() {
  let apiBase = getApiBaseUrl();
  const box = document.getElementById('kitCaptchaBox');
  if (!box) return false;
  if (!apiBase) {
    await discoverLatestApiBaseUrl();
    apiBase = getApiBaseUrl();
  }
  if (!apiBase) {
    box.textContent = '离线 / 点击重试';
    setOfflineFallbackVisible(true);
    return false;
  }
  box.textContent = '刷新中...';
  const fetchOnce = async (base) => {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 4500);
    try {
      const resp = await fetch(`${base}/api/v1/captcha`, { cache: 'no-store', signal: ctrl.signal });
      clearTimeout(timer);
      if (!resp.ok) throw new Error('captcha failed');
      return await resp.json();
    } catch (err) {
      clearTimeout(timer);
      throw err;
    }
  };

  try {
    let data;
    try {
      data = await fetchOnce(apiBase);
    } catch {
      const switched = await discoverLatestApiBaseUrl();
      if (!switched) throw new Error('captcha unreachable');
      data = await fetchOnce(getApiBaseUrl());
    }
    currentCaptchaId = data.captchaId || '';
    setOfflineFallbackVisible(false);
    if (data.svgDataUri) {
      box.innerHTML = `<img src="${escapeHtml(data.svgDataUri)}" alt="验证码" />`;
    } else {
      box.textContent = '点击重试';
    }
    return true;
  } catch {
    currentCaptchaId = '';
    box.textContent = '离线 / 点击重试';
    setOfflineFallbackVisible(true);
    return false;
  }
}

async function syncApprovedMembersFromBackend(silentCheck = false) {
  let apiBase = getApiBaseUrl();
  if (!apiBase) return;
  const now = Date.now();
  if (silentCheck && now - lastBackendSyncTick < 2500) return;
  lastBackendSyncTick = now;

  const fetchMembersOnce = async (base) => {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 4500);
    try {
      const resp = await fetch(`${base}/api/v1/public/members`, {
        signal: ctrl.signal,
        cache: 'no-store',
      });
      clearTimeout(timer);
      if (!resp.ok) throw new Error('members failed');
      return await resp.json();
    } catch (err) {
      clearTimeout(timer);
      throw err;
    }
  };

  try {
    let data;
    try {
      data = await fetchMembersOnce(apiBase);
    } catch {
      const switched = await discoverLatestApiBaseUrl();
      if (!switched) return;
      apiBase = getApiBaseUrl();
      data = await fetchMembersOnce(apiBase);
    }
    if (!Array.isArray(data.members) || (data.members.length === 0 && !data.updatedAt)) return;
    if (silentCheck && data.updatedAt && data.updatedAt === lastBackendUpdatedAt) return;
    lastBackendUpdatedAt = data.updatedAt || now;

    const normalized = data.members.map((m) => {
      const staticRef = staticMembersById[m.id];
      const fixUrl = (u, staticUrl) => {
        if (!u) return '';
        // 若该头像文件名与前端内置静态高清头像同名（未被后台替换为新上传 UUID），优先使用同源 GitHub Pages CDN 最新静态高清图
        if (staticUrl) {
          const baseName = u.split('?')[0].split('/').pop();
          const staticBase = staticUrl.split('?')[0].split('/').pop();
          if (baseName && baseName === staticBase) {
            return staticUrl;
          }
        }
        if (/^(https?:|data:|blob:)/i.test(u)) return u;
        if (u.startsWith('/api/')) return `${apiBase}${u}`;
        return u;
      };
      if (staticRef?.role === 'pi') {
        return staticRef;
      }
      return {
        ...m,
        email: m.email || staticRef?.email || '',
        avatarUrl: fixUrl(m.avatarUrl, staticRef?.avatarUrl),
        altAvatarUrl: fixUrl(m.altAvatarUrl, staticRef?.altAvatarUrl),
        extraAvatarUrls: Array.isArray(m.extraAvatarUrls)
          ? m.extraAvatarUrls
              .map((u, idx) => fixUrl(u, staticRef?.extraAvatarUrls?.[idx]))
              .filter(Boolean)
          : [],
        portraitVariants: Array.isArray(m.portraitVariants)
          ? m.portraitVariants.map((v, i) => ({
              ...v,
              url: fixUrl(v.url, staticRef?.portraitVariants?.[i]?.url),
            }))
          : [],
      };
    });
    normalized.sort(compareMembers);
    const changed = JSON.stringify(normalized) !== JSON.stringify(labData.members);
    labData = { ...labData, members: normalized };
    try {
      localStorage.setItem(
        MEMBERS_CACHE_KEY,
        JSON.stringify({ updatedAt: lastBackendUpdatedAt, members: normalized })
      );
    } catch {
      // ignore storage quota errors
    }
    const anyModalOpen = document.querySelector('.modal-mask.open');
    if (changed && !anyModalOpen) {
      renderApp(true);
    }
  } catch {
    // 后端未连接或维护时静默回退内置静态快照，保证门户 100% 正常浏览
  }
}

renderApp(false);
syncApprovedMembersFromBackend(false);

// 当管理员在后台上下线成员后切回门户标签页时，自动无感拉取最新状态（无需手动按 F5）
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible') {
    syncApprovedMembersFromBackend(true);
  }
});
window.addEventListener('focus', () => {
  syncApprovedMembersFromBackend(true);
});

if (import.meta.hot) {
  import.meta.hot.on('lab-content-update', (freshData) => {
    labData = freshData;
    renderApp(true);
    showSyncNotice('✓ 已实时同步 01-content 最新档案');
  });
}
