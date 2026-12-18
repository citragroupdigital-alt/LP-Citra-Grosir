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
- **Vanilla JavaScript (`landing.js`):** Tanpa dependensi framework atau tag pihak ketiga; menggunakan `IntersectionObserver` untuk *Sticky Mobile CTA* dan `AbortController` (timeout 2,5 detik) untuk handoff WhatsApp.
- **Tipografi Lokal:** Bundel mandiri **Poppins WOFF2** (`400`, `500`, `600`, `700`) dengan `font-display: swap` tanpa request ke Google Fonts eksternal.
- **SEO, AEO & GEO Terisolasi:** Cakupan 19 keyword B2B pakaian dalam & kaos kaki, *self-contained answer blocks* (40–60 kata), OpenGraph/Twitter Cards, serta Structured Data **JSON-LD `@graph`** (`Organization`/`WholesaleStore`, `WebPage`, `BreadcrumbList`, `OfferCatalog`, `FAQPage`).

### Opsi Backend 1 — WordPress Plugin (`wordpress/citra-grosir/`)
- **Runtime:** PHP `7.4+` / `8.x`, WordPress `6.4+`.
- **Isolasi Halaman:** Shortcode `[citra_grosir]` dengan template mandiri dan penonaktifan bedah metadata Rank Math PRO / Yoast khusus pada `/supplier-pakaian-dalam/` (tanpa mengganggu tema Jupiter atau halaman situs lain).
- **Database:** 4 tabel MySQL **InnoDB** (`{prefix}cgs_references`, `cgs_events`, `cgs_sequences`, `cgs_limits`) dengan transaksi atomik, `GET_LOCK`, dan cron retensi data (maks. 180 hari).
- **REST API & Keamanan:** `/wp-json/citra-handoff/v1/{handoff,handoffs,reconcile}` dengan header `Cache-Control: private, no-store, max-age=0`, validasi same-origin, rate-limiting per IP/menit, dan Sync Secret tersimpan sebagai hash (`password_hash`) di WP Admin.

### Opsi Backend 2 — Serverless Netlify Edition (`netlify/`)
- **Runtime:** Node.js `24.x` (ES Modules) + **Netlify Functions v2**.
- **Storage:** **Netlify Blobs** (`@netlify/blobs`, `consistency: 'strong'`) dengan *optimistic concurrency control* (`etag` / `onlyIfMatch`) untuk penomoran atomik `CG-GA{YY}{NNNN}`, idempotency `request_id`, reuse token 24 jam, dan rate limit.
- **Kompatibilitas Kontrak:** Internal proxy rewrites (`status = 200` di `netlify.toml`) mempertahankan rute `/wp-json/citra-handoff/v1/*` tanpa HTTP redirect sehingga langsung kompatibel dengan `landing.js` dan `apps-script/Code.gs`.

### Offline Attribution & QA Automation
- **Google Sheets & Apps Script:** `apps-script/Code.gs` + master workbook 6-tab `deliverables/CitraGrosir-Offline-Conversion-v1.xlsx` (`Upload`, `Closing`, `Klik WA`, `Panduan`, `Ringkasan`, `Pengaturan`).
- **Automated Testing:**
  - PHP CLI unit & API permission tests (`tests/domain.php`, `tests/api.php`).
  - Node.js native test runner (`node:test`) untuk kontrak Apps Script, struktur XML workbook, dan Netlify Blobs concurrency (`tests/*.test.cjs`, `netlify/tests/*.test.mjs`).
  - End-to-end browser QA menggunakan **Headless Chrome via DevTools Protocol (CDP)** lintas 5 ukuran layar (`1440px`, `1280px`, `768px`, `390px`, `375px`).

---

## 3. Struktur Direktori Utama

```text
├── wordpress/citra-grosir/   # Source code plugin WordPress terisolasi
├── netlify/                  # Edisi deploy serverless Netlify (Functions + Blobs + build statis)
├── apps-script/Code.gs       # Skrip sinkronisasi & rekonsiliasi Google Sheets
├── deliverables/             # Paket ZIP plugin RC & template Excel 6-tab Offline Conversion
├── scripts/                  # Renderer preview PHP, pemeriksa browser CDP, & skrip pemaketan
├── tests/                    # Unit test PHP, Apps Script VM test, & workbook contract test
├── docs/                     # Arsitektur teknis, spesifikasi SEO/AEO/GEO, runbook CS/Admin, & laporan QA
├── .agents/                  # Konteks product marketing & koleksi workspace engineering skills
└── AGENTS.md                 # Guardrail operasional & batasan non-negotiable proyek
```
