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

function createMockBlobStore() {
  const map = new Map();
  let etagSeq = 0;

  return {
    async get(key) {
      const entry = map.get(key);
      return entry ? structuredClone(entry.data) : null;
    },
    async getWithMetadata(key) {
      const entry = map.get(key);
      return entry ? { data: structuredClone(entry.data), etag: entry.etag } : null;
    },
    async setJSON(key, value, opts = {}) {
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

function loadAppsScriptHelpers() {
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
        VERCEL_PROJECT_PRODUCTION_URL: 'lp-citra-grosir.vercel.app',
        CGS_ROBOTS: 'noindex',
        CGS_CONSENT_MODE: 'standalone',
      },
    });
    assert.equal(res.origin, 'https://lp-citra-grosir.vercel.app');
    assert.equal(res.robots, 'noindex, nofollow');

    const html = fs.readFileSync(path.join(tmpOut, 'index.html'), 'utf8');
    assert.match(html, /<link rel="canonical" href="https:\/\/lp-citra-grosir\.vercel\.app\/supplier-pakaian-dalam\/">/);
    assert.match(html, /<h2 id="cgs-products-title">Pilihan Produk untuk<br><span>Kebutuhan Toko Anda<\/span><\/h2>/);
    assert.match(html, /Informasi Penting sebelum Mulai Kulakan<\/h2>/);
    assert.equal(fs.existsSync(path.join(tmpOut, 'assets/landing.css')), true);
    assert.equal(fs.existsSync(path.join(tmpOut, 'assets/landing.js')), true);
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
