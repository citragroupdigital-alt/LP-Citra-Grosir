/**
 * Citra Grosir Offline Conversion Sync & Reconciliation v1.1.0 (newcitragrosir.my.id + UTM)
 * Copy into a bound native Google Sheets Apps Script project (6-tab Citra Grosir workbook).
 *
 * Script Properties required:
 * - CG_SYNC_API_URL           : https://newcitragrosir.my.id/wp-json/citra-handoff/v1/handoffs
 * - CG_SYNC_API_SECRET        : 64-char secret matching CGS_SYNC_SECRET (Vercel Production) or WP Admin
 * - CG_SPREADSHEET_ID         : Target Google Sheets file ID
 * - CG_LAST_CHANGE_ID         : Initial "0" (managed monotonically by script)
 * - CG_IMPORT_RULES_VERIFIED  : Initial "false" (blocks Upload readiness until Google Ads import rules are verified)
 *
 * Scope guardrail:
 * - NO automatic upload to Google Ads.
 * - NO WhatsApp sending.
 * - CS owns Closing A:G and J:K; Apps Script owns Klik WA, Closing H/I/L, Upload A:P, Ringkasan C12.
 */

var CG = Object.freeze({
  tabs: ['Upload', 'Closing', 'Klik WA', 'Panduan', 'Ringkasan', 'Pengaturan'],
  timezone: 'Asia/Jakarta',
  defaultApiHost: 'newcitragrosir.my.id',
  landingPaths: ['/supplier-pakaian-dalam/', '/'],
  contexts: ['header', 'hero', 'category', 'faq', 'sticky', 'final_cta', 'footer'],
  utmKeys: ['utm_source', 'utm_medium', 'utm_campaign', 'utm_term', 'utm_content'],
  pageLimit: 100,
  syncMaxPages: 25,
  syncFetchMaxMs: 120000,
  maxMs: 240000,
  handler: 'syncWaLeadsToSheet',
  editHandler: 'cgOnEdit',
});

function cgConfig_() {
  var p = PropertiesService.getScriptProperties();
  var url = (p.getProperty('CG_SYNC_API_URL') || '').trim().replace(/\/$/, '');
  var secret = p.getProperty('CG_SYNC_API_SECRET') || '';
  var id = p.getProperty('CG_SPREADSHEET_ID') || '';
  var cursor = Number(p.getProperty('CG_LAST_CHANGE_ID') || 0);
  if (!/^https:\/\/[a-z0-9.-]+(?::\d+)?\/(?:[a-z0-9_-]+\/)*wp-json\/citra-handoff\/v1\/handoffs$/i.test(url)) {
    throw Error('URL API HTTPS tidak valid (harus .../wp-json/citra-handoff/v1/handoffs).');
  }
  if (secret.length < 32 || !id || !Number.isSafeInteger(cursor) || cursor < 0) {
    throw Error('Script Properties belum lengkap atau cursor tidak valid.');
  }
  return {
    url: url,
    secret: secret,
    id: id,
    cursor: cursor,
    verified: p.getProperty('CG_IMPORT_RULES_VERIFIED') === 'true',
  };
}

function cgBook_(cfg) {
  var ss = SpreadsheetApp.openById(cfg.id);
  var names = ss.getSheets().map(function(s) { return s.getName(); });
  if (JSON.stringify(names) !== JSON.stringify(CG.tabs)) {
    throw Error('Enam nama dan urutan tab harus sesuai template Citra Grosir.');
  }
  if (ss.getSpreadsheetTimeZone() !== CG.timezone) {
    throw Error('Timezone spreadsheet wajib Asia/Jakarta.');
  }
  var h = ss.getSheetByName('Klik WA').getRange('A1:H1').getDisplayValues()[0];
  if (h[0] !== 'Kode Ref' || h[7] !== '(bantu) Lead ID') {
    throw Error('Header tab Klik WA tidak sesuai kontrak.');
  }
  return ss;
}

