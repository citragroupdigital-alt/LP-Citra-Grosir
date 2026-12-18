# QA Checklist & Test Report — Citra Grosir (`1.0.0-rc2`)

Laporan ini mendokumentasikan hasil pengujian aktual pada lingkungan lokal (Windows, PHP CLI `8.5.12`, Node.js `v24.18.1`, Google Chrome Headless via CDP terhadap output template PHP asli, PowerShell OpenXML) setelah penyelesaian seluruh 13 temuan pada [AUDIT_KODE_LP_CGO_2026-11-19.md](file:///d:/Zakaria/LP%20CGO/docs/AUDIT_KODE_LP_CGO_2026-11-19.md), serta memisahkan secara jujur setiap item yang **PASS (Lokal)** vs **PENDING (Menunggu MySQL/WP Staging & Google Sheets Native)** vs **BLOCKER (Menunggu Aset/Keputusan Owner)**.

> **Prinsip Kejujuran QA:** Unit test PHP (`tests/domain.php`, `tests/api.php`) dan rendering template PHP (`scripts/render-preview.php`) kini dieksekusi langsung dengan `tools/php/php.exe` (`PHP 8.5.12`). Namun skenario transaksi database MySQL InnoDB (`tests/db-scenarios.php`), isolasi Rank Math PRO live, WP Rocket/CleanTalk, dan Google Sheets native tetap ditandai **PENDING STAGING** dan **tidak diklaim PASS**.

## 1. Ringkasan Eksekusi Otomatis Lokal

| Suite | Perintah | Hasil Aktual | Bukti |
|---|---|---|---|
| **PHP Domain, Secret, Consent & Proofs Unit Tests** | `tools/php/php.exe tests/domain.php` | **PASS** (`0` fail) | `CG-GA{YY}{NNNN}` & rollover WIB, `CGS_WA_PHONE` terkunci (`T7`), generate/rotate/revoke secret tanpa transient (`T2`), penegakan `cgs_consent_mode()` efektif di server (`T5`), wajib `cleanup_enabled` (`T4`), dan gating 3 faktur + `proofs_approved` (`T6`) |
| **PHP REST API Permission & Blocker Tests** | `tools/php/php.exe tests/api.php` | **PASS** (`0` fail) | Mode `off` → `503`, Origin asing → `403`, Bearer hash auth → `200`/`401`, HTTPS → `403`, dan pencabutan secret saat `mode=active` otomatis menutup handoff publik dengan `503 cgs_unavailable` (`T1`) |
| **Google Apps Script Unit Tests** | `node --test tests/apps-script.test.cjs` | **12 / 12 PASS** (`0` fail) | Mencakup pembatalan `Siap Upload` lama saat sync gagal sebelum rekonsiliasi (`T3 / #9`) serta optimasi `cgSync_()` menulis hanya blok baris yang berubah (`T9 / #6`: 8 sel untuk 1 update pada 6.100 baris; 0 baca pada batch kosong) |
| **Workbook OpenXML 6-Tab Tests** | `node --test tests/workbook.test.cjs` | **3 / 3 PASS** (`0` fail) | 6 tab urut (`Upload`, `Closing`, `Klik WA`, `Panduan`, `Ringkasan`, `Pengaturan`), `fullCalcOnLoad=1`, header `Klik WA`, `Pengaturan B2:B8`, fail-closed `Upload`, 0 referensi brand KK |
| **Headless Chrome CDP E2E & Visual QA (PHP Template Asli)** | `node scripts/browser-check.cjs` | **8 / 8 PASS** (`consoleErrors: []`) | Merender `templates/landing.php` asli via `scripts/render-preview.php` (`T10 / #4`), 5 viewport (`1440`, `1280`, `768`, `390`, `375`), logo header `150×150px` (`6.360` B, `T11 / #2`), 5 skenario Bukti Transaksi (`0`, `1`, `3-unapproved`, `3-approved`, `3-tampered`), carousel, lightbox `<dialog>`, consent + Sticky CTA + WA handoff & 503 fallback |
| **Plugin ZIP Packaging & Brand Scan** | `powershell -File scripts/package-plugin.ps1` | **PASS** (`22` file bersih) | [citra-grosir-rc.zip](file:///d:/Zakaria/LP%20CGO/deliverables/citra-grosir-rc.zip) bebas `wp-shim`, `KK-GA`, `kk-offline`, `Kasih Karunia`, dan nomor WA KK (SHA-256: `f0bf4f7d1acc8bc2992fde8f84c58d3be7fc1e31f34c60931a8cca3ac9201fa4`) |
| **WP-CLI + MySQL InnoDB Staging Suite** | `wp eval-file tests/db-scenarios.php` | **PENDING STAGING** (memerlukan MySQL InnoDB) | Siap dijalankan saat staging WordPress tersedia |

## 2. Matriks 40 Acceptance Criteria (PRD v0.2 Bagian 13)

### 2.1 UI, SEO, dan WordPress (AC 1–10)

| AC | Kriteria | Status | Catatan & Bukti |
|---|---|---|---|
| **AC-01** | Urutan section sesuai approval & CTA `Minta Katalog Grosir` | **PASS (Lokal)** | 11 section (`header`, `hero`, `statistics`, `usp`, `categories`, `about`, `order`, `testimonials`, `proofs`, `faq`, `final`) terverifikasi di Chrome + seluruh 4 putaran revisi final owner |
| **AC-02** | H1 menekankan supplier; variasi grosir/distributor natural | **PASS (Lokal)** | H1: `Supplier Pakaian Dalam untuk Reseller & Toko Grosir` |
| **AC-03** | Hanya kategori/aset/logo Citra disetujui; nol salinan KK | **PASS (Lokal)** | Logo asli `logo-citra.png`, 6 kategori Citra, pemindai packager lulus 0 referensi KK; foto produk asli masih **BLOCKER** sebelum `active` |
| **AC-04** | MOQ 1 lusin jelas; klaim belum terverifikasi tidak tampil publik | **PASS (Lokal)** | Statistik `70.000+/2.000+/40.000+` tervalidasi owner; placeholder testimoni & bukti transaksi otomatis hilang saat `?mode=active` |
| **AC-05** | Semua CTA menuju WA resmi `6281232342785` | **PASS (Lokal)** | Terverifikasi di `browser-check.cjs`; uji klik nyata di perangkat WA dilakukan saat staging |
| **AC-06** | Header/asset/CSS hanya memengaruhi halaman target | **PENDING STAGING** | Scoped `.cgs-*` + `cgs_is_page()` diimplementasikan; verifikasi halaman Jupiter lain di staging WP |
| **AC-07** | Rank Math PRO & plugin tidak mengeluarkan meta/schema duplikat | **PENDING STAGING** | Isolasi hook Rank Math PRO (`includes/seo.php`) terpasang; verifikasi HTML `<head>` di staging WP |
| **AC-08** | Staging admin-only & `noindex`; active canonical/index benar | **PASS (Lokal) / PENDING STAGING** | Mode staging `noindex` & active `index, follow` lulus di preview; verifikasi auth WP & 503 non-admin di staging |
| **AC-09** | FAQ keyboard-friendly; desktop/tablet/mobile `375/390/768/1280/1440` lolos visual | **PASS (Lokal)** | Screenshot `1440`, `768`, `390` diinspeksi visual; zero overflow di semua 5 viewport |
| **AC-10** | Sitemap/URL Inspection/GSC pasca publikasi | **PENDING LIVE** | Dilakukan setelah go-live terotorisasi |

### 2.2 WA Handoff & Attribution (AC 11–20)

| AC | Kriteria | Status | Catatan & Bukti |
|---|---|---|---|
| **AC-11** | Klik CTA membuat `CG-GA{YY}{NNNN}` di server | **PASS (Lokal) / PENDING STAGING** | Mock API preview PASS (`CG-GA260001`); PHP/MySQL server runtime menunggu staging |
| **AC-12** | Request paralel tidak duplikat; sequence tahunan WIB | **PENDING STAGING** | `GET_LOCK` + `FOR UPDATE` + WIB tahun di `store.php` & `tests/domain.php` siap uji konkurensi staging |
| **AC-13** | Reuse 24 jam dengan token sama; event tetap terpisah | **PASS (Lokal) / PENDING STAGING** | Preview mock PASS; `tests/db-scenarios.php` siap di staging |
| **AC-14** | Retry idempotent; double-click tidak duplikat | **PASS (Lokal) / PENDING STAGING** | Flag `pending` di `landing.js` + `UNIQUE(request_hash)` di `store.php` |
| **AC-15** | Setelah expiry 24 jam, kode baru terbit tanpa memperpanjang lama | **PENDING STAGING** | Implementasi `expires_at > utc` di `store.php`; verifikasi DB di staging |
| **AC-16** | Click ID baru setelah bayar tidak dipakai untuk Purchase sebelumnya | **PASS (Lokal) / PENDING STAGING** | Diverifikasi di `apps-script.test.cjs` + SQL `handoff_at <= paid_at AND click_observed_at <= paid_at` |
| **AC-17** | Tanpa Click ID / consent ditolak, WA tetap berjalan tanpa simpan data iklan | **PASS (Lokal)** | Diverifikasi di Chrome (`browser-check.cjs`): `cgs-click` & `cgs-token` kosong, WA tetap bekerja |
| **AC-18** | Fallback WA tanpa kode saat API 503/timeout/mode off/rate limit | **PASS (Lokal)** | Diverifikasi di Chrome (`?fail=1` → 503 → fallback `wa.me/6281232342785` tanpa `{reference}`) |
| **AC-19** | Endpoint publik menolak field asing (`reference_code`, WA tujuan, Purchase) | **PASS (Lokal PHP CLI)** | Allowlist 6 field di `cgs_validate_handoff()` (`includes/domain.php`) terverifikasi di `tests/domain.php` |
| **AC-20** | Secret API, token browser & Click ID tidak muncul di pesan WA / output publik | **PASS (Lokal)** | Diverifikasi pada payload `wa_url` & HTML preview; log server bebas secret |

### 2.3 Google Sheets & Transaksi (AC 21–32)

| AC | Kriteria | Status | Catatan & Bukti |
|---|---|---|---|
| **AC-21** | Enam tab workbook urut & bebas data KK | **PASS (Lokal)** | `tests/workbook.test.cjs` PASS (3/3) |
| **AC-22** | Sync upsert 1 baris per Reference Code di `Klik WA` tanpa duplikat | **PASS (Lokal)** | `tests/apps-script.test.cjs` PASS |
| **AC-23** | Cursor maju hanya setelah penulisan berhasil | **PASS (Lokal)** | `tests/apps-script.test.cjs` PASS (simulasi write fail menjaga cursor) |
| **AC-24** | Tanggal/jam valid, timezone WIB konsisten, nilai > 0 | **PASS (Lokal)** | `tests/apps-script.test.cjs` PASS |
| **AC-25** | Status `BELUM LUNAS` tidak dihitung Purchase bisnis | **PASS (Lokal)** | `tests/apps-script.test.cjs` PASS |
| **AC-26** | Dua `Order ID` unik pada 1 Reference Code = 2 Purchase LUNAS | **PASS (Lokal)** | `tests/apps-script.test.cjs` PASS |
| **AC-27** | `Order ID` duplikat diblokir | **PASS (Lokal)** | `tests/apps-script.test.cjs` PASS |
| **AC-28** | `LUNAS` tanpa kode/Click ID tetap Purchase bisnis (non-Ads) | **PASS (Lokal)** | `tests/apps-script.test.cjs` PASS |
| **AC-29** | Rekonsiliasi historis memakai klik eligible sebelum/saat pembayaran | **PASS (Lokal)** | `tests/apps-script.test.cjs` PASS |
| **AC-30** | Refund/pembatalan menjaga jejak audit & memperbarui Upload | **PASS (Lokal)** | `tests/apps-script.test.cjs` PASS (`REFUND`/`BATAL` → invalid) + SOP di `Panduan` & `RUNBOOK_ADMIN_CS.md` |
| **AC-31** | Data > 500 baris otomatis ekspansi tanpa berhenti diam-diam | **PASS (Lokal)** | `tests/apps-script.test.cjs` PASS (`540` baris Closing & `Upload.insertRowsAfter`) |
| **AC-32** | Tab Upload tidak auto-send Google Ads; proposal QL terpisah terdokumentasi | **PASS (Lokal)** | `CG_IMPORT_RULES_VERIFIED=false` + [QUALIFIED_LEAD_LEDGER_PROPOSAL.md](file:///d:/Zakaria/LP%20CGO/docs/QUALIFIED_LEAD_LEDGER_PROPOSAL.md) |

### 2.4 Keamanan, Privasi & Operasional (AC 33–40)

| AC | Kriteria | Status | Catatan & Bukti |
|---|---|---|---|
| **AC-33** | Audit privacy, cache, CMP, PixelYourSite, Rank Math terdokumentasi | **PENDING STAGING** | Baseline live terdokumentasi; audit internal WP Admin (CMP/PYS/WP Rocket) tercatat sebagai blocker `BLK-08`/`BLK-09` |
| **AC-34** | Penolakan consent opsional tidak menghalangi katalog/WA | **PASS (Lokal)** | Diverifikasi di Chrome (`browser-check.cjs`) & PHP (`tests/domain.php`) |
| **AC-35** | Bearer secret bisa generate/rotate/revoke aman di WP Admin (hash-only, tanpa transient) | **PASS (Lokal PHP CLI) / PENDING STAGING** | Diimplementasikan tanpa transient (`T2 / #8`) di `includes/settings.php` dan lulus `tests/domain.php` & `tests/api.php`; uji UI WP Admin di staging |
| **AC-36** | Endpoint privat tanpa otorisasi ditolak `401`, secret tidak bocor | **PASS (Lokal PHP CLI)** | Diverifikasi di `tests/api.php` |
| **AC-37** | Retensi, cleanup & erasure tanpa memakai ulang sequence | **PENDING STAGING** | `cleanup_enabled` wajib aktif (`T4 / #10`); eksekusi MySQL di `tests/db-scenarios.php` menunggu staging |
| **AC-38** | QA WordPress staging, Google Sheets native & perangkat nyata | **PENDING STAGING** | QA lokal (PHP CLI + Node + Chrome CDP) selesai 100%; staging & perangkat nyata menunggu jadwal deploy staging |
| **AC-39** | Backup, recovery, rollback & SOP Admin/CS tersedia | **PASS (Dokumen) / PENDING DRILL** | Tersedia di `docs/RUNBOOK_ADMIN_CS.md`, `docs/INSTALLATION_GUIDE.md`, `docs/BACKUP_AND_ROLLBACK.md`; drill dilakukan di staging |
| **AC-40** | Go-live menunggu persetujuan eksplisit owner; Google Ads live di luar scope | **PASS (Guardrail Dipatuhi)** | Eksekusi berhenti di **Release Candidate (`1.0.0-rc2`)** tanpa perubahan situs live |

## 3. Bukti Screenshot Visual Lokal (`artifacts/screenshots/`)
- Desktop `1440px`: [citra-landing-1440.png](file:///d:/Zakaria/LP%20CGO/artifacts/screenshots/citra-landing-1440.png)
- Tablet `768px`: [citra-landing-768.png](file:///d:/Zakaria/LP%20CGO/artifacts/screenshots/citra-landing-768.png)
- Mobile `390px`: [citra-landing-390.png](file:///d:/Zakaria/LP%20CGO/artifacts/screenshots/citra-landing-390.png)
