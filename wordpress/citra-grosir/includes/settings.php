<?php
defined('ABSPATH') || exit;

function cgs_default_message() {
    return "Halo CS Citra Grosir, saya ingin meminta katalog dan informasi harga supplier pakaian dalam serta kaos kaki untuk kebutuhan toko/reseller saya.\n\n{reference}\n\nTerima kasih.";
}

function cgs_settings() {
    $s = array_merge(array(
        'mode' => 'off',
        'page_id' => 0,
        'phone' => CGS_WA_PHONE,
        'address' => '',
        'service_hours' => '',
        'message' => cgs_default_message(),
        'consent_mode' => 'disabled',
        'policy_version' => 'draft-1',
        'privacy_reviewed' => 0,
        'claims_reviewed' => 0,
        'assets_reviewed' => 0,
        'release_reviewed' => 0,
        'retention_days' => 180,
        'cleanup_enabled' => 0,
        'logo' => 0,
        'hero' => 0,
        'about' => 0,
        'category_0' => 0,
        'category_1' => 0,
        'category_2' => 0,
        'category_3' => 0,
        'category_4' => 0,
        'category_5' => 0,
        'proof_0' => 0,
        'proof_1' => 0,
        'proof_2' => 0,
        'proof_0_date' => '',
        'proof_0_products' => '',
        'proof_1_date' => '',
        'proof_1_products' => '',
        'proof_2_date' => '',
        'proof_2_products' => '',
        'proofs_approved' => '',
    ), (array) get_option('cgs_settings', array()));
    $s['phone'] = CGS_WA_PHONE;
    return $s;
}

function cgs_consent_mode($s = null) {
    $s = is_array($s) ? $s : cgs_settings();
    $mode = $s['consent_mode'] ?? 'disabled';
    return !empty($s['privacy_reviewed']) && in_array($mode, array('standalone', 'external'), true) ? $mode : 'disabled';
}

function cgs_proofs_signature($s = null) {
    $s = is_array($s) ? $s : cgs_settings();
    $ids = array((int) ($s['proof_0'] ?? 0), (int) ($s['proof_1'] ?? 0), (int) ($s['proof_2'] ?? 0));
    foreach ($ids as $idx => $id) {
        $date = trim((string) ($s["proof_{$idx}_date"] ?? ''));
        $prod = trim((string) ($s["proof_{$idx}_products"] ?? ''));
        if ($id <= 0 || !wp_attachment_is_image($id) || $date === '' || $prod === '' || stripos($date, 'Contoh Dokumentasi') !== false) {
            return '';
        }
    }
    return implode(',', $ids);
}

function cgs_bundled_asset($key) {
    $map = array(
        'logo' => array('rel' => 'assets/logo-citra-150.png', 'width' => 150, 'height' => 150),
    );
    if (!isset($map[$key])) {
        return null;
    }
    return file_exists(CGS_DIR . $map[$key]['rel']) ? $map[$key] : null;
}

/**
 * Sync Secret management (WP Admin hash-only storage + optional wp-config constant fallback).
 * Designed for environments without hosting / wp-config.php file access.
 */
function cgs_sync_secret_source() {
    if (defined('CGS_SYNC_SECRET') && is_string(CGS_SYNC_SECRET) && strlen(CGS_SYNC_SECRET) >= 32) {
        return 'constant';
    }
    $hash = (string) get_option('cgs_sync_secret_hash', '');
    $meta = (array) get_option('cgs_sync_secret_meta', array());
    if ($hash !== '' && ($meta['status'] ?? '') === 'active') {
        return 'admin_hash';
    }
    return 'none';
}

function cgs_has_sync_secret() {
    return cgs_sync_secret_source() !== 'none';
}

function cgs_verify_sync_secret($header) {
    $header = (string) $header;
    if (substr($header, 0, 7) !== 'Bearer ') {
        return false;
    }
    $token = substr($header, 7);
    if (strlen($token) < 32 || strlen($token) > 256) {
        return false;
    }
    $source = cgs_sync_secret_source();
    if ($source === 'constant') {
        return hash_equals((string) CGS_SYNC_SECRET, $token);
    }
    if ($source === 'admin_hash') {
        $hash = (string) get_option('cgs_sync_secret_hash', '');
        return $hash !== '' && password_verify($token, $hash);
    }
    return false;
}

