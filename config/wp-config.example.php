<?php
/**
 * OPSIONAL — Hanya digunakan bila suatu saat tim memiliki akses hosting / wp-config.php.
 *
 * Untuk kondisi Citra Grosir saat ini (hanya akses WP Admin, tanpa akses hosting):
 * Anda TIDAK perlu menyunting wp-config.php. Gunakan tombol "Generate Sync Secret"
 * di WP Admin → Settings → Citra Grosir (secret disimpan dalam bentuk hash aman di wp_options).
 *
 * Jika di kemudian hari Anda ingin memindahkan secret ke wp-config.php,
 * tempel baris di bawah tepat sebelum "/* That's all, stop editing! *\/"
 * dengan nilai 64 karakter hex acak (bukan nilai contoh ini):
 */

// define('CGS_SYNC_SECRET', 'GANTI_DENGAN_64_KARAKTER_HEX_ACAK_MINIMAL_32_KARAKTER');
