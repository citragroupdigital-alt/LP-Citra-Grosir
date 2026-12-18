# REST API Contract — `/wp-json/citra-handoff/v1/`

Semua endpoint berada di bawah namespace WordPress REST `citra-handoff/v1`, menolak permintaan bila `mode === 'off'` (`503`), mewajibkan HTTPS pada non-local (`403`), dan menyertakan header respons:
- `Cache-Control: private, no-store, max-age=0`
- `Pragma: no-cache`
- `X-Content-Type-Options: nosniff`

## 1. `POST /wp-json/citra-handoff/v1/handoff` (Public Landing Endpoint)
Dipanggil browser saat pengunjung mengeklik tombol CTA WhatsApp pada `/supplier-pakaian-dalam/`.

**Kontrol Akses & Validasi:**
- Mode `staging`: hanya admin (`manage_options`), selain itu `403`.
- Header `Origin` wajib sama persis dengan origin situs (`https://citragrosir.com`).
- Header `Content-Type` wajib `application/json`, ukuran body `<= 8192` byte.
- Rate limit: `30` request/menit per hash HMAC IP (`REMOTE_ADDR`).
- Allowlist field body: `request_id`, `token`, `cta_context`, `landing_path`, `consent`, `click`. Field asing ditolak `400`.
- `landing_path` wajib `/supplier-pakaian-dalam/`.
- `cta_context` wajib salah satu dari: `header`, `hero`, `category`, `faq`, `sticky`, `final_cta`, `footer`.
- Jika `consent.advertising !== true` atau `privacy_reviewed === 0`, `click` otomatis dikosongkan (`gclid/gbraid/wbraid = ""`). Jika `consent.storage !== true`, `token` otomatis dikosongkan.

**Contoh Request:**
```json
{
  "request_id": "a1b2c3d4e5f6a1b2c3d4e5f6a1b2c3d4e5f6a1b2c3d4e5f6",
  "token": "64-hex-browser-token-or-empty-string",
  "cta_context": "final_cta",
  "landing_path": "/supplier-pakaian-dalam/",
  "consent": {
    "storage": true,
    "advertising": true,
    "analytics": false,
    "version": "draft-1"
  },
  "click": {
    "gclid": "Cj0KCQiA...",
    "gbraid": "",
    "wbraid": ""
  }
}
```

**Respons `200 OK`:**
```json
{
  "reference_code": "CG-GA260001",
  "expires_at": "2026-11-20T03:00:00Z",
  "wa_url": "https://wa.me/6281232342785?text=Halo%20CS%20Citra%20Grosir..."
}
```

**Fallback Frontend:** Pada HTTP `4xx`/`5xx`, timeout `2500ms`, atau error jaringan, browser **tetap** membuka `https://wa.me/6281232342785?text=...` tanpa baris `{reference}`.

---

## 2. `GET /wp-json/citra-handoff/v1/handoffs` (Private Incremental Sync)
Dipanggil oleh Google Apps Script tiap 15 menit untuk memperbarui tab `Klik WA`.

**Autentikasi:**
- Header wajib: `Authorization: Bearer <64-char-secret>`
- Diverifikasi lewat `cgs_verify_sync_secret()` (hash `password_verify` di `cgs_sync_secret_hash`, atau konstanta `CGS_SYNC_SECRET` bila didefinisikan).
- Rate limit: `120` request/menit.

**Query Params:**
- `after_change_id` (integer `>= 0`, default `0`)
- `limit` (integer `1..100`, default `100`)

**Respons `200 OK`:**
```json
{
  "success": true,
  "data": [
    {
      "change_id": 15,
      "id": 7,
      "reference_code": "CG-GA260007",
      "gclid": "Cj0KCQiA...",
      "gbraid": "",
      "wbraid": "",
      "created_at": "2026-11-19T03:00:00Z",
      "handoff_at": "2026-11-19T03:00:00Z",
      "landing_page": "/supplier-pakaian-dalam/",
      "wa_context": "final_cta"
    }
  ],
  "last_change_id": 15,
  "has_more": false
}
```

**Kode Error Khusus:**
- `401 cgs_unauthorized`: Secret salah, kosong, atau sudah di-revoke.
- `410 cgs_cursor_expired`: Cursor `after_change_id` berada di bawah batas retensi cleanup (`cgs_retention_cursor`); admin wajib audit sebelum reset cursor.

---

## 3. `POST /wp-json/citra-handoff/v1/reconcile` (Private Historical Lookup)
Dipanggil oleh Google Apps Script untuk mencocokkan baris `Closing` (`LUNAS`) terhadap klik iklan historis yang diamati server **sebelum atau sama dengan** `paid_at`.

**Autentikasi:** `Authorization: Bearer <secret>` (sama dengan `/handoffs`), maks. `100` item per batch (`<= 32768` byte).

**Contoh Request:**
```json
{
  "purchases": [
    {
      "key": 2,
      "reference_code": "CG-GA260007",
      "paid_at": "2026-11-19T05:30:00Z"
    }
  ]
}
```

**Respons `200 OK`:**
```json
{
  "success": true,
  "data": [
    {
      "key": 2,
      "status": "matched",
      "event_id": 15,
      "reference_id": 7,
      "gclid": "Cj0KCQiA...",
      "gbraid": "",
      "wbraid": "",
      "click_observed_at": "2026-11-19T03:00:00Z"
    }
  ]
}
```

Nilai `status` yang mungkin:
- `matched`: Ditemukan event handoff dengan Click ID valid di mana `handoff_at <= paid_at` dan `click_observed_at <= paid_at` (diambil yang terbaru sebelum `paid_at`).
- `no_eligible_click`: Kode referensi ada, tetapi tidak ada Click ID iklan sebelum `paid_at` (termasuk jika kode sudah dihapus lewat erasure admin).
- `not_found`: Kode referensi tidak ditemukan di database atau sudah melewati masa retensi.
