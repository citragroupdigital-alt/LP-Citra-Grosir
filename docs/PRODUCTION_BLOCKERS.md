# Production Blockers Checklist — Citra Grosir (`/supplier-pakaian-dalam/`)

Status saat ini: **RELEASE CANDIDATE (`1.0.0-rc2`, Post-Audit Remediation) — BELUM BOLEH GO-LIVE KE MODE `active`** hingga seluruh blocker di bawah diselesaikan dan disetujui owner.

## 1. Blocker Konten & Aset Asli (Owner Action Required)

| ID | Blocker | Kondisi Saat Ini | Syarat Penutupan |
|---|---|---|---|
| **BLK-01** | Foto Hero `1:1` asli | Masih placeholder visual di RC | Unggah foto asli produk/koleksi Citra Grosir (`1:1`, disarankan `1200×1200px` WebP/JPG) pada WP Admin → `hero`. |
| **BLK-02** | Foto 6 Kategori Produk (`4:5`) | Masih placeholder visual di RC | Unggah 6 foto asli untuk `Bra Wanita`, `Celana Dalam Pria`, `Celana Dalam Wanita`, `Kaos Kaki`, `Handuk`, dan `Sarung Tangan` (`category_0..5`). |
| **BLK-03** | Foto Tentang Kami / Gudang (`4:5`) | Masih placeholder visual di RC | Unggah foto asli gudang/stok/operasional Citra Grosir pada slot `about`. |
| **BLK-04** | 3 Foto Bukti Transaksi Asli (Tersensor) + Persetujuan | Masih SVG placeholder tersensor (`DOK-01..03`) dan dikunci oleh `cgs_proofs_signature()` pada `mode=active` | Unggah 3 foto faktur asli Citra Grosir tersensor (`proof_0..2`), isi 6 label tanggal & ringkasan produk asli, lalu centang `proofs_approve_now` (`proofs_approved = "id0,id1,id2"`). |
| **BLK-05** | Testimoni Mitra Asli + Izin Publikasi | Masih placeholder staging (`Pak Agus`, `Pak Budi`, `Ibu Lala`) dan otomatis disembunyikan pada `mode=active` | Sediakan kutipan asli mitra beserta izin tertulis publikasi, atau biarkan section S08 tersembunyi pada mode `active` sampai tersedia. |
| **BLK-06** | Alamat Operasional & Jam Layanan CS Terverifikasi | Kosong secara default (tidak difabrikasi) | Jika ingin ditampilkan di `S06 Tentang Kami` dan JSON-LD `PostalAddress`, isi data terverifikasi owner di WP Admin. |

## 2. Blocker Privasi, Hukum & Stack Live `citragrosir.com`

| ID | Blocker | Kondisi Saat Ini | Syarat Penutupan |
|---|---|---|---|
| **BLK-07** | Halaman Privacy Policy Live | Audit Phase 0 menunjukkan `/privacy-policy/` dan `/kebijakan-privasi/` masih `404` di `citragrosir.com` | Publikasikan halaman Kebijakan Privasi resmi dan tetapkan di **WP Admin → Settings → Privacy**. |
| **BLK-08** | Audit CMP, GTM (`GTM-KNNGCX2`) & PixelYourSite | Belum diaudit dari dalam WP Admin live | Periksa apakah sudah ada CMP aktif; pilih `consent_mode = external` (sambungkan ke `window.CitraConsent.set`) atau `standalone` tanpa banner ganda, lalu centang `privacy_reviewed` dan `cleanup_enabled`. |
| **BLK-09** | Pengecualian WP Rocket & CleanTalk | Belum diuji di live/staging | Pastikan `/wp-json/citra-handoff/v1/*` tidak di-cache WP Rocket dan tidak diblokir CleanTalk Security. |

## 3. Blocker Verifikasi Teknis Staging (MySQL / WP Staging / Google Sheets)

| ID | Blocker | Kondisi Saat Ini | Syarat Penutupan |
|---|---|---|---|
| **BLK-10** | Eksekusi Suite MySQL InnoDB & WP-CLI Staging | `tests/domain.php` dan `tests/api.php` **LULUS (PASS) di mesin lokal** via PHP 8.5.12 CLI; `tests/db-scenarios.php` masih **PENDING STAGING** (memerlukan MySQL InnoDB) | Jalankan `wp eval-file tests/db-scenarios.php` di staging WordPress + verifikasi `ENGINE=InnoDB`, durasi `cgs_cleanup()`, dan uji konkurensi `GET_LOCK(1)`. |
| **BLK-11** | Verifikasi Isolasi Rank Math PRO Live/Staging | Isolasi hook sudah diimplementasikan di `includes/seo.php`, perlu bukti HTML live/staging | Inspeksi `<head>` `/supplier-pakaian-dalam/` di staging (hanya 1 title, 1 canonical, 1 meta description, 1 JSON-LD) dan pastikan halaman lain tetap normal. |
| **BLK-12** | Setup Native Google Sheets & Diagnostics Apps Script | Workbook `.xlsx` & `Code.gs` lolos unit test lokal, belum dipasang ke akun Google Drive operasional | Konversi ke Google Sheets native (`Asia/Jakarta`), pasang `Code.gs`, isi Script Properties (`CG_IMPORT_RULES_VERIFIED=false`), jalankan `Run Diagnostics` hingga PASS. |
| **BLK-13** | Verifikasi Aturan Impor Google Ads *(Di Luar Scope RC)* | `CG_IMPORT_RULES_VERIFIED = false` secara default | Dilakukan pada fase Google Ads terpisah setelah otorisasi eksplisit owner. |

## 4. Data yang Sudah Tervalidasi (BUKAN Blocker)
- Statistik `70.000+ Produk Terjual`, `2.000+ Mitra Reseller`, dan `40.000+ Pelanggan Puas` **sudah dikonfirmasi valid oleh owner**.
- Nomor WhatsApp CS resmi `+62 812-3234-2785` (`6281232342785`) dan logo asli `Logo Citra Group.png` **sudah terkonfirmasi**.
- Desain UI/UX FigCraft `LP CGO.figcraft` (seluruh 4 putaran revisi) **sudah disetujui final oleh owner**.
