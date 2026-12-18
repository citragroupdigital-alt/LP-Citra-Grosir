<?php
defined('ABSPATH') || exit;

/**
 * Single source of truth for the six Citra Grosir wholesale categories.
 * Consumed by both HTML (S05 Kategori Produk) and OfferCatalog JSON-LD.
 */
function cgs_catalog_items() {
    return array(
        array(
            'key' => 'category_0',
            'name' => 'Bra Wanita',
            'alt' => 'Grosir bra dan baju dalam wanita Citra Grosir untuk stok toko',
            'description' => 'Pilihan bra dan BH harian dari pusat grosir pakaian dalam dan grosir baju dalam dengan model serta ukuran lengkap untuk toko dan reseller.',
        ),
        array(
            'key' => 'category_1',
            'name' => 'Celana Dalam Pria',
            'alt' => 'Supplier underwear dan grosir celana dalam pria Citra Grosir',
            'description' => 'Koleksi celana dalam pria dari supplier underwear dan grosir daleman berbahan nyaman dengan seri lengkap untuk perputaran stok harian toko.',
        ),
        array(
            'key' => 'category_2',
            'name' => 'Celana Dalam Wanita',
            'alt' => 'Distributor dan grosir celana dalam wanita Citra Grosir',
            'description' => 'Pilihan celana dalam wanita untuk kulakan pakaian dalam dan kebutuhan distributor pakaian dalam dengan ketersediaan seri stok berkelanjutan.',
        ),
        array(
            'key' => 'category_3',
            'name' => 'Kaos Kaki',
            'alt' => 'Supplier dan distributor kaos kaki grosir Citra Grosir untuk reseller',
            'description' => 'Pilihan kaos kaki grosir harian untuk kulakan di toko grosir kaos kaki, tersedia langsung dari distributor kaos kaki bagi reseller dan pemilik toko.',
        ),
        array(
            'key' => 'category_4',
            'name' => 'Handuk',
            'alt' => 'Grosir handuk harian untuk toko dan reseller Citra Grosir',
            'description' => 'Pilihan handuk grosir untuk melengkapi lini kebutuhan harian toko dan meningkatkan variasi belanja pelanggan Anda.',
        ),
        array(
            'key' => 'category_5',
            'name' => 'Sarung Tangan',
            'alt' => 'Grosir sarung tangan harian pelengkap stok Citra Grosir',
            'description' => 'Stok sarung tangan grosir sebagai pelengkap kategori usaha harian dengan minimum pembelian mulai 1 lusin.',
        ),
    );
}

/**
 * Single source of truth for buyer-intent AEO/GEO FAQs (synced 1:1 with FAQPage JSON-LD).
 */
