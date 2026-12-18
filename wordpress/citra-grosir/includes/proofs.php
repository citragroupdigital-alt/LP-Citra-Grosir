<?php
defined('ABSPATH') || exit;

/**
 * Transaction Proof dataset for S08B (Bukti Transaksi Grosir Nyata).
 * Supports 3 redacted invoice/faktur slots configurable via WP Media Library (proof_0..proof_2).
 * In staging/local preview, displays structured redacted placeholder faktur cards.
 * In active public mode, renders only cards backed by real approved WP Media attachments.
 */
function cgs_proofs_items($s = null) {
    $s = is_array($s) ? $s : cgs_settings();
    $defaults = array(
        array(
            'key' => 'proof_0',
            'title' => 'Dokumentasi Transaksi Grosir',
            'sample_date' => 'Contoh Dokumentasi 1',
            'sample_products' => 'Bra Wanita, Celana Dalam & Kaos Kaki',
            'ref_label' => 'DOK-01',
        ),
        array(
            'key' => 'proof_1',
            'title' => 'Dokumentasi Transaksi Grosir',
            'sample_date' => 'Contoh Dokumentasi 2',
            'sample_products' => 'Celana Dalam Pria & Wanita Grosir',
            'ref_label' => 'DOK-02',
        ),
        array(
            'key' => 'proof_2',
            'title' => 'Dokumentasi Transaksi Grosir',
            'sample_date' => 'Contoh Dokumentasi 3',
            'sample_products' => 'Bra Wanita, Handuk & Sarung Tangan',
            'ref_label' => 'DOK-03',
        ),
    );

    $items = array();
    foreach ($defaults as $idx => $item) {
        $attachment_id = (int) ($s[$item['key']] ?? 0);
        $has_real_image = $attachment_id > 0 && wp_attachment_is_image($attachment_id);
        $raw_date = trim((string) ($s["proof_{$idx}_date"] ?? ''));
        $raw_products = trim((string) ($s["proof_{$idx}_products"] ?? ''));
        $full_url = $has_real_image ? (string) wp_get_attachment_image_url($attachment_id, 'full') : '';
        $thumb_url = $has_real_image ? (string) wp_get_attachment_image_url($attachment_id, 'large') : '';
        $items[] = array(
            'key' => $item['key'],
            'title' => $item['title'],
            'date' => $raw_date !== '' ? $raw_date : $item['sample_date'],
            'products' => $raw_products !== '' ? $raw_products : $item['sample_products'],
            'ref_label' => $item['ref_label'],
            'index' => $idx,
            'attachment_id' => $attachment_id,
            'thumb_url' => $thumb_url,
            'full_url' => $full_url,
            'is_placeholder' => !$has_real_image,
        );
    }
    return $items;
}

function cgs_visible_proofs($s = null) {
    $s = is_array($s) ? $s : cgs_settings();
    $items = cgs_proofs_items($s);
    if (($s['mode'] ?? 'off') === 'active') {
        $sig = cgs_proofs_signature($s);
        return ($sig !== '' && ($s['proofs_approved'] ?? '') === $sig) ? $items : array();
    }
    $is_staging_admin = ($s['mode'] ?? 'off') === 'staging' && function_exists('current_user_can') && current_user_can('manage_options');
    $is_preview_staging = defined('CGS_LOCAL_PREVIEW') && ($s['mode'] ?? 'staging') !== 'active';
    return ($is_staging_admin || $is_preview_staging) ? $items : array();
}

/**
 * Render an inline redacted placeholder invoice preview SVG (zero fabricated customer PII/prices).
 * Matches the approved FigCraft S08B Bukti Transaksi card visual structure.
 */
