import test from 'node:test';
import assert from 'node:assert/strict';
import { MemoryBlobStore } from './blobs-mock.mjs';
import { createHandoffHandler } from '../functions/handoff.mjs';
import { formatReferenceCode, parseReferenceCode, buildWaUrl } from '../lib/domain.mjs';

const ORIGIN = 'https://citra-grosir-lp.netlify.app';

function makeRequest(body, {
  origin = ORIGIN,
  contentType = 'application/json',
  ip = '203.0.113.10',
  method = 'POST',
} = {}) {
  const payload = typeof body === 'string' ? body : JSON.stringify(body);
  const headers = new Headers();
  if (origin) headers.set('origin', origin);
  if (contentType) headers.set('content-type', contentType);
  if (ip) headers.set('x-nf-client-connection-ip', ip);
  return new Request(`${ORIGIN}/.netlify/functions/handoff`, {
    method,
    headers,
    body: method === 'GET' ? undefined : payload,
  });
}

function validPayload(overrides = {}) {
  return {
    request_id: 'a'.repeat(48),
    token: 'b'.repeat(64),
    cta_context: 'header',
    landing_path: '/supplier-pakaian-dalam/',
    consent: { storage: true, advertising: true, version: 'draft-1' },
    click: { gclid: 'TestGclid_123' },
    ...overrides,
  };
}

test('domain formats CG-GA{YY}{NNNN} in WIB (Asia/Jakarta) with year rollover and safe WA URL', () => {
  const dec31Wib2026 = Math.floor(Date.parse('2026-12-31T16:59:59Z') / 1000);
  const jan01Wib2027 = Math.floor(Date.parse('2026-12-31T17:00:00Z') / 1000);
  assert.equal(formatReferenceCode(dec31Wib2026, 1), 'CG-GA260001');
  assert.equal(formatReferenceCode(jan01Wib2027, 1), 'CG-GA270001');
  assert.equal(formatReferenceCode(dec31Wib2026, 9999), 'CG-GA269999');
  assert.throws(() => formatReferenceCode(dec31Wib2026, 10000), /capacity/);

  assert.equal(parseReferenceCode('CG-GA260001'), true);
  assert.equal(parseReferenceCode('CG-GA260000'), false);
  assert.equal(parseReferenceCode('KK-GA260001'), false);

  const waWithCode = buildWaUrl('CG-GA260001');
  assert.match(waWithCode, /^https:\/\/wa\.me\/6281232342785\?text=/);
  assert.equal(decodeURIComponent(waWithCode).includes('Kode Referensi: CG-GA260001'), true);
});

test('POST /handoff creates atomic CG-GA code, sets no-store headers, and enforces same-origin', async () => {
  const store = new MemoryBlobStore();
  let nowSec = Math.floor(Date.parse('2026-12-18T02:30:00Z') / 1000);
  const handler = createHandoffHandler({
    getStore: () => store,
    now: () => nowSec,
    env: { CGS_AUTH_SALT: 'test-salt-min-32-chars-for-hmac-checks', CGS_CONSENT_MODE: 'standalone' },
  });

  // Foreign origin rejected 403
  const badRes = await handler(makeRequest(validPayload(), { origin: 'https://evil.example' }), { ip: '203.0.113.10' });
  assert.equal(badRes.status, 403);
  assert.equal(badRes.headers.get('cache-control'), 'private, no-store, max-age=0');

  // Valid request succeeds with CG-GA260001
  const res = await handler(makeRequest(validPayload()), { ip: '203.0.113.10' });
  assert.equal(res.status, 200);
  assert.equal(res.headers.get('cache-control'), 'private, no-store, max-age=0');
  const data = await res.json();
  assert.equal(data.reference_code, 'CG-GA260001');
  assert.equal(data.expires_at, '2026-12-19T02:30:00Z');
  assert.match(data.wa_url, /^https:\/\/wa\.me\/6281232342785\?text=.*CG-GA260001/);

  // Event persisted with click & change_id=1
  const evt1 = await store.get('evt/000000000001', { type: 'json' });
  assert.equal(evt1.reference_code, 'CG-GA260001');
  assert.equal(evt1.gclid, 'TestGclid_123');
  assert.equal(evt1.wa_context, 'header');
});

test('POST /handoff guarantees unique sequential CG-GA codes under parallel concurrent clicks via ETag CAS', async () => {
  const store = new MemoryBlobStore();
  // Inject artificial async yield right before writing allocator to force CAS contention across parallel requests
  store.beforeWriteHook = async (key) => {
    if (key === 'state/allocator') {
      await new Promise((r) => setTimeout(r, 5));
    }
  };
  const handler = createHandoffHandler({
    getStore: () => store,
    now: () => Math.floor(Date.parse('2026-12-18T02:30:00Z') / 1000),
    env: { CGS_AUTH_SALT: 'test-salt-min-32-chars-for-hmac-checks', CGS_CONSENT_MODE: 'standalone' },
  });

  const requests = Array.from({ length: 8 }, (_, idx) => {
    const reqHex = String(idx + 1).padStart(48, '0');
    const tokHex = String(idx + 1).padStart(64, 'a');
    return handler(makeRequest(validPayload({ request_id: reqHex, token: tokHex })), { ip: `203.0.113.${idx + 1}` });
  });

  const responses = await Promise.all(requests);
  assert.equal(responses.every((r) => r.status === 200), true);
  const bodies = await Promise.all(responses.map((r) => r.json()));
  const codes = bodies.map((b) => b.reference_code).sort();
  assert.deepEqual(codes, [
    'CG-GA260001', 'CG-GA260002', 'CG-GA260003', 'CG-GA260004',
    'CG-GA260005', 'CG-GA260006', 'CG-GA260007', 'CG-GA260008',
  ]);
});

