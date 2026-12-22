import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

import { buildSite } from '../scripts/build.mjs';
import { createHandoffHandler } from '../api/handoff.mjs';
import { createHandoffsHandler } from '../api/handoffs.mjs';
import { createReconcileHandler } from '../api/reconcile.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(__dirname, '../..');

function createMockBlobStore(delays = {}) {
  const map = new Map();
  let etagSeq = 0;
  const wait = (ms) => (ms > 0 ? new Promise((r) => setTimeout(r, ms)) : Promise.resolve());

  return {
    async get(key) {
      await wait(delays.getMs || 0);
      const entry = map.get(key);
      return entry ? structuredClone(entry.data) : null;
    },
    async getWithMetadata(key) {
      await wait(delays.getMs || 0);
      const entry = map.get(key);
      return entry ? { data: structuredClone(entry.data), etag: entry.etag } : null;
    },
    async setJSON(key, value, opts = {}) {
      await wait(delays.putMs || 0);
      const current = map.get(key);
      if (opts.onlyIfNew && current) {
        return { modified: false };
      }
      if (opts.onlyIfMatch && (!current || current.etag !== opts.onlyIfMatch)) {
        return { modified: false };
      }
      etagSeq += 1;
      const etag = `"etag-${etagSeq}"`;
      map.set(key, { data: structuredClone(value), etag });
      return { modified: true, etag };
    },
    async list({ prefix = '' } = {}) {
      const keys = [...map.keys()].filter((k) => k.startsWith(prefix)).sort();
      return {
        async *[Symbol.asyncIterator]() {
          yield { blobs: keys.map((key) => ({ key })) };
        },
      };
    },
  };
}

function loadAppsScriptHelpers(extraGlobals = {}) {
  const code = fs.readFileSync(path.join(REPO_ROOT, 'apps-script/Code.gs'), 'utf8');
  const ctx = vm.createContext({
    Date,
    Math,
    Number,
    String,
    Boolean,
    Array,
    Object,
    JSON,
    RegExp,
    Error,
    isFinite,
    ...extraGlobals,
  });
  vm.runInContext(code, ctx);
  return ctx;
}

const TEST_ENV = {
  CGS_SYNC_SECRET: 'v'.repeat(48),
  CGS_AUTH_SALT: 's'.repeat(48),
  CGS_CONSENT_MODE: 'standalone',
  CGS_POLICY_VERSION: 'draft-1',
};

