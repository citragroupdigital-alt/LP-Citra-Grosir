import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import {
  resolveBuildDate,
  enrichJsonLdGraph,
  buildRobotsTxt,
  buildSitemapXml,
  buildLlmsTxt,
  buildLlmsFullTxt,
} from './seo-files.mjs';

const VERCEL_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SOURCE_ORIGIN = 'https://citragrosir.com';

const PUBLIC_ASSETS = [
  'landing.css',
  'landing.js',
  'logo-citra.png',
  'logo-citra-150.png',
  'fonts',
];

const OPTIONAL_ASSET_DIRS = ['images'];

function resolveRobots(value) {
  const raw = String(value || 'noindex').trim().toLowerCase();
  if (raw === 'index' || raw.startsWith('index,')) {
    return 'index, follow, max-snippet:-1, max-image-preview:large, max-video-preview:-1';
  }
  return 'noindex, nofollow';
}

function rewriteJsonUrls(node, targetOrigin) {
  if (typeof node === 'string') {
    return node.startsWith(SOURCE_ORIGIN) ? targetOrigin + node.slice(SOURCE_ORIGIN.length) : node;
  }
  if (Array.isArray(node)) {
    return node.map((item) => rewriteJsonUrls(item, targetOrigin));
  }
  if (node && typeof node === 'object') {
    const out = {};
    for (const [k, v] of Object.entries(node)) {
      out[k] = rewriteJsonUrls(v, targetOrigin);
    }
    return out;
  }
  return node;
}

