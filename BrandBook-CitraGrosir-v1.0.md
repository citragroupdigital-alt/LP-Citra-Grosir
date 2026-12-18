# CITRA GROSIR — Digital Brand Book v1.0

**Tanggal:** 18 November 2026  
**Status:** Acuan desain untuk review pemilik; persyaratan dasar logo, merah-putih dan Poppins telah diberikan. Detail ukuran, turunan warna, tone dan UI adalah rekomendasi desain v1.0.  
**Target:** https://citragrosir.com/supplier-pakaian-dalam/  
**Pelaksana implementasi setelah persetujuan:** Google Antigravity  
**Dokumen pendamping:** `PRD-CitraGrosir-Supplier-Landing-WA-Handoff-v0.2.md`

Dokumen ini adalah spesifikasi merek, bukan kode implementasi atau izin publikasi. Gunakan bersama PRD terbaru. Tidak mengubah logo, website, tema global WordPress, atau tracking yang berjalan.

## 01 — Brand foundation

- **Nama publik:** Citra Grosir. Logo resmi yang diberikan memakai wordmark CITRA; pertahankan bentuk dan tulisan logo tersebut tanpa perubahan.
- **Positioning:** Supplier pakaian dalam bagi reseller, agen dan pemilik toko grosir. Grosir dan Distributor adalah keyword pendukung, bukan tiga brand terpisah.
- **Janji komunikasi:** Pilihan produk untuk kebutuhan kulakan, minimum pembelian mulai 1 lusin, dan akses katalog melalui tim CS.
- **Kepribadian:** Profesional, tepercaya, praktis, ramah bagi calon reseller, jelas dalam menyampaikan syarat.
- **Arah desain:** Clean, modern, commercial B2B, white-first. Hindari tampilan poster promo ramai atau kesan toko eceran yang berlebihan.
- **Key message:** Supplier Pakaian Dalam untuk Reseller & Toko Grosir.
- **CTA utama:** Minta Katalog Grosir.
- **Target konversi:** Calon pembeli berkualitas hingga pelanggan baru yang benar-benar membayar, bukan hanya klik WA.

## 02 — Logo system

Sumber: `Logo Citra Group(1).png`, PNG RGBA 1000 × 1000 px, latar transparan. Warna dominan piksel merah opak RGB 191, 30, 46 (`#BF1E2E`). Bentuk asli mahkota dan wordmark CITRA merupakan satu kesatuan. Gambar pada lampiran visual menggunakan file asli, bukan gambar yang digambar ulang.

- Gunakan logo merah asli pada putih atau permukaan terang bersih. Logo boleh diperkecil proporsional dan dipangkas ruang transparan luar tanpa memotong bentuk asli. Jangan gunakan kotak warna merah sebagai pengganti simbol.
- Clear space minimum: 1/10 tinggi artwork tampak di setiap sisi (diukur dari batas piksel terlihat, bukan kanvas PNG). Rekomendasi tinggi artwork header desktop 48–56 px; mobile 40–48 px. Minimum artwork digital 40 px, pastikan wordmark terbaca.
- Jangan mengubah rasio, warna, ketebalan, susunan, menambah outline, shadow, efek 3D, gradasi, memisah mahkota dan wordmark, atau mengganti font wordmark menjadi Poppins. Tidak ada varian reverse/monokrom baru tanpa persetujuan.
- Pada latar gelap/merah, gunakan panel putih dengan clear space yang cukup; jangan membalik warna logo secara otomatis. Jangan letakkan langsung di atas foto ramai.
- Favicon/ikon ringkas dan file vektor masih memerlukan aset resmi; jangan memotong logo menjadi favicon baru tanpa persetujuan. Jangan mengklaim memiliki file master vektor.

## 03 — Color palette

| Token | HEX | RGB | Pemakaian |
|---|---|---|---|
| Citra Red / Primary | #BF1E2E | 191, 30, 46 | Logo, CTA primer, aksen heading, link penting |
| White / Base | #FFFFFF | 255, 255, 255 | Background dominan, kartu, teks pada merah |
| Red Hover | #A11927 | 161, 25, 39 | Hover CTA primer |
| Red Pressed | #8F1723 | 143, 23, 35 | Active/pressed CTA |
| Red Soft | #FFF2F3 | 255, 242, 243 | Highlight MOQ, badge, section lembut |
| Ink | #202124 | 32, 33, 36 | Heading dan teks utama |
| Muted | #52525B | 82, 82, 91 | Deskripsi dan label sekunder |
| Neutral Surface | #F7F7F8 | 247, 247, 248 | Alternasi section/panel |
| Border | #E4E4E7 | 228, 228, 231 | Divider dan batas kartu dekoratif |