test('buildSite builds Vercel dist with production origin, Citra Red headings, and EYD V fixes', async () => {
  const tmpOut = fs.mkdtempSync(path.join(os.tmpdir(), 'cgs-vercel-build-'));
  try {
    const res = await buildSite({
      outDir: tmpOut,
      env: {
        CGS_SITE_URL: 'https://newcitragrosir.my.id',
        VERCEL_PROJECT_PRODUCTION_URL: 'lp-citra-grosir.vercel.app',
        CGS_ROBOTS: 'noindex',
        CGS_CONSENT_MODE: 'standalone',
        CGS_BUILD_DATE: '2026-12-19',
      },
    });
    assert.equal(res.origin, 'https://newcitragrosir.my.id');
    assert.equal(res.robots, 'noindex, nofollow');

    const html = fs.readFileSync(path.join(tmpOut, 'index.html'), 'utf8');
    assert.match(html, /<link rel="canonical" href="https:\/\/newcitragrosir\.my\.id\/">/);
    assert.match(html, /<h2 id="cgs-products-title">Pilihan Produk untuk<br><span>Kebutuhan Toko Anda<\/span><\/h2>/);
    assert.match(html, /Informasi Penting sebelum Mulai Kulakan<\/h2>/);
    assert.equal(fs.existsSync(path.join(tmpOut, 'assets/landing.css')), true);
    assert.equal(fs.existsSync(path.join(tmpOut, 'assets/landing.js')), true);
    assert.match(html, /href="\/kebijakan-privasi\/"/);
    assert.doesNotMatch(html, /https:\/\/citragrosir\.com\/kebijakan-privasi\//);

    // Task G1: robots.txt, sitemap.xml, standalone /kebijakan-privasi/, and 308 root redirect
    const robotsTxt = fs.readFileSync(path.join(tmpOut, 'robots.txt'), 'utf8');
    assert.match(robotsTxt, /User-agent: AdsBot-Google[\s\S]*?Allow: \//);
    assert.match(robotsTxt, /User-agent: Googlebot/);
    assert.match(robotsTxt, /User-agent: Bingbot/);
    assert.match(robotsTxt, /User-agent: Google-Extended/);
    assert.match(robotsTxt, /User-agent: GPTBot/);
    assert.match(robotsTxt, /User-agent: ChatGPT-User/);
    assert.match(robotsTxt, /User-agent: OAI-SearchBot/);
    assert.match(robotsTxt, /User-agent: PerplexityBot/);
    assert.match(robotsTxt, /User-agent: ClaudeBot/);
    assert.match(robotsTxt, /Disallow: \/api\//);
    assert.match(robotsTxt, /Disallow: \/wp-json\//);
    assert.doesNotMatch(robotsTxt, /^Disallow:\s*\/\s*$/m);
    assert.match(robotsTxt, /Sitemap: https:\/\/newcitragrosir\.my\.id\/sitemap\.xml/);

    const sitemapXml = fs.readFileSync(path.join(tmpOut, 'sitemap.xml'), 'utf8');
    assert.match(sitemapXml, /^<\?xml version="1\.0" encoding="UTF-8"\?>/);
    assert.match(sitemapXml, /<loc>https:\/\/newcitragrosir\.my\.id\/<\/loc>/);
    assert.match(sitemapXml, /<loc>https:\/\/newcitragrosir\.my\.id\/kebijakan-privasi\/<\/loc>/);
    assert.match(sitemapXml, /<lastmod>\d{4}-\d{2}-\d{2}<\/lastmod>/);

    const privacyHtml = fs.readFileSync(path.join(tmpOut, 'kebijakan-privasi.html'), 'utf8');
    assert.match(privacyHtml, /<meta name="robots" content="noindex, nofollow">/);
    assert.match(privacyHtml, /<link rel="canonical" href="https:\/\/newcitragrosir\.my\.id\/kebijakan-privasi\/">/);
    assert.match(privacyHtml, /\+62 812-3234-2785/);
    assert.match(privacyHtml, /CG-GA/);
    assert.match(privacyHtml, /href="\/"/);

    const vercelCfg = JSON.parse(fs.readFileSync(path.join(REPO_ROOT, 'vercel/vercel.json'), 'utf8'));
    for (const legacyPath of ['/supplier-pakaian-dalam', '/supplier-pakaian-dalam/']) {
      assert.equal(
        vercelCfg.redirects.some((r) => r.source === legacyPath && r.destination === '/' && r.statusCode === 308),
        true,
        `vercel.json must redirect ${legacyPath} to / with 308`,
      );
    }
    for (const oldHost of ['lp-citra-grosir.vercel.app', 'newcitragrosir.vercel.app']) {
      assert.equal(
        vercelCfg.redirects.some(
          (r) =>
            r.destination === 'https://newcitragrosir.my.id/$1' &&
            r.statusCode === 308 &&
            r.has?.some((h) => h.type === 'host' && h.value === oldHost),
        ),
        true,
        `vercel.json must redirect ${oldHost} to https://newcitragrosir.my.id/$1 with 308`,
      );
    }
    assert.equal(
      vercelCfg.rewrites.some((r) => r.source === '/kebijakan-privasi' && r.destination === '/kebijakan-privasi.html'),
      true,
      'vercel.json must rewrite /kebijakan-privasi to /kebijakan-privasi.html',
    );
    assert.equal(
      vercelCfg.rewrites.some((r) => r.source === '/kebijakan-privasi/' && r.destination === '/kebijakan-privasi.html'),
      true,
      'vercel.json must rewrite /kebijakan-privasi/ to /kebijakan-privasi.html',
    );

    // Task G2: /llms.txt, /llms-full.txt, markdown discovery link & no public pricing
    assert.match(html, /<link rel="alternate" type="text\/markdown" href="https:\/\/newcitragrosir\.my\.id\/llms-full\.txt"/);
    assert.doesNotMatch(privacyHtml, /rel="alternate" type="text\/markdown"/);
    assert.match(robotsTxt, /Allow: \/llms\.txt/);
    assert.match(robotsTxt, /Allow: \/llms-full\.txt/);

    const llmsTxt = fs.readFileSync(path.join(tmpOut, 'llms.txt'), 'utf8');
    assert.match(llmsTxt, /^# Citra Grosir\n\n>/);
    assert.match(llmsTxt, /1 lusin \(12 pcs\)/i);
    assert.match(llmsTxt, /\+62 812-3234-2785/);
    for (const cat of ['Bra Wanita', 'Celana Dalam Pria', 'Celana Dalam Wanita', 'Kaos Kaki', 'Handuk', 'Sarung Tangan']) {
      assert.equal(llmsTxt.includes(cat), true, `llms.txt must list category ${cat}`);
    }
    assert.match(llmsTxt, /70\.000\+/);
    assert.match(llmsTxt, /2\.000\+/);
    assert.match(llmsTxt, /40\.000\+/);
    assert.match(llmsTxt, /5 langkah kulakan/);
    assert.match(llmsTxt, /https:\/\/newcitragrosir\.my\.id\//);
    assert.match(llmsTxt, /https:\/\/newcitragrosir\.my\.id\/llms-full\.txt/);
    assert.match(llmsTxt, /https:\/\/newcitragrosir\.my\.id\/kebijakan-privasi\//);
    assert.doesNotMatch(llmsTxt, /\bRp\.?\s*\d/i, 'llms.txt must never expose public Rupiah pricing');

    const llmsFullTxt = fs.readFileSync(path.join(tmpOut, 'llms-full.txt'), 'utf8');
    assert.match(llmsFullTxt, /^# Citra Grosir/);
    assert.match(llmsFullTxt, /## 5\. Lima Langkah Mudah Kulakan Grosir/);
    assert.match(llmsFullTxt, /4\. \*\*Pembayaran:\*\*/);
    assert.match(llmsFullTxt, /https:\/\/newcitragrosir\.my\.id\//);
    for (const label of ['46,5 Lusin — Denpasar', '36,5 Lusin — Denpasar', '10 Lusin — Denpasar']) {
      assert.equal(llmsFullTxt.includes(label), true, `llms-full.txt must include verified shipment summary for ${label}`);
    }
    const ld = JSON.parse(html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1]);
    const faqNode = ld['@graph'].find((n) => n['@type'] === 'FAQPage');
    assert.equal(faqNode.mainEntity.length, 7);
    for (const qa of faqNode.mainEntity) {
      assert.equal(llmsFullTxt.includes(qa.name), true, `llms-full.txt must include FAQ question: ${qa.name}`);
      assert.equal(llmsFullTxt.includes(qa.acceptedAnswer.text), true, `llms-full.txt must include synced FAQ answer for: ${qa.name}`);
    }
    assert.doesNotMatch(llmsFullTxt, /\bRp\.?\s*\d/i, 'llms-full.txt must never expose public Rupiah pricing');

    // Task G3: OG 1200x630 banner, JSON-LD @graph freshness/connectivity, and 28/28 exact keywords
    assert.match(html, /<meta property="og:image" content="https:\/\/newcitragrosir\.my\.id\/assets\/images\/og-citra-grosir-1200x630\.jpg">/);
    assert.match(html, /<meta property="og:image:width" content="1200">/);
    assert.match(html, /<meta property="og:image:height" content="630">/);
    assert.match(html, /<meta property="og:image:alt" content="[^"]+">/);
    assert.match(html, /<meta name="twitter:image" content="https:\/\/newcitragrosir\.my\.id\/assets\/images\/og-citra-grosir-1200x630\.jpg">/);

    const ogBuf = fs.readFileSync(path.join(tmpOut, 'assets/images/og-citra-grosir-1200x630.jpg'));
    assert.equal(ogBuf[0] === 0xff && ogBuf[1] === 0xd8, true, 'OG banner must be a valid JPEG');
    assert.equal(ogBuf.length > 15000 && ogBuf.length < 102400, true, `OG banner must be 15..100 KB, got ${ogBuf.length} bytes`);
    let ogW = 0;
    let ogH = 0;
    for (let pos = 2; pos < ogBuf.length - 9; ) {
      if (ogBuf[pos] !== 0xff) {
        pos += 1;
        continue;
      }
      const marker = ogBuf[pos + 1];
      if (marker === 0xc0 || marker === 0xc1 || marker === 0xc2) {
        ogH = ogBuf.readUInt16BE(pos + 5);
        ogW = ogBuf.readUInt16BE(pos + 7);
        break;
      }
      if (marker === 0xd8 || marker === 0xd9 || (marker >= 0xd0 && marker <= 0xd7)) {
        pos += 2;
      } else {
        pos += 2 + ogBuf.readUInt16BE(pos + 2);
      }
    }
    assert.equal(ogW, 1200, `OG banner width must be 1200px, got ${ogW}`);
    assert.equal(ogH, 630, `OG banner height must be 630px, got ${ogH}`);

    const orgNode = ld['@graph'].find((n) => Array.isArray(n['@type']) && n['@type'].includes('WholesaleStore'));
    const webPageNode = ld['@graph'].find((n) => n['@type'] === 'WebPage');
    assert.equal(orgNode.image, 'https://newcitragrosir.my.id/assets/images/gudang-stok.webp');
    assert.equal(webPageNode.dateModified, '2026-12-19');
    assert.equal(webPageNode.primaryImageOfPage?.url, 'https://newcitragrosir.my.id/assets/images/og-citra-grosir-1200x630.jpg');
    assert.equal(
      Array.isArray(webPageNode.hasPart) &&
        webPageNode.hasPart.some((p) => p['@id'] === 'https://newcitragrosir.my.id/#faq'),
      true,
      'WebPage.hasPart must reference #faq',
    );
    assert.equal(faqNode.isPartOf?.['@id'], 'https://newcitragrosir.my.id/#webpage');
    assert.doesNotMatch(JSON.stringify(ld), /"Review"|"AggregateRating"/);

    const mainHtml = html.match(/<main[\s\S]*?<\/main>/)?.[0] || '';
    const visibleLower = mainHtml
      .replace(/<svg[\s\S]*?<\/svg>/gi, ' ')
      .replace(/<[^>]+>/g, ' ')
      .replace(/&amp;/g, '&')
      .replace(/\s+/g, ' ')
      .trim()
      .toLowerCase();
    const all28Keywords = [
      'supplier pakaian dalam', 'grosir pakaian dalam', 'distributor pakaian dalam', 'kulakan pakaian dalam',
      'pusat grosir pakaian dalam', 'grosir baju dalam', 'grosir daleman', 'supplier underwear',
      'grosir kaos kaki', 'distributor kaos kaki', 'supplier kaos kaki', 'kaos kaki grosir',
      'kulakan kaos kaki', 'toko grosir kaos kaki', 'tempat grosir kaos kaki', 'supplier kaos kaki untuk reseller',
      'supplier kaos kaki surabaya', 'grosir pakaian dalam surabaya', 'distributor pakaian dalam surabaya',
      'grosir celana dalam', 'grosir celana dalam pria', 'grosir celana dalam wanita',
      'grosir bra', 'grosir bh', 'grosir handuk', 'supplier handuk', 'distributor handuk', 'grosir sarung tangan',
    ];
    const missingKeywords = all28Keywords.filter((k) => !visibleLower.includes(k));
    assert.deepEqual(missingKeywords, [], 'All 28 target keywords must appear in visible <main> copy');
  } finally {
    fs.rmSync(tmpOut, { recursive: true, force: true });
  }
});

test('end-to-end Vercel Functions /handoff -> /handoffs -> /reconcile match Code.gs contract', async () => {
  const store = createMockBlobStore();
  let clock = 1797570000; // 2026 WIB
  const deps = {
    getStore: () => store,
    now: () => clock,
    env: TEST_ENV,
  };

  const handoff = createHandoffHandler(deps);
  const handoffs = createHandoffsHandler(deps);
  const reconcile = createReconcileHandler(deps);

  const browserToken = 'a'.repeat(64);

  // 1. First handoff behind Vercel proxy headers (x-forwarded-proto/host + x-real-ip)
  const req1 = new Request('http://internal.vercel.local/api/handoff', {
    method: 'POST',
    headers: {
      origin: 'https://lp-citra-grosir.vercel.app',
      'x-forwarded-proto': 'https',
      'x-forwarded-host': 'lp-citra-grosir.vercel.app',
      'x-real-ip': '203.0.113.10',
      'content-type': 'application/json',
    },
    body: JSON.stringify({
      request_id: '11111111-1111-4111-8111-111111111111',
      token: browserToken,
      cta_context: 'final_cta',
      landing_path: '/supplier-pakaian-dalam/',
      consent: { storage: true, advertising: true, version: 'draft-1' },
      click: { gclid: 'EAIaIQobChMI_test_click_1', gbraid: '', wbraid: '' },
    }),
  });
  const res1 = await handoff(req1);
  assert.equal(res1.status, 200);
  assert.equal(res1.headers.get('cache-control'), 'private, no-store, max-age=0');
  const body1 = await res1.json();
  assert.equal(body1.reference_code, 'CG-GA260001');
  assert.match(body1.wa_url, /^https:\/\/wa\.me\/6281232342785\?text=/);

  // 2. Second handoff within 24h reuses CG-GA260001 while creating separate event #2
  clock += 600;
  const req2 = new Request('https://lp-citra-grosir.vercel.app/wp-json/citra-handoff/v1/handoff', {
    method: 'POST',
    headers: {
      origin: 'https://lp-citra-grosir.vercel.app',
      'x-real-ip': '203.0.113.10',
      'content-type': 'application/json',
    },
    body: JSON.stringify({
      request_id: '22222222-2222-4222-8222-222222222222',
      token: browserToken,
      cta_context: 'sticky',
      landing_path: '/supplier-pakaian-dalam/',
      consent: { storage: true, advertising: true, version: 'draft-1' },
      click: { gclid: '', gbraid: '', wbraid: '' },
    }),
  });
  const res2 = await handoff(req2);
  assert.equal(res2.status, 200);
  const body2 = await res2.json();
  assert.equal(body2.reference_code, 'CG-GA260001');

  // 3. Concurrent handoffs from distinct visitors never collide sequence numbers
  const parallelReqs = Array.from({ length: 5 }, (_, idx) =>
    handoff(
      new Request('https://lp-citra-grosir.vercel.app/wp-json/citra-handoff/v1/handoff', {
        method: 'POST',
        headers: {
          origin: 'https://lp-citra-grosir.vercel.app',
          'x-real-ip': `203.0.113.${20 + idx}`,
          'content-type': 'application/json',
        },
        body: JSON.stringify({
          request_id: `${String(idx + 3).repeat(8)}-1111-4111-8111-111111111111`,
          token: String(idx + 1).repeat(64),
          cta_context: 'category',
          landing_path: '/supplier-pakaian-dalam/',
          consent: { storage: true, advertising: false, version: 'draft-1' },
          click: { gclid: '', gbraid: '', wbraid: '' },
        }),
      }),
    ).then((r) => r.json()),
  );
  const parallelBodies = await Promise.all(parallelReqs);
  const codes = new Set(parallelBodies.map((b) => b.reference_code));
  assert.equal(codes.size, 5);

  // 4. GET /handoffs validates inside real Apps Script cgValidateBatch_
  const syncRes = await handoffs(
    new Request('https://lp-citra-grosir.vercel.app/wp-json/citra-handoff/v1/handoffs?after_change_id=0&limit=100', {
      method: 'GET',
      headers: { authorization: `Bearer ${TEST_ENV.CGS_SYNC_SECRET}` },
    }),
  );
  assert.equal(syncRes.status, 200);
  const syncJson = await syncRes.json();
  assert.equal(syncJson.data.length, 7);
  assert.equal(syncJson.last_change_id, 7);

  const gas = loadAppsScriptHelpers();
  const validatedRows = gas.cgValidateBatch_(JSON.parse(JSON.stringify(syncJson)), 0);
  assert.equal(validatedRows.length, 7);

  // 5. POST /reconcile matches latest eligible ad click and validates with Code.gs cgAttribution_
  clock += 3600;
  const paidIso = new Date((clock - 60) * 1000).toISOString().replace('.000Z', 'Z');
  const recRes = await reconcile(
    new Request('https://lp-citra-grosir.vercel.app/wp-json/citra-handoff/v1/reconcile', {
      method: 'POST',
      headers: {
        authorization: `Bearer ${TEST_ENV.CGS_SYNC_SECRET}`,
        'content-type': 'application/json',
      },
      body: JSON.stringify({
        purchases: [{ key: 2, reference_code: 'CG-GA260001', paid_at: paidIso }],
      }),
    }),
  );
  assert.equal(recRes.status, 200);
  const recJson = await recRes.json();
  assert.equal(recJson.data[0].status, 'matched');
  assert.equal(recJson.data[0].gclid, 'EAIaIQobChMI_test_click_1');
  const attr = gas.cgAttribution_(
    { valid: true, reference: 'CG-GA260001', paid: new Date(paidIso) },
    JSON.parse(JSON.stringify(recJson.data[0])),
    { verified: true, windowDays: 30, ageDays: 90 },
    clock * 1000,
  );
  assert.equal(attr.tracking, 'Terlacak');
  assert.equal(attr.match.gclid, 'EAIaIQobChMI_test_click_1');
});

test('POST /handoff persists durably before returning 200 without waitUntil (same-region iad1 latency)', async () => {
  const store = createMockBlobStore({ getMs: 30, putMs: 50 });
  const handoff = createHandoffHandler({
    getStore: () => store,
    now: () => 1797580000,
    env: TEST_ENV,
  });
  const handoffs = createHandoffsHandler({
    getStore: () => store,
    now: () => 1797580000,
    env: TEST_ENV,
  });

  const t0 = performance.now();
  const res = await handoff(
    new Request('https://lp-citra-grosir.vercel.app/wp-json/citra-handoff/v1/handoff', {
      method: 'POST',
      headers: {
        origin: 'https://lp-citra-grosir.vercel.app',
        'x-real-ip': '203.0.113.77',
        'content-type': 'application/json',
      },
      body: JSON.stringify({
        request_id: '77777777-7777-4777-8777-777777777777',
        token: 'f'.repeat(64),
        cta_context: 'final_cta',
        landing_path: '/supplier-pakaian-dalam/',
        consent: { storage: true, advertising: true, version: 'draft-1' },
        click: { gclid: 'EAIaIQobChMI_fast_click', gbraid: '', wbraid: '' },
      }),
    }),
  );
  const elapsedMs = performance.now() - t0;

  assert.equal(res.status, 200);
  const body = await res.json();
  assert.equal(body.reference_code, 'CG-GA260001');
  assert.match(decodeURIComponent(body.wa_url), /Kode Referensi: CG-GA260001/);
  assert.ok(elapsedMs < 800, `Expected synchronous POST /handoff < 800ms, got ${Math.round(elapsedMs)}ms`);

  // Must be immediately visible in GET /handoffs with zero background waitUntil flush
  const syncRes = await handoffs(
    new Request('https://lp-citra-grosir.vercel.app/wp-json/citra-handoff/v1/handoffs?after_change_id=0&limit=10', {
      method: 'GET',
      headers: { authorization: `Bearer ${TEST_ENV.CGS_SYNC_SECRET}` },
    }),
  );
  const syncBody = await syncRes.json();
  assert.equal(syncBody.data.length, 1);
  assert.equal(syncBody.data[0].reference_code, 'CG-GA260001');
  assert.equal(syncBody.data[0].gclid, 'EAIaIQobChMI_fast_click');
});

test('Task P2: POST /handoff fails with 503 on Blob write error, shares 1 code for parallel same-token clicks, enforces parallel rate limit, and requires >=32-char salt', async () => {
  // 1. Blob write failure on ref/ or evt/ must return 503 (never leak orphan CG-GA code)
  const baseStore = createMockBlobStore();
  const failingStore = {
    ...baseStore,
    async setJSON(key, value, opts) {
      if (key.startsWith('evt/')) {
        throw new Error('simulated_blob_write_failure');
      }
      return baseStore.setJSON(key, value, opts);
    },
  };
  const failingHandoff = createHandoffHandler({
    getStore: () => failingStore,
    now: () => 1797580000,
    env: TEST_ENV,
  });
  const failRes = await failingHandoff(
    new Request('https://lp-citra-grosir.vercel.app/wp-json/citra-handoff/v1/handoff', {
      method: 'POST',
      headers: {
        origin: 'https://lp-citra-grosir.vercel.app',
        'x-real-ip': '203.0.113.1',
        'content-type': 'application/json',
      },
      body: JSON.stringify({
        request_id: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
        token: 'a'.repeat(64),
        cta_context: 'final_cta',
        landing_path: '/supplier-pakaian-dalam/',
        consent: { storage: true, advertising: true, version: 'draft-1' },
        click: { gclid: 'gclid_fail', gbraid: '', wbraid: '' },
      }),
    }),
  );
  assert.equal(failRes.status, 503);
  const failJson = await failRes.json();
  assert.equal(failJson.reference_code, undefined);

  // 2. Concurrent clicks with the SAME brand-new browser token MUST share exactly 1 CG-GA code
  const sharedTokenStore = createMockBlobStore();
  const sharedHandoff = createHandoffHandler({
    getStore: () => sharedTokenStore,
    now: () => 1797580000,
    env: TEST_ENV,
  });
  const sharedHandoffs = createHandoffsHandler({
    getStore: () => sharedTokenStore,
    now: () => 1797580000,
    env: TEST_ENV,
  });
  const sameToken = 'b'.repeat(64);
  const sameTokenBodies = await Promise.all(
    Array.from({ length: 5 }, (_, idx) =>
      sharedHandoff(
        new Request('https://lp-citra-grosir.vercel.app/wp-json/citra-handoff/v1/handoff', {
          method: 'POST',
          headers: {
            origin: 'https://lp-citra-grosir.vercel.app',
            'x-real-ip': '203.0.113.55',
            'content-type': 'application/json',
          },
          body: JSON.stringify({
            request_id: `bbbbbbb${idx}-bbbb-4bbb-8bbb-bbbbbbbbbbbb`,
            token: sameToken,
            cta_context: 'header',
            landing_path: '/supplier-pakaian-dalam/',
            consent: { storage: true, advertising: true, version: 'draft-1' },
            click: { gclid: 'gclid_same_tok', gbraid: '', wbraid: '' },
          }),
        }),
      ).then((r) => r.json()),
    ),
  );
  assert.deepEqual(new Set(sameTokenBodies.map((b) => b.reference_code)), new Set(['CG-GA260001']));
  const sharedSync = await (
    await sharedHandoffs(
      new Request('https://lp-citra-grosir.vercel.app/wp-json/citra-handoff/v1/handoffs?after_change_id=0&limit=10', {
        method: 'GET',
        headers: { authorization: `Bearer ${TEST_ENV.CGS_SYNC_SECRET}` },
      }),
    )
  ).json();
  assert.equal(sharedSync.data.length, 5);
  assert.equal(sharedSync.last_change_id, 5);

  // 3. Parallel burst of 65 requests from one IP enforces 60 x 200 and 5 x 429
  const burstStore = createMockBlobStore();
  const burstHandoff = createHandoffHandler({
    getStore: () => burstStore,
    now: () => 1797580000,
    env: TEST_ENV,
  });
  const statuses = await Promise.all(
    Array.from({ length: 65 }, (_, idx) =>
      burstHandoff(
        new Request('https://lp-citra-grosir.vercel.app/wp-json/citra-handoff/v1/handoff', {
          method: 'POST',
          headers: {
            origin: 'https://lp-citra-grosir.vercel.app',
            'x-real-ip': '203.0.113.99',
            'content-type': 'application/json',
          },
          body: JSON.stringify({
            request_id: `cccccccc-cccc-4ccc-8ccc-${String(idx).padStart(12, '0')}`,
            token: idx.toString(16).padStart(64, 'c'),
            cta_context: 'final_cta',
            landing_path: '/supplier-pakaian-dalam/',
            consent: { storage: false, advertising: false, version: 'draft-1' },
            click: { gclid: '', gbraid: '', wbraid: '' },
          }),
        }),
      ).then((r) => r.status),
    ),
  );
  assert.equal(statuses.filter((s) => s === 200).length, 60);
  assert.equal(statuses.filter((s) => s === 429).length, 5);

  // 4. Short salt (< 32 chars) must fail safe with 503 matching verifySyncSecret min length
  const shortSaltHandoff = createHandoffHandler({
    getStore: () => createMockBlobStore(),
    now: () => 1797580000,
    env: { ...TEST_ENV, CGS_AUTH_SALT: 'short-16-char-xx' },
  });
  const shortSaltRes = await shortSaltHandoff(
    new Request('https://lp-citra-grosir.vercel.app/wp-json/citra-handoff/v1/handoff', {
      method: 'POST',
      headers: {
        origin: 'https://lp-citra-grosir.vercel.app',
        'x-real-ip': '203.0.113.88',
        'content-type': 'application/json',
      },
      body: JSON.stringify({
        request_id: 'dddddddd-dddd-4ddd-8ddd-dddddddddddd',
        token: '',
        cta_context: 'final_cta',
        landing_path: '/supplier-pakaian-dalam/',
        consent: { storage: false, advertising: false, version: 'draft-1' },
        click: { gclid: '', gbraid: '', wbraid: '' },
      }),
    }),
  );
  assert.equal(shortSaltRes.status, 503);
});

test('buildSite preserves AGENTS.md image priority rules from source and copies optional assets/images/', async () => {
  const tmpOut = fs.mkdtempSync(path.join(os.tmpdir(), 'cgs-vercel-img-policy-'));
  try {
    await buildSite({ outDir: tmpOut });
    const builtHtml = fs.readFileSync(path.join(tmpOut, 'index.html'), 'utf8');

    const heroBlock = builtHtml.match(/<div class="cgs-hero-frame">([\s\S]*?)<\/div>/)?.[1] || '';
    const heroImgs = heroBlock.match(/<img\b[^>]*>/gi) || [];
    assert.equal(heroImgs.length, 1);
    assert.match(heroImgs[0], /\bfetchpriority="high"/);
    assert.doesNotMatch(heroImgs[0], /\bloading="lazy"/);

    const lazyBlocks = Array.from(
      builtHtml.matchAll(/<div class="(?:cgs-product-media|cgs-about-media|cgs-proof-preview)">([\s\S]*?)<\/div>/g),
    ).map((m) => m[1]);
    assert.equal(lazyBlocks.length, 10, 'Expected 6 product + 1 about + 3 proof image frames');
    for (const block of lazyBlocks) {
      const imgs = block.match(/<img\b[^>]*>/gi) || [];
      assert.equal(imgs.length, 1);
      assert.match(imgs[0], /\bloading="lazy"/);
      assert.doesNotMatch(imgs[0], /\bfetchpriority="high"/);
    }

    const modalImg = builtHtml.match(/<img[^>]*data-cgs-proof-img[^>]*>/)?.[0] || '';
    assert.match(modalImg, /\bfetchpriority="low"/);
    assert.equal(fs.existsSync(path.join(tmpOut, 'assets/images/hero-1000.webp')), true);
  } finally {
    fs.rmSync(tmpOut, { recursive: true, force: true });
  }
});

test('Task G4: buildSite enforces AEO 40-60w FAQ sync, OfferCatalog DOM sync, and 1-click custom-domain index cutover', async () => {
  const tmpOut = fs.mkdtempSync(path.join(os.tmpdir(), 'cgs-vercel-g4-cutover-'));
  try {
    const res = await buildSite({
      outDir: tmpOut,
      env: {
        CGS_SITE_URL: 'https://citragrosir.com',
        VERCEL_PROJECT_PRODUCTION_URL: 'lp-citra-grosir.vercel.app',
        CGS_ROBOTS: 'index',
        CGS_CONSENT_MODE: 'standalone',
        CGS_BUILD_DATE: '2026-12-19',
      },
    });
    assert.equal(res.origin, 'https://citragrosir.com');
    assert.equal(res.robots, 'index, follow, max-snippet:-1, max-image-preview:large, max-video-preview:-1');

    const files = {
      indexHtml: fs.readFileSync(path.join(tmpOut, 'index.html'), 'utf8'),
      privacyHtml: fs.readFileSync(path.join(tmpOut, 'kebijakan-privasi.html'), 'utf8'),
      robotsTxt: fs.readFileSync(path.join(tmpOut, 'robots.txt'), 'utf8'),
      sitemapXml: fs.readFileSync(path.join(tmpOut, 'sitemap.xml'), 'utf8'),
      llmsTxt: fs.readFileSync(path.join(tmpOut, 'llms.txt'), 'utf8'),
      llmsFullTxt: fs.readFileSync(path.join(tmpOut, 'llms-full.txt'), 'utf8'),
    };

    const indexMeta = '<meta name="robots" content="index, follow, max-snippet:-1, max-image-preview:large, max-video-preview:-1">';
    assert.equal(files.indexHtml.includes(indexMeta), true);
    assert.equal(files.privacyHtml.includes(indexMeta), true);
    for (const [name, content] of Object.entries(files)) {
      assert.doesNotMatch(content, /vercel\.app/i, `${name} must have zero leftover .vercel.app URLs on custom domain`);
    }

    const title = files.indexHtml.match(/<title>([\s\S]*?)<\/title>/)?.[1]?.replace(/&amp;/g, '&') || '';
    const desc = files.indexHtml.match(/<meta name="description" content="([^"]*)"/)?.[1]?.replace(/&amp;/g, '&') || '';
    assert.equal(title.length >= 50 && title.length <= 60, true, `Title length must be 50..60 chars, got ${title.length}`);
    assert.equal(desc.length >= 150 && desc.length <= 160, true, `Meta description length must be 150..160 chars, got ${desc.length}`);
    assert.equal((files.indexHtml.match(/<h1\b/gi) || []).length, 1, 'Landing page must have exactly one <h1>');

    const ld = JSON.parse(files.indexHtml.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1]);
    const faqNode = ld['@graph'].find((n) => n['@type'] === 'FAQPage');
    const catalogNode = ld['@graph'].find((n) => n['@type'] === 'OfferCatalog');

    const domAnswers = Array.from(files.indexHtml.matchAll(/<div class="cgs-answer">\s*<p>([\s\S]*?)<\/p>/g)).map((m) =>
      m[1].replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim(),
    );
    assert.equal(domAnswers.length, 7);
    assert.equal(faqNode.mainEntity.length, 7);
    for (let i = 0; i < 7; i += 1) {
      const words = domAnswers[i].split(/\s+/).length;
      assert.equal(words >= 40 && words <= 60, true, `FAQ #${i + 1} must be 40..60 words for AEO extraction, got ${words}`);
      assert.equal(domAnswers[i], faqNode.mainEntity[i].acceptedAnswer.text, `FAQ #${i + 1} DOM must match FAQPage JSON-LD 100%`);
    }

    const domDescs = Array.from(files.indexHtml.matchAll(/<p class="cgs-product-desc">([\s\S]*?)<\/p>/g)).map((m) =>
      m[1].replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim(),
    );
    assert.equal(domDescs.length, 6);
    assert.equal(catalogNode.itemListElement.length, 6);
    for (let i = 0; i < 6; i += 1) {
      assert.equal(domDescs[i], catalogNode.itemListElement[i].description, `Category #${i + 1} DOM must match OfferCatalog JSON-LD 100%`);
    }
  } finally {
    fs.rmSync(tmpOut, { recursive: true, force: true });
  }
});

test('Task P1: vercel/ runtime and build code has zero dependencies on netlify/', () => {
  const dirs = ['vercel/scripts', 'vercel/api', 'vercel/lib'];
  for (const relDir of dirs) {
    const absDir = path.join(REPO_ROOT, relDir);
    for (const file of fs.readdirSync(absDir)) {
      if (!file.endsWith('.mjs')) continue;
      const content = fs.readFileSync(path.join(absDir, file), 'utf8');
      assert.doesNotMatch(content, /\.\.\/netlify\b|@netlify\//, `${relDir}/${file} must not depend on netlify/`);
    }
  }
});

test('Task P4: llms-full.txt derives sections from <main> and compressed WebPs stay lightweight', async () => {
  const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'cgs-vercel-p4-'));
  try {
    const mutatedHtml = fs
      .readFileSync(path.join(REPO_ROOT, 'vercel/src/index.html'), 'utf8')
      .replace('<strong>70.000+</strong>', '<strong>75.000+</strong>')
      .replace('46,5 Lusin — Denpasar', '46,5 Lusin — Malang')
      .replace('Kualitas Produk', 'Kualitas Terkurasi');
    const srcHtmlPath = path.join(tmpRoot, 'index.html');
    const outDir = path.join(tmpRoot, 'dist');
    fs.writeFileSync(srcHtmlPath, mutatedHtml, 'utf8');

    await buildSite({ srcHtmlPath, outDir, env: { CGS_BUILD_DATE: '2026-12-21' } });
    const full = fs.readFileSync(path.join(outDir, 'llms-full.txt'), 'utf8');
    assert.match(full, /\*\*75\.000\+\*\* Produk Terjual/);
    assert.match(full, /- \*\*Kualitas Terkurasi:\*\*/);
    assert.match(full, /46,5 Lusin — Malang/);
    assert.doesNotMatch(full, /46,5 Lusin — Denpasar/);
    assert.match(full, /Contoh: Katalog grosir Bra Wanita La Paris 5588 di Citra Grosir\./);
    assert.doesNotMatch(full, /\bRp\.?\s*\d/i);

    const imgDir = path.join(REPO_ROOT, 'vercel/src/assets/images');
    const total3 =
      fs.statSync(path.join(imgDir, 'gudang-stok.webp')).size +
      fs.statSync(path.join(imgDir, 'produk-sarung-tangan.webp')).size +
      fs.statSync(path.join(imgDir, 'produk-handuk.webp')).size;
    assert.ok(total3 < 195000, `Expected 3 compressed WebPs < 195 KB, got ${total3} bytes`);
  } finally {
    fs.rmSync(tmpRoot, { recursive: true, force: true });
  }
});

test('Task S1: vercel.json sets strict CSP & security headers and built HTML has zero inline script/style', async () => {
  const vercelCfg = JSON.parse(fs.readFileSync(path.join(REPO_ROOT, 'vercel/vercel.json'), 'utf8'));
  const globalRule = vercelCfg.headers.find((h) => h.source === '/(.*)');
  assert.ok(globalRule, 'vercel.json must define global /(.*) security headers');
  const headerMap = Object.fromEntries(globalRule.headers.map((h) => [h.key.toLowerCase(), h.value]));

  assert.equal(headerMap['x-content-type-options'], 'nosniff');
  assert.equal(headerMap['x-frame-options'], 'DENY');
  assert.equal(headerMap['referrer-policy'], 'strict-origin-when-cross-origin');
  assert.equal(headerMap['permissions-policy'], 'camera=(), microphone=(), geolocation=()');

  const csp = headerMap['content-security-policy'] || '';
  for (const directive of [
    "default-src 'self'",
    "script-src 'self'",
    "style-src 'self'",
    "img-src 'self' data:",
    "font-src 'self'",
    "connect-src 'self'",
    "frame-ancestors 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "object-src 'none'",
    'upgrade-insecure-requests',
  ]) {
    assert.equal(csp.includes(directive), true, `CSP must include directive: ${directive}`);
  }
  assert.doesNotMatch(csp, /'unsafe-inline'|'unsafe-eval'/i, 'CSP must not allow unsafe-inline or unsafe-eval');

  const tmpOut = fs.mkdtempSync(path.join(os.tmpdir(), 'cgs-vercel-s1-'));
  try {
    await buildSite({
      outDir: tmpOut,
      env: { CGS_SITE_URL: 'https://newcitragrosir.my.id', CGS_CONSENT_MODE: 'external' },
    });

    for (const fileName of ['index.html', 'kebijakan-privasi.html']) {
      const html = fs.readFileSync(path.join(tmpOut, fileName), 'utf8');
      assert.doesNotMatch(html, /<style\b/i, `${fileName} must not contain inline <style> blocks`);
      assert.doesNotMatch(html, /\sstyle=/i, `${fileName} must not contain inline style= attributes`);
      assert.doesNotMatch(html, /\son[a-z]+=/i, `${fileName} must not contain inline event handlers`);

      const inlineScripts = Array.from(html.matchAll(/<script\b([^>]*)>/gi)).filter(
        (m) => !/\bsrc=/i.test(m[1]),
      );
      for (const m of inlineScripts) {
        assert.match(
          m[1],
          /\btype="application\/(?:ld\+)?json"/i,
          `${fileName} contains executable inline <script>: <script${m[1]}>`,
        );
      }
    }

    const indexHtml = fs.readFileSync(path.join(tmpOut, 'index.html'), 'utf8');
    const cfgMatch = indexHtml.match(/<script id="cgs-config" type="application\/json">([\s\S]*?)<\/script>/i);
    assert.ok(cfgMatch, 'index.html must embed non-executable <script id="cgs-config" type="application/json">');
    const cfg = JSON.parse(cfgMatch[1]);
    assert.equal(cfg.consentMode, 'external', 'buildSite must rewrite consentMode inside #cgs-config JSON');
    assert.equal(cfg.endpoint, '/wp-json/citra-handoff/v1/handoff');
  } finally {
    fs.rmSync(tmpOut, { recursive: true, force: true });
  }
});

test('Task S3: POST /handoff enforces Turnstile fail-closed before Blob writes when TURNSTILE_SECRET is set', async () => {
  const { verifyTurnstileToken } = await import('../lib/turnstile.mjs');

  const tsEnv = {
    ...TEST_ENV,
    TURNSTILE_SECRET: '0x4AAAAAA_fake_test_secret_value_123456',
    TURNSTILE_HOSTNAMES: 'newcitragrosir.my.id',
  };

  let blobWrites = 0;
  const baseStore = createMockBlobStore();
  const countingStore = {
    ...baseStore,
    async setJSON(key, val, opts) {
      blobWrites += 1;
      return baseStore.setJSON(key, val, opts);
    },
  };

  const makeReq = (turnstileToken) =>
    new Request('https://newcitragrosir.my.id/wp-json/citra-handoff/v1/handoff', {
      method: 'POST',
      headers: {
        origin: 'https://newcitragrosir.my.id',
        'x-real-ip': '203.0.113.42',
        'content-type': 'application/json',
      },
      body: JSON.stringify({
        request_id: 'eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee',
        token: '',
        cta_context: 'final_cta',
        landing_path: '/supplier-pakaian-dalam/',
        consent: { storage: false, advertising: false, version: 'draft-1' },
        click: { gclid: '', gbraid: '', wbraid: '' },
        ...(turnstileToken !== undefined ? { turnstile_token: turnstileToken } : {}),
      }),
    });

  // 1. Missing, whitespace-only token -> 403, 0 fetches, 0 Blob writes; explicit null -> 400
  let fetchCalls = 0;
  const noTokHandler = createHandoffHandler({
    getStore: () => countingStore,
    env: tsEnv,
    now: () => 1797580000,
    verifyTurnstile: (args) =>
      verifyTurnstileToken({
        ...args,
        fetchImpl: async () => {
          fetchCalls += 1;
          throw new Error('should_not_fetch_empty_token');
        },
      }),
  });
  assert.equal((await noTokHandler(makeReq(''))).status, 403);
  assert.equal((await noTokHandler(makeReq('   '))).status, 403);
  assert.equal((await noTokHandler(makeReq(null))).status, 400);
  assert.equal(fetchCalls, 0);
  assert.equal(blobWrites, 0);

  // 2. Empty or loopback-only production TURNSTILE_HOSTNAMES -> fail-closed 403, 0 Blob writes
  for (const hostEnv of [
    { TURNSTILE_HOSTNAMES: '' },
    { VERCEL_ENV: 'production', TURNSTILE_HOSTNAMES: 'LOCALHOST,localhost.,127.0.0.1,::1,[::1]' },
  ]) {
    const noHostHandler = createHandoffHandler({
      getStore: () => countingStore,
      env: { ...tsEnv, ...hostEnv },
      now: () => 1797580000,
      verifyTurnstile: (args) =>
        verifyTurnstileToken({
          ...args,
          fetchImpl: async () => new Response(JSON.stringify({ success: true, action: 'wa_handoff', hostname: 'localhost' })),
        }),
    });
    assert.equal((await noHostHandler(makeReq('valid-tok'))).status, 403);
    assert.equal(blobWrites, 0);
  }

  // 2b. Mixed-case TURNSTILE_HOSTNAMES matches lowercase result.hostname
  const mixedHostOk = createHandoffHandler({
    getStore: () => createMockBlobStore(),
    env: { ...tsEnv, VERCEL_ENV: 'production', TURNSTILE_HOSTNAMES: 'NewCitraGrosir.my.id' },
    now: () => 1797580000,
    verifyTurnstile: (args) =>
      verifyTurnstileToken({
        ...args,
        fetchImpl: async () => new Response(JSON.stringify({ success: true, action: 'wa_handoff', hostname: 'newcitragrosir.my.id' })),
      }),
  });
  assert.equal((await mixedHostOk(makeReq('tok-mixed'))).status, 200);

  // 3. Mismatched action or hostname -> 403, 0 Blob writes
  for (const badResult of [
    { success: true, action: 'wrong_action', hostname: 'newcitragrosir.my.id' },
    { success: true, action: 'wa_handoff', hostname: 'evil.example' },
    { success: false, 'error-codes': ['timeout-or-duplicate'] },
  ]) {
    const h = createHandoffHandler({
      getStore: () => countingStore,
      env: tsEnv,
      now: () => 1797580000,
      verifyTurnstile: (args) =>
        verifyTurnstileToken({
          ...args,
          fetchImpl: async () => new Response(JSON.stringify(badResult), { status: 200 }),
        }),
    });
    assert.equal((await h(makeReq('tok-bad'))).status, 403);
    assert.equal(blobWrites, 0);
  }

  // 4. Siteverify HTTP 500 or network error -> fail-closed 403, 0 Blob writes
  for (const failingFetch of [
    async () => new Response('upstream error', { status: 500 }),
    async () => {
      throw new Error('network_down');
    },
  ]) {
    const h = createHandoffHandler({
      getStore: () => countingStore,
      env: tsEnv,
      now: () => 1797580000,
      verifyTurnstile: (args) => verifyTurnstileToken({ ...args, fetchImpl: failingFetch }),
    });
    assert.equal((await h(makeReq('tok-err'))).status, 403);
    assert.equal(blobWrites, 0);
  }

  // 5. Valid token + action + hostname -> 200, posts expected form params, writes CG-GA code
  let sentUrl = '';
  let sentBody = '';
  const okHandler = createHandoffHandler({
    getStore: () => countingStore,
    env: tsEnv,
    now: () => 1797580000,
    verifyTurnstile: (args) =>
      verifyTurnstileToken({
        ...args,
        fetchImpl: async (url, init) => {
          sentUrl = String(url);
          sentBody = String(init.body);
          return new Response(
            JSON.stringify({ success: true, action: 'wa_handoff', hostname: 'newcitragrosir.my.id' }),
            { status: 200 },
          );
        },
      }),
  });
  const okRes = await okHandler(makeReq('tok-good-123'));
  assert.equal(okRes.status, 200);
  assert.equal(sentUrl, 'https://challenges.cloudflare.com/turnstile/v0/siteverify');
  const sentParams = new URLSearchParams(sentBody);
  assert.equal(sentParams.get('secret'), tsEnv.TURNSTILE_SECRET);
  assert.equal(sentParams.get('response'), 'tok-good-123');
  assert.equal(sentParams.get('remoteip'), '203.0.113.42');
  assert.equal((await okRes.json()).reference_code, 'CG-GA260001');
  assert.ok(blobWrites > 0);

  // 6. buildSite injects turnstileSitekey only when configured & CSP allows challenges.cloudflare.com
  const vercelCfg = JSON.parse(fs.readFileSync(path.join(REPO_ROOT, 'vercel/vercel.json'), 'utf8'));
  const csp = vercelCfg.headers
    .find((h) => h.source === '/(.*)')
    ?.headers.find((h) => h.key.toLowerCase() === 'content-security-policy')?.value || '';
  assert.match(csp, /script-src 'self' https:\/\/challenges\.cloudflare\.com/);
  assert.match(csp, /frame-src https:\/\/challenges\.cloudflare\.com/);
  assert.match(csp, /connect-src 'self' https:\/\/challenges\.cloudflare\.com/);

  const tmpOut = fs.mkdtempSync(path.join(os.tmpdir(), 'cgs-vercel-s3-'));
  try {
    await buildSite({ outDir: tmpOut, env: { CGS_SITE_URL: 'https://newcitragrosir.my.id' } });
    const cfgWithout = JSON.parse(
      fs.readFileSync(path.join(tmpOut, 'index.html'), 'utf8')
        .match(/<script id="cgs-config" type="application\/json">([\s\S]*?)<\/script>/i)[1],
    );
    assert.equal(cfgWithout.turnstileSitekey, undefined);

    await buildSite({
      outDir: tmpOut,
      env: { CGS_SITE_URL: 'https://newcitragrosir.my.id', TURNSTILE_SITEKEY: '0x4AAAAAA_sitekey_pub' },
    });
    const cfgWith = JSON.parse(
      fs.readFileSync(path.join(tmpOut, 'index.html'), 'utf8')
        .match(/<script id="cgs-config" type="application\/json">([\s\S]*?)<\/script>/i)[1],
    );
    assert.equal(cfgWith.turnstileSitekey, '0x4AAAAAA_sitekey_pub');
  } finally {
    fs.rmSync(tmpOut, { recursive: true, force: true });
  }
});

test('Task 1: kebijakan-privasi.html documents exact localStorage keys and Cloudflare Turnstile', async () => {
  const tmpOut = fs.mkdtempSync(path.join(os.tmpdir(), 'cgs-vercel-task1-priv-'));
  try {
    await buildSite({ outDir: tmpOut, env: { CGS_SITE_URL: 'https://newcitragrosir.my.id' } });
    const privacyHtml = fs.readFileSync(path.join(tmpOut, 'kebijakan-privasi.html'), 'utf8');

    for (const staleKey of ['cgs_consent_v1', 'cgs_token_v1', 'cgs_click_v1']) {
      assert.equal(privacyHtml.includes(staleKey), false, `Privacy page must not reference stale key ${staleKey}`);
    }
    for (const expected of ['cgs-consent', 'cgs-token', 'cgs-click', 'Cloudflare Turnstile', 'challenges.cloudflare.com', 'bila diaktifkan', 'UTM', 'kunjungan aktif', 'diteruskan ke server', 'Tolak Opsional']) {
      assert.equal(privacyHtml.includes(expected), true, `Privacy page must document ${expected}`);
    }
    assert.match(privacyHtml, /cgs-token[\s\S]*?kategori <em>Iklan &amp; Atribusi<\/em>/);
  } finally {
    fs.rmSync(tmpOut, { recursive: true, force: true });
  }
});

test('Task 1: index.html aligns Handuk across title, meta description, OG/Twitter, and WebPage JSON-LD', async () => {
  const expectedTitle = 'Supplier Pakaian Dalam, Kaos Kaki & Handuk | Citra Grosir';
  const expectedDesc =
    'Supplier pakaian dalam, grosir kaos kaki, dan handuk untuk reseller & toko. Kulakan mulai 1 lusin, kirim Surabaya & seluruh Indonesia via WhatsApp CS resmi.';
  const tmpOut = fs.mkdtempSync(path.join(os.tmpdir(), 'cgs-vercel-task1-meta-'));
  try {
    await buildSite({ outDir: tmpOut, env: { CGS_SITE_URL: 'https://newcitragrosir.my.id' } });
    const html = fs.readFileSync(path.join(tmpOut, 'index.html'), 'utf8');
    const decodeAmp = (s) => String(s || '').replace(/&amp;/g, '&').trim();

    const title = decodeAmp(html.match(/<title>([\s\S]*?)<\/title>/)?.[1]);
    const desc = decodeAmp(html.match(/<meta name="description" content="([^"]*)"/)?.[1]);
    const ogTitle = decodeAmp(html.match(/<meta property="og:title" content="([^"]*)"/)?.[1]);
    const ogDesc = decodeAmp(html.match(/<meta property="og:description" content="([^"]*)"/)?.[1]);
    const twTitle = decodeAmp(html.match(/<meta name="twitter:title" content="([^"]*)"/)?.[1]);
    const twDesc = decodeAmp(html.match(/<meta name="twitter:description" content="([^"]*)"/)?.[1]);
    const ld = JSON.parse(html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1]);
    const webPage = ld['@graph'].find((n) => n['@type'] === 'WebPage');

    assert.equal(title, expectedTitle);
    assert.equal(desc, expectedDesc);
    assert.equal(ogTitle, expectedTitle);
    assert.equal(ogDesc, expectedDesc);
    assert.equal(twTitle, expectedTitle);
    assert.equal(twDesc, expectedDesc);
    assert.equal(webPage.name, expectedTitle);
    assert.equal(webPage.description, expectedDesc);
    assert.equal(title.length >= 50 && title.length <= 60, true, `Expected title 50..60 chars, got ${title.length}`);
    assert.equal(desc.length >= 150 && desc.length <= 160, true, `Expected description 150..160 chars, got ${desc.length}`);
  } finally {
    fs.rmSync(tmpOut, { recursive: true, force: true });
  }
});

test('Task 2: backend enforces 2-tier consent.decision and validates/stores UTM without breaking reconcile', async () => {
  const store = createMockBlobStore();
  let clock = 1797580000;
  const deps = { getStore: () => store, now: () => clock, env: TEST_ENV };
  const handoff = createHandoffHandler(deps);
  const handoffs = createHandoffsHandler(deps);
  const reconcile = createReconcileHandler(deps);

  const post = (id, overrides = {}, envOverride = null) => {
    const h = envOverride ? createHandoffHandler({ ...deps, env: { ...TEST_ENV, ...envOverride } }) : handoff;
    return h(
      new Request('https://newcitragrosir.my.id/wp-json/citra-handoff/v1/handoff', {
        method: 'POST',
        headers: {
          origin: 'https://newcitragrosir.my.id',
          'x-real-ip': '203.0.113.55',
          'content-type': 'application/json',
        },
        body: JSON.stringify({
          request_id: id,
          token: '',
          cta_context: 'header',
          landing_path: '/supplier-pakaian-dalam/',
          consent: { storage: false, advertising: false, decision: 'undecided', version: 'draft-1' },
          click: { gclid: '', gbraid: '', wbraid: '' },
          utm: { utm_source: '', utm_medium: '', utm_campaign: '', utm_term: '', utm_content: '' },
          ...overrides,
        }),
      }),
    );
  };

  const fullUtm = {
    utm_source: 'google',
    utm_medium: 'cpc',
    utm_campaign: 'grosir-kaos-kaki',
    utm_term: 'supplier kaos kaki',
    utm_content: 'rsa-1',
  };

  // 1. undecided: keeps active-URL click + utm, forces token='' (no 24h reuse)
  const rUndecided = await post('a1111111-1111-4111-8111-111111111111', {
    token: 'b'.repeat(64),
    consent: { storage: true, advertising: true, decision: 'undecided', version: 'draft-1' },
    click: { gclid: 'GCLID_UNDECIDED_1', gbraid: '', wbraid: '' },
    utm: fullUtm,
  });
  assert.equal(rUndecided.status, 200);
  const jUndecided = await rUndecided.json();
  const rUndecided2 = await post('a2222222-2222-4222-8222-222222222222', {
    token: 'b'.repeat(64),
    consent: { storage: true, advertising: true, decision: 'undecided', version: 'draft-1' },
    click: { gclid: '', gbraid: '', wbraid: '' },
    utm: { utm_source: '', utm_medium: '', utm_campaign: '', utm_term: '', utm_content: '' },
  });
  assert.equal(rUndecided2.status, 200);
  const jUndecided2 = await rUndecided2.json();
  assert.notEqual(jUndecided2.reference_code, jUndecided.reference_code, 'undecided must never reuse browser token');

  // 2. rejected: strips click + utm even if spoofed flags/payload sent
  const rRejected = await post('a3333333-3333-4333-8333-333333333333', {
    token: 'c'.repeat(64),
    consent: { storage: true, advertising: true, decision: 'rejected', version: 'draft-1' },
    click: { gclid: 'SHOULD_DROP', gbraid: '', wbraid: '' },
    utm: fullUtm,
  });
  assert.equal(rRejected.status, 200);

  // 3. accepted: persists + carries forward click & utm within 24h token reuse
  const accTok = 'd'.repeat(64);
  const rAcc1 = await post('a4444444-4444-4444-8444-444444444444', {
    token: accTok,
    consent: { storage: true, advertising: true, decision: 'accepted', version: 'draft-1' },
    click: { gclid: 'GCLID_ACC_1', gbraid: '', wbraid: '' },
    utm: fullUtm,
  });
  assert.equal(rAcc1.status, 200);
  const jAcc1 = await rAcc1.json();
  clock += 60;
  const rAcc2 = await post('a5555555-5555-4555-8555-555555555555', {
    token: accTok,
    consent: { storage: true, advertising: true, decision: 'accepted', version: 'draft-1' },
    click: { gclid: '', gbraid: '', wbraid: '' },
    utm: { utm_source: '', utm_medium: '', utm_campaign: '', utm_term: '', utm_content: '' },
  });
  assert.equal(rAcc2.status, 200);
  assert.equal((await rAcc2.json()).reference_code, jAcc1.reference_code);

  // 4. UTM-only event (no gclid/gbraid/wbraid) must NOT match reconcile
  const rUtmOnly = await post('a6666666-6666-4666-8666-666666666666', {
    consent: { storage: false, advertising: false, decision: 'undecided', version: 'draft-1' },
    click: { gclid: '', gbraid: '', wbraid: '' },
    utm: fullUtm,
  });
  const jUtmOnly = await rUtmOnly.json();

  // 5. disabled mode strips click + utm even if undecided
  const rDisabled = await post(
    'a7777777-7777-4777-8777-777777777777',
    {
      consent: { storage: false, advertising: false, decision: 'undecided', version: 'draft-1' },
      click: { gclid: 'SHOULD_DROP_DISABLED', gbraid: '', wbraid: '' },
      utm: fullUtm,
    },
    { CGS_CONSENT_MODE: 'disabled' },
  );
  assert.equal(rDisabled.status, 200);

  // 6. Invalid UTM (including prototype keys) / invalid decision -> 400
  assert.equal((await post('a8888888-8888-4888-8888-888888888888', { utm: { evil_key: 'x' } })).status, 400);
  assert.equal((await post('a8888888-8888-4888-8888-888888888889', { utm: { toString: 'foo' } })).status, 400);
  assert.equal((await post('a8888888-8888-4888-8888-888888888890', { utm: { constructor: 'foo' } })).status, 400);
  assert.equal(
    (await post('a8888888-8888-4888-8888-888888888891', { utm: JSON.parse('{"__proto__":"foo"}') })).status,
    400,
  );
  assert.equal((await post('a9999999-9999-4999-8999-999999999999', { utm: { utm_term: 'x'.repeat(129) } })).status, 400);
  assert.equal((await post('b1111111-1111-4111-8111-111111111111', { utm: { utm_source: 'bad\u0000val' } })).status, 400);
  assert.equal(
    (await post('b2222222-2222-4222-8222-222222222222', { utm: null })).status,
    400,
  );
  assert.equal(
    (await post('b3333333-3333-4333-8333-333333333333', {
      consent: { storage: false, advertising: false, decision: 'maybe', version: 'draft-1' },
    })).status,
    400,
  );

  // 6b. Spoofed decision='accepted' with advertising=false normalizes to rejected; new gclid G2 must NOT inherit G1 UTM
  const rSpoof = await post('b4444444-4444-4444-8444-444444444444', {
    consent: { storage: false, advertising: false, decision: 'accepted', version: 'draft-1' },
    click: { gclid: 'SHOULD_DROP_SPOOF', gbraid: '', wbraid: '' },
    utm: fullUtm,
  });
  assert.equal(rSpoof.status, 200);
  const rAccNewClick = await post('b5555555-5555-4555-8555-555555555555', {
    token: accTok,
    consent: { storage: true, advertising: true, decision: 'accepted', version: 'draft-1' },
    click: { gclid: 'GCLID_ACC_2', gbraid: '', wbraid: '' },
    utm: { utm_source: '', utm_medium: '', utm_campaign: '', utm_term: '', utm_content: '' },
  });
  assert.equal(rAccNewClick.status, 200);

  // 7. Verify GET /handoffs output & stored consent_state audit consistency
  const syncRes = await handoffs(
    new Request('https://newcitragrosir.my.id/wp-json/citra-handoff/v1/handoffs?after_change_id=0&limit=20', {
      method: 'GET',
      headers: { authorization: `Bearer ${TEST_ENV.CGS_SYNC_SECRET}` },
    }),
  );
  assert.equal(syncRes.status, 200);
  const syncJsonForGas = await syncRes.json();
  const { data } = syncJsonForGas;
  assert.equal(data.length, 9);
  const gasE2e = loadAppsScriptHelpers();
  const gasRowsE2e = gasE2e.cgValidateBatch_(JSON.parse(JSON.stringify(syncJsonForGas)), 0);
  assert.equal(gasRowsE2e.length, 9);
  assert.match(gasRowsE2e[0][6], /utm: google\/cpc \| camp: grosir-kaos-kaki \| term: supplier kaos kaki \| content: rsa-1$/);

  // [0]=undecided1, [1]=undecided2, [2]=rejected, [3]=acc1, [4]=acc2, [5]=utmOnly, [6]=disabled, [7]=spoof, [8]=accNewClick
  assert.equal(data[0].gclid, 'GCLID_UNDECIDED_1');
  assert.deepEqual(data[0].utm, fullUtm);
  assert.equal(data[1].gclid, '');
  assert.equal(data[1].utm.utm_source, '');
  assert.equal(data[2].gclid, '');
  assert.equal(data[2].utm.utm_source, '');
  assert.equal(data[3].gclid, 'GCLID_ACC_1');
  assert.deepEqual(data[3].utm, fullUtm);
  assert.equal(data[4].gclid, 'GCLID_ACC_1');
  assert.deepEqual(data[4].utm, fullUtm);
  assert.equal(data[5].gclid, '');
  assert.deepEqual(data[5].utm, fullUtm);
  assert.equal(data[6].gclid, '');
  assert.equal(data[6].utm.utm_source, '');
  assert.equal(data[7].gclid, '');
  assert.equal(data[7].utm.utm_source, '');
  assert.equal(data[8].gclid, 'GCLID_ACC_2');
  assert.equal(data[8].utm.utm_campaign, '', 'Brand-new click G2 must not inherit UTM from G1');

  const disabledRef = await store.get(`ref/${(await rDisabled.json()).reference_code}`, { type: 'json' });
  assert.equal(disabledRef.events[0].consent_state.decision, 'rejected');
  const spoofRef = await store.get(`ref/${(await rSpoof.json()).reference_code}`, { type: 'json' });
  assert.equal(spoofRef.events[0].consent_state.decision, 'rejected');

  clock += 300;
  const paidIso = new Date((clock - 30) * 1000).toISOString().replace('.000Z', 'Z');
  const recRes = await reconcile(
    new Request('https://newcitragrosir.my.id/wp-json/citra-handoff/v1/reconcile', {
      method: 'POST',
      headers: {
        authorization: `Bearer ${TEST_ENV.CGS_SYNC_SECRET}`,
        'content-type': 'application/json',
      },
      body: JSON.stringify({
        purchases: [
          { key: 2, reference_code: jUndecided.reference_code, paid_at: paidIso },
          { key: 3, reference_code: jUtmOnly.reference_code, paid_at: paidIso },
        ],
      }),
    }),
  );
  assert.equal(recRes.status, 200);
  const recJson = await recRes.json();
  assert.equal(recJson.data[0].status, 'matched');
  assert.equal(recJson.data[0].gclid, 'GCLID_UNDECIDED_1');
  assert.equal(recJson.data[1].status, 'no_eligible_click');
});

test('Task 3: Code.gs targets newcitragrosir.my.id, accepts / and /supplier-pakaian-dalam/, formats UTM safely in col G, and logs API host', () => {
  const code = fs.readFileSync(path.join(REPO_ROOT, 'apps-script/Code.gs'), 'utf8');
  assert.match(code, /CG_SYNC_API_URL\s*:\s*https:\/\/newcitragrosir\.my\.id\/wp-json\/citra-handoff\/v1\/handoffs/);
  assert.doesNotMatch(code, /https:\/\/citragrosir\.com\/wp-json\/citra-handoff\/v1\/handoffs/);

  const logs = [];
  const fakeSecret = 'z'.repeat(48);
  const makeCtx = (url, statusCode = 200) => loadAppsScriptHelpers({
    PropertiesService: {
      getScriptProperties: () => ({
        getProperty: (k) => ({
          CG_SYNC_API_URL: url,
          CG_SYNC_API_SECRET: fakeSecret,
          CG_SPREADSHEET_ID: 'sheet-id-123',
          CG_LAST_CHANGE_ID: '0',
          CG_IMPORT_RULES_VERIFIED: 'false',
          CG_LAST_SUCCESS: '',
        }[k] || ''),
      }),
    },
    SpreadsheetApp: {
      openById: () => ({
        getSheets: () => ['Upload', 'Closing', 'Klik WA', 'Panduan', 'Ringkasan', 'Pengaturan'].map((n) => ({ getName: () => n })),
        getSpreadsheetTimeZone: () => 'Asia/Jakarta',
        getSheetByName: () => ({
          getRange: () => ({ getDisplayValues: () => [['Kode Ref', '', '', '', '', '', '', '(bantu) Lead ID']] }),
        }),
      }),
    },
    UrlFetchApp: {
      fetch: () => ({
        getResponseCode: () => statusCode,
        getContentText: () => JSON.stringify({ success: true, data: [], last_change_id: 0, has_more: false }),
      }),
    },
    Logger: { log: (m) => logs.push(String(m)) },
  });
  const ctx = makeCtx('https://newcitragrosir.my.id/wp-json/citra-handoff/v1/handoffs');

  assert.equal(ctx.cgApiHost_('https://newcitragrosir.my.id/wp-json/citra-handoff/v1/handoffs'), 'newcitragrosir.my.id');
  assert.equal(ctx.cgApiHost_('https://newcitragrosir.my.id:8443/wp-json/citra-handoff/v1/handoffs'), 'newcitragrosir.my.id:8443');
  assert.equal(ctx.cgApiHost_('https://user:pass@example.test/wp-json/citra-handoff/v1/handoffs'), 'example.test');
  const diag = ctx.runDiagnostics();
  assert.equal(diag.ok, true);
  assert.equal(diag.apiHost, 'newcitragrosir.my.id');
  assert.equal(diag.tabs.length, 6);
  assert.equal(logs.some((l) => l.includes('newcitragrosir.my.id (sesuai domain produksi)')), true);
  assert.equal(logs.some((l) => l.includes(fakeSecret)), false, 'Diagnostics must never log secret');

  // Non-default host/port must still log active host even when cgFetch_ fails
  logs.length = 0;
  const oldHostCtx = makeCtx('https://newcitragrosir.my.id:8443/wp-json/citra-handoff/v1/handoffs', 404);
  assert.throws(() => oldHostCtx.runDiagnostics(), /API HTTP 404/);
  assert.equal(logs.some((l) => l.includes('newcitragrosir.my.id:8443 (berbeda dari default newcitragrosir.my.id)')), true);

  const baseItem = {
    id: 1,
    reference_code: 'CG-GA260001',
    gclid: 'G1',
    gbraid: '',
    wbraid: '',
    created_at: '2026-12-22T07:00:00Z',
    landing_page: '/supplier-pakaian-dalam/',
    wa_context: 'final_cta',
  };
  const rows = ctx.cgValidateBatch_({
    success: true,
    has_more: false,
    last_change_id: 5,
    data: [
      { ...baseItem, change_id: 1 },
      {
        ...baseItem,
        change_id: 2,
        id: 2,
        reference_code: 'CG-GA260002',
        landing_page: '/',
        utm: {
          utm_source: 'google',
          utm_medium: 'cpc',
          utm_campaign: 'grosir-kaos-kaki',
          utm_term: 'supplier kaos kaki',
          utm_content: 'rsa-1',
        },
      },
      {
        ...baseItem,
        change_id: 3,
        id: 3,
        reference_code: 'CG-GA260003',
        utm: {
          utm_source: 'google',
          utm_medium: '',
          utm_campaign: '=HYPERLINK("https://evil.example","klik")',
          utm_term: '+cmd|calc',
          utm_content: '',
        },
      },
      {
        ...baseItem,
        change_id: 4,
        id: 4,
        reference_code: 'CG-GA260004',
        utm: { utm_source: '', utm_medium: 'cpc', utm_campaign: '', utm_term: '', utm_content: '' },
      },
      {
        ...baseItem,
        change_id: 5,
        id: 5,
        reference_code: 'CG-GA260005',
        utm: { utm_source: '', utm_medium: '', utm_campaign: '', utm_term: '', utm_content: '' },
      },
    ],
  }, 0);

  assert.equal(rows.length, 5);
  for (const r of rows) {
    assert.equal(r.length, 8, 'Klik WA row must remain exactly 8 columns (A:H)');
  }
  assert.equal(rows[0][6], 'Konteks: final_cta');
  assert.equal(rows[1][5], '/');
  assert.equal(rows[1][6], 'Konteks: final_cta | utm: google/cpc | camp: grosir-kaos-kaki | term: supplier kaos kaki | content: rsa-1');
  assert.equal(rows[2][6], "Konteks: final_cta | utm: google | camp: '=HYPERLINK(\"https://evil.example\",\"klik\") | term: '+cmd/calc");
  assert.equal(rows[3][6], 'Konteks: final_cta | medium: cpc');
  assert.equal(rows[4][6], 'Konteks: final_cta');

  // Invalid landing_page and invalid/prototype UTM keys must throw
  for (const bad of [
    { ...baseItem, change_id: 10, landing_page: '/evil/' },
    { ...baseItem, change_id: 10, utm: null },
    { ...baseItem, change_id: 10, utm: [] },
    { ...baseItem, change_id: 10, utm: { evil: 'x' } },
    { ...baseItem, change_id: 10, utm: { constructor: 'x' } },
    { ...baseItem, change_id: 10, utm: JSON.parse('{"__proto__":"x"}') },
    { ...baseItem, change_id: 10, utm: { utm_campaign: 'x'.repeat(129) } },
    { ...baseItem, change_id: 10, utm: { utm_source: 123 } },
  ]) {
    assert.throws(() => ctx.cgValidateBatch_({ success: true, has_more: false, last_change_id: 10, data: [bad] }, 0));
  }
});

test('Task S4: POST /handoff ignores cf-connecting-ip unless CGS_TRUST_CLOUDFLARE_IP=true', async () => {
  const store = createMockBlobStore();
  const seenRemoteIps = [];
  const makeReq = (id, headers) =>
    new Request('https://newcitragrosir.my.id/wp-json/citra-handoff/v1/handoff', {
      method: 'POST',
      headers: {
        origin: 'https://newcitragrosir.my.id',
        'content-type': 'application/json',
        ...headers,
      },
      body: JSON.stringify({
        request_id: id,
        token: '',
        cta_context: 'final_cta',
        landing_path: '/supplier-pakaian-dalam/',
        consent: { storage: false, advertising: false, version: 'draft-1' },
        click: { gclid: '', gbraid: '', wbraid: '' },
        turnstile_token: 'tok-ip-check',
      }),
    });

  const makeHandler = (env) =>
    createHandoffHandler({
      getStore: () => store,
      now: () => 1797580000,
      env: { ...TEST_ENV, TURNSTILE_SECRET: '0x4AAAAAA_secret_test', ...env },
      verifyTurnstile: async ({ remoteip }) => {
        seenRemoteIps.push(remoteip);
        return { ok: true };
      },
    });

  // Default (untrusted): spoofed cf-connecting-ip is ignored in favor of x-real-ip
  assert.equal(
    (await makeHandler({}) (makeReq('11111111-1111-4111-8111-000000000001', { 'x-real-ip': '198.51.100.1', 'cf-connecting-ip': '203.0.113.1' }))).status,
    200,
  );
  // Opt-in Cloudflare proxy mode: cf-connecting-ip takes precedence
  assert.equal(
    (await makeHandler({ CGS_TRUST_CLOUDFLARE_IP: 'true' })(makeReq('11111111-1111-4111-8111-000000000002', { 'x-real-ip': '198.51.100.1', 'cf-connecting-ip': '203.0.113.1' }))).status,
    200,
  );
  // Opt-in mode falls back to x-real-ip when cf-connecting-ip is absent
  assert.equal(
    (await makeHandler({ CGS_TRUST_CLOUDFLARE_IP: 'true' })(makeReq('11111111-1111-4111-8111-000000000003', { 'x-real-ip': '198.51.100.9' }))).status,
    200,
  );

  assert.deepEqual(seenRemoteIps, ['198.51.100.1', '203.0.113.1', '198.51.100.9']);
});

