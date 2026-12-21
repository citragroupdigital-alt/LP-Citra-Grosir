export function resolveBuildDate(env = {}) {
  const custom = String(env.CGS_BUILD_DATE || '').trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(custom)) return custom;
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Jakarta',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date());
}

export function enrichJsonLdGraph(parsed, { buildDate } = {}) {
  if (!buildDate || !parsed || !Array.isArray(parsed['@graph'])) return parsed;
  for (const node of parsed['@graph']) {
    const types = Array.isArray(node?.['@type']) ? node['@type'] : [node?.['@type']];
    if (types.includes('WebPage')) {
      node.dateModified = buildDate;
    }
  }
  return parsed;
}

export function buildRobotsTxt({ origin }) {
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
    'Allow: /llms.txt',
    'Allow: /llms-full.txt',
    'Disallow: /api/',
    'Disallow: /wp-json/',
    '',
    `Sitemap: ${origin}/sitemap.xml`,
    '',
  ].join('\n');
}

export function buildSitemapXml({ origin, buildDate }) {
  const urls = [
    `${origin}/supplier-pakaian-dalam/`,
    `${origin}/kebijakan-privasi/`,
  ];
  const entries = urls
    .map((loc) => `  <url>\n    <loc>${loc}</loc>\n    <lastmod>${buildDate}</lastmod>\n  </url>`)
    .join('\n');
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${entries}\n</urlset>\n`;
}

export function buildLlmsTxt({ origin, buildDate }) {
  return [
    '# Citra Grosir',
    '',
    '> Citra Grosir (Citra Grosir Surabaya) adalah supplier, pusat grosir, dan distributor pakaian dalam serta kaos kaki B2B untuk reseller, agen, dan pemilik toko di Surabaya maupun seluruh Indonesia dengan minimum pemesanan mulai 1 lusin (12 pcs).',
    '',
    `- **Model Bisnis:** Grosir & distribusi B2B khusus mitra usaha (tanpa keranjang belanja publik dan tanpa daftar harga eceran terbuka untuk melindungi margin jual kembali reseller dan pemilik toko).`,
    `- **Minimum Order (MOQ):** Mulai 1 lusin (12 pcs) per pesanan grosir.`,
    `- **Rekam Jejak Tervalidasi:** 70.000+ Produk Terjual, 2.000+ Mitra Reseller, dan 40.000+ Pelanggan Puas.`,
    `- **Area Layanan:** Surabaya (grosir pakaian dalam Surabaya, distributor pakaian dalam Surabaya, supplier kaos kaki Surabaya) dan pengiriman ekspedisi reguler maupun kargo ke seluruh Indonesia.`,
    `- **Layanan Katalog & Harga Grosir:** WhatsApp Customer Service resmi +62 812-3234-2785 (https://wa.me/6281232342785).`,
    `- **Terakhir diperbarui:** ${buildDate}`,
    '',
    '## Kategori Produk Grosir (Minimum Order Mulai 1 Lusin / 12 pcs)',
    '',
    '- **Bra Wanita:** Grosir bra dan BH harian aneka model & ukuran untuk toko dan reseller (termasuk seri La Paris).',
    '- **Celana Dalam Pria:** Grosir celana dalam pria dan boxer harian berbahan nyaman dengan seri lengkap (termasuk seri La Paris).',
    '- **Celana Dalam Wanita:** Grosir celana dalam wanita berbagai ukuran (M, L, XL, 3L) untuk perputaran stok harian toko (termasuk seri Yutind).',
    '- **Kaos Kaki:** Kaos kaki grosir harian dan kasual langsung dari distributor kaos kaki untuk toko & reseller (termasuk seri Supersocks).',
    '- **Handuk:** Grosir handuk katun berbagai pilihan warna dari supplier dan distributor handuk (termasuk seri Beries).',
    '- **Sarung Tangan:** Stok grosir sarung tangan harian sebagai pelengkap variasi belanja toko dan reseller.',
    '',
    '## Halaman & Dokumen Resmi',
    '',
    `- [Supplier Pakaian Dalam & Grosir Kaos Kaki](${origin}/supplier-pakaian-dalam/): Halaman utama profil supplier, 6 kategori produk grosir, 4 langkah kulakan, dokumentasi transaksi grosir nyata, dan 7 FAQ.`,
    `- [Ringkasan Lengkap B2B & FAQ (Markdown)](${origin}/llms-full.txt): Representasi Markdown lengkap berisi seluruh informasi produk, skema pemesanan B2B, bukti pengiriman tersensor, dan 7 jawaban FAQ untuk sistem AI.`,
    `- [Kebijakan Privasi](${origin}/kebijakan-privasi/): Penjelasan transparan penyimpanan peramban opsional dan layanan WhatsApp resmi Citra Grosir.`,
    '- [WhatsApp Customer Service Resmi Citra Grosir](https://wa.me/6281232342785): Kanal resmi (+62 812-3234-2785) untuk meminta katalog terbaru, cek ketersediaan seri stok, dan daftar harga grosir.',
    '',
  ].join('\n');
}

