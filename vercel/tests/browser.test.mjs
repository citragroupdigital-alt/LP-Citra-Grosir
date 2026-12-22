import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { buildSite } from '../scripts/build.mjs';

const CHROME_PATH = process.env.CGS_BROWSER || 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const VERCEL_CONFIG = JSON.parse(fs.readFileSync(new URL('../vercel.json', import.meta.url), 'utf8'));
const GLOBAL_HEADERS = Object.fromEntries(
  (VERCEL_CONFIG.headers.find((h) => h.source === '/(.*)')?.headers || []).map((h) => {
    const val = h.key.toLowerCase() === 'content-security-policy'
      ? h.value.replace(/;\s*upgrade-insecure-requests/gi, '')
      : h.value;
    return [h.key, val];
  }),
);

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.woff2': 'font/woff2',
  '.txt': 'text/plain; charset=utf-8',
  '.xml': 'application/xml; charset=utf-8',
};

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function serveDist(distDir) {
  const server = http.createServer((req, res) => {
    const url = new URL(req.url, 'http://127.0.0.1');
    if (url.pathname === '/') {
      res.writeHead(200, { ...GLOBAL_HEADERS, 'Content-Type': 'text/html; charset=utf-8' });
      fs.createReadStream(path.join(distDir, 'index.html')).pipe(res);
      return;
    }
    if (url.pathname === '/kebijakan-privasi' || url.pathname === '/kebijakan-privasi/') {
      const privFile = path.join(distDir, 'kebijakan-privasi.html');
      if (fs.existsSync(privFile)) {
        res.writeHead(200, { ...GLOBAL_HEADERS, 'Content-Type': 'text/html; charset=utf-8' });
        fs.createReadStream(privFile).pipe(res);
        return;
      }
    }
    if (['/robots.txt', '/sitemap.xml', '/llms.txt', '/llms-full.txt'].includes(url.pathname)) {
      const rootFile = path.join(distDir, url.pathname.slice(1));
      if (fs.existsSync(rootFile)) {
        const ext = path.extname(rootFile).toLowerCase();
        res.writeHead(200, { 'Content-Type': MIME[ext] || 'text/plain; charset=utf-8' });
        fs.createReadStream(rootFile).pipe(res);
        return;
      }
    }
    if (url.pathname.startsWith('/assets/')) {
      const rel = url.pathname.slice('/assets/'.length).replace(/\.\./g, '');
      const full = path.join(distDir, 'assets', rel);
      if (fs.existsSync(full) && fs.statSync(full).isFile()) {
        const ext = path.extname(full).toLowerCase();
        res.writeHead(200, { 'Content-Type': MIME[ext] || 'application/octet-stream' });
        fs.createReadStream(full).pipe(res);
        return;
      }
    }
    res.writeHead(404, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ code: 'not_found' }));
  });
  return server;
}

async function launchChrome() {
  const userDataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'cgs-vercel-chrome-'));
  const proc = spawn(
    CHROME_PATH,
    [
      '--headless=new',
      '--disable-gpu',
      '--no-first-run',
      '--no-default-browser-check',
      '--disable-extensions',
      '--remote-debugging-port=0',
      `--user-data-dir=${userDataDir}`,
      'about:blank',
    ],
    { stdio: ['ignore', 'pipe', 'pipe'] },
  );

  let wsUrl = '';
  await new Promise((resolve, reject) => {
    const stderr = [];
    const timer = setTimeout(() => reject(new Error('Chrome launch timeout: ' + stderr.join(''))), 15000);
    proc.stderr.on('data', (chunk) => {
      const text = chunk.toString('utf8');
      stderr.push(text);
      const match = text.match(/DevTools listening on (ws:\/\/[^\s]+)/);
      if (match) {
        wsUrl = match[1];
        clearTimeout(timer);
        resolve();
      }
    });
    proc.on('exit', (code) => {
      clearTimeout(timer);
      reject(new Error(`Chrome exited (${code}): ${stderr.join('')}`));
    });
  });

  const baseHttp = wsUrl.replace(/^ws:/, 'http:').replace(/\/devtools\/browser\/.*$/, '');
  const pages = await (await fetch(`${baseHttp}/json/list`)).json();
  const target = pages.find((t) => t.type === 'page');
  const ws = new WebSocket(target.webSocketDebuggerUrl);
  await new Promise((resolve, reject) => {
    ws.addEventListener('open', resolve, { once: true });
    ws.addEventListener('error', reject, { once: true });
  });

  let seq = 0;
  const pending = new Map();
  const listeners = new Map();
  ws.addEventListener('message', (ev) => {
    const msg = JSON.parse(String(ev.data));
    if (msg.id && pending.has(msg.id)) {
      const { resolve, reject } = pending.get(msg.id);
      pending.delete(msg.id);
      if (msg.error) reject(new Error(msg.error.message || JSON.stringify(msg.error)));
      else resolve(msg.result);
    } else if (msg.method && listeners.has(msg.method)) {
      for (const fn of listeners.get(msg.method)) fn(msg.params);
    }
  });

  const send = (method, params = {}) => new Promise((resolve, reject) => {
    const id = ++seq;
    pending.set(id, { resolve, reject });
    ws.send(JSON.stringify({ id, method, params }));
  });
  const on = (method, fn) => {
    if (!listeners.has(method)) listeners.set(method, new Set());
    listeners.get(method).add(fn);
    return () => listeners.get(method)?.delete(fn);
  };
  const evalJs = async (expression) => {
    const res = await send('Runtime.evaluate', {
      expression: `(async () => { ${expression} })()`,
      awaitPromise: true,
      returnByValue: true,
    });
    if (res.exceptionDetails) {
      throw new Error(res.exceptionDetails.exception?.description || res.exceptionDetails.text);
    }
    return res.result?.value;
  };
  const goto = async (url) => {
    const loaded = new Promise((resolve) => {
      const off = on('Page.loadEventFired', () => { off(); resolve(); });
    });
    await send('Page.navigate', { url });
    await loaded;
    await sleep(150);
  };
  const setViewport = async (width, height = 900) => {
    await send('Emulation.setDeviceMetricsOverride', {
      width,
      height,
      deviceScaleFactor: 1,
      mobile: width <= 768,
    });
    await sleep(80);
  };
  const close = async () => {
    try { ws.close(); } catch (_) {}
    try { proc.kill('SIGKILL'); } catch (_) {}
    await sleep(200);
    try { fs.rmSync(userDataDir, { recursive: true, force: true }); } catch (_) {}
  };

  await send('Page.enable');
  await send('Runtime.enable');
  await send('Log.enable');
  await send('Page.addScriptToEvaluateOnNewDocument', {
    source: `
      window.__cgsCspViolations = [];
      document.addEventListener('securitypolicyviolation', (e) => {
        window.__cgsCspViolations.push({ directive: e.violatedDirective, blocked: e.blockedURI });
      });
    `,
  });
  return { send, on, evalJs, goto, setViewport, close };
}

