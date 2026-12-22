# Citra Grosir — Edisi Vercel (`vercel/`, Target Deploy Aktif)

Folder mandiri (**100% self-contained**) untuk deployment landing page `/supplier-pakaian-dalam/` beserta API atribusi offline WhatsApp (`CG-GA{YY}{NNNN}`) di **Vercel** menggunakan **Vercel Functions (Node.js Fluid Compute)** + **Vercel Private Blob (`@vercel/blob`)**.

Seluruh sumber HTML, CSS, JS, aset lokal (`src/`), generator SEO/AEO/GEO (`scripts/seo-files.mjs`), dan browser QA (`tests/browser.test.mjs`) berada di dalam `vercel/`. Folder `wordpress/`, `apps-script/`, dan `deliverables/` tidak diubah oleh build maupun runtime ini.

## Konfigurasi Project Vercel
- **URL Produksi:** `https://newcitragrosir.my.id/` (`www.newcitragrosir.my.id`, `/supplier-pakaian-dalam/`, `newcitragrosir.vercel.app`, dan `lp-citra-grosir.vercel.app` redirect `308` dengan query `?gclid=` terjaga; identifier internal API `landing_path` tetap `/supplier-pakaian-dalam/` untuk menjaga kompatibilitas penuh `apps-script/Code.gs`).
- **Root Directory:** `vercel`
- **Build Command:** `npm run build`
- **Output Directory:** `dist`
- **Storage:** Vercel Private Blob **`citra-grosir-handoffs-iad1`** (`region: iad1`, se-region dengan Vercel Functions) terhubung melalui `BLOB_READ_WRITE_TOKEN`.

## Alur Persistensi Backend (`api/` & `lib/store.mjs`)
- **Rate limit sinkron:** `ratelimit/` selalu di-`await` **sebelum** alokasi nomor (`30/menit` per IP).
- **Alokasi atomik & reuse 24 jam:** Kode `CG-GA{YY}{NNNN}` dan map `tokens` (TTL 24 jam) diklaim dalam satu ETag CAS `state/allocator`.
- **Durabilitas sinkron (tanpa `waitUntil`):** Penulisan `ref/`, `evt/`, dan `req/` selesai di-`await` sebelum mengembalikan HTTP `200`; kegagalan tulis mengembalikan `503` agar frontend fallback aman ke WhatsApp resmi tanpa kode.

## Environment Variables
- `CGS_SYNC_SECRET` — minimal 32 karakter acak (Bearer token untuk `Code.gs` Google Sheets).
- `CGS_AUTH_SALT` — minimal 32 karakter acak (HMAC salt untuk hash token browser & rate limit IP).
- `CGS_CONSENT_MODE` — `standalone` (default), `external`, atau `disabled`.
- `CGS_ROBOTS` — `noindex` (default aman hingga cutover domain utama) atau `index` saat domain produksi siap diindeks.
- `CGS_SITE_URL` — opsional (mis. `https://citragrosir.com`), otomatis fallback ke `VERCEL_PROJECT_PRODUCTION_URL`.
- `TURNSTILE_SITEKEY` — opsional; Site Key publik widget Cloudflare Turnstile (mengaktifkan loader `api.js` eksplisit di `landing.js`).
- `TURNSTILE_SECRET` — opsional (**wajib Encrypted/Secret**); mengaktifkan verifikasi server-side `siteverify` *fail-closed* sebelum baca/tulis Blob.
- `TURNSTILE_HOSTNAMES` — allowlist hostname yang dipisahkan koma (mis. `newcitragrosir.my.id`, tanpa `localhost`/`127.0.0.1` di produksi).
- `CGS_TRUST_CLOUDFLARE_IP` — default tidak diset/`false` (pakai `x-real-ip` Vercel); set `true` **hanya** bila trafik diproksi *orange-cloud* Cloudflare agar membaca `cf-connecting-ip`.

## Checklist Pra-Iklan & Cutover Domain (`citragrosir.com`)
1. **DNS & WAF:** Disarankan **Cloudflare DNS-only (grey cloud)** ke Vercel (tanpa *shared-IP* 429). Bila memakai *orange-cloud*, aktifkan `CGS_TRUST_CLOUDFLARE_IP=true` dan pasang **Cloudflare WAF Rate Limit** dengan *skip rule* sempit agar `AdsBot-Google` & `AdsBot-Google-Mobile` tetap lolos `200 OK`.
2. **Aktifkan Turnstile:** Tambah `citragrosir.com` pada domain widget Cloudflare Turnstile & `TURNSTILE_HOSTNAMES` di Vercel (jangan masukkan `localhost`/`127.0.0.1` di produksi), isi `TURNSTILE_SITEKEY` + `TURNSTILE_SECRET` (Encrypted), lalu uji 1 klik token riil dan pastikan replay token yang sama ditolak `403`.
3. **Buka Indeks Pencarian:** Ubah `CGS_SITE_URL=https://citragrosir.com` & `CGS_ROBOTS=index` → redeploy → verifikasi skor SEO PageSpeed naik `69 → 100`.
4. **Pantau Storage Minggu Pertama Iklan:** Periksa pertumbuhan blob `ratelimit/*` dan `evt/*` di store aktif `citra-grosir-handoffs-iad1` (tambahkan Cron purge hanya bila volume blob mulai signifikan).

## Endpoint Publik, SEO/AEO/GEO & API
- `GET /` → Landing page utama (`200 OK`; `/supplier-pakaian-dalam/` redirect `308 → /`)
- `GET /kebijakan-privasi/` → Halaman kebijakan privasi mandiri (`200 OK`)
- `GET /robots.txt`, `/sitemap.xml`, `/llms.txt`, `/llms-full.txt` → Berkas crawler Search & AI (`llms-full.txt` diekstrak langsung dari `<main>` `src/index.html` + JSON-LD saat build)
- `POST /wp-json/citra-handoff/v1/handoff` → Alokasi atomik `CG-GA{YY}{NNNN}` + URL WA CS resmi `6281232342785`
- `GET /wp-json/citra-handoff/v1/handoffs` → Batch sync ke tab `Klik WA` (`Authorization: Bearer <CGS_SYNC_SECRET>`)
- `POST /wp-json/citra-handoff/v1/reconcile` → Rekonsiliasi pembayaran lunas ke klik iklan terakhir yang sah (`Authorization: Bearer <CGS_SYNC_SECRET>`)

## Pengujian Lokal
```bash
npm --prefix vercel test
npm --prefix vercel run build
```

## Arsip Non-Aktif (Jangan Dihapus Tanpa Cek Token)
- **Blob Store Lama (`sin1`):** `citra-grosir-handoffs` (`store_XrlQECmaj6z37tgH`, region `sin1`, `private`, `25` blob uji awal, `3.744 B`) — status **diarsipkan / tidak dipakai kode**.
- **Env Var Arsip:** `BLOB_READ_WRITE_TOKEN_SIN1_UNUSED` (ID: `DasauTsGm4blBNGK`) — **tidak dibaca runtime**. Sengaja disimpan sebagai arsip dan **tidak dihapus** karena kedua store (`sin1` dan `iad1`) sama-sama tercatat mereferensikan nama env var `BLOB_READ_WRITE_TOKEN` di metadata Vercel; penghapusan paksa berisiko mengganggu store aktif `citra-grosir-handoffs-iad1` (`store_bh3TIbeS15XsAyxL`, `lhqxDigwLKdjAH8Z`).
- **Arsip Kode `netlify/`:** Folder lokal & repo sudah dihapus pada commit `37b2377`, namun seluruh isinya tetap tersimpan aman di riwayat Git pada commit `49ae5f5`.
