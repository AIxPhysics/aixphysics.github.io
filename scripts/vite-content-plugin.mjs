import fs from 'node:fs';
import path from 'node:path';

const VIRTUAL_ID = 'virtual:lab-content';
const RESOLVED_VIRTUAL_ID = '\0' + VIRTUAL_ID;

const MIME_MAP = {
  '.mp4': 'video/mp4',
  '.webm': 'video/webm',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.avif': 'image/avif',
  '.svg': 'image/svg+xml',
  '.gif': 'image/gif',
};

/**
 * 轻量稳健的 YAML Frontmatter 解析器（支持字符串、数字、布尔值及简单列表）
 */
function parseFrontmatter(raw) {
  const normalized = raw.replace(/\r\n/g, '\n');
  const match = normalized.match(/^---\n([\s\S]*?)\n---\n?([\s\S]*)$/);
  if (!match) {
    return { data: {}, body: normalized.trim() };
  }

  const yamlLines = match[1].split('\n');
  const body = match[2].trim();
  const data = {};
  let currentListKey = null;

  for (const rawLine of yamlLines) {
    const trimmed = rawLine.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;

    if (trimmed.startsWith('- ') && currentListKey) {
      const itemVal = cleanScalar(trimmed.slice(2).trim());
      data[currentListKey].push(itemVal);
      continue;
    }

    const colonIdx = rawLine.indexOf(':');
    if (colonIdx === -1) continue;

    const key = rawLine.slice(0, colonIdx).trim();
    const rest = stripInlineComment(rawLine.slice(colonIdx + 1)).trim();

    if (rest === '') {
      data[key] = [];
      currentListKey = key;
    } else {
      currentListKey = null;
      data[key] = cleanScalar(rest);
    }
  }

  return { data, body };
}

function stripInlineComment(val) {
  let inSingle = false;
  let inDouble = false;
  for (let i = 0; i < val.length; i++) {
    const ch = val[i];
    if (ch === "'" && !inDouble) inSingle = !inSingle;
    else if (ch === '"' && !inSingle) inDouble = !inDouble;
    else if (ch === '#' && !inSingle && !inDouble && (i === 0 || /\s/.test(val[i - 1]))) {
      return val.slice(0, i);
    }
  }
  return val;
}

function cleanScalar(val) {
  if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
    return val.slice(1, -1);
  }
  if (val === 'true') return true;
  if (val === 'false') return false;
  if (/^-?\d+(\.\d+)?$/.test(val)) return Number(val);
  return val;
}