function cgSafe_(value) {
  var text = String(value == null ? '' : value).replace(/[\u0000-\u001f\u007f]/g, ' ').trim();
  return /^[=+\-@]/.test(text) ? "'" + text : text;
}

function cgRef_(value) {
  return /^CG-GA\d{2}(?!0000)\d{4}$/.test(value);
}

function cgUtc_(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\dZ$/.test(value)) {
    throw Error('Timestamp harus ISO UTC.');
  }
  var date = new Date(value);
  if (isNaN(date.getTime()) || date.toISOString().replace('.000Z', 'Z') !== value) {
    throw Error('Timestamp tidak valid.');
  }
  return date;
}

function cgFetch_(cfg, url, body) {
  var options = {
    method: body ? 'post' : 'get',
    headers: { Authorization: 'Bearer ' + cfg.secret, Accept: 'application/json' },
    followRedirects: false,
    muteHttpExceptions: true,
    validateHttpsCertificates: true,
  };
  if (body) {
    options.contentType = 'application/json';
    options.payload = JSON.stringify(body);
  }
  var res = UrlFetchApp.fetch(url, options);
  if (res.getResponseCode() !== 200) {
    throw Error('API HTTP ' + res.getResponseCode() + '; periksa konfigurasi/secret/cursor.');
  }
  var data;
  try {
    data = JSON.parse(res.getContentText());
  } catch (_) {
    throw Error('Respons API bukan JSON.');
  }
  if (!data || data.success !== true || !Array.isArray(data.data)) {
    throw Error('Kontrak respons API tidak sesuai.');
  }
  return data;
}

function cgCapacity_(sheet, last) {
  var max = sheet.getMaxRows();
  if (last > max) {
    sheet.insertRowsAfter(max, last - max);
    sheet.getRange(Math.min(2, max), 1, 1, sheet.getMaxColumns())
      .copyTo(sheet.getRange(max + 1, 1, last - max, sheet.getMaxColumns()), SpreadsheetApp.CopyPasteType.PASTE_FORMAT, false);
  }
}

