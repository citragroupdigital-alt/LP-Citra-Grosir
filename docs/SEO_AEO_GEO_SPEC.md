# Spesifikasi Custom SEO, AEO & GEO — `/supplier-pakaian-dalam/`

Dokumen ini menetapkan implementasi SEO, Answer Engine Optimization (AEO), dan Generative Engine Optimization (GEO) khusus untuk `https://citragrosir.com/supplier-pakaian-dalam/` yang dikelola oleh modul [includes/seo.php](file:///d:/Zakaria/LP%20CGO/wordpress/citra-grosir/includes/seo.php).

## 1. Metadata Target (Exact Master Prompt Spec)
- **URL Slug & Canonical:** `https://citragrosir.com/supplier-pakaian-dalam/`
- **Title Tag (`45` karakter):** `Supplier Pakaian Dalam Grosir | Citra Grosir`
- **Meta Description (`152` karakter):** `Supplier pakaian dalam untuk reseller dan toko grosir. Kulakan mulai 1 lusin, pilihan bra, celana dalam dan produk pelengkap. Minta katalog via WhatsApp.`
- **H1 Tunggal:** `Supplier Pakaian Dalam untuk Reseller & Toko Grosir`
- **Robots Tag:**
  - Mode `off` / `staging` / masih ada blocker rilis: `noindex, nofollow`
  - Mode `active` dengan 0 blocker: `index, follow, max-snippet:-1, max-image-preview:large, max-video-preview:-1`
- **Open Graph & Twitter Cards:** `og:locale=id_ID`, `og:type=website`, `og:site_name=Citra Grosir`, `og:title`, `og:description`, `og:url`, `og:image` (foto Hero asli saat tersedia, fallback ke logo Citra Grosir), `twitter:card`, `twitter:title`, `twitter:description`.

## 2. Pemetaan Intent & Anti-Kanibalisasi Situs Eksisting

Berdasarkan audit situs live `citragrosir.com` (Phase 0) dan `CitraGrosir_SEO_Supplier_Grosir_Distributor.xlsx`:

| URL di `citragrosir.com` | Primary Intent & Peran | Pembagian Kata Kunci (Anti-Kanibalisasi) |
|---|---|---|
| `/` (Homepage) | Brand overview & navigasi umum Citra Grosir | `citra grosir`, profil utama perusahaan |
| `/supplier-pakaian-dalam/` (**Halaman Ini**) | **Commercial B2B Landing Page — Supplier Pakaian Dalam + Konversi Katalog WA** | Primary: `supplier pakaian dalam`; Secondary: `grosir pakaian dalam`, `distributor pakaian dalam`, `kulakan pakaian dalam mulai 1 lusin`, `supplier bra & celana dalam untuk reseller/toko` |
| `/pakaian-dalam/` (Eksisting) | Etalase/kategori katalog pakaian dalam umum | Jangan digabung atau di-redirect otomatis; tetap melayani pencarian kategori katalog umum |
| `/grosir-pakaian-dalam/` (Eksisting) | Halaman informasi/katalog grosir eksisting | Pertahankan status eksisting; pantau di Google Search Console setelah `/supplier-pakaian-dalam/` aktif. Bila terjadi tumpang tindih impresi >60 hari, evaluasi internal link atau penajaman heading tanpa redirect sepihak saat RC |
| `/kaos-kaki/` (Eksisting) | Kategori khusus kaos kaki | `supplier kaos kaki` / `grosir kaos kaki` spesifik tetap di halaman ini; di `/supplier-pakaian-dalam/` kaos kaki hanya berperan sebagai **produk pelengkap** |

## 3. Structured Data JSON-LD (`@graph`)

Seluruh JSON-LD dihasilkan dari single source of truth di `includes/seo.php` sehingga 100% sinkron dengan teks HTML yang terlihat:
1. **`Organization` + `WholesaleStore`**: Nama `Citra Grosir`, URL, Logo, `areaServed: Indonesia`, `contactPoint` (`+6281232342785`), dan `PostalAddress` **hanya** apabila admin mengisi alamat operasional terverifikasi pada pengaturan plugin.
2. **`WebPage`**: `inLanguage: id-ID`, relasi `about`, `breadcrumb`, `mainEntity`.
3. **`BreadcrumbList`**: `Beranda` → `Supplier Pakaian Dalam`.
4. **`OfferCatalog`**: 6 kategori persis sama dengan kartu `S05` (`Bra Wanita`, `Celana Dalam Pria`, `Celana Dalam Wanita`, `Kaos Kaki`, `Handuk`, `Sarung Tangan`).
5. **`FAQPage`**: 7 pertanyaan & jawaban ringkas (40–55 kata, self-contained untuk AEO/GEO) persis sama dengan akordeon `<details>` di `S09`.
6. **Larangan Schema:** Plugin **tidak pernah** menghasilkan `Review`, `AggregateRating`, maupun `Product`/`Offer` dengan harga fiktif.

## 4. Isolasi Rank Math PRO (Surgical Isolation)
Di `citragrosir.com`, plugin global **Rank Math PRO** tetap aktif untuk seluruh halaman lain, sitemap XML, dan verifikasi Google Search Console.
Fungsi `cgs_seo_page_isolation()` berjalan pada hook `wp` **hanya ketika `cgs_is_page()` bernilai `true`**:
- Menghapus `rel_canonical` bawaan WordPress.
- Mematikan output duplikat Rank Math PRO melalui filter `rank_math/frontend/title`, `rank_math/frontend/description`, `rank_math/frontend/canonical`, `rank_math/frontend/robots`, `rank_math/json_ld`, serta action `rank_math/opengraph/facebook` dan `rank_math/opengraph/twitter`.
- Mempertahankan fallback filter Yoast bila suatu saat terpasang.
- **Tidak** menonaktifkan Rank Math secara global dan **tidak** mengubah konfigurasi sitemap/GSC.
