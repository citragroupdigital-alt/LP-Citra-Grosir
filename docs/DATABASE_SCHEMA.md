# Database Schema — Citra Grosir (`{prefix}cgs_*`)

Seluruh tabel dibuat oleh `cgs_install()` di [includes/store.php](file:///d:/Zakaria/LP%20CGO/wordpress/citra-grosir/includes/store.php) menggunakan `dbDelta()` dan **wajib** memakai engine `InnoDB` (aktivasi menolak otomatis jika engine bukan InnoDB).

## 1. `{prefix}cgs_references` (Registry Reference Code Unik)

| Kolom | Tipe | Aturan & Keterangan |
|---|---|---|
| `id` | `BIGINT UNSIGNED AUTO_INCREMENT` | Primary key, dipakai sebagai `(bantu) Lead ID` di tab `Klik WA`. |
| `reference_code` | `VARCHAR(11) NOT NULL` | Unique key. Format `CG-GA{YY}{NNNN}` (contoh `CG-GA260001`). |
| `token_hash` | `CHAR(64) NOT NULL DEFAULT ''` | HMAC-SHA256 browser token (plaintext tidak pernah disimpan). Dikosongkan setelah `expires_at` atau erasure. |
| `issued_at` | `DATETIME NOT NULL` | Waktu UTC terbit kode. |
| `expires_at` | `DATETIME NOT NULL` | Batas reuse kode (`issued_at + 24 jam`). |
| `updated_at` | `DATETIME NOT NULL` | Diperbarui pada setiap event handoff baru untuk kode ini. |

**Indeks:** `PRIMARY (id)`, `UNIQUE (reference_code)`, `KEY token_expiry (token_hash, expires_at)`, `KEY updated_at (updated_at)`.

## 2. `{prefix}cgs_events` (Riwayat Handoff & Snapshot Click ID)

| Kolom | Tipe | Aturan & Keterangan |
|---|---|---|
| `id` | `BIGINT UNSIGNED AUTO_INCREMENT` | Primary key sekaligus `change_id` monotonik untuk incremental sync. |
| `reference_id` | `BIGINT UNSIGNED NOT NULL` | Relasi ke `cgs_references.id`. |
| `request_hash` | `CHAR(64) NOT NULL` | Unique key (HMAC `request_id|token`) untuk idempotency retry. |
| `cta_context` | `VARCHAR(24) NOT NULL` | Konteks tombol (`header`, `hero`, `category`, `faq`, `sticky`, `final_cta`, `footer`). |
| `handoff_at` | `DATETIME NOT NULL` | Timestamp UTC handoff dicatat server. |
| `click_observed_at` | `DATETIME DEFAULT NULL` | Timestamp UTC pertama kali Click ID tersebut diamati server (tidak diperpanjang oleh klik berulang dengan Click ID identik). |
| `gclid` / `gbraid` / `wbraid` | `VARCHAR(512) NOT NULL DEFAULT ''` | Click ID iklan Google (hanya tersimpan jika `consent.advertising === true` dan `privacy_reviewed === 1`). |
| `consent_state` | `TEXT NOT NULL` | JSON snapshot status consent & `policy_version` pada saat handoff. |

**Indeks:** `PRIMARY (id)`, `UNIQUE (request_hash)`, `KEY reference_time (reference_id, handoff_at)`, `KEY handoff_at (handoff_at)`.

## 3. `{prefix}cgs_sequences` (Penomoran Atomik Tahunan WIB)

| Kolom | Tipe | Aturan & Keterangan |
|---|---|---|
| `year` | `SMALLINT UNSIGNED NOT NULL` | Primary key, tahun kalender `Asia/Jakarta` (mis. `2026`, `2027`). |
| `value` | `INT UNSIGNED NOT NULL DEFAULT 0` | Nilai urut terakhir (`1..9999`), dikunci dengan `GET_LOCK` + `SELECT ... FOR UPDATE`. Peringatan kesehatan WP Admin terpicu pada `>= 9000`. |

## 4. `{prefix}cgs_limits` (Rate Limiter Berbasis DB)

| Kolom | Tipe | Aturan & Keterangan |
|---|---|---|
| `bucket` | `CHAR(64) NOT NULL` | Primary key (HMAC-SHA256 `scope|REMOTE_ADDR|minute_bucket`). |
| `expires_at` | `DATETIME NOT NULL` | Kedaluwarsa 120 detik, dibersihkan cron harian `cgs_cleanup`. |
| `hits` | `INT UNSIGNED NOT NULL DEFAULT 0` | Counter request per menit (`<= 30` public, `<= 120` private). |

## 5. Retensi & Penghapusan Data
- **Retensi default & maksimum:** `180` hari (`cgs_settings['retention_days']`, dibatasi `1..180`).
- **Cron harian `cgs_cleanup`:** Membersihkan `cgs_limits` yang kedaluwarsa selalu; membersihkan `cgs_events`/`cgs_references` di luar masa retensi **hanya** bila `privacy_reviewed = 1` dan `cleanup_enabled = 1`, serta memperbarui `cgs_retention_cursor`.
- **Erasure terverifikasi (`cgs_erase_reference`):** Khusus admin (`manage_options`), menghapus seluruh baris `cgs_events` milik Reference Code dan mengosongkan `token_hash` tanpa mengembalikan nomor urut tahunan.
