<?php
defined('ABSPATH') || exit;

$s = cgs_settings();
$privacy_url = get_privacy_policy_url();
$consent_mode = cgs_consent_mode($s);
$has_consent_ui = $consent_mode === 'standalone' || $consent_mode === 'external';
$categories = cgs_catalog_items();
$faqs = cgs_faq_items();
$testimonials = cgs_visible_testimonials($s);
$proofs = cgs_visible_proofs($s);
$address = trim((string) ($s['address'] ?? ''));
$service_hours = trim((string) ($s['service_hours'] ?? ''));

$usps = array(
    array(
        'icon' => 'shield-check',
        'title' => 'Kualitas Produk',
        'desc' => 'Pilihan pakaian dalam dan pelengkap stok usaha yang diseleksi untuk menjaga kepuasan pelanggan toko Anda.',
    ),
    array(
        'icon' => 'tag',
        'title' => 'Harga Grosir',
        'desc' => 'Skema harga grosir dan distributor untuk reseller, agen, dan pemilik toko mulai dari 1 lusin (12 pcs).',
    ),
    array(
        'icon' => 'truck',
        'title' => 'Pilihan Pengiriman',
        'desc' => 'Dukungan pengiriman ke berbagai wilayah Indonesia dengan pilihan ekspedisi dan kargo yang dikonfirmasi bersama CS.',
    ),
    array(
        'icon' => 'headset',
        'title' => 'Layanan Customer Service',
        'desc' => 'Tim Customer Service resmi siap membantu permintaan katalog, cek ketersediaan stok, dan rincian pemesanan via WhatsApp.',
    ),
);

