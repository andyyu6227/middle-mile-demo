#!/usr/bin/env node
/**
 * build-standalone.mjs — bake the whole demo into ONE html file.
 *
 *   node tools/build-standalone.mjs                 # -> dist/middle-mile-demo.html
 *   node tools/build-standalone.mjs --out /tmp/x.html
 *
 * What it does
 *   * inlines modules/registry.js
 *   * inlines every module page (+ the LH Copilot workspace snapshot, the two
 *     explainer pages) as base64 inside the file, and hands the suite blob: URLs
 *     at runtime, so the iframes keep working with no sibling files
 *   * inlines local images / css url(...) inside those pages as data: URIs
 *   * rewrites the two hard-coded references (workspace iframe, topbar links)
 *
 * Any anchor it cannot find fails the build loudly: if index.html changes shape,
 * fix the script instead of shipping a silently half-inlined file.
 */
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const argv = process.argv.slice(2);
const outArg = argv.indexOf('--out');
const OUT = outArg >= 0 ? resolve(argv[outArg + 1]) : join(ROOT, 'dist/middle-mile-demo.html');

const read = (p) => readFileSync(join(ROOT, p), 'utf8');
const fail = (msg) => { console.error('BUILD FAILED: ' + msg); process.exit(1); };

/* ---------- 1. which pages travel inside ---------- */