Hanya Citra Red dan putih merupakan warna utama yang ditetapkan; warna lain adalah turunan/warna fungsional rekomendasi, bukan warna yang diklaim berasal dari logo. Pola komposisi visual **70% putih, 20% netral/merah lembut, 10% merah** sebagai panduan, bukan rasio wajib. Teks putih pada Citra Red memiliki kontras sekitar **6,10:1**; merah pada Soft Red sekitar 5,59:1. Teks biasa memenuhi target WCAG AA minimal 4,5:1. Batas dekoratif tidak digunakan sebagai satu-satunya penanda komponen/fokus; gunakan ring kontras, teks, dan ikon. Warna hijau hanya jika diperlukan untuk status fungsional, tidak sebagai warna brand atau CTA utama. Hindari gradasi ungu/pink/biru dari KK Underwear, merah neon, emas, dan background merah penuh yang mendominasi.

## 04 — Typography

**Typeface tunggal:** Poppins. Gunakan bobot 400 (Regular), 500 (Medium), 600 (SemiBold), 700 (Bold). Fallback teknis: system sans-serif; bukan font brand kedua. Wordmark logo tidak diketik ulang. Untuk implementasi, Antigravity wajib memperoleh font Poppins dari sumber resmi dengan lisensi yang sesuai, memuat WOFF2 lokal yang diperlukan saja, menjaga `font-display: swap`, dan memastikan glyph Bahasa Indonesia terbaca. Jangan memuat font duplikat global atau mengubah font halaman di luar landing page tanpa persetujuan.

| Peran | Desktop (px) | Mobile (px) | Weight | Line height |
|---|---:|---:|---:|---|
| H1 / Hero | 48 | 32 | 700 | 1.20 |
| H2 / Section | 32 | 26 | 600 | 1.30 |
| H3 / Card | 20 | 18 | 600 | 1.40 |
| Body utama | 16 | 16 | 400 | 1.65 |
| Body kecil | 14 | 14 | 400 | 1.60 |
| Eyebrow / label | 12 | 12 | 600 | 1.40 |
| CTA | 15–16 | 15 | 600 | 1.40 |
| Statistik / angka | 32–36 | 26–28 | 700 | 1.20 |

Heading sentence case; huruf kapital hanya untuk label singkat. Hindari italic dekoratif, tracking terlalu rapat, all caps pada paragraf, atau heading yang menumpuk. Batasi lebar teks pada kisaran 60–70 karakter per baris bila memungkinkan.

## 05 — Visual language & layout

- Desktop: container maksimum 1200 px, 12 kolom konseptual, gutter 24 px, padding horizontal 32 px. Tablet 24 px; mobile 16–20 px, satu kolom untuk konten utama.
- Spacing: kelipatan 4/8 px (4, 8, 12, 16, 24, 32, 48, 64, 80). Jarak antar section desktop 64–80 px, mobile 40–48 px.
- Card radius 12–16 px; CTA radius 10–12 px; badge berbentuk pill. Divider tipis, shadow lembut atau tanpa shadow. Hindari banyak gradient, outline tebal, bentuk 3D dan ornamen dekoratif.
- Ikon garis konsisten sekitar 20–24 px; ikon mendukung teks, bukan menggantikan label. CTA 48–52 px tinggi, touch target minimum 44 × 44 px.
- Fotografi: foto produk/gudang asli yang disetujui, lighting bersih, warna produk akurat, tidak mengubah model, logo atau kemasan. Hero rasio 1:1 (acuan KK), kartu produk rasio 4:5; gunakan background putih atau netral soft. Foto produk perlu konteks/alt text yang faktual.
- Hero: informasi kiri, foto kanan. Mobile: H1 → deskripsi → CTA → supporting text; ikuti pola KK untuk menyembunyikan gambar hero jika diperlukan agar CTA di atas fold. Jangan sembunyikan copy penting yang menjadi satu-satunya penjelasan produk.
- Mobile carousel kategori/testimoni mengikuti repo KK; bisa digunakan dengan swipe, tombol, keyboard, dan status aksesibel. Tidak autoplay. Tidak menyebabkan horizontal overflow halaman.

## 06 — UI components

| Komponen | Spesifikasi |
|---|---|
| Header | Putih, logo asli kiri, anchor navigation desktop, CTA kanan; mobile logo + CTA. |
| Primary CTA | Latar #BF1E2E, teks putih Poppins 600; hover #A11927, pressed #8F1723; label Minta Katalog Grosir. |
| Secondary CTA | Putih, teks dan border merah; untuk Lihat Produk Grosir (anchor), bukan jalur WA berbeda. |
| Focus | Ring 2–3 px dengan offset terlihat; jangan hapus focus outline. |
| Badge MOQ | Latar #FFF2F3, teks #BF1E2E, tulisan Kulakan mulai 1 lusin. |
| USP card | Putih dengan border netral; ikon merah, H3 ink, deskripsi muted. |
| Product card | Foto proporsional 4:5, judul ink, deskripsi singkat; tanpa harga/SKU yang belum disetujui. |
| FAQ | Accordion accessible, border tipis, ikon chevron; jawaban tersedia di HTML server-rendered. |
| Testimoni | Kartu putih/netral; hanya testimoni asli berizin, tanpa rating/identitas karangan. |
| Final CTA | Section soft red dengan heading ink dan tombol merah. Alternatif bidang merah terbatas jika kontras terjaga. |
| Sticky mobile CTA | Tombol merah legible, muncul sesuai konteks; tidak bertabrakan dengan banner, pengaturan privasi atau final CTA. |
| Consent UI | Putih, penolakan opsi semudah penerimaan; pengaturan ulang dapat diakses. Tidak mewarnai opsi tolak seolah tidak dapat dipilih. |

