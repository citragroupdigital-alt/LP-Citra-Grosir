import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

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

function normalizeImgTag(tag, { isHero }) {
  let out = tag
    .replace(/\s+loading=(?:"[^"]*"|'[^']*')/gi, '')
    .replace(/\s+fetchpriority=(?:"[^"]*"|'[^']*')/gi, '')
    .replace(/\s+decoding=(?:"[^"]*"|'[^']*')/gi, '');
  const attrs = isHero
    ? ' decoding="async" fetchpriority="high"'
    : ' loading="lazy" decoding="async"';
  return out.replace(/\s*\/?>$/, (end) => `${attrs}${end}`);
}

/**
 * Enforce AGENTS.md Section 4 image loading priorities at build time:
 * - Hero LCP image: fetchpriority="high", never loading="lazy"
 * - Below-the-fold images (products, about, proofs): loading="lazy", never fetchpriority="high"
 */
function enforceImageLoadingPolicy(html) {
  let out = html.replace(
    /(<div class="cgs-hero-frame">[\s\S]*?<\/div>)/g,
    (block) => block.replace(/<img\b[^>]*>/gi, (img) => normalizeImgTag(img, { isHero: true })),
  );
  out = out.replace(
    /(<div class="(?:cgs-product-media|cgs-about-media|cgs-proof-preview)">[\s\S]*?<\/div>)/g,
    (block) => block.replace(/<img\b[^>]*>/gi, (img) => normalizeImgTag(img, { isHero: false })),
  );
  return out;
}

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

function transformHtml(html, { origin, robots, consentMode }) {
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
      const parsed = JSON.parse(jsonText);
      const serialized = JSON.stringify(rewriteJsonUrls(parsed, origin))
        .replace(/</g, '\\u003C')
        .replace(/&/g, '\\u0026');
      return `${open}${serialized}${close}`;
    },
  );

  out = out.replace(
    /(window\.CGS=)(\{[\s\S]*?\})(;)/,
    (_, pre, jsonText, post) => {
      const cfg = JSON.parse(jsonText);
      cfg.consentMode = consentMode;
      const serialized = JSON.stringify(cfg).replace(/</g, '\\u003C');
      return `${pre}${serialized}${post}`;
    },
  );

  if (!/<link\b[^>]*rel=["']icon["']/i.test(out)) {
    out = out.replace(
      /<\/head>/i,
      '  <link rel="icon" type="image/png" href="/assets/logo-citra-150.png">\n</head>',
    );
  }

  out = enforceImageLoadingPolicy(out);

  return out;
}

function resolveBuildDate(env) {
  const custom = String(env.CGS_BUILD_DATE || '').trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(custom)) return custom;
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Jakarta',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date());
}

function buildRobotsTxt({ origin }) {
  return [
    '# Citra Grosir — Search & AI Crawler Policy',
    'User-agent: AdsBot-Google',
    'User-agent: AdsBot-Google-Mobile',
    'Allow: /',
    'Disallow: /api/',
    'Disallow: /wp-json/',
    '',
    'User-agent: Googlebot',
    'User-agent: Bingbot',
    'User-agent: Google-Extended',
    'User-agent: GPTBot',
    'User-agent: ChatGPT-User',
    'User-agent: OAI-SearchBot',
    'User-agent: PerplexityBot',
    'User-agent: ClaudeBot',
    'User-agent: Applebot-Extended',
    'User-agent: *',
    'Allow: /',
    'Disallow: /api/',
    'Disallow: /wp-json/',
    '',
    `Sitemap: ${origin}/sitemap.xml`,
    '',
  ].join('\n');
}

function buildSitemapXml({ origin, buildDate }) {
  const urls = [
    `${origin}/supplier-pakaian-dalam/`,
    `${origin}/kebijakan-privasi/`,
  ];
  const entries = urls
    .map((loc) => `  <url>\n    <loc>${loc}</loc>\n    <lastmod>${buildDate}</lastmod>\n  </url>`)
    .join('\n');
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${entries}\n</urlset>\n`;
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
  const localSrcHtml = path.join(VERCEL_DIR, 'src/index.html');
  const sharedSrcHtml = path.resolve(VERCEL_DIR, '../netlify/src/index.html');
  const srcHtmlPath = options.srcHtmlPath || (fs.existsSync(localSrcHtml) ? localSrcHtml : sharedSrcHtml);

  const localPrivacyHtml = path.join(VERCEL_DIR, 'src/kebijakan-privasi.html');
  const sharedPrivacyHtml = path.resolve(VERCEL_DIR, '../netlify/src/kebijakan-privasi.html');
  const srcPrivacyHtmlPath =
    options.srcPrivacyHtmlPath || (fs.existsSync(localPrivacyHtml) ? localPrivacyHtml : sharedPrivacyHtml);

  const localAssetsDir = path.join(VERCEL_DIR, 'src/assets');
  const sharedAssetsDir = path.resolve(VERCEL_DIR, '../netlify/src/assets');
  const wpAssetsDir = path.resolve(VERCEL_DIR, '../wordpress/citra-grosir/assets');
  const assetsSourceDir =
    options.assetsSourceDir ||
    (fs.existsSync(localAssetsDir)
      ? localAssetsDir
      : fs.existsSync(sharedAssetsDir)
        ? sharedAssetsDir
        : wpAssetsDir);

  const outDir = options.outDir || path.join(VERCEL_DIR, 'dist');
  const origin = resolveOrigin(env);
  const robots = resolveRobots(env.CGS_ROBOTS);
  const buildDate = resolveBuildDate(env);
  const consentMode = ['standalone', 'external', 'disabled'].includes(env.CGS_CONSENT_MODE)
    ? env.CGS_CONSENT_MODE
    : 'standalone';

  const sourceHtml = fs.readFileSync(srcHtmlPath, 'utf8');
  const builtHtml = transformHtml(sourceHtml, { origin, robots, consentMode });

  fs.rmSync(outDir, { recursive: true, force: true });
  fs.mkdirSync(path.join(outDir, 'assets'), { recursive: true });
  fs.writeFileSync(path.join(outDir, 'index.html'), builtHtml, 'utf8');

  if (fs.existsSync(srcPrivacyHtmlPath)) {
    const privacySourceHtml = fs.readFileSync(srcPrivacyHtmlPath, 'utf8');
    const builtPrivacyHtml = transformHtml(privacySourceHtml, { origin, robots, consentMode });
    fs.writeFileSync(path.join(outDir, 'kebijakan-privasi.html'), builtPrivacyHtml, 'utf8');
  }

  fs.writeFileSync(path.join(outDir, 'robots.txt'), buildRobotsTxt({ origin }), 'utf8');
  fs.writeFileSync(path.join(outDir, 'sitemap.xml'), buildSitemapXml({ origin, buildDate }), 'utf8');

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