test('built Vercel site renders cleanly on desktop & mobile, shows standalone consent banner, and falls back to official WA CS without backend', { skip: !fs.existsSync(CHROME_PATH) }, async () => {
  const { outDir } = await buildSite({ env: { CGS_SITE_URL: 'https://newcitragrosir.my.id' } });
  const server = serveDist(outDir);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const baseUrl = `http://127.0.0.1:${server.address().port}`;
  const chrome = await launchChrome();

  const unexpectedErrors = [];
  let allowHandoff404 = false;
  chrome.on('Runtime.exceptionThrown', (p) => unexpectedErrors.push(p.exceptionDetails?.text || 'Uncaught exception'));
  chrome.on('Log.entryAdded', (p) => {
    if (p.entry?.level !== 'error') return;
    if (allowHandoff404 && String(p.entry?.url || '').includes('/wp-json/citra-handoff/v1/handoff')) return;
    unexpectedErrors.push(`${p.entry?.url || 'unknown'}: ${p.entry?.text}`);
  });

  try {
    const viewports = {};
    for (const width of [1440, 1280, 1024, 820, 768, 390, 375, 360]) {
      await chrome.setViewport(width, 900);
      await chrome.goto(`${baseUrl}/`);
      const view = await chrome.evalJs(`
        await document.fonts.ready;
        return {
          overflow: document.documentElement.scrollWidth > window.innerWidth,
          headerSingleRowOk: (() => {
            const h = document.querySelector('.cgs-header')?.getBoundingClientRect().height || 0;
            return h >= 60 && h <= 96;
          })(),
          poppinsLoaded: Array.from(document.fonts).some(f => f.family.replace(/['"]/g, '') === 'Poppins' && f.status === 'loaded'),
          logoOk: Boolean(document.querySelector('.cgs-logo')?.complete && document.querySelector('.cgs-logo')?.naturalWidth === 150),
          heroMediaVisible: getComputedStyle(document.querySelector('.cgs-hero-media')).display !== 'none',
          heroPreloadMedia: document.querySelector('link[rel="preload"][as="image"]')?.getAttribute('media') || '',
          fontPreloadsOk: ['400', '500', '600', '700'].every((w) =>
            Boolean(document.querySelector('link[rel="preload"][as="font"][type="font/woff2"][href="/assets/fonts/poppins-latin-' + w + '.woff2"][crossorigin]')),
          ),
          noInvalidArticleRole: document.querySelectorAll('article[role="group"]').length === 0,
          carouselSlidesAriaOk: (() => {
            if (window.innerWidth > 1023) return true;
            const slides = Array.from(document.querySelectorAll('[data-cgs-carousel-slide]'));
            return slides.length === 12 && slides.every((el) =>
              el.getAttribute('aria-roledescription') === 'slide' &&
              Boolean(el.getAttribute('aria-label')) &&
              !(el.tagName === 'ARTICLE' && el.getAttribute('role') === 'group'),
            );
          })(),
          heroImgOk: (() => {
            const img = document.querySelector('.cgs-hero-frame img.cgs-photo');
            const attrsOk = Boolean(
              img &&
              img.getAttribute('fetchpriority') === 'high' &&
              img.getAttribute('loading') !== 'lazy'
            );
            if (!attrsOk) return false;
            return window.innerWidth > 768 ? (img.complete && img.naturalWidth > 0) : true;
          })(),
          stickyCount: document.querySelectorAll('[data-cgs-sticky], .cgs-sticky').length,
          brandSubVisible: (() => {
            const el = document.querySelector('.cgs-brand-text small');
            if (!el) return false;
            const r = el.getBoundingClientRect();
            return getComputedStyle(el).display !== 'none' && r.width > 0 && r.height > 0 && el.textContent.trim() === 'Supplier Pakaian Dalam';
          })(),
          brandStrongBelowOrAboveOk: (() => {
            const st = document.querySelector('.cgs-brand-text strong')?.getBoundingClientRect();
            const sm = document.querySelector('.cgs-brand-text small')?.getBoundingClientRect();
            return Boolean(st && sm && sm.top >= st.bottom - 2);
          })(),
          aboutMediaAboveHead: (() => {
            const m = document.querySelector('.cgs-about-media')?.getBoundingClientRect();
            const h = document.querySelector('.cgs-about-head')?.getBoundingClientRect();
            return Boolean(m && h && m.bottom <= h.top + 1);
          })(),
          anchorNotObscured: (() => {
            const prod = document.getElementById('produk');
            const title = document.getElementById('cgs-products-title');
            const hdr = document.querySelector('.cgs-header');
            if (!prod || !title || !hdr) return false;
            prod.scrollIntoView({ behavior: 'instant' });
            const headerBottom = hdr.getBoundingClientRect().bottom;
            const titleTop = title.getBoundingClientRect().top;
            const scrollPad = parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop) || 0;
            window.scrollTo({ top: 0, behavior: 'instant' });
            return scrollPad >= 72 && titleTop >= headerBottom;
          })(),
          singleColAlignedOk: (() => {
            if (window.innerWidth > 1023) return true;
            const heroCopy = document.querySelector('.cgs-hero-copy');
            const heroActions = document.querySelector('.cgs-hero-actions');
            const aboutHead = document.querySelector('.cgs-about-head');
            const aboutBody = document.querySelector('.cgs-about-body');
            const faqIntro = document.querySelector('.cgs-faq-intro');
            const faqTitle = document.querySelector('#cgs-faq-title');
            const faqLead = document.querySelector('.cgs-faq-lead');
            const centeredHeads = [
              '[data-section="usp"] .cgs-section-head',
              '[data-section="categories"] .cgs-section-head',
              '[data-section="order"] .cgs-section-head',
              '[data-section="testimonials"] .cgs-section-head',
              '[data-section="proofs"] .cgs-section-head',
              '[data-section="proofs"] .cgs-section-sub',
            ].map((s) => document.querySelector(s));
            const statItem = document.querySelector('.cgs-stat-item');
            const finalSec = document.querySelector('.cgs-final');
            const finalInner = document.querySelector('.cgs-final-inner');
            if (!heroCopy || !heroActions || !aboutHead || !aboutBody || !faqIntro || !faqTitle || !faqLead || centeredHeads.some((el) => !el) || !statItem || !finalSec || !finalInner) return false;
            const heroBtn = heroActions.querySelector('.cgs-button');
            if (!heroBtn) return false;
            const copyRect = heroCopy.getBoundingClientRect();
            const btnRect = heroBtn.getBoundingClientRect();
            const expectedHeroAbout = window.innerWidth <= 768 ? 'left' : 'center';
            const btnAlignedOk = window.innerWidth <= 768
              ? Math.abs(btnRect.left - copyRect.left) <= 2
              : Math.abs((btnRect.left + btnRect.right) / 2 - (copyRect.left + copyRect.right) / 2) <= 2;
            return (
              getComputedStyle(heroCopy).textAlign === expectedHeroAbout &&
              btnAlignedOk &&
              getComputedStyle(aboutHead).textAlign === expectedHeroAbout &&
              centeredHeads.every((el) => getComputedStyle(el).textAlign === 'center') &&
              getComputedStyle(faqIntro).textAlign === 'center' &&
              getComputedStyle(faqTitle).textAlign === 'center' &&
              getComputedStyle(faqLead).textAlign === 'center' &&
              getComputedStyle(statItem).textAlign === 'center' &&
              getComputedStyle(finalSec).textAlign === 'center' &&
              getComputedStyle(finalInner).alignItems === 'center' &&
              copyRect.width <= 641 &&
              aboutBody.getBoundingClientRect().width <= 641
            );
          })(),
          productImgsLazyOk: (() => {
            const imgs = Array.from(document.querySelectorAll('.cgs-product-media img.cgs-photo'));
            return imgs.length === 6 && imgs.every(
              (img) => img.getAttribute('loading') === 'lazy' && img.getAttribute('fetchpriority') !== 'high'
            );
          })(),
          aboutImgLazyOk: (() => {
            const img = document.querySelector('.cgs-about-media img.cgs-photo');
            return Boolean(
              img &&
              img.getAttribute('loading') === 'lazy' &&
              !img.hasAttribute('fetchpriority') &&
              img.getAttribute('decoding') === 'async' &&
              img.getAttribute('width') === '900' &&
              img.getAttribute('height') === '900' &&
              Boolean(img.getAttribute('srcset')) &&
              Boolean(img.getAttribute('sizes'))
            );
          })(),
          proofImgsLazyOk: (() => {
            const imgs = Array.from(document.querySelectorAll('.cgs-proof-preview img.cgs-proof-img'));
            const btns = Array.from(document.querySelectorAll('[data-cgs-proof-open]'));
            return (
              imgs.length === 3 &&
              document.querySelectorAll('.cgs-proof-mock-svg').length === 0 &&
              imgs.every((img) => img.getAttribute('loading') === 'lazy' && img.getAttribute('fetchpriority') !== 'high') &&
              btns.length === 3 &&
              btns.every((b) => (b.dataset.proofSrc || '').startsWith('/assets/images/bukti-transaksi-') && (b.dataset.proofSrc || '').endsWith('.webp'))
            );
          })(),
          microFontFloorOk: ['.cgs-stat-item span', '.cgs-compliance-link', '.cgs-banner-copy p', '.cgs-banner-btn']
            .every((sel) => {
              const el = document.querySelector(sel);
              return Boolean(el && parseFloat(getComputedStyle(el).fontSize) >= 12);
            }),
          safariListRolesOk:
            document.querySelector('.cgs-stats-grid')?.getAttribute('role') === 'list' &&
            document.querySelector('.cgs-steps-grid')?.getAttribute('role') === 'list',
          carouselDotContrastOk: (() => {
            if (window.innerWidth > 1023) return true;
            const dot = document.querySelector('.cgs-carousel-dot:not([aria-current="true"])');
            if (!dot) return false;
            const rgb = (getComputedStyle(dot, '::before').backgroundColor.match(/\\d+/g) || []).map(Number);
            if (rgb.length < 3) return false;
            const lum = (c) => {
              const s = c / 255;
              return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
            };
            const Ldot = 0.2126 * lum(rgb[0]) + 0.7152 * lum(rgb[1]) + 0.0722 * lum(rgb[2]);
            const Lbg = 0.2126 * lum(247) + 0.7152 * lum(247) + 0.0722 * lum(248);
            const ratio = (Math.max(Ldot, Lbg) + 0.05) / (Math.min(Ldot, Lbg) + 0.05);
            return ratio >= 3.0;
          })(),
          proofThumbnailOpensModalOk: (() => {
            const preview = document.querySelector('.cgs-proof-preview');
            const dlg = document.querySelector('[data-cgs-proof-dialog]');
            const closeSecondary = document.querySelector('[data-cgs-proof-close-secondary]');
            if (!preview || !dlg || !closeSecondary) return false;
            if (getComputedStyle(preview).cursor !== 'zoom-in') return false;
            preview.click();
            const opened = dlg.open === true && document.activeElement === closeSecondary;
            if (dlg.open) dlg.close();
            return opened;
          })(),
          placeholders: document.querySelectorAll('.cgs-placeholder').length,
          bannerVisible: !document.querySelector('[data-cgs-banner]').hidden,
          bannerCompactOk: (() => {
            const b = document.querySelector('[data-cgs-banner]');
            if (!b || b.hidden) return false;
            const h = b.getBoundingClientRect().height;
            const btns = Array.from(b.querySelectorAll('button')).map((el) => el.getBoundingClientRect());
            if (btns.length !== 3) return false;
            const oneRow = btns.every((r) => Math.abs(r.top - btns[0].top) <= 2);
            const maxH = window.innerWidth >= 1024 ? 72 : window.innerWidth > 768 ? 105 : 115;
            return h <= maxH && oneRow;
          })(),
          heroH1: document.querySelector('h1')?.textContent.trim(),
          uspH2: document.querySelector('#cgs-usp-title')?.textContent.trim(),
          orderH2: document.querySelector('#cgs-order-title')?.textContent.trim(),
          stepsOk: (() => {
            const cards = Array.from(document.querySelectorAll('.cgs-step-card'));
            if (cards.length !== 5) return false;
            const titles = cards.map((c) => c.querySelector('h3')?.textContent.trim());
            const nums = cards.map((c) => c.querySelector('.cgs-step-num')?.textContent.trim());
            if (nums.join(',') !== '01,02,03,04,05') return false;
            if (titles[3] !== 'Pembayaran') return false;
            const rects = cards.map((c) => c.getBoundingClientRect());
            if (window.innerWidth >= 1024) {
              // Opsi B: all 5 step cards must sit on 1 horizontal row on Desktop
              return rects.every((r) => Math.abs(r.top - rects[0].top) <= 2);
            }
            if (window.innerWidth <= 768) {
              // Mobile: stacked 1 column (each card strictly below the previous)
              return rects.every((r, i) => i === 0 || r.top >= rects[i - 1].bottom - 1);
            }
            return true;
          })(),
          productsH2: document.querySelector('#cgs-products-title')?.innerText.replace(/\\s+/g, ' ').trim(),
          faqH2: document.querySelector('#cgs-faq-title')?.textContent.trim(),
          eyebrows: document.querySelectorAll('.cgs-eyebrow').length,
          faqCta: document.querySelectorAll('.cgs-faq-cta, [data-cgs-cta="faq"]').length,
          moqCard: document.querySelectorAll('.cgs-moq-card').length,
          brandColor: getComputedStyle(document.querySelector('.cgs-brand-text strong')).color,
          h1Color: getComputedStyle(document.querySelector('#cgs-hero-title')).color,
          sectionH2Colors: [
            '#cgs-usp-title', '#cgs-products-title', '#cgs-about-title', '#cgs-order-title',
            '#cgs-testimonials-title', '#cgs-proofs-title', '#cgs-faq-title',
          ].map((sel) => getComputedStyle(document.querySelector(sel)).color),
          finalH2Color: getComputedStyle(document.querySelector('#cgs-final-title')).color,
          headerBtnBg: getComputedStyle(document.querySelector('.cgs-header-cta .cgs-button')).backgroundColor,
          heroBtnBg: getComputedStyle(document.querySelector('[data-section="hero"] .cgs-button')).backgroundColor,
          heroBtnColor: getComputedStyle(document.querySelector('[data-section="hero"] .cgs-button')).color,
          h1Size: parseFloat(getComputedStyle(document.querySelector('h1')).fontSize),
          h2Size: parseFloat(getComputedStyle(document.querySelector('main h2')).fontSize),
          introSize: parseFloat(getComputedStyle(document.querySelector('.cgs-intro')).fontSize),
          btnSize: parseFloat(getComputedStyle(document.querySelector('[data-section="hero"] .cgs-button')).fontSize),
        };
      `);
      assert.equal(view.overflow, false, `Horizontal overflow at ${width}px`);
      assert.equal(view.headerSingleRowOk, true, `Sticky header must stay on 1 compact row (60..96px) at ${width}px`);
      assert.equal(view.poppinsLoaded, true, `Poppins must load at ${width}px`);
      assert.equal(view.logoOk, true, `Logo must load at ${width}px`);
      assert.equal(view.heroImgOk, true, `Hero WebP image must load eagerly with fetchpriority=high at ${width}px`);
      assert.equal(view.stickyCount, 0, `Sticky mobile bottom CTA must be removed at ${width}px`);
      assert.equal(view.brandSubVisible, true, `Brand subtitle 'Supplier Pakaian Dalam' must be visible at ${width}px`);
      assert.equal(view.brandStrongBelowOrAboveOk, true, `Brand subtitle must sit directly below Citra Grosir at ${width}px`);
      assert.equal(view.heroPreloadMedia, '(min-width: 769px)', 'Hero image preload must only target >= 769px');
      assert.equal(view.fontPreloadsOk, true, 'All 4 local Poppins WOFF2 weights must be preloaded with crossorigin to prevent CLS');
      assert.equal(view.noInvalidArticleRole, true, `No <article> slide may override role="group" at ${width}px`);
      assert.equal(view.carouselSlidesAriaOk, true, `All 12 carousel slides must preserve valid slide ARIA semantics at ${width}px`);
      assert.equal(view.anchorNotObscured, true, `Anchor scroll to #produk must not obscure heading behind sticky header at ${width}px`);
      assert.equal(view.singleColAlignedOk, true, `Mobile (<=768px) must be left-aligned except Final CTA centered; tablet (769..1023px) centered at ${width}px`);
      if (width <= 768) {
        assert.equal(view.heroMediaVisible, false, `Hero image container must be hidden on mobile at ${width}px`);
        assert.equal(view.aboutMediaAboveHead, true, `About warehouse image must appear above headline on mobile at ${width}px`);
      } else {
        assert.equal(view.heroMediaVisible, true, `Hero image container must be visible on desktop at ${width}px`);
        assert.equal(view.aboutMediaAboveHead, false, `About warehouse image must sit beside (not above) headline on desktop at ${width}px`);
      }
      assert.equal(view.productImgsLazyOk, true, `All 6 product WebP images must carry loading=lazy without fetchpriority=high at ${width}px`);
      assert.equal(view.aboutImgLazyOk, true, `About warehouse WebP image must carry loading=lazy without fetchpriority=high at ${width}px`);
      assert.equal(view.proofImgsLazyOk, true, `All 3 transaction proof WebP images must carry loading=lazy and wire lightbox src at ${width}px`);
      assert.equal(view.microFontFloorOk, true, `Micro UI labels/buttons must stay >= 12px at ${width}px`);
      assert.equal(view.safariListRolesOk, true, `Stats and steps lists must carry role=list for Safari VoiceOver at ${width}px`);
      assert.equal(view.carouselDotContrastOk, true, `Inactive carousel dot contrast against #F7F7F8 must be >= 3:1 at ${width}px`);
      assert.equal(view.proofThumbnailOpensModalOk, true, `Clicking proof thumbnail must open lightbox with zoom-in cursor and focus on Tutup at ${width}px`);
      assert.equal(view.placeholders, 0, `Zero image placeholders expected after Hero + 6 Products + About added at ${width}px`);
      assert.equal(view.bannerVisible, true, `Standalone consent banner must be visible at ${width}px`);
      assert.equal(view.bannerCompactOk, true, `Compact consent banner must stay slim with 1-row buttons at ${width}px`);
      assert.equal(view.heroH1, 'Supplier Pakaian Dalam, Kaos Kaki, dan Handuk untuk Reseller & Toko');
      assert.equal(view.uspH2, 'Alasan Mitra Memilih Kami sebagai Supplier Mereka');
      assert.equal(view.orderH2, 'Lima Langkah Mudah Kulakan Grosir');
      assert.equal(view.stepsOk, true, `5 order steps (01..05 with Pembayaran) must render 1-row on desktop >=1024px and stacked on mobile <=768px at ${width}px`);
      assert.equal(view.productsH2, 'Pilihan Produk untuk Kebutuhan Toko Anda');
      assert.equal(view.faqH2, 'Informasi Penting sebelum Mulai Kulakan');
      assert.equal(view.eyebrows, 0, `All 9 eyebrow texts must stay removed at ${width}px`);
      assert.equal(view.faqCta, 0, `FAQ CTA button must stay removed at ${width}px`);
      assert.equal(view.moqCard, 0, `Hero MOQ badge must stay removed at ${width}px`);
      assert.equal(view.brandColor, 'rgb(191, 30, 46)', `Brand text must be Citra Red at ${width}px`);
      assert.equal(view.h1Color, 'rgb(191, 30, 46)', `Hero H1 must be Citra Red at ${width}px`);
      assert.equal(view.sectionH2Colors.every((c) => c === 'rgb(191, 30, 46)'), true, `All 7 section H2 headings must be Citra Red at ${width}px`);
      assert.equal(view.finalH2Color, 'rgb(255, 255, 255)', `Final CTA H2 on red background must stay white at ${width}px`);
      assert.equal(view.heroBtnBg, 'rgb(191, 30, 46)', `Hero button background must match Citra Red at ${width}px`);
      assert.equal(view.heroBtnBg, view.headerBtnBg, `Hero button background must match header CTA button at ${width}px`);
      assert.equal(view.heroBtnColor, 'rgb(255, 255, 255)', `Hero button text must be white at ${width}px`);
      viewports[width] = view;
    }

    assert.equal(viewports[390].introSize, viewports[1440].introSize - 2, 'Mobile intro font size must be 2px smaller than desktop');
    assert.equal(viewports[390].btnSize, viewports[1440].btnSize - 2, 'Mobile button font size must be 2px smaller than desktop');
    assert.equal(viewports[390].h2Size, 24, 'Mobile h2 font size must include -2px reduction');

    await chrome.send('Emulation.setEmulatedMedia', {
      features: [{ name: 'prefers-reduced-motion', value: 'reduce' }],
    });
    const reducedMotionDuration = await chrome.evalJs(`
      return parseFloat(getComputedStyle(document.querySelector('.cgs-question-icon')).transitionDuration);
    `);
    assert.equal(reducedMotionDuration <= 0.001, true, 'prefers-reduced-motion: reduce must collapse transition-duration to <= 0.01ms');
    await chrome.send('Emulation.setEmulatedMedia', { features: [] });

    // Task G1 & G4: Verify standalone /kebijakan-privasi/ renders cleanly on narrow mobile (360px) with valid JSON-LD & zero CSP violations
    await chrome.setViewport(360, 800);
    await chrome.goto(`${baseUrl}/kebijakan-privasi/`);
    const privacyView = await chrome.evalJs(`
      await document.fonts.ready;
      const scripts = Array.from(document.querySelectorAll('script[type="application/ld+json"]'));
      const ld = scripts.length === 1 ? JSON.parse(scripts[0].textContent) : null;
      const wp = ld?.['@graph']?.find(n => n['@type'] === 'WebPage');
      const card = document.querySelector('.cgs-legal-card');
      const legalFootRow = document.querySelector('.cgs-legal-compliance-row');
      return {
        overflow: document.documentElement.scrollWidth > window.innerWidth,
        h1: document.querySelector('h1')?.textContent.trim() || '',
        backLinkOk: Boolean(document.querySelector('a[href="/"]')),
        schemaOk: scripts.length === 1 && /^\\d{4}-\\d{2}-\\d{2}$/.test(wp?.dateModified || ''),
        legalCssLoaded: Boolean(card && parseFloat(getComputedStyle(card).paddingTop) >= 20 && legalFootRow && getComputedStyle(legalFootRow).marginTop === '0px'),
        cspViolations: window.__cgsCspViolations || [],
      };
    `);
    assert.equal(privacyView.overflow, false, 'Privacy page must have 0 horizontal overflow at 360px');
    assert.match(privacyView.h1, /Kebijakan Privasi/);
    assert.equal(privacyView.backLinkOk, true, 'Privacy page must link back to /');
    assert.equal(privacyView.schemaOk, true, 'Privacy page must emit single valid JSON-LD with ISO dateModified');
    assert.equal(privacyView.legalCssLoaded, true, 'Privacy page styles must load cleanly from landing.css under CSP');
    assert.deepEqual(privacyView.cspViolations, [], 'Privacy page must trigger 0 CSP violations');

    await chrome.setViewport(1440, 900);
    await chrome.goto(`${baseUrl}/`);
    const landingCspViolations = await chrome.evalJs(`return window.__cgsCspViolations || [];`);
    assert.deepEqual(landingCspViolations, [], 'Landing page must trigger 0 CSP violations');

    // Task G4: Browser-rendered @graph @id resolution & GEO/SEO asset resolution audit
    const renderedSeo = await chrome.evalJs(`
      const scripts = Array.from(document.querySelectorAll('script[type="application/ld+json"]'));
      if (scripts.length !== 1) return { ok: false, reason: 'script_count_' + scripts.length };
      const ld = JSON.parse(scripts[0].textContent);
      const ids = new Set((ld['@graph'] || []).map(n => n['@id']).filter(Boolean));
      const webPage = ld['@graph'].find(n => n['@type'] === 'WebPage');
      const faq = ld['@graph'].find(n => n['@type'] === 'FAQPage');
      const ogPath = new URL(document.querySelector('meta[property="og:image"]').content).pathname;
      const [ogRes, robotsRes, sitemapRes, llmsRes, fullRes] = await Promise.all([
        fetch(ogPath),
        fetch('/robots.txt'),
        fetch('/sitemap.xml'),
        fetch('/llms.txt'),
        fetch('/llms-full.txt'),
      ]);
      return {
        ok:
          ids.size === 5 &&
          ids.has(webPage?.about?.['@id']) &&
          ids.has(webPage?.breadcrumb?.['@id']) &&
          ids.has(webPage?.mainEntity?.['@id']) &&
          ids.has(webPage?.hasPart?.[0]?.['@id']) &&
          ids.has(faq?.isPartOf?.['@id']) &&
          [ogRes, robotsRes, sitemapRes, llmsRes, fullRes].every(r => r.status === 200),
      };
    `);
    assert.equal(renderedSeo.ok, true, 'Browser-rendered @graph @id links and all 5 SEO/GEO assets must resolve 200 OK');

    // Verify graceful WA fallback navigation when /handoff endpoint is not yet active
    allowHandoff404 = true;
    await chrome.send('Fetch.enable', { patterns: [{ urlPattern: 'https://wa.me/*' }] });
    let navigatedUrl = '';
    const waRequested = new Promise((resolve) => {
      const off = chrome.on('Fetch.requestPaused', async (params) => {
        navigatedUrl = params.request.url;
        await chrome.send('Fetch.failRequest', { requestId: params.requestId, errorReason: 'Aborted' }).catch(() => {});
        off();
        resolve();
      });
    });

    await chrome.evalJs(`document.querySelector('[data-cgs-cta="header"]').click();`);
    await Promise.race([
      waRequested,
      sleep(4500).then(() => { throw new Error('Timed out waiting for WhatsApp fallback navigation'); }),
    ]);

    assert.match(navigatedUrl, /^https:\/\/wa\.me\/6281232342785\?text=/);
    assert.equal(navigatedUrl.includes('CG-GA'), false, 'Fallback WA URL must not contain a CG-GA reference code');
    assert.equal(navigatedUrl.includes('reference'), false, 'Fallback WA URL must strip {reference} placeholder');
    assert.deepEqual(unexpectedErrors, [], 'Unexpected console errors: ' + unexpectedErrors.join('; '));
  } finally {
    await chrome.close();
    server.close();
  }
});

