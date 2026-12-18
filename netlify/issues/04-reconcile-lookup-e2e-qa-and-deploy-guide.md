# 04: Reconcile Lookup, End-to-End QA & Panduan Deploy

**What to build:** Proses rekonsiliasi transaksi di Google Sheets dapat mengirim batch pesanan berstatus `LUNAS` ke `POST /wp-json/citra-handoff/v1/reconcile` (rewrite internal `status = 200`, Bearer `CGS_SYNC_SECRET`) untuk mencocokkan masing-masing `reference_code` dengan klik iklan paling akhir yang terjadi sebelum waktu pembayaran (`matched`, `no_eligible_click`, atau `not_found`). Selain itu, tersedia panduan operasional singkat untuk deploy ke Netlify, pengaturan environment variables (`CGS_SYNC_SECRET`, `CGS_AUTH_SALT`, `CGS_CONSENT_MODE`, `CGS_ROBOTS`), migrasi custom domain kelak, dan penyambungan URL endpoint pada Google Sheets.

**Blocked by:** 02: Atomic CG-GA{YY}{NNNN} Handoff & 24h Token Reuse, 03: Google Sheets Batch Sync Feed (/handoffs)

**Status:** done

- [x] Endpoint `POST /wp-json/citra-handoff/v1/reconcile` mewajibkan Bearer token `CGS_SYNC_SECRET` yang valid (`401` bila gagal) dan menyertakan header `no-store`.
- [x] Batch payload `purchases` (`<= 100` item, `key >= 2`, format `CG-GA{YY}{NNNN}` valid, `paid_at` ISO UTC tidak di masa depan) divalidasi dan menolak input invalid dengan HTTP `400`.
- [x] Lookup secara akurat mengembalikan `matched` beserta `gclid`/`gbraid`/`wbraid` dan `click_observed_at` hanya untuk klik dengan `click_observed_at <= paid_at`, `no_eligible_click` bila tidak ada klik iklan yang memenuhi syarat, dan `not_found` bila kode tidak ditemukan.
- [x] Automated test lokal menjalankan simulasi alur penuh `handoff → handoffs → reconcile` hingga lulus seluruh skenario sukses dan error.
- [x] Panduan deploy Netlify tersedia lengkap mencakup daftar environment variables, cara ganti dari subdomain default Netlify ke custom domain nanti, serta langkah menyambungkan URL ke Script Properties Google Sheets tanpa menyentuh codebase WordPress maupun Apps Script.
