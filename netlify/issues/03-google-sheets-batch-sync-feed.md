# 03: Google Sheets Batch Sync Feed (/handoffs)

**What to build:** Skrip sinkronisasi Google Sheets yang sudah ada dapat menarik catatan klik WhatsApp baru secara inkremental dari `GET /wp-json/citra-handoff/v1/handoffs` (rewrite internal `status = 200` tanpa redirect, karena klien menolak HTTP redirect) memakai autentikasi Bearer token `CGS_SYNC_SECRET`. Respons mengembalikan daftar event terurut menaik berdasarkan `change_id`, `last_change_id`, dan flag `has_more` sesuai kontrak skema batch yang diharapkan Google Sheets.

**Blocked by:** 02: Atomic CG-GA{YY}{NNNN} Handoff & 24h Token Reuse

**Status:** done

- [x] Endpoint `GET /wp-json/citra-handoff/v1/handoffs` dapat diakses langsung tanpa HTTP redirect (`status = 200` rewrite) dan menyertakan header `Cache-Control: private, no-store, max-age=0`.
- [x] Permintaan tanpa atau dengan Bearer token `CGS_SYNC_SECRET` yang salah ditolak dengan HTTP `401` menggunakan perbandingan timing-safe; batas rate limit privat 120 permintaan/menit diberlakukan.
- [x] Query parameter `after_change_id` dan `limit` (`1`–`100`) divalidasi ketat dan mengembalikan status `400` bila di luar rentang atau format tidak valid.
- [x] Setiap item di `data` memuat `change_id`, `id`, `reference_code`, `gclid`, `gbraid`, `wbraid`, `created_at` (ISO UTC), `handoff_at` (ISO UTC), `landing_page` (`/supplier-pakaian-dalam/`), dan `wa_context` secara terurut menaik.
- [x] Automated test lokal memverifikasi pagination multi-halaman (`has_more: true` → `false`) dan kelulusan terhadap kontrak parser batch Google Sheets.
