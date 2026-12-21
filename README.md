# LP Citra Grosir — Supplier Landing Page & Offline Conversion Attribution

Repositori resmi landing page B2B **Citra Grosir** (`/supplier-pakaian-dalam/`) untuk akuisisi mitra kulakan pakaian dalam dan kaos kaki grosir, dilengkapi sistem kode referensi WhatsApp (`CG-GA{YY}{NNNN}`) serta rekonsiliasi konversi offline Google Ads berbasis transaksi aktual (`LUNAS`).

---

## 1. Proses Bisnis

Citra Grosir beroperasi dengan model **grosir B2B tertutup (tanpa keranjang belanja dan tanpa harga eceran publik di website)** untuk menjaga margin jual kembali mitra reseller, agen, dan pemilik toko (minimum order mulai **1 lusin / 12 pcs**).

```mermaid
flowchart LR
    A["Pengunjung B2B<br/>(Google Ads / SEO / AI Search)"] --> B["Landing Page<br/>/supplier-pakaian-dalam/"]
    B -->|"Klik Minta Katalog Grosir<br/>(POST /handoff)"| C["Terbit Kode Referensi<br/>CG-GA{YY}{NNNN}"]
    B -.->|"Fallback jika API gagal / >2.5s"| D["WhatsApp CS Resmi<br/>+62 812-3234-2785"]
    C --> D
    D -->|"Konsultasi Katalog, Stok & Ongkir"| E["Transaksi Aktual (LUNAS)"]
    E -->|"Input CS"| F["Google Sheets: Tab Closing"]
    C -->|"Sync Berkala (GET /handoffs)"| G["Google Sheets: Tab Klik WA"]
    F --> H["Rekonsiliasi Apps Script<br/>(POST /reconcile)"]
    G --> H
    H -->|"Fail-Closed Snapshot"| I["Tab Upload<br/>(Siap Impor Manual Google Ads)"]
```

### Alur Tahapan Operasional
1. **Akuisisi & Consent Privasi:**
   - Calon mitra membuka `/supplier-pakaian-dalam/` untuk melihat 6 kategori produk grosir (`Bra Wanita`, `Celana Dalam Pria`, `Celana Dalam Wanita`, `Kaos Kaki`, `Handuk`, `Sarung Tangan`), keunggulan, alur pemesanan, dan FAQ.
   - Parameter klik iklan (`gclid`, `gbraid`, `wbraid`) hanya ditangkap di penyimpanan browser (maks. 90 hari) apabila pengunjung menyetujui preferensi cookie iklan; menolak cookie **tidak pernah** menghalangi akses tombol WhatsApp.
2. **Permintaan Katalog & Handoff WhatsApp (`POST /handoff`):**
   - Saat pengunjung mengklik **Minta Katalog Grosir**, sistem menerbitkan kode referensi tahunan unik **`CG-GA{YY}{NNNN}`** (`0001`–`9999` per tahun zona `Asia/Jakarta`).
   - Browser yang sama dengan token valid dalam **<= 24 jam** menggunakan ulang kode referensi yang sama sambil tetap mencatat event klik terpisah.
   - Bila API lambat (> 2,5 detik) atau tidak tersedia, halaman otomatis *fallback* membuka WhatsApp CS resmi (`+62 812-3234-2785`) tanpa kode referensi agar tidak ada prospek yang hilang.
   - **Klik tombol WhatsApp bukan konversi `Purchase`** dan tidak menembakkan event pembelian.
3. **Konsultasi CS & Pencatatan Pembayaran (`Closing`):**
   - Tim CS resmi mengirimkan katalog terbaru, daftar harga grosir, ketersediaan seri ukuran, serta estimasi ekspedisi/kargo (Surabaya & seluruh Indonesia).
   - Hanya pesanan yang benar-benar dibayar (**`LUNAS`**) dengan `Order ID` unik dan nominal positif yang dicatat CS pada tab **`Closing`** di workbook 6-tab.
4. **Sinkronisasi & Rekonsiliasi Atribusi (`GET /handoffs` & `POST /reconcile`):**
   - Google Apps Script (`apps-script/Code.gs`) menarik riwayat klik WA secara bertahap lewat cursor `after_change_id` ke tab **`Klik WA`**.
   - Untuk setiap transaksi `LUNAS` ber-kode `CG-GA`, skrip memanggil `/reconcile` guna mencari klik iklan paling akhir yang terjadi **sebelum atau tepat pada waktu pembayaran** (`matched`, `no_eligible_click`, atau `not_found`).
5. **Kontrol Kualitas *Fail-Closed* & Impor Manual Google Ads (`Upload`):**
   - Baris pada tab **`Upload`** dikunci otomatis ke status `Tidak` apabila aturan impor belum diverifikasi (`CG_IMPORT_RULES_VERIFIED = false`), sinkronisasi gagal, atau data `Closing` diubah setelah rekonsiliasi.
   - **Zero Auto-Upload:** Sistem tidak pernah mengunggah konversi secara otomatis ke Google Ads; tim pemasaran meninjau dan mengimpor data terverifikasi secara terkontrol.

---

## 2. Tech Stack