function escapeHtml(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function formatInlineMarkdown(text) {
  let out = escapeHtml(text);
  out = out.replace(/\\\*/g, '&#42;');
  out = out.replace(/`([^`]+)`/g, '<code>$1</code>');
  out = out.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
  out = out.replace(/\*([^*]+)\*/g, '<em>$1</em>');
  out = out.replace(/\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g, '<a href="$2" target="_blank" rel="noopener noreferrer">$1</a>');
  return out;
}

/**
 * 将成员与资源简介的 Markdown 正文转换为结构优雅的 HTML
 */
function renderMarkdown(md) {
  if (!md) return '';
  const lines = md.replace(/\r\n/g, '\n').split('\n');
  const html = [];
  let inList = false;
  let paragraphBuffer = [];

  const flushParagraph = () => {
    if (paragraphBuffer.length > 0) {
      html.push(`<p>${formatInlineMarkdown(paragraphBuffer.join(' '))}</p>`);
      paragraphBuffer = [];
    }
  };

  const closeList = () => {
    if (inList) {
      html.push('</ul>');
      inList = false;
    }
  };

  for (const line of lines) {
    const t = line.trim();
    if (!t) {
      flushParagraph();
      closeList();
      continue;
    }
    if (t.startsWith('### ')) {
      flushParagraph();
      closeList();
      html.push(`<h3>${formatInlineMarkdown(t.slice(4))}</h3>`);
    } else if (t.startsWith('## ')) {
      flushParagraph();
      closeList();
      html.push(`<h2>${formatInlineMarkdown(t.slice(3))}</h2>`);
    } else if (t.startsWith('- ') || t.startsWith('* ')) {
      flushParagraph();
      if (!inList) {
        html.push('<ul>');
        inList = true;
      }
      html.push(`<li>${formatInlineMarkdown(t.slice(2))}</li>`);
    } else if (t.startsWith('> ')) {
      flushParagraph();
      closeList();
      html.push(`<blockquote>${formatInlineMarkdown(t.slice(2))}</blockquote>`);
    } else {
      closeList();
      paragraphBuffer.push(t);
    }
  }

  flushParagraph();
  closeList();
  return html.join('\n');
}

function resolveMemberAvatar(memberSlug, explicitAvatar, avatarsDir) {
  if (explicitAvatar) {
    if (explicitAvatar.startsWith('http://') || explicitAvatar.startsWith('https://') || explicitAvatar.startsWith('/')) {
      return explicitAvatar;
    }
    const candidate = path.join(avatarsDir, explicitAvatar);
    if (fs.existsSync(candidate)) {
      const mtime = Math.floor(fs.statSync(candidate).mtimeMs);
      return `/avatars/${encodeURIComponent(explicitAvatar)}?v=${mtime}`;
    }
  }

  // 若未填写 avatar 字段，自动检测 avatars/ 下与 Markdown 同名（或去掉序号前缀同名）的头像文件
  const cleanSlug = memberSlug.replace(/^\d+-/, '');
  const exts = ['.jpg', '.jpeg', '.png', '.webp', '.avif'];
  for (const slugCandidate of [memberSlug, cleanSlug]) {
    for (const ext of exts) {
      const fileName = `${slugCandidate}${ext}`;
      const fullPath = path.join(avatarsDir, fileName);
      if (fs.existsSync(fullPath)) {
        const mtime = Math.floor(fs.statSync(fullPath).mtimeMs);
        return `/avatars/${encodeURIComponent(fileName)}?v=${mtime}`;
      }
    }
  }
  return '';
}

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

function loadCollection(dirPath, extraMapper = (item) => item) {
  if (!fs.existsSync(dirPath)) return [];
  const files = fs.readdirSync(dirPath).filter((f) => f.endsWith('.md') && !f.startsWith('_'));

  const items = files.map((file) => {
    const fullPath = path.join(dirPath, file);
    const slug = path.basename(file, '.md');
    const raw = fs.readFileSync(fullPath, 'utf-8');
    const { data, body } = parseFrontmatter(raw);
    return extraMapper({
      id: slug,
      fileName: file,
      order: typeof data.order === 'number' ? data.order : 999,
      ...data,
      bodyRaw: body,
      bodyHtml: renderMarkdown(body),
    });
  });

  items.sort((a, b) => a.order - b.order || String(a.id).localeCompare(String(b.id), 'zh-CN'));
  return items;
}

function loadAllContent(rootDir) {
  const contentDir = path.join(rootDir, '01-content');
  const sitePath = path.join(contentDir, 'site.json');
  const avatarsDir = path.join(contentDir, 'members', 'avatars');

  const site = fs.existsSync(sitePath) ? JSON.parse(fs.readFileSync(sitePath, 'utf-8')) : {};
  const resources = loadCollection(path.join(contentDir, 'resources'));
  const moments = loadCollection(path.join(contentDir, 'moments'));
  const members = loadCollection(path.join(contentDir, 'members'), (item) => {
    // 支持可切换多风格肖像列表 (格式: "标签名|文件名.jpg")
    const portraitVariants = Array.isArray(item.portraits)
      ? item.portraits
          .map((entry) => {
            const [label, file] = String(entry).split('|').map((s) => s.trim());
            if (!label || !file) return null;
            const url = resolveMemberAvatar(item.id, file, avatarsDir);
            return url ? { label, url } : null;
          })
          .filter(Boolean)
      : [];

    const extraFromList = Array.isArray(item.extraAvatars)
      ? item.extraAvatars.map((fn) => resolveMemberAvatar(item.id, String(fn).trim(), avatarsDir)).filter(Boolean)
      : [];
    const primaryUrl =
      portraitVariants[0]?.url ||
      resolveMemberAvatar(item.id, item.avatar, avatarsDir) ||
      extraFromList[0] ||
      '';
    const altUrl = item.altAvatar ? resolveMemberAvatar(item.id, item.altAvatar, avatarsDir) : '';
    const extraAvatarUrls = [altUrl, ...extraFromList].filter(
      (u, idx, arr) => u && u !== primaryUrl && arr.indexOf(u) === idx
    );

    return {
      ...item,
      avatarUrl: primaryUrl,
      altAvatarUrl: extraAvatarUrls[0] || '',
      extraAvatarUrls,
      portraitVariants,
    };
  })
    .filter((m) => m.isActive !== false)
    .sort(compareMembers);

  return {
    site,
    resources,
    moments,
    members,
    updatedAt: Date.now(),
  };
}

/**
 * 支持 HTTP 206 Range 请求的媒体静态流服务（确保 4K 大视频在浏览器中瞬时拖动与无缝循环）
 */
function serveFileWithRange(req, res, filePath) {
  const stat = fs.statSync(filePath);
  const ext = path.extname(filePath).toLowerCase();
  const contentType = MIME_MAP[ext] || 'application/octet-stream';
  const range = req.headers.range;

  res.setHeader('Accept-Ranges', 'bytes');
  res.setHeader('Cache-Control', 'no-cache');

  if (range) {
    const parts = range.replace(/bytes=/, '').split('-');
    const start = parseInt(parts[0], 10);
    const end = parts[1] ? parseInt(parts[1], 10) : stat.size - 1;
    if (start >= stat.size || end >= stat.size) {
      res.statusCode = 416;
      res.setHeader('Content-Range', `bytes */${stat.size}`);
      res.end();
      return;
    }
    res.statusCode = 206;
    res.setHeader('Content-Range', `bytes ${start}-${end}/${stat.size}`);
    res.setHeader('Content-Length', end - start + 1);
    res.setHeader('Content-Type', contentType);
    fs.createReadStream(filePath, { start, end }).pipe(res);
  } else {
    res.statusCode = 200;
    res.setHeader('Content-Length', stat.size);
    res.setHeader('Content-Type', contentType);
    fs.createReadStream(filePath).pipe(res);
  }
}

function copyDirRecursive(src, dest) {
  if (!fs.existsSync(src)) return;
  fs.mkdirSync(dest, { recursive: true });
  for (const entry of fs.readdirSync(src, { withFileTypes: true })) {
    const srcPath = path.join(src, entry.name);
    const destPath = path.join(dest, entry.name);
    if (entry.isDirectory()) {
      copyDirRecursive(srcPath, destPath);
    } else {
      fs.copyFileSync(srcPath, destPath);
    }
  }
}

export function labContentPlugin(sharedRootDir) {
  const contentDir = path.join(sharedRootDir, '01-content');
  const mediaDir = path.join(sharedRootDir, '02-media');
  const avatarsDir = path.join(contentDir, 'members', 'avatars');
  let outDir = 'dist';

  return {
    name: 'vite-plugin-lab-content',

    configResolved(resolvedConfig) {
      outDir = path.resolve(resolvedConfig.root, resolvedConfig.build.outDir);
    },

    resolveId(id) {
      if (id === VIRTUAL_ID) return RESOLVED_VIRTUAL_ID;
      return null;
    },

    load(id) {
      if (id === RESOLVED_VIRTUAL_ID) {
        const payload = loadAllContent(sharedRootDir);
        return `export default ${JSON.stringify(payload, null, 2)};`;
      }
      return null;
    },

    configureServer(server) {
      // 监听共享内容库与媒体库文件变更，实现成员提交 Markdown / 头像后毫秒级热更新
      server.watcher.add([contentDir, mediaDir]);

      const triggerReload = (changedPath) => {
        const normalized = path.resolve(changedPath);
        if (normalized.startsWith(path.resolve(contentDir)) || normalized.startsWith(path.resolve(mediaDir))) {
          const mod = server.moduleGraph.getModuleById(RESOLVED_VIRTUAL_ID);
          if (mod) server.moduleGraph.invalidateModule(mod);
          const freshData = loadAllContent(sharedRootDir);
          server.ws.send({
            type: 'custom',
            event: 'lab-content-update',
            data: freshData,
          });
        }
      };

      server.watcher.on('add', triggerReload);
      server.watcher.on('change', triggerReload);
      server.watcher.on('unlink', triggerReload);

      // 挂载共享 /media 与 /avatars 路由
      server.middlewares.use((req, res, next) => {
        if (!req.url) return next();
        const cleanUrl = decodeURIComponent(req.url.split('?')[0]);

        if (cleanUrl.startsWith('/media/')) {
          const rel = cleanUrl.slice('/media/'.length);
          const target = path.resolve(mediaDir, rel);
          if (target.startsWith(path.resolve(mediaDir)) && fs.existsSync(target) && fs.statSync(target).isFile()) {
            return serveFileWithRange(req, res, target);
          }
        }

        if (cleanUrl.startsWith('/avatars/')) {
          const rel = cleanUrl.slice('/avatars/'.length);
          const target = path.resolve(avatarsDir, rel);
          if (target.startsWith(path.resolve(avatarsDir)) && fs.existsSync(target) && fs.statSync(target).isFile()) {
            return serveFileWithRange(req, res, target);
          }
        }

        next();
      });
    },

    closeBundle() {
      // 生产打包时将共享媒体与头像同步输出至 dist，生成 100% 独立纯静态站点
      copyDirRecursive(mediaDir, path.join(outDir, 'media'));
      copyDirRecursive(avatarsDir, path.join(outDir, 'avatars'));
    },
  };
}
