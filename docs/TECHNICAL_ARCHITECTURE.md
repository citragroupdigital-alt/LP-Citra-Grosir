# Technical Architecture — Citra Grosir Landing & Offline Attribution

## 1. Gambaran Sistem End-to-End

```mermaid
flowchart LR
    U["Calon Mitra B2B / Reseller<br/>(Google Ads / Organic)"] --> LP["WordPress Page<br/>/supplier-pakaian-dalam/<br/>[citra_grosir]"]
    LP -->|"POST /wp-json/citra-handoff/v1/handoff<br/>(Origin + JSON + Rate Limit)"| WPAPI["Citra Grosir Plugin<br/>(cgs_handoff_store)"]
    WPAPI -->|"GET_LOCK + InnoDB TX"| DB[("MySQL InnoDB<br/>cgs_references<br/>cgs_events<br/>cgs_sequences<br/>cgs_limits")]
    WPAPI -->|"wa_url + CG-GA260001<br/>(atau fallback tanpa kode)"| WA["WhatsApp CS Resmi<br/>+62 812-3234-2785"]
    GS["Google Apps Script<br/>(Trigger 15 Menit + LockService)"] -->|"GET /handoffs?after_change_id=N<br/>Bearer Hashed Secret"| WPAPI
    GS -->|"Upsert snapshot kode"| SH_KLIK["Sheets Tab: Klik WA"]
    CS["Tim CS Citra Grosir"] -->|"Input LUNAS + Order ID Unik"| SH_CLOSE["Sheets Tab: Closing"]
    GS -->|"POST /reconcile<br/>(Historical as-of paid_at)"| WPAPI
    GS -->|"Tulis status + formula guard"| SH_UP["Sheets Tab: Upload<br/>(Dataset Persiapan, BUKAN Auto-Upload)"]
```

## 2. Arsitektur Plugin WordPress (`wordpress/citra-grosir/`)

| File | Tanggung Jawab |
|---|---|
| `citra-grosir.php` | Bootstrap plugin, konstanta `CGS_*`, activation/deactivation hooks, cron `cgs_cleanup`, shortcode `[citra_grosir]`, dan header `Cache-Control: private, no-store, max-age=0` untuk `/citra-handoff/v1/`. |
| `includes/domain.php` | Generator/validator `CG-GA{YY}{NNNN}` (timezone `Asia/Jakarta`), parser UTC ketat, validator payload handoff (allowlist field, landing path `/supplier-pakaian-dalam/`, consent enforcement), builder `cgs_wa_url()` dengan fallback bersih. |
| `includes/settings.php` | Manajemen `cgs_settings`, release blocker gate untuk `mode=active`, Media Library picker (`logo`, `hero`, `about`, `category_0..5`, `proof_0..2`), **WP Admin Hashed Sync Secret Manager** (generate/rotate/revoke + transient tampil 1x), riwayat handoff admin, dan penghapusan data terverifikasi. |
| `includes/store.php` | Migrasi `dbDelta` wajib InnoDB (`cgs_references`, `cgs_events`, `cgs_sequences`, `cgs_limits`), transaksi atomik berbasis `GET_LOCK`, rate limiter IP ter-HMAC, idempotency `request_hash`, reuse token 24 jam, sinkronisasi cursor monotonik, lookup historis `as-of paid_at`, erasure, dan cleanup retensi harian. |
| `includes/api.php` | Registrasi 3 endpoint REST `/wp-json/citra-handoff/v1/{handoff,handoffs,reconcile}`, verifikasi HTTPS, Origin check, Bearer hash verification (`cgs_verify_sync_secret`), payload size limit, dan rate limiting. |
| `includes/seo.php` | Single source of truth 6 kategori & 7 FAQ, rendering meta title/description/canonical/robots/OG/Twitter + JSON-LD `@graph`, serta isolasi bedah Rank Math PRO hanya pada `/supplier-pakaian-dalam/`. |
| `includes/testimonials.php` | Dataset testimoni mitra dengan gating ketat (tampil di `staging`/preview; tersembunyi di `active` selama masih placeholder). |
| `includes/proofs.php` | Dataset 3 kartu Bukti Transaksi (`S08B`) dengan dukungan WP Media Library faktur tersensor + fallback SVG placeholder tersensor untuk staging/preview. |
| `includes/presentation.php` | Deteksi halaman `cgs_is_page()`, isolasi template `templates/page.php`, asset enqueue + `window.CGS`, helper `cgs_image()` (patuh `optimize-image-priority`), inline Lucide SVG `cgs_icon()`, `cgs_cta()`, dan `cgs_brand()`. |
| `templates/page.php` & `templates/landing.php` | Dokumen HTML terisolasi (tanpa header/footer/sidebar tema Jupiter) dan markup semantik 11 blok (S01–S10 + S08B + banner + 2 native `<dialog>`). |
| `assets/landing.css` & `assets/landing.js` | Scoped stylesheet `.cgs-*` (Poppins WOFF2 lokal, 5 breakpoint, carousel scroll-snap, native accordion & dialog) + vanilla JS consent adapter `window.CitraConsent`, WA handoff interceptor, Sticky Mobile CTA `IntersectionObserver`, lightbox, dan carousel controller. |

