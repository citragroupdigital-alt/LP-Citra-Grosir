# Panduan Instalasi — WordPress Plugin & Google Sheets Apps Script

Dokumen ini memandu instalasi **Release Candidate (`citra-grosir-rc.zip`)** pada lingkungan **Staging** terlebih dahulu (dan kemudian Produksi **hanya** setelah seluruh item di [PRODUCTION_BLOCKERS.md](file:///d:/Zakaria/LP%20CGO/docs/PRODUCTION_BLOCKERS.md) terpenuhi dan owner memberikan persetujuan eksplisit).

## Bagian 1 — Instalasi Plugin WordPress (WP Admin Only, Tanpa Akses Hosting)

1. **Backup Wajib Sebelum Instalasi:** Lakukan backup penuh database & `wp-content` menggunakan plugin backup/snapshot yang tersedia (lihat [BACKUP_AND_ROLLBACK.md](file:///d:/Zakaria/LP%20CGO/docs/BACKUP_AND_ROLLBACK.md)).
2. **Upload Plugin ZIP:**
   - Masuk ke **WP Admin → Plugins → Add New → Upload Plugin**.
   - Pilih [citra-grosir-rc.zip](file:///d:/Zakaria/LP%20CGO/deliverables/citra-grosir-rc.zip) → **Install Now** → **Activate Plugin**.
   - Aktivasi otomatis membuat 4 tabel InnoDB (`{prefix}cgs_references`, `cgs_events`, `cgs_sequences`, `cgs_limits`) dan menjadwalkan cron harian `cgs_cleanup`.
   - Status default plugin adalah **`mode = off`** sehingga tidak berdampak pada halaman mana pun saat baru diaktifkan.
3. **Buat Halaman `/supplier-pakaian-dalam/`:**
   - Buka **Pages → Add New**.
   - Judul: `Supplier Pakaian Dalam`
   - Slug / Permalink: **`supplier-pakaian-dalam`** (pastikan URL akhir `https://citragrosir.com/supplier-pakaian-dalam/`).
   - Isi halaman (Blok Shortcode / Text): `[citra_grosir]`
   - Simpan sebagai **Publish** (aman karena saat `mode = off` shortcode tidak menampilkan konten apa pun, dan saat `mode = staging` halaman dibatasi khusus admin + `noindex`).
   - Catat **Page ID** dari URL editor (`post=XXXX`).
4. **Konfigurasi di `Settings → Citra Grosir`:**
   - Pilih `mode = staging` terlebih dahulu untuk peninjauan internal admin.
   - Isi `ID Halaman /supplier-pakaian-dalam/` dengan Page ID di langkah 3.
   - Verifikasi nomor WhatsApp CS: `6281232342785`.
   - Klik **Generate Sync Secret** dan **salin segera** nilai 64 karakter hex ke tempat aman (hanya tampil 1 kali).
   - Unggah foto asli melalui tombol **Pilih Gambar** pada slot `hero`, `about`, `category_0..5`, serta `proof_0..2` (faktur tersensor).
   - Klik **Simpan Pengaturan Citra Grosir**.
5. **Pengecualian Cache & Firewall (`citragrosir.com` Live Stack):**
   - **WP Rocket:** Tambahkan `/wp-json/citra-handoff/v1/(.*)` pada daftar *Never Cache URL(s)*. Untuk `/supplier-pakaian-dalam/`, pastikan query string iklan (`gclid`, `gbraid`, `wbraid`) tidak merusak halaman atau aktifkan *Cache Query Strings* sesuai rekomendasi WP Rocket tanpa meng-cache REST API.
   - **CleanTalk Security:** Pastikan REST endpoint `/wp-json/citra-handoff/v1/*` tidak diblokir oleh anti-spam/firewall untuk POST JSON browser dan GET/POST Bearer dari Google Apps Script.
   - **Rank Math PRO:** Tidak perlu mengubah pengaturan global Rank Math PRO. Plugin otomatis mengisolasi output meta/OG/Twitter/JSON-LD Rank Math khusus di `/supplier-pakaian-dalam/`.
6. **Verifikasi Staging (Admin):**
   - Kunjungi `https://citragrosir.com/supplier-pakaian-dalam/` saat login sebagai admin.
   - Buka *View Page Source*: pastikan hanya ada **1 `<title>`**, **1 `<link rel="canonical">`**, **1 `<meta name="description">`**, **1 `<script type="application/ld+json">`**, dan `robots` masih `noindex, nofollow`.
   - Uji klik tombol CTA WhatsApp dan pastikan muncul pesan WA dengan `Kode Referensi: CG-GA260001` serta tercatat di tabel **Riwayat Handoff (Admin)**.

---

## Bagian 2 — Setup Google Sheets (6-Tab) & Google Apps Script

1. **Konversi Workbook ke Native Google Sheets:**
   - Unggah [CitraGrosir-Offline-Conversion-v1.xlsx](file:///d:/Zakaria/LP%20CGO/deliverables/CitraGrosir-Offline-Conversion-v1.xlsx) ke Google Drive.
   - Buka file → **File → Save as Google Sheets** (wajib format native Google Sheets, bukan `.xlsx` langsung).
   - Buka **File → Settings**: pastikan **Time zone** adalah **`(GMT+07:00) Jakarta` (`Asia/Jakarta`)**.
   - Verifikasi urutan persis 6 tab: `Upload`, `Closing`, `Klik WA`, `Panduan`, `Ringkasan`, `Pengaturan`.
   - Salin **Spreadsheet ID** dari URL (`https://docs.google.com/spreadsheets/d/<SPREADSHEET_ID>/edit`).
2. **Pasang Google Apps Script:**
   - Di Google Sheets, buka **Extensions → Apps Script**.
   - Hapus kode bawaan di `Code.gs`, salin seluruh isi [apps-script/Code.gs](file:///d:/Zakaria/LP%20CGO/apps-script/Code.gs), lalu simpan.
3. **Konfigurasi Script Properties:**
   - Buka **Project Settings (ikon roda gigi) → Script Properties → Add script property**:
     - `CG_SYNC_API_URL` = `https://citragrosir.com/wp-json/citra-handoff/v1/handoffs`
     - `CG_SYNC_API_SECRET` = *(tempel 64-hex secret dari langkah WP Admin di atas)*
     - `CG_SPREADSHEET_ID` = *(`<SPREADSHEET_ID>` Google Sheets)*
     - `CG_LAST_CHANGE_ID` = `0`
     - `CG_IMPORT_RULES_VERIFIED` = `false` *(JANGAN ubah ke `true` sebelum aturan impor Google Ads diverifikasi terpisah)*
4. **Uji Koneksi & Pasang Trigger:**
   - Muat ulang Google Sheets, lalu buka menu **Citra Grosir → Run Diagnostics**.
   - Berikan izin OAuth saat diminta dan pastikan log menampilkan `[CG] Kontrak API dan enam tab OK.`
   - Jalankan **Citra Grosir → Sync / Retry / Rekonsiliasi** untuk uji tarik data pertama ke tab `Klik WA`.
   - Jalankan **Citra Grosir → Pasang trigger 15 menit** agar sinkronisasi berjalan otomatis setiap 15 menit.

---

## Bagian 3 — Aktivasi Mode `active` (Go-Live Terkendali)
Aktifkan `mode = active` **HANYA** setelah:
1. Seluruh item pada [PRODUCTION_BLOCKERS.md](file:///d:/Zakaria/LP%20CGO/docs/PRODUCTION_BLOCKERS.md) berstatus selesai (0 blocker di kartu WP Admin).
2. Owner memberikan persetujuan eksplisit untuk rilis publik.
3. Uji pasca-rilis dilakukan pada mode Incognito (`robots` berubah menjadi `index, follow`, CTA WhatsApp bekerja untuk pengunjung non-login, dan cache WP Rocket telah di-purge).
