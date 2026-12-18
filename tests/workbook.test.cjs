'use strict';

const { test } = require('node:test');
const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const path = require('node:path');

const workbookPath = path.resolve(__dirname, '..', 'deliverables', 'CitraGrosir-Offline-Conversion-v1.xlsx');

function readZipEntry(entryName) {
  const ps = `
    Add-Type -AssemblyName System.IO.Compression.FileSystem
    $z = [IO.Compression.ZipFile]::OpenRead('${workbookPath.replace(/'/g, "''")}')
    try {
      $e = $z.GetEntry('${entryName}')
      if (-not $e) { throw 'Missing entry ${entryName}' }
      $r = [IO.StreamReader]::new($e.Open())
      try { $r.ReadToEnd() } finally { $r.Dispose() }
    } finally { $z.Dispose() }
  `;
  return execFileSync('powershell', ['-NoProfile', '-Command', ps], { encoding: 'utf8' });
}

test('Workbook contains exact 6 tabs in required order with fullCalcOnLoad', () => {
  const wb = readZipEntry('xl/workbook.xml');
  const names = [...wb.matchAll(/name="([^"]+)"/g)].map(m => m[1]);
  assert.deepEqual(names, ['Upload', 'Closing', 'Klik WA', 'Panduan', 'Ringkasan', 'Pengaturan']);
  assert.match(wb, /fullCalcOnLoad="1"/);
});

test('Klik WA headers and Pengaturan cells match Apps Script contract with zero KK artifacts', () => {
  const klik = readZipEntry('xl/worksheets/sheet3.xml');
  assert.match(klik, />Kode Ref</);
  assert.match(klik, />\(bantu\) Lead ID</);
  const settings = readZipEntry('xl/worksheets/sheet6.xml');
  assert.match(settings, />Purchase</);
  assert.match(settings, />IDR</);
  assert.match(settings, />\+07:00</);
  const guide = readZipEntry('xl/worksheets/sheet4.xml');
  assert.match(guide, /CG-GA\{YY\}\{NNNN\}/);
  assert.match(guide, /\/supplier-pakaian-dalam\//);
  for (const sheet of ['sheet1.xml', 'sheet2.xml', 'sheet3.xml', 'sheet4.xml', 'sheet5.xml', 'sheet6.xml']) {
    const xml = readZipEntry('xl/worksheets/' + sheet);
    assert.equal(/KK-GA|Kasih Karunia|kk-offline|62895339293140/i.test(xml), false, `Found foreign brand ref in ${sheet}`);
  }
});

test('Upload rows fail closed by default and Ringkasan has live formulas', () => {
  const upload = readZipEntry('xl/worksheets/sheet1.xml');
  assert.match(upload, /Jalankan rekonsiliasi historis melalui Apps Script/);
  const summary = readZipEntry('xl/worksheets/sheet5.xml');
  assert.match(summary, /COUNT\((?:'|&apos;)Klik WA(?:'|&apos;)!H:H\)/);
  assert.match(summary, /COUNTIF\(Closing!L:L,&quot;Valid&quot;\)|COUNTIF\(Closing!L:L,"Valid"\)/);
  assert.match(summary, /COUNTIF\(Upload!A:A,&quot;Ya&quot;\)|COUNTIF\(Upload!A:A,"Ya"\)/);
});