## 3. Kompatibilitas dengan Stack Live `citragrosir.com`
- **WordPress 7.1.4 & Tema Jupiter 6.8.0:** Diisolasi penuh lewat `template_include` khusus pada halaman ber-slug `supplier-pakaian-dalam` yang mengandung `[citra_grosir]`. Halaman lain di situs tetap memakai Jupiter/WPBakery/Elementor tanpa perubahan.
- **Rank Math PRO:** Dinonaktifkan secara bedah hanya pada `/supplier-pakaian-dalam/` untuk title, description, canonical, robots, OpenGraph, Twitter, dan JSON-LD. Rank Math PRO tetap aktif penuh pada seluruh situs lainnya, XML sitemap, dan GSC.
- **WP Rocket 3.23.1:** Endpoint `/wp-json/citra-handoff/v1/*` mengembalikan `Cache-Control: private, no-store, max-age=0`. Halaman mode `staging` memanggil `nocache_headers()`. Saat live, pastikan URL `/supplier-pakaian-dalam/` tidak meng-cache query string iklan atau REST endpoint; panduan pengecualian WP Rocket tercantum di `docs/INSTALLATION_GUIDE.md`.
- **CleanTalk Security:** Pastikan aturan firewall tidak memblokir `POST /wp-json/citra-handoff/v1/handoff` maupun request server-to-server Google Apps Script dengan header `Authorization: Bearer ...` pada `/handoffs` dan `/reconcile`.
- **GTM (`GTM-KNNGCX2`) & PixelYourSite:** Plugin **tidak** menyuntikkan gtag/GTM/pixel baru dan memancarkan event standar `window` (`cgs:consent`, `cgs:open-consent`) serta `window.CitraConsent` agar integrasi CMP/GTM existing dapat terhubung tanpa banner ganda.

## 4. Model Keamanan Sync Secret (Tanpa Akses Hosting)
Karena operasional Citra Grosir saat ini hanya memiliki akses WP Admin (tanpa cPanel/FTP/`wp-config.php`):
1. Admin mengeklik **Generate Sync Secret** di `Settings → Citra Grosir`.
2. Server membuat 256-bit random hex (`bin2hex(random_bytes(32))`, 64 karakter).
3. Server menyimpan **hanya hash** (`password_hash(..., PASSWORD_DEFAULT)`) di option `cgs_sync_secret_hash` (`autoload = false`) beserta fingerprint 12-karakter & timestamp UTC di `cgs_sync_secret_meta`.
4. Nilai plaintext ditampilkan **satu kali saja** via transient per-user berumur 120 detik dan langsung dihapus setelah tampil.
5. Admin dapat melakukan **Rotate** (mengganti secret lama secara instan) atau **Revoke** kapan saja.
6. Bila suatu saat akses hosting tersedia, mendefinisikan `CGS_SYNC_SECRET` di `wp-config.php` otomatis menjadi override prioritas utama.
