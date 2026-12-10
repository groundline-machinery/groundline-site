#!/usr/bin/env node
// Builds the Groundline Machinery site from content/ into dist/.
// No dependencies: plain Node standard library.
import fs from 'node:fs';
import path from 'node:path';

const ROOT = path.dirname(new URL(import.meta.url).pathname);
const SRC = path.join(ROOT, 'src');
const OUT = path.join(ROOT, 'dist');
const CONTENT = path.join(ROOT, 'content');
const SITE = 'https://groundlinemachinery.com';
const EMAIL = 'sales@groundlinemachinery.com';

const warnings = [];

/* ---------- helpers ---------- */
const esc = (s = '') =>
  String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

const rmrf = (p) => fs.rmSync(p, { recursive: true, force: true });

function readJsonDir(dir) {
  if (!fs.existsSync(dir)) return [];
  return fs
    .readdirSync(dir)
    .filter((f) => f.endsWith('.json'))
    .map((f) => {
      const slug = f.replace(/\.json$/, '');
      try {
        const data = JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8'));
        return { slug, ...data };
      } catch (e) {
        warnings.push(`Skipped ${f}: not valid JSON (${e.message})`);
        return null;
      }
    })
    .filter(Boolean);
}

const num = (v) => {
  const n = Number(String(v ?? '').replace(/[^0-9.]/g, ''));
  return Number.isFinite(n) && n > 0 ? n : null;
};

const photosOf = (item) => {
  const raw = Array.isArray(item.photos) ? item.photos : item.photos ? [item.photos] : [];
  return raw
    .map((p) => (typeof p === 'string' ? p : p?.image || p?.src || ''))
    .filter(Boolean);
};

const metaLine = (item) => {
  const bits = [];
  if (item.year) bits.push(String(item.year));
  const makeModel = [item.make, item.model].filter(Boolean).join(' ');
  if (makeModel) bits.push(makeModel);
  const h = num(item.hours);
  if (h) bits.push(`${h.toLocaleString('en-US')} h`);
  return bits.join(' · ');
};

const sorted = (items) =>
  items.slice().sort((a, b) => {
    const da = a.date || '';
    const db = b.date || '';
    if (da !== db) return db.localeCompare(da);
    return String(a.title || '').localeCompare(String(b.title || ''));
  });

/* ---------- markdown-lite (headings, lists, bold, links, paragraphs) ---------- */
function inline(s) {
  return s
    .replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, '<a href="$2">$1</a>')
    .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
    .replace(/(^|[\s(])\*([^*\n]+)\*/g, '$1<em>$2</em>');
}

function markdown(src = '') {
  const lines = String(src).replace(/\r\n/g, '\n').split('\n');
  const out = [];
  let list = null;
  const closeList = () => {
    if (list) {
      out.push(`</${list}>`);
      list = null;
    }
  };
  for (const raw of lines) {
    const line = raw.trim();
    if (!line) {
      closeList();
      continue;
    }
    const h = line.match(/^(#{2,4})\s+(.*)$/);
    if (h) {
      closeList();
      const lvl = h[1].length;
      out.push(`<h${lvl}>${inline(esc(h[2]))}</h${lvl}>`);
      continue;
    }
    const ul = line.match(/^[-*]\s+(.*)$/);
    const ol = line.match(/^\d+[.)]\s+(.*)$/);
    if (ul || ol) {
      const want = ul ? 'ul' : 'ol';
      if (list !== want) {
        closeList();
        out.push(`<${want}>`);
        list = want;
      }
      out.push(`<li>${inline(esc((ul || ol)[1]))}</li>`);
      continue;
    }
    closeList();
    out.push(`<p>${inline(esc(line))}</p>`);
  }
  closeList();
  return out.join('\n');
}

/* ---------- page shells ---------- */
const readPage = (name) => fs.readFileSync(path.join(SRC, 'pages', `${name.replace(/\.html$/, '')}.html`), 'utf8');
const basePage = readPage('equipment.html');

function extract(re) {
  const m = basePage.match(re);
  if (!m) throw new Error(`Could not find ${re} in equipment.html`);
  return m[0];
}
const STYLE = extract(/<style>[\s\S]*?<\/style>/);
const HEADER = extract(/<header>[\s\S]*?<\/header>/);
const FOOTER = extract(/<footer>[\s\S]*?<\/footer>/);

// one level deep pages need root-absolute links
const rootify = (html) =>
  html
    .replace(/href="index\.html"/g, 'href="/"')
    .replace(/href="(equipment|attachments|sell|contact)\.html"/g, 'href="/$1.html"');

function shell({ title, description, body, canonical }) {
  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)}</title>
