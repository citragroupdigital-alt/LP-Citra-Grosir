<?php
defined('ABSPATH') || exit;

function cgs_is_page() {
    $s = cgs_settings();
    return $s['mode'] !== 'off' && $s['page_id'] > 0 && is_page($s['page_id']) &&
        get_post_field('post_name', $s['page_id']) === 'supplier-pakaian-dalam' &&
        has_shortcode((string) get_post_field('post_content', $s['page_id']), 'citra_grosir');
}

function cgs_template($template) {
    if (!cgs_is_page()) {
        return $template;
    }
    $s = cgs_settings();
    if ($s['mode'] === 'staging' && !current_user_can('manage_options')) {
        wp_die('Halaman sedang dipersiapkan.', 'Citra Grosir', array('response' => 503));
    }
    if (cgs_active_blocked($s)) {
        wp_die('Halaman sedang dipersiapkan.', 'Citra Grosir', array('response' => 503));
    }
    if ($s['mode'] === 'staging') {
        nocache_headers();
    }
    return CGS_DIR . 'templates/page.php';
}

function cgs_assets() {
    if (!cgs_is_page()) {
        return;
    }
    $s = cgs_settings();
    if ($s['mode'] === 'staging' && !current_user_can('manage_options')) {
        return;
    }
    if (cgs_active_blocked($s)) {
        return;
    }
    wp_enqueue_style('citra-grosir', CGS_URL . 'assets/landing.css', array(), CGS_VERSION);
    wp_enqueue_script('citra-grosir', CGS_URL . 'assets/landing.js', array(), CGS_VERSION, true);
    wp_add_inline_script('citra-grosir', 'window.CGS=' . wp_json_encode(array(
        'endpoint' => rest_url('citra-handoff/v1/handoff'),
        'fallback' => cgs_wa_url(),
        'consentMode' => cgs_consent_mode($s),
        'policyVersion' => $s['policy_version'],
        'landingPath' => '/supplier-pakaian-dalam/',
        'nonce' => current_user_can('manage_options') ? wp_create_nonce('wp_rest') : '',
    ), JSON_HEX_TAG | JSON_HEX_AMP | JSON_HEX_APOS | JSON_HEX_QUOT) . ';', 'before');
}

/**
 * Render landing images following modern-web-guidance/optimize-image-priority:
 * - 'lcp': fetchpriority="high", NO loading="lazy" (used ONLY for Hero LCP photo).
 * - 'lazy': loading="lazy" ONLY, omit fetchpriority (used for below-the-fold category/about photos).
 */
function cgs_image($key, $label, $priority = 'lazy', $alt = '') {
    $s = cgs_settings();
    $sizes = ($key === 'hero' || $key === 'about')
        ? '(max-width: 768px) 100vw, 50vw'
        : '(max-width: 1023px) 84vw, 31vw';
    $alt_text = $alt ?: $label;
    $cls = 'cgs-photo' . ($key === 'hero' ? ' cgs-hero-photo' : ($key === 'about' ? ' cgs-about-photo' : ''));

    $attrs = array('alt' => $alt_text, 'class' => $cls, 'sizes' => $sizes, 'decoding' => 'async');
    if ($priority === 'lcp') {
        $attrs['fetchpriority'] = 'high';
        $attrs['loading'] = false;
    } else {
        $attrs['loading'] = 'lazy';
    }

    if (wp_attachment_is_image($s[$key] ?? 0)) {
        echo wp_get_attachment_image((int) $s[$key], 'large', false, $attrs);
        return;
    }

    $ratio_note = $key === 'hero' ? 'Slot Foto 1:1' : 'Slot Foto 4:5';
    echo '<div class="cgs-placeholder" role="img" aria-label="' . esc_attr('Placeholder ' . $label) . '">';
    echo '<span class="cgs-placeholder-mark" aria-hidden="true">CITRA GROSIR</span>';
    echo '<span class="cgs-placeholder-title">' . esc_html($label) . '</span>';
    echo '<small class="cgs-placeholder-note">' . esc_html($ratio_note . ' · Foto asli akan diunggah via WP Media') . '</small>';
    echo '</div>';
}