function cgs_faq_items() {
    return array(
        'Berapa minimum pembelian kulakan pakaian dalam dan kaos kaki di Citra Grosir?' =>
            'Minimum pembelian di Citra Grosir mulai dari 1 lusin (12 pcs) per pesanan grosir. Ketentuan ini dirancang fleksibel untuk kebutuhan kulakan pakaian dalam maupun kulakan kaos kaki bagi 2.000+ mitra reseller, agen, dan pemilik toko yang ingin menguji seri produk maupun menjaga perputaran stok harian secara bertahap.',
        'Produk apa saja yang tersedia di pusat grosir pakaian dalam dan toko grosir kaos kaki Citra Grosir?' =>
            'Citra Grosir menyediakan enam kategori produk harian, yaitu bra wanita, celana dalam pria, celana dalam wanita, kaos kaki grosir, handuk, dan sarung tangan. Sebagai pusat grosir pakaian dalam, supplier underwear, grosir baju dalam, grosir daleman, sekaligus toko grosir kaos kaki, kami membantu pemilik toko melengkapi stok unggulan dalam satu tempat.',
        'Apakah Citra Grosir melayani supplier kaos kaki untuk reseller baru, agen, dan pemilik toko?' =>
            'Ya, Citra Grosir berperan sebagai supplier pakaian dalam, distributor pakaian dalam, tempat grosir kaos kaki, distributor kaos kaki, serta supplier kaos kaki untuk reseller pemula, agen, dan pemilik toko. Dengan rekam jejak 70.000+ produk terjual dan 40.000+ pelanggan puas, mitra baru dapat memulai kulakan dari 1 lusin sebelum memperbesar volume.',
        'Bagaimana cara mendapatkan katalog dan daftar harga grosir pakaian dalam serta kaos kaki?' =>
            'Klik tombol Minta Katalog Grosir pada halaman ini untuk terhubung langsung dengan Customer Service resmi Citra Grosir melalui WhatsApp di +62 812-3234-2785. Tim CS akan mengirimkan katalog produk terbaru, daftar harga grosir pakaian dalam dan kaos kaki, serta informasi ketersediaan seri ukuran sesuai kebutuhan stok usaha Anda.',
        'Apakah daftar harga dan keranjang belanja tersedia langsung di website?' =>
            'Tidak, halaman Citra Grosir memang dirancang khusus untuk konsultasi katalog B2B tanpa keranjang belanja atau harga eceran publik. Alur ini menjaga struktur harga grosir bagi pemilik toko dan reseller, sekaligus memastikan setiap mitra memperoleh daftar harga terbaru, rincian minimum order 1 lusin, dan rekomendasi seri stok langsung dari CS resmi.',
        'Apakah Citra Grosir melayani grosir pakaian dalam Surabaya, supplier kaos kaki Surabaya, dan pengiriman ke seluruh Indonesia?' =>
            'Ya, Citra Grosir melayani kebutuhan grosir pakaian dalam Surabaya, distributor pakaian dalam Surabaya, dan supplier kaos kaki Surabaya, serta pengiriman pesanan grosir ke seluruh wilayah Indonesia. Pilihan ekspedisi reguler maupun kargo hemat untuk volume kulakan besar beserta estimasi ongkos kirim dikonfirmasi langsung bersama Customer Service resmi sebelum pesanan diproses.',
        'Bagaimana alur pemesanan kulakan di Citra Grosir?' =>
            'Alur pemesanan kulakan di Citra Grosir terdiri dari empat langkah praktis: pertama hubungi CS WhatsApp resmi untuk meminta katalog grosir, kedua pilih kategori produk dan jumlah mulai 1 lusin (12 pcs), ketiga konfirmasi rincian barang, ongkos kirim, serta pembayaran bersama CS, dan keempat pesanan dikemas rapi lalu dikirim sesuai ekspedisi pilihan.',
    );
}

function cgs_seo_title_text() {
    return 'Supplier Pakaian Dalam & Grosir Kaos Kaki | Citra Grosir';
}

function cgs_seo_description() {
    return 'Supplier & distributor pakaian dalam serta grosir kaos kaki untuk reseller & toko. Kulakan mulai 1 lusin, kirim Surabaya & seluruh Indonesia via WhatsApp.';
}

function cgs_seo_robots($s = null) {
    $s = is_array($s) ? $s : cgs_settings();
    if (($s['mode'] ?? 'off') !== 'active' || cgs_active_blocked($s)) {
        return 'noindex, nofollow';
    }
    return 'index, follow, max-snippet:-1, max-image-preview:large, max-video-preview:-1';
}

function cgs_seo_canonical($s = null) {
    $s = is_array($s) ? $s : cgs_settings();
    if (!empty($s['page_id'])) {
        $url = get_permalink((int) $s['page_id']);
        if ($url) {
            return $url;
        }
    }
    return home_url('/supplier-pakaian-dalam/');
}

