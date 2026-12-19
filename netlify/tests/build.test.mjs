import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const NETLIFY_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

test('buildSite generates static HTML, copies assets, rewrites canonical to Netlify URL, defaults robots to noindex, and keeps standalone consent', async () => {
  const { buildSite } = await import('../scripts/build.mjs');
  const tmpOut = fs.mkdtempSync(path.join(os.tmpdir(), 'cgs-netlify-dist-'));
  try {
    await buildSite({
      outDir: tmpOut,
      env: {
        URL: 'https://citra-grosir-staging.netlify.app',
      },
    });

    const html = fs.readFileSync(path.join(tmpOut, 'index.html'), 'utf8');
    assert.match(html, /<meta name="robots" content="noindex, nofollow">/);
    assert.match(html, /<link rel="canonical" href="https:\/\/citra-grosir-staging\.netlify\.app\/supplier-pakaian-dalam\/">/);
    assert.match(html, /<meta property="og:url" content="https:\/\/citra-grosir-staging\.netlify\.app\/supplier-pakaian-dalam\/">/);
    assert.match(html, /<meta property="og:image" content="https:\/\/citra-grosir-staging\.netlify\.app\/assets\/images\/og-citra-grosir-1200x630\.jpg">/);
    assert.match(html, /Kebijakan Privasi/);
    assert.match(html, /href="\/kebijakan-privasi\/"/, 'Privacy link must point to standalone /kebijakan-privasi/');
    assert.doesNotMatch(html, /https:\/\/citragrosir\.com\/kebijakan-privasi\//);

    const privacyHtml = fs.readFileSync(path.join(tmpOut, 'kebijakan-privasi.html'), 'utf8');
    assert.match(privacyHtml, /<meta name="robots" content="noindex, nofollow">/);
    assert.match(privacyHtml, /<link rel="canonical" href="https:\/\/citra-grosir-staging\.netlify\.app\/kebijakan-privasi\/">/);

    const robotsTxt = fs.readFileSync(path.join(tmpOut, 'robots.txt'), 'utf8');
    assert.match(robotsTxt, /Sitemap: https:\/\/citra-grosir-staging\.netlify\.app\/sitemap\.xml/);
    const sitemapXml = fs.readFileSync(path.join(tmpOut, 'sitemap.xml'), 'utf8');
    assert.match(sitemapXml, /<loc>https:\/\/citra-grosir-staging\.netlify\.app\/supplier-pakaian-dalam\/<\/loc>/);
    assert.match(sitemapXml, /<loc>https:\/\/citra-grosir-staging\.netlify\.app\/kebijakan-privasi\/<\/loc>/);

    assert.match(html, /<link rel="alternate" type="text\/markdown" href="https:\/\/citra-grosir-staging\.netlify\.app\/llms-full\.txt"/);
    const llmsTxt = fs.readFileSync(path.join(tmpOut, 'llms.txt'), 'utf8');
    assert.match(llmsTxt, /https:\/\/citra-grosir-staging\.netlify\.app\/supplier-pakaian-dalam\//);
    const llmsFullTxt = fs.readFileSync(path.join(tmpOut, 'llms-full.txt'), 'utf8');
    assert.match(llmsFullTxt, /https:\/\/citra-grosir-staging\.netlify\.app\/supplier-pakaian-dalam\//);

    const ld = JSON.parse(html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1]);
    assert.equal(ld['@graph'][0].url, 'https://citra-grosir-staging.netlify.app/');
    assert.equal(ld['@graph'][0].image, 'https://citra-grosir-staging.netlify.app/assets/images/gudang-stok.webp');
    assert.equal(ld['@graph'][1].url, 'https://citra-grosir-staging.netlify.app/supplier-pakaian-dalam/');
    assert.match(ld['@graph'][1].dateModified, /^\d{4}-\d{2}-\d{2}$/);

    const cfg = JSON.parse(html.match(/window\.CGS=(\{[\s\S]*?\});/)[1]);
    assert.equal(cfg.consentMode, 'standalone');
    assert.equal(cfg.endpoint, '/wp-json/citra-handoff/v1/handoff');
    assert.equal(cfg.landingPath, '/supplier-pakaian-dalam/');
    assert.match(cfg.fallback, /^https:\/\/wa\.me\/6281232342785\?text=/);

    for (const rel of [
      'assets/landing.css',
      'assets/landing.js',
      'assets/logo-citra.png',
      'assets/logo-citra-150.png',
      'assets/fonts/poppins-latin-400.woff2',
      'assets/fonts/poppins-latin-500.woff2',
      'assets/fonts/poppins-latin-600.woff2',
      'assets/fonts/poppins-latin-700.woff2',
    ]) {
      assert.equal(fs.existsSync(path.join(tmpOut, rel)), true, `Missing asset ${rel}`);
    }
  } finally {
    fs.rmSync(tmpOut, { recursive: true, force: true });
  }
});

test('buildSite switches canonical automatically to custom domain and honors CGS_ROBOTS override', async () => {
  const { buildSite } = await import('../scripts/build.mjs');
  const tmpOut = fs.mkdtempSync(path.join(os.tmpdir(), 'cgs-netlify-custom-'));
  try {
    await buildSite({
      outDir: tmpOut,
      env: {
        URL: 'https://citra-grosir-staging.netlify.app',
        CGS_SITE_URL: 'https://supplier.citragrosir.com/',
        CGS_ROBOTS: 'index',
      },
    });

    const html = fs.readFileSync(path.join(tmpOut, 'index.html'), 'utf8');
    assert.match(html, /<meta name="robots" content="index, follow, max-snippet:-1, max-image-preview:large, max-video-preview:-1">/);
    assert.match(html, /<link rel="canonical" href="https:\/\/supplier\.citragrosir\.com\/supplier-pakaian-dalam\/">/);

    const privacyHtml = fs.readFileSync(path.join(tmpOut, 'kebijakan-privasi.html'), 'utf8');
    assert.match(privacyHtml, /<meta name="robots" content="index, follow, max-snippet:-1, max-image-preview:large, max-video-preview:-1">/);
    assert.match(privacyHtml, /<link rel="canonical" href="https:\/\/supplier\.citragrosir\.com\/kebijakan-privasi\/">/);

    const robotsTxt = fs.readFileSync(path.join(tmpOut, 'robots.txt'), 'utf8');
    assert.match(robotsTxt, /Sitemap: https:\/\/supplier\.citragrosir\.com\/sitemap\.xml/);
    const sitemapXml = fs.readFileSync(path.join(tmpOut, 'sitemap.xml'), 'utf8');
    assert.match(sitemapXml, /<loc>https:\/\/supplier\.citragrosir\.com\/supplier-pakaian-dalam\/<\/loc>/);
    assert.match(sitemapXml, /<loc>https:\/\/supplier\.citragrosir\.com\/kebijakan-privasi\/<\/loc>/);

    assert.match(html, /<link rel="alternate" type="text\/markdown" href="https:\/\/supplier\.citragrosir\.com\/llms-full\.txt"/);
    const llmsTxt = fs.readFileSync(path.join(tmpOut, 'llms.txt'), 'utf8');
    assert.match(llmsTxt, /https:\/\/supplier\.citragrosir\.com\/llms-full\.txt/);
    const llmsFullTxt = fs.readFileSync(path.join(tmpOut, 'llms-full.txt'), 'utf8');
    assert.match(llmsFullTxt, /https:\/\/supplier\.citragrosir\.com\/supplier-pakaian-dalam\//);
  } finally {
    fs.rmSync(tmpOut, { recursive: true, force: true });
  }
});

test('netlify.toml configures status=200 rewrites for landing page and API routes plus no-store headers', () => {
  const toml = fs.readFileSync(path.join(NETLIFY_DIR, 'netlify.toml'), 'utf8');
  assert.match(toml, /publish\s*=\s*"dist"/);
  assert.match(toml, /command\s*=\s*"npm run build"/);
  assert.match(toml, /from\s*=\s*"\/supplier-pakaian-dalam\/"\s*[\r\n]+\s*to\s*=\s*"\/index\.html"\s*[\r\n]+\s*status\s*=\s*200/);
  assert.match(toml, /from\s*=\s*"\/wp-json\/citra-handoff\/v1\/handoff"\s*[\r\n]+\s*to\s*=\s*"\/\.netlify\/functions\/handoff"\s*[\r\n]+\s*status\s*=\s*200/);
  assert.match(toml, /from\s*=\s*"\/wp-json\/citra-handoff\/v1\/handoffs"\s*[\r\n]+\s*to\s*=\s*"\/\.netlify\/functions\/handoffs"\s*[\r\n]+\s*status\s*=\s*200/);
  assert.match(toml, /from\s*=\s*"\/wp-json\/citra-handoff\/v1\/reconcile"\s*[\r\n]+\s*to\s*=\s*"\/\.netlify\/functions\/reconcile"\s*[\r\n]+\s*status\s*=\s*200/);
  assert.match(toml, /Cache-Control\s*=\s*"private, no-store, max-age=0"/);
});
