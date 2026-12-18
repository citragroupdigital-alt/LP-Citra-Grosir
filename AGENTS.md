# AGENTS.md — Citra Grosir Supplier Landing & Offline Attribution Guardrails

Dokumen ini menjadi pedoman operasional dan guardrail teknis untuk seluruh pengembangan, QA, serta pemeliharaan halaman `/supplier-pakaian-dalam/` dan plugin `citra-grosir`.

## 1. Scope & Non-Negotiable Boundaries
- **Halaman target tunggal:** `https://citragrosir.com/supplier-pakaian-dalam/` (shortcode `[citra_grosir]` dengan template terisolasi).
- **Jangan pernah** membangun ulang seluruh situs `citragrosir.com`, mengubah tema Jupiter, mengubah halaman eksisting (`/`, `/pakaian-dalam/`, `/grosir-pakaian-dalam/`, `/kaos-kaki/`), atau memodifikasi core WordPress / plugin pihak ketiga.
- **Zero auto-upload Google Ads:** Plugin dan Apps Script **TIDAK PERNAH** mengirim konversi otomatis ke Google Ads, tidak membuat tag/pixel duplikat, dan tidak menembakkan event `Purchase` dari klik tombol WhatsApp.
- **No cart / no checkout / no public pricing:** Konversi halaman adalah permintaan katalog dan harga grosir ke WhatsApp CS resmi `+62 812-3234-2785` (`6281232342785`).
- **Default aman:** Plugin default `mode = off`, `consent_mode = disabled`, `CG_IMPORT_RULES_VERIFIED = false`.
- **Anti-fabrikasi:** Dilarang menampilkan foto dummy, testimoni placeholder, bukti transaksi placeholder, alamat belum terverifikasi, atau `Review`/`AggregateRating` schema pada mode `active` publik.

## 2. Positioning, Brand & UI Guardrails
- **Brand:** Citra Grosir (`#BF1E2E` Primary Red, `#FFFFFF` Background, `#A11927` Hover, `#8F1723` Dark Red, `#FFF2F3` Soft Red, `#202124` Text Primary, `#52525B` Text Secondary, `#F7F7F8` Surface, `#E4E4E7` Border).
- **Font:** Poppins lokal (`400/500/600/700`, WOFF2 bundel — tanpa request Google Fonts eksternal).
- **Logo:** `assets/logo-citra.png` (file asli `Logo Citra Group.png`, tidak boleh di-crop atau didistorsi).
- **Keputusan UI Final Owner (LP CGO.figcraft):**
  - Hero: hanya tombol `"Lihat Produk Grosir"` (tanpa tombol `"Minta Katalog Grosir"`), pill ikon truk + `"Melayani Pengiriman ke Seluruh Indonesia"`, tanpa teks `"• Harga & katalog dikirim langsung oleh CS WhatsApp resmi"`.
  - Statistik: `70.000+ Produk Terjual`, `2.000+ Mitra Reseller`, `40.000+ Pelanggan Puas` (tervalidasi owner).
  - USP: 4 kartu tanpa nomor WhatsApp pada kartu `"Layanan Customer Service"`.
  - Produk Grosir: judul `"Pilihan produk untuk kebutuhan toko Anda."`, 6 kategori (`Bra Wanita`, `Celana Dalam Pria`, `Celana Dalam Wanita`, `Kaos Kaki`, `Handuk`, `Sarung Tangan`), grid `3×2` di Desktop (`>= 1024px`) dan carousel panah mengambang `<`/`>` + dot di Tablet & Mobile (`<= 1023px`).
  - Testimoni Mitra: tanpa ikon kutip (`“`), staging-gated hingga tersedia kutipan asli + izin tertulis.
  - Bukti Transaksi (`S08B`): di bawah Testimoni dan di atas FAQ, 3 kartu dengan lightbox `<dialog closedby="any">`, staging-gated hingga tersedia 3 faktur asli tersensor.
  - Footer Final CTA: teks pendukung `"Melayani Pengiriman Seluruh Indonesia"`, baris privasi minimal (tanpa footer marketing penuh).
  - Mobile (`<= 768px`): seluruh headline `h1`/`h2` rata tengah (`text-align: center`); Sticky Mobile CTA tersembunyi otomatis saat Consent Banner, `<dialog>`, atau Final CTA terlihat.

