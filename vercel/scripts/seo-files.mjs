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

export function buildLlmsFullTxt({ origin, buildDate, sourceHtml }) {
  const { categories, faqs } = extractGraphNodes(sourceHtml);

  const seriesHints = {
    'Bra Wanita': 'Contoh katalog: Bra Wanita La Paris 5588.',
    'Celana Dalam Pria': 'Contoh katalog: Boxer La Paris BXR W003 aneka warna.',
    'Celana Dalam Wanita': 'Contoh katalog: Yutind SA-20 ukuran M, L, XL, 3L.',
    'Kaos Kaki': 'Contoh katalog: Kaos Kaki kasual Supersocks KK FM 116-2602.',
    Handuk: 'Contoh katalog: Handuk katun Beries 30x70 berbagai pilihan warna.',
    'Sarung Tangan': 'Contoh katalog: Sarung Tangan FG 805-3A aneka warna.',
  };

  const categoryLines = categories.map((cat, idx) => {
    const hint = seriesHints[cat.name] ? ` ${seriesHints[cat.name]}` : '';
    return `${idx + 1}. **${cat.name}:** ${cat.description}${hint}`;
  });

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
    'Citra Grosir Surabaya adalah pusat grosir pakaian dalam dan distributor kaos kaki untuk reseller, agen, serta pemilik toko di seluruh Indonesia. Dipercaya lewat **70.000+ produk terjual**, **2.000+ mitra reseller**, dan **40.000+ pelanggan puas**, kami menyediakan stok harian lengkap mulai dari bra, celana dalam pria & wanita, kaos kaki, handuk, hingga sarung tangan.',
    '',
    'Pembelian grosir cukup mulai **1 lusin (12 pcs)** dengan pengiriman ekspedisi reguler maupun kargo dari Surabaya ke seluruh Indonesia bersama tim Customer Service resmi. Halaman ini dirancang khusus untuk konsultasi katalog B2B tanpa keranjang belanja publik atau harga eceran terbuka demi menjaga struktur margin jual kembali mitra reseller dan pemilik toko.',
    '',
    '## 2. Statistik Tervalidasi',
    '',
    '- **70.000+** Produk Terjual',
    '- **2.000+** Mitra Reseller',
    '- **40.000+** Pelanggan Puas',
    '- **1 Lusin (12 pcs)** Minimum Pemesanan Grosir',
    '- **6 Kategori** Produk Harian dalam Satu Alur Pemesanan',
    '',
    '## 3. Alasan Mitra Memilih Citra Grosir',
    '',
    '- **Kualitas Produk:** Pilihan pakaian dalam dan pelengkap stok usaha yang diseleksi untuk menjaga kepuasan pelanggan toko.',
    '- **Harga Grosir:** Skema harga grosir dan distributor untuk reseller, agen, dan pemilik toko mulai dari 1 lusin (12 pcs).',
    '- **Pilihan Pengiriman:** Dukungan pengiriman ke berbagai wilayah Indonesia dengan pilihan ekspedisi reguler dan kargo yang dikonfirmasi bersama CS.',
    '- **Layanan Customer Service:** Tim Customer Service resmi siap membantu permintaan katalog, cek ketersediaan stok, dan rincian pemesanan via WhatsApp.',
    '',
    '## 4. Enam Kategori Produk Grosir',
    '',
    ...categoryLines,
    '',
    '## 5. Empat Langkah Mudah Kulakan Grosir',
    '',
    '1. **Minta Katalog Grosir:** Hubungi WhatsApp Customer Service resmi Citra Grosir (+62 812-3234-2785) untuk mendapatkan katalog produk dan informasi harga grosir terbaru.',
    '2. **Pilih Produk:** Tentukan kategori produk, model, dan jumlah pesanan sesuai kebutuhan stok toko mulai dari minimum order 1 lusin (12 pcs).',
    '3. **Konfirmasi Pesanan:** Pastikan rincian barang, ketersediaan stok, estimasi ongkos kirim, dan konfirmasi pembayaran langsung bersama tim CS resmi.',
    '4. **Pengiriman Barang:** Pesanan dikemas secara rapi dan dikirim ke alamat tujuan menggunakan pilihan ekspedisi atau kargo yang telah disepakati.',
    '',
    '## 6. Dokumentasi Transaksi Grosir Nyata (Identitas & Nominal Disensor)',
    '',
    '- **13 November 2026:** Handuk Grosir — 8 Lusin (Pengiriman tujuan Banyuwangi).',
    '- **09 November 2026:** Handuk & Sapu Tangan Grosir — 5 Lusin (Pengiriman tujuan Cilacap).',
    '- **03 November 2026:** Bra Wanita La Paris — 10 Lusin (Pengiriman tujuan Denpasar).',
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