function cgs_icon($name, $size = 20) {
    $paths = array(
        'shield-check' => '<path d="M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z"/><path d="m9 12 2 2 4-4"/>',
        'tag' => '<path d="M12.586 2.586A2 2 0 0 0 11.172 2H4a2 2 0 0 0-2 2v7.172a2 2 0 0 0 .586 1.414l8.704 8.704a2.426 2.426 0 0 0 3.42 0l6.58-6.58a2.426 2.426 0 0 0 0-3.42z"/><circle cx="7.5" cy="7.5" r=".5" fill="currentColor"/>',
        'truck' => '<path d="M14 18V6a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2v11a1 1 0 0 0 1 1h2"/><path d="M15 18H9"/><path d="M19 18h2a1 1 0 0 0 1-1v-3.65a1 1 0 0 0-.22-.624l-3.48-4.35A1 1 0 0 0 17.52 8H14"/><circle cx="17" cy="18" r="2"/><circle cx="7" cy="18" r="2"/>',
        'headset' => '<path d="M3 11h3a2 2 0 0 1 2 2v3a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-5Zm0 0a9 9 0 1 1 18 0m0 0v5a2 2 0 0 1-2 2h-1a2 2 0 0 1-2-2v-3a2 2 0 0 1 2-2h3Z"/><path d="M21 16v2a4 4 0 0 1-4 4h-5"/>',
        'arrow-up-right' => '<path d="M7 7h10v10"/><path d="M7 17 17 7"/>',
        'arrow-down' => '<path d="M12 5v14"/><path d="m19 12-7 7-7-7"/>',
        'chevron-down' => '<path d="m6 9 6 6 6-6"/>',
        'chevron-left' => '<path d="m15 18-6-6 6-6"/>',
        'chevron-right' => '<path d="m9 18 6-6-6-6"/>',
        'x' => '<path d="M18 6 6 18"/><path d="m6 6 12 12"/>',
        'cookie' => '<path d="M12 2a10 10 0 1 0 10 10 4 4 0 0 1-5-5 4 4 0 0 1-5-5"/><path d="M8.5 8.5v.01"/><path d="M16 15.5v.01"/><path d="M12 12v.01"/><path d="M11 17v.01"/><path d="M7 14v.01"/>',
        'map-pin' => '<path d="M20 10c0 4.993-5.539 10.193-7.399 11.799a1 1 0 0 1-1.202 0C9.539 20.193 4 14.993 4 10a8 8 0 0 1 16 0"/><circle cx="12" cy="10" r="3"/>',
        'message-circle' => '<path d="M7.9 20A9 9 0 1 0 4 16.1L2 22Z"/>',
        'shopping-bag' => '<path d="M6 2 3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4Z"/><path d="M3 6h18"/><path d="M16 10a4 4 0 0 1-8 0"/>',
        'circle-check' => '<circle cx="12" cy="12" r="10"/><path d="m9 12 2 2 4-4"/>',
        'calendar' => '<path d="M8 2v4"/><path d="M16 2v4"/><rect width="18" height="18" x="3" y="4" rx="2"/><path d="M3 10h18"/>',
        'package' => '<path d="M11 21.73a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73z"/><path d="M12 22V12"/><path d="m3.3 7 7.703 4.734a2 2 0 0 0 1.994 0L20.7 7"/>',
        'zoom-in' => '<circle cx="11" cy="11" r="8"/><line x1="21" x2="16.65" y1="21" y2="16.65"/><line x1="11" x2="11" y1="8" y2="14"/><line x1="8" x2="14" y1="11" y2="11"/>',
    );
    if (!isset($paths[$name])) {
        return '';
    }
    $s = (int) $size;
    return '<svg class="cgs-svg" width="' . $s . '" height="' . $s . '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' . $paths[$name] . '</svg>';
}

function cgs_cta($context, $variant = 'primary', $label = 'Minta Katalog Grosir', $compact_mobile_label = '') {
    $url = cgs_wa_url();
    $class = 'cgs-button';
    if ($variant === 'light') {
        $class .= ' cgs-button-light';
    } elseif ($variant === 'compact') {
        $class .= ' cgs-button-compact';
    }
    $icon = cgs_icon('arrow-up-right', 18);
    $label_html = $compact_mobile_label
        ? '<span class="cgs-label-full">' . esc_html($label) . '</span><span class="cgs-label-short">' . esc_html($compact_mobile_label) . '</span>'
        : esc_html($label);
    if (!$url) {
        echo '<button type="button" class="' . esc_attr($class) . '" disabled aria-describedby="cgs-setup">' . $label_html . ' <span class="cgs-btn-icon" aria-hidden="true">' . $icon . '</span></button>';
        return;
    }
    echo '<a class="' . esc_attr($class) . '" href="' . esc_url($url) . '" data-cgs-cta="' . esc_attr($context) . '">' . $label_html . ' <span class="cgs-btn-icon" aria-hidden="true">' . $icon . '</span></a>';
}

function cgs_brand() {
    $s = cgs_settings();
    if (wp_attachment_is_image($s['logo'])) {
        echo wp_get_attachment_image((int) $s['logo'], 'medium', false, array('class' => 'cgs-logo', 'alt' => 'Citra Grosir'));
    } elseif (($logo = cgs_bundled_asset('logo')) && defined('CGS_URL')) {
        echo '<img class="cgs-logo" src="' . esc_url(CGS_URL . $logo['rel']) . '" alt="Citra Grosir" width="' . (int) $logo['width'] . '" height="' . (int) $logo['height'] . '" decoding="async">';
    } else {
        echo '<span class="cgs-wordmark-fallback">CITRA GROSIR</span>';
    }
    echo '<span class="cgs-brand-text"><strong>Citra Grosir</strong><small>Supplier Pakaian Dalam</small></span>';
}

function cgs_render() {
    $s = cgs_settings();
    if ($s['mode'] === 'off' || (!cgs_is_page() && !defined('CGS_LOCAL_PREVIEW'))) {
        return '';
    }
    if ($s['mode'] === 'staging' && !current_user_can('manage_options')) {
        return '';
    }
    ob_start();
    require CGS_DIR . 'templates/landing.php';
    return ob_get_clean();
}