function extractGraphNodes(sourceHtml) {
  const match = String(sourceHtml || '').match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/);
  if (!match) return { categories: [], faqs: [] };
  try {
    const parsed = JSON.parse(match[1]);
    const graph = Array.isArray(parsed['@graph']) ? parsed['@graph'] : [];
    const catalogNode = graph.find((n) => n['@type'] === 'OfferCatalog');
    const faqNode = graph.find((n) => n['@type'] === 'FAQPage');
    const categories = Array.isArray(catalogNode?.itemListElement)
      ? catalogNode.itemListElement.map((item) => ({
          name: String(item.name || '').trim(),
          description: String(item.description || '').trim(),
        }))
      : [];
    const faqs = Array.isArray(faqNode?.mainEntity)
      ? faqNode.mainEntity.map((qa) => ({
          question: String(qa.name || '').trim(),
          answer: String(qa.acceptedAnswer?.text || '').trim(),
        }))
      : [];
    return { categories, faqs };
  } catch {
    return { categories: [], faqs: [] };
  }
}

const HTML_ENTITIES = {
  '&amp;': '&',
  '&lt;': '<',
  '&gt;': '>',
  '&quot;': '"',
  '&#39;': "'",
  '&apos;': "'",
  '&nbsp;': ' ',
  '&ldquo;': '“',
  '&rdquo;': '”',
};

