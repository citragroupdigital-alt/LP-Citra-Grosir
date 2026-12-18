'use strict';

const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');

const ROOT_DIR = path.resolve(__dirname, '..');
const PLUGIN_DIR = path.join(ROOT_DIR, 'wordpress', 'citra-grosir');
const ASSETS_DIR = path.join(PLUGIN_DIR, 'assets');
const PHP_BIN = process.env.CGS_PHP || path.join(ROOT_DIR, 'tools', 'php', 'php.exe');
const RENDER_PHP = path.join(__dirname, 'render-preview.php');

const PHONE = '6281232342785';
const DEFAULT_MESSAGE =
  'Halo CS Citra Grosir, saya ingin meminta katalog dan informasi harga supplier pakaian dalam serta kaos kaki untuk kebutuhan toko/reseller saya.\n\n{reference}\n\nTerima kasih.';

function waUrl(code = '') {
  let msg = DEFAULT_MESSAGE;
  if (code) {
    msg = msg.replace('{reference}', 'Kode Referensi: ' + code);
  } else {
    msg = msg.replace(/(\r?\n){1,2}[ \t]*\{reference\}[ \t]*(?=\r?\n|$)/, '\n').replace('{reference}', '').replace(/(\r?\n){3,}/g, '\n\n');
  }
  return `https://wa.me/${PHONE}?text=${encodeURIComponent(msg.trim())}`;
}

function buildPreviewHtml(opts = {}) {
  return execFileSync(PHP_BIN, [RENDER_PHP, JSON.stringify(opts)], {
    cwd: ROOT_DIR,
    encoding: 'utf8',
    maxBuffer: 4 * 1024 * 1024,
  });
}

const MIME = {
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.woff2': 'font/woff2',
  '.txt': 'text/plain; charset=utf-8',
};

function createPreviewServer() {
  let seq = 0;
  const byRequestId = new Map();
  const byToken = new Map();
  const handoffLog = [];

  const server = http.createServer((req, res) => {
    const url = new URL(req.url, 'http://127.0.0.1');

    if (req.method === 'POST' && url.pathname === '/wp-json/citra-handoff/v1/handoff') {
      if (url.searchParams.get('fail') === '1') {
        res.writeHead(503, { 'Content-Type': 'application/json', 'Cache-Control': 'private, no-store, max-age=0' });
        res.end(JSON.stringify({ code: 'cgs_unavailable', message: 'Gunakan WhatsApp tanpa kode.' }));
        return;
      }
      let raw = '';
      req.on('data', c => { raw += c; });
      req.on('end', () => {
        try {
          const body = JSON.parse(raw || '{}');
          handoffLog.push(body);
          let ref = byRequestId.get(body.request_id);
          if (!ref && body.token && byToken.has(body.token)) {
            const existing = byToken.get(body.token);
            if (existing.expiresMs > Date.now()) ref = existing;
          }
          if (!ref) {
            seq += 1;
            const code = 'CG-GA26' + String(seq).padStart(4, '0');
            ref = { reference_code: code, expiresMs: Date.now() + 86400000 };
            if (body.token) byToken.set(body.token, ref);
          }
          byRequestId.set(body.request_id, ref);
          res.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'private, no-store, max-age=0' });
          res.end(JSON.stringify({
            reference_code: ref.reference_code,
            expires_at: new Date(ref.expiresMs).toISOString().replace('.000Z', 'Z'),
            wa_url: waUrl(ref.reference_code),
          }));
        } catch (_) {
          res.writeHead(400, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ code: 'cgs_invalid' }));
        }
      });
      return;
    }

    if (url.pathname.startsWith('/assets/')) {
      const rel = url.pathname.slice('/assets/'.length).replace(/\.\./g, '');
      const full = path.join(ASSETS_DIR, rel);
      if (fs.existsSync(full) && fs.statSync(full).isFile()) {
        const ext = path.extname(full).toLowerCase();
        res.writeHead(200, { 'Content-Type': MIME[ext] || 'application/octet-stream' });
        fs.createReadStream(full).pipe(res);
        return;
      }
      res.writeHead(404);
      res.end('Not found');
      return;
    }

    const mode = url.searchParams.get('mode') || 'staging';
    const consentMode = url.searchParams.get('consent') || 'disabled';
    const proofs = url.searchParams.get('proofs') || '0';
    const fail = url.searchParams.get('fail') === '1';
    const endpoint = fail ? '/wp-json/citra-handoff/v1/handoff?fail=1' : '/wp-json/citra-handoff/v1/handoff';
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
    res.end(buildPreviewHtml({ mode, consentMode, proofs, endpoint }));
  });

  return { server, handoffLog, reset() { seq = 0; byRequestId.clear(); byToken.clear(); handoffLog.length = 0; } };
}

if (require.main === module) {
  if (process.argv.includes('--emit-static')) {
    const outPath = path.join(ROOT_DIR, 'deliverables', 'landing-preview.html');
    fs.mkdirSync(path.dirname(outPath), { recursive: true });
    fs.writeFileSync(
      outPath,
      buildPreviewHtml({ mode: 'staging', consentMode: 'standalone', assetBase: '../wordpress/citra-grosir/assets/' }),
      'utf8'
    );
    console.log('Static local preview emitted from real PHP template:', outPath);
    process.exit(0);
  }
  const port = Number(process.env.PORT || 4174);
  const { server } = createPreviewServer();
  server.listen(port, '127.0.0.1', () => {
    console.log(`Citra Grosir Preview (PHP-backed) listening at http://127.0.0.1:${port}/`);
  });
}

module.exports = { createPreviewServer, buildPreviewHtml, waUrl };