<meta name="description" content="${esc(description)}">
${canonical ? `<link rel="canonical" href="${SITE}${canonical}">` : ''}
${STYLE}
</head>
<body>
${rootify(HEADER)}
<main>
${body}
</main>
${rootify(FOOTER)}
</body>
</html>
`;
}

const closing = (headline, text) => `  <div class="closing">
    <div class="wrap">
      <h2>${esc(headline)}</h2>
      <p>${esc(text)}</p>
      <a class="btn btn-amber" href="mailto:${EMAIL}">${EMAIL}</a>
    </div>
  </div>`;

/* ---------- cards ---------- */
function card(item, kind) {
  const photos = photosOf(item);
  const shot = photos[0]
    ? `<img src="${esc(photos[0])}" alt="${esc(item.title)}" loading="lazy">`
    : `<span class="noimg">Photo coming</span>`;
  const chip =
    item.status && item.status !== 'Available'
      ? `<span class="chip ${item.status === 'Reserved' ? 'reserved' : ''}">${esc(item.status)}</span>`
      : '';
  const price = item.price
    ? `<div class="price"><span>${/call|ask|contact/i.test(item.price) ? 'Price' : 'Asking'}</span>${esc(item.price)}</div>`
    : `<div class="price"><span>Price</span>Ask for price</div>`;
  return `        <a class="listing" href="/${kind}/${esc(item.slug)}.html">
          <div class="shot">${chip}${shot}</div>
          <div class="body">
            <h3>${esc(item.title)}</h3>
            <div class="meta">${esc(metaLine(item) || item.location || '')}</div>
            ${price}
          </div>
        </a>`;
}

/* ---------- detail pages ---------- */
function specRow(label, value) {
  if (!value) return '';
  return `          <li><b>${esc(label)}</b><span>${esc(value)}</span></li>`;
}

function detailPage(item, kind, listLabel, listHref) {
  const photos = photosOf(item);
  const main = photos[0]
    ? `<div class="main"><img src="${esc(photos[0])}" alt="${esc(item.title)}"></div>`
    : `<div class="main"><div class="shot" style="aspect-ratio:4/3;border:1px solid var(--line);display:flex;align-items:center;justify-content:center;color:var(--grey);font-size:11px;letter-spacing:.16em;text-transform:uppercase;">Photo coming</div></div>`;
  const thumbs = photos
    .slice(1, 9)
    .map((p) => `<img src="${esc(p)}" alt="${esc(item.title)}" loading="lazy">`)
    .join('');

  const specs = [
    specRow('Make', item.make),
    specRow('Model', item.model),
    specRow('Year', item.year),
    specRow('Hours', num(item.hours) ? num(item.hours).toLocaleString('en-US') : ''),
    specRow('Condition', item.condition),
    specRow('Location', item.location),
    specRow('Status', item.status),
  ].join('');

  const body = `  <div class="pagehead">
    <div class="wrap">
      <p class="eyebrow">${esc(listLabel)}</p>
      <h1>${esc(item.title)}</h1>
      <p class="lead">${esc(metaLine(item) || item.location || '')}</p>
    </div>
  </div>

  <section>
    <div class="wrap">
      <p style="margin:0 0 22px;"><a href="${listHref}" style="text-decoration:none;font-weight:700;font-size:14px;border-bottom:2px solid var(--amber);">Back to ${esc(listLabel.toLowerCase())}</a></p>
      <div class="detail">
        <div class="shots">
          ${main}
          ${thumbs ? `<div class="thumbs">${thumbs}</div>` : ''}
        </div>
        <div>
          <p class="pricebig">${esc(item.price || 'Ask for price')}</p>
          <ul class="specs">
${specs}
          </ul>
          <div class="desc">${markdown(item.description || '')}</div>
          <p style="margin-top:28px;"><a class="btn btn-amber" href="mailto:${EMAIL}?subject=${encodeURIComponent(`Enquiry: ${item.title}`)}">Email about this machine</a></p>
        </div>
      </div>
    </div>
  </section>

${closing('Ask about this machine', 'Email us and we come back with availability, freight and paperwork.')}`;

  return shell({
    title: `${item.title} | Groundline Machinery`,
    description: String(item.description || metaLine(item) || item.title).slice(0, 160),
    body,
    canonical: `/${kind}/${item.slug}.html`,
  });
}

/* ---------- general pages ---------- */
function contentPage(page) {
  const body = `  <div class="pagehead">
    <div class="wrap">
      <p class="eyebrow">${esc(page.eyebrow || 'Groundline Machinery')}</p>
      <h1>${esc(page.title)}</h1>
      ${page.intro ? `<p class="lead">${esc(page.intro)}</p>` : ''}
    </div>
  </div>

  <section>
    <div class="wrap">
      <div class="prose">
