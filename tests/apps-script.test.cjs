'use strict';

const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const code = fs.readFileSync(path.resolve(__dirname, '..', 'apps-script', 'Code.gs'), 'utf8');

function format(date, timezone, pattern) {
  const d = new Date(date.getTime() + 7 * 3600000);
  const iso = d.toISOString();
  if (pattern === 'HH:mm:ss') return iso.slice(11, 19);
  if (pattern === 'yyyy-MM-dd') return iso.slice(0, 10);
  return iso.slice(0, 19);
}

const ctx = vm.createContext({ Date, console, Utilities: { formatDate: format } });
vm.runInContext(code, ctx);

const clean = value => JSON.parse(JSON.stringify(value));
const now = Date.parse('2026-11-11T10:00:00Z');

function row(order = 'ORDER-1', ref = 'CG-GA260001', status = 'LUNAS') {
  return [ref, new Date('2026-11-10T17:00:00Z'), 0.5, 250000, 'Toko Maju', 'Repeat', '', '', '', order, status, ''];
}

function business(r) {
  return ctx.cgBusiness_(r, { [r[9].trim().toUpperCase()]: 1 }, now);
}

const settings = { verified: true, windowDays: 90, ageDays: 90, name: 'Purchase', currency: 'IDR' };
const match = {
  status: 'matched',
  event_id: 1,
  reference_id: 1,
  gclid: 'cg_click_abc123',
  gbraid: '',
  wbraid: '',
  click_observed_at: '2026-11-11T04:00:00Z',
};

test('UTC and CG-GA reference validation reject invalid dates and non-CG formats', () => {
  for (const v of ['2026-02-30T00:00:00Z', '2026-11-11 00:00:00', '2026-11-11T25:00:00Z']) {
    assert.throws(() => ctx.cgUtc_(v));
  }
  assert.equal(ctx.cgRef_('CG-GA260001'), true);
  assert.equal(ctx.cgRef_('CG-GA269999'), true);
  for (const v of ['KK-GA260001', 'CG-GA2601', 'CG-GA260000', 'CG-GA2610000']) {
    assert.equal(ctx.cgRef_(v), false);
  }
});

test('config enforces Citra Grosir HTTPS endpoint /wp-json/citra-handoff/v1/handoffs', () => {
  const saved = ctx.PropertiesService;
  const props = {
    CG_SYNC_API_URL: 'https://citragrosir.com/wp-json/citra-handoff/v1/handoffs',
    CG_SYNC_API_SECRET: 'a'.repeat(64),
    CG_SPREADSHEET_ID: 'sheet-cg-1',
    CG_LAST_CHANGE_ID: '0',
    CG_IMPORT_RULES_VERIFIED: 'false',
  };
  ctx.PropertiesService = { getScriptProperties: () => ({ getProperty: k => props[k] ?? null }) };
  try {
    const cfg = ctx.cgConfig_();
    assert.equal(cfg.verified, false);
    assert.equal(cfg.cursor, 0);
    props.CG_SYNC_API_URL = 'http://citragrosir.com/wp-json/citra-handoff/v1/handoffs';
    assert.throws(() => ctx.cgConfig_(), /HTTPS/);
    props.CG_SYNC_API_URL = 'https://citragrosir.com/wp-json/kk-offline/v1/handoffs';
    assert.throws(() => ctx.cgConfig_(), /HTTPS/);
  } finally {
    ctx.PropertiesService = saved;
  }
});

test('repeat and no-code LUNAS orders count as business Purchase; non-LUNAS and REFUND do not', () => {
  assert.equal(business(row()).valid, true);
  assert.equal(business(row('ORDER-2', '')).valid, true);
  assert.equal(business(row('ORDER-3', '', 'BELUM LUNAS')).valid, false);
  assert.equal(business(row('ORDER-4', 'CG-GA260001', 'REFUND')).valid, false);
  assert.equal(business(row('ORDER-5', 'CG-GA260001', 'BATAL')).valid, false);
  const zero = row();
  zero[3] = 0;
  assert.equal(business(zero).valid, false);
});

test('duplicate Order ID and malformed/future payment timestamps are rejected', () => {
  assert.match(ctx.cgBusiness_(row(), { 'ORDER-1': 2 }, now).reason, /duplikat/);
  const r = row();
  r[1] = '2026-11-11';
  assert.equal(business(r).valid, false);
  r[1] = new Date('2026-11-11T17:00:00Z');
  assert.equal(business(r).valid, false);
  r[1] = new Date('2026-11-10T18:00:00Z');
  assert.equal(business(r).valid, false);
});