## 07 — Application to landing page

Urutan mengikuti PRD v0.2 dan implementasi KK: Header → Hero → Statistics (bersyarat bukti) → USP → Produk Grosir → Tentang Kami → Cara Pemesanan → Testimoni Mitra (bersyarat bukti) → FAQ → Final CTA. Tidak menambahkan footer penuh tanpa persetujuan; tautan kebijakan privasi/pengaturan consent tetap tersedia. Gunakan warna putih dominan pada header, hero, USP dan produk; permukaan netral pada profil, soft red pada final CTA. Statistik dan testimoni disembunyikan dari publik sampai bukti disetujui; tidak menyalin angka KK.

**Copy hero contoh untuk review:**

- Eyebrow: SUPPLIER & DISTRIBUTOR PAKAIAN DALAM
- H1: Supplier Pakaian Dalam untuk Reseller & Toko Grosir
- Body: Temukan pilihan bra, celana dalam, kaos kaki dan produk pelengkap untuk kebutuhan stok usaha Anda. Kulakan mulai 1 lusin. Hubungi tim Citra Grosir untuk katalog dan informasi harga grosir.
- CTA: Minta Katalog Grosir
- Supporting badge: Minimum pembelian 1 lusin (12 pcs)

Kategori: Bra Wanita, Celana Dalam Pria, Celana Dalam Wanita, Kaos Kaki, Handuk (ketersediaan/merek diverifikasi). Tema USP: Kualitas Produk, Harga Grosir, Pilihan Pengiriman, Layanan CS. Judul klaim Kualitas Premium / Kargo Termurah hanya bila dibuktikan, mengikuti gate PRD.

Semua CTA WA mengikuti nomor resmi yang disepakati +62 812-3234-2785 dan mekanisme WA Handoff PRD; brand book tidak mengubah kontrak API, reference code, consent atau alur pencatatan transaksi.

## 08 — Brand voice & content

- Gunakan Bahasa Indonesia yang lugas dan profesional. Sapa pembeli dengan "Anda" atau "Mitra" sesuai konteks. Tulis CTAs berbasis tindakan, bukan janji berlebihan.
- Supplier adalah positioning; Grosir dan Distributor digunakan secara natural sesuai konteks, satu H1 utama dan FAQ yang menjawab MOQ, katalog, kategori, pemesanan dan pengiriman. Jangan keyword stuffing, menyembunyikan teks SEO, atau membuat klaim AI search/ranking yang tidak dapat dijamin.
- Gunakan "Kulakan mulai 1 lusin" dan "Minta Katalog Grosir". Hindari "Dijamin paling murah", "Margin pasti besar", "Langsung pabrik" atau "Terbaik se-Indonesia" tanpa verifikasi.
- Harga lengkap disampaikan via CS sesuai PRD. Merek, stok, area layanan, statistik, foto perusahaan dan testimoni hanya yang valid dan disetujui.
- Meta title, description, schema dan heading mengikuti PRD SEO; keputusan kepemilikan output SEO khusus landing page oleh custom plugin atau Rank Math harus tercatat di revisi PRD yang disetujui dan hanya memiliki satu sumber metadata.

## 09 — QA & handover to Antigravity

1. Gunakan logo master terlampir dan pastikan warna primer tepat #BF1E2E; tidak mengganti warna/logo KK tanpa pemetaan aset.
2. Pastikan semua teks landing page memakai Poppins dengan bobot yang sesuai; font wordmark tidak dibuat ulang.
3. Verifikasi desktop, tablet, mobile 320/375/390/768/1024/1440 px; tidak ada clipping, overlap, atau CTA tertutup.
4. Uji kontras, keyboard, focus, alt text, reduced motion, fallback font, dan visual saat cookies ditolak.
5. Pastikan hanya URL `/supplier-pakaian-dalam/` yang menerima CSS/brand tokens khusus; halaman existing/tema global tetap utuh.
6. Audit bahwa semua CTA mengarah ke alur Handoff PRD dan tidak mengaktifkan tracking tambahan tanpa persetujuan.
7. Sediakan screenshot preview staging untuk review owner sebelum go-live. Jangan memublikasikan placeholder statistik/testimoni, merek atau aset fiktif.

**Hal yang masih perlu review:** foto produk/gudang asli, daftar merek, alamat/jangkauan, statistik, testimoni, klaim USP, spesifikasi logo alternatif, detail UI tambahan. Warna turunan, ukuran dan aturan layout merupakan rekomendasi brand book v1.0; dasar merah-putih/Poppins berasal dari arahan pemilik. Logo asli diberikan sebagai PNG transparan; master SVG dan file font Poppins tidak dilampirkan. Dokumen ini tidak memberikan izin deployment.