function cgApiHost_(url) {
  var m = String(url || '').match(/^https:\/\/([^/?#]+)/i);
  if (!m) return '';
  var authority = m[1];
  var at = authority.lastIndexOf('@');
  return (at >= 0 ? authority.slice(at + 1) : authority).toLowerCase();
}

function cgValidateUtm_(raw) {
  var out = Object.create(null);
  CG.utmKeys.forEach(function(k) { out[k] = ''; });
  if (raw === undefined) return out;
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    throw Error('UTM tidak valid.');
  }
  Object.keys(raw).forEach(function(k) {
    if (!CG.utmKeys.includes(k)) {
      throw Error('Key UTM tidak valid.');
    }
    var val = raw[k] === undefined ? '' : raw[k];
    if (typeof val !== 'string' || val.length > 128) {
      throw Error('Nilai UTM tidak valid.');
    }
    out[k] = cgSafe_(val).replace(/\|/g, '/');
  });
  return out;
}

function cgFormatContext_(waContext, utm) {
  var parts = [];
  if (utm.utm_source && utm.utm_medium) parts.push('utm: ' + utm.utm_source + '/' + utm.utm_medium);
  else if (utm.utm_source) parts.push('utm: ' + utm.utm_source);
  else if (utm.utm_medium) parts.push('medium: ' + utm.utm_medium);
  if (utm.utm_campaign) parts.push('camp: ' + utm.utm_campaign);
  if (utm.utm_term) parts.push('term: ' + utm.utm_term);
  if (utm.utm_content) parts.push('content: ' + utm.utm_content);
  return 'Konteks: ' + waContext + (parts.length ? ' | ' + parts.join(' | ') : '');
}

function cgValidateBatch_(response, cursor) {
  if (typeof response.has_more !== 'boolean' || !Number.isSafeInteger(response.last_change_id)) {
    throw Error('Cursor respons tidak valid.');
  }
  var max = cursor;
  var rows = response.data.map(function(item) {
    if (!Number.isSafeInteger(item.change_id) || item.change_id <= max ||
        !Number.isSafeInteger(item.id) || item.id < 1 ||
        !cgRef_(item.reference_code) ||
        !CG.landingPaths.includes(item.landing_page) ||
        !CG.contexts.includes(item.wa_context)) {
      throw Error('Record sync tidak valid.');
    }
    max = item.change_id;
    var ids = ['gclid', 'gbraid', 'wbraid'].map(function(k) {
      var v = item[k] || '';
      if (typeof v !== 'string' || (v && !/^[A-Za-z0-9_-]{1,512}$/.test(v))) {
        throw Error('Click ID tidak valid.');
      }
      return cgSafe_(v);
    });
    var utm = cgValidateUtm_(item.utm);
    return [
      item.reference_code,
      ids[0],
      ids[1],
      ids[2],
      cgUtc_(item.created_at),
      item.landing_page,
      cgFormatContext_(item.wa_context, utm),
      item.id,
    ];
  });
  if (max !== response.last_change_id || (!rows.length && response.has_more)) {
    throw Error('Cursor tidak konsisten.');
  }
  return rows;
}

function cgUpsertPlan_(existing, changes) {
  var rows = existing.map(function(r) { return r.slice(); });
  var index = Object.create(null);
  var codes = Object.create(null);
  var touched = Object.create(null);
  rows.forEach(function(r, i) {
    if (r[7] === '') return;
    var id = String(r[7]);
    if (index[id] !== undefined || codes[r[0]] !== undefined) {
      throw Error('Registry duplikat di Klik WA; perbaiki sebelum sync.');
    }
    index[id] = i;
    codes[r[0]] = id;
  });
  changes.forEach(function(row) {
    var id = String(row[7]);
    if (codes[row[0]] !== undefined && codes[row[0]] !== id) {
      throw Error('Reference Code berubah identitas.');
    }
    var targetIdx;
    if (index[id] !== undefined) {
      if (rows[index[id]][0] !== row[0]) {
        throw Error('ID registry berubah kode.');
      }
      targetIdx = index[id];
      rows[targetIdx] = row;
    } else {
      targetIdx = rows.length;
      index[id] = targetIdx;
      rows.push(row);
    }
    touched[targetIdx] = true;
    codes[row[0]] = id;
  });
  Object.defineProperty(rows, 'touched', {
    value: Object.keys(touched).map(Number).sort(function(a, b) { return a - b; }),
  });
  return rows;
}

function cgSync_(ss, cfg, started) {
  var props = PropertiesService.getScriptProperties();
  var cursor = cfg.cursor;
  var changes = [];
  for (var page = 0; page < CG.syncMaxPages && Date.now() - started < CG.syncFetchMaxMs; page++) {
    var res = cgFetch_(cfg, cfg.url + '?after_change_id=' + cursor + '&limit=' + CG.pageLimit);
    var batch = cgValidateBatch_(res, cursor);
    if (!batch.length) break;
    Array.prototype.push.apply(changes, batch);
    cursor = res.last_change_id;
    if (!res.has_more) break;
  }
  if (!changes.length) return;
  var sheet = ss.getSheetByName('Klik WA');
  var rawExisting = sheet.getLastRow() > 1
    ? sheet.getRange(2, 1, sheet.getLastRow() - 1, 8).getValues()
    : [];
  while (rawExisting.length && rawExisting[rawExisting.length - 1][7] === '') {
    rawExisting.pop();
  }
  var existing = rawExisting.filter(function(r) { return r[7] !== ''; });
  var hadGap = existing.length !== rawExisting.length;
  var planned = cgUpsertPlan_(existing, changes);
  cgCapacity_(sheet, planned.length + 1);
  var runs = [];
  if (hadGap) {
    runs.push([0, planned.length]);
  } else {
    var indices = planned.touched || [];
    for (var i = 0; i < indices.length; i++) {
      var start = indices[i];
      var end = start;
      while (i + 1 < indices.length && indices[i + 1] === end + 1) {
        i++;
        end = indices[i];
      }
      runs.push([start, end - start + 1]);
    }
  }
  runs.forEach(function(run) {
    var rStart = run[0] + 2;
    var len = run[1];
    sheet.getRange(rStart, 1, len, 4).setNumberFormat('@');
    sheet.getRange(rStart, 6, len, 2).setNumberFormat('@');
    sheet.getRange(rStart, 5, len, 1).setNumberFormat('yyyy-mm-dd hh:mm:ss');
    sheet.getRange(rStart, 1, len, 8).setValues(planned.slice(run[0], run[0] + len));
  });
  SpreadsheetApp.flush();
  props.setProperty('CG_LAST_CHANGE_ID', String(cursor));
}

function cgOrderKey_(value) {
  return String(value == null ? '' : value).trim().toUpperCase();
}

function cgPaidAt_(date, time) {
  if (!(date instanceof Date) || isNaN(date.getTime()) || Utilities.formatDate(date, CG.timezone, 'HH:mm:ss') !== '00:00:00') {
    throw Error('Tanggal bayar invalid.');
  }
  var clock;
  if (time instanceof Date && !isNaN(time.getTime())) {
    clock = Utilities.formatDate(time, CG.timezone, 'HH:mm:ss');
  } else if (typeof time === 'number' && isFinite(time) && time >= 0 && time < 1) {
    var sec = Math.min(86399, Math.round(time * 86400));
    clock = [Math.floor(sec / 3600), Math.floor(sec % 3600 / 60), sec % 60]
      .map(function(n) { return String(n).padStart(2, '0'); })
      .join(':');
  } else {
    throw Error('Jam bayar invalid.');
  }
  return new Date(Utilities.formatDate(date, CG.timezone, 'yyyy-MM-dd') + 'T' + clock + '+07:00');
}

function cgBusiness_(row, counts, now) {
  var key = cgOrderKey_(row[9]);
  var hasInput = [0, 1, 2, 3, 4, 5, 6, 9, 10].some(function(i) { return row[i] !== '' && row[i] != null; });
  if (!hasInput) return { empty: true, valid: false, reason: '' };
  var reason = '';
  if (/^CONTOH/i.test(String(row[6]).trim())) reason = 'Baris contoh';
  else if (cgOrderKey_(row[10]) !== 'LUNAS') reason = 'Pembayaran belum LUNAS';
  else if (!key || key.length > 64) reason = 'Order ID wajib, maksimal 64 karakter';
  else if (counts[key] !== 1) reason = 'Order ID duplikat';
  else if (typeof row[3] !== 'number' || !isFinite(row[3]) || row[3] <= 0) reason = 'Nilai Purchase harus positif';
  var paid;
  if (!reason) {
    try {
      paid = cgPaidAt_(row[1], row[2]);
    } catch (_) {
      reason = 'Tanggal/jam pembayaran invalid';
    }
    if (paid && (paid.getTime() > now || paid.getTime() < 0)) {
      reason = 'Waktu pembayaran invalid/masa depan';
    }
  }
  return {
    empty: false,
    valid: !reason,
    reason: reason,
    key: key,
    duplicate: Boolean(key && counts[key] > 1),
    paid: paid,
    reference: cgOrderKey_(row[0]),
  };
}

function cgAttribution_(business, match, settings, now) {
  if (!business.valid) return { reason: business.reason, tracking: '', match: null };
  if (!business.reference) return { reason: 'Tanpa kode referensi', tracking: 'Tanpa kode' };
  if (!cgRef_(business.reference)) return { reason: 'Kode referensi invalid', tracking: 'Kode invalid' };
  if (!match) return { reason: 'Rekonsiliasi belum selesai', tracking: 'Belum diperiksa' };
  if (match.status === 'not_found') return { reason: 'Kode tidak ditemukan/retensi berakhir', tracking: 'Kode tidak ditemukan' };
  if (match.status === 'no_eligible_click') return { reason: 'Tidak ada klik iklan sebelum pembayaran', tracking: 'Non-iklan' };
  if (match.status !== 'matched') throw Error('Status lookup invalid.');
  var observed = cgUtc_(match.click_observed_at);
  if (observed > business.paid || observed.getTime() > now ||
      !['gclid', 'gbraid', 'wbraid'].some(function(k) { return typeof match[k] === 'string' && /^[A-Za-z0-9_-]{1,512}$/.test(match[k]); })) {
    throw Error('Kronologi/Click ID lookup invalid.');
  }
  ['gclid', 'gbraid', 'wbraid'].forEach(function(k) {
    if (match[k] && !/^[A-Za-z0-9_-]{1,512}$/.test(match[k])) throw Error('Click ID lookup invalid.');
  });
  var reason = '';
  if (!settings.verified || !(settings.windowDays > 0) || !(settings.ageDays > 0)) {
    reason = 'Aturan impor belum diverifikasi';
  } else if (business.paid - observed > settings.windowDays * 86400000) {
    reason = 'Di luar conversion window';
  } else if (now - observed > settings.ageDays * 86400000) {
    reason = 'Click ID melewati usia impor';
  }
  return { reason: reason, tracking: 'Terlacak', match: match, observed: observed };
}

function cgLiteral_(v) {
  return '"' + String(v == null ? '' : v).replace(/"/g, '""') + '"';
}

function cgSerial_(date) {
  return (date.getTime() + 7 * 3600000) / 86400000 + 25569;
}

function cgSnapshotGuard_(row, n) {
  return [0, 1, 2, 3, 5, 6, 9, 10].map(function(i) {
    var v = row[i];
    var col = String.fromCharCode(65 + i);
    if (v instanceof Date) {
      var serial = cgSerial_(v);
      if (i === 2) {
        var clock = Utilities.formatDate(v, CG.timezone, 'HH:mm:ss').split(':').map(Number);
        serial = (clock[0] * 3600 + clock[1] * 60 + clock[2]) / 86400;
      }
      return 'ABS(N(Closing!' + col + n + ')-' + serial + ')<0.00000002';
    }
    return 'Closing!' + col + n + '=' + (typeof v === 'number' ? v : cgLiteral_(v));
  }).join(',');
}

function cgUploadRow_(row, n, business, attr, settings, runStamp) {
  if (business.empty) return Array(16).fill('');
  var match = attr.match || {};
  var observed = attr.observed || '';
  var fingerprint = cgSnapshotGuard_(row, n);
  var expectedDup = business.duplicate ? '"Order ID duplikat"' : '""';
  var duplicateCheck = ',ISFORMULA(Closing!I' + n + '),NOT(ISERROR(Closing!I' + n + ')),Closing!I' + n + '=' + expectedDup;
  var checks = fingerprint + duplicateCheck +
    ',Pengaturan!B2=' + cgLiteral_(settings.name) +
    ',Pengaturan!B3=' + cgLiteral_(settings.currency) +
    ',Pengaturan!B7=' + Number(settings.ageDays || 0) +
    ',Pengaturan!B8=' + Number(settings.windowDays || 0);
  var reason = '=IF(IFERROR(AND(' + checks + '),FALSE),' + cgLiteral_(attr.reason || '') + ',"Data berubah; rekonsiliasi ulang")';
  var ready = '=IF(IFERROR(AND(B' + n + '="",ISNUMBER(M' + n + '),N' + n + '>=M' + n +
    ',N' + n + '-M' + n + '<=Pengaturan!B8,NOW()-M' + n + '<=Pengaturan!B7,NOW()<=' + (cgSerial_(new Date(runStamp)) + 1) + '),FALSE),"Ya","Tidak")';
  return [
    ready,
    reason,
    cgSafe_(match.gclid),
    cgSafe_(match.gbraid),
    cgSafe_(match.wbraid),
    cgSafe_(settings.name),
    business.paid ? Utilities.formatDate(business.paid, CG.timezone, "yyyy-MM-dd'T'HH:mm:ss") + '+07:00' : '',
    business.valid ? row[3] : '',
    cgSafe_(settings.currency),
    cgSafe_(business.key),
    cgSafe_(row[5]),
    '',
    observed,
    business.paid || '',
    business.duplicate ? 'Order ID duplikat' : '',
    '=UPPER(TRIM(Closing!J' + n + '&""))',
  ];
}

function cgCsInput_(r) {
  return [r[0], r[1], r[2], r[3], r[4], r[5], r[6], r[9], r[10]];
}

function cgReconcile_(ss, cfg, started) {
  var closing = ss.getSheetByName('Closing');
  var upload = ss.getSheetByName('Upload');
  var raw = closing.getRange(2, 1, Math.max(1, closing.getLastRow() - 1), 12).getValues();
  while (raw.length && ![0, 1, 2, 3, 4, 5, 6, 9, 10].some(function(i) { return raw[raw.length - 1][i] !== ''; })) {
    raw.pop();
  }
  var oldRows = Math.max(1, upload.getLastRow() - 1, raw.length);
  cgCapacity_(upload, oldRows + 1);
  // Fail closed before any remote API request. Never touch CS input columns.
  upload.getRange(2, 1, oldRows, 16).clearContent();
  if (!raw.length) return;
  upload.getRange(2, 1, raw.length, 2).setValues(raw.map(function() {
    return ['Tidak', 'Rekonsiliasi sedang berjalan/belum selesai'];
  }));
  SpreadsheetApp.flush();

  var counts = Object.create(null);
  raw.forEach(function(r) {
    var k = cgOrderKey_(r[9]);
    if (k) counts[k] = (counts[k] || 0) + 1;
  });
  var now = Date.now();
  var business = raw.map(function(r) { return cgBusiness_(r, counts, now); });
  var requests = [];
  business.forEach(function(b, i) {
    if (b.valid && cgRef_(b.reference)) {
      requests.push({
        key: i + 2,
        reference_code: b.reference,
        paid_at: b.paid.toISOString().replace('.000Z', 'Z'),
      });
    }
  });

  var matches = Object.create(null);
  for (var offset = 0; offset < requests.length; offset += 100) {
    if (Date.now() - started > CG.maxMs) {
      throw Error('Waktu rekonsiliasi habis; output tetap diblokir.');
    }
    var batch = requests.slice(offset, offset + 100);
    var response = cgFetch_(cfg, cfg.url.replace(/\/handoffs$/, '/reconcile'), { purchases: batch });
    if (response.data.length !== batch.length) {
      throw Error('Jumlah hasil lookup tidak sesuai.');
    }
    response.data.forEach(function(m) {
      if (!batch.some(function(p) { return p.key === m.key; }) || matches[m.key]) {
        throw Error('Kunci lookup invalid/duplikat.');
      }
      matches[m.key] = m;
    });
  }

  // Abort if CS modified Closing while API calls were in flight.
  var latest = closing.getRange(2, 1, raw.length, 12).getValues();
  if (JSON.stringify(latest.map(cgCsInput_)) !== JSON.stringify(raw.map(cgCsInput_))) {
    throw Error('Closing berubah saat rekonsiliasi; jalankan ulang.');
  }

  var settingsSheet = ss.getSheetByName('Pengaturan');
  var values = settingsSheet.getRange('B2:B8').getValues().map(function(r) { return r[0]; });
  var settings = {
    name: String(values[0]),
    currency: String(values[1]),
    ageDays: Number(values[5]),
    windowDays: Number(values[6]),
    verified: cfg.verified,
  };
  if (!settings.name || settings.currency !== 'IDR' || values[2] !== '+07:00') {
    throw Error('Pengaturan nama konversi/IDR/WIB tidak sesuai.');
  }

  var attrs = business.map(function(b, i) { return cgAttribution_(b, matches[i + 2], settings, now); });
  var klik = ss.getSheetByName('Klik WA');
  var registryRows = Object.create(null);
  if (klik.getLastRow() > 1) {
    klik.getRange(2, 8, klik.getLastRow() - 1, 1).getValues().forEach(function(r, i) {
      if (r[0] !== '') registryRows[String(r[0])] = i + 2;
    });
  }

  var output = raw.map(function(r, i) {
    var out = cgUploadRow_(r, i + 2, business[i], attrs[i], settings, now);
    if (attrs[i].match) out[11] = registryRows[String(attrs[i].match.reference_id)] || '';
    return out;
  });

  closing.getRange(2, 8, raw.length, 2).setValues(business.map(function(b, i) {
    var n = i + 2;
    var guard = cgSnapshotGuard_(raw[i], n);
    return [
      b.empty ? '' : '=IF(AND(' + guard + '),' + cgLiteral_(attrs[i].tracking) + ',"Belum diperiksa")',
      b.empty ? '' : '=IF(AND(TRIM(J' + n + ')<>"",ARRAYFORMULA(SUMPRODUCT(--(UPPER(TRIM(J$2:J))=UPPER(TRIM(J' + n + ')))))>1),"Order ID duplikat","")',
    ];
  }));
  closing.getRange(2, 12, raw.length, 1).setValues(business.map(function(b, i) {
    var n = i + 2;
    return [
      b.empty ? '' : '=IF(IFERROR(AND(' + cgSnapshotGuard_(raw[i], n) + ',ISFORMULA(I' + n + '),NOT(ISERROR(I' + n + ')),I' + n + '=""),FALSE),' +
        cgLiteral_(b.valid ? 'Valid' : 'Belum lengkap') + ',"Belum lengkap")',
    ];
  }));
  SpreadsheetApp.flush();

  upload.getRange(2, 3, raw.length, 5).setNumberFormat('@');
  upload.getRange(2, 9, raw.length, 3).setNumberFormat('@');
  upload.getRange(2, 13, raw.length, 2).setNumberFormat('yyyy-mm-dd hh:mm:ss');
  upload.getRange(2, 1, raw.length, 16).setValues(output);
  SpreadsheetApp.flush();
}

function cgInvalidateUpload_(ss, reasonText) {
  var upload = ss.getSheetByName('Upload');
  var closing = ss.getSheetByName('Closing');
  if (!upload || !closing) return;
  var closingRows = closing.getLastRow() > 1 ? closing.getRange(2, 1, closing.getLastRow() - 1, 12).getValues() : [];
  while (closingRows.length && ![0, 1, 2, 3, 4, 5, 6, 9, 10].some(function(i) { return closingRows[closingRows.length - 1][i] !== ''; })) {
    closingRows.pop();
  }
  if (upload.getLastRow() > 1) upload.getRange(2, 1, upload.getLastRow() - 1, 16).clearContent();
  if (closingRows.length) {
    upload.getRange(2, 1, closingRows.length, 2).setValues(closingRows.map(function(r) {
      var filled = [0, 1, 2, 3, 4, 5, 6, 9, 10].some(function(i) { return r[i] !== ''; });
      return filled ? ['Tidak', reasonText] : ['', ''];
    }));
  }
}

function syncWaLeadsToSheet() {
  var lock = LockService.getScriptLock();
  if (!lock.tryLock(1000)) return;
  var props = PropertiesService.getScriptProperties();
  var ss;
  try {
    var cfg = cgConfig_();
    var started = Date.now();
    ss = cgBook_(cfg);
    cgInvalidateUpload_(ss, 'Sinkronisasi sedang berjalan/belum selesai');
    SpreadsheetApp.flush();
    cgSync_(ss, cfg, started);
    cgReconcile_(ss, cfg, started);
    props.setProperty('CG_LAST_SUCCESS', new Date().toISOString());
    props.deleteProperty('CG_LAST_ERROR');
    ss.getSheetByName('Ringkasan').getRange('C12').setValue('Sync dan rekonsiliasi berhasil: ' + new Date().toISOString());
    Logger.log('[CG] Sync dan rekonsiliasi selesai. Tidak ada upload otomatis Google Ads.');
  } catch (_) {
    props.setProperty('CG_LAST_ERROR', new Date().toISOString() + ' Sync/rekonsiliasi gagal; jalankan diagnostics.');
    try {
      if (ss) ss.getSheetByName('Ringkasan').getRange('C12').setValue('Sync/rekonsiliasi gagal; jalankan diagnostics.');
    } catch (__) {}
    Logger.log('[CG] Sync/rekonsiliasi gagal. Periksa konfigurasi, secret, cursor, dan data melalui diagnostics.');
    throw new Error('Citra Grosir sync/rekonsiliasi gagal. Output belum boleh dipakai sebelum diagnostics berhasil.');
  } finally {
    lock.releaseLock();
  }
}

function runDiagnostics() {
  var cfg = cgConfig_();
  var host = cgApiHost_(cfg.url);
  var hostNote = host === CG.defaultApiHost ? ' (sesuai domain produksi)' : ' (berbeda dari default ' + CG.defaultApiHost + ')';
  Logger.log('[CG] API Host aktif=' + host + hostNote + '.');
  var ss = cgBook_(cfg);
  var response = cgFetch_(cfg, cfg.url + '?after_change_id=' + cfg.cursor + '&limit=1');
  cgValidateBatch_(response, cfg.cursor);
  Logger.log('[CG] Kontrak API dan enam tab OK. Cursor=' + cfg.cursor + '. Secret/data pribadi tidak dicetak.');
  Logger.log('[CG] Aturan impor diverifikasi=' + cfg.verified + '. Status terakhir: ' + (PropertiesService.getScriptProperties().getProperty('CG_LAST_SUCCESS') || 'belum'));
  return { ok: true, apiHost: host, tabs: CG.tabs, timezone: ss.getSpreadsheetTimeZone() };
}

function cgOnEdit(event) {
  if (!event || !event.range || !['Closing', 'Pengaturan'].includes(event.range.getSheet().getName())) return;
  var ss = event.source;
  var closing = ss.getSheetByName('Closing');
  cgInvalidateUpload_(ss, 'Input berubah; menunggu rekonsiliasi');
  if (closing.getLastRow() > 1) {
    closing.getRange(2, 8, closing.getLastRow() - 1, 2).clearContent();
    closing.getRange(2, 12, closing.getLastRow() - 1, 1).clearContent();
  }
}

function installCgSyncTrigger() {
  var cfg = cgConfig_();
  var ss = SpreadsheetApp.openById(cfg.id);
  ss.setSpreadsheetTimeZone(CG.timezone);
  cgBook_(cfg);
  stopCgSyncTrigger();
  ScriptApp.newTrigger(CG.handler).timeBased().everyMinutes(15).create();
  ScriptApp.newTrigger(CG.editHandler).forSpreadsheet(ss).onEdit().create();
}

function stopCgSyncTrigger() {
  ScriptApp.getProjectTriggers().forEach(function(t) {
    if ([CG.handler, CG.editHandler].includes(t.getHandlerFunction())) {
      ScriptApp.deleteTrigger(t);
    }
  });
}

function onOpen() {
  SpreadsheetApp.getUi().createMenu('Citra Grosir')
    .addItem('Run Diagnostics', 'runDiagnostics')
    .addItem('Sync / Retry / Rekonsiliasi', 'syncWaLeadsToSheet')
    .addItem('Pasang trigger 15 menit', 'installCgSyncTrigger')
    .addItem('Stop trigger Citra Grosir', 'stopCgSyncTrigger')
    .addToUi();
}
