import initialLabData from 'virtual:lab-content';

let labData = initialLabData;
let activeMemberFilter = 'all';
let isVideoPaused = false;
const activePortraitIndexMap = {};
const toggledAltAvatarMap = {};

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

function renderAvatar(member) {
  if (member.avatarUrl) {
    return `<img src="${escapeHtml(assetUrl(member.avatarUrl))}" alt="${escapeHtml(member.name)}" loading="lazy" />`;
  }
  return `
    <div class="paper-monogram">
      <span class="glyph">${escapeHtml(getInitials(member.name, member.nameEn))}</span>
      <span class="role-tag">${escapeHtml((member.role || 'SCHOLAR').toUpperCase())}</span>
    </div>
  `;
}

function renderLinks(member) {
  const items = [];
  if (member.email) items.push(`<a class="swiss-link" href="mailto:${escapeHtml(member.email)}">EMAIL ↗</a>`);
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
  const regularMembers = members.filter((m) => m.role !== 'pi' && m.role !== 'copi');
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
              <div class="pi-prose">${pi.bodyHtml || ''}</div>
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
                const hasEgg = Boolean(copi.altAvatarUrl);
                const showingAlt = Boolean(toggledAltAvatarMap[copi.id]);
                const displayUrl = showingAlt && copi.altAvatarUrl ? copi.altAvatarUrl : copi.avatarUrl;
                if (hasEgg) {
                  const preload = new Image();
                  preload.src = assetUrl(copi.altAvatarUrl);
                }
                return `
              <article class="copi-sheet reveal" data-member-id="${escapeHtml(copi.id)}">
                <div
                  class="copi-pic ${hasEgg ? 'has-easter-egg' : ''}"
                  ${hasEgg ? `data-egg-toggle="${escapeHtml(copi.id)}" data-primary-src="${escapeHtml(assetUrl(copi.avatarUrl))}" data-alt-src="${escapeHtml(assetUrl(copi.altAvatarUrl))}" title="点击切换照片"` : ''}
                >
                  ${
                    displayUrl
                      ? `<img src="${escapeHtml(assetUrl(displayUrl))}" alt="${escapeHtml(copi.name)}" loading="lazy" />`
                      : renderAvatar(copi)
                  }
                  ${hasEgg ? `<span class="easter-egg-dot">${showingAlt ? '↺ 还原' : '📷'}</span>` : ''}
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
                  <span class="copi-sheet-cta">查看完整成果与简介 ↗</span>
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
            + 成员自助导出个人档案 (.md)
          </button>
        </div>

        <div class="scholars-grid">
          ${filteredMembers
            .map(
              (m) => `
            <article class="scholar-card reveal visible" data-member-id="${escapeHtml(m.id)}">
              <div class="scholar-portrait">${renderAvatar(m)}</div>
              <div>
                <div class="scholar-meta">${escapeHtml(m.title || ROLE_LABELS[m.role] || '')}</div>
                <h4 class="scholar-name">${escapeHtml(m.name)}</h4>
              </div>
              <p class="scholar-topic">${escapeHtml(m.research || m.motto || '')}</p>
            </article>
          `
            )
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

    <!-- 成员自助 Markdown 生成器 -->
    <div class="modal-mask" id="memberKitModal">
      <div class="paper-kit" role="dialog" aria-modal="true">
        <div style="display:flex;justify-content:space-between;align-items:center">
          <div>
            <div class="swiss-index" style="margin-bottom:6px">SELF-SERVICE PROFILE GENERATOR</div>
            <h3 style="font-family:var(--font-serif);font-size:1.35rem">导出个人 Markdown 档案 (.md)</h3>
          </div>
          <button class="close-square" data-close-modal="memberKitModal" type="button">✕</button>
        </div>
        <p style="color:var(--ink-secondary);font-size:0.86rem;margin-top:8px">
          导出后提交至仓库目录 <code>01-content/members/</code>，自选头像上传至 <code>01-content/members/avatars/</code>，网站即会自动构建更新。
        </p>

        <form class="kit-grid" id="memberKitForm">
          <div class="kit-item">
            <label>中文姓名 *</label>
            <input name="name" required placeholder="例如：李知行" />
          </div>
          <div class="kit-item">
            <label>英文名 / 拼音 *</label>
            <input name="nameEn" required placeholder="例如：Zhixing Li" />
          </div>
          <div class="kit-item">
            <label>角色分组</label>
            <select name="role">
              <option value="phd">博士研究生 (phd)</option>
              <option value="master" selected>硕士研究生 (master)</option>
              <option value="postdoc">博士后研究员 (postdoc)</option>
              <option value="copi">青年导师 (copi)</option>
              <option value="undergrad">本科科研实习 (undergrad)</option>
              <option value="alumni">毕业校友 (alumni)</option>
            </select>
          </div>
          <div class="kit-item">
            <label>年级 / 职称</label>
            <input name="title" placeholder="例如：2026 级硕士研究生" />
          </div>
          <div class="kit-item full">
            <label>自选头像文件名 (可选择本地图片预览)</label>
            <div style="display:flex;gap:12px;align-items:center">
              <input name="avatar" id="kitAvatarName" placeholder="例如：li-zhixing.jpg" style="flex:1" />
              <label style="padding:9px 14px;border:1px solid var(--ink-primary);cursor:pointer;font-size:0.82rem;white-space:nowrap">
                本地选图预览
                <input type="file" id="kitAvatarFile" accept="image/*" style="display:none" />
              </label>
              <img id="kitAvatarPreview" alt="" style="width:42px;height:42px;object-fit:cover;display:none;border:1px solid var(--rule-line)" />
            </div>
          </div>
          <div class="kit-item full">
            <label>研究课题关键词</label>
            <input name="research" placeholder="例如：UAV与智能车联合感知 · 跨视角三维重建" />
          </div>
          <div class="kit-item full">
            <label>学术信念 / 一句话签名</label>
            <input name="motto" placeholder="例如：以物理先验照亮未知视界。" />
          </div>
          <div class="kit-item">
            <label>电子邮箱</label>
            <input name="email" placeholder="yourname@univ.edu.cn" />
          </div>
          <div class="kit-item">
            <label>GitHub / 主页链接</label>
            <input name="github" placeholder="https://github.com/..." />
          </div>
          <div class="kit-item full">
            <label>个人主页正文 (Markdown 格式)</label>
            <textarea name="body" rows="5" placeholder="### 研究方向&#10;- 简述你的研究课题..."></textarea>
          </div>
          <div class="kit-item full">
            <button class="copy-mail-box" type="submit" style="justify-content:center;width:100%">
              一键生成并下载 .md 档案文件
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

function showMemberDrawer(memberId) {
  const member = labData.members.find((m) => m.id === memberId);
  if (!member) return;
  const body = document.getElementById('memberDrawerBody');
  if (!body) return;

  body.innerHTML = `
    <div style="display:flex;gap:22px;align-items:center;margin:14px 0 24px">
      <div style="width:94px;height:94px;overflow:hidden;border:1px solid var(--rule-line);background:var(--paper-warm);flex-shrink:0;display:grid;place-items:center">
        ${renderAvatar(member)}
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
      ${member.bodyHtml || '<p>暂未添加详细个人介绍。</p>'}
    </div>
    <div style="margin-top:28px;padding-top:14px;border-top:1px solid var(--rule-line);font-family:var(--font-mono);font-size:0.7rem;color:var(--ink-muted)">
      FILE // 01-content/members/${escapeHtml(member.fileName)}
    </div>
  `;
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

  // 导师头像低调隐藏彩蛋：仅当鼠标移至头像并点击时切换另一张生活照（阻止冒泡打开抽屉）
  document.querySelectorAll('[data-egg-toggle]').forEach((picBox) => {
    picBox.addEventListener('click', (e) => {
      e.stopPropagation();
      const id = picBox.dataset.eggToggle;
      const nextState = !toggledAltAvatarMap[id];
      toggledAltAvatarMap[id] = nextState;
      const img = picBox.querySelector('img');
      const dot = picBox.querySelector('.easter-egg-dot');
      const targetSrc = nextState ? picBox.dataset.altSrc : picBox.dataset.primarySrc;
      if (img && targetSrc) {
        img.classList.add('switching');
        setTimeout(() => {
          img.src = targetSrc;
          if (dot) dot.textContent = nextState ? '↺ 还原' : '📷';
          img.onload = () => img.classList.remove('switching');
          setTimeout(() => img.classList.remove('switching'), 120);
        }, 130);
      }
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
    try {
      await navigator.clipboard.writeText(email);
      const hint = document.getElementById('copyHint');
      if (hint) {
        hint.textContent = '已复制 ✓';
        setTimeout(() => (hint.textContent = '点击复制邮箱'), 2000);
      }
    } catch {
      window.location.href = `mailto:${email}`;
    }
  });

  document.getElementById('openMemberKitBtn')?.addEventListener('click', () => openModal('memberKitModal'));

  const avatarInput = document.getElementById('kitAvatarFile');
  avatarInput?.addEventListener('change', () => {
    const file = avatarInput.files?.[0];
    if (!file) return;
    document.getElementById('kitAvatarName').value = file.name;
    const prev = document.getElementById('kitAvatarPreview');
    prev.src = URL.createObjectURL(file);
    prev.style.display = 'block';
  });

  document.getElementById('memberKitForm')?.addEventListener('submit', (e) => {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    const name = String(fd.get('name') || '').trim();
    const nameEn = String(fd.get('nameEn') || '').trim();
    const slug =
      nameEn
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-|-$/g, '') || 'scholar-profile';

    const md = [
      '---',
      'order: 30',
      `name: "${name}"`,
      `nameEn: "${nameEn}"`,
      `role: "${fd.get('role') || 'master'}"`,
      `title: "${fd.get('title') || ''}"`,
      `avatar: "${fd.get('avatar') || ''}"`,
      `research: "${fd.get('research') || ''}"`,
      `motto: "${fd.get('motto') || ''}"`,
      `email: "${fd.get('email') || ''}"`,
      `github: "${fd.get('github') || ''}"`,
      '---',
      '',
      String(fd.get('body') || '').trim() || `大家好，我是${name}，目前在课题组开展物理与智能交叉方向研究。`,
      '',
    ].join('\n');

    const blob = new Blob([md], { type: 'text/markdown;charset=utf-8' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `${slug}.md`;
    a.click();
    closeModal('memberKitModal');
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

renderApp(false);

if (import.meta.hot) {
  import.meta.hot.on('lab-content-update', (freshData) => {
    labData = freshData;
    renderApp(true);
    showSyncNotice('✓ 已实时同步 01-content 最新档案');
  });
}
