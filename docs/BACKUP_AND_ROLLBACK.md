# Panduan Backup & Rollback — Citra Grosir Landing & Offline Attribution

Dokumen ini menyediakan prosedur pengamanan sebelum instalasi dan pemulihan cepat (*rollback*) jika terjadi kendala di lingkungan staging maupun produksi `citragrosir.com`.

## 1. Prasyarat Backup Sebelum Instalasi / Update
1. **Backup Database WordPress:** Ekspor full dump database (`wp_options`, `wp_posts`, `wp_postmeta`, serta tabel plugin bila update) dan verifikasi file backup dapat dibaca.
2. **Backup File Plugin:** Simpan salinan direktori `wp-content/plugins/` (atau snapshot via plugin backup WP Admin bila tidak ada akses hosting).
3. **Backup Google Sheets:** Buat salinan (*File → Make a copy*) dari workbook Google Sheets sebelum mengubah `Code.gs` atau melakukan migrasi besar.
4. **Catat Baseline:** Rekam status halaman `/`, `/pakaian-dalam/`, `/grosir-pakaian-dalam/`, `/kaos-kaki/`, serta output Rank Math PRO sebelum aktivasi plugin.

## 2. Prosedur Rollback Cepat (Tingkat 1 — Soft Disable, < 30 Detik)
Gunakan langkah ini bila ingin menghentikan halaman dan API segera tanpa menghapus data historis:
1. Masuk ke **WP Admin → Settings → Citra Grosir**.
2. Ubah `mode` menjadi **`off`** lalu klik **Simpan Pengaturan**.
   - Efek instan: halaman `/supplier-pakaian-dalam/` tidak lagi memakai template/asset plugin, isolasi SEO berhenti, dan seluruh endpoint `/wp-json/citra-handoff/v1/*` mengembalikan `503`.
3. Di Google Sheets, buka menu **Citra Grosir → Stop trigger Citra Grosir** agar Apps Script berhenti melakukan polling setiap 15 menit.
4. Lakukan **Clear Cache** pada WP Rocket.

## 3. Prosedur Rollback Penuh (Tingkat 2 — Nonaktifkan / Hapus Plugin)
1. Lakukan langkah Tingkat 1 di atas terlebih dahulu.
2. Buka **WP Admin → Plugins**, klik **Deactivate** pada *Citra Grosir Landing & Offline Attribution* (hook deaktivasi otomatis membersihkan jadwal cron `cgs_cleanup`).
3. Jika perlu menghapus halaman target sementara, ubah status halaman `/supplier-pakaian-dalam/` menjadi **Draft** (atau Trash).
4. **Catatan Data:** Menonaktifkan plugin **TIDAK** menghapus 4 tabel `{prefix}cgs_*` secara otomatis agar data handoff historis tidak hilang secara tidak sengaja. Bila ingin pembersihan penuh pada lingkungan staging, hapus tabel `{prefix}cgs_references`, `{prefix}cgs_events`, `{prefix}cgs_sequences`, `{prefix}cgs_limits` dan option `cgs_*` secara terverifikasi setelah backup disimpan.

## 4. Rollback Darurat Sync Secret
Jika secret API diduga bocor:
1. Buka **WP Admin → Settings → Citra Grosir**.
2. Klik **Revoke Secret** (semua permintaan `/handoffs` dan `/reconcile` segera ditolak dengan `401`) atau **Rotate Sync Secret** untuk langsung menerbitkan secret baru.
3. Perbarui `CG_SYNC_API_SECRET` di Apps Script dan verifikasi dengan **Run Diagnostics**.

## 5. Verifikasi Pasca-Rollback
- Pastikan halaman `/`, `/pakaian-dalam/`, `/grosir-pakaian-dalam/`, dan `/kaos-kaki/` tampil normal dengan meta Rank Math PRO utuh.
- Pastikan tidak ada error PHP pada WP Admin maupun error 500 pada front-end situs utama.
