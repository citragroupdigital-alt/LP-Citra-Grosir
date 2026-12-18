# 01: Static Landing Page + WhatsApp Fallback Live

**What to build:** Seorang pengunjung maupun Googlebot dapat membuka `/supplier-pakaian-dalam/` (serta `/`) versi statis yang di-build khusus untuk Netlify dengan tampilan UI, tipografi Poppins lokal, logo Citra Grosir, slot gambar placeholder, banner cookie `standalone`, dan metadata SEO/AEO/GEO (19 keyword target + JSON-LD `@graph`) yang utuh. Canonical dan URL OpenGraph otomatis mengikuti domain Netlify (`URL` / `DEPLOY_PRIME_URL`) serta bisa beralih mulus ketika kelak memakai custom domain, dengan `robots` default `noindex, nofollow` selama memakai placeholder dan dapat diubah lewat konfigurasi environment. Saat tombol **Minta Katalog Grosir** diklik sebelum backend aktif, halaman otomatis fallback secara halus membuka WhatsApp CS resmi `+62 812-3234-2785` dengan pesan tanpa kode referensi.

**Blocked by:** None (can start immediately)

**Status:** done

- [x] Build statis Netlify menghasilkan halaman `/supplier-pakaian-dalam/` dan `/` lengkap dengan seluruh aset CSS, JS, font lokal, dan logo tanpa mengubah file WordPress eksisting.
- [x] Seluruh slot foto produk menggunakan placeholder tahap awal sesuai kesepakatan, dan seluruh section non-aktif/placeholder mematuhi guardrail konten publik.
- [x] Tag `canonical`, `og:url`, dan `@id`/URL JSON-LD otomatis mengarah ke domain deploy Netlify yang sedang aktif (dan mendukung override saat pindah ke custom domain), sementara tag `robots` membaca konfigurasi environment (`noindex, nofollow` sebagai default aman).
- [x] Mode consent diinisialisasi ke `standalone` sehingga banner pengaturan privasi & dialog preferensi cookie muncul pada kunjungan pertama.
- [x] Klik CTA WhatsApp tetap berhasil mengarah ke `https://wa.me/6281232342785?text=...` tanpa error konsol ketika endpoint `/handoff` belum tersedia.
- [x] Uji browser lokal di desktop dan mobile memastikan 0 error konsol dan 0 horizontal overflow.
