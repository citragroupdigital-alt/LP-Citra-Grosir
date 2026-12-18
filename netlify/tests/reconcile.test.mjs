import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';
import { MemoryBlobStore } from './blobs-mock.mjs';
import { createHandoffHandler } from '../functions/handoff.mjs';
import { createHandoffsHandler } from '../functions/handoffs.mjs';
import { createReconcileHandler } from '../functions/reconcile.mjs';

const ORIGIN = 'https://citra-grosir-lp.netlify.app';
const SECRET = 'a'.repeat(64);
const SALT = 'test-salt-min-32-chars-for-hmac-checks';
const NETLIFY_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

function loadAppsScriptAttribution() {
  const code = fs.readFileSync(path.resolve(NETLIFY_DIR, '../apps-script/Code.gs'), 'utf8');
  const ctx = { console, Date, Error, Number, String, Array, Object, RegExp, JSON, Math };
  vm.createContext(ctx);
  vm.runInContext(code, ctx);
  return {
    cgValidateBatch_: ctx.cgValidateBatch_,
    cgAttribution_: ctx.cgAttribution_,
  };
}

function makeReconcileReq(body, {
  auth = `Bearer ${SECRET}`,
  ip = '198.51.100.1',
  method = 'POST',
} = {}) {
  const payload = typeof body === 'string' ? body : JSON.stringify(body);
  const headers = new Headers({ 'content-type': 'application/json' });
  if (auth !== null) headers.set('authorization', auth);
  if (ip) headers.set('x-nf-client-connection-ip', ip);
  return new Request(`${ORIGIN}/.netlify/functions/reconcile`, {
    method,
    headers,
    body: method === 'GET' ? undefined : payload,
  });
}

function makeHandoffReq(overrides = {}) {
  return new Request(`${ORIGIN}/.netlify/functions/handoff`, {
    method: 'POST',
    headers: {
      origin: ORIGIN,
      'content-type': 'application/json',
      'x-nf-client-connection-ip': '203.0.113.10',
    },
    body: JSON.stringify({
      request_id: 'a'.repeat(48),
      token: 'b'.repeat(64),
      cta_context: 'header',
      landing_path: '/supplier-pakaian-dalam/',
      consent: { storage: true, advertising: true, version: 'draft-1' },
      click: { gclid: 'G_INITIAL' },
      ...overrides,
    }),
  });
}

test('POST /reconcile requires valid Bearer secret (401) and returns private no-store headers', async () => {
  const store = new MemoryBlobStore();
  const reconcile = createReconcileHandler({
    getStore: () => store,
    now: () => Math.floor(Date.parse('2026-12-18T10:00:00Z') / 1000),
    env: { CGS_SYNC_SECRET: SECRET, CGS_AUTH_SALT: SALT },
  });

  for (const auth of [null, '', `Bearer ${'x'.repeat(64)}`]) {
    const res = await reconcile(makeReconcileReq({ purchases: [] }, { auth }), { ip: '198.51.100.1' });
    assert.equal(res.status, 401);
    assert.equal(res.headers.get('cache-control'), 'private, no-store, max-age=0');
  }
});

test('POST /reconcile validates batch structure, key >= 2, CG-GA format, size <= 32KB, and non-future paid_at (400)', async () => {
  const store = new MemoryBlobStore();
  const nowSec = Math.floor(Date.parse('2026-12-18T10:00:00Z') / 1000);
  const reconcile = createReconcileHandler({
    getStore: () => store,
    now: () => nowSec,
    env: { CGS_SYNC_SECRET: SECRET, CGS_AUTH_SALT: SALT },
  });

  const tooMany = Array.from({ length: 101 }, (_, idx) => ({
    key: idx + 2,
    reference_code: 'CG-GA260001',
    paid_at: '2026-12-18T09:00:00Z',
  }));

  for (const bad of [
    {},
    { purchases: 'not-array' },
    { purchases: tooMany },
    { purchases: [{ key: 1, reference_code: 'CG-GA260001', paid_at: '2026-12-18T09:00:00Z' }] },
    { purchases: [{ key: 2, reference_code: 'KK-GA260001', paid_at: '2026-12-18T09:00:00Z' }] },
    { purchases: [{ key: 2, reference_code: 'CG-GA260001', paid_at: '2026-12-18T10:00:01Z' }] },
    { purchases: [{ key: 2, reference_code: 'CG-GA260001', paid_at: 'invalid-date' }] },
  ]) {
    const res = await reconcile(makeReconcileReq(bad), { ip: '198.51.100.2' });
    assert.equal(res.status, 400);
  }

  // Payload > 32768 bytes rejected 400
  const oversized = JSON.stringify({ purchases: [{ key: 2, reference_code: 'CG-GA260001', paid_at: '2026-12-18T09:00:00Z', pad: 'x'.repeat(33000) }] });
  const bigRes = await reconcile(makeReconcileReq(oversized), { ip: '198.51.100.2' });
  assert.equal(bigRes.status, 400);
});

