# Changelog — Citra Grosir Landing & Offline Attribution

## [1.0.0-rc2] — 2026-11-19 (Post-Audit Remediation · SHA-256 ZIP: `f0bf4f7d1acc8bc2992fde8f84c58d3be7fc1e31f34c60931a8cca3ac9201fa4`)

### Fixed & Optimized (Audit Kode LP CGO 2026-11-19)
- **T1 (#7 + #3):** Menutup endpoint publik `POST /wp-json/citra-handoff/v1/handoff` (`503 cgs_unavailable`) bila mode `active` kehilangan salah satu prasyarat rilis (mis. sync secret di-revoke), menggunakan memo `cgs_active_blocked($s)` 1× per request.
- **T2 (#8):** Menghapus penyimpanan sementara plaintext Sync Secret dari transient WordPress; secret kini ditampilkan satu kali langsung pada respons POST halaman admin (`nocache_headers()`) dari memori request.
- **T3 (#9):** Membatalkan status `Siap Upload` lama (`cgInvalidateUpload_()` + `SpreadsheetApp.flush()`) sebelum `cgSync_()` memanggil API, sehingga kegagalan sinkronisasi tidak pernah meninggalkan baris `Ya` yang usang di tab `Upload`.
- **T4 (#10):** Mewajibkan `cleanup_enabled = 1` pada `cgs_release_blockers()` sebelum `mode = active` dapat diaktifkan.
- **T5 (#11):** Memeriksa `cgs_consent_mode($settings) !== 'disabled'` di server (`cgs_validate_handoff()`) sebelum mengizinkan penyimpanan token atau Click ID.
- **T6 (#12):** Mengunci publikasi section Bukti Transaksi (`S08B`) pada mode `active` hanya ketika ketiga slot faktur berisi gambar valid, ke-6 label terisi (bukan contoh), dan disetujui eksplisit (`proofs_approved = "id0,id1,id2"`).
- **T7 (#13):** Mengunci nomor WhatsApp CS resmi melalui konstanta `CGS_WA_PHONE = '6281232342785'` (read-only di WP Admin) agar tidak dapat salah ketik.
- **T8 (#1):** Menurunkan batas tunggu `GET_LOCK` dari 5 detik menjadi 1 detik (di bawah timeout 2,5 detik browser) dan mendokumentasikan `shortcut:` pada transaksi cleanup.
- **T9 (#6):** Mengoptimalkan `cgSync_()` agar tidak membaca tab `Klik WA` saat batch perubahan kosong dan hanya menulis blok baris kontigu yang berubah (`planned.touched`).
- **T10 (#4):** Mengganti generator HTML duplikat (~435 baris) di `scripts/preview.cjs` dengan `scripts/render-preview.php` menggunakan PHP CLI portabel (`tools/php/php.exe`) sehingga preview dan Chrome QA menguji template PHP asli plugin.
- **T11 (#2) & T12 (#5):** Menambahkan aset header `assets/logo-citra-150.png` (`150×150px`, `6.360` byte, hemat ~89,3% dibanding `1000×1000px` yang tetap dipertahankan untuk JSON-LD/OG) serta menghapus cabang dead-code pada `cgs_image()`.

## [1.0.0-rc1] — 2026-11-19 (Release Candidate)

### Added
- **FigCraft UI/UX Design (`LP CGO.figcraft`):** 11 frame lengkap (Project Overview, Brand Guidelines, Design System, UI Components, 5 Breakpoint `1440/1280/768/390/375`, Interactive States, Developer Handoff) beserta seluruh 4 putaran revisi owner yang disetujui final.
- **WordPress Plugin (`wordpress/citra-grosir/`, `deliverables/citra-grosir-rc.zip`):**
  - Template halaman terisolasi `[citra_grosir]` untuk `/supplier-pakaian-dalam/` tanpa mengubah tema Jupiter global maupun halaman eksisting.
  - Brand Book v1.0 styling (`.cgs-*`), font lokal Poppins WOFF2 (`400/500/600/700`), dan logo asli uncropped `logo-citra.png`.
  - 11 blok terstruktur (S01 Header, S02 Hero tanpa tombol WA + Shipping Pill, S03 Statistik tervalidasi `70.000+ / 2.000+ / 40.000+`, S04 4 USP tanpa nomor WA di kartu CS, S05 6 Kategori Produk 3×2 desktop / carousel panah mengambang tablet+mobile, S06 Tentang Kami, S07 4 Langkah Pemesanan, S08 Testimoni tanpa ikon kutip, S08B Bukti Transaksi 3 kartu + native `<dialog closedby="any">` lightbox, S09 7 FAQ native `<details>`, S10 Final CTA + minimal compliance row).
  - Backend REST API `/wp-json/citra-handoff/v1/{handoff,handoffs,reconcile}`, 4 tabel InnoDB `{prefix}cgs_*`, generator kode atomik `CG-GA{YY}{NNNN}` WIB, reuse 24 jam, fallback WA tanpa kode.
  - Manajemen **Sync Secret API di WP Admin** berbasis hash (`password_hash`) dengan fitur Generate, Rotate, Revoke, dan tampilan plaintext satu kali (solusi penuh tanpa akses hosting/`wp-config.php`), plus dukungan opsional konstanta `CGS_SYNC_SECRET`.
  - Modul `includes/seo.php` dengan isolasi bedah Rank Math PRO hanya pada `/supplier-pakaian-dalam/`, single-source JSON-LD (`Organization`/`WholesaleStore`, `WebPage`, `BreadcrumbList`, `OfferCatalog`, `FAQPage`), dan perlindungan `noindex` otomatis sebelum `active`.
  - Privacy/Consent adapter (`window.CitraConsent`, `cgs:consent`, `cgs:open-consent`) dengan default `mode=off` & `consent_mode=disabled`.
- **Google Sheets & Apps Script:**
  - Workbook 6-tab native bersih (`deliverables/CitraGrosir-Offline-Conversion-v1.xlsx`) + generator `scripts/build-workbook.ps1`.
  - `apps-script/Code.gs` (sinkronisasi 15 menit, cursor monotonik, rekonsiliasi historis `as-of paid_at`, perlindungan formula snapshot, `CG_IMPORT_RULES_VERIFIED=false` default).
- **Local Preview, QA Automation & Documentation Suite:**
  - `scripts/preview.cjs` + `deliverables/landing-preview.html` + `scripts/browser-check.cjs` (headless Chrome CDP 5 viewport + interaksi).
  - `tests/apps-script.test.cjs`, `tests/workbook.test.cjs`, dan suite PHP staging (`tests/wp-shim.php`, `tests/domain.php`, `tests/api.php`, `tests/db-scenarios.php`).
  - Seluruh dokumen deliverable di `AGENTS.md` dan `docs/*`.