test('attribution rejects future clicks and stays blocked while CG_IMPORT_RULES_VERIFIED is false', () => {
  const b = business(row());
  assert.equal(ctx.cgAttribution_(b, match, settings, now).reason, '');
  assert.throws(() => ctx.cgAttribution_(b, { ...match, click_observed_at: '2026-11-11T06:00:00Z' }, settings, now));
  assert.match(ctx.cgAttribution_(b, match, { ...settings, verified: false }, now).reason, /belum diverifikasi/);
  assert.equal(ctx.cgAttribution_(business(row('ORDER-2', '')), null, settings, now).tracking, 'Tanpa kode');
  assert.equal(ctx.cgAttribution_(b, { status: 'not_found' }, settings, now).tracking, 'Kode tidak ditemukan');
  assert.equal(ctx.cgAttribution_(b, { status: 'no_eligible_click' }, settings, now).tracking, 'Non-iklan');
});

test('upsert updates existing registry ID safely and rejects identity conflicts', () => {
  const a = ['CG-GA260001', 'old', '', '', new Date(), '/supplier-pakaian-dalam/', 'Konteks: faq', 1];
  const b = [...a];
  b[1] = 'new_gclid';
  const result = ctx.cgUpsertPlan_([a], [b, b]);
  assert.equal(result.length, 1);
  assert.equal(result[0][1], 'new_gclid');
  assert.deepEqual(clean(ctx.cgUpsertPlan_(result, [b])), clean(result));
  assert.throws(() => ctx.cgUpsertPlan_([a, a], []));
  assert.throws(() => ctx.cgUpsertPlan_([a], [[...a.slice(0, 7), 2]]));
});

test('batch validator enforces /supplier-pakaian-dalam/, allowed CTA contexts, and monotonic cursor', () => {
  const item = {
    id: 1,
    change_id: 12,
    reference_code: 'CG-GA260001',
    gclid: 'abc_123',
    created_at: '2026-11-11T04:00:00Z',
    wa_context: 'faq',
    landing_page: '/supplier-pakaian-dalam/',
  };
  assert.equal(ctx.cgValidateBatch_({ data: [item], last_change_id: 12, has_more: false }, 11).length, 1);
  assert.throws(() => ctx.cgValidateBatch_({ data: [{ ...item, landing_page: '/grosir/' }], last_change_id: 12, has_more: false }, 11));
  assert.throws(() => ctx.cgValidateBatch_({ data: [item, item], last_change_id: 12, has_more: false }, 11));
  assert.throws(() => ctx.cgValidateBatch_({ data: [], last_change_id: 11, has_more: true }, 11));
});

