# Citra Grosir — Edisi Vercel (`vercel/`)

Folder terisolasi untuk deployment landing page `/supplier-pakaian-dalam/` beserta API atribusi offline WhatsApp (`CG-GA{YY}{NNNN}`) di **Vercel** menggunakan **Vercel Functions (Node.js Fluid Compute)** + **Vercel Private Blob (`@vercel/blob`)**.

Folder ini tidak mengubah file apa pun di `wordpress/`, `apps-script/`, `deliverables/`, maupun `netlify/`.

## Konfigurasi Project Vercel
- **Root Directory:** `vercel` (dengan `sourceFilesOutsideRootDirectory: true` agar `scripts/build.mjs` mengambil HTML & aset terbaru dari `../netlify/src/`).
- **Build Command:** `npm run build`
- **Output Directory:** `dist`
- **Storage:** Vercel Blob (`access: "private"`) terhubung ke project (`BLOB_READ_WRITE_TOKEN` / `BLOB_STORE_ID` + OIDC).

## Environment Variables
- `CGS_SYNC_SECRET` — minimal 32 karakter acak (Bearer token untuk `Code.gs` Google Sheets).
- `CGS_AUTH_SALT` — minimal 32 karakter acak (HMAC salt untuk hash token browser & rate limit IP).
- `CGS_CONSENT_MODE` — `standalone` (default), `external`, atau `disabled`.
- `CGS_ROBOTS` — `noindex` (default aman) atau `index` saat domain produksi siap diindeks.
- `CGS_SITE_URL` — opsional (mis. `https://citragrosir.com`), otomatis fallback ke `VERCEL_PROJECT_PRODUCTION_URL`.

## Endpoint Kompatibel `apps-script/Code.gs` (Tanpa Redirect)
- `GET /supplier-pakaian-dalam/` → Landing page utama (`200 OK`)
- `POST /wp-json/citra-handoff/v1/handoff` → Alokasi atomik `CG-GA{YY}{NNNN}` + URL WA CS resmi `6281232342785`
- `GET /wp-json/citra-handoff/v1/handoffs` → Batch sync ke tab `Klik WA` (`Authorization: Bearer <CGS_SYNC_SECRET>`)
- `POST /wp-json/citra-handoff/v1/reconcile` → Rekonsiliasi pembayaran lunas ke klik iklan terakhir yang sah (`Authorization: Bearer <CGS_SYNC_SECRET>`)
