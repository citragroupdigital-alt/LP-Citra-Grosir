# PRD — Landing Page Supplier Citra Grosir & WhatsApp Handoff Attribution

**Dokumen:** `PRD-CitraGrosir-Supplier-Landing-WA-Handoff-v0.2.md`  
**Versi:** 0.2 — Revisi keputusan bisnis; draft spesifikasi untuk review (bukan izin produksi)  
**Tanggal:** 18 November 2026 (WIB)  
**Pemilik bisnis:** Citra Grosir / Citra Group  
**Website:** https://citragrosir.com/  
**URL landing page final:** https://citragrosir.com/supplier-pakaian-dalam/  
**Platform target:** WordPress existing, Rank Math SEO/PRO aktif, PixelYourSite aktif (berdasarkan screenshot WordPress dari pemilik)  
**Repository referensi:** https://github.com/citragroupdigital-alt/Kasih-Karunia-Underwear (branch `main`, plugin KK `v0.2.5`, status *release candidate staging*)  
**Penyusun spesifikasi:** ChatGPT — Product Planner & SEO Strategist; hanya perencanaan dan dokumen PRD.  
**Pelaksana development:** Google Antigravity — AI Coding Agent, setelah menerima PRD yang disetujui dan otorisasi implementasi.  
**Status implementasi Citra Grosir:** Belum dibangun, diuji, diinstal, atau dipublikasikan dalam pekerjaan ini. Tidak mengotorisasi pembangunan kode, perubahan repository, website live, atau akun iklan.

**Urutan kerja:** Brainstorming → review keputusan bisnis → finalisasi PRD → serah terima kepada Antigravity → implementasi staging yang diotorisasi → QA dan approval → go-live terpisah.

> **Prinsip keputusan:** Gunakan **Supplier** sebagai positioning utama Citra Grosir, tetapi tetap menangkap pencarian **Grosir** dan **Distributor**. KPI bisnis utama (north star) adalah **pelanggan grosir baru yang terverifikasi melakukan pembelian pertama**, bukan kunjungan/klik WA semata. Calon pembeli berkualitas (qualified lead), termasuk reseller dan toko yang mencari stok jual kembali, adalah indikator awal keberhasilan. Semua order LUNAS termasuk repeat tetap dicatat sebagai Purchase bisnis; jangan menyamakan jumlah order dengan jumlah pelanggan baru.
>
> **Label dalam PRD:** **Disepakati** = berasal dari keputusan percakapan; **Acuan KK** = default desain/operasional yang diadopsi atas arahan pemilik, bukan bukti kondisi Citra; **Usulan v0.2** = rancangan teknis/UX yang perlu review; **Belum diverifikasi** = tidak boleh menjadi klaim publik atau pengaturan produksi sampai dikonfirmasi.

---

## 1. Ringkasan proyek

Rancang **sistem landing page B2B Supplier Citra Grosir** di WordPress existing pada satu URL MVP yang ditetapkan, `/supplier-pakaian-dalam/`, dengan fondasi template dan WA Handoff yang dapat diperluas kelak setelah persetujuan untuk memperkenalkan Citra Grosir sebagai pemasok pakaian dalam dan kaos kaki bagi reseller/pemilik toko. Landing page menampilkan penjelasan kategori, informasi kulakan, profil bisnis, FAQ, dan satu CTA utama **Minta Katalog Grosir** melalui WhatsApp resmi. Harga dan katalog lengkap diberikan oleh CS melalui WA, tidak ditampilkan di landing page MVP, mengikuti repo KK. Minimum pembelian grosir mulai 1 lusin (12 pcs).

Sistem WhatsApp Handoff menyiapkan kode referensi unik saat pengguna menekan CTA, mencatat *upaya membuka WhatsApp*, dan—bila tersedia serta sesuai izin pemrosesan—menyimpan Click ID Google Ads untuk dapat direkonsiliasi dengan transaksi yang kemudian dinyatakan **LUNAS** oleh tim CS. Data sinkron ke Google Sheets. **Klik WA ≠ pesan terkirim ≠ percakapan terverifikasi ≠ transaksi.**

### 1.1 Tujuan bisnis