## 3. Arsitektur & Kontrak Teknis
- **Slug / Prefix:** `citra-grosir`, prefix fungsi `cgs_`, CSS `.cgs-*`, option `cgs_settings`, tabel DB `{prefix}cgs_references`, `{prefix}cgs_events`, `{prefix}cgs_sequences`, `{prefix}cgs_limits` (wajib InnoDB).
- **Reference Code:** `CG-GA{YY}{NNNN}` (`0001`–`9999`/tahun WIB), reuse `<= 24` jam per browser token valid, event tetap terpisah, fallback WA tanpa kode jika API gagal.
- **REST API:** `/wp-json/citra-handoff/v1/handoff` (`POST`), `/handoffs` (`GET`, Bearer), `/reconcile` (`POST`, Bearer). Header `Cache-Control: private, no-store, max-age=0`.
- **Auth Sync Secret:** WP Admin hash-only (`password_hash` di `cgs_sync_secret_hash`, plaintext tampil 1x saat generate/rotate, mendukung revoke) + dukungan opsional override konstanta `CGS_SYNC_SECRET`.
- **SEO Isolation:** `includes/seo.php` menonaktifkan meta/OG/Twitter/JSON-LD Rank Math PRO **hanya** pada `/supplier-pakaian-dalam/` tanpa mengganggu halaman lain, sitemap XML, maupun verifikasi GSC.

## 4. Browser Support & Modern Web Standards Policy
- Target: Chrome/Edge/Safari/Firefox versi modern (2024–2026), mobile Android Chrome & iOS Safari.
- Modal: native `<dialog closedby="any">` + `showModal()`, `dialog:modal` & `::backdrop` dengan `overscroll-behavior: contain`, dan progressive JS fallback bounding-box untuk browser tanpa `closedBy`.
- Carousel: CSS `scroll-snap-type: x mandatory`, `overscroll-behavior-x: contain`, `scrollend` + fallback debounce `scroll`, `aria-current="true"`, live status region senyap saat load.
- Accordion: native `<details>`/`<summary>` tanpa heading di dalam `<summary>`, transisi tinggi modern hanya di dalam `@media (prefers-reduced-motion: no-preference)`.
- Prioritas Gambar: `fetchpriority="high"` hanya untuk foto Hero LCP (tanpa `loading="lazy"`); `loading="lazy"` saja untuk foto di bawah lipatan; `fetchpriority="low"` hanya untuk gambar modal yang awalnya tersembunyi.

## 5. Workspace & Marketing Skills
- **Engineering / productivity skills (`.agents/skills/<name>/SKILL.md`):** Saat user menyebut nama skill, `/grill-me`, atau frasa pemicu yang cocok (`tdd`, `code-review`, `codebase-design`, `diagnosing-bugs`, `to-spec`, `implement`, `grill-me`), baca `SKILL.md` tersebut sebelum eksekusi. Jalankan `setup-matt-pocock-skills` hanya bila diminta eksplisit.
- **Marketing / SEO / CRO / Ads (`Skill CGO/<name>/SKILL.md`):** Baca `.agents/product-marketing.md` dan `SKILL.md` terkait saat mengerjakan copy, SEO/AEO/GEO, schema, analitik, atribusi, atau iklan.
- **Prioritas guardrail:** Batasan pada Bagian 1–4 dokumen ini selalu mengalahkan instruksi skill bila terjadi konflik. Panduan pemanggilan untuk user ada di `docs/PANDUAN_SKILLS.md`.
