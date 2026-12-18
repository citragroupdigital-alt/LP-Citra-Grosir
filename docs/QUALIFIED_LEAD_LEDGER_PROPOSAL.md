# Proposal Desain Terpisah: Qualified Lead (QL) Ledger & Deduplikasi

Dokumen ini merupakan proposal arsitektur terpisah untuk tahap optimasi lanjutan Google Ads (**Qualified Lead / Prospek Terkualifikasi B2B**) sesuai Master Prompt Bagian 13, **tanpa menambah tab ke-7 pada workbook 6-tab Purchase** (`deliverables/CitraGrosir-Offline-Conversion-v1.xlsx`).

## 1. Mengapa Dipisah dari Workbook 6-Tab Purchase?
1. **Keutuhan kontrak 6-tab Purchase:** Workbook utama hanya boleh memuat 6 tab (`Upload`, `Closing`, `Klik WA`, `Panduan`, `Ringkasan`, `Pengaturan`) untuk mencegah pencampuran definisi `Purchase` (pembayaran `LUNAS`) dengan prospek yang belum membayar.
2. **Keamanan bidding Google Ads:** Dalam praktik `SKILL-Gads.md`, optimasi `Purchase` (Primary) tidak boleh tercampur sinyal non-pembayaran dalam satu conversion action yang sama. `Qualified Lead` dapat dijalankan sebagai conversion action sekunder (`Secondary / Observation`) terlebih dahulu sampai volume dan kualitasnya tervalidasi.

## 2. Definisi Operasional Qualified Lead Citra Grosir
Sebuah percakapan WhatsApp diklasifikasikan sebagai **Qualified Lead** hanya apabila seluruh kriteria terpenuhi:
- Prospek benar-benar mengirim pesan masuk ke WhatsApp CS resmi `+62 812-3234-2785` (bukan sekadar klik tombol di landing page).
- Menyebutkan atau menyertakan konteks permintaan grosir/reseller/toko dengan kesanggupan minimum order **>= 1 lusin (12 pcs)**.
- CS telah memverifikasi kebutuhan kategori produk (`Bra`, `Celana Dalam`, `Kaos Kaki`, `Handuk`, `Sarung Tangan`) dan memberikan respon katalog/harga.

## 3. Desain Ledger Terpisah (File Google Sheets Terpisah)
Buat spreadsheet terpisah bernama `CitraGrosir-Qualified-Lead-Ledger` (3 tab sederhana):
1. **`QL Input (CS)`**: `Kode Ref`, `Tanggal Kualifikasi (WIB)`, `Jam Kualifikasi (WIB)`, `Nomor Chat Terakhir 4 Digit (opsional, bukan PII penuh)`, `Kategori Diminati`, `Estimasi Volume (Lusin)`, `Status Kualifikasi` (`QUALIFIED` / `BELUM_COCOK` / `SPAM`), `Lead Event ID Unik` (mis. `QL-CG-GA260001`).
2. **`QL Upload (Persiapan)`**: Dihasilkan oleh script terpisah memakai endpoint `POST /wp-json/citra-handoff/v1/reconcile` (dengan `paid_at` diisi timestamp kualifikasi WIB → UTC), memakai `Conversion Name = Qualified_Lead_Grosir`, nilai estimasi konstan atau `0` (bukan nilai Purchase).
3. **`QL Panduan`**: SOP CS & aturan anti-duplikasi.

## 4. Aturan Deduplikasi (1 Qualified Lead per Reference Code / Prospek)
- **Kunci deduplikasi utama:** `QL-{reference_code}` (maksimal 1 event `Qualified Lead` per `Reference Code` untuk mencegah 1 prospek yang bolak-balik chat dihitung berkali-kali).
- **Aturan lintas-tahap:** Jika prospek `CG-GA260001` berstatus `QUALIFIED` hari ini lalu membayar `LUNAS` 3 hari kemudian, `Qualified Lead` dicatat pada conversion action `Qualified_Lead_Grosir` (Secondary) sedangkan `Purchase` dicatat pada conversion action `Purchase` (Primary) dengan `Order ID` invoice unik. Tidak terjadi double-counting pada metrik Primary Conversions selama `Qualified Lead` ditetapkan sebagai **Secondary** saat fase awal.
- **Prasyarat aktivasi:** Menunggu implementasi fase Purchase stabil terlebih dahulu serta persetujuan eksplisit dari owner dan tim Google Ads.