function cgs_generate_sync_secret() {
    $secret = bin2hex(random_bytes(32));
    $hash = password_hash($secret, PASSWORD_DEFAULT);
    if (!$hash) {
        throw new RuntimeException('secret_hash_failed');
    }
    $meta = array(
        'status' => 'active',
        'fingerprint' => substr(hash('sha256', $secret), 0, 12),
        'created_at' => cgs_utc(time()),
        'created_by' => function_exists('get_current_user_id') ? (int) get_current_user_id() : 0,
    );
    update_option('cgs_sync_secret_hash', $hash, false);
    update_option('cgs_sync_secret_meta', $meta, false);
    return $secret;
}

function cgs_revoke_sync_secret() {
    delete_option('cgs_sync_secret_hash');
    $meta = (array) get_option('cgs_sync_secret_meta', array());
    $meta['status'] = 'revoked';
    $meta['revoked_at'] = cgs_utc(time());
    update_option('cgs_sync_secret_meta', $meta, false);
}

function cgs_release_blockers($s) {
    $errors = array();
    foreach (array(
        'privacy_reviewed' => 'Audit privacy/CMP & retensi belum disetujui',
        'claims_reviewed' => 'Audit klaim profil & keunggulan belum disetujui',
        'assets_reviewed' => 'Foto produk asli, logo & nomor CS belum disetujui',
        'release_reviewed' => 'QA, backup/restore & rollback belum disetujui eksplisit',
        'cleanup_enabled' => 'Cleanup retensi 180 hari wajib aktif',
    ) as $key => $label) {
        if (empty($s[$key])) {
            $errors[] = $label;
        }
    }
    if (!$s['page_id'] || get_post_field('post_name', $s['page_id']) !== 'supplier-pakaian-dalam' ||
        !has_shortcode((string) get_post_field('post_content', $s['page_id']), 'citra_grosir')) {
        $errors[] = 'Halaman /supplier-pakaian-dalam/ dengan shortcode [citra_grosir] belum ditautkan';
    }
    if (!get_privacy_policy_url()) {
        $errors[] = 'Halaman Privacy Policy WordPress belum dipublikasikan';
    }
    if (($s['consent_mode'] ?? 'disabled') === 'disabled') {
        $errors[] = 'Consent mode (standalone/external) belum dipilih setelah audit CMP';
    }
    if (!cgs_has_sync_secret()) {
        $errors[] = 'Sync Secret API belum dibuat (Generate via WP Admin atau CGS_SYNC_SECRET)';
    }
    foreach (array('logo', 'hero', 'about', 'category_0', 'category_1', 'category_2', 'category_3', 'category_4', 'category_5') as $key) {
        if (cgs_bundled_asset($key)) {
            continue;
        }
        if (!wp_attachment_is_image($s[$key])) {
            $errors[] = 'Aset gambar asli belum diunggah: ' . $key;
        }
    }
    return $errors;
}

function cgs_active_blocked($s = null) {
    $s = is_array($s) ? $s : cgs_settings();
    if (($s['mode'] ?? 'off') !== 'active') {
        return false;
    }
    static $memo = array();
    $key = md5(serialize($s) . '|' . cgs_sync_secret_source());
    if (!array_key_exists($key, $memo)) {
        $memo[$key] = (bool) cgs_release_blockers($s);
    }
    return $memo[$key];
}

function cgs_admin_menu() {
    $hook = add_options_page(
        'Citra Grosir Landing',
        'Citra Grosir',
        'manage_options',
        'citra-grosir',
        'cgs_admin_page'
    );
    if ($hook && function_exists('add_action')) {
        add_action('load-' . $hook, 'cgs_handle_secret_generate');
    }
}

function cgs_admin_assets($hook) {
    if ($hook !== 'settings_page_citra-grosir') {
        return;
    }
    wp_enqueue_media();
    wp_enqueue_style('citra-grosir-admin', CGS_URL . 'assets/admin.css', array(), CGS_VERSION);
    wp_enqueue_script('citra-grosir-admin', CGS_URL . 'assets/admin.js', array(), CGS_VERSION, true);
}

