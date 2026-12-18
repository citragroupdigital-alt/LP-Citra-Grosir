<?php
defined('ABSPATH') || exit;

/**
 * Partner testimonial dataset for S08 (Testimoni Mitra).
 * Placeholder items are strictly gated to staging/local preview and omitted in active public mode
 * until replaced with verified partner quotes with written publication consent.
 * Never emit Review or AggregateRating JSON-LD from placeholder quotes.
 */
function cgs_testimonials_items() {
    return array(
        array(
            'quote' => '“Awalnya sempat ragu mau mulai kulakan online, tapi pelayanan CS Citra Grosir ramah dan responsif. Pengemasan rapi, stok pakaian dalam lengkap untuk kebutuhan toko harian.”',
            'author' => 'Pak Agus',
            'initials' => 'PA',
            'role' => 'Pemilik Toko Pakaian Dalam',
            'is_placeholder' => true,
        ),
        array(
            'quote' => '“Enak bisa mulai order dari 1 lusin dulu buat tes pasar. Setelah cocok dengan perputaran barangnya, sekarang rutin repeat order bra, celana dalam, dan kaos kaki.”',
            'author' => 'Pak Budi',
            'initials' => 'PB',
            'role' => 'Reseller & Agen Grosir',
            'is_placeholder' => true,
        ),
        array(
            'quote' => '“Proses minta katalog sampai konfirmasi ekspedisi lewat WhatsApp jelas dan cepat. Pilihan produk pelengkap seperti handuk dan sarung tangan juga membantu variasi stok toko.”',
            'author' => 'Ibu Lala',
            'initials' => 'IL',
            'role' => 'Pemilik Toko Retail',
            'is_placeholder' => true,
        ),
    );
}

/**
 * Visible testimonials gating:
 * - active mode: only non-placeholder verified entries are rendered.
 * - staging (admin) or local preview: renders all entries for layout & UX review.
 */
function cgs_visible_testimonials($s = null) {
    $s = is_array($s) ? $s : cgs_settings();
    $items = cgs_testimonials_items();
    $real = array_values(array_filter($items, function ($item) {
        return empty($item['is_placeholder']);
    }));
    if ($real) {
        return $real;
    }
    $is_staging_admin = ($s['mode'] ?? 'off') === 'staging' && function_exists('current_user_can') && current_user_can('manage_options');
    $is_preview_staging = defined('CGS_LOCAL_PREVIEW') && ($s['mode'] ?? 'staging') !== 'active';
    return ($is_staging_admin || $is_preview_staging) ? $items : array();
}