function htmlText(fragment) {
  return String(fragment || '')
    .replace(/<svg[\s\S]*?<\/svg>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&(?:amp|lt|gt|quot|#39|apos|nbsp|ldquo|rdquo);/gi, (m) => HTML_ENTITIES[m.toLowerCase()] || m)
    .replace(/\s+/g, ' ')
    .trim();
}

function extractMainSections(sourceHtml) {
  const main = String(sourceHtml || '').match(/<main\b[\s\S]*?<\/main>/i)?.[0] || '';
  const aboutBody = main.match(/<div class="cgs-about-body">([\s\S]*?)<\/div>/i)?.[1] || '';
  const profileParagraphs = Array.from(aboutBody.matchAll(/<p\b[^>]*>([\s\S]*?)<\/p>/gi), (m) => htmlText(m[1])).filter(Boolean);

  const statsList = main.match(/<ul class="cgs-stats-grid"[^>]*>([\s\S]*?)<\/ul>/i)?.[1] || '';
  const stats = Array.from(
    statsList.matchAll(/<li\b[^>]*>[\s\S]*?<strong>([\s\S]*?)<\/strong>[\s\S]*?<span>([\s\S]*?)<\/span>/gi),
    (m) => {
      const label = htmlText(m[2]).toLowerCase().replace(/\b\w/g, (c) => c.toUpperCase());
      return `**${htmlText(m[1])}** ${label}`;
    },
  );

  const uspItems = Array.from(
    main.matchAll(/<article class="cgs-usp-card">[\s\S]*?<h3>([\s\S]*?)<\/h3>[\s\S]*?<p\b[^>]*>([\s\S]*?)<\/p>/gi),
    (m) => ({ title: htmlText(m[1]), body: htmlText(m[2]) }),
  );

  const productAlts = new Map(
    Array.from(
      main.matchAll(/<article class="cgs-product-card"[\s\S]*?<img\b[^>]*alt="([^"]*)"[\s\S]*?<h3>([\s\S]*?)<\/h3>/gi),
      (m) => [htmlText(m[2]), htmlText(m[1])],
    ),
  );

  const steps = Array.from(
    main.matchAll(/<li class="cgs-step-card">[\s\S]*?<h3>([\s\S]*?)<\/h3>[\s\S]*?<p\b[^>]*>([\s\S]*?)<\/p>/gi),
    (m) => ({ title: htmlText(m[1]), body: htmlText(m[2]) }),
  );

  const proofs = Array.from(
    main.matchAll(/<article class="cgs-proof-card"[\s\S]*?<\/article>/gi),
    (m) => {
      const rows = Array.from(
        m[0].matchAll(/<div class="cgs-proof-meta-row">[\s\S]*?<dt>([\s\S]*?)<\/dt>[\s\S]*?<dd>([\s\S]*?)<\/dd>/gi),
        (r) => [htmlText(r[1]).toLowerCase(), htmlText(r[2])],
      );
      const map = Object.fromEntries(rows);
      return { date: map.tanggal || '', product: map.produk || '' };
    },
  ).filter((p) => p.date && p.product);

  return { profileParagraphs, stats, uspItems, productAlts, steps, proofs };
}

export function buildLlmsFullTxt({ origin, buildDate, sourceHtml }) {
  const { categories, faqs } = extractGraphNodes(sourceHtml);
  const { profileParagraphs, stats, uspItems, productAlts, steps, proofs } = extractMainSections(sourceHtml);

  const categoryLines = categories.map((cat, idx) => {
    const alt = productAlts.get(cat.name);
    const hint = alt ? ` Contoh: ${alt}.` : '';
    return `${idx + 1}. **${cat.name}:** ${cat.description}${hint}`;
  });

  const statLines = [
    ...stats.map((s) => `- ${s}`),
    '- **1 Lusin (12 pcs)** Minimum Pemesanan Grosir',
    `- **${categories.length} Kategori** Produk Harian dalam Satu Alur Pemesanan`,
  ];

  const uspLines = uspItems.map((item) => `- **${item.title}:** ${item.body}`);
  const stepLines = steps.map((step, idx) => `${idx + 1}. **${step.title}:** ${step.body}`);
  const proofLines = proofs.map((p) => `- **${p.date}:** ${p.product}.`);

  const faqLines = faqs.flatMap((qa, idx) => [
    `### ${idx + 1}. ${qa.question}`,
    qa.answer,
    '',
  ]);

  return [
    '# Citra Grosir — Supplier Pakaian Dalam & Grosir Kaos Kaki untuk Reseller & Toko',
    '',
    `- **URL Kanonis:** ${origin}/supplier-pakaian-dalam/`,
    `- **Kebijakan Privasi:** ${origin}/kebijakan-privasi/`,
    `- **Ringkasan Singkat (llms.txt):** ${origin}/llms.txt`,
    `- **Bahasa:** id-ID`,
    `- **Terakhir diperbarui:** ${buildDate}`,
    '',
    '## 1. Profil & Positioning B2B',
    '',
    ...profileParagraphs.flatMap((p) => [p, '']),
    'Halaman ini dirancang khusus untuk konsultasi katalog B2B tanpa keranjang belanja publik atau harga eceran terbuka demi menjaga struktur margin jual kembali mitra reseller dan pemilik toko.',
    '',
    '## 2. Statistik Tervalidasi',
    '',
    ...statLines,
    '',
    '## 3. Alasan Mitra Memilih Citra Grosir',
    '',
    ...uspLines,
    '',
    '## 4. Enam Kategori Produk Grosir',
    '',
    ...categoryLines,
    '',
    '## 5. Empat Langkah Mudah Kulakan Grosir',
    '',
    ...stepLines,
    '',
    '## 6. Dokumentasi Transaksi Grosir Nyata (Identitas & Nominal Disensor)',
    '',
    ...proofLines,
    '',
    '## 7. Pertanyaan Umum (FAQ)',
    '',
    ...faqLines,
    '## 8. Kontak Resmi',
    '',
    '- **WhatsApp Customer Service Resmi:** +62 812-3234-2785 (https://wa.me/6281232342785)',
    `- **Halaman Supplier:** ${origin}/supplier-pakaian-dalam/`,
    `- **Kebijakan Privasi:** ${origin}/kebijakan-privasi/`,
    '',
  ].join('\n');
}