test('POST /handoff enforces idempotency per request_id, 24h token reuse with new change_id & click inheritance, and new code after 24h', async () => {
  const store = new MemoryBlobStore();
  let nowSec = Math.floor(Date.parse('2026-12-18T02:30:00Z') / 1000);
  const handler = createHandoffHandler({
    getStore: () => store,
    now: () => nowSec,
    env: { CGS_AUTH_SALT: 'test-salt-min-32-chars-for-hmac-checks', CGS_CONSENT_MODE: 'standalone' },
  });

  const token = 'c'.repeat(64);
  const r1 = await (await handler(makeRequest(validPayload({ request_id: '1'.repeat(48), token, click: { gclid: 'G1' } })), { ip: '203.0.113.20' })).json();
  assert.equal(r1.reference_code, 'CG-GA260001');

  // Same request_id replay -> identical code, NO duplicate event
  const r1Replay = await (await handler(makeRequest(validPayload({ request_id: '1'.repeat(48), token, click: { gclid: 'G1' } })), { ip: '203.0.113.20' })).json();
  assert.equal(r1Replay.reference_code, 'CG-GA260001');
  assert.equal((await store.list({ prefix: 'evt/' })).blobs.length, 1);

  // Within 24h, new request_id & same token without click params -> reuses CG-GA260001, creates event #2, inherits click G1
  nowSec += 3600;
  const r2 = await (await handler(makeRequest(validPayload({
    request_id: '2'.repeat(48),
    token,
    cta_context: 'final_cta',
    click: {},
  })), { ip: '203.0.113.20' })).json();
  assert.equal(r2.reference_code, 'CG-GA260001');
  const evt2 = await store.get('evt/000000000002', { type: 'json' });
  assert.equal(evt2.gclid, 'G1');
  assert.equal(evt2.wa_context, 'final_cta');

  // After 24h expiry -> allocates new CG-GA260002
  nowSec += 86401;
  const r3 = await (await handler(makeRequest(validPayload({
    request_id: '3'.repeat(48),
    token,
    cta_context: 'faq',
    click: { wbraid: 'W_New_1' },
  })), { ip: '203.0.113.20' })).json();
  assert.equal(r3.reference_code, 'CG-GA260002');
});

test('POST /handoff strips token and click IDs when standalone consent is rejected, while still issuing CG-GA code', async () => {
  const store = new MemoryBlobStore();
  const handler = createHandoffHandler({
    getStore: () => store,
    now: () => Math.floor(Date.parse('2026-12-18T02:30:00Z') / 1000),
    env: { CGS_AUTH_SALT: 'test-salt-min-32-chars-for-hmac-checks', CGS_CONSENT_MODE: 'standalone' },
  });

  const res = await handler(makeRequest(validPayload({
    token: 'd'.repeat(64),
    consent: { storage: false, advertising: false, analytics: false, version: 'draft-1' },
    click: { gclid: 'ShouldBeDropped' },
  })), { ip: '203.0.113.30' });

  assert.equal(res.status, 200);
  const body = await res.json();
  assert.equal(body.reference_code, 'CG-GA260001');
  const evt = await store.get('evt/000000000001', { type: 'json' });
  assert.equal(evt.gclid, '');
  assert.equal((await store.list({ prefix: 'tok/' })).blobs.length, 0);
});

test('POST /handoff rejects invalid payloads (400), enforces 30/min rate limit (429), and fails safe on >9999 capacity (503)', async () => {
  const store = new MemoryBlobStore();
  const handler = createHandoffHandler({
    getStore: () => store,
    now: () => Math.floor(Date.parse('2026-12-18T02:30:00Z') / 1000),
    env: { CGS_AUTH_SALT: 'test-salt-min-32-chars-for-hmac-checks', CGS_CONSENT_MODE: 'standalone' },
  });

  // Invalid payload -> 400
  const badPayload = await handler(makeRequest({
    ...validPayload(),
    landing_path: '/wrong-path/',
  }), { ip: '203.0.113.40' });
  assert.equal(badPayload.status, 400);

  // Rate limit: 30 requests allowed per IP/minute, 31st returns 429
  for (let i = 1; i <= 30; i += 1) {
    const r = await handler(makeRequest(validPayload({
      request_id: String(i).padStart(48, 'f'),
      token: '',
      consent: { storage: false, advertising: false, version: 'draft-1' },
      click: {},
    })), { ip: '203.0.113.50' });
    assert.equal(r.status, 200, `Expected 200 on request #${i}`);
  }
  const rateLimited = await handler(makeRequest(validPayload({
    request_id: '31'.padStart(48, 'f'),
    token: '',
    consent: { storage: false, advertising: false, version: 'draft-1' },
    click: {},
  })), { ip: '203.0.113.50' });
  assert.equal(rateLimited.status, 429);

  // Capacity > 9999 -> 503 fail-safe for graceful WA fallback without code
  await store.setJSON('state/allocator', { next_ref_id: 9999, next_change_id: 9999, years: { '2026': 9999 } });
  const overCap = await handler(makeRequest(validPayload({
    request_id: 'e'.repeat(48),
    token: '',
    consent: { storage: false, advertising: false, version: 'draft-1' },
    click: {},
  })), { ip: '203.0.113.60' });
  assert.equal(overCap.status, 503);
});