function cgs_save_settings() {
    if (!current_user_can('manage_options')) {
        wp_die('Tidak diizinkan.', '', array('response' => 403));
    }
    check_admin_referer('cgs_settings');
    $s = cgs_settings();
    foreach (array('address', 'service_hours', 'message', 'policy_version',
        'proof_0_date', 'proof_0_products', 'proof_1_date', 'proof_1_products', 'proof_2_date', 'proof_2_products') as $key) {
        $s[$key] = sanitize_textarea_field(wp_unslash($_POST[$key] ?? ''));
    }
    $s['phone'] = CGS_WA_PHONE;
    if (!$s['message'] || strpos($s['message'], '{reference}') === false || !$s['policy_version']) {
        wp_die('Template pesan wajib memuat {reference} dan versi kebijakan consent wajib diisi.');
    }
    foreach (array('privacy_reviewed', 'claims_reviewed', 'assets_reviewed', 'release_reviewed', 'cleanup_enabled') as $key) {
        $s[$key] = isset($_POST[$key]) ? 1 : 0;
    }
    foreach (array('page_id', 'logo', 'hero', 'about',
        'category_0', 'category_1', 'category_2', 'category_3', 'category_4', 'category_5',
        'proof_0', 'proof_1', 'proof_2') as $key) {
        $s[$key] = absint($_POST[$key] ?? 0);
    }
    $sig = cgs_proofs_signature($s);
    if (isset($_POST['proofs_approve_now'])) {
        $s['proofs_approved'] = $sig;
    } elseif ($sig === '' || ($s['proofs_approved'] ?? '') !== $sig) {
        $s['proofs_approved'] = '';
    }
    $s['retention_days'] = max(1, min(180, absint($_POST['retention_days'] ?? 180)));
    $s['consent_mode'] = in_array($_POST['consent_mode'] ?? '', array('disabled', 'standalone', 'external'), true)
        ? $_POST['consent_mode']
        : 'disabled';
    $s['mode'] = in_array($_POST['mode'] ?? '', array('off', 'staging', 'active'), true)
        ? $_POST['mode']
        : 'off';
    if ($s['mode'] === 'active' && ($errors = cgs_release_blockers($s))) {
        wp_die('Mode Active diblokir sampai seluruh prasyarat selesai: ' . esc_html(implode('; ', $errors)));
    }
    update_option('cgs_settings', $s, false);
    wp_safe_redirect(admin_url('options-general.php?page=citra-grosir&saved=1'));
    exit;
}

function cgs_handle_secret_generate() {
    if (($_SERVER['REQUEST_METHOD'] ?? '') !== 'POST' || ($_POST['cgs_action'] ?? '') !== 'cgs_secret_generate') {
        return;
    }
    if (!current_user_can('manage_options')) {
        wp_die('Tidak diizinkan.', '', array('response' => 403));
    }
    check_admin_referer('cgs_secret_generate');
    if (function_exists('nocache_headers')) {
        nocache_headers();
    }
    $GLOBALS['cgs_once_secret'] = cgs_generate_sync_secret();
}

function cgs_handle_secret_revoke() {
    if (!current_user_can('manage_options')) {
        wp_die('Tidak diizinkan.', '', array('response' => 403));
    }
    check_admin_referer('cgs_secret_revoke');
    cgs_revoke_sync_secret();
    unset($GLOBALS['cgs_once_secret']);
    wp_safe_redirect(admin_url('options-general.php?page=citra-grosir&secret=revoked'));
    exit;
}

function cgs_handle_erase() {
    if (!current_user_can('manage_options')) {
        wp_die('Tidak diizinkan.', '', array('response' => 403));
    }
    check_admin_referer('cgs_erase');
    $code = strtoupper(trim(sanitize_text_field(wp_unslash($_POST['reference_code'] ?? ''))));
    if (!cgs_valid_reference($code)) {
        wp_die('Format Reference Code tidak valid (contoh: CG-GA260001).', '', array('response' => 400));
    }
    $erased = cgs_erase_reference($code);
    wp_safe_redirect(admin_url('options-general.php?page=citra-grosir&erased=' . ($erased ? '1' : '0')));
    exit;
}