function transformHtml(html, { origin, robots, consentMode, buildDate, turnstileSitekey = '', includeMarkdownAlternate = false }) {
  let out = html.replace(
    /<meta name="robots" content="[^"]*">/,
    `<meta name="robots" content="${robots}">`,
  );

  for (const attr of [
    /(<link rel="canonical" href=")([^"]+)(")/,
    /(<meta property="og:url" content=")([^"]+)(")/,
    /(<meta property="og:image" content=")([^"]+)(")/,
    /(<meta name="twitter:image" content=")([^"]+)(")/,
  ]) {
    out = out.replace(attr, (_, pre, url, post) => {
      const updated = url.startsWith(SOURCE_ORIGIN) ? origin + url.slice(SOURCE_ORIGIN.length) : url;
      return `${pre}${updated}${post}`;
    });
  }

  out = out.replace(
    /(<script type="application\/ld\+json">)([\s\S]*?)(<\/script>)/,
    (_, open, jsonText, close) => {
      const parsed = enrichJsonLdGraph(rewriteJsonUrls(JSON.parse(jsonText), origin), { buildDate });
      const serialized = JSON.stringify(parsed)
        .replace(/</g, '\\u003C')
        .replace(/&/g, '\\u0026');
      return `${open}${serialized}${close}`;
    },
  );

  out = out.replace(
    /(<script id="cgs-config" type="application\/json">)([\s\S]*?)(<\/script>)/,
    (_, open, jsonText, close) => {
      const cfg = JSON.parse(jsonText);
      cfg.consentMode = consentMode;
      if (turnstileSitekey) {
        cfg.turnstileSitekey = turnstileSitekey;
      }
      const serialized = JSON.stringify(cfg).replace(/</g, '\\u003C');
      return `${open}${serialized}${close}`;
    },
  );

  if (!/<link\b[^>]*rel=["']icon["']/i.test(out)) {
    out = out.replace(
      /<\/head>/i,
      '  <link rel="icon" type="image/png" href="/assets/logo-citra-150.png">\n</head>',
    );
  }

  if (includeMarkdownAlternate && !/<link\b[^>]*type=["']text\/markdown["']/i.test(out)) {
    out = out.replace(
      /<\/head>/i,
      `  <link rel="alternate" type="text/markdown" href="${origin}/llms-full.txt" title="Citra Grosir — Ringkasan Supplier &amp; Katalog B2B (Markdown)">\n</head>`,
    );
  }

  return out;
}

function resolveOrigin(env) {
  if (env.CGS_SITE_URL) return new URL(env.CGS_SITE_URL).origin;
  if (env.VERCEL_PROJECT_PRODUCTION_URL) {
    return new URL(`https://${env.VERCEL_PROJECT_PRODUCTION_URL}`).origin;
  }
  if (env.VERCEL_URL) {
    return new URL(`https://${env.VERCEL_URL}`).origin;
  }
  return 'https://newcitragrosir.vercel.app';
}

/**
 * Build the isolated static Vercel distribution into outDir.
 */
export async function buildSite(options = {}) {
  const env = options.env || process.env;
  const srcHtmlPath = options.srcHtmlPath || path.join(VERCEL_DIR, 'src/index.html');
  const srcPrivacyHtmlPath = options.srcPrivacyHtmlPath || path.join(VERCEL_DIR, 'src/kebijakan-privasi.html');
  const assetsSourceDir = options.assetsSourceDir || path.join(VERCEL_DIR, 'src/assets');

  const outDir = options.outDir || path.join(VERCEL_DIR, 'dist');
  const origin = resolveOrigin(env);
  const robots = resolveRobots(env.CGS_ROBOTS);
  const buildDate = resolveBuildDate(env);
  const consentMode = ['standalone', 'external', 'disabled'].includes(env.CGS_CONSENT_MODE)
    ? env.CGS_CONSENT_MODE
    : 'standalone';
  const turnstileSitekey = String(env.TURNSTILE_SITEKEY || '').trim();

  const sourceHtml = fs.readFileSync(srcHtmlPath, 'utf8');
  const builtHtml = transformHtml(sourceHtml, { origin, robots, consentMode, buildDate, turnstileSitekey, includeMarkdownAlternate: true });

  fs.rmSync(outDir, { recursive: true, force: true });
  fs.mkdirSync(path.join(outDir, 'assets'), { recursive: true });
  fs.writeFileSync(path.join(outDir, 'index.html'), builtHtml, 'utf8');

  if (fs.existsSync(srcPrivacyHtmlPath)) {
    const privacySourceHtml = fs.readFileSync(srcPrivacyHtmlPath, 'utf8');
    const builtPrivacyHtml = transformHtml(privacySourceHtml, { origin, robots, consentMode, buildDate });
    fs.writeFileSync(path.join(outDir, 'kebijakan-privasi.html'), builtPrivacyHtml, 'utf8');
  }

  fs.writeFileSync(path.join(outDir, 'robots.txt'), buildRobotsTxt({ origin }), 'utf8');
  fs.writeFileSync(path.join(outDir, 'sitemap.xml'), buildSitemapXml({ origin, buildDate }), 'utf8');
  fs.writeFileSync(path.join(outDir, 'llms.txt'), buildLlmsTxt({ origin, buildDate }), 'utf8');
  fs.writeFileSync(path.join(outDir, 'llms-full.txt'), buildLlmsFullTxt({ origin, buildDate, sourceHtml }), 'utf8');

  for (const entry of PUBLIC_ASSETS) {
    const src = path.join(assetsSourceDir, entry);
    const dest = path.join(outDir, 'assets', entry);
    if (!fs.existsSync(src)) {
      throw new Error(`Missing required public asset: ${src}`);
    }
    fs.cpSync(src, dest, { recursive: true });
  }

  for (const dirName of OPTIONAL_ASSET_DIRS) {
    const src = path.join(assetsSourceDir, dirName);
    if (fs.existsSync(src)) {
      fs.cpSync(src, path.join(outDir, 'assets', dirName), { recursive: true });
    }
  }

  return { outDir, origin, robots, consentMode };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const result = await buildSite();
  console.log(`Built Vercel dist at ${result.outDir} (origin=${result.origin}, robots=${result.robots}, consent=${result.consentMode})`);
}