${markdown(page.body || '')}
      </div>
    </div>
  </section>

${closing('Tell us what you are looking for', 'Email us with the machine you need: type, model, year range, condition, and where it should go.')}`;
  return shell({
    title: `${page.title} | Groundline Machinery`,
    description: String(page.intro || page.body || page.title).slice(0, 160),
    body,
    canonical: `/p/${page.slug}.html`,
  });
}

/* ---------- build ---------- */
rmrf(OUT);
fs.mkdirSync(OUT, { recursive: true });

const equipment = sorted(readJsonDir(path.join(CONTENT, 'equipment')));
const attachments = sorted(readJsonDir(path.join(CONTENT, 'attachments')));
const pages = readJsonDir(path.join(CONTENT, 'pages')).filter((p) => p.published !== false);

for (const item of [...equipment, ...attachments]) {
  if (!item.title) warnings.push(`${item.slug}: no title, card will show blank`);
}

const liveEquipment = equipment.filter((i) => (i.status || 'Available') !== 'Sold');
const liveAttachments = attachments.filter((i) => (i.status || 'Available') !== 'Sold');

const renderGrid = (items, kind) =>
  items.length ? `\n      <div class="listing-grid">\n${items.map((i) => card(i, kind)).join('\n')}\n      </div>\n` : '';

const pageLinks = pages.length
  ? pages
      .map((p) => `<a href="/p/${esc(p.slug)}.html">${esc(p.title)}</a>`)
      .join('\n        ')
  : '';

function writePage(name, extraLinks = '') {
  let html = readPage(name);
  const links = [pageLinks, extraLinks].filter(Boolean).join('\n        ');
  html = html.replace('<!--PAGES-LINKS-->', links);
  if (name === 'equipment.html') {
    const grid = renderGrid(liveEquipment, 'equipment');
    html = html.replace('<!--LISTINGS-->', grid);
    if (grid) html = html.replace(/<p class="lead" data-empty>[\s\S]*?<\/p>\s*/, '');
  }
  if (name === 'attachments.html') {
    const grid = renderGrid(liveAttachments, 'attachments');
    html = html.replace('<!--LISTINGS-->', grid);
    if (grid) html = html.replace(/<p class="lead" data-empty>[\s\S]*?<\/p>\s*/, '');
  }
  fs.writeFileSync(path.join(OUT, name), html);
}

for (const name of ['index.html', 'equipment.html', 'attachments.html', 'sell.html', 'contact.html']) {
  writePage(name);
}

for (const item of liveEquipment) {
  fs.mkdirSync(path.join(OUT, 'equipment'), { recursive: true });
  fs.writeFileSync(path.join(OUT, 'equipment', `${item.slug}.html`), detailPage(item, 'equipment', 'Equipment Inventory', '/equipment.html'));
}
for (const item of liveAttachments) {
  fs.mkdirSync(path.join(OUT, 'attachments'), { recursive: true });
  fs.writeFileSync(path.join(OUT, 'attachments', `${item.slug}.html`), detailPage(item, 'attachments', 'Attachments', '/attachments.html'));
}
for (const page of pages) {
  fs.mkdirSync(path.join(OUT, 'p'), { recursive: true });
  fs.writeFileSync(path.join(OUT, 'p', `${page.slug}.html`), contentPage(page));
}

// static bits
for (const dir of ['admin', 'images']) {
  const from = path.join(ROOT, dir);
  if (fs.existsSync(from)) fs.cpSync(from, path.join(OUT, dir), { recursive: true });
}
fs.writeFileSync(
  path.join(OUT, 'robots.txt'),
  `User-agent: *\nAllow: /\nSitemap: ${SITE}/sitemap.xml\n`
);

const urls = [
  '/',
  '/equipment.html',
  '/attachments.html',
  '/sell.html',
  '/contact.html',
  ...liveEquipment.map((i) => `/equipment/${i.slug}.html`),
  ...liveAttachments.map((i) => `/attachments/${i.slug}.html`),
  ...pages.map((p) => `/p/${p.slug}.html`),
];
fs.writeFileSync(
  path.join(OUT, 'sitemap.xml'),
  `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls
    .map((u) => `  <url><loc>${SITE}${u}</loc></url>`)
    .join('\n')}\n</urlset>\n`
);

console.log(`Built ${liveEquipment.length} equipment, ${liveAttachments.length} attachments, ${pages.length} pages.`);
if (warnings.length) {
  console.log('Warnings:');
  for (const w of warnings) console.log('  - ' + w);
}