function cgs_seo_asset_image($id, $fallback_rel = '') {
    if ($id && wp_attachment_is_image($id)) {
        $url = wp_get_attachment_image_url((int) $id, 'full');
        if ($url) {
            return $url;
        }
    }
    if ($fallback_rel && file_exists(CGS_DIR . $fallback_rel)) {
        $url = CGS_URL . $fallback_rel;
        if (strpos($url, 'http://') === 0 || strpos($url, 'https://') === 0) {
            return $url;
        }
        return rtrim(home_url('/'), '/') . '/' . ltrim($url, '/');
    }
    return '';
}

function cgs_seo_json_ld($s = null) {
    $s = is_array($s) ? $s : cgs_settings();
    $home = home_url('/');
    $canonical = cgs_seo_canonical($s);
    $logo = cgs_seo_asset_image((int) ($s['logo'] ?? 0), 'assets/logo-citra.png');

    $org = array(
        '@type' => array('Organization', 'WholesaleStore'),
        '@id' => $canonical . '#organization',
        'name' => 'Citra Grosir',
        'url' => $home,
        'description' => 'Supplier, pusat grosir, dan distributor pakaian dalam (bra wanita, celana dalam pria dan wanita, baju dalam, daleman, underwear) serta grosir kaos kaki, handuk, dan sarung tangan untuk reseller, agen, dan pemilik toko mulai 1 lusin (12 pcs).',
        'knowsAbout' => array(
            'Supplier Pakaian Dalam',
            'Grosir Pakaian Dalam',
            'Distributor Pakaian Dalam',
            'Grosir Kaos Kaki',
            'Supplier Kaos Kaki',
            'Distributor Kaos Kaki',
        ),
        'areaServed' => array(
            array('@type' => 'City', 'name' => 'Surabaya'),
            array('@type' => 'Country', 'name' => 'Indonesia'),
        ),
    );
    if ($logo) {
        $org['logo'] = $logo;
    }
    $street = trim((string) ($s['address'] ?? ''));
    if ($street !== '') {
        $org['address'] = array(
            '@type' => 'PostalAddress',
            'streetAddress' => $street,
            'addressCountry' => 'ID',
        );
    }
    $org['contactPoint'] = array(
        '@type' => 'ContactPoint',
        'telephone' => '+' . CGS_WA_PHONE,
        'contactType' => 'sales',
        'availableLanguage' => 'Indonesian',
    );

    $catalog_elements = array();
    foreach (cgs_catalog_items() as $idx => $item) {
        $catalog_elements[] = array(
            '@type' => 'ListItem',
            'position' => $idx + 1,
            'name' => $item['name'],
            'description' => $item['description'],
        );
    }

    $faq_entities = array();
    foreach (cgs_faq_items() as $question => $answer) {
        $faq_entities[] = array(
            '@type' => 'Question',
            'name' => $question,
            'acceptedAnswer' => array('@type' => 'Answer', 'text' => $answer),
        );
    }

    return array(
        '@context' => 'https://schema.org',
        '@graph' => array(
            $org,
            array(
                '@type' => 'WebPage',
                '@id' => $canonical . '#webpage',
                'url' => $canonical,
                'name' => cgs_seo_title_text(),
                'description' => cgs_seo_description(),
                'inLanguage' => 'id-ID',
                'isPartOf' => array('url' => $home, 'name' => 'Citra Grosir'),
                'about' => array('@id' => $canonical . '#organization'),
                'breadcrumb' => array('@id' => $canonical . '#breadcrumb'),
                'mainEntity' => array('@id' => $canonical . '#catalog'),
            ),
            array(
                '@type' => 'BreadcrumbList',
                '@id' => $canonical . '#breadcrumb',
                'itemListElement' => array(
                    array('@type' => 'ListItem', 'position' => 1, 'name' => 'Beranda', 'item' => $home),
                    array('@type' => 'ListItem', 'position' => 2, 'name' => 'Supplier Pakaian Dalam', 'item' => $canonical),
                ),
            ),
            array(
                '@type' => 'OfferCatalog',
                '@id' => $canonical . '#catalog',
                'name' => 'Kategori Produk Supplier Pakaian Dalam & Grosir Kaos Kaki Citra Grosir',
                'itemListElement' => $catalog_elements,
            ),
            array(
                '@type' => 'FAQPage',
                '@id' => $canonical . '#faq',
                'mainEntity' => $faq_entities,
            ),
        ),
    );
}

