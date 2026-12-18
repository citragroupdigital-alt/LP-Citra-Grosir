import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';
import { MemoryBlobStore } from './blobs-mock.mjs';
import { createHandoffHandler } from '../functions/handoff.mjs';
import { createHandoffsHandler } from '../functions/handoffs.mjs';

const ORIGIN = 'https://citra-grosir-lp.netlify.app';
const SECRET = 'a'.repeat(64);
const SALT = 'test-salt-min-32-chars-for-hmac-checks';
const NETLIFY_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

function loadAppsScriptValidators() {
  const code = fs.readFileSync(path.resolve(NETLIFY_DIR, '../apps-script/Code.gs'), 'utf8');
  const ctx = { console, Date, Error, Number, String, Array, Object, RegExp, JSON, Math };
  vm.createContext(ctx);
  vm.runInContext(code, ctx);
  return { cgValidateBatch_: ctx.cgValidateBatch_ };
}

function makeHandoffReq(idx, overrides = {}) {
  return new Request(`${ORIGIN}/.netlify/functions/handoff`, {
    method: 'POST',
    headers: {
      origin: ORIGIN,
      'content-type': 'application/json',
      'x-nf-client-connection-ip': '203.0.113.10',
    },
    body: JSON.stringify({
      request_id: String(idx).padStart(48, 'a'),
      token: String(idx).padStart(64, 'b'),
      cta_context: 'header',
      landing_path: '/supplier-pakaian-dalam/',
      consent: { storage: true, advertising: true, version: 'draft-1' },
      click: { gclid: `GCLID_${idx}` },
      ...overrides,
    }),
  });
}

function makeSyncReq(query = '', { auth = `Bearer ${SECRET}`, ip = '198.51.100.1', method = 'GET' } = {}) {
  const headers = new Headers();
  if (auth !== null) headers.set('authorization', auth);
  if (ip) headers.set('x-nf-client-connection-ip', ip);
  return new Request(`${ORIGIN}/.netlify/functions/handoffs${query}`, { method, headers });
}

test('GET /handoffs rejects missing/invalid Bearer token with 401 and sets private no-store headers', async () => {
  const store = new MemoryBlobStore();
  const handoffs = createHandoffsHandler({
    getStore: () => store,
    now: () => Math.floor(Date.parse('2026-12-18T02:30:00Z') / 1000),
    env: { CGS_SYNC_SECRET: SECRET, CGS_AUTH_SALT: SALT },
  });

  for (const auth of [null, '', 'Basic abc', `Bearer ${'z'.repeat(64)}`, `Bearer ${'a'.repeat(31)}`]) {
    const res = await handoffs(makeSyncReq('', { auth }), { ip: '198.51.100.1' });
    assert.equal(res.status, 401);
    assert.equal(res.headers.get('cache-control'), 'private, no-store, max-age=0');
  }
});

test('GET /handoffs strictly validates after_change_id and limit (1..100), returning 400 on invalid values', async () => {
  const store = new MemoryBlobStore();
  const handoffs = createHandoffsHandler({
    getStore: () => store,
    now: () => Math.floor(Date.parse('2026-12-18T02:30:00Z') / 1000),
    env: { CGS_SYNC_SECRET: SECRET, CGS_AUTH_SALT: SALT },
  });

  for (const q of [
    '?after_change_id=-1',
    '?after_change_id=abc',
    `?after_change_id=${'1'.repeat(16)}`,
    '?limit=0',
    '?limit=101',
    '?limit=ten',
  ]) {
    const res = await handoffs(makeSyncReq(q), { ip: '198.51.100.1' });
    assert.equal(res.status, 400, `Expected 400 for query ${q}`);
  }
});

