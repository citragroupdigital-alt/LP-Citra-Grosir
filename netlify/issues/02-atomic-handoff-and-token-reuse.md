# 02: Atomic CG-GA{YY}{NNNN} Handoff & 24h Token Reuse

**What to build:** Saat pengunjung menyetujui penyimpanan iklan di banner consent `standalone` lalu mengklik CTA **Minta Katalog Grosir**, permintaan `POST` ke `/wp-json/citra-handoff/v1/handoff` diteruskan melalui internal proxy (`status = 200`, tanpa redirect) ke Netlify Function yang tersimpan di `@netlify/blobs` dengan *strong consistency*. Sistem menerbitkan kode referensi unik berurutan `CG-GA{YY}{NNNN}` (`0001`–`9999` per tahun WIB), menerapkan idempotency per `request_id`, menggunakan kembali kode yang sama dalam jendela 24 jam untuk browser token yang valid sambil tetap mencatat event klik baru, memfilter ID klik iklan (`gclid`/`gbraid`/`wbraid`) hanya saat consent `advertising` aktif, menerapkan rate limit publik, dan mengembalikan `wa_url` CS resmi `+62 812-3234-2785` yang memuat kode referensi tersebut.

**Blocked by:** 01: Static Landing Page + WhatsApp Fallback Live

**Status:** done

- [x] Rewrite internal `status = 200` melayani `POST /wp-json/citra-handoff/v1/handoff` dengan header `Cache-Control: private, no-store, max-age=0` dan validasi origin same-origin.
- [x] Penomoran tahunan `CG-GA{YY}{NNNN}` memakai zona waktu `Asia/Jakarta` (termasuk rollover pergantian tahun WIB) dan *optimistic concurrency* (`etag` / `onlyIfMatch`) sehingga dua klik bersamaan tidak pernah menghasilkan kode kembar.
- [x] Klik ulang dengan `request_id` sama mengembalikan hasil idempoten tanpa membuat event ganda; klik baru dengan browser token valid dalam `<= 24` jam me-reuse `reference_code` yang sama dengan `change_id` baru dan mewarisi atau memperbarui parameter klik iklan saat consent `advertising` aktif.
- [x] Ketika banner consent `standalone` ditolak, `token` dan `gclid`/`gbraid`/`wbraid` tidak dikirim maupun disimpan di Blobs, namun kode referensi tetap diterbitkan untuk alur pelayanan CS.
- [x] Payload tidak valid ditolak dengan HTTP `400`, rate limit melebihi 30 permintaan/menit ditolak dengan `429`, dan kapasitas `> 9999` ditangani dengan fail-safe agar frontend otomatis fallback ke WhatsApp tanpa kode.
- [x] Teruji oleh automated test lokal (termasuk simulasi concurrency paralel) menggunakan mock Netlify Blobs.
