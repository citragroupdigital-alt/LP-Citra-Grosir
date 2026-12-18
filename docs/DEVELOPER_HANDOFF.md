# Developer Handoff & Design-to-Code Parity — Citra Grosir (`LP CGO.figcraft`)

Dokumen ini memetakan token desain, breakpoint, komponen, dan keputusan revisi final owner dari file FigCraft yang disetujui ([LP CGO.figcraft](file:///d:/Zakaria/LP%20CGO/LP%20CGO.figcraft)) ke implementasi kode plugin ([landing.php](file:///d:/Zakaria/LP%20CGO/wordpress/citra-grosir/templates/landing.php), [landing.css](file:///d:/Zakaria/LP%20CGO/wordpress/citra-grosir/assets/landing.css), [landing.js](file:///d:/Zakaria/LP%20CGO/wordpress/citra-grosir/assets/landing.js)).

## 1. Brand & Design Tokens (Brand Book v1.0)

| Token CSS | Nilai Hex / Font | Penggunaan |
|---|---|---|
| `--cgs-red` | `#BF1E2E` | Primary CTA, Statistik Band, Accent Headline, Active Carousel Pill |
| `--cgs-red-hover` | `#A11927` | Hover Primary CTA |
| `--cgs-red-dark` | `#8F1723` | Active CTA, Gradient Final CTA, Shipping Pill Text |
| `--cgs-red-soft` | `#FFF2F3` | Icon Tile Background, Shipping Pill Surface, Avatar Background |
| `--cgs-red-border` | `#F5C2C7` | Subtle Red Accent Borders |
| `--cgs-bg` | `#FFFFFF` | Main Page & Card Surface |
| `--cgs-surface` | `#F7F7F8` | Alternating Section Surface (`S05`, `S07`, `S08B`) |
| `--cgs-text` | `#202124` | Heading & Primary Copy |
| `--cgs-text-muted` | `#52525B` | Descriptions, Captions, Meta Labels |
| `--cgs-border` | `#E4E4E7` | Card Borders & Dividers |
| Font Family | `Poppins` (WOFF2 lokal `400/500/600/700`) | Seluruh tipografi tanpa permintaan font eksternal |

## 2. Responsive Breakpoints & Layout Behavior

| Breakpoint | Range CSS | Header | S05 Produk (6) | S08 Testimoni (3) & S08B Bukti Transaksi (3) | Mobile Rules |
|---|---|---|---|---|---|
| **Desktop** (`1440px`) | `>= 1024px` | Full logo + 4 nav links + `Minta Katalog Grosir` | Grid `3×2` | Grid `3 kolom` | Sticky CTA tersembunyi |
| **Laptop** (`1280px`) | `>= 1024px` | Full logo + 4 nav links + `Minta Katalog Grosir` | Grid `3×2` | Grid `3 kolom` | Sticky CTA tersembunyi |
| **Tablet** (`768px`) | `<= 1023px` | Compact nav / mobile rules `<= 768px` | **Horizontal scroll-snap carousel + panah mengambang `<`/`>` + 6 dot** | **Horizontal scroll-snap carousel + panah mengambang `<`/`>` + 3 dot** | USP & Steps `2×2` (`769–1023px`) / `1 col` (`<= 768px`) |
| **Mobile** (`390px`) | `<= 768px` | Logo `42px` + `Minta Katalog` | Carousel panah mengambang `<`/`>` + 6 dot | Carousel panah mengambang `<`/`>` + 3 dot | **Semua headline `h1`/`h2` rata tengah**, MOQ card tersembunyi, Sticky Mobile CTA aktif dengan guard |
| **Mobile Small** (`375px`) | `<= 380px` | Logo icon only + `Minta Katalog` | Carousel tanpa horizontal overflow | Carousel tanpa horizontal overflow | H1 diskalakan `1.75rem`, target sentuh `>= 44×44px` |

## 3. Matriks Paritas Revisi Final Owner

| # | Revisi Owner | Implementasi Kode | Status |
|---|---|---|---|
| 1 | Hero: ganti `"Kulakan Mulai 1 Lusin (12 pcs)"` → ikon truk + `"Melayani Pengiriman ke Seluruh Indonesia"` | `.cgs-shipping-pill` dengan `cgs_icon('truck', 18)` | Terverifikasi |
| 2 | Hero: hapus `"• Harga & katalog dikirim langsung oleh CS WhatsApp resmi"` | Dihapus total dari template & preview | Terverifikasi |
| 3 | Hero: hapus tombol `"Minta Katalog Grosir"`, sisakan `"Lihat Produk Grosir"` | `.cgs-hero-actions` hanya berisi `<a href="#produk">Lihat Produk Grosir</a>` | Terverifikasi |
| 4 | USP: hapus nomor WA dari kartu `"Layanan Customer Service"` | Salinan netral tanpa nomor telepon | Terverifikasi |
| 5 | Statistik `70.000+`, `2.000+`, `40.000+` valid secara publik | Dirender langsung pada `S03` solid `#BF1E2E` tanpa badge staging | Terverifikasi |
| 6 | Kategori Produk: judul `"Pilihan produk untuk kebutuhan toko Anda."` + 6 kategori (`Bra Wanita`, `Celana Dalam Pria`, `Celana Dalam Wanita`, `Kaos Kaki`, `Handuk`, `Sarung Tangan`) | Single source of truth `cgs_catalog_items()` | Terverifikasi |
| 7 | Carousel Tablet & Mobile dengan tombol panah mengambang `<`/`>` di sisi kiri/kanan card | `carouselMq = (max-width: 1023px)`, `.cgs-carousel-controls` overlay + `.cgs-carousel-btn` `44×44px` | Terverifikasi |
| 8 | Mobile: seluruh headline rata tengah | `@media (max-width: 768px)` -> `text-align: center` pada `h1`, `h2`, `.cgs-eyebrow`, `.cgs-hero-copy`, `.cgs-about-head`, `.cgs-faq-intro` | Terverifikasi |
| 9 | Testimoni Mitra: gaya KK Underwear, **hapus ikon kutip `“`** di semua tampilan | `templates/landing.php` `S08` tanpa SVG/teks ikon kutip | Terverifikasi |
| 10 | Tambah section **Bukti Transaksi** (`S08B`) di bawah Testimoni (3 kartu placeholder tersensor + lightbox) | `includes/proofs.php` + `<dialog closedby="any">` lightbox | Terverifikasi |
| 11 | Footer Final CTA: ganti teks pendukung menjadi `"Melayani Pengiriman Seluruh Indonesia"` | `.cgs-final-support` di bawah tombol CTA Final | Terverifikasi |

## 4. Aset Visual yang Masih Berstatus Placeholder (Menunggu Upload Owner via WP Media)
- `hero` (`1:1`, disarankan `1200×1200px` WebP/JPG)
- `about` (`4:5`, disarankan `960×1200px` WebP/JPG)
- `category_0` s.d. `category_5` (`4:5`, disarankan `826×1032px` WebP/JPG)
- `proof_0` s.d. `proof_2` (3 foto faktur bukti transaksi asli yang telah disensor nama pembeli & nominal)
- `logo` sudah terbundel dari file asli `Logo Citra Group.png` (`1000×1000px`, uncropped).