test('Task 2: landing.js implements 2-tier GCLID and UTM attribution without pre-consent localStorage', { skip: !fs.existsSync(CHROME_PATH) }, async () => {
  const { outDir } = await buildSite({ env: { CGS_SITE_URL: 'https://newcitragrosir.my.id' } });
  const captured = [];
  const server = http.createServer((req, res) => {
    const url = new URL(req.url, 'http://127.0.0.1');
    if (req.method === 'POST' && url.pathname === '/wp-json/citra-handoff/v1/handoff') {
      const chunks = [];
      req.on('data', (c) => chunks.push(c));
      req.on('end', () => {
        captured.push(JSON.parse(Buffer.concat(chunks).toString('utf8')));
        const expiresAt = new Date(Date.now() + 86400000).toISOString().replace('.000Z', 'Z');
        res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'private, no-store, max-age=0' });
        res.end(JSON.stringify({
          reference_code: 'CG-GA260001',
          expires_at: expiresAt,
          wa_url: 'https://wa.me/6281232342785?text=Kode%20Referensi%3A%20CG-GA260001',
        }));
      });
      return;
    }
    if (url.pathname === '/') {
      res.writeHead(200, { ...GLOBAL_HEADERS, 'Content-Type': 'text/html; charset=utf-8' });
      fs.createReadStream(path.join(outDir, 'index.html')).pipe(res);
      return;
    }
    if (url.pathname.startsWith('/assets/')) {
      const rel = url.pathname.slice('/assets/'.length).replace(/\.\./g, '');
      const full = path.join(outDir, 'assets', rel);
      if (fs.existsSync(full) && fs.statSync(full).isFile()) {
        const ext = path.extname(full).toLowerCase();
        res.writeHead(200, { ...GLOBAL_HEADERS, 'Content-Type': MIME[ext] || 'application/octet-stream' });
        fs.createReadStream(full).pipe(res);
        return;
      }
    }
    res.writeHead(404);
    res.end('Not Found');
  });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const baseUrl = `http://127.0.0.1:${server.address().port}`;
  const adQuery = '?gclid=EAI_TEST_1&utm_source=google&utm_medium=cpc&utm_campaign=grosir-kaos-kaki&utm_term=supplier+kaos+kaki&utm_content=rsa1';
  const expectedUtm = {
    utm_source: 'google',
    utm_medium: 'cpc',
    utm_campaign: 'grosir-kaos-kaki',
    utm_term: 'supplier kaos kaki',
    utm_content: 'rsa1',
  };
  const chrome = await launchChrome();

  try {
    await chrome.send('Fetch.enable', { patterns: [{ urlPattern: 'https://wa.me/*' }] });
    const clickWaAndWait = async () => {
      const prevCount = captured.length;
      let off = () => {};
      const waNav = new Promise((resolve) => {
        off = chrome.on('Fetch.requestPaused', async (params) => {
          await chrome.send('Fetch.failRequest', { requestId: params.requestId, errorReason: 'Aborted' }).catch(() => {});
          off();
          resolve();
        });
      });
      await chrome.evalJs(`document.querySelector('[data-cgs-cta="header"]').click();`);
      try {
        await Promise.race([
          waNav,
          sleep(4500).then(() => { throw new Error('Timed out waiting for WA handoff'); }),
        ]);
      } finally {
        off();
      }
      assert.equal(captured.length, prevCount + 1, 'Expected exactly one POST /handoff per WA click');
      return captured[captured.length - 1];
    };

    // (a) undecided: active URL click + utm sent from RAM with ZERO localStorage writes
    await chrome.goto(`${baseUrl}/${adQuery}`);
    const lsUndecidedBefore = await chrome.evalJs(`return localStorage.length;`);
    assert.equal(lsUndecidedBefore, 0, 'Pre-consent load must not write localStorage');
    const pUndecided = await clickWaAndWait();
    const lsUndecidedAfter = await chrome.evalJs(`return localStorage.length;`);
    assert.equal(lsUndecidedAfter, 0, 'Undecided WA click must not write localStorage');
    assert.equal(pUndecided.consent.decision, 'undecided');
    assert.equal(pUndecided.token, '');
    assert.deepEqual(pUndecided.click, { gclid: 'EAI_TEST_1' });
    assert.deepEqual(pUndecided.utm, expectedUtm);

    // (b) rejected: Tolak Opsional blocks click, utm, and storage completely
    await chrome.goto(`${baseUrl}/${adQuery}`);
    await chrome.evalJs(`document.querySelector('[data-cgs-reject]').click();`);
    const pRejected = await clickWaAndWait();
    const rejectedStorage = await chrome.evalJs(`return { click: localStorage.getItem('cgs-click'), token: localStorage.getItem('cgs-token') };`);
    assert.equal(rejectedStorage.click, null);
    assert.equal(rejectedStorage.token, null);
    assert.equal(pRejected.consent.decision, 'rejected');
    assert.equal(pRejected.token, '');
    assert.deepEqual(pRejected.click, {});
    assert.deepEqual(pRejected.utm, {});

    // (c) accepted: persists click + utm in cgs-click and carries across stripped URL navigation
    await chrome.evalJs(`localStorage.clear();`);
    await chrome.goto(`${baseUrl}/${adQuery}`);
    await chrome.evalJs(`document.querySelector('[data-cgs-accept]').click();`);
    const savedClick = await chrome.evalJs(`return JSON.parse(localStorage.getItem('cgs-click') || 'null');`);
    assert.deepEqual(savedClick?.click, { gclid: 'EAI_TEST_1' });
    assert.deepEqual(savedClick?.utm, expectedUtm);
    await chrome.goto(`${baseUrl}/`);
    const pAccepted = await clickWaAndWait();
    assert.equal(pAccepted.consent.decision, 'accepted');
    assert.match(pAccepted.token, /^[a-f0-9]{64}$/);
    assert.deepEqual(pAccepted.click, { gclid: 'EAI_TEST_1' });
    assert.deepEqual(pAccepted.utm, expectedUtm);

    // Second click within 24h reuses exact same browser token (cgs-token)
    const pAccepted2 = await clickWaAndWait();
    assert.equal(pAccepted2.token, pAccepted.token, 'Second accepted WA click within 24h must reuse same cgs-token');

    // (d) Same gclid with changed UTM must NOT extend cgs-click expiry; UTM-only visit preserves gclid & expiry
    const originalExpiry = Date.now() + 45 * 86400000;
    await chrome.evalJs(`
      const c = JSON.parse(localStorage.getItem('cgs-click'));
      c.expires = ${originalExpiry};
      localStorage.setItem('cgs-click', JSON.stringify(c));
    `);
    await chrome.goto(`${baseUrl}/?gclid=EAI_TEST_1&utm_source=google&utm_medium=cpc&utm_campaign=grosir-kaos-kaki&utm_term=supplier+kaos+kaki&utm_content=rsa2`);
    const afterSameClick = await chrome.evalJs(`return JSON.parse(localStorage.getItem('cgs-click'));`);
    assert.equal(afterSameClick.expires, originalExpiry, 'Same gclid with updated UTM must not extend 90-day expiry');
    assert.equal(afterSameClick.utm.utm_content, 'rsa2');

    await chrome.goto(`${baseUrl}/?utm_source=instagram&utm_medium=bio`);
    const afterUtmOnly = await chrome.evalJs(`return JSON.parse(localStorage.getItem('cgs-click'));`);
    assert.deepEqual(afterUtmOnly.click, { gclid: 'EAI_TEST_1' }, 'UTM-only revisit must preserve stored gclid');
    assert.equal(afterUtmOnly.expires, originalExpiry, 'UTM-only revisit must not extend 90-day expiry');
    assert.equal(afterUtmOnly.utm.utm_source, 'instagram');

    // (e) Tampered cgs-consent (decision=rejected, advertising=true) fails closed
    await chrome.evalJs(`
      localStorage.setItem('cgs-consent', JSON.stringify({
        storage: true, advertising: true, analytics: false, decision: 'rejected',
        version: 'draft-1', expires: ${Date.now() + 86400000}
      }));
    `);
    await chrome.goto(`${baseUrl}/${adQuery}`);
    const tamperedState = await chrome.evalJs(`return window.CitraConsent.get();`);
    assert.equal(tamperedState.decision, 'rejected');
    assert.equal(tamperedState.advertising, false);
    assert.equal(tamperedState.storage, false);
  } finally {
    await chrome.close();
    server.close();
  }
});