### Frontend & SEO / AEO / GEO
- **HTML5 Semantik & Modern Web UI:** Native `<dialog closedby="any">` (dengan fallback JS ringan) untuk modal privasi & lightbox bukti transaksi, serta native `<details>`/`<summary>` untuk akordeon FAQ.
- **CSS3 Scoped (`.cgs-*`):** Desain terisolasi berbasis token warna brand Citra Grosir (`#BF1E2E`), grid responsif desktop, CSS `scroll-snap-type: x mandatory` carousel untuk tablet/mobile, dan tipografi responsif.
- **Vanilla JavaScript (`landing.js`):** Tanpa dependensi framework atau tag pihak ketiga; menggunakan native `loading="lazy"` + shimmer cleanup, `AbortController` (timeout 2,5 detik) untuk handoff WhatsApp, dan tanpa `opacity: 0` lazy gate.
- **Tipografi Lokal:** Bundel mandiri **Poppins WOFF2** (`400`, `500`, `600`, `700`) dengan `<link rel="preload" crossorigin>` + `@font-face 'Poppins Fallback'` ber-metrik (`CLS = 0`) tanpa request ke Google Fonts eksternal.
- **SEO, AEO & GEO Terisolasi:** Cakupan 28 keyword B2B pakaian dalam & kaos kaki, *self-contained answer blocks* (40–60 kata), `/kebijakan-privasi/` mandiri, `/robots.txt`, `/sitemap.xml`, `/llms.txt`, single-source `/llms-full.txt` dari `<main>`, OpenGraph banner `1200×630`, serta Structured Data **JSON-LD `@graph`** (`Organization`/`WholesaleStore`, `WebPage`, `BreadcrumbList`, `OfferCatalog`, `FAQPage`). `CGS_ROBOTS=noindex` dikunci hingga cutover domain utama.

### Target Deploy Aktif — Vercel (`vercel/`, 100% Mandiri)
- **URL Produksi:** `https://newcitragrosir.vercel.app/supplier-pakaian-dalam/` (root `/` dan subdomain lama `lp-citra-grosir.vercel.app` redirect `308` dengan parameter `?gclid=` tetap terjaga).
- **Runtime:** **Vercel Functions (Node.js Fluid Compute)**, ES Modules, tanpa dependensi ke folder luar.
- **Storage:** **Vercel Private Blob (`@vercel/blob`)** di region **`iad1`** (se-region dengan Functions) dengan *optimistic concurrency control* (`etag` / `onlyIfMatch`) untuk penulisan sinkron `ref/`, `evt/`, `req/`, `ratelimit/` (sebelum alokasi), serta klaim atomik kode `CG-GA{YY}{NNNN}` + token 24 jam di `state/allocator`.
- **Kompatibilitas Kontrak:** Rewrites di `vercel/vercel.json` mempertahankan rute `/wp-json/citra-handoff/v1/{handoff,handoffs,reconcile}` tanpa HTTP redirect agar langsung kompatibel dengan `landing.js` dan `apps-script/Code.gs`.

### Arsip Plugin WordPress (`wordpress/citra-grosir/`)
- **Runtime:** PHP `7.4+` / `8.x`, WordPress `6.4+` (tetap disimpan sebagai alternatif integrasi WP dengan 4 tabel InnoDB `{prefix}cgs_*`, isolasi shortcode `[citra_grosir]`, dan penonaktifan meta Rank Math PRO / Yoast khusus pada `/supplier-pakaian-dalam/`).

### Offline Attribution & QA Automation
- **Google Sheets & Apps Script:** `apps-script/Code.gs` + master workbook 6-tab `deliverables/CitraGrosir-Offline-Conversion-v1.xlsx` (`Upload`, `Closing`, `Klik WA`, `Panduan`, `Ringkasan`, `Pengaturan`).
- **Automated Testing:**
  - Node.js native test runner (`npm --prefix vercel test`): build SEO/AEO/GEO, kontrak Apps Script VM, durabilitas sinkron Vercel Blob, deduplikasi token 24 jam paralel, rate limit burst, dan single-source `llms-full.txt`.
  - End-to-end browser QA menggunakan **Headless Chrome via DevTools Protocol (CDP)** lintas 8 ukuran layar (`1440px` s.d. `360px`, zero console error, ARIA slide valid, `CLS = 0`).
  - Unit & API permission tests WordPress PHP CLI (`tests/domain.php`, `tests/api.php`).

---

## 3. Struktur Direktori Utama

```text
├── vercel/                   # Target deploy aktif & mandiri (src/, scripts/, api/, lib/, tests/)
├── wordpress/citra-grosir/   # Arsip source code plugin WordPress terisolasi
├── apps-script/Code.gs       # Skrip sinkronisasi & rekonsiliasi Google Sheets
├── deliverables/             # Paket ZIP plugin RC & template Excel 6-tab Offline Conversion
├── scripts/                  # Renderer preview PHP, pemeriksa browser CDP, & skrip pemaketan
├── tests/                    # Unit test PHP, Apps Script VM test, & workbook contract test
├── docs/                     # Arsitektur teknis, spesifikasi SEO/AEO/GEO, runbook CS/Admin, & laporan QA
├── .agents/                  # Konteks product marketing & koleksi workspace engineering skills
└── AGENTS.md                 # Guardrail operasional & batasan non-negotiable proyek
```