function cgs_admin_page() {
    if (!current_user_can('manage_options')) {
        return;
    }
    $s = cgs_settings();
    $blockers = cgs_release_blockers($s);
    $secret_source = cgs_sync_secret_source();
    $secret_meta = (array) get_option('cgs_sync_secret_meta', array());
    $once_secret = (string) ($GLOBALS['cgs_once_secret'] ?? '');
    unset($GLOBALS['cgs_once_secret']);
    $proofs_sig = cgs_proofs_signature($s);
    $proofs_ready = $proofs_sig !== '' && ($s['proofs_approved'] ?? '') === $proofs_sig;

    echo '<div class="wrap"><h1>Citra Grosir — Landing &amp; Offline Attribution</h1>';
    echo '<p>Default plugin <strong>off</strong>. Mode <strong>staging</strong> hanya dapat dilihat admin (<code>manage_options</code>) dan otomatis <code>noindex</code>. Jangan mengaktifkan mode <strong>active</strong> sebelum seluruh prasyarat di bawah selesai.</p>';

    if ($once_secret !== '') {
        echo '<div class="notice notice-warning cgs-secret-once"><p><strong>SALIN SYNC SECRET SEKARANG (HANYA DITAMPILKAN SATU KALI DI RESPONS INI):</strong></p>';
        echo '<div class="cgs-secret-copy-row"><code id="cgs-once-secret">' . esc_html($once_secret) . '</code> ';
        echo '<button type="button" class="button button-secondary" data-cgs-copy-secret>Salin Secret</button></div>';
        echo '<p class="description">Simpan nilai ini ke Google Apps Script → Script Properties <code>CG_SYNC_API_SECRET</code>. Nilai plaintext tidak disimpan di database/transient WordPress (hanya hash). <strong>Jangan me-refresh halaman ini</strong> karena pengiriman ulang form akan menerbitkan secret baru.</p></div>';
    }

    echo '<div class="cgs-admin-cards">';
    echo '<div class="cgs-admin-card"><h2>Status Integrasi</h2>';
    echo '<p>Schema: <strong>' . esc_html(get_option('cgs_schema', 'belum dibuat')) .
        '</strong> · Sync terakhir (UTC): <strong>' . esc_html(get_option('cgs_last_sync', 'belum')) .
        '</strong> · Kesehatan: <strong>' . esc_html(get_option('cgs_health', 'OK')) . '</strong></p>';
    echo '<p>Endpoint Sync: <code>' . esc_html(rest_url('citra-handoff/v1/handoffs')) . '</code></p>';
    echo '<h3>Sync Secret API (Bearer Auth)</h3>';
    if ($secret_source === 'constant') {
        echo '<span class="cgs-admin-badge cgs-admin-badge-ok">Aktif via CGS_SYNC_SECRET (wp-config.php)</span>';
        echo '<p class="description">Override konstanta <code>CGS_SYNC_SECRET</code> aktif. Manajemen secret di WP Admin dinonaktifkan selama konstanta terpasang.</p>';
    } elseif ($secret_source === 'admin_hash') {
        echo '<span class="cgs-admin-badge cgs-admin-badge-ok">Aktif (Hash WP Admin)</span>';
        echo '<p>Fingerprint: <code>' . esc_html((string) ($secret_meta['fingerprint'] ?? '-')) . '</code> · Dibuat (UTC): <strong>' . esc_html((string) ($secret_meta['created_at'] ?? '-')) . '</strong></p>';
    } else {
        echo '<span class="cgs-admin-badge cgs-admin-badge-warn">Belum Aktif</span>';
        echo '<p class="description">Buat Sync Secret melalui tombol di bawah untuk mengautentikasi Google Apps Script tanpa memerlukan akses hosting/<code>wp-config.php</code>.</p>';
    }
    if ($secret_source !== 'constant') {
        echo '<div class="cgs-secret-actions">';
        echo '<form method="post" action="' . esc_url(admin_url('options-general.php?page=citra-grosir')) . '" style="display:inline-block;margin-right:8px;">';
        echo '<input type="hidden" name="cgs_action" value="cgs_secret_generate">';
        wp_nonce_field('cgs_secret_generate');
        $btn_label = $secret_source === 'admin_hash' ? 'Rotate Sync Secret' : 'Generate Sync Secret';
        echo '<button type="submit" class="button button-primary">' . esc_html($btn_label) . '</button></form>';
        if ($secret_source === 'admin_hash') {
            echo '<form method="post" action="' . esc_url(admin_url('admin-post.php')) . '" style="display:inline-block;">';
            echo '<input type="hidden" name="action" value="cgs_secret_revoke">';
            wp_nonce_field('cgs_secret_revoke');
            echo '<button type="submit" class="button">Revoke Secret</button></form>';
        }
        echo '</div>';
    }
    echo '</div>';

    echo '<div class="cgs-admin-card"><h2>Kesiapan Go-Live (Mode Active)</h2>';
    if (!$blockers) {
        echo '<span class="cgs-admin-badge cgs-admin-badge-ok">Siap rilis (0 blocker)</span><p>Seluruh prasyarat rilis terpenuhi.</p>';
    } else {
        echo '<span class="cgs-admin-badge cgs-admin-badge-warn">' . count($blockers) . ' blocker tersisa</span><ul class="cgs-admin-blockers">';
        foreach ($blockers as $b) {
            echo '<li>' . esc_html($b) . '</li>';
        }
        echo '</ul>';
    }
    echo '</div></div>';

    echo '<form method="post" action="' . esc_url(admin_url('admin-post.php')) . '"><input type="hidden" name="action" value="cgs_settings">';
    wp_nonce_field('cgs_settings');
    echo '<table class="form-table">';
    foreach (array(
        'mode' => array('off', 'staging', 'active'),
        'consent_mode' => array('disabled', 'standalone', 'external'),
    ) as $key => $choices) {
        echo '<tr><th><label for="cgs-' . esc_attr($key) . '">' . esc_html($key) . '</label></th><td><select id="cgs-' . esc_attr($key) . '" name="' . esc_attr($key) . '">';
        foreach ($choices as $choice) {
            echo '<option value="' . esc_attr($choice) . '" ' . selected($s[$key], $choice, false) . '>' . esc_html($choice) . '</option>';
        }
        echo '</select></td></tr>';
    }
    echo '<tr><th>WhatsApp CS Resmi</th><td><code>+62 812-3234-2785 (' . esc_html(CGS_WA_PHONE) . ')</code> <span class="description">Terkunci sesuai kontrak owner</span></td></tr>';

    $fields = array(
        'page_id' => array('ID Halaman /supplier-pakaian-dalam/', 'number'),
        'address' => array('Alamat operasional terverifikasi (opsional untuk JSON-LD & Tentang Kami)', 'textarea'),
        'service_hours' => array('Jam layanan CS terverifikasi (opsional)', 'text'),
        'message' => array('Template Pesan WA (wajib memuat {reference})', 'textarea'),
        'policy_version' => array('Versi kebijakan consent', 'text'),
        'retention_days' => array('Retensi DB dalam hari (maks. 180)', 'number'),
        'logo' => array('Logo Citra Grosir (opsional override aset bundel)', 'media'),
        'hero' => array('Foto Hero 1:1 (wajib foto asli sebelum Active)', 'media'),
        'about' => array('Foto Profil/Gudang 4:5 (wajib foto asli sebelum Active)', 'media'),
        'category_0' => array('Foto Kategori 1 — Bra Wanita (4:5)', 'media'),
        'category_1' => array('Foto Kategori 2 — Celana Dalam Pria (4:5)', 'media'),
        'category_2' => array('Foto Kategori 3 — Celana Dalam Wanita (4:5)', 'media'),
        'category_3' => array('Foto Kategori 4 — Kaos Kaki (4:5)', 'media'),
        'category_4' => array('Foto Kategori 5 — Handuk (4:5)', 'media'),
        'category_5' => array('Foto Kategori 6 — Sarung Tangan (4:5)', 'media'),
        'proof_0' => array('Foto Bukti Transaksi 1 — Faktur tersensor (opsional)', 'media'),
        'proof_0_date' => array('Label Tanggal Bukti Transaksi 1', 'text'),
        'proof_0_products' => array('Ringkasan Produk Bukti Transaksi 1', 'text'),
        'proof_1' => array('Foto Bukti Transaksi 2 — Faktur tersensor (opsional)', 'media'),
        'proof_1_date' => array('Label Tanggal Bukti Transaksi 2', 'text'),
        'proof_1_products' => array('Ringkasan Produk Bukti Transaksi 2', 'text'),
        'proof_2' => array('Foto Bukti Transaksi 3 — Faktur tersensor (opsional)', 'media'),
        'proof_2_date' => array('Label Tanggal Bukti Transaksi 3', 'text'),
        'proof_2_products' => array('Ringkasan Produk Bukti Transaksi 3', 'text'),
    );

    foreach ($fields as $key => $meta) {
        list($label, $type) = $meta;
        echo '<tr><th><label for="cgs-' . esc_attr($key) . '">' . esc_html($label) . '</label></th><td>';
        if ($type === 'textarea') {
            echo '<textarea rows="' . ($key === 'message' ? '5' : '2') . '" class="large-text" id="cgs-' . esc_attr($key) . '" name="' . esc_attr($key) . '">' . esc_textarea((string) $s[$key]) . '</textarea>';
        } elseif ($type === 'media') {
            $id = (int) $s[$key];
            $thumb = wp_attachment_is_image($id)
                ? wp_get_attachment_image($id, 'thumbnail')
                : (cgs_bundled_asset($key) ? 'Bundel' : 'Kosong');
            echo '<div class="cgs-media-field"><div class="cgs-media-preview">' . $thumb . '</div>';
            echo '<input type="number" min="0" class="small-text" id="cgs-' . esc_attr($key) . '" name="' . esc_attr($key) . '" value="' . esc_attr((string) $id) . '">';
            echo '<button type="button" class="button button-secondary" data-cgs-media-pick>Pilih Gambar</button>';
            echo '<button type="button" class="button" data-cgs-media-clear>Hapus</button></div>';
        } else {
            $attrs = $key === 'retention_days' ? ' min="1" max="180"' : ($type === 'number' ? ' min="0"' : '');
            echo '<input type="' . esc_attr($type) . '"' . $attrs . ' class="regular-text cgs-admin-input" id="cgs-' . esc_attr($key) . '" name="' . esc_attr($key) . '" value="' . esc_attr((string) $s[$key]) . '">';
        }
        echo '</td></tr>';
    }

    echo '<tr><th>proofs_approved</th><td>';
    echo '<p><span class="cgs-admin-badge ' . ($proofs_ready ? 'cgs-admin-badge-ok' : 'cgs-admin-badge-warn') . '">' .
        ($proofs_ready ? 'Disetujui untuk ID: ' . esc_html($proofs_sig) : 'Belum disetujui (tersembunyi pada mode Active)') . '</span></p>';
    echo '<label><input type="checkbox" name="proofs_approve_now" value="1"> Setujui 3 faktur tersensor &amp; label saat ini untuk ditampilkan pada mode Active</label>';
    echo '</td></tr>';

    foreach (array(
        'privacy_reviewed' => 'Audit privacy/CMP, GTM/PixelYourSite, dan retensi disetujui',
        'claims_reviewed' => 'Profil usaha, statistik, dan keunggulan disetujui owner',
        'assets_reviewed' => 'Foto produk asli, logo, faktur tersensor, dan nomor CS disetujui',
        'release_reviewed' => 'QA, backup/restore, rollback, dan rilis disetujui eksplisit',
        'cleanup_enabled' => 'Jalankan cron cleanup retensi harian (maks. 180 hari)',
    ) as $key => $label) {
        echo '<tr><th>' . esc_html($key) . '</th><td><label><input type="checkbox" name="' . esc_attr($key) . '" value="1" ' . checked($s[$key], 1, false) . '> ' . esc_html($label) . '</label></td></tr>';
    }
    echo '</table>';
    submit_button('Simpan Pengaturan Citra Grosir');
    echo '</form></div>';

    if (get_option('cgs_schema') === '1') {
        global $wpdb;
        $events = cgs_table('events');
        $refs = cgs_table('references');
        $count = (int) $wpdb->get_var("SELECT COUNT(*) FROM $events");
        $references = (int) $wpdb->get_var("SELECT COUNT(*) FROM $refs");
        echo '<div class="wrap"><h2>Riwayat Handoff (Admin)</h2><p>' . esc_html((string) $references) . ' kode unik · ' . esc_html((string) $count) . ' event tersimpan dalam masa retensi. Klik CTA WhatsApp bukan bukti chat terkirim maupun Purchase.</p>';
        $rows = $wpdb->get_results("SELECT e.id,r.reference_code,e.cta_context,e.handoff_at FROM $events e JOIN $refs r ON r.id=e.reference_id ORDER BY e.id DESC LIMIT 20", ARRAY_A);
        echo '<table class="widefat striped"><thead><tr><th>Event ID</th><th>Reference Code</th><th>CTA Context</th><th>Waktu UTC</th></tr></thead><tbody>';
        foreach ((array) $rows as $row) {
            echo '<tr>';
            foreach ($row as $value) {
                echo '<td>' . esc_html((string) $value) . '</td>';
            }
            echo '</tr>';
        }
        echo '</tbody></table>';
        echo '<h3>Penghapusan Data Terverifikasi</h3><p>Menghapus riwayat event dan token browser untuk satu Reference Code tanpa membebaskan nomor urut tahunan. Jika kode sudah tersinkron ke Google Sheets, redaksi baris terkait di tab Klik WA sesuai SOP.</p>';
        echo '<form method="post" action="' . esc_url(admin_url('admin-post.php')) . '"><input type="hidden" name="action" value="cgs_erase">';
        wp_nonce_field('cgs_erase');
        echo '<label for="cgs-erase-code">Reference Code </label><input type="text" id="cgs-erase-code" name="reference_code" pattern="CG-GA[0-9]{6}" placeholder="CG-GA260001" required> ';
        submit_button('Hapus Riwayat Kode', 'secondary', 'submit', false);
        echo '</form></div>';
    }
}
