# Implementation Plan — Citra Grosir Supplier Landing & Offline Attribution

Dokumen ini merangkum rencana eksekusi fase demi fase untuk sistem Landing Page Supplier Pakaian Dalam (`https://citragrosir.com/supplier-pakaian-dalam/`), WhatsApp Handoff Reference Code (`CG-GA{YY}{NNNN}`), dan Offline Conversion Google Ads Citra Grosir.

## Ringkasan Fase

| Fase | Fokus Pekerjaan | Deliverable Utama | Status |
|---|---|---|---|
| **Phase 0** | Audit read-only live site, PRD, Brand Book, SEO Workbook & referensi arsitektur | Baseline audit & persetujuan rencana | Selesai & Disetujui |
| **Phase 1** | Desain UI/UX lengkap di FigCraft (`LP CGO.figcraft`) untuk 5 breakpoint + 4 putaran revisi owner | `LP CGO.figcraft` (11 frame, 29 variable, 26 style, komponen lengkap) | Selesai & Disetujui Final |
| **Phase 2** | Implementasi frontend landing page terisolasi, custom SEO/AEO/GEO, Rank Math PRO isolation, aset font/logo lokal | `wordpress/citra-grosir/` (template, CSS `.cgs-*`, JS vanilla, SEO) | Selesai (RC) |
| **Phase 3** | Backend WordPress REST API `/wp-json/citra-handoff/v1/`, DB InnoDB, atomic WIB sequencer, WP Admin hashed Sync Secret manager, privacy/consent adapter | `includes/{domain,settings,store,api}.php` | Selesai (RC) |
| **Phase 4** | Workbook Google Sheets 6-tab native + Google Apps Script sync/rekonsiliasi 15 menit + proposal Qualified Lead terpisah | `deliverables/CitraGrosir-Offline-Conversion-v1.xlsx`, `apps-script/Code.gs`, `docs/QUALIFIED_LEAD_LEDGER_PROPOSAL.md` | Selesai (RC) |
| **Phase 5** | Local preview, automated headless Chrome QA (5 viewport + interaksi), Apps Script & workbook unit tests, suite PHP staging | `scripts/preview.cjs`, `scripts/browser-check.cjs`, `tests/*`, `docs/QA_CHECKLIST_AND_TEST_REPORT.md` | Selesai (Verifikasi Lokal); PHP/MySQL Menunggu Staging |
| **Phase 6** | Paket ZIP RC, runbook Admin/CS, panduan instalasi, backup & rollback, daftar blocker produksi | `deliverables/citra-grosir-rc.zip`, dokumentasi lengkap `docs/*`, `CHANGELOG.md` | **Release Candidate — Berhenti Menunggu Persetujuan Owner** |

## Prinsip Implementasi
1. **Zero Overengineering:** Native PHP 7.4+, WordPress REST API & `$wpdb`, HTML semantik, CSS scoped `.cgs-*`, dan vanilla JavaScript tanpa React/Tailwind/build toolchain berat.
2. **Isolation First:** Template `templates/page.php` dan isolasi Rank Math PRO aktif **hanya** pada halaman ber-slug `supplier-pakaian-dalam` yang memuat shortcode `[citra_grosir]`.
3. **Fail-Closed Safety Gates:** Mode default `off`, consent default `disabled`, `CG_IMPORT_RULES_VERIFIED = false`, dan tombol `mode = active` terkunci di WP Admin sampai seluruh blocker produksi terselesaikan.
4. **WP-Admin-Only Operational Readiness:** Autentikasi API sinkronisasi dirancang bekerja penuh tanpa akses hosting/`wp-config.php` melalui penyimpanan hash Sync Secret di WP Admin (generate/rotate/revoke, tampil plaintext 1x), sembari tetap menyediakan dukungan override konstanta `CGS_SYNC_SECRET` bila akses hosting tersedia di masa depan.