test('formula injection guard and Upload snapshot formula invariants', () => {
  assert.equal(ctx.cgSafe_('=HYPERLINK("https://evil.test")').charAt(0), "'");
  assert.equal(ctx.cgSafe_('+SUM(A1:A9)').charAt(0), "'");
  const r = row();
  const b = business(r);
  const a = ctx.cgAttribution_(b, match, settings, now);
  const out = ctx.cgUploadRow_(r, 502, b, a, settings, now);
  assert.equal(out.length, 16);
  assert.match(out[0], /IFERROR\(AND\(.*NOW\(\)-M502/);
  assert.match(out[1], /Closing!J502="ORDER-1"/);
  assert.equal(out[1].includes('SUMPRODUCT'), false);
  assert.match(out[1], /ISFORMULA\(Closing!I502\),NOT\(ISERROR\(Closing!I502\)\),Closing!I502=""/);
  assert.match(out[1], /rekonsiliasi ulang/);
});

test('cursor is never committed when sheet write fails', () => {
  let committed = false;
  ctx.PropertiesService = { getScriptProperties: () => ({ setProperty() { committed = true; } }) };
  const item = {
    id: 1,
    change_id: 1,
    reference_code: 'CG-GA260001',
    created_at: '2026-11-11T04:00:00Z',
    wa_context: 'final_cta',
    landing_page: '/supplier-pakaian-dalam/',
  };
  const original = ctx.cgFetch_;
  ctx.cgFetch_ = () => ({ data: [item], last_change_id: 1, has_more: false });
  const range = { setNumberFormat() { return this; }, setValues() { throw Error('write failed'); } };
  const sheet = { getLastRow: () => 1, getMaxRows: () => 1000, getRange: () => range };
  assert.throws(() => ctx.cgSync_({ getSheetByName: () => sheet }, { cursor: 0, url: 'https://citragrosir.com/wp-json/citra-handoff/v1/handoffs' }, Date.now()));
  assert.equal(committed, false);
  ctx.cgFetch_ = original;
});

test('reconcile scales >500 rows, expands Upload capacity, and cgOnEdit fails closed', () => {
  const closingData = Array.from({ length: 540 }, (_, i) => [
    'CG-GA260001',
    new Date('2026-11-10T17:00:00Z'),
    0.5,
    180000,
    '',
    i % 2 ? 'Repeat' : 'Baru',
    '',
    '',
    '',
    `CG-ORD-${i + 1}`,
    'Lunas',
    '',
  ]);
  const sheets = {
    Closing: {
      rows: closingData,
      written: {},
      maxRows: 1000,
      maxCols: 12,
      getLastRow() { return this.rows.length + 1; },
      getMaxRows() { return this.maxRows; },
      getMaxColumns() { return this.maxCols; },
      getRange(r, c, nr, nc) {
        const self = this;
        return {
          getValues() { return self.rows.slice(r - 2, r - 2 + nr).map(x => x.slice(c - 1, c - 1 + nc)); },
          setValues(v) { self.written[`${r}:${c}:${nr}:${nc}`] = v; },
          clearContent() { self.written[`clear:${r}:${c}:${nr}:${nc}`] = true; },
        };
      },
    },
    Upload: {
      rows: Array.from({ length: 499 }, () => Array(16).fill('')),
      maxRows: 500,
      maxCols: 16,
      inserted: null,
      getLastRow() { return this.rows.length + 1; },
      getMaxRows() { return this.maxRows; },
      getMaxColumns() { return this.maxCols; },
      insertRowsAfter(a, b) { this.inserted = [a, b]; this.maxRows += b; },
      getRange(r, c, nr, nc) {
        const self = this;
        return {
          copyTo() {},
          setNumberFormat() { return this; },
          clearContent() { self.rows = self.rows.map(() => Array(16).fill('')); },
          setValues(v) {
            for (let i = 0; i < v.length; i++) {
              if (!self.rows[r - 2 + i]) self.rows[r - 2 + i] = Array(16).fill('');
              for (let j = 0; j < v[i].length; j++) self.rows[r - 2 + i][c - 1 + j] = v[i][j];
            }
          },
        };
      },
    },
    'Klik WA': {
      getLastRow() { return 2; },
      getRange() { return { getValues() { return [[77]]; } }; },
    },
    Pengaturan: {
      getRange() { return { getValues() { return [['Purchase'], ['IDR'], ['+07:00'], ['Ya'], [0.5], [90], [90]]; } }; },
    },
  };

  const origFetch = ctx.cgFetch_;
  const origSS = ctx.SpreadsheetApp;
  ctx.SpreadsheetApp = { CopyPasteType: { PASTE_FORMAT: 'format' }, flush() {} };
  ctx.cgFetch_ = (cfg, url, body) => ({
    success: true,
    data: body.purchases.map(p => ({
      key: p.key,
      status: 'matched',
      event_id: 10,
      reference_id: 77,
      gclid: 'cg_g1',
      gbraid: '',
      wbraid: '',
      click_observed_at: '2026-11-11T04:00:00Z',
    })),
  });
  try {
    ctx.cgReconcile_(
      { getSheetByName: n => sheets[n] },
      { url: 'https://citragrosir.com/wp-json/citra-handoff/v1/handoffs', secret: 's'.repeat(64), verified: true },
      Date.now()
    );
    assert.deepEqual(sheets.Upload.inserted, [500, 41]);
    assert.equal(sheets.Upload.rows[539][9], 'CG-ORD-540');
    assert.equal(sheets.Upload.rows[539][11], 2);
    assert.match(sheets.Closing.written['2:8:540:2'][0][1], /ARRAYFORMULA/);

    sheets.Closing.rows = closingData.slice(0, 2);
    ctx.cgOnEdit({ source: { getSheetByName: n => sheets[n] }, range: { getSheet: () => ({ getName: () => 'Closing' }) } });
    assert.equal(sheets.Upload.rows[0][0], 'Tidak');
    assert.equal(sheets.Upload.rows[2][0], '');
  } finally {
    ctx.cgFetch_ = origFetch;
    ctx.SpreadsheetApp = origSS;
  }
});

test('T3 (#9): sync failure before reconcile invalidates stale Upload readiness and recovers on next run', () => {
  const paidDate = new Date('2026-11-10T17:00:00Z');
  const closingRows = [
    ['CG-GA260001', paidDate, 0.5, 200000, 'Toko A', 'Baru', '', '', '', 'CG-ORD-1', 'LUNAS', ''],
  ];
  const uploadRows = [['Ya', '', 'cg_g1', '', '', 'Purchase', '2026-11-11T12:00:00+07:00', 200000, 'IDR', 'CG-ORD-1', 'Baru', 2, paidDate, paidDate, '', 'CG-ORD-1']];
  let summaryStatus = '';
  const propStore = {
    CG_SYNC_API_URL: 'https://citragrosir.com/wp-json/citra-handoff/v1/handoffs',
    CG_SYNC_API_SECRET: 's'.repeat(64),
    CG_SPREADSHEET_ID: 'sheet-cg-1',
    CG_LAST_CHANGE_ID: '0',
    CG_IMPORT_RULES_VERIFIED: 'true',
  };

  const mockSheets = {
    Upload: {
      rows: uploadRows,
      maxRows: 100,
      maxCols: 16,
      getLastRow() { return this.rows.length + 1; },
      getMaxRows() { return this.maxRows; },
      getMaxColumns() { return this.maxCols; },
      insertRowsAfter(a, b) { this.maxRows += b; },
      getRange(r, c, nr, nc) {
        const self = this;
        return {
          copyTo() {},
          setNumberFormat() { return this; },
          clearContent() { self.rows = self.rows.map(() => Array(16).fill('')); },
          setValues(v) {
            for (let i = 0; i < v.length; i++) {
              if (!self.rows[r - 2 + i]) self.rows[r - 2 + i] = Array(16).fill('');
              for (let j = 0; j < v[i].length; j++) self.rows[r - 2 + i][c - 1 + j] = v[i][j];
            }
          },
        };
      },
    },
    Closing: {
      rows: closingRows,
      getLastRow() { return this.rows.length + 1; },
      getRange(r, c, nr, nc) {
        const self = this;
        return {
          getValues() { return self.rows.slice(r - 2, r - 2 + nr).map(x => x.slice(c - 1, c - 1 + nc)); },
          setValues() {},
          clearContent() {},
        };
      },
    },
    'Klik WA': {
      getLastRow() { return 2; },
      getRange(r) {
        if (r === 'A1:H1') return { getDisplayValues: () => [['Kode Ref', '', '', '', '', '', '', '(bantu) Lead ID']] };
        return {
          getValues: () => [['CG-GA260001', 'cg_g1', '', '', paidDate, '/supplier-pakaian-dalam/', 'Konteks: faq', 1]],
          setNumberFormat() { return this; },
          setValues() {},
        };
      },
    },
    Panduan: {},
    Ringkasan: {
      getRange() { return { setValue(v) { summaryStatus = v; } }; },
    },
    Pengaturan: {
      getRange() { return { getValues() { return [['Purchase'], ['IDR'], ['+07:00'], ['Ya'], [0.5], [90], [90]]; } }; },
    },
  };

  const saved = {
    Props: ctx.PropertiesService,
    SS: ctx.SpreadsheetApp,
    Fetch: ctx.cgFetch_,
    Lock: ctx.LockService,
    Logger: ctx.Logger,
  };

  ctx.PropertiesService = {
    getScriptProperties: () => ({
      getProperty: k => propStore[k] ?? null,
      setProperty: (k, v) => { propStore[k] = String(v); },
      deleteProperty: k => { delete propStore[k]; },
    }),
  };
  ctx.LockService = { getScriptLock: () => ({ tryLock: () => true, releaseLock() {} }) };
  ctx.Logger = { log() {} };
  ctx.SpreadsheetApp = {
    CopyPasteType: { PASTE_FORMAT: 'format' },
    flush() {},
    openById: () => ({
      getSheets: () => ctx.CG.tabs.map(name => ({ getName: () => name })),
      getSpreadsheetTimeZone: () => ctx.CG.timezone,
      getSheetByName: name => mockSheets[name],
    }),
  };

  try {
    // 1. Simulate sync API failure -> stale 'Ya' in Upload!A2 MUST be cleared to 'Tidak'
    ctx.cgFetch_ = () => { throw new Error('API HTTP 503'); };
    assert.throws(() => ctx.syncWaLeadsToSheet(), /sync\/rekonsiliasi gagal/);
    assert.equal(mockSheets.Upload.rows[0][0], 'Tidak');
    assert.match(mockSheets.Upload.rows[0][1], /Sinkronisasi sedang berjalan\/belum selesai/);
    assert.match(summaryStatus, /gagal/);

    // 2. Simulate recovery on next run -> Upload!A2 receives readiness formula again
    ctx.cgFetch_ = (cfg, url, body) => {
      if (!body) return { success: true, data: [], last_change_id: 0, has_more: false };
      return {
        success: true,
        data: body.purchases.map(p => ({
          key: p.key,
          status: 'matched',
          event_id: 1,
          reference_id: 1,
          gclid: 'cg_g1',
          gbraid: '',
          wbraid: '',
          click_observed_at: '2026-11-11T04:00:00Z',
        })),
      };
    };
    ctx.syncWaLeadsToSheet();
    assert.match(mockSheets.Upload.rows[0][0], /^=IF\(IFERROR\(AND\(/);
    assert.match(summaryStatus, /berhasil/);
  } finally {
    ctx.PropertiesService = saved.Props;
    ctx.SpreadsheetApp = saved.SS;
    ctx.cgFetch_ = saved.Fetch;
    ctx.LockService = saved.Lock;
    ctx.Logger = saved.Logger;
  }
});

test('T9 (#6): cgSync_ skips reading Klik WA on empty batch and writes only changed row blocks (8 cells for 1 update in 6100 rows)', () => {
  const existing = Array.from({ length: 6100 }, (_, i) => [
    'CG-GA26' + String(i + 1).padStart(4, '0'),
    'g' + (i + 1),
    '',
    '',
    new Date('2026-11-11T00:00:00Z'),
    '/supplier-pakaian-dalam/',
    'Konteks: faq',
    i + 1,
  ]);
  const metrics = { reads: 0, writes: 0, cellsWritten: 0, cursor: '0' };
  const sheet = {
    rows: existing.map(r => r.slice()),
    maxRows: 10000,
    maxCols: 8,
    getLastRow() { return this.rows.length + 1; },
    getMaxRows() { return this.maxRows; },
    getMaxColumns() { return this.maxCols; },
    insertRowsAfter(a, b) { this.maxRows += b; },
    getRange(r, c, nr, nc) {
      const self = this;
      return {
        copyTo() {},
        setNumberFormat() { return this; },
        getValues() {
          metrics.reads++;
          return self.rows.slice(r - 2, r - 2 + nr).map(x => x.slice(c - 1, c - 1 + nc));
        },
        setValues(vals) {
          metrics.writes++;
          for (const v of vals) metrics.cellsWritten += v.length;
          for (let i = 0; i < vals.length; i++) {
            if (!self.rows[r - 2 + i]) self.rows[r - 2 + i] = Array(8).fill('');
            for (let j = 0; j < vals[i].length; j++) self.rows[r - 2 + i][c - 1 + j] = vals[i][j];
          }
        },
      };
    },
  };

  const savedProps = ctx.PropertiesService;
  const savedSS = ctx.SpreadsheetApp;
  const savedFetch = ctx.cgFetch_;
  ctx.PropertiesService = {
    getScriptProperties: () => ({
      setProperty(k, v) { if (k === 'CG_LAST_CHANGE_ID') metrics.cursor = String(v); },
    }),
  };
  ctx.SpreadsheetApp = { CopyPasteType: { PASTE_FORMAT: 'format' }, flush() {} };

  try {
    // 1. Empty batch -> 0 reads, 0 writes
    ctx.cgFetch_ = () => ({ success: true, data: [], last_change_id: 0, has_more: false });
    ctx.cgSync_({ getSheetByName: () => sheet }, { url: 'https://citragrosir.com/wp-json/citra-handoff/v1/handoffs', cursor: 0 }, Date.now());
    assert.equal(metrics.reads, 0);
    assert.equal(metrics.writes, 0);

    // 2. Single lead update in 6100-row registry -> 1 read, 1 write, 8 cells written
    ctx.cgFetch_ = () => ({
      success: true,
      has_more: false,
      last_change_id: 42,
      data: [{
        change_id: 42,
        id: 6100,
        reference_code: 'CG-GA266100',
        gclid: 'g6100_updated',
        gbraid: '',
        wbraid: '',
        created_at: '2026-11-11T01:00:00Z',
        landing_page: '/supplier-pakaian-dalam/',
        wa_context: 'final_cta',
      }],
    });
    ctx.cgSync_({ getSheetByName: () => sheet }, { url: 'https://citragrosir.com/wp-json/citra-handoff/v1/handoffs', cursor: 0 }, Date.now());
    assert.equal(metrics.reads, 1);
    assert.equal(metrics.writes, 1);
    assert.equal(metrics.cellsWritten, 8);
    assert.equal(sheet.rows[6099][1], 'g6100_updated');
    assert.equal(metrics.cursor, '42');
  } finally {
    ctx.PropertiesService = savedProps;
    ctx.SpreadsheetApp = savedSS;
    ctx.cgFetch_ = savedFetch;
  }
});
