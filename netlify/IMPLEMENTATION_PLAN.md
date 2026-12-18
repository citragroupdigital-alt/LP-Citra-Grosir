# Implementation Plan — Citra Grosir Netlify Edition (Functions + Blobs)

Rencana ini membangun deployment Netlify terisolasi di dalam folder `netlify/` menggunakan **Netlify Functions v2 + `@netlify/blobs`** tanpa mengubah file apa pun di `wordpress/`, `apps-script/`, `tests/`, atau `deliverables/`, serta menjaga kontrak API agar [apps-script/Code.gs](../apps-script/Code.gs) dan [wordpress/citra-grosir/assets/landing.js](../wordpress/citra-grosir/assets/landing.js) bekerja 100% tanpa rewrite.

---

## Temuan Kritis dari Kontrak Eksisting
1. **[apps-script/Code.gs](../apps-script/Code.gs#L37-L92) mewajibkan path WordPress & menolak redirect:**
   - Regex URL: `https://<domain>/wp-json/citra-handoff/v1/handoffs` (`reconcile` menurunkan URL dari path yang sama).
   - `followRedirects: false` pada `UrlFetchApp.fetch()`.
   - **Solusi:** `netlify.toml` wajib memakai rewrite proxy internal **`status = 200`** (bukan `301`/`302`) dari `/wp-json/citra-handoff/v1/*` → `/.netlify/functions/*`.
2. **[landing.js](../wordpress/citra-grosir/assets/landing.js#L285-L299) mengirim `landing_path: '/supplier-pakaian-dalam/'`:**
   - `netlify.toml` menyediakan rewrite `status = 200` untuk `/supplier-pakaian-dalam` & `/supplier-pakaian-dalam/` → `/index.html` (dan `/` → `/index.html`) agar rute halaman dan validasi `landing_path` tetap konsisten.

---

## Peta 4 Langkah Implementasi

### Langkah 1 · Fondasi, Konfigurasi Netlify & Build Statis (`netlify/`)
- **File yang akan dibuat:**
  - `package.json`: dependency `@netlify/blobs` + script `build` dan `test` (`node --test`).
  - `netlify.toml`:
    - `publish = "dist"`, `functions = "functions"`, `command = "npm run build"`.
    - Rewrite `status = 200`:
      - `/wp-json/citra-handoff/v1/handoff` → `/.netlify/functions/handoff`
      - `/wp-json/citra-handoff/v1/handoffs` → `/.netlify/functions/handoffs`
      - `/wp-json/citra-handoff/v1/reconcile` → `/.netlify/functions/reconcile`
      - `/supplier-pakaian-dalam` & `/supplier-pakaian-dalam/` → `/index.html`
    - Security & cache headers: `Cache-Control: private, no-store, max-age=0` pada `/wp-json/*` & `/.netlify/functions/*`; `X-Content-Type-Options: nosniff`.
  - `src/index.html`: hasil ekspor statis HTML dari [scripts/render-preview.php](../scripts/render-preview.php) (termasuk SEO/AEO/GEO 19 keyword + JSON-LD + seluruh UI final) agar container build Netlify Linux tidak bergantung pada biner PHP.
  - `scripts/build.mjs`: menyalin `src/index.html` → `dist/index.html` (menyuntikkan konfigurasi aman env seperti `robots` dan `consentMode` bila di-override) serta menyalin langsung `../wordpress/citra-grosir/assets/` (`landing.css`, `landing.js`, `fonts/`, `logo-citra*.png`) dan foto lokal opsional `src/images/` → `dist/assets/`.

> **Keputusan Terkonfirmasi (untuk eksekusi Langkah 1 / Tiket 01):**
> 1. **Aset Foto:** Gunakan slot placeholder terlebih dahulu (`staging` placeholders).
> 2. **SEO Meta `robots` & `canonical`:** Canonical & URL OG otomatis mengikuti domain default Netlify (`URL` / `DEPLOY_PRIME_URL`, siap otomatis berpindah saat nanti dipasang custom domain); `robots` default `noindex, nofollow` (dapat diubah via `CGS_ROBOTS`).
> 3. **Consent Mode Awal:** `standalone` (menampilkan banner cookie agar tangkap `gclid`/`gbraid`/`wbraid` & reuse token 24 jam dapat dites di Netlify).
> 4. **Lokasi Tiket Kerja:** `netlify/issues/` (`01`–`04`).

---

### Langkah 2 · Backend Serverless: 3 Netlify Functions + `@netlify/blobs`
- **File yang akan dibuat:**
  - `lib/domain.mjs`: port langsung aturan [domain.php](../wordpress/citra-grosir/includes/domain.php):
    - Format `CG-GA{YY}{NNNN}` zona `Asia/Jakarta` (`0001`–`9999`/tahun).
    - Validasi payload (`/supplier-pakaian-dalam/`, `cta_context`, `request_id` hex/UUID `36–64`, `token` 64-hex, `click` ID regex, `consent` gating `consent_mode !== 'disabled'`).
    - Builder `wa_url` dengan nomor terkunci `6281232342785` (`+62 812-3234-2785`) dan Bearer token timing-safe (`crypto.timingSafeEqual`).
  - `lib/store.mjs`: penyimpanan di `@netlify/blobs` (`getStore({ name: 'citra-grosir', consistency: 'strong' })`):
    - **Atomic Sequence (`seq/{year}` & `meta/counters`):** Optimistic concurrency `setJSON(..., { onlyIfMatch: etag })` dengan retry loop sehingga kode `CG-GA` tidak pernah ganda walau ada klik bersamaan.
    - **Idempotency (`req/{requestHash}`):** Menjamin klik ganda dengan `request_id` sama mengembalikan kode referensi yang sama.
    - **Token Reuse 24 Jam (`tok/{tokenHash}`):** Menyimpan `{ reference_code, expires_at }` agar token browser valid dalam `<= 24` jam memakai ulang kode referensi sambil mencatat event baru.
    - **Event Log (`evt/{10-digit-change_id}`):** Terurut leksikografis untuk pagination cursor `after_change_id` + `limit` (maks. 100) oleh `/handoffs`.
    - **Lookup Reconcile (`ref/{referenceCode}`):** O(1) lookup riwayat klik iklan sebelum `paid_at` (`matched` / `not_found` / `no_eligible_click`).
    - **Rate Limit (`ratelimit/{bucket}`):** Membatasi `30 req/menit` (public) dan `120 req/menit` (private) per IP.
  - `functions/handoff.mjs` (`POST`): cek `Origin` same-origin, validasi JSON `<= 8KB`, simpan/reuse kode `CG-GA`, kembalikan `{ reference_code, expires_at, wa_url }` + header `no-store`.
  - `functions/handoffs.mjs` (`GET`): Bearer Auth `CGS_SYNC_SECRET`, validasi `after_change_id` & `limit`, kembalikan `{ success: true, data, last_change_id, has_more }`.
  - `functions/reconcile.mjs` (`POST`): Bearer Auth `CGS_SYNC_SECRET`, validasi batch `purchases` (`<= 100`, `key >= 2`, `paid_at` UTC tidak di masa depan), kembalikan hasil lookup.

---

### Langkah 3 · Pengujian Lokal & QA End-to-End (`netlify/tests/`)
- **File yang akan dibuat:**
  - `tests/blobs-mock.mjs`: implementasi in-memory `getStore` yang mendukung `etag` / `onlyIfMatch` dan `list({ prefix })` untuk mengetes kondisi race & transaksi tanpa koneksi cloud.
  - `tests/netlify.test.mjs` (`node --test`):
    1. Validasi payload, WIB rollover tahun (`2026` → `2027`), kapasitas `9999`, consent gating, dan WA URL.
    2. Simulasi concurrency (klik paralel serentak → menghasilkan `CG-GA260001`, `CG-GA260002`, dst. tanpa duplikat).
    3. Alur lengkap `POST /handoff` → `GET /handoffs` (cursor & pagination) → `POST /reconcile` (`matched`, `no_eligible_click`, `not_found`) → 401 saat secret salah.
  - Menjalankan `npm run build` di `netlify/` + cek HTTP/DOM browser statis `netlify/dist/` agar `0` console error dan `0` overflow.

---

### Langkah 4 · Panduan Deploy ke Netlify & Koneksi Google Sheets
- Menambahkan `README.md` di `netlify/` berisi langkah operasional ringkas:
  1. Deploy `netlify/` via Netlify CLI (`npx netlify deploy --prod`) atau Git (Base directory: `netlify`, Build command: `npm run build`, Publish directory: `dist`).
  2. Set Environment Variables di Netlify Dashboard:
     - `CGS_SYNC_SECRET` (minimal 32 karakter acak, mis. 64 hex)
     - `CGS_AUTH_SALT` (string acak 32+ karakter untuk HMAC)
     - `CGS_CONSENT_MODE` (`disabled` / `standalone`)
     - `CGS_ROBOTS` (`noindex, nofollow` untuk preview atau `index, follow` untuk produksi)
  3. Sambungkan Google Sheets ([apps-script/Code.gs](../apps-script/Code.gs)): ganti Script Property `CG_SYNC_API_URL` menjadi `https://<site-anda>.netlify.app/wp-json/citra-handoff/v1/handoffs` dan `CG_SYNC_API_SECRET` sesuai nilai di Netlify.