test('end-to-end handoff -> handoffs -> reconcile enforces chronology, latest eligible click, no_eligible_click, not_found, and passes Code.gs cgAttribution_', async () => {
  const store = new MemoryBlobStore();
  let nowSec = Math.floor(Date.parse('2026-12-18T02:00:00Z') / 1000);
  const env = { CGS_SYNC_SECRET: SECRET, CGS_AUTH_SALT: SALT, CGS_CONSENT_MODE: 'standalone' };
  const handoff = createHandoffHandler({ getStore: () => store, now: () => nowSec, env });
  const handoffs = createHandoffsHandler({ getStore: () => store, now: () => nowSec, env });
  const reconcile = createReconcileHandler({ getStore: () => store, now: () => nowSec, env });
  const { cgValidateBatch_, cgAttribution_ } = loadAppsScriptAttribution();

  const token = 'c'.repeat(64);
  // T=02:00:00Z -> Code 1 (CG-GA260001) with gclid G_FIRST
  const h1 = await (await handoff(makeHandoffReq({
    request_id: '1'.repeat(48),
    token,
    click: { gclid: 'G_FIRST' },
  }), { ip: '203.0.113.10' })).json();
  assert.equal(h1.reference_code, 'CG-GA260001');

  // T=03:00:00Z -> Same token within 24h gets newer click wbraid W_LATER (reuses CG-GA260001)
  nowSec += 3600;
  const h2 = await (await handoff(makeHandoffReq({
    request_id: '2'.repeat(48),
    token,
    cta_context: 'final_cta',
    click: { wbraid: 'W_LATER' },
  }), { ip: '203.0.113.10' })).json();
  assert.equal(h2.reference_code, 'CG-GA260001');

  // T=04:00:00Z -> Code 2 (CG-GA260002) with consent rejected (no click IDs stored)
  nowSec += 3600;
  const h3 = await (await handoff(makeHandoffReq({
    request_id: '3'.repeat(48),
    token: 'd'.repeat(64),
    consent: { storage: false, advertising: false, version: 'draft-1' },
    click: { gclid: 'DROPPED' },
  }), { ip: '203.0.113.11' })).json();
  assert.equal(h3.reference_code, 'CG-GA260002');

  // T=05:00:00Z -> Google Sheets pulls /handoffs batch & validates via Code.gs
  nowSec += 3600;
  const feed = await (await handoffs(new Request(`${ORIGIN}/.netlify/functions/handoffs?after_change_id=0&limit=100`, {
    method: 'GET',
    headers: { authorization: `Bearer ${SECRET}`, 'x-nf-client-connection-ip': '198.51.100.3' },
  }), { ip: '198.51.100.3' })).json();
  assert.equal(feed.data.length, 3);
  assert.equal(cgValidateBatch_(feed, 0).length, 3);

  // Reconcile 4 cases:
  // key 2: paid at 02:30:00Z -> ONLY G_FIRST is <= paid_at (must NOT pick 03:00:00Z W_LATER!)
  // key 3: paid at 04:30:00Z -> picks latest eligible click W_LATER (03:00:00Z)
  // key 4: CG-GA260002 paid at 04:30:00Z -> no_eligible_click
  // key 5: CG-GA269999 paid at 04:30:00Z -> not_found
  const recRes = await reconcile(makeReconcileReq({
    purchases: [
      { key: 2, reference_code: 'CG-GA260001', paid_at: '2026-12-18T02:30:00Z' },
      { key: 3, reference_code: 'CG-GA260001', paid_at: '2026-12-18T04:30:00Z' },
      { key: 4, reference_code: 'CG-GA260002', paid_at: '2026-12-18T04:30:00Z' },
      { key: 5, reference_code: 'CG-GA269999', paid_at: '2026-12-18T04:30:00Z' },
    ],
  }), { ip: '198.51.100.3' });
  assert.equal(recRes.status, 200);
  assert.equal(recRes.headers.get('cache-control'), 'private, no-store, max-age=0');
  const recBody = await recRes.json();
  assert.equal(recBody.success, true);

  const [m2, m3, m4, m5] = recBody.data;
  assert.equal(m2.key, 2);
  assert.equal(m2.status, 'matched');
  assert.equal(m2.gclid, 'G_FIRST');
  assert.equal(m2.wbraid, '');
  assert.equal(m2.click_observed_at, '2026-12-18T02:00:00Z');

  assert.equal(m3.key, 3);
  assert.equal(m3.status, 'matched');
  assert.equal(m3.wbraid, 'W_LATER');
  assert.equal(m3.click_observed_at, '2026-12-18T03:00:00Z');

  assert.deepEqual(m4, { key: 4, status: 'no_eligible_click' });
  assert.deepEqual(m5, { key: 5, status: 'not_found' });

  // Verify real Code.gs cgAttribution_ agrees with matched, no_eligible_click, and not_found
  const cfgSettings = { verified: true, windowDays: 30, ageDays: 90 };
  const nowMs = nowSec * 1000;
  const attr2 = cgAttribution_({ valid: true, reference: 'CG-GA260001', paid: new Date('2026-12-18T02:30:00Z') }, m2, cfgSettings, nowMs);
  assert.equal(attr2.reason, '');
  assert.equal(attr2.tracking, 'Terlacak');
  assert.equal(attr2.match.gclid, 'G_FIRST');

  const attr4 = cgAttribution_({ valid: true, reference: 'CG-GA260002', paid: new Date('2026-12-18T04:30:00Z') }, m4, cfgSettings, nowMs);
  assert.equal(attr4.tracking, 'Non-iklan');

  const attr5 = cgAttribution_({ valid: true, reference: 'CG-GA269999', paid: new Date('2026-12-18T04:30:00Z') }, m5, cfgSettings, nowMs);
  assert.equal(attr5.tracking, 'Kode tidak ditemukan');
});
