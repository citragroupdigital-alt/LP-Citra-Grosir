# Runbook Operasional — Admin WordPress & Tim CS Citra Grosir

## Bagian A — Panduan Admin WordPress (Tanpa Akses Hosting)

### 1. Membuat & Mengelola Sync Secret API
1. Masuk ke **WP Admin → Settings → Citra Grosir**.
2. Pada kartu **Status Integrasi → Sync Secret API**, klik **Generate Sync Secret**.
3. **Salin nilai 64 karakter hex segera** menggunakan tombol **Salin Secret** dan simpan ke Google Apps Script → *Project Settings → Script Properties* → `CG_SYNC_API_SECRET`.
4. Nilai plaintext **tidak pernah disimpan** di database maupun transient WordPress (hanya hash `password_hash`) dan hanya dirender satu kali langsung pada respons POST halaman admin (`no-store`). **Jangan me-refresh halaman ini** tepat sesudah generate karena pengiriman ulang form akan menerbitkan secret baru.
5. **Rotasi berkala / darurat:** Klik **Rotate Sync Secret**, lalu segera perbarui `CG_SYNC_API_SECRET` di Apps Script dan jalankan menu **Citra Grosir → Run Diagnostics** di Google Sheets.
6. **Pencabutan darurat:** Klik **Revoke Secret** bila curiga terjadi kebocoran secret (mencabut secret saat `mode = active` otomatis menutup endpoint handoff publik dengan `503` dan mengarahkan pengunjung ke fallback WhatsApp resmi sampai secret baru dibuat).

### 2. Mengunggah Aset Gambar Asli & Menyetujui Faktur Bukti Transaksi
Di halaman pengaturan `Citra Grosir`, nomor WhatsApp CS resmi (`+62 812-3234-2785` / `6281232342785`) telah **terkunci (read-only)** sesuai kontrak owner untuk mencegah salah ketik. Gunakan tombol **Pilih Gambar** (WP Media Library) untuk mengganti placeholder pada slot berikut sebelum mengaktifkan mode `active`:
- `hero` (rasio `1:1`, disarankan `1200×1200px` WebP/JPG)
- `about` (rasio `4:5`, disarankan `960×1200px`)
- `category_0` s.d. `category_5` (`Bra Wanita`, `Celana Dalam Pria`, `Celana Dalam Wanita`, `Kaos Kaki`, `Handuk`, `Sarung Tangan` — rasio `4:5`)
- `proof_0` s.d. `proof_2` (3 foto faktur bukti transaksi asli yang **wajib** sudah disensor nama pembeli dan nominalnya):
  - Isi ketiga gambar faktur tersensor beserta ke-6 kolom `Label Tanggal` dan `Ringkasan Produk` (tidak boleh kosong atau memakai teks `"Contoh Dokumentasi"`).
  - Centang **`Setujui 3 faktur tersensor & label saat ini untuk ditampilkan pada mode Active`** lalu klik **Simpan Pengaturan**. Persetujuan diikat ke ketiga ID attachment (`proofs_approved = "id0,id1,id2"`); jika salah satu faktur diganti di kemudian hari, section Bukti Transaksi otomatis disembunyikan sampai ditinjau dan dicentang ulang.
- `logo` sudah menggunakan `logo-citra-150.png` (`150×150px` untuk header) dan `logo-citra.png` (`1000×1000px` untuk JSON-LD/OG) dari file asli `Logo Citra Group.png` (opsional override).
- Pastikan checkbox **`cleanup_enabled`** (*Jalankan cron cleanup retensi harian maks. 180 hari*) dicentang sebelum menyimpan `mode = active`.

### 3. Prosedur Penghapusan Data Terverifikasi (Permintaan Privasi)
1. Buka **Settings → Citra Grosir → Penghapusan Data Terverifikasi**.
2. Masukkan Reference Code (contoh `CG-GA260001`) dan klik **Hapus Riwayat Kode**.
3. WordPress menghapus seluruh riwayat event & tautan token browser tanpa membebaskan nomor urut tahunan.
4. Jika kode sudah tersinkron ke Google Sheets, buka tab `Klik WA`, redaksi nilai Click ID pada baris kode terkait, dan catat tindakan di log internal.

---

## Bagian B — Panduan Harian Tim CS Citra Grosir (Google Sheets)

### 1. Menerima Chat WhatsApp Masuk
- Pengunjung dari halaman `/supplier-pakaian-dalam/` akan mengirim pesan dengan baris `Kode Referensi: CG-GA26XXXX`.
- Jika suatu saat pengunjung datang tanpa kode (fallback saat gangguan API/jaringan atau dari sumber lain), **tetap layani normal** dan biarkan kolom `Kode Ref` kosong saat transaksi berhasil.

### 2. Mencatat Pembayaran di Tab `Closing`
CS **hanya mengisi kolom `A` s.d. `G`, `J`, dan `K`** (jangan mengetik di kolom `H`, `I`, `L` atau tab `Klik WA` / `Upload`):
- **Kolom A (`Kode Ref`):** Salin persis `CG-GA26XXXX` dari chat WA (kosongkan jika tidak ada).
- **Kolom B (`Tanggal Bayar (WIB)`):** Format tanggal valid (contoh `2026-11-19`, bukan teks sembarangan).
- **Kolom C (`Jam Bayar (WIB)`):** Format jam valid `HH:MM:SS` WIB (contoh `14:30:00`).
- **Kolom D (`Nilai Transaksi (IDR)`):** Angka murni tanpa `Rp` atau teks (contoh `1250000`).
- **Kolom E (`Nama / Toko`):** Opsional, untuk bantu identifikasi internal CS.
- **Kolom F (`Tipe Pelanggan`):** Pilih `Baru` atau `Repeat`.
- **Kolom G (`Catatan / Refund`):** Catatan tambahan, ekspedisi, atau keterangan refund/batal.
- **Kolom J (`Order ID (Unik)`):** Wajib diisi kode nota/faktur unik untuk setiap transaksi (termasuk Repeat order).
- **Kolom K (`Status Pembayaran`):** Tulis `LUNAS` hanya setelah dana benar-benar terverifikasi masuk. Gunakan `BELUM LUNAS`, `BATAL`, atau `REFUND` untuk status lain.

### 3. SOP Repeat Order
- Pelanggan lama yang kembali membeli dengan `Reference Code` lama atau baru **tetap dicatat pada baris baru** dengan `Tipe Pelanggan = Repeat` dan **`Order ID` unik baru**.

### 4. SOP Pembatalan & Refund (Dilarang Menghapus Baris!)
- **JANGAN** menghapus baris transaksi yang dibatalkan atau di-refund.
- Ubah kolom K (`Status Pembayaran`) dari `LUNAS` menjadi `REFUND` atau `BATAL`, tulis alasan dan tanggal refund di kolom G (`Catatan / Refund`).
- Tunggu sinkronisasi otomatis 15 menit (atau jalankan **Citra Grosir → Sync / Retry / Rekonsiliasi**). Baris tersebut otomatis keluar dari `Valid` dan `Siap Upload = Tidak` dengan jejak riwayat (Google Sheets Version History) tetap utuh.
