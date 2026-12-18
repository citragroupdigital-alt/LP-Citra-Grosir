# Citra Grosir Landing Page — Edisi Netlify (Functions + Blobs)

Folder ini terisolasi sepenuhnya dari plugin WordPress (`../wordpress/`), Google Apps Script (`../apps-script/`), dan paket rilis (`../deliverables/`). Seluruh endpoint (`/wp-json/citra-handoff/v1/*`) dijalankan via **Netlify Functions** + **Netlify Blobs (`consistency: 'strong'`)** tanpa database eksternal.

---

## 1. Environment Variables di Netlify Dashboard
Buka **Site configuration → Environment variables**, lalu tambahkan:

| Variable | Wajib | Default | Keterangan |
|---|---|---|---|
| `CGS_SYNC_SECRET` | **Ya** | — | String acak min. **32 karakter** (disarankan 64 karakter hex) untuk autentikasi Bearer `/handoffs` & `/reconcile` dari Google Sheets. |
| `CGS_AUTH_SALT` | **Disarankan** | Fallback ke `CGS_SYNC_SECRET` | String acak min. 32 karakter khusus HMAC `request_id`, browser `token`, dan rate limit. |
| `CGS_CONSENT_MODE` | Tidak | `standalone` | Pilihan: `standalone` (tampil banner cookie agar bisa tes `gclid`/`gbraid`/`wbraid` & reuse token 24 jam), `external`, atau `disabled`. |
| `CGS_ROBOTS` | Tidak | `noindex, nofollow` | Isi `index` (akan berubah menjadi `index, follow, ...`) **hanya** saat siap diindeks Google. |
| `CGS_SITE_URL` | Tidak | Otomatis `URL` / `DEPLOY_PRIME_URL` Netlify | Override manual origin situs (mis. `https://supplier.citragrosir.com`) bila diperlukan. |
| `CGS_POLICY_VERSION` | Tidak | `draft-1` | Versi kebijakan privasi consent banner. |

---

## 2. Cara Deploy (Setelah Siap)
1. **Via Netlify CLI** (dari dalam folder `netlify/`):
   ```bash
   npm install
   npm test
   npx netlify init
   npx netlify deploy --prod
   ```
2. **Via Git Deploy:**
   - **Base directory:** `netlify`
   - **Build command:** `npm run build`
   - **Publish directory:** `dist`
   - **Functions directory:** `functions` (otomatis terbaca dari `netlify.toml`)

> **Catatan:** Jangan jalankan deploy sebelum `CGS_SYNC_SECRET` & `CGS_AUTH_SALT` terisi di Netlify Dashboard (tanpa kedua variabel tersebut, klik tombol WhatsApp otomatis fallback aman membuka WhatsApp CS `+62 812-3234-2785` tanpa kode referensi `CG-GA`).

---

## 3. Migrasi dari Domain Default (`*.netlify.app`) ke Custom Domain
1. Tambahkan custom domain di **Netlify → Domain management → Add a domain** dan aktifkan SSL HTTPS.
2. Netlify otomatis mengisi variable `URL` dengan custom domain baru (atau set `CGS_SITE_URL=https://domain-anda.com`).
3. Jalankan **Trigger deploy** ulang (`npm run build`) agar tag `<link rel="canonical">`, `og:url`, `og:image`, dan JSON-LD `@graph` otomatis berubah ke custom domain baru.
4. Jika halaman sudah memakai foto produk asli dan siap diindeks di custom domain tersebut, ubah `CGS_ROBOTS=index` lalu trigger re-deploy.
5. Perbarui `CG_SYNC_API_URL` di Google Apps Script agar mengarah ke custom domain baru (cursor `CG_LAST_CHANGE_ID` tidak perlu di-reset).

---

## 4. Menyambungkan ke Google Sheets (`apps-script/Code.gs`)
Kode [../apps-script/Code.gs](../apps-script/Code.gs) **tidak perlu diubah**. Cukup perbarui **Script Properties** pada proyek Apps Script Anda:
- `CG_SYNC_API_URL`: `https://<domain-netlify-anda>/wp-json/citra-handoff/v1/handoffs`
  *(Wajib HTTPS dan berakhir `/wp-json/citra-handoff/v1/handoffs`; `netlify.toml` meneruskannya lewat proxy internal `status = 200` tanpa redirect).*
- `CG_SYNC_API_SECRET`: samakan persis dengan `CGS_SYNC_SECRET` di Netlify Dashboard.
- `CG_LAST_CHANGE_ID`: `0` (untuk setup awal sheet kosong).
- `CG_SPREADSHEET_ID`: ID file Google Sheets 6-tab Anda.
- `CG_IMPORT_RULES_VERIFIED`: `false` (ubah ke `true` hanya setelah aturan konversi offline di Google Ads terverifikasi).

---

## 5. Pengujian Lokal
Jalankan seluruh test suite (build HTML, Chrome desktop/mobile + WA fallback, concurrency Blobs `CG-GA`, `/handoffs`, dan end-to-end `/reconcile` terhadap parser asli `Code.gs`) dari dalam `netlify/`:
```bash
npm test
```
