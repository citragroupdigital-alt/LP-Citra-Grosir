'use strict';

const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const assert = require('node:assert/strict');
const { spawn } = require('node:child_process');
const { createPreviewServer } = require('./preview.cjs');

const ROOT = path.resolve(__dirname, '..');
const CHROME_PATH = process.env.CGS_BROWSER || 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const SHOT_DIR = path.join(ROOT, 'artifacts', 'screenshots');

function sleep(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

async function launchChrome() {
  const userDataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'cgs-chrome-'));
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
    { stdio: ['ignore', 'pipe', 'pipe'] }
  );

  let wsUrl = '';
  const stderrLines = [];
  await new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('Timed out waiting for Chrome DevTools WS URL: ' + stderrLines.join('\n'))), 15000);
    proc.stderr.on('data', chunk => {
      const text = chunk.toString('utf8');
      stderrLines.push(text);
      const m = text.match(/DevTools listening on (ws:\/\/[^\s]+)/);
      if (m) {
        wsUrl = m[1];
        clearTimeout(timer);
        resolve();
      }
    });
    proc.on('exit', code => {
      clearTimeout(timer);
      reject(new Error('Chrome exited early with code ' + code + ': ' + stderrLines.join('\n')));
    });
  });

  const baseHttp = wsUrl.replace(/^ws:/, 'http:').replace(/\/devtools\/browser\/.*$/, '');
  const listRes = await fetch(baseHttp + '/json/list');
  const pages = await listRes.json();
  const pageTarget = pages.find(t => t.type === 'page');
  if (!pageTarget) throw new Error('No page target found in headless Chrome');

  const ws = new WebSocket(pageTarget.webSocketDebuggerUrl);
  await new Promise((resolve, reject) => {
    ws.addEventListener('open', resolve, { once: true });
    ws.addEventListener('error', reject, { once: true });
  });

  let seq = 0;
  const pending = new Map();
  const listeners = new Map();

  ws.addEventListener('message', ev => {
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

  function send(method, params = {}) {
    const id = ++seq;
    return new Promise((resolve, reject) => {
      pending.set(id, { resolve, reject });
      ws.send(JSON.stringify({ id, method, params }));
    });
  }

  function on(method, fn) {
    if (!listeners.has(method)) listeners.set(method, new Set());
    listeners.get(method).add(fn);
    return () => listeners.get(method)?.delete(fn);
  }

  async function evalJs(expression) {
    const res = await send('Runtime.evaluate', {
      expression: `(async () => { ${expression} })()`,
      awaitPromise: true,
      returnByValue: true,
    });
    if (res.exceptionDetails) {
      throw new Error(res.exceptionDetails.exception?.description || res.exceptionDetails.text || 'JS evaluation failed');
    }
    return res.result?.value;
  }

  async function goto(url) {
    const loaded = new Promise(resolve => {
      const off = on('Page.loadEventFired', () => {
        off();
        resolve();
      });
    });
    await send('Page.navigate', { url });
    await loaded;
    await sleep(160);
  }

  async function setViewport(width, height = 900) {
    await send('Emulation.setDeviceMetricsOverride', {
      width,
      height,
      deviceScaleFactor: 1,
      mobile: width <= 768,
    });
    await sleep(80);
  }

  async function screenshot(filePath) {
    const metrics = await send('Page.getLayoutMetrics');
    const contentHeight = Math.ceil(metrics.cssContentSize?.height || metrics.contentSize?.height || 2000);
    const width = Math.ceil(metrics.cssContentSize?.width || metrics.contentSize?.width || 1440);
    const shot = await send('Page.captureScreenshot', {
      format: 'png',
      captureBeyondViewport: true,
      clip: { x: 0, y: 0, width, height: contentHeight, scale: 1 },
    });
    fs.writeFileSync(filePath, Buffer.from(shot.data, 'base64'));
  }

  async function close() {
    try { ws.close(); } catch (_) {}
    try { proc.kill('SIGKILL'); } catch (_) {}
    await sleep(200);
    try { fs.rmSync(userDataDir, { recursive: true, force: true }); } catch (_) {}
  }

  await send('Page.enable');
  await send('Runtime.enable');
  await send('Log.enable');

  return { send, on, evalJs, goto, setViewport, screenshot, close };
}

(async () => {
  fs.mkdirSync(SHOT_DIR, { recursive: true });
  const { server, handoffLog, reset } = createPreviewServer();
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const port = server.address().port;
  const baseUrl = `http://127.0.0.1:${port}`;
  const chrome = await launchChrome();

  const consoleErrors = [];
  chrome.on('Runtime.exceptionThrown', params => {
    consoleErrors.push(params.exceptionDetails?.text || 'Uncaught exception');
  });
  chrome.on('Log.entryAdded', params => {
    const isExpectedFailTest = params.entry?.url?.includes('/handoff?fail=1') && String(params.entry?.text || '').includes('503');
    if (params.entry?.level === 'error' && !isExpectedFailTest) consoleErrors.push(params.entry.text);
  });

  const results = [];

  try {
    // 1. Multi-breakpoint layout, typography, brand, carousel, SEO & design-parity checks
    for (const width of [1440, 1280, 768, 390, 375]) {
      await chrome.setViewport(width, 900);
      await chrome.goto(`${baseUrl}/?mode=staging&consent=disabled`);
      const report = await chrome.evalJs(`
        await document.fonts.ready;
        const sections = Array.from(document.querySelectorAll('[data-section]')).map(e => e.getAttribute('data-section'));
        const overflow = document.documentElement.scrollWidth > window.innerWidth;
        const poppinsLoaded = Array.from(document.fonts).some(f => f.family.replace(/['"]/g, '') === 'Poppins' && f.status === 'loaded');
        const heroButtons = Array.from(document.querySelectorAll('[data-section="hero"] .cgs-button')).map(e => e.textContent.trim());
        const heroText = document.querySelector('[data-section="hero"]').innerText;
        const stats = Array.from(document.querySelectorAll('.cgs-stat-item strong')).map(e => e.textContent.trim());
        const uspCards = Array.from(document.querySelectorAll('.cgs-usp-card')).map(e => e.innerText);
        const csCardText = uspCards[3] || '';
        const catHeading = document.querySelector('#cgs-products-title').innerText.replace(/\\s+/g, ' ').trim();
        const catNames = Array.from(document.querySelectorAll('.cgs-product-card h3')).map(e => e.textContent.trim());
        const catControlsVisible = !document.querySelector('#produk [data-cgs-carousel-controls]').hidden;
        const catDots = document.querySelectorAll('#produk .cgs-carousel-dot').length;
        const testiCount = document.querySelectorAll('.cgs-testimonial-card').length;
        const testiSvgCount = document.querySelectorAll('#testimoni .cgs-testimonial-card svg').length;
        const proofCount = document.querySelectorAll('.cgs-proof-card').length;
        const proofControlsVisible = !document.querySelector('#bukti-transaksi [data-cgs-carousel-controls]').hidden;
        const faqCount = document.querySelectorAll('.cgs-question').length;
        const faqHeadingsInsideSummary = document.querySelectorAll('.cgs-question summary h1,.cgs-question summary h2,.cgs-question summary h3,.cgs-question summary h4').length;
        const finalSupport = document.querySelector('.cgs-final-support').innerText.trim();
        const h1Align = getComputedStyle(document.querySelector('h1')).textAlign;
        const h2Aligns = Array.from(document.querySelectorAll('main section h2')).map(e => getComputedStyle(e).textAlign);
        const headerBtnColor = getComputedStyle(document.querySelector('[data-cgs-cta="header"]')).color;
        const finalBtnColor = getComputedStyle(document.querySelector('[data-cgs-cta="final_cta"]')).color;
        const heroOutlineColor = getComputedStyle(document.querySelector('[data-section="hero"] .cgs-button-outline')).color;
        const logoImg = document.querySelector('.cgs-logo');
        const logoOk = Boolean(logoImg && logoImg.complete && logoImg.naturalWidth === 150 && logoImg.naturalHeight === 150);
        const seo = {
          title: document.title,
          desc: document.querySelector('meta[name="description"]')?.getAttribute('content') || '',
          robots: document.querySelector('meta[name="robots"]')?.getAttribute('content') || '',
          canonical: document.querySelector('link[rel="canonical"]')?.getAttribute('href') || '',
          jsonLd: JSON.parse(document.querySelector('script[type="application/ld+json"]').textContent),
          bodyText: document.body.textContent || '',
          faqPairs: Array.from(document.querySelectorAll('.cgs-question')).map(el => ({
            q: el.querySelector('.cgs-question-text')?.textContent.trim() || '',
            a: el.querySelector('.cgs-answer p')?.textContent.trim() || '',
          })),
        };
        return {
          sections, overflow, poppinsLoaded, heroButtons, heroText, stats, csCardText,
          catHeading, catNames, catControlsVisible, catDots, testiCount, testiSvgCount,
          proofCount, proofControlsVisible, faqCount, faqHeadingsInsideSummary,
          finalSupport, h1Align, h2Aligns, headerBtnColor, finalBtnColor, heroOutlineColor, logoOk, seo
        };
      `);

      assert.deepEqual(report.sections, [
        'header', 'hero', 'statistics', 'usp', 'categories', 'about', 'order', 'testimonials', 'proofs', 'faq', 'final',
      ], `Section order mismatch at ${width}px`);
      assert.equal(report.overflow, false, `Horizontal overflow detected at ${width}px`);
      assert.equal(report.poppinsLoaded, true, `Poppins font failed to load at ${width}px`);
      assert.equal(report.logoOk, true, `Uncropped Citra logo failed to load at ${width}px`);
      assert.equal(report.headerBtnColor, 'rgb(255, 255, 255)', `Header CTA text must be crisp white at ${width}px`);
      assert.equal(report.finalBtnColor, 'rgb(191, 30, 46)', `Final light CTA text must be Citra Red at ${width}px`);
      assert.equal(report.heroOutlineColor, 'rgb(191, 30, 46)', `Hero outline CTA text must be Citra Red at ${width}px`);
      assert.deepEqual(report.heroButtons, ['Lihat Produk Grosir'], `Hero must ONLY have Lihat Produk Grosir button at ${width}px`);
      assert.equal(report.heroText.includes('Melayani Pengiriman ke Seluruh Indonesia'), true);
      assert.equal(report.heroText.includes('Harga & katalog dikirim langsung oleh CS WhatsApp resmi'), false);
      assert.deepEqual(report.stats, ['70.000+', '2.000+', '40.000+']);
      assert.equal(/0812|812-3234|62812/.test(report.csCardText), false, 'WA phone number must NOT appear inside CS USP card');
      assert.equal(report.catHeading, 'Pilihan produk untuk kebutuhan toko Anda.');
      assert.deepEqual(report.catNames, ['Bra Wanita', 'Celana Dalam Pria', 'Celana Dalam Wanita', 'Kaos Kaki', 'Handuk', 'Sarung Tangan']);

      const expectCarousel = width <= 1023;
      assert.equal(report.catControlsVisible, expectCarousel, `Category carousel arrows mismatch at ${width}px`);
      assert.equal(report.proofControlsVisible, expectCarousel, `Proof carousel arrows mismatch at ${width}px`);
      if (expectCarousel) assert.equal(report.catDots, 6, `6 category dots expected at ${width}px`);

      assert.equal(report.testiCount, 3);
      assert.equal(report.testiSvgCount, 0, 'Testimonial cards must have ZERO quote icons');
      assert.equal(report.proofCount, 3);
      assert.equal(report.faqCount, 7);
      assert.equal(report.faqHeadingsInsideSummary, 0, 'No heading tags inside <summary>');
      assert.equal(report.finalSupport, 'Melayani Pengiriman Seluruh Indonesia');

      if (width <= 767) {
        assert.equal(report.h1Align, 'center', `H1 must be centered on mobile ${width}px`);
        assert.equal(report.h2Aligns.every(a => a === 'center'), true, `All H2s must be centered on mobile ${width}px: ${report.h2Aligns}`);
      }

      // SEO, AEO/GEO & 19-keyword assertions
      assert.equal(report.seo.title, 'Supplier Pakaian Dalam & Grosir Kaos Kaki | Citra Grosir');
      assert.equal(report.seo.title.length >= 50 && report.seo.title.length <= 60, true, `Title length out of 50-60 range: ${report.seo.title.length}`);
      assert.equal(report.seo.desc.length >= 150 && report.seo.desc.length <= 160, true, `Meta desc length out of 150-160 range: ${report.seo.desc.length}`);
      assert.equal(report.seo.canonical, 'https://citragrosir.com/supplier-pakaian-dalam/');
      assert.match(report.seo.robots, /noindex/);
      const graph = report.seo.jsonLd['@graph'];
      const orgNode = graph[0];
      assert.equal(orgNode.knowsAbout.length, 6);
      assert.deepEqual(orgNode.areaServed.map(a => a.name), ['Surabaya', 'Indonesia']);
      assert.equal(Object.prototype.hasOwnProperty.call(orgNode, 'address'), false, 'PostalAddress must stay omitted when unverified');
      const catalogNode = graph.find(n => n['@type'] === 'OfferCatalog');
      assert.equal(catalogNode.itemListElement.length, 6);
      const faqNode = graph.find(n => n['@type'] === 'FAQPage');
      assert.equal(faqNode.mainEntity.length, 7);
      faqNode.mainEntity.forEach((entry, idx) => {
        const wc = entry.acceptedAnswer.text.trim().split(/\s+/).length;
        assert.equal(wc >= 40 && wc <= 60, true, `FAQ #${idx + 1} answer must be 40-60 words (got ${wc})`);
        assert.equal(entry.name, report.seo.faqPairs[idx].q, `FAQ #${idx + 1} question out of sync with JSON-LD`);
        assert.equal(entry.acceptedAnswer.text, report.seo.faqPairs[idx].a, `FAQ #${idx + 1} answer out of sync with JSON-LD`);
      });
      assert.equal(graph.some(n => n['@type'] === 'Review' || n['@type'] === 'AggregateRating'), false);

      const targetKeywords = [
        'Grosir kaos kaki', 'Grosir pakaian dalam', 'Distributor kaos kaki', 'Distributor pakaian dalam',
        'Supplier kaos kaki', 'Supplier pakaian dalam', 'kaos kaki grosir', 'kulakan kaos kaki',
        'toko grosir kaos kaki', 'tempat grosir kaos kaki', 'supplier kaos kaki untuk reseller',
        'supplier kaos kaki Surabaya', 'kulakan pakaian dalam', 'pusat grosir pakaian dalam',
        'grosir pakaian dalam Surabaya', 'distributor pakaian dalam Surabaya', 'grosir baju dalam',
        'grosir daleman', 'supplier underwear',
      ];
      const bodyLower = report.seo.bodyText.toLowerCase();
      const missingKws = targetKeywords.filter(kw => !bodyLower.includes(kw.toLowerCase()));
      assert.deepEqual(missingKws, [], `Missing target keywords in rendered body text at ${width}px: ${missingKws.join(', ')}`);

      if (width === 1440 || width === 768 || width === 390) {
        await chrome.screenshot(path.join(SHOT_DIR, `citra-landing-${width}.png`));
      }
      results.push({ check: `viewport-${width}`, overflow: false, carousel: expectCarousel, poppinsLoaded: true });
    }

    // 2. Active mode gating check on real PHP template (0, 1, 3-unapproved, 3-approved, 3-tampered invoices)
    await chrome.setViewport(1440, 900);
    for (const [proofCase, expectedCount] of [['0', 0], ['1', 0], ['3-unapproved', 0], ['3-approved', 3], ['3-tampered', 0]]) {
      await chrome.goto(`${baseUrl}/?mode=active&consent=disabled&proofs=${proofCase}`);
      const activeCheck = await chrome.evalJs(`
        return {
          sections: Array.from(document.querySelectorAll('[data-section]')).map(e => e.getAttribute('data-section')),
          proofCards: document.querySelectorAll('.cgs-proof-card').length,
          robots: document.querySelector('meta[name="robots"]').getAttribute('content'),
        };
      `);
      assert.equal(activeCheck.sections.includes('testimonials'), false, `Testimonials placeholder must stay hidden in active mode (${proofCase})`);
      assert.equal(activeCheck.proofCards, expectedCount, `Active mode proofs=${proofCase} expected ${expectedCount} cards`);
      assert.match(activeCheck.robots, /^index, follow/);
    }
    results.push({ check: 'active-mode-gating-and-proof-approval', passed: true });

    // 3. Bukti Transaksi native <dialog> lightbox + Carousel Next/Prev check at 390px
    await chrome.setViewport(390, 844);
    await chrome.goto(`${baseUrl}/?mode=staging&consent=disabled`);
    const lightboxAndCarousel = await chrome.evalJs(`
      document.querySelector('#produk [data-cgs-carousel-next]').click();
      await new Promise(r => setTimeout(r, 250));
      const dot2Active = document.querySelectorAll('#produk .cgs-carousel-dot')[1].getAttribute('aria-current') === 'true';

      const btn = document.querySelector('[data-cgs-proof-open]');
      btn.click();
      const dlg = document.querySelector('[data-cgs-proof-dialog]');
      const opened = dlg.open === true;
      const hasSvgMock = dlg.querySelector('[data-cgs-proof-mock] svg') !== null;
      const dateText = dlg.querySelector('[data-cgs-proof-date]').textContent.trim();
      dlg.querySelector('[data-cgs-proof-close]').click();
      const closed = dlg.open === false && dlg.returnValue === '';
      return { dot2Active, opened, hasSvgMock, dateText, closed };
    `);
    assert.equal(lightboxAndCarousel.dot2Active, true, 'Carousel Next button advances active marker');
    assert.equal(lightboxAndCarousel.opened, true, 'Proof lightbox <dialog> opens via showModal');
    assert.equal(lightboxAndCarousel.hasSvgMock, true, 'Proof lightbox displays redacted faktur preview');
    assert.equal(lightboxAndCarousel.dateText, 'Contoh Dokumentasi 1');
    assert.equal(lightboxAndCarousel.closed, true, 'Proof lightbox closes cleanly and resets returnValue');
    results.push({ check: 'carousel-and-proof-lightbox', passed: true });

    // 4. Consent standalone + Sticky Mobile CTA mutual exclusion + WA Handoff (reject, accept, reuse, 503 fallback)
    reset();
    await chrome.setViewport(390, 800);
    await chrome.goto(`${baseUrl}/?mode=staging&consent=standalone&gclid=cg_test_gclid_99`);
    const consentStickyAndWa = await chrome.evalJs(`
      // Stub navigation to capture target WA URLs without leaving page
      window.__waTargets = [];
      const origFetch = window.fetch;
      let navigatedUrl = '';
      // Override click test via direct fetch validation + banner/sticky check
      const bannerVisibleInitial = !document.querySelector('[data-cgs-banner]').hidden;
      window.scrollTo(0, 1200);
      await new Promise(r => setTimeout(r, 150));
      const stickyHiddenWhileBannerOpen = document.querySelector('[data-cgs-sticky]').hidden;

      // Open privacy dialog -> sticky stays hidden
      document.querySelector('[data-cgs-choices]').click();
      const privacyDlgOpen = document.querySelector('[data-cgs-consent-dialog]').open;
      const stickyHiddenWhileDialogOpen = document.querySelector('[data-cgs-sticky]').hidden;

      // Reject optional consent -> banner hides, localStorage click stays empty, sticky appears
      document.querySelector('[data-cgs-consent-close]').click();
      document.querySelector('[data-cgs-reject]').click();
      await new Promise(r => setTimeout(r, 150));
      const clickAfterReject = localStorage.getItem('cgs-click');
      const tokenAfterReject = localStorage.getItem('cgs-token');
      const stickyVisibleAfterReject = !document.querySelector('[data-cgs-sticky]').hidden;

      // Scroll to Final CTA -> sticky hides automatically (end-guard)
      window.scrollTo({ top: document.documentElement.scrollHeight, behavior: 'instant' });
      await new Promise(r => setTimeout(r, 200));
      const stickyHiddenAtFinal = document.querySelector('[data-cgs-sticky]').hidden;

      // Reopen privacy settings and accept advertising consent -> captures gclid
      document.querySelector('[data-cgs-settings]').click();
      document.querySelector('[name="cgs-advertising"]').checked = true;
      document.querySelector('[data-cgs-save]').click();
      const savedClick = JSON.parse(localStorage.getItem('cgs-click') || 'null');

      // Verify real POST /wp-json/citra-handoff/v1/handoff + 24h reuse + 503 fallback
      const tokenVal = 'a'.repeat(64);
      const r1 = await (await fetch('/wp-json/citra-handoff/v1/handoff', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ request_id: '1'.repeat(48), token: tokenVal, cta_context: 'final_cta', landing_path: '/supplier-pakaian-dalam/', consent: window.CitraConsent.get(), click: savedClick.click })
      })).json();
      const r2 = await (await fetch('/wp-json/citra-handoff/v1/handoff', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ request_id: '2'.repeat(48), token: tokenVal, cta_context: 'header', landing_path: '/supplier-pakaian-dalam/', consent: window.CitraConsent.get(), click: savedClick.click })
      })).json();
      const rFail = await fetch('/wp-json/citra-handoff/v1/handoff?fail=1', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}' });

      return {
        bannerVisibleInitial, stickyHiddenWhileBannerOpen, privacyDlgOpen, stickyHiddenWhileDialogOpen,
        clickAfterReject, tokenAfterReject, stickyVisibleAfterReject, stickyHiddenAtFinal,
        capturedGclid: savedClick?.click?.gclid,
        code1: r1.reference_code, code2: r2.reference_code, wa1: r1.wa_url, failStatus: rFail.status,
        fallbackUrl: window.CGS.fallback
      };
    `);

    assert.equal(consentStickyAndWa.bannerVisibleInitial, true);
    assert.equal(consentStickyAndWa.stickyHiddenWhileBannerOpen, true);
    assert.equal(consentStickyAndWa.privacyDlgOpen, true);
    assert.equal(consentStickyAndWa.stickyHiddenWhileDialogOpen, true);
    assert.equal(consentStickyAndWa.clickAfterReject, null);
    assert.equal(consentStickyAndWa.tokenAfterReject, null);
    assert.equal(consentStickyAndWa.stickyVisibleAfterReject, true);
    assert.equal(consentStickyAndWa.stickyHiddenAtFinal, true);
    assert.equal(consentStickyAndWa.capturedGclid, 'cg_test_gclid_99');
    assert.equal(consentStickyAndWa.code1, 'CG-GA260001');
    assert.equal(consentStickyAndWa.code2, 'CG-GA260001', '24h token reuse returns identical CG-GA code');
    assert.match(consentStickyAndWa.wa1, /^https:\/\/wa\.me\/6281232342785\?text=.*CG-GA260001/);
    assert.equal(consentStickyAndWa.failStatus, 503);
    assert.match(consentStickyAndWa.fallbackUrl, /^https:\/\/wa\.me\/6281232342785\?text=/);
    assert.equal(consentStickyAndWa.fallbackUrl.includes('reference'), false);
    assert.equal(consentStickyAndWa.fallbackUrl.includes('CG-GA'), false);
    results.push({ check: 'consent-sticky-and-handoff', passed: true });

    // 5. Verify no window scroll listener in landing.js
    const jsSource = fs.readFileSync(path.join(ROOT, 'wordpress', 'citra-grosir', 'assets', 'landing.js'), 'utf8');
    assert.equal(/window\.addEventListener\(\s*['"]scroll['"]/.test(jsSource), false);
    assert.deepEqual(consoleErrors, [], 'Unexpected console/runtime errors: ' + consoleErrors.join('; '));

    const summary = {
      status: 'PASS',
      checks: results.length,
      consoleErrors,
      screenshots: ['citra-landing-1440.png', 'citra-landing-768.png', 'citra-landing-390.png'].map(f => path.join(SHOT_DIR, f)),
      results,
    };
    fs.writeFileSync(path.join(ROOT, 'artifacts', 'browser-results.json'), JSON.stringify(summary, null, 2));
    console.log(JSON.stringify(summary, null, 2));
  } finally {
    await chrome.close();
    server.close();
  }
})().catch(err => {
  console.error('BROWSER CHECK FAILED:', err);
  process.exitCode = 1;
});