function cgs_proof_placeholder_svg($ref_label, $products_label) {
    $ref = esc_html($ref_label);
    $prod = esc_html($products_label);
    return '<svg class="cgs-proof-mock-svg" viewBox="0 0 420 260" role="img" aria-label="Placeholder faktur transaksi grosir Citra Grosir tersensor (' . $ref . ')">' .
        '<rect width="420" height="260" rx="8" fill="#FFFFFF" stroke="#E4E4E7" stroke-width="1.5"/>' .
        '<text x="20" y="30" fill="#202124" font-family="Poppins,sans-serif" font-size="11" font-weight="700">FAKTUR PENJUALAN GROSIR</text>' .
        '<text x="20" y="44" fill="#BF1E2E" font-family="Poppins,sans-serif" font-size="9" font-weight="600">CITRA GROSIR · PLACEHOLDER TERSENSOR (' . $ref . ')</text>' .
        '<rect x="20" y="52" width="110" height="10" rx="2" fill="#202124"/>' .
        '<text x="268" y="30" fill="#52525B" font-family="Poppins,sans-serif" font-size="8.5">Kepada Yth. Mitra Toko</text>' .
        '<rect x="268" y="38" width="132" height="18" rx="2" fill="#202124"/>' .
        '<line x1="20" y1="72" x2="400" y2="72" stroke="#D4D4D8" stroke-width="1"/>' .
        '<text x="20" y="85" fill="#71717A" font-family="Poppins,sans-serif" font-size="8" font-weight="600">NO</text>' .
        '<text x="48" y="85" fill="#71717A" font-family="Poppins,sans-serif" font-size="8" font-weight="600">KATEGORI / PRODUK</text>' .
        '<text x="225" y="85" fill="#71717A" font-family="Poppins,sans-serif" font-size="8" font-weight="600">QTY</text>' .
        '<text x="295" y="85" fill="#71717A" font-family="Poppins,sans-serif" font-size="8" font-weight="600">HARGA &amp; TOTAL</text>' .
        '<line x1="20" y1="92" x2="400" y2="92" stroke="#E4E4E7" stroke-width="1"/>' .
        '<rect x="20" y="102" width="18" height="7" rx="2" fill="#E4E4E7"/>' .
        '<rect x="48" y="102" width="142" height="7" rx="2" fill="#D4D4D8"/>' .
        '<rect x="225" y="102" width="38" height="7" rx="2" fill="#E4E4E7"/>' .
        '<rect x="20" y="118" width="18" height="7" rx="2" fill="#E4E4E7"/>' .
        '<rect x="48" y="118" width="156" height="7" rx="2" fill="#D4D4D8"/>' .
        '<rect x="225" y="118" width="38" height="7" rx="2" fill="#E4E4E7"/>' .
        '<rect x="20" y="134" width="18" height="7" rx="2" fill="#E4E4E7"/>' .
        '<rect x="48" y="134" width="128" height="7" rx="2" fill="#D4D4D8"/>' .
        '<rect x="225" y="134" width="38" height="7" rx="2" fill="#E4E4E7"/>' .
        '<rect x="20" y="150" width="18" height="7" rx="2" fill="#E4E4E7"/>' .
        '<rect x="48" y="150" width="150" height="7" rx="2" fill="#D4D4D8"/>' .
        '<rect x="225" y="150" width="38" height="7" rx="2" fill="#E4E4E7"/>' .
        '<rect x="20" y="166" width="18" height="7" rx="2" fill="#E4E4E7"/>' .
        '<rect x="48" y="166" width="136" height="7" rx="2" fill="#D4D4D8"/>' .
        '<rect x="225" y="166" width="38" height="7" rx="2" fill="#E4E4E7"/>' .
        '<rect x="20" y="182" width="18" height="7" rx="2" fill="#E4E4E7"/>' .
        '<rect x="48" y="182" width="144" height="7" rx="2" fill="#D4D4D8"/>' .
        '<rect x="225" y="182" width="38" height="7" rx="2" fill="#E4E4E7"/>' .
        '<rect x="288" y="98" width="112" height="98" rx="3" fill="#202124"/>' .
        '<line x1="20" y1="208" x2="400" y2="208" stroke="#E4E4E7" stroke-width="1"/>' .
        '<text x="20" y="226" fill="#52525B" font-family="Poppins,sans-serif" font-size="8.5">' . $prod . '</text>' .
        '<rect x="20" y="234" width="96" height="10" rx="2" fill="#202124"/>' .
        '<text x="242" y="226" fill="#202124" font-family="Poppins,sans-serif" font-size="8.5" font-weight="700">GRAND TOTAL</text>' .
        '<rect x="312" y="218" width="88" height="12" rx="2" fill="#202124"/>' .
        '<rect x="312" y="234" width="88" height="10" rx="2" fill="#202124"/>' .
        '</svg>';
}