1. Mengakuisisi reseller baru, pemilik toko, pedagang grosir, dan pelanggan kulakan B2B.
2. Menempatkan *Supplier Pakaian Dalam* sebagai positioning utama landing page MVP, dengan frasa *grosir*/*distributor* sebagai keyword pendukung natural. *Supplier Kaos Kaki* tetap cluster SEO kategori terkait, bukan target H1 kedua pada halaman MVP.
3. Mengarahkan pengunjung yang sesuai profil B2B menuju katalog/penawaran via satu alur WA resmi.
4. Membuat identitas handoff sehingga tim CS dapat menautkan lead dan transaksi secara operasional.
5. Menyiapkan laporan handoff, lead berkualitas, transaksi LUNAS, serta potensi dataset Purchase offline Google Ads tanpa mengaktifkan impor otomatis.
6. Tidak mengganggu halaman WooCommerce/website, Rank Math, PixelYourSite, maupun tracking yang sudah terpasang.

### 1.2 Target audiens

- **Primer:** reseller baru, pemilik toko pakaian dalam, toko kaos kaki, toko kelontong/toserba, pedagang pasar, dan penjual online yang membeli stok untuk dijual kembali.
- **Sekunder:** pembeli grosir lintas kategori yang membutuhkan katalog atau informasi distributor.
- **Di luar fokus awal:** pembeli satuan/eceran, pencari pekerjaan, pabrik maklon/custom, atau orang yang hanya mencari informasi edukasi tanpa kebutuhan supplier.

### 1.3 KPI dan definisi

| Tingkat funnel | Definisi dan pengukuran | Sumber utama |
|---|---|---|
| Organic visibility | Impressions, clicks, CTR, posisi query non-brand terkait supplier/grosir/distributor | Google Search Console |
| WA handoff attempted | Upaya klik CTA dan proses pengalihan ke WA; bukan chat terkirim | Database plugin |
| Chat/lead terverifikasi | Pesan benar-benar diterima, kontak valid dan bukan spam; deduplikasi menurut aturan identitas bisnis yang disepakati | CS / ledger lead yang disetujui |
| Qualified lead | Kontak valid, peran pembeli B2B relevan, kebutuhan kategori, kesiapan MOQ dan wilayah terlayani; dicatat manual oleh CS | CS / ledger lead yang disetujui |
| Pelanggan baru membayar (north star) | Entitas toko/pembeli unik dengan order pertama yang terverifikasi LUNAS dan tidak dibatalkan/direfund; aturan identitas harus disepakati | Ledger CS dan Closing |
| Paid order | Order ID unik dan status pembayaran LUNAS | Tab Closing |
| Attributed offline Purchase | Paid order dengan Click ID yang cocok secara historis dan memenuhi aturan impor yang telah diverifikasi | Rekonsiliasi Apps Script/backend |

**Target angka** (misalnya 30/60/90 hari, CTR, CPL, conversion rate, omzet) **belum ditetapkan**; tetapkan baseline setelah data Search Console/GA4/CS siap. Gunakan periode dan denominator konsisten. Jika tidak ada lead ledger yang mencatat percakapan dan kualifikasi, KPI lead/QL berstatus *belum terukur*, bukan diperkirakan dari klik WA. Cost per qualified lead dan CAC hanya dihitung bila biaya dan jumlah pembeli/QL yang sah tersedia.

## 2. Keputusan bisnis dan batasan

| Aspek | Status / ketentuan |
|---|---|
| Positioning | **Disepakati:** Supplier sebagai tema utama; Grosir dan Distributor sebagai pendukung |
| URL final MVP | **Disepakati:** https://citragrosir.com/supplier-pakaian-dalam/ (slug `supplier-pakaian-dalam`; trailing slash mengikuti permalink canonical WordPress) |
| Kategori produk | **Acuan KK:** Bra Wanita, Celana Dalam Pria, Celana Dalam Wanita, Kaos Kaki, Handuk. Pakaian dalam dominan; kaos kaki dan handuk sebagai pelengkap. Validasi ketersediaan produk Citra sebelum tayang. |
| Merek | **Belum terverifikasi:** repo KK tidak menetapkan daftar merek produk terpisah. Tampilkan hanya merek/produk Citra yang nyata, tersedia dan disetujui; tidak memakai aset/logo KK sebagai identitas Citra. |
| Pengguna | **Disepakati:** calon reseller, agen, pemilik toko dan pembeli grosir |
| CTA primer | **Acuan KK:** Minta Katalog Grosir; satu alur untuk semua CTA |
| Halaman kategori existing | `/pakaian-dalam/`, `/kaos-kaki/` dan halaman grosir lainnya tetap berjalan; audit intent, canonical dan internal link. Tidak mengubah/mengalihkan URL lama tanpa approval. |
| Minimum pembelian (MOQ) | **Disepakati:** mulai 1 lusin (12 pcs); aturan mix tipe/warna/ukuran perlu verifikasi |
| Harga dan katalog | **Acuan KK:** harga/katalog lengkap diberikan melalui CS; tidak ditampilkan di landing page |
| WhatsApp CS | **Disepakati:** +62 812-3234-2785; format mesin `6281232342785`; seluruh CTA memakai nomor yang sama |
| Reference Code | **Disepakati:** `CG-GA{YY}{NNNN}`, contoh `CG-GA260001`; berlaku bagi semua kanal, bukan bukti trafik iklan |
| Empat USP | **Acuan KK:** Kualitas Premium, Harga Grosir, Kargo Termurah, Layanan CS; klaim spesifik tunduk verifikasi, gunakan copy netral jika tidak terbukti |
| Qualified lead | **Acuan KK + usulan adaptasi:** CS mengonfirmasi percakapan secara manual; repo tidak menyediakan status QL khusus. Gunakan ledger CS yang disetujui, lihat Bab 10. |
| Pembelian | Purchase bisnis hanya status **LUNAS** dan Order ID unik, termasuk repeat order |
| Tracking/consent/retensi | **Acuan KK:** Basic Consent Mode setelah audit, default off/disabled, token 24 jam, Click ID browser 90 hari, database atribusi 180 hari; persetujuan privacy sebelum aktivasi |
| Perubahan akun Google Ads live | **Tidak termasuk** PRD ini |

Keputusan baru 18 November 2026 mengungguli opsi URL/prefix/MOQ/nomor pada v0.1. Adopsi repo untuk hal yang belum diputuskan berarti pola kebutuhan dan fungsi, bukan izin menyalin fakta komersial, kredensial, aset atau data pengguna KK.

## 3. Ruang lingkup (*in scope*)

1. Spesifikasi landing page supplier khusus dengan HTML server-rendered, responsive CSS/JS scoped, foto/logo asli yang disetujui, dan navigasi yang jelas. MVP hanya pada `/supplier-pakaian-dalam/`; perluasan ke halaman lain di luar MVP. Tidak menimpa halaman existing sebelum approval.
2. Metadata SEO, pemetaan keyword, heading, internal links, canonical, schema yang relevan, serta integrasi dengan **Rank Math** tanpa duplikasi.
3. Satu plugin WordPress **khusus Citra Grosir** untuk admin settings, template/shortcode, WA Handoff, reference registry, event log, REST API, rate limit, dan retensi.
4. Pengaturan WhatsApp dan kode referensi yang dihasilkan backend, dengan fallback WA tanpa kode jika endpoint gagal.
5. Integrasi ke Google Sheets native melalui Apps Script, memakai enam tab versi Citra: `Upload`, `Closing`, `Klik WA`, `Panduan`, `Ringkasan`, `Pengaturan`.
6. Rekonsiliasi historis antara event click yang eligible dan pembayaran LUNAS, termasuk repeat order.
7. Dokumentasi teknis, panduan admin/CS, QA staging, backup, dan rollback.

### 3.1 Di luar lingkup (*out of scope*)

- Mengubah website ke React/Next.js atau hosting baru; mengedit WordPress core, tema/plugin vendor, atau seluruh halaman global.
- Memindahkan sistem checkout/e-commerce, menampilkan semua SKU, membangun CRM penuh, chatbot, atau WhatsApp Business API.
- Membaca isi chat secara otomatis, mengklaim delivery WhatsApp, atau mengirim pesan proaktif tanpa layanan resmi.
- Menyalakan/menyetel kampanye Google Ads, mengubah bidding, menambah conversion action, atau impor Purchase ke akun live tanpa instruksi terpisah.
- Menerbitkan aset, statistik, testimoni, harga, alamat, atau klaim pemasok/pabrik yang belum diverifikasi.

## 4. Strategi SEO dan arsitektur URL

### 4.1 Keyword cluster yang disepakati

- **Cluster Supplier Pakaian Dalam:** `supplier pakaian dalam` sebagai keyword tema; *grosir pakaian dalam*, *distributor pakaian dalam*, *supplier pakaian dalam wanita*, *supplier celana dalam wanita* dan pencarian relevan lainnya sebagai variasi alami.
- **Cluster Supplier Kaos Kaki:** `supplier kaos kaki` sebagai keyword tema; *grosir kaos kaki*, *distributor kaos kaki*, *supplier kaos kaki murah* sebagai variasi alami.
- **Cluster Geografis:** frasa Surabaya hanya pada konteks lokasi/jangkauan bisnis yang benar dan telah dikonfirmasi.
- **Cluster Reseller:** *supplier untuk reseller*, *agen*, dan *kulakan* digunakan pada FAQ/konten yang benar-benar relevan, bukan pengulangan mekanis.

**Landasan riset:** file Google Keyword Planner sebelumnya (53 kandidat, Nov 2025–Okt 2026) + OpenSEO Indonesia (18 Nov 2026). Estimasi OpenSEO: supplier kaos kaki 110/bln; supplier pakaian dalam 20/bln; grosir kaos kaki 1.600/bln; grosir pakaian dalam 320/bln; distributor kaos kaki 260/bln; distributor pakaian dalam 110/bln. Data ini estimasi pencarian, bukan impresi/klik aktual atau jaminan ranking. Angka sumber tidak dijumlah atau dicampur dengan volume file Google Planner. Search Console sudah terhubung di OpenSEO namun pengambilan query/page saat riset belum mengembalikan baris; data aktual wajib diperiksa lagi untuk audit overlap dan baseline sebelum rilis; URL MVP telah ditetapkan pemilik.

### 4.2 Sitemap/URL rencana

| URL | Peran | Topik utama |
|---|---|---|
| `/supplier-pakaian-dalam/` | **URL final landing page MVP** | Supplier pakaian dalam untuk reseller, agen dan toko grosir; MOQ 1 lusin, permintaan katalog via WA |
| `/pakaian-dalam/` | Halaman kategori existing | Katalog/kategori pakaian dalam; pertahankan peran halaman sesuai audit |
| `/kaos-kaki/` | Halaman kategori existing | Supplier/grosir/distributor kaos kaki sebagai cluster terpisah |
| `/grosir-pakaian-dalam/` dan URL sejenis | Existing, audit diperlukan | Periksa niat halaman, index/canonical dan overlap |

Tidak membuat hub `/supplier/` pada MVP atau mengganti URL lama. Landing page baru menyasar intent pemasok B2B/katalog via WA; halaman kategori existing mempertahankan fungsi katalog/navigasi. Antigravity wajib mengaudit kanibalisasi dengan GSC, konten, internal link, canonical dan Rank Math sebelum publikasi; usulkan diferensiasi konten bila overlap. Jangan memasang canonical silang atau redirect tanpa audit dan persetujuan. URL final yang disetujui bukan bukti bahwa URL telah dibuat atau live.

### 4.3 Aturan SEO teknis

- Gunakan **Rank Math sebagai sumber metadata utama**, kecuali audit membuktikan perlu pengecualian khusus halaman. Hindari dua output `<title>`, meta description, canonical, robots, OG, dan JSON-LD yang saling bertabrakan.
- Satu H1 jelas, heading H2/H3 logis, isi teks bisnis yang benar dan menjawab pertanyaan pembeli, HTML utama dirender server-side.
- Canonical self-referencing pada URL final yang indexable; staging harus `noindex` dan dibatasi aksesnya. Jangan tidak sengaja memberi `noindex` untuk halaman live lain.
- Structured data hanya klaim valid dan konten terlihat yang relevan (`Organization`/`WebPage`/`BreadcrumbList`, katalog produk bila memang sesuai); hindari rating/review fiktif dan janji rich results FAQ.
- Internal link ke kategori existing; sitemap Rank Math memuat URL setelah go-live; pantau URL Inspection, Performance, Page Indexing di GSC.
- Optimalkan mobile performance, gambar WebP/AVIF, ukuran eksplisit, alt text deskriptif, LCP/CLS/INP, kontras, navigasi keyboard.

### 4.4 SEO copy MVP (draft implementasi)

| Elemen | Draft |
|---|---|
| Focus keyword Rank Math | supplier pakaian dalam |
| Keyword sekunder | grosir pakaian dalam, distributor pakaian dalam, kulakan pakaian dalam, supplier pakaian dalam wanita, supplier celana dalam, grosir bra, agen pakaian dalam |
| SEO title | Supplier Pakaian Dalam Grosir \| Citra Grosir |
| H1 | Supplier Pakaian Dalam untuk Reseller & Toko Grosir |
| Meta description | Supplier pakaian dalam untuk reseller dan toko grosir. Kulakan mulai 1 lusin, pilihan bra, celana dalam dan produk pelengkap. Minta katalog via WhatsApp. |
| Canonical | https://citragrosir.com/supplier-pakaian-dalam/ |
| CTA | Minta Katalog Grosir |

Keyword kaos kaki digunakan secara natural pada kartu kategori terkait dan internal link menuju `/kaos-kaki/`, bukan sebagai H1/landing target yang sama. Keyword geografis Surabaya dan klaim nasional hanya digunakan jika alamat/wilayah layanan terverifikasi. Tidak menjadikan skor Rank Math sebagai KPI ranking atau mengulang kata kunci secara mekanis. Draft ini tidak mengubah metadata website saat ini.

### 4.5 AEO dan GEO (Answer Engine Optimization dan Generative Engine Optimization)

- Jawaban singkat dan langsung untuk pertanyaan nyata buyer: minimum order, kategori, cara memperoleh katalog, cara pemesanan, pengiriman dan lokasi bisnis; isi berdasarkan fakta yang disetujui. FAQ dalam HTML yang dapat dirayapi, bukan hanya data JSON-LD tersembunyi.
- Identitas perusahaan konsisten: nama, profil, kontak, lokasi dan kategori yang terverifikasi. Tautkan sumber resmi atau bukti bisnis yang berizin; jangan membuat klaim otoritas atau testimoni tanpa bukti.
- Data terstruktur selaras konten terlihat dan Rank Math. `FAQPage` hanya bila sesuai ketentuan dan diperlukan; tidak menjanjikan rich result atau rekomendasi AI. `llms.txt` di luar MVP; tidak dijadikan prasyarat SEO atau ranking.
- Gunakan judul, tabel kategori dan penjelasan yang mudah dikutip dan dipahami secara mandiri. Tidak ada target jumlah kemunculan di AI atau jaminan peringkat; ukur berdasarkan hasil yang benar-benar dapat diobservasi.  

## 5. Struktur landing page & copy

Mengikuti urutan aktual `wordpress/kk-grosir/templates/landing.php` pada repo KK v0.2.5, bukan urutan lama PRD KK yang masih menyertakan footer. Sepuluh section disediakan dalam rancangan; statistik dan testimoni hanya tampil publik bila data Citra disetujui. Tanpa footer pemasaran terpisah; akses kebijakan privasi dan pengaturan consent diletakkan di Final CTA.

| Urutan | Section | Persyaratan Citra Grosir |
|---|---|---|
| 1 | Custom Header | Logo Citra Grosir, anchor Produk Grosir, Keunggulan, Tentang Kami, FAQ; CTA Minta Katalog Grosir. Mobile logo + CTA ringkas. |
| 2 | Hero | Badge Supplier & Distributor Pakaian Dalam; H1 Bab 4.4; informasi mulai 1 lusin; foto asli; CTA WA; badge MOQ 12 pcs desktop. Mobile mengutamakan H1, intro dan CTA; ikuti penghematan ruang repo. |
| 3 | Company Statistics | Pakai format tiga angka dari KK, bukan nilainya. Jika belum ada angka bisnis yang valid, sembunyikan section publik; jangan mengarang statistik. |
| 4 | USP | Empat kartu mengikuti KK: Kualitas Premium, Harga Grosir, Kargo Termurah, Layanan CS; lihat aturan bukti di bawah. |
| 5 | Produk Grosir | Lima kartu sesuai repo: Bra Wanita, Celana Dalam Pria, Celana Dalam Wanita, Kaos Kaki, Handuk; grid desktop, carousel scroll-snap mobile, foto kategori asli. Pakaian dalam urutan pertama. |
| 6 | Tentang Kami | Profil Citra Grosir, visi/misi bila telah diverifikasi, foto gudang/toko asli, informasi lokasi yang benar. Tidak menyalin profil CV Kasih Karunia. |
| 7 | Cara Pemesanan | Empat langkah mengikuti repo: Minta Katalog Grosir → Pilih Produk → Konfirmasi Pesanan → Pengiriman Barang. |
| 8 | Testimoni Mitra | Grid desktop/carousel mobile. Hanya testimoni asli dan izin publikasi; placeholder staging tidak tampil publik. |
| 9 | FAQ | Accordion accessible. Jawab MOQ, kategori, reseller/agen, katalog/harga, lokasi, pengiriman dan cara order secara faktual. |
| 10 | Final CTA | Siap Kulakan untuk Usaha Anda? CTA Minta Katalog Grosir; pengaturan privasi dan tautan policy sesuai audit. |

### 5.1 Draft hero

- Eyebrow: **SUPPLIER & DISTRIBUTOR PAKAIAN DALAM**
- H1: **Supplier Pakaian Dalam untuk Reseller & Toko Grosir**
- Supporting headline: **Kulakan Grosir Mulai 1 Lusin!**
- Intro: Citra Grosir menyediakan pilihan pakaian dalam untuk kebutuhan stok reseller, agen, dan pemilik toko. Temukan bra wanita, celana dalam pria dan wanita, serta produk pelengkap kaos kaki dan handuk. Minta katalog dan informasi harga grosir melalui tim CS kami.
- CTA: **Minta Katalog Grosir**
- Supporting text pengiriman disesuaikan wilayah layanan yang telah diverifikasi.

### 5.2 USP dan bukti

| USP acuan KK | Draft copy yang lebih aman untuk Citra | Gate bukti |
|---|---|---|
| Kualitas Premium | Pilihan Produk — pilihan pakaian dalam untuk kebutuhan stok toko Anda. | Klaim premium/katun organik perlu bukti spesifikasi produk. |
| Harga Grosir | Harga Grosir — kulakan mulai 1 lusin, minta informasi harga kepada CS. | Jangan mengklaim tangan pertama/langsung pabrik tanpa bukti. |
| Kargo Termurah | Pilihan Pengiriman — konsultasikan opsi pengiriman sesuai tujuan dan volume pesanan. | Jangan menyebut termurah atau jaminan ongkir tanpa data pembanding. |
| Layanan CS | Layanan CS — tim membantu permintaan katalog dan informasi pemesanan grosir. | Jadwal layanan setiap hari harus dikonfirmasi. |

Default empat tema USP diwarisi dari repo; gunakan judul/copy netral di atas sampai klaim spesifik disetujui. Foto, logo, warna dan tipografi menggunakan identitas Citra yang disetujui; palet KK bukan palet final Citra. Merek produk individual belum ditetapkan repo; jangan memasukkan logo merek hanya berdasarkan dugaan. Tidak menampilkan harga lengkap/SKU/cart/checkout/form kualifikasi, mengikuti repo KK. CS dapat memberikan katalog serta rincian syarat melalui WhatsApp.

### 5.3 FAQ minimum

- Berapa minimum pembelian? Mulai 1 lusin (12 pcs); detail mix produk dikonfirmasi CS.
- Produk apa saja yang tersedia? Lima kategori acuan di atas, hanya sesuai stok terverifikasi.
- Apakah melayani reseller, agen dan pemilik toko? Ya, merupakan sasaran layanan B2B landing page.
- Bagaimana memperoleh katalog dan harga? Klik Minta Katalog Grosir untuk meminta informasi melalui WA CS.
- Bagaimana proses pemesanan? Empat langkah pada section Cara Pemesanan.
- Di mana lokasi usaha dan wilayah pengiriman? Isi berdasarkan alamat dan SOP resmi Citra, jangan menyalin fakta KK.

Desain clean, profesional, whitespace cukup, mobile-first. Sticky CTA tidak menutupi consent, dialog, FAQ atau akhir halaman. Konten supplier/grosir/distributor natural, bukan keyword stuffing. Seluruh draft copy dan aset perlu review sebelum rilis.

## 6. WordPress — arsitektur implementasi

**Keputusan teknis usulan:** membangun plugin baru bernama sementara `Citra Grosir Supplier Landing & WA Handoff`, shortcode misalnya `[cg_supplier]`, CSS namespace `.cgs-*`, API namespace `citra-handoff/v1`, opsi dan tabel `cgs_*`. Nama ini tidak boleh berbenturan dengan komponen KK `kkg_*` bila kedua plugin suatu saat berada dalam satu instalasi.

- WordPress existing: hanya **WordPress + Rank Math/PRO + PixelYourSite** yang terlihat pasti dari screenshot; versi PHP/MySQL, tema/page builder, consent/CMP, cache, dan konfigurasi tracking wajib diperiksa read-only.
- Admin dapat memasang plugin ZIP jika hak aksesnya mencakup `install_plugins`; jika tidak, perlu bantuan admin/server. Penggunaan plugin tidak mensyaratkan akses hosting untuk sebagian konfigurasi, tetapi migrasi/backup tetap butuh rencana pemulihan oleh admin teknis.
- Shortcode atau template PHP SSR khusus halaman target. CSS/JS hanya di-*enqueue* pada halaman target. Tidak mengubah `functions.php`, global Rank Math, atau WP core.
- **Mode:** `off` (default), `staging` (admin-only, noindex), `active` (hanya jika seluruh release blocker disetujui). Dalam mode gagal, CTA harus tetap aman dan informasi setup tidak tampil kepada pengunjung.
- **Menu admin:** mode, page ID/slug, WA CS, template pesan, aset logo/hero/kategori, klaim, consent status, health API, aktivitas handoff non-sensitif, retensi, rotasi token, checklist go-live.
- **Secret dari WP Admin (alternatif untuk akses tanpa hosting):** mekanisme kandidat membuat secret acak kriptografis minimal 32 byte, **tampilkan sekali**, simpan hanya hash/verifier di WordPress, dan admin dapat melakukan rotasi/revokasi; Google Apps Script menyimpan nilai aslinya dalam Script Properties. Perlu security review karena ini desain baru, tidak tersedia sebagai fitur jadi dalam repo KK. Jika kontrol keamanan hosting tidak memadai, gunakan mekanisme config server dengan bantuan admin hosting.

## 7. WA Handoff: aturan fungsional

### 7.1 Customer journey

1. Pengunjung dari Google organic, iklan, direct, atau referral membuka landing page.
2. Pengunjung menekan **Minta Katalog Grosir** pada header/hero/category/sticky/final CTA.
3. JavaScript mencoba `POST` ke REST API server. Server memvalidasi request, izin, dan status, lalu membuat/memakai ulang reference code.
4. Plugin mencatat **event handoff attempted** dan timestamp, lalu mengembalikan `wa_url` aman menuju nomor CS resmi.
5. Browser menuju WhatsApp. Jika API gagal/timeout, navigasi fallback tetap membuka WhatsApp **tanpa kode**, bukan kode fiktif.
6. CS melihat pesan pembuka, melakukan percakapan, menilai kualitas lead, dan mencatat transaksi jika pembayaran telah diterima.
7. Apps Script menyinkronkan log ke Sheets; pembayaran LUNAS direkonsiliasi dengan kode/Click ID yang valid sebelum Purchase offline dinyatakan eligible.

### 7.2 Reference Code (format disepakati)

- **Format final:** `CG-GA{YY}{NNNN}` (contoh `CG-GA260001`). Validasi pola ketat `^CG-GA\d{2}(?!0000)\d{4}$`; jangan gunakan prefix KK maupun CG-LD. Semua kanal boleh memperoleh kode, bukan bukti sumber iklan.
- `YY` = kalender **Asia/Jakarta**, `NNNN` = urutan `0001`–`9999` per tahun; alokasi **server-side**, UNIQUE, transaksi atomik dan DB lock; setelah limit habis, fail safely dengan WA tanpa kode dan alert admin.
- Reuse **24 jam** dari penerbitan pertama pada browser yang bisa dikenali secara sah; masa berlaku tidak diperpanjang saat klik ulang. Retry idempotent. Setiap upaya klik yang benar-benar diproses menghasilkan event terpisah, tidak membuat kode baru secara tidak perlu.
- Riwayat Click ID disimpan per event, bukan hanya menimpa satu nilai terakhir. Click ID baru setelah order dibayar tidak boleh diatribusikan retroaktif ke Purchase lama. Kode ref yang memakai prefix GA bukan bukti asal Google Ads; ref dapat terbit untuk trafik apa pun. Tidak adanya Click ID berarti tidak ada atribusi iklan yang dapat dibuktikan melalui mekanisme ini, bukan bukti bahwa trafik pasti organik atau non-iklan.
- Jangan memasukkan `gclid`/`gbraid`/`wbraid`, token browser, secret, nomor pembeli, atau data sensitif lain dalam pesan WA, URL publik, atau log umum.
- Pembeli tanpa izin tracking opsional **tetap bisa meminta katalog**. Penyimpanan token/Click ID dan kanal non-esensial menunggu hasil audit kebijakan privasi.

**Template pesan WA (adaptasi repo):**

> Halo CS Citra Grosir, saya ingin meminta katalog dan informasi harga supplier pakaian dalam serta kaos kaki untuk kebutuhan toko/reseller saya.  
> {reference}  
> Terima kasih.

Placeholder `{reference}` diganti server menjadi `Kode Referensi: CG-GA260001` (contoh); ketika fallback, hapus seluruh baris placeholder. Tujuan WhatsApp resmi tunggal: `6281232342785` (+62 812-3234-2785).

## 8. Kontrak REST API (usulan v1, bukan endpoint yang sudah berjalan)

| Endpoint | Fungsi | Hak akses |
|---|---|---|
| `POST /wp-json/citra-handoff/v1/handoff` | Menerbitkan/reuse kode, mencatat event, mengembalikan WA URL | Publik tervalidasi dan rate-limited |
| `GET /wp-json/citra-handoff/v1/handoffs` | Snapshot perubahan untuk Google Sheets dengan incremental cursor | Bearer secret privat |
| `POST /wp-json/citra-handoff/v1/reconcile` | Pencocokan histori Click ID **as-of paid_at** untuk banyak order | Bearer secret privat |

**Request publik, enam field whitelist:** `request_id`, `token` (opsional sesuai izin), `cta_context`, `landing_path`, `consent`, `click` (opsional `gclid/gbraid/wbraid`); semua divalidasi. `landing_path` wajib `/supplier-pakaian-dalam/` pada MVP; konteks mengikuti whitelist repo (`header`, `hero`, `category`, `sticky`, `final_cta`, `footer` untuk kompatibilitas; footer tidak dirender pada MVP). Jangan menerima `reference_code`, nomor tujuan, nilai pembelian, atau status Purchase dari browser.

**Response sukses:** `{ reference_code, expires_at, wa_url }`. Tidak pernah mengembalikan Click ID/token/secret. Semua endpoint mengirim `Cache-Control: private, no-store`; HTTPS wajib; validasi origin dan content type; rate limit per instalasi; jangan menganggap Origin/nonce publik sebagai autentikasi yang cukup. Endpoint privat dibatasi bearer secret kuat, query limit, pagination, dan pemantauan error.

**Kontrak sinkronisasi (adaptasi `docs/API_CONTRACT.md`):** `after_change_id` integer nonnegatif, `limit` 1–100 (default 100). Setiap item mengembalikan `change_id` (ID event), `id` (ID registry stabil), `reference_code`, Click ID yang boleh diproses, `created_at`, `handoff_at` (ISO UTC), `landing_page`, `wa_context`. Respons batch berisi `success`, `data`, `last_change_id`, `has_more`. Cursor monotonik; 410 untuk cursor kedaluwarsa memerlukan review admin sebelum reset. Path aktual harus disimpan per event dan berasal dari allowlist halaman yang disetujui, bukan hardcode `/grosir/` KK.

**Kontrak rekonsiliasi:** batch maksimal 100 pembelian dengan `key` = nomor baris Closing, `reference_code`, `paid_at` ISO UTC valid (tidak di masa depan). Status per item: `matched` (ID event/registry, Click ID dan waktu diamati), `no_eligible_click` (kode ada, tanpa klik eligible sebelum/saat pembayaran), `not_found` (kode tidak ditemukan/retensi berakhir). Validasi kronologi di server dan Sheets. Semua status bukan bukti upload diterima Google Ads.

**Batas default kandidat dari repo:** public body maksimal 8.192 byte; reconcile 32.768 byte; rate 30 request/menit/IP untuk endpoint publik dan 120 untuk privat; timeout frontend 2,5 detik. Sesuaikan hanya setelah QA beban/proxy, dengan batas global untuk abuse. Staging publik admin-only; mode active yang kehilangan blocker harus menutup layanan pencatatan, bukan menerbitkan kode tanpa kontrol. CTA biasa tetap berfungsi jika halaman live tetap tersedia. Secret/token dan respons privat tidak dicache. Cookie/token expiry, retry idempotent, cek URL WA sesuai allowlist nomor resmi di frontend.

**Kegagalan:** 400 input invalid, 403 aturan transport/akses, 401 privat unauthorized, 429 rate limit, 503 mode off/server/DB, 410 cursor terhapus akibat retensi. Frontend fallback WA tanpa kode. Seluruh respons tidak boleh bocorkan data pengunjung.

## 9. Skema data WordPress & keamanan

Gunakan `$wpdb->prefix` aktual dan tabel terisolasi: `{prefix}cgs_references`, `{prefix}cgs_events`, `{prefix}cgs_sequences`, `{prefix}cgs_limits`; InnoDB/transaction atau strategi setara diuji di hosting. Nama kolom bersifat usulan tetapi prinsip berikut wajib:

- **References:** ID stabil, `reference_code UNIQUE`, token hash opsional, `issued_at_utc`, `expires_at_utc`, `updated_at_utc`.
- **Events:** event ID/change cursor monotonik, reference ID, request hash UNIQUE untuk idempotency, `cta_context`, path landing, timestamp handoff UTC, `click_observed_at_utc`, Click ID hanya jika boleh diproses, snapshot consent dan status attempt.
- **Sequences:** year (WIB) unik dan nomor terpakai; tidak direset saat cleanup.
- **Limits:** bucket rate limit dengan TTL; tidak menyimpan identitas IP mentah lebih lama dari yang diperlukan.
- Server membuat kode dengan transaksi yang aman terhadap klik paralel; kegagalan DB harus rollback tanpa duplikasi.
- Data pelanggan tidak boleh ditaruh pada HTML cache umum, log web, atau output REST publik.
- Retensi rancangan mengikuti KK: token reuse 24 jam, browser Click ID maksimal 90 hari dan data atribusi WP maksimal 180 hari. Cleanup harus dinonaktifkan sampai privacy/retention review disetujui. Terapkan penghapusan dari WordPress, Sheets dan turunan sesuai SOP; sequence tidak direset.

## 10. Google Sheets & Apps Script

**Tiru alur repo KK, bukan data atau tokennya.** Siapkan workbook *baru* untuk Citra dengan enam tab urutan tetap:

| Tab | Penanggung jawab dan fungsi |
|---|---|
| **Upload** | Data Purchase *prepared* untuk pemeriksaan manual, bukan pengiriman live otomatis |
| **Closing** | CS: kode ref, tanggal/jam bayar, nilai order, nomor WA opsional, Baru/Repeat, catatan, Order ID unik, status LUNAS/Belum Lunas |
| **Klik WA** | Sistem: satu baris ringkasan per reference code; Click IDs, waktu, path, CTA, registry ID |
| **Panduan** | SOP pengisian, repeat order, pembatalan/refund, privacy, diagnostik |
| **Ringkasan** | Ringkasan registry/handoff yang benar-benar tersedia vs Purchase, nilai pembayaran dan kualitas data; lead/QL hanya jika ledger tersedia |
| **Pengaturan** | Timezone, nama konversi, mata uang, dan aturan impor **setelah** verifikasi |

- Google Sheets **native**, timezone `Asia/Jakarta` untuk tampilan; waktu server disimpan UTC dan dikonversi dengan benar.
- Apps Script menerima endpoint URL, secret, Spreadsheet ID, cursor lewat Script Properties (tidak di-hardcode dalam repo atau sheet terbuka).
- Trigger sync **15 menit** mengikuti KK; upsert berdasarkan ID registry stabil, cursor commit hanya setelah penulisan berhasil, retry idempotent, paginasi dan LockService.
- **Closing:** satu baris per order LUNAS, termasuk repeat order. `Order ID` unik; satu reference code dapat terkait beberapa Order ID. Refund mengubah status menurut SOP, tidak menghapus histori tanpa audit.
- **Reconcile:** pilih *last eligible click* yang diamati server **tidak sesudah** waktu pembayaran. Jika tiada Click ID/consent/kode, Purchase tetap tercatat sebagai transaksi bisnis, tetapi tidak otomatis eligible untuk impor Ads.
- Validasi formula injection, duplikat Order ID, tanggal/jam Date asli, nilai >0, perubahan snapshot, dan data >500/5.000 baris.
- Import Google Ads tetap nonaktif sampai conversion window/eligibility benar-benar dikonfirmasi tim Ads dan pemilik memberi persetujuan terpisah.

### 10.1 Kontrak kolom baseline (pertahankan format repo sampai persetujuan perubahan)

| Tab | Kolom | Ketentuan |
|---|---|---|
| Klik WA | A–H: Kode Ref, GCLID, GBRAID, WBRAID, Waktu Klik (WIB), Halaman Landing, Catatan, (bantu) Lead ID | Otomatis; satu baris per registry. Waktu adalah observasi server yang diketahui, bukan otomatis timestamp klik iklan asli. Judul kolom lama dipertahankan dengan penjelasan di Panduan. |
| Closing | A–G: Kode Ref, Tanggal Closing, Jam Closing, Nilai Order (IDR), Nomor WA Pembeli, Jenis Pembeli, Catatan; H–I: Status Pelacakan, Peringatan Duplikat; J–K: Order ID, Status Pembayaran; L: Status Closing | CS hanya A:G dan J:K. Nomor WA opsional internal; tidak dikirim ke Upload. Tanggal/jam = waktu pembayaran terverifikasi; baris belum lunas boleh tercatat tetapi tidak dihitung Purchase. |
| Upload | A–P: Siap Upload, Alasan Belum Siap, GCLID, GBRAID, WBRAID, Nama Konversi, Waktu Konversi, Nilai Konversi, Mata Uang, Order ID, Jenis Pembeli, 5 kolom bantu | Otomatis, *fail closed* jika data berubah, rekonsiliasi gagal/tidak selesai, atau aturan impor belum diverifikasi. Bukan file ekspor siap impor tanpa mapping final. |

### 10.2 Pencatatan qualified lead — adaptasi operasional, bukan fitur existing KK

Repo KK menetapkan pencatatan handoff dan Closing manual CS, tetapi **tidak menyediakan ledger chat/qualified lead tersendiri**. Karena tujuan Citra adalah pelanggan baru, gunakan usulan SOP manual berikut, tanpa menambah tab ketujuh pada workbook enam tab atau membangun CRM baru:

- CS mencatat chat masuk yang benar-benar diterima pada ledger CS internal yang telah disetujui. Reference Code dari pesan dicatat bila tersedia; jika tidak ada kode, lead masih bisa dicatat tanpa mengarang atribusi.
- Data minimum usulan: Lead ID internal, kode ref opsional, waktu chat, identitas pembeli/toko internal yang sah, tipe pembeli, kategori kebutuhan, kesiapan MOQ, wilayah layanan, status, alasan disqualify, tindak lanjut; akses hanya tim yang berwenang. Jangan menaruh data kontak dalam URL, Upload, atau event browser.
- Status usulan: Chat Valid → Qualified / Tidak Qualified → Penawaran → Order Dikonfirmasi → Order Pertama Lunas / Repeat Lunas. Qualified bila kontak valid, benar-benar pembeli B2B, kebutuhan kategori nyata, bersedia MOQ 1 lusin dan wilayah terlayani. CS, bukan klik WA, menetapkan status. Chat spam/satuan tidak dianggap qualified.
- Satu lead/toko dibedakan dari beberapa kode/browser; deduplikasi berdasar identitas bisnis internal yang disahkan CS. Satu Order ID unik per pembayaran; kode dapat dipakai beberapa order. Label pelanggan baru harus ditentukan dari histori pembelian yang tersedia, bukan hanya prefix kode atau chat pertama.
- Gunakan Closing seperti repo untuk order; tidak memasukkan chat belum membeli sebagai Purchase. KPI QL, QLR, first paid buyers hanya dilaporkan dari ledger yang nyata; bila ledger belum ada, tandai belum terukur dan minta persetujuan mekanisme penyimpanan. Tidak menambahkan tab baru diam-diam atau mengirim QL sebagai Purchase Ads.

SOP ini adalah rancangan Citra berdasarkan skill GAds dan pola CS KK, bukan fitur yang sudah ada pada repo. Format/fasilitas ledger dan hak akses final perlu review Antigravity/CS sebelum aktivasi pengukuran QL. 

**Operasi:** siapkan menu diagnostik, sync/retry, instal/stop trigger. Properties kandidat: `CG_SYNC_API_URL`, `CG_SYNC_API_SECRET`, `CG_SPREADSHEET_ID`, `CG_LAST_CHANGE_ID` (0 pada workbook baru), `CG_IMPORT_RULES_VERIFIED` (false). Jangan hardcode credential asli. Sinkronisasi harus commit sesudah flush, menjaga snapshot dan histori Closing, menolak duplikat, serta membatalkan readiness lama jika data berubah. Aturan refund: catat koreksi dengan jejak audit; bila Purchase sudah terimpor, prosedur conversion adjustment berada di proyek Google Ads yang terpisah.

## 11. Tracking, privacy & consent

1. **Audit lebih dahulu** Rank Math, PixelYourSite, GA4/GTM, cookies, CMP dan kebijakan privasi untuk menghindari tag/event ganda. Screenshot WordPress membuktikan Rank Math dan PixelYourSite aktif; belum membuktikan tag/consent tertentu sudah benar.
2. Rancang measurement plan yang membedakan `wa_handoff_attempt`, `qualified_lead` dan `purchase_offline`; hanya handoff berasal dari browser CTA. QL dan Purchase harus berasal dari konfirmasi CS dan ledger pembayaran. Pengiriman event ke GA4/Ads merupakan keputusan integrasi tersendiri setelah audit; jangan otomatis mengirim Purchase saat CTA ditekan atau event offline dari browser. Nama dan mekanisme event diselaraskan dengan PixelYourSite/GA4 existing sebelum dipasang. Klik WA adalah micro-conversion, bukan target akuisisi akhir.
3. Sumber kanal (organic/paid/direct/referral), UTM, atau Click ID hanya disimpan dan dipakai sesuai tujuan/persetujuan yang telah direview; tidak ada fingerprinting tersembunyi.
4. Consent harus memiliki penolakan opsional yang mudah dan pengaturan ulang. Jika CMP existing kompatibel, **integrasikan**; jangan menambahkan dua banner berbeda. Tanpa izin optional, fungsi katalog/WA tetap berjalan dengan pemrosesan seminimal mungkin.
5. Kebijakan retensi mengikuti rancangan KK: token anonim maksimal 24 jam, Click ID browser maksimal 90 hari hanya dengan izin, data atribusi WP maksimal 180 hari; masa simpan consent, Closing dan ledger CS mengikuti review kebijakan. Retensi bukan conversion window Google Ads; cleanup hanya setelah persetujuan. Lakukan penghapusan terverifikasi lintas WordPress dan Sheets tanpa memakai ulang sequence.
6. Default `mode = off`, `consent_mode = disabled`; Basic Consent Mode menjadi acuan, bukan bukti konfigurasi live. Setelah audit pilih `external` bila CMP existing kompatibel, atau `standalone` bila tidak; adapter eksplisit, default denied untuk penyimpanan/pengukuran iklan opsional, tidak memuat tag Google/Meta baru. Pilihan Tolak Opsional / Atur Pilihan / Terima Semua serta buka ulang pengaturan privasi. Revokasi menghentikan pengumpulan baru dan membersihkan storage terkait; penanganan riwayat mengikuti SOP sah. Jangan aktifkan consent atau retensi hanya karena angka default mengikuti repo. 

## 12. Non-functional requirements

- Kompatibel dengan PHP/WordPress/MySQL versi aktual **setelah** audit staging, plugin aman untuk halaman lain, tidak mengubah tampilan WooCommerce atau plugin SEO.
- Desktop/tablet/mobile 320px ke atas; CTA tidak tertutup sticky UI/consent, keyboard accessible, focus terlihat, FAQ dan carousel tetap usable tanpa mouse.
- HTML inti tersedia tanpa JS; JS terbatas pada handoff, consent adapter, dan interaksi; optimasi ukuran asset serta cache publik yang aman.
- REST no-store dan HTTPS; validasi input, output escape, rate limiting, auth kuat, rotasi secret, dan migrasi idempotent.
- Tidak memublikasikan staging ke mesin pencari. Ada backup, rollback mode-off, health log admin, serta prosedur mengamankan data closing saat rilis dibatalkan.

## 13. Acceptance criteria / test cases

### 13.1 UI, SEO, dan WordPress

1. Landing page pada `/supplier-pakaian-dalam/` menampilkan urutan section yang disetujui dan CTA “Minta Katalog Grosir”.
2. H1 menekankan supplier; variasi grosir/distributor muncul natural pada konten, title, FAQ, dan link relevan.
3. Hanya kategori/aset/logo Citra yang telah disetujui tampil; tidak ada salinan nama, logo, CS, atau angka KK.
4. MOQ mulai 1 lusin (12 pcs) tampil jelas; klaim pabrik, harga, pengiriman, testimoni, alamat dan statistik yang belum diverifikasi tidak tampil publik.
5. Semua CTA menuju nomor WA Citra `6281232342785` yang ditetapkan pemilik; uji link sebelum rilis.
6. Header/asset/stylesheet plugin hanya memengaruhi halaman yang dituju, bukan halaman WordPress lain.
7. Rank Math dan plugin tidak menghasilkan metadata atau structured data duplikat untuk URL target.
8. Staging admin-only dan `noindex`, terpisah dari URL live; mode active memenuhi canonical/index/sitemap yang benar. Tidak ada metadata global atau status 503 yang merusak URL organik live.
9. FAQ keyboard-friendly; desktop dan mobile 320/375/390/768/1440px lolos screenshot dan tes visual.
10. Citra sitemap/URL Inspection/Search Console diperiksa sesudah publikasi tanpa menduplikasi halaman supplier existing.

### 13.2 WA Handoff & attribution

11. Klik CTA pada `/supplier-pakaian-dalam/` berhasil membuat kode referensi `CG-GA{YY}{NNNN}` (contoh `CG-GA260001`), hanya di server.
12. Dua request paralel tidak menerima kode yang sama; sequence unik tahunan sesuai WIB.
13. Klik ulang yang memenuhi syarat dalam 24 jam menggunakan kode yang sama; setiap handoff valid dicatat terpisah.
14. Retry request idempotent; double click cepat tidak menerbitkan duplikat.
15. Setelah expiry, kode baru diterbitkan tanpa memperpanjang kode lama.
16. Click ID yang baru setelah pembayaran tidak boleh dipakai untuk Purchase sebelumnya.
17. Jika Click ID tidak ada atau izin optional ditolak, fungsi WA tetap berjalan tanpa menyimpan data iklan yang dilarang.
18. Jika API gagal, timeout, mode off, rate limit atau kapasitas habis, fallback WA tanpa kode berfungsi selama CTA ditampilkan dan nomor CS telah dikonfigurasi; mode off mengembalikan template lama sesuai rollback.
19. Endpoint publik tak bisa menerima `reference_code`, nomor WA tujuan, status Purchase, atau transaksi dari browser.
20. Secret API, token browser, dan Click ID tidak muncul di pesan WhatsApp atau respons publik.

### 13.3 Google Sheets & transaksi

21. Enam tab workbook tetap urut dan tersedia; bukan salinan berisi data KK.
22. Sync menghasilkan satu baris `Klik WA` per reference code dan meng-*upsert* perubahan tanpa duplikat.
23. Cursor sync maju hanya setelah penulisan benar-benar berhasil; gagal/retry aman.
24. Tanggal/jam pembayaran valid, timezone konsisten, dan nilai order positif.
25. Status **Belum Lunas** tidak dihitung sebagai Purchase bisnis.
26. Dua Order ID unik dengan satu reference code menghasilkan dua transaksi bisnis jika keduanya LUNAS.
27. Order ID duplikat tidak menghasilkan Purchase ganda.
28. LUNAS tanpa kode/Click ID tetap terhitung sebagai Purchase bisnis, bukan konversi Ads teratribusi.
29. Rekonsiliasi historis memakai klik eligible terakhir sebelum/saat pembayaran, bukan snapshot klik terbaru.
30. Refund/pembatalan tidak menghapus jejak audit dan memperbarui kesiapan Upload.
31. Data melebihi jumlah baris template awal tidak berhenti diproses diam-diam.
32. Tab Upload tidak otomatis mengirim konversi ke Google Ads live; SOP CS membedakan chat valid, QL dan pembeli baru dari handoff serta Purchase; jika ledger belum disetujui, KPI QL ditandai belum terukur.

### 13.4 Keamanan, privasi & operasional

33. Audit privacy, cache, CMP, PixelYourSite, Rank Math, dan tag existing terdokumentasi.
34. Penolakan consent opsional tidak menghalangi katalog/WA.
35. Bearer secret bisa diterbitkan, dirotasi, dan dicabut dari admin **jika** mekanisme WP-admin-only telah lulus review keamanan.
36. Endpoint privat tanpa otorisasi ditolak, dan secret tidak terekspos di browser atau log.
37. Retensi, cleanup, dan penghapusan data dapat diuji tanpa memakai ulang reference number.
38. QA WordPress staging, Google Sheets native, perangkat nyata, dan kegagalan jaringan lulus dengan bukti.
39. Backup, recovery, prosedur disable/rollback, serta SOP admin/CS tersedia dan pernah diuji.
40. Go-live memerlukan persetujuan eksplisit pemilik bisnis; aktivasi Google Ads live di luar scope.

## 14. Roadmap pelaksanaan dan *release gates* — Google Antigravity

Bagian ini merupakan **instruksi spesifikasi untuk Antigravity setelah PRD disetujui**, bukan perintah eksekusi kepada ChatGPT. Saat ini hanya dokumen yang disusun. Tiap fase memerlukan bukti, pencatatan keputusan dan persetujuan bila mengubah kondisi live. Antigravity wajib memulai dari audit read-only; bila staging/backup tidak tersedia, lanjutkan hanya desain/pekerjaan lokal yang diotorisasi.

| Fase | Pekerjaan | Deliverable / gate |
|---|---|---|
| **0. Audit read-only** | Inventaris URL existing, Rank Math, PHP/DB, tema, PixelYourSite, CMP, GSC, backup dan aset | Laporan audit + validasi URL final dan diferensiasi intent, copy valid |
| **1. SEO & UX** | Keyword clustering, content brief, sitemap internal, wireframe, copy, gambar | Draft final dan approval brand/business |
| **2. Plugin staging** | SSR template, CSS/JS scoped, admin settings, mode off/staging, metadata terintegrasi | ZIP kandidat + preview desktop/mobile |
| **3. WA Handoff backend** | Registry, sequence, events, API, consent, fail-open, secret management | API contract + test concurrency & privacy |
| **4. Sheets & Apps Script** | Workbook Citra 6 tab, sync upsert, closing, reconcile, QA native Sheets | Workbook + Code.gs + pengujian repeat/refund |
| **5. QA end-to-end** | Klik CTA → kode → WA → Sheets → Closing LUNAS → prepared Purchase | Bukti QA, daftar blocker nol, rollback drill |
| **6. Go-live terotorisasi** | Deploy setelah persetujuan, aktifkan index, pantau error, validasi GSC & CTA | Rilis produksi aman + runbook operasional |

**Tidak ada tahapan yang mengotorisasi otomatis perubahan production, pengiriman data pelanggan, aktivasi campaign, atau impor Google Ads.**

## 15. Blocker yang harus dituntaskan sebelum produksi

| Item | Status saat PRD v0.2 | Tindakan / gate |
|---|---|---|
| URL final | **Ditetapkan:** `/supplier-pakaian-dalam/` | Audit collision, overlap, canonical/index dan staging sebelum rilis, bukan membuka kembali pilihan URL |
| MOQ | **Ditetapkan:** 1 lusin (12 pcs) | Pastikan syarat mix, stok dan ketentuan tambahan |
| WhatsApp CS | **Ditetapkan:** +62 812-3234-2785 | Uji tujuan dan pesan via WA sebelum publikasi |
| Reference code | **Ditetapkan:** `CG-GA260001` sebagai contoh format | Uji regex, tahun WIB, retry dan kapasitas 9.999/tahun |
| Section, kategori dan USP | **Acuan KK ditetapkan** | Review copy real Citra, merek/SKU terverifikasi, bukti statistik/USP/testimoni; sembunyikan bukti yang belum tersedia |
| Brand dan aset | Belum diberikan untuk landing baru | Logo Citra, foto produk/gudang asli, palet final, izin publikasi |
| Katalog dan pengiriman | Katalog/harga via WA mengikuti KK; SOP detail belum diverifikasi | Konfirmasi wilayah, stok, ongkir, kebijakan pembelian dan retur |
| QL/first paid buyer | SOP manual usulan (Bab 10.2) | Konfirmasi ledger CS, hak akses, deduplikasi pembeli dan historinya; tanpa ledger jangan laporkan KPI QL |
| WordPress admin & plugin permission | Akses WordPress tanpa hosting | Pastikan hak instal plugin, admin teknis, backup dan rollback |
| Runtime WordPress/PHP/DB/theme/cache | Belum diaudit | Audit staging sebelum instalasi |
| Privacy policy, CMP, tag, retention | Acuan KK: Basic, 24 jam/90/180 hari; belum diaudit pada Citra | Review, persetujuan, adapter CMP; tidak aktif sebelum gate |
| Secret sync via WP Admin | Usulan adaptasi karena tanpa hosting | Security review, rotasi, recovery; fallback admin hosting jika perlu |
| Google Sheets native & akses tim CS | Belum tersedia | Salinan workbook Citra bersih, pemilik, izin dan Script Properties |
| GSC/GA4 baseline dan goal | Riwayat GSC connected, data sebelumnya kosong | Periksa ulang setelah tersedia; jangan mengarang metrik |
| QA staging, backup, bukti klaim | Belum dilakukan | Semua gate relevan lulus dan rilis disetujui eksplisit |

Tidak meminta ulang keputusan URL, MOQ, WA dan prefix yang sudah diberikan. Persetujuan default repo bukan bukti klaim bisnis atau audit privasi selesai.

## 16. Definition of Done

PRD siap dinyatakan *implemented* hanya ketika: URL dan keyword disetujui; konten/aset valid; plugin terisolasi, aman dan lolos QA staging; WA Handoff tidak menghalangi WhatsApp saat API/consent gagal; kode referensi unik dan histori valid; sinkronisasi dan Closing Google Sheets nyata diuji; pembayaran LUNAS dibedakan jelas dari handoff dan atribusi iklan; metadata SEO konsisten dengan Rank Math; privacy/retensi dan backup disetujui; lalu go-live hanya setelah pemilik memberi instruksi eksplisit.

## 17. Instruksi serah terima untuk Antigravity

1. Baca dokumen ini dan lampiran yang tersedia; bedakan keputusan disetujui, usulan, serta blocker. Jangan menyelesaikan keputusan owner dengan asumsi sendiri.
2. Gunakan repository KK sebagai referensi, bukan target perubahan. Ambil fondasi modular, kontrak data, pola pengujian dan rollback; jangan menyalin nomor WA, secret, data pelanggan, aset, statistik, atau identitas KK. Gunakan source `apps-script/Code.gs` dan workbook versi v1 sebagai baseline teknis yang lebih baru daripada file root lama.
3. Sebelum coding, serahkan audit, daftar gap khusus Citra, validasi URL final, file/module plan, skema migrasi, matriks pengujian, dan risk/rollback. MVP hanya satu URL; perluasan allowlist path atau halaman lain memerlukan persetujuan terpisah. Per halaman gunakan canonical dan konten unik. Jangan membiarkan mode staging mengembalikan 503 pada URL organik live yang sedang berjalan: gunakan instance staging terpisah atau preview baru non-indexed.
4. Setelah implementasi diotorisasi, deliverable Antigravity: source plugin, ZIP, konfigurasi contoh tanpa secret, template enam tab Citra yang bersih, Apps Script, kontrak REST final, runbook admin/CS, bukti tes lokal dan staging, backup/restore serta rollback. Status hasil tes wajib PASS/FAIL/UNKNOWN/N/A dengan bukti, bukan salinan hasil QA KK.
5. Jangan melakukan implementasi live, menambah tag global, mengirim data pelanggan ke pihak ketiga, mengaktifkan konversi/iklan, atau menerbitkan halaman sebelum persetujuan terpisah. Staging hanya data simulasi kecuali ada otorisasi dan tata kelola khusus.

## 18. Sumber dan lampiran acuan

1. Repository KK Underwear: [README](https://github.com/citragroupdigital-alt/Kasih-Karunia-Underwear/blob/main/README.md), [PRD KK](https://github.com/citragroupdigital-alt/Kasih-Karunia-Underwear/blob/main/PRD-kk-underwear.md), [API Contract](https://github.com/citragroupdigital-alt/Kasih-Karunia-Underwear/blob/main/docs/API_CONTRACT.md), [Implementation](https://github.com/citragroupdigital-alt/Kasih-Karunia-Underwear/blob/main/docs/IMPLEMENTATION.md), [Runbook](https://github.com/citragroupdigital-alt/Kasih-Karunia-Underwear/blob/main/docs/RUNBOOK.md), dan [QA & blockers](https://github.com/citragroupdigital-alt/Kasih-Karunia-Underwear/blob/main/docs/AUDIT_AND_BLOCKERS.md). Ditinjau 18 Nov 2026; plugin KK `0.2.5` belum terbukti live production.
2. Sumber riset SEO sebelumnya: file `Keyword Stats 2026-11-17 at 16_22_36.csv` (Google Keyword Planner), workbook `CitraGrosir_SEO_Supplier_Grosir_Distributor.xlsx`, serta laporan OpenSEO [Supplier Keyword Research — Nov 18, 2026](https://app.openseo.so/p/9a86012e-c06f-409b-9985-6aa229492187/reports/835c2171-f302-4082-b13e-e421d06f0527).
3. Domain existing: https://citragrosir.com/ dan halaman kategori existing yang perlu audit URL/SEO. Riwayat Google Search Console OpenSEO terkoneksi, tetapi permintaan data saat riset belum mengembalikan query/page.
4. Screenshot WordPress pemilik: Rank Math SEO/PRO dan PixelYourSite aktif. Tidak boleh menginfer konfigurasi tag, PHP/DB atau consent dari screenshot.
5. `SKILL-Gads.md` — Operating Skill Google Ads B2B, bagian A, C, E, G, H, J: acquisition north star, kualifikasi lead, tracking dan guardrails. Referensi eksternal yang hanya disebut dalam skill tidak diasumsikan tersedia.
6. Source yang ditinjau: [`includes/domain.php`](https://github.com/citragroupdigital-alt/Kasih-Karunia-Underwear/blob/main/wordpress/kk-grosir/includes/domain.php), [`includes/api.php`](https://github.com/citragroupdigital-alt/Kasih-Karunia-Underwear/blob/main/wordpress/kk-grosir/includes/api.php), [`includes/store.php`](https://github.com/citragroupdigital-alt/Kasih-Karunia-Underwear/blob/main/wordpress/kk-grosir/includes/store.php), [`includes/settings.php`](https://github.com/citragroupdigital-alt/Kasih-Karunia-Underwear/blob/main/wordpress/kk-grosir/includes/settings.php), [`includes/presentation.php`](https://github.com/citragroupdigital-alt/Kasih-Karunia-Underwear/blob/main/wordpress/kk-grosir/includes/presentation.php), [`includes/seo.php`](https://github.com/citragroupdigital-alt/Kasih-Karunia-Underwear/blob/main/wordpress/kk-grosir/includes/seo.php), [`templates/landing.php`](https://github.com/citragroupdigital-alt/Kasih-Karunia-Underwear/blob/main/wordpress/kk-grosir/templates/landing.php), [`assets/landing.js`](https://github.com/citragroupdigital-alt/Kasih-Karunia-Underwear/blob/main/wordpress/kk-grosir/assets/landing.js), [`apps-script/Code.gs`](https://github.com/citragroupdigital-alt/Kasih-Karunia-Underwear/blob/main/apps-script/Code.gs), [QA checklist](https://github.com/citragroupdigital-alt/Kasih-Karunia-Underwear/blob/main/docs/QA_CHECKLIST.md), dan [SEO/AEO/GEO playbook](https://github.com/citragroupdigital-alt/Kasih-Karunia-Underwear/blob/main/docs/SEO_AEO_GEO_ADS_PLAYBOOK.md). Hasil QA KK dilaporkan dokumentasi repo (20/20 tes dan 16/16 cek browser lokal); tidak dieksekusi ulang untuk PRD ini. QA staging WordPress dan Google Sheets native tetap belum terbukti pada Citra.

**Catatan perubahan v0.2 (menggantikan v0.1):** URL final `/supplier-pakaian-dalam/`, MOQ 1 lusin, nomor resmi `6281232342785`, format `CG-GA{YY}{NNNN}` telah ditetapkan pemilik. Section, kategori, USP, sync, consent dan retensi mengikuti repo KK yang dibaca ulang pada 18 November 2026 (`templates/landing.php`, `includes/seo.php`, `docs/API_CONTRACT.md`, `docs/RUNBOOK.md`, `docs/AUDIT_AND_BLOCKERS.md`). Qualified lead, mekanisme secret admin dan Rank Math adalah adaptasi Citra; SOP QL bukan kemampuan yang sudah dibangun pada KK. Brand individual, aset, angka statistik, testimoni dan klaim komersial masih perlu verifikasi. Tidak mengubah repo/website atau menjalankan kode produk.

---

**Akhir PRD — v0.2 untuk review dan approval. ChatGPT hanya menyusun spesifikasi. Google Antigravity adalah pelaksana development setelah otorisasi. Tidak ada kode implementasi yang dibuat atau dieksekusi, file yang dikirim ke repository, perubahan WordPress, atau aktivasi Google Ads dalam pekerjaan penyusunan PRD ini.**