const registrySrc = read('modules/registry.js').replace(/\/\*[\s\S]*?\*\//g, '');   // drop the how-to comment
const registryMap = {};
for (const m of registrySrc.matchAll(/'([\w-]+)':\s*'([^']+)'/g)) registryMap[m[1]] = m[2];
if (Object.keys(registryMap).length !== 3) fail('unexpected registry entries: ' + JSON.stringify(registryMap));

const pages = [...new Set([
  ...Object.values(registryMap),
  'modules/lh-copilot-workspace.html',
  'user-flow.html',
  'architecture.html',
])];

/* ---------- 2. inline relative assets inside each page ---------- */

const escAttr = (s) => s.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

const MIME = { png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', gif: 'image/gif',
               webp: 'image/webp', svg: 'image/svg+xml' };

function inlineLocalAssets(html, pagePath) {
  const dir = dirname(join(ROOT, pagePath));
  let hits = 0;

  const replaceRef = (url) => {
    if (/^(https?:|data:|blob:|#|\/\/)/i.test(url) || url.startsWith('${')) return url;
    const abs = join(dir, url.split('?')[0]);
    if (!existsSync(abs)) return url;                      // leave foreign refs alone
    const ext = (abs.split('.').pop() || '').toLowerCase();
    if (!MIME[ext]) return url;
    hits++;
    return 'data:' + MIME[ext] + ';base64,' + readFileSync(abs).toString('base64');
  };

  html = html.replace(/\b(src|href)="([^"]+)"/g, (all, attr, url) => attr + '="' + replaceRef(url) + '"');
  html = html.replace(/url\(\s*(['"]?)([^)'"]+)\1\s*\)/g, (all, q, url) => 'url(' + q + replaceRef(url) + q + ')');

  /* a module page may itself frame a sibling page (lh-planner -> lh-planner-app).
     Relative src would die inside a blob:, so fold the child in as srcdoc. */
  html = html.replace(/<iframe([^>]*?)\ssrc="([^"]+\.html)"([^>]*)>/g, (all, pre, url, post) => {
    const abs = join(dir, url);
    if (!existsSync(abs)) return all;
    hits++;
    const child = readFileSync(abs, 'utf8');
    return '<iframe' + pre + ' srcdoc="' + escAttr(child) + '"' + post + '>';
  });

  return { html, hits };
}

const assets = {};
let inlinedFiles = 0;
for (const p of pages) {
  const raw = read(p);
  const { html, hits } = inlineLocalAssets(raw, p);
  inlinedFiles += hits;
  assets[p] = Buffer.from(html, 'utf8').toString('base64');
}

/* ---------- 3. rewrite index.html ---------- */

let html = read('index.html');

const once = (needle, replacement, label) => {
  const n = html.split(needle).length - 1;
  if (n !== 1) fail(label + ': expected 1 occurrence, found ' + n);
  html = html.replace(needle, replacement);
};

/* 3a. registry.js -> inline registry + asset payload + blob bootstrap */
const bootstrap = [
  '<script>',
  '/* inlined modules/registry.js */',
  registrySrc.trim(),
  '',
  '/* Every page of the demo is embedded below as base64 and rendered with',
  '   iframe.srcdoc — no blob:, no data:, no sibling file. Two reasons:',
  '     - srcdoc survives every browser when the file is opened from disk',
  '       (blob: iframes are blocked by some of them on a file:// origin);',
  '     - nothing can 404, because nothing is fetched. */',
  'window.__DEMO_ASSETS__ = {',
  Object.entries(assets).map(([k, v]) => '  ' + JSON.stringify(k) + ': ' + JSON.stringify(v)).join(',\n'),
  '};',
  '(function () {',
  '  var data = window.__DEMO_ASSETS__, cache = {};',
  '  function decode(b64) {',
  '    var bin = atob(b64), n = bin.length, u8 = new Uint8Array(n);',
  '    for (var i = 0; i < n; i++) u8[i] = bin.charCodeAt(i);',
  '    return new TextDecoder("utf-8").decode(u8);',
  '  }',
  '  window.__demoAssetHtml = function (path) {',
  '    if (!data[path]) return null;',
  '    if (!cache[path]) cache[path] = decode(data[path]);',
  '    return cache[path];',
  '  };',
  '',
  '  /* <iframe data-demo-page="modules/x.html"> -> its HTML, inline. */',
  '  function hydrate() {',
  '    var frames = document.querySelectorAll("iframe[data-demo-page]:not([data-hydrated])");',
  '    for (var i = 0; i < frames.length; i++) {',
  '      var f = frames[i], html = window.__demoAssetHtml(f.getAttribute("data-demo-page"));',
  '      if (html == null) continue;',
  '      f.setAttribute("data-hydrated", "1");',
  '      f.srcdoc = html;',
  '    }',
  '  }',
  '  window.__demoHydrate = hydrate;',
  '  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", hydrate);',
  '  else hydrate();',
  '  new MutationObserver(hydrate).observe(document.documentElement, { childList: true, subtree: true });',
  '',
  '  /* user-flow / architecture: shown in a full-screen sheet inside this file.',
  '     A new tab would need a URL to load — there is none — and popups are',
  '     blocked in half the browsers. */',
  '  var sheet = null;',
  '  function ensureSheet() {',
  '    if (sheet) return sheet;',
  '    sheet = document.createElement("div");',
  '    sheet.id = "demo-sheet";',
  '    sheet.innerHTML = "<div class=\\"demo-sheet-bar\\"><span id=\\"demo-sheet-title\\"></span>" +',
  '      "<span class=\\"demo-sheet-sp\\"></span><button type=\\"button\\">Close</button></div>" +',
  '      "<iframe></iframe>";',
  '    document.body.appendChild(sheet);',
  '    sheet.querySelector("button").addEventListener("click", closeSheet);',
  '    document.addEventListener("keydown", function (e) { if (e.key === "Escape") closeSheet(); });',
  '    return sheet;',
  '  }',
  '  function closeSheet() { if (sheet) sheet.style.display = "none"; }',
  '  document.addEventListener("click", function (e) {',
  '    var a = e.target && e.target.closest ? e.target.closest("[data-open-page]") : null;',
  '    if (!a) return;',
  '    e.preventDefault();',
  '    var html = window.__demoAssetHtml(a.getAttribute("data-open-page"));',
  '    if (html == null) return;',
  '    var el = ensureSheet();',
  '    el.querySelector("iframe").srcdoc = html;',
  '    el.querySelector("#demo-sheet-title").textContent = a.textContent.trim();',
  '    el.style.display = "flex";',
  '  });',
  '})();',
  '</script>',
].join('\n');

once('<script src="modules/registry.js"></script>', bootstrap, 'registry script tag');

/* 3b. iframes: src="page" -> data-demo-page="page" (hydrated to srcdoc at runtime) */
once('src="modules/lh-copilot-workspace.html"',
     'data-demo-page="modules/lh-copilot-workspace.html"',
     'copilot workspace iframe');

once('\'<iframe class="module-frame" src="\' + esc(src) + \'"',
     '\'<iframe class="module-frame" data-demo-page="\' + esc(src) + \'"',
     'module iframe');

/* 3c. explainer links: no URL left to open, hydrate them by hand */
for (const page of ['user-flow.html', 'architecture.html']) {
  once('href="' + page + '"',
       'href="#" data-open-page="' + page + '"',
       page + ' topbar link');
}

/* ---------- 4. guards + banner ---------- */

for (const leftover of ['src="modules/', 'href="user-flow.html', 'href="architecture.html', '<script src="modules/']) {
  if (html.includes(leftover)) fail('leftover external reference: ' + leftover);
}

/* If the file is opened somewhere that never runs scripts (a mail client's
   preview, Quick Look, a PDF-ish viewer) every module page stays blank — say
   so instead of leaving an empty pane. */
const sheetCss = '<style>#demo-sheet{position:fixed;inset:0;z-index:9000;background:#fff;display:none;flex-direction:column}' +
  '#demo-sheet .demo-sheet-bar{flex:0 0 auto;display:flex;align-items:center;gap:10px;height:36px;padding:0 12px;' +
  'background:#F9FAFC;border-bottom:1px solid #E2E6EC;font:600 12px/1 Roboto,Arial,sans-serif;color:#303844}' +
  '#demo-sheet .demo-sheet-sp{flex:1 1 auto}' +
  '#demo-sheet button{height:24px;padding:0 10px;border:1px solid #E2E6EC;border-radius:4px;background:#fff;' +
  'font:600 11.5px Roboto,Arial,sans-serif;cursor:pointer}' +
  '#demo-sheet iframe{flex:1 1 auto;min-height:0;width:100%;border:0}</style>';

const noscript = '<noscript><div style="position:fixed;left:0;right:0;top:0;z-index:9999;' +
  'padding:10px 16px;background:#FFF8DB;color:#8A5A00;font:600 13px/1.4 Roboto,Arial,sans-serif;' +
  'border-bottom:1px solid #F3E1B4">This page needs JavaScript. If you are seeing empty module ' +
  'pages, open the file in Chrome (double-click it) rather than a preview pane.</div></noscript>';
html = html.replace('</body>', sheetCss + noscript + '</body>');
if (!html.includes('<noscript>')) fail('could not add the noscript banner (no </body>)');

const stamp = new Date().toISOString().slice(0, 10);
html = html.replace('<title>', '<!-- Middle-Mile Optimization · standalone build ' + stamp +
  ' — generated by tools/build-standalone.mjs, do not edit by hand. -->\n<title>');

/* ---------- 5. write ---------- */

mkdirSync(dirname(OUT), { recursive: true });
writeFileSync(OUT, html);

const kb = (n) => (n / 1024).toFixed(0) + ' KB';
console.log('standalone build');
for (const [p, b64] of Object.entries(assets)) {
  console.log('  embedded  ' + p.padEnd(38) + kb(Buffer.from(b64, 'base64').length));
}
console.log('  inlined images: ' + inlinedFiles);
console.log('  output: ' + OUT + '  (' + kb(Buffer.byteLength(html)) + ')');