$steps = array(
    array(
        'num' => '01',
        'icon' => 'message-circle',
        'title' => 'Minta Katalog Grosir',
        'desc' => 'Hubungi WhatsApp Customer Service resmi Citra Grosir untuk mendapatkan katalog produk dan informasi harga grosir terbaru.',
    ),
    array(
        'num' => '02',
        'icon' => 'shopping-bag',
        'title' => 'Pilih Produk',
        'desc' => 'Tentukan kategori produk, model, dan jumlah pesanan sesuai kebutuhan stok toko mulai dari minimum order 1 lusin (12 pcs).',
    ),
    array(
        'num' => '03',
        'icon' => 'circle-check',
        'title' => 'Konfirmasi Pesanan',
        'desc' => 'Pastikan rincian barang, ketersediaan stok, estimasi ongkos kirim, dan konfirmasi pembayaran langsung bersama tim CS resmi.',
    ),
    array(
        'num' => '04',
        'icon' => 'truck',
        'title' => 'Pengiriman Barang',
        'desc' => 'Pesanan dikemas secara rapi dan dikirim ke alamat tujuan menggunakan pilihan ekspedisi atau kargo yang telah disepakati.',
    ),
);
?>
<div class="cgs-root">
    <a class="cgs-skip" href="#cgs-main">Lewati ke konten utama</a>
    <?php if (!cgs_wa_url()) : ?>
        <p id="cgs-setup" class="cgs-sr-only">Nomor WhatsApp Customer Service resmi sedang dalam tahap konfigurasi.</p>
    <?php endif; ?>

    <!-- S01: Custom Header -->
    <header class="cgs-header" data-section="header">
        <div class="cgs-container cgs-header-inner">
            <a class="cgs-brand" href="#cgs-main" aria-label="Citra Grosir — Supplier Pakaian Dalam"><?php cgs_brand(); ?></a>
            <nav class="cgs-nav" aria-label="Navigasi halaman">
                <a href="#produk">Produk Grosir</a>
                <a href="#keunggulan">Keunggulan</a>
                <a href="#tentang">Tentang Kami</a>
                <a href="#faq">FAQ</a>
            </nav>
            <div class="cgs-header-cta">
                <?php cgs_cta('header', 'compact', 'Minta Katalog Grosir', 'Minta Katalog'); ?>
            </div>
        </div>
    </header>

    <main id="cgs-main" tabindex="-1">
        <!-- S02: Hero -->
        <section class="cgs-section cgs-hero" data-section="hero" aria-labelledby="cgs-hero-title">
            <div class="cgs-container cgs-hero-grid">
                <div class="cgs-hero-copy">
                    <p class="cgs-eyebrow">SUPPLIER &amp; DISTRIBUTOR PAKAIAN DALAM &amp; KAOS KAKI</p>
                    <h1 id="cgs-hero-title">Supplier Pakaian Dalam &amp; Grosir Kaos Kaki untuk Reseller &amp; Toko</h1>
                    <p class="cgs-intro">Citra Grosir adalah pusat grosir pakaian dalam dan supplier kaos kaki untuk reseller, agen, serta pemilik toko. Kami melayani kulakan pakaian dalam dan kulakan kaos kaki mulai 1 lusin (12 pcs) dengan katalog serta daftar harga grosir resmi melalui Customer Service WhatsApp.</p>
                    <div class="cgs-hero-actions" data-cgs-hero-cta>
                        <a class="cgs-button cgs-button-outline" href="#produk">
                            Lihat Produk Grosir
                            <span class="cgs-btn-icon" aria-hidden="true"><?php echo cgs_icon('arrow-down', 18); ?></span>
                        </a>
                    </div>
                    <p class="cgs-shipping-pill">
                        <span class="cgs-pill-icon" aria-hidden="true"><?php echo cgs_icon('truck', 18); ?></span>
                        <span>Melayani Pengiriman ke Seluruh Indonesia</span>
                    </p>
                </div>
                <div class="cgs-hero-media">
                    <div class="cgs-hero-frame">
                        <?php cgs_image('hero', 'Koleksi Pakaian Dalam & Kaos Kaki Grosir Citra Grosir', 'lcp', 'Koleksi grosir pakaian dalam dan kaos kaki Citra Grosir untuk reseller dan pemilik toko'); ?>
                    </div>
                    <div class="cgs-moq-card" aria-label="Minimum order grosir 12 pcs atau 1 lusin">
                        <span class="cgs-moq-label">Minimum Order</span>
                        <strong class="cgs-moq-value">12 pcs (1 Lusin)</strong>
                    </div>
                </div>
            </div>
        </section>

        <!-- S03: Validated Statistics Band -->
        <section class="cgs-stats-band" data-section="statistics" aria-label="Statistik Citra Grosir">
            <div class="cgs-container">
                <ul class="cgs-stats-grid">
                    <li class="cgs-stat-item">
                        <strong>70.000+</strong>
                        <span>PRODUK TERJUAL</span>
                    </li>
                    <li class="cgs-stat-item">
                        <strong>2.000+</strong>
                        <span>MITRA RESELLER</span>
                    </li>
                    <li class="cgs-stat-item">
                        <strong>40.000+</strong>
                        <span>PELANGGAN PUAS</span>
                    </li>
                </ul>
            </div>
        </section>

        <!-- S04: USP / Keunggulan -->
        <section class="cgs-section cgs-usp" id="keunggulan" data-section="usp" aria-labelledby="cgs-usp-title">
            <div class="cgs-container">
                <div class="cgs-section-head cgs-section-head-center">
                    <p class="cgs-eyebrow">KEUNGGULAN CITRA GROSIR</p>
                    <h2 id="cgs-usp-title">Alasan Mitra Memilih Kami sebagai Supplier Pakaian Dalam</h2>
                </div>
                <div class="cgs-usp-grid">
                    <?php foreach ($usps as $usp) : ?>
                        <article class="cgs-usp-card">
                            <span class="cgs-icon-box" aria-hidden="true"><?php echo cgs_icon($usp['icon'], 22); ?></span>
                            <h3><?php echo esc_html($usp['title']); ?></h3>
                            <p><?php echo esc_html($usp['desc']); ?></p>
                        </article>
                    <?php endforeach; ?>
                </div>
            </div>
        </section>

        <!-- S05: 6 Product Categories (3x2 Desktop Grid, Floating-Arrow Carousel on Tablet & Mobile) -->
        <section class="cgs-section cgs-section-muted cgs-products" id="produk" data-section="categories" aria-labelledby="cgs-products-title">
            <div class="cgs-container">
                <div class="cgs-section-head cgs-section-head-center">
                    <p class="cgs-eyebrow">PRODUK GROSIR</p>
                    <h2 id="cgs-products-title">Pilihan produk untuk<br><span>kebutuhan toko Anda.</span></h2>
                </div>
                <div class="cgs-carousel" data-cgs-carousel data-carousel-label="Kategori produk grosir Citra Grosir" data-track-label="Daftar kategori produk">
                    <div class="cgs-carousel-viewport">
                        <div class="cgs-product-grid" data-cgs-carousel-track>
                            <?php foreach ($categories as $idx => $item) : ?>
                                <article class="cgs-product-card" data-cgs-carousel-slide data-slide-label="<?php echo esc_attr($item['name'] . ', slide ' . ($idx + 1) . ' dari ' . count($categories)); ?>" data-marker-name="<?php echo esc_attr('Pilih kategori ' . $item['name']); ?>">
                                    <div class="cgs-product-media">
                                        <?php cgs_image($item['key'], $item['name'], 'lazy', $item['alt']); ?>
                                    </div>
                                    <div class="cgs-product-body">
                                        <h3><?php echo esc_html($item['name']); ?></h3>
                                        <p class="cgs-product-desc"><?php echo esc_html($item['description']); ?></p>
                                    </div>
                                </article>
                            <?php endforeach; ?>
                        </div>
                        <div class="cgs-carousel-controls cgs-carousel-controls-media" data-cgs-carousel-controls hidden>
                            <button type="button" class="cgs-carousel-btn" data-cgs-carousel-prev aria-label="Kategori sebelumnya">
                                <?php echo cgs_icon('chevron-left', 20); ?>
                            </button>
                            <button type="button" class="cgs-carousel-btn" data-cgs-carousel-next aria-label="Kategori berikutnya">
                                <?php echo cgs_icon('chevron-right', 20); ?>
                            </button>
                        </div>
                    </div>
                    <nav class="cgs-carousel-markers" data-cgs-carousel-markers aria-label="Navigasi kategori produk" hidden></nav>
                    <p class="cgs-sr-only" aria-live="polite" aria-atomic="true" data-cgs-carousel-status></p>
                </div>
            </div>
        </section>

        <!-- S06: Tentang Citra Grosir -->
        <section class="cgs-section cgs-about" id="tentang" data-section="about" aria-labelledby="cgs-about-title">
            <div class="cgs-container cgs-about-grid">
                <div class="cgs-about-head">
                    <p class="cgs-eyebrow">TENTANG CITRA GROSIR</p>
                    <h2 id="cgs-about-title">Mitra Supplier Pakaian Dalam &amp; Kaos Kaki untuk Pertumbuhan Usaha Anda</h2>
                </div>
                <div class="cgs-about-media">
                    <?php cgs_image('about', 'Gudang & Stok Grosir Citra Grosir', 'lazy', 'Aktivitas stok dan gudang supplier pakaian dalam dan grosir kaos kaki Citra Grosir'); ?>
                </div>
                <div class="cgs-about-body">
                    <p>Citra Grosir adalah supplier, pusat grosir pakaian dalam, sekaligus tempat grosir kaos kaki dan distributor kaos kaki untuk reseller, agen, serta pemilik toko di Indonesia. Didukung rekam jejak lebih dari 70.000+ produk terjual, 2.000+ mitra reseller, dan 40.000+ pelanggan puas, kami menyediakan pasokan stok harian dengan skema harga grosir kompetitif.</p>
                    <p>Sebagai supplier underwear, grosir baju dalam, dan grosir daleman, Citra Grosir menghadirkan enam kategori produk harian: bra wanita, celana dalam pria, celana dalam wanita, kaos kaki grosir, handuk, serta sarung tangan. Mitra toko dapat mengonsolidasikan kulakan pakaian dalam dan kulakan kaos kaki dalam satu alur pemesanan yang terarah.</p>
                    <p>Minimum pemesanan grosir dimulai dari 1 lusin (12 pcs) agar pelaku usaha baru maupun toko berkembang dapat mengatur modal secara fleksibel. Citra Grosir melayani kebutuhan grosir pakaian dalam Surabaya, distributor pakaian dalam Surabaya, dan supplier kaos kaki Surabaya, serta pengiriman ekspedisi reguler maupun kargo ke seluruh wilayah Indonesia bersama tim Customer Service resmi.</p>
                    <?php if ($address !== '' || $service_hours !== '') : ?>
                        <div class="cgs-about-meta">
                            <?php if ($address !== '') : ?>
                                <p class="cgs-about-location">
                                    <span aria-hidden="true"><?php echo cgs_icon('map-pin', 18); ?></span>
                                    <span><?php echo esc_html($address); ?></span>
                                </p>
                            <?php endif; ?>
                            <?php if ($service_hours !== '') : ?>
                                <p class="cgs-about-hours"><?php echo esc_html('Jam layanan CS: ' . $service_hours); ?></p>
                            <?php endif; ?>
                        </div>
                    <?php endif; ?>
                </div>
            </div>
        </section>

        <!-- S07: Cara Pemesanan (4 Steps) -->
        <section class="cgs-section cgs-section-muted cgs-order" id="cara-pesan" data-section="order" aria-labelledby="cgs-order-title">
            <div class="cgs-container">
                <div class="cgs-section-head cgs-section-head-center">
                    <p class="cgs-eyebrow">CARA PEMESANAN</p>
                    <h2 id="cgs-order-title">Empat Langkah Mudah Kulakan Grosir</h2>
                </div>
                <ol class="cgs-steps-grid">
                    <?php foreach ($steps as $step) : ?>
                        <li class="cgs-step-card">
                            <div class="cgs-step-top">
                                <span class="cgs-step-num" aria-hidden="true"><?php echo esc_html($step['num']); ?></span>
                                <span class="cgs-icon-box" aria-hidden="true"><?php echo cgs_icon($step['icon'], 20); ?></span>
                            </div>
                            <h3><?php echo esc_html($step['title']); ?></h3>
                            <p><?php echo esc_html($step['desc']); ?></p>
                        </li>
                    <?php endforeach; ?>
                </ol>
            </div>
        </section>

        <!-- S08: Testimoni Mitra (NO quote icon per owner revision; staging-gated when placeholder) -->
        <?php if ($testimonials) : ?>
            <section class="cgs-section cgs-testimonials" id="testimoni" data-section="testimonials" aria-labelledby="cgs-testimonials-title">
                <div class="cgs-container">
                    <div class="cgs-section-head cgs-section-head-center">
                        <p class="cgs-eyebrow">TESTIMONI MITRA</p>
                        <h2 id="cgs-testimonials-title">Apa Kata Mitra Kami?</h2>
                    </div>
                    <div class="cgs-carousel" data-cgs-carousel data-carousel-label="Testimoni mitra Citra Grosir" data-track-label="Daftar testimoni mitra">
                        <div class="cgs-carousel-viewport">
                            <div class="cgs-testimonials-grid" data-cgs-carousel-track>
                                <?php foreach ($testimonials as $idx => $item) : ?>
                                    <article class="cgs-testimonial-card" data-cgs-carousel-slide data-slide-label="<?php echo esc_attr('Testimoni ' . $item['author'] . ', slide ' . ($idx + 1) . ' dari ' . count($testimonials)); ?>" data-marker-name="<?php echo esc_attr('Pilih testimoni ' . $item['author']); ?>">
                                        <p class="cgs-testimonial-quote"><?php echo esc_html($item['quote']); ?></p>
                                        <div class="cgs-testimonial-author">
                                            <span class="cgs-avatar" aria-hidden="true"><?php echo esc_html($item['initials']); ?></span>
                                            <div class="cgs-testimonial-meta">
                                                <h3><?php echo esc_html($item['author']); ?></h3>
                                                <p><?php echo esc_html($item['role']); ?></p>
                                            </div>
                                        </div>
                                    </article>
                                <?php endforeach; ?>
                            </div>
                            <div class="cgs-carousel-controls" data-cgs-carousel-controls hidden>
                                <button type="button" class="cgs-carousel-btn" data-cgs-carousel-prev aria-label="Testimoni sebelumnya">
                                    <?php echo cgs_icon('chevron-left', 20); ?>
                                </button>
                                <button type="button" class="cgs-carousel-btn" data-cgs-carousel-next aria-label="Testimoni berikutnya">
                                    <?php echo cgs_icon('chevron-right', 20); ?>
                                </button>
                            </div>
                        </div>
                        <nav class="cgs-carousel-markers" data-cgs-carousel-markers aria-label="Navigasi testimoni mitra" hidden></nav>
                        <p class="cgs-sr-only" aria-live="polite" aria-atomic="true" data-cgs-carousel-status></p>
                    </div>
                </div>
            </section>
        <?php endif; ?>

        <!-- S08B: Bukti Transaksi Grosir Nyata (Below Testimonials, Above FAQ; 3 Cards + Native Dialog Lightbox) -->
        <?php if ($proofs) : ?>
            <section class="cgs-section cgs-section-muted cgs-proofs" id="bukti-transaksi" data-section="proofs" aria-labelledby="cgs-proofs-title">
                <div class="cgs-container">
                    <div class="cgs-section-head cgs-section-head-center">
                        <p class="cgs-eyebrow">BUKTI TRANSAKSI</p>
                        <h2 id="cgs-proofs-title">Bukti Transaksi Grosir Nyata</h2>
                        <p class="cgs-section-sub">Dokumentasi transaksi penjualan Citra Grosir sebagai bukti aktivitas pemesanan grosir untuk kebutuhan stok toko, agen, dan distributor.</p>
                    </div>
                    <div class="cgs-carousel" data-cgs-carousel data-carousel-label="Bukti transaksi grosir Citra Grosir" data-track-label="Daftar bukti transaksi">
                        <div class="cgs-carousel-viewport">
                            <div class="cgs-proofs-grid" data-cgs-carousel-track>
                                <?php foreach ($proofs as $idx => $proof) : ?>
                                    <article class="cgs-proof-card" data-cgs-carousel-slide data-slide-label="<?php echo esc_attr($proof['title'] . ' ' . ($idx + 1) . ', slide ' . ($idx + 1) . ' dari ' . count($proofs)); ?>" data-marker-name="<?php echo esc_attr('Pilih bukti transaksi ' . ($idx + 1)); ?>">
                                        <div class="cgs-proof-preview">
                                            <?php if (!$proof['is_placeholder'] && $proof['thumb_url']) : ?>
                                                <img class="cgs-proof-img" src="<?php echo esc_url($proof['thumb_url']); ?>" alt="<?php echo esc_attr($proof['title'] . ' — ' . $proof['products']); ?>" loading="lazy" decoding="async">
                                            <?php else : ?>
                                                <?php echo cgs_proof_placeholder_svg($proof['ref_label'], $proof['products']); ?>
                                            <?php endif; ?>
                                        </div>
                                        <div class="cgs-proof-body">
                                            <h3><?php echo esc_html($proof['title']); ?></h3>
                                            <dl class="cgs-proof-meta">
                                                <div class="cgs-proof-meta-row">
                                                    <dt>
                                                        <span aria-hidden="true"><?php echo cgs_icon('calendar', 15); ?></span>
                                                        Tanggal
                                                    </dt>
                                                    <dd><?php echo esc_html($proof['date']); ?></dd>
                                                </div>
                                                <div class="cgs-proof-meta-row">
                                                    <dt>
                                                        <span aria-hidden="true"><?php echo cgs_icon('package', 15); ?></span>
                                                        Produk
                                                    </dt>
                                                    <dd><?php echo esc_html($proof['products']); ?></dd>
                                                </div>
                                            </dl>
                                            <button
                                                type="button"
                                                class="cgs-proof-btn"
                                                data-cgs-proof-open
                                                data-proof-title="<?php echo esc_attr($proof['title']); ?>"
                                                data-proof-date="<?php echo esc_attr($proof['date']); ?>"
                                                data-proof-products="<?php echo esc_attr($proof['products']); ?>"
                                                data-proof-ref="<?php echo esc_attr($proof['ref_label']); ?>"
                                                data-proof-src="<?php echo esc_url($proof['full_url']); ?>"
                                            >
                                                <span aria-hidden="true"><?php echo cgs_icon('zoom-in', 16); ?></span>
                                                <span>Lihat Detail Faktur</span>
                                            </button>
                                        </div>
                                    </article>
                                <?php endforeach; ?>
                            </div>
                            <div class="cgs-carousel-controls cgs-carousel-controls-proof" data-cgs-carousel-controls hidden>
                                <button type="button" class="cgs-carousel-btn" data-cgs-carousel-prev aria-label="Bukti transaksi sebelumnya">
                                    <?php echo cgs_icon('chevron-left', 20); ?>
                                </button>
                                <button type="button" class="cgs-carousel-btn" data-cgs-carousel-next aria-label="Bukti transaksi berikutnya">
                                    <?php echo cgs_icon('chevron-right', 20); ?>
                                </button>
                            </div>
                        </div>
                        <nav class="cgs-carousel-markers" data-cgs-carousel-markers aria-label="Navigasi bukti transaksi" hidden></nav>
                        <p class="cgs-sr-only" aria-live="polite" aria-atomic="true" data-cgs-carousel-status></p>
                    </div>
                </div>
            </section>
        <?php endif; ?>

        <!-- S09: FAQ (7 Buyer-Intent Native <details> Items) -->
        <section class="cgs-section cgs-faq" id="faq" data-section="faq" aria-labelledby="cgs-faq-title">
            <div class="cgs-container cgs-faq-grid">
                <div class="cgs-faq-intro">
                    <p class="cgs-eyebrow">PERTANYAAN UMUM</p>
                    <h2 id="cgs-faq-title">Informasi Penting Sebelum Mulai Kulakan</h2>
                    <p class="cgs-faq-lead">Masih ada pertanyaan soal katalog, ketersediaan model, atau pengiriman ke kota Anda? Hubungi langsung tim CS resmi kami.</p>
                    <div class="cgs-faq-cta">
                        <?php cgs_cta('faq', 'primary', 'Minta Katalog Grosir'); ?>
                    </div>
                </div>
                <div class="cgs-faq-list">
                    <?php $faq_idx = 0; foreach ($faqs as $question => $answer) : ?>
                        <details class="cgs-question"<?php echo $faq_idx === 0 ? ' open' : ''; ?>>
                            <summary>
                                <span class="cgs-question-text"><?php echo esc_html($question); ?></span>
                                <span class="cgs-question-icon" aria-hidden="true"><?php echo cgs_icon('chevron-down', 18); ?></span>
                            </summary>
                            <div class="cgs-answer">
                                <p><?php echo esc_html($answer); ?></p>
                            </div>
                        </details>
                    <?php $faq_idx++; endforeach; ?>
                </div>
            </div>
        </section>

        <!-- S10: Final CTA + Minimal Compliance Row (NO full marketing footer) -->
        <section class="cgs-final" data-section="final" data-cgs-end-guard aria-labelledby="cgs-final-title">
            <div class="cgs-container cgs-final-inner">
                <p class="cgs-eyebrow cgs-eyebrow-light">MULAI KULAKAN GROSIR</p>
                <h2 id="cgs-final-title">Siap Kulakan untuk Usaha Anda?</h2>
                <p class="cgs-final-copy">Dapatkan katalog produk dan informasi harga grosir terbaru langsung melalui tim Customer Service resmi Citra Grosir.</p>
                <div class="cgs-final-actions">
                    <?php cgs_cta('final_cta', 'light', 'Minta Katalog Grosir'); ?>
                </div>
                <p class="cgs-final-support">Melayani Pengiriman Seluruh Indonesia</p>
                <div class="cgs-compliance-row" data-cgs-privacy-row<?php echo (!$has_consent_ui && !$privacy_url) ? ' data-cgs-minimal="1"' : ''; ?>>
                    <span class="cgs-copyright">&copy; <?php echo esc_html(gmdate('Y')); ?> Citra Grosir</span>
                    <?php if ($privacy_url) : ?>
                        <a class="cgs-compliance-link" href="<?php echo esc_url($privacy_url); ?>" target="_blank" rel="noopener noreferrer">Kebijakan Privasi</a>
                    <?php endif; ?>
                    <?php if ($has_consent_ui) : ?>
                        <button type="button" class="cgs-compliance-btn" data-cgs-settings>Pengaturan Privasi</button>
                    <?php endif; ?>
                </div>
            </div>
        </section>
    </main>

    <!-- Sticky Mobile CTA (Hidden when Hero visible, Final CTA visible, Banner visible, or any Dialog open) -->
    <div class="cgs-sticky" data-cgs-sticky hidden>
        <div class="cgs-sticky-inner">
            <?php cgs_cta('sticky', 'primary', 'Minta Katalog Grosir'); ?>
        </div>
    </div>

    <!-- Standalone Cookie Consent Banner (Shown only when consent_mode === 'standalone' and undecided) -->
    <aside class="cgs-banner" data-cgs-banner aria-label="Preferensi privasi dan cookie" hidden>
        <div class="cgs-container cgs-banner-inner">
            <div class="cgs-banner-copy">
                <span class="cgs-banner-icon" aria-hidden="true"><?php echo cgs_icon('cookie', 20); ?></span>
                <p>Kami menggunakan penyimpanan browser opsional hanya untuk membantu pencocokan atribusi iklan saat Anda menghubungi CS WhatsApp. Menolak tidak menghalangi akses WhatsApp.<?php if ($privacy_url) : ?> <a href="<?php echo esc_url($privacy_url); ?>" target="_blank" rel="noopener noreferrer">Kebijakan Privasi</a><?php endif; ?></p>
            </div>
            <div class="cgs-banner-actions">
                <button type="button" class="cgs-banner-btn cgs-banner-btn-secondary" data-cgs-choices>Atur Pilihan</button>
                <button type="button" class="cgs-banner-btn cgs-banner-btn-secondary" data-cgs-reject>Tolak Opsional</button>
                <button type="button" class="cgs-banner-btn cgs-banner-btn-primary" data-cgs-accept>Terima Semua</button>
            </div>
        </div>
    </aside>

    <!-- Native Modal Dialog: Pengaturan Privasi (closedby="any" + JS fallback) -->
    <dialog class="cgs-dialog cgs-consent-dialog" data-cgs-consent-dialog closedby="any" aria-labelledby="cgs-consent-title">
        <div class="cgs-dialog-head">
            <h2 id="cgs-consent-title">Pengaturan Privasi</h2>
            <button type="button" class="cgs-dialog-close" data-cgs-consent-close aria-label="Tutup dialog pengaturan privasi">
                <?php echo cgs_icon('x', 20); ?>
            </button>
        </div>
        <div class="cgs-dialog-body">
            <p class="cgs-dialog-desc">Pilih preferensi penyimpanan browser untuk halaman supplier Citra Grosir. Akses tombol WhatsApp CS tetap berfungsi penuh apa pun pilihan Anda.</p>
            <label class="cgs-toggle-row">
                <input type="checkbox" checked disabled>
                <span><strong>Esensial</strong><small>Diperlukan untuk navigasi halaman dan keamanan permintaan dasar.</small></span>
            </label>
            <label class="cgs-toggle-row">
                <input type="checkbox" name="cgs-advertising">
                <span><strong>Iklan &amp; Atribusi</strong><small>Menyimpan parameter klik iklan (GCLID/GBRAID/WBRAID) sementara di browser hingga 90 hari dan token referensi 24 jam.</small></span>
            </label>
            <label class="cgs-toggle-row">
                <input type="checkbox" name="cgs-analytics">
                <span><strong>Analitik</strong><small>Membantu memahami efektivitas informasi halaman (opsional).</small></span>
            </label>
        </div>
        <div class="cgs-dialog-foot">
            <button type="button" class="cgs-banner-btn cgs-banner-btn-secondary" data-cgs-consent-close-secondary>Batal</button>
            <button type="button" class="cgs-banner-btn cgs-banner-btn-primary" data-cgs-save>Simpan Pilihan</button>
        </div>
    </dialog>

    <!-- Native Modal Dialog: Lightbox Detail Faktur Bukti Transaksi -->
    <dialog class="cgs-dialog cgs-proof-dialog" data-cgs-proof-dialog closedby="any" aria-labelledby="cgs-proof-dialog-title">
        <div class="cgs-dialog-head">
            <h2 id="cgs-proof-dialog-title">Detail Bukti Transaksi Grosir</h2>
            <button type="button" class="cgs-dialog-close" data-cgs-proof-close aria-label="Tutup detail bukti transaksi">
                <?php echo cgs_icon('x', 20); ?>
            </button>
        </div>
        <div class="cgs-dialog-body">
            <div class="cgs-proof-dialog-media" data-cgs-proof-media>
                <img class="cgs-proof-dialog-img" data-cgs-proof-img src="" alt="" loading="lazy" fetchpriority="low" hidden>
                <div class="cgs-proof-dialog-mock" data-cgs-proof-mock hidden></div>
            </div>
            <dl class="cgs-proof-meta cgs-proof-dialog-meta">
                <div class="cgs-proof-meta-row">
                    <dt>Tanggal</dt>
                    <dd data-cgs-proof-date></dd>
                </div>
                <div class="cgs-proof-meta-row">
                    <dt>Produk</dt>
                    <dd data-cgs-proof-products></dd>
                </div>
            </dl>
            <p class="cgs-proof-note">Identitas pembeli dan rincian nominal disensor demi menjaga kerahasiaan data mitra Citra Grosir.</p>
        </div>
        <div class="cgs-dialog-foot">
            <button type="button" class="cgs-banner-btn cgs-banner-btn-primary" data-cgs-proof-close-secondary>Tutup</button>
        </div>
    </dialog>

    <!-- Accessible Polite Status Toast -->
    <p class="cgs-status" data-cgs-status role="status" aria-live="polite" hidden></p>
</div>