function cgs_seo_render_head($s = null) {
    $s = is_array($s) ? $s : cgs_settings();
    $title = cgs_seo_title_text();
    $desc = cgs_seo_description();
    $robots = cgs_seo_robots($s);
    $canonical = cgs_seo_canonical($s);
    $og_image = cgs_seo_asset_image((int) ($s['hero'] ?? 0), '');
    if (!$og_image) {
        $og_image = cgs_seo_asset_image((int) ($s['logo'] ?? 0), 'assets/logo-citra.png');
    }
    echo '<meta name="description" content="' . esc_attr($desc) . '">' . "\n";
    echo '<meta name="robots" content="' . esc_attr($robots) . '">' . "\n";
    echo '<link rel="canonical" href="' . esc_url($canonical) . '">' . "\n";
    echo '<meta property="og:locale" content="id_ID">' . "\n";
    echo '<meta property="og:type" content="website">' . "\n";
    echo '<meta property="og:site_name" content="Citra Grosir">' . "\n";
    echo '<meta property="og:title" content="' . esc_attr($title) . '">' . "\n";
    echo '<meta property="og:description" content="' . esc_attr($desc) . '">' . "\n";
    echo '<meta property="og:url" content="' . esc_url($canonical) . '">' . "\n";
    if ($og_image) {
        echo '<meta property="og:image" content="' . esc_url($og_image) . '">' . "\n";
        echo '<meta name="twitter:card" content="summary_large_image">' . "\n";
        echo '<meta name="twitter:image" content="' . esc_url($og_image) . '">' . "\n";
    } else {
        echo '<meta name="twitter:card" content="summary">' . "\n";
    }
    echo '<meta name="twitter:title" content="' . esc_attr($title) . '">' . "\n";
    echo '<meta name="twitter:description" content="' . esc_attr($desc) . '">' . "\n";
    echo '<script type="application/ld+json">' .
        wp_json_encode(cgs_seo_json_ld($s), JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE | JSON_HEX_TAG | JSON_HEX_AMP) .
        '</script>' . "\n";
}

function cgs_seo_filter_title($title) {
    return cgs_is_page() ? cgs_seo_title_text() : $title;
}

function cgs_seo_wp_head() {
    if (cgs_is_page()) {
        cgs_seo_render_head();
    }
}

/**
 * Surgically isolate Rank Math PRO (and Yoast fallback) metadata/OG/Twitter/JSON-LD
 * ONLY on /supplier-pakaian-dalam/. Global Rank Math PRO, sitemaps, and GSC verification remain intact.
 */
function cgs_seo_page_isolation() {
    if (!cgs_is_page()) {
        return;
    }
    remove_action('wp_head', 'rel_canonical');
    foreach (array(
        'rank_math/frontend/title',
        'rank_math/frontend/description',
        'rank_math/frontend/canonical',
        'rank_math/opengraph/facebook',
        'rank_math/opengraph/twitter',
        'wpseo_title',
        'wpseo_metadesc',
        'wpseo_canonical',
        'wpseo_robots',
        'wpseo_opengraph_title',
        'wpseo_opengraph_desc',
        'wpseo_opengraph_url',
        'wpseo_opengraph_image',
        'wpseo_twitter_title',
        'wpseo_twitter_description',
        'wpseo_twitter_image',
    ) as $hook) {
        add_filter($hook, '__return_false', 999);
    }
    add_filter('rank_math/frontend/robots', '__return_empty_array', 999);
    add_filter('rank_math/json_ld', '__return_empty_array', 999);
    add_filter('wpseo_json_ld_output', '__return_empty_array', 999);
    remove_all_actions('rank_math/opengraph/facebook');
    remove_all_actions('rank_math/opengraph/twitter');
}