test('GET /handoffs paginates ascending events and passes real Google Apps Script cgValidateBatch_', async () => {
  const store = new MemoryBlobStore();
  let nowSec = Math.floor(Date.parse('2026-12-18T02:30:00Z') / 1000);
  const env = { CGS_SYNC_SECRET: SECRET, CGS_AUTH_SALT: SALT, CGS_CONSENT_MODE: 'standalone' };
  const handoff = createHandoffHandler({ getStore: () => store, now: () => nowSec, env });
  const handoffs = createHandoffsHandler({ getStore: () => store, now: () => nowSec, env });
  const { cgValidateBatch_ } = loadAppsScriptValidators();

  // Seed 5 handoff events across timestamps
  for (let i = 1; i <= 5; i += 1) {
    nowSec += 10;
    const r = await handoff(makeHandoffReq(i, {
      cta_context: i === 5 ? 'final_cta' : 'header',
    }), { ip: '203.0.113.10' });
    assert.equal(r.status, 200);
  }

  // Page 1: limit=2 after 0 -> change_id 1, 2; has_more=true
  const p1Res = await handoffs(makeSyncReq('?after_change_id=0&limit=2'), { ip: '198.51.100.1' });
  assert.equal(p1Res.status, 200);
  assert.equal(p1Res.headers.get('cache-control'), 'private, no-store, max-age=0');
  const p1 = await p1Res.json();
  assert.equal(p1.success, true);
  assert.equal(p1.has_more, true);
  assert.equal(p1.last_change_id, 2);
  assert.deepEqual(p1.data.map((d) => d.change_id), [1, 2]);
  assert.deepEqual(Object.keys(p1.data[0]).sort(), [
    'change_id', 'created_at', 'gbraid', 'gclid', 'handoff_at',
    'id', 'landing_page', 'reference_code', 'wa_context', 'wbraid',
  ]);
  const rows1 = cgValidateBatch_(p1, 0);
  assert.equal(rows1.length, 2);

  // Page 2: limit=2 after 2 -> change_id 3, 4; has_more=true
  const p2 = await (await handoffs(makeSyncReq('?after_change_id=2&limit=2'), { ip: '198.51.100.1' })).json();
  assert.equal(p2.has_more, true);
  assert.equal(p2.last_change_id, 4);
  assert.deepEqual(p2.data.map((d) => d.change_id), [3, 4]);
  const rows2 = cgValidateBatch_(p2, 2);
  assert.equal(rows2.length, 2);

  // Page 3: limit=2 after 4 -> change_id 5; has_more=false
  const p3 = await (await handoffs(makeSyncReq('?after_change_id=4&limit=2'), { ip: '198.51.100.1' })).json();
  assert.equal(p3.has_more, false);
  assert.equal(p3.last_change_id, 5);
  assert.deepEqual(p3.data.map((d) => d.change_id), [5]);
  assert.equal(p3.data[0].wa_context, 'final_cta');
  const rows3 = cgValidateBatch_(p3, 4);
  assert.equal(rows3.length, 1);

  // Empty tail page: after_change_id=5 -> data=[], last_change_id=5, has_more=false
  const p4 = await (await handoffs(makeSyncReq('?after_change_id=5&limit=100'), { ip: '198.51.100.1' })).json();
  assert.deepEqual(p4, { success: true, data: [], last_change_id: 5, has_more: false });
  assert.equal(cgValidateBatch_(p4, 5).length, 0);
});

test('GET /handoffs enforces 120/min private rate limit (429)', async () => {
  const store = new MemoryBlobStore();
  const handoffs = createHandoffsHandler({
    getStore: () => store,
    now: () => Math.floor(Date.parse('2026-12-18T02:30:00Z') / 1000),
    env: { CGS_SYNC_SECRET: SECRET, CGS_AUTH_SALT: SALT },
  });

  for (let i = 1; i <= 120; i += 1) {
    const res = await handoffs(makeSyncReq('?after_change_id=0&limit=100'), { ip: '198.51.100.99' });
    assert.equal(res.status, 200, `Expected 200 at request #${i}`);
  }
  const blocked = await handoffs(makeSyncReq('?after_change_id=0&limit=100'), { ip: '198.51.100.99' });
  assert.equal(blocked.status, 429);
});
