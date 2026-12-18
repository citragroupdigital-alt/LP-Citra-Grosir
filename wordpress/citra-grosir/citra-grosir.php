<?php
/**
 * Plugin Name: Citra Grosir Landing & Offline Attribution
 * Plugin URI: https://citragrosir.com/supplier-pakaian-dalam/
 * Description: Landing page supplier pakaian dalam Citra Grosir (/supplier-pakaian-dalam/), WhatsApp handoff reference code (CG-GA{YY}{NNNN}), custom SEO/AEO/GEO terisolasi, serta sinkronisasi & rekonsiliasi offline conversion Google Ads.
 * Version: 1.0.0-rc2
 * Author: Citra Grosir
 * Requires at least: 6.4
 * Requires PHP: 7.4
 * Text Domain: citra-grosir
 */

defined('ABSPATH') || exit;

define('CGS_VERSION', '1.0.0-rc2');
define('CGS_WA_PHONE', '6281232342785');
define('CGS_DIR', plugin_dir_path(__FILE__));
define('CGS_URL', plugin_dir_url(__FILE__));

require_once CGS_DIR . 'includes/domain.php';
require_once CGS_DIR . 'includes/settings.php';
require_once CGS_DIR . 'includes/store.php';
require_once CGS_DIR . 'includes/api.php';
require_once CGS_DIR . 'includes/seo.php';
require_once CGS_DIR . 'includes/testimonials.php';
require_once CGS_DIR . 'includes/proofs.php';
require_once CGS_DIR . 'includes/presentation.php';

register_activation_hook(__FILE__, 'cgs_install');
register_deactivation_hook(__FILE__, function () {
    wp_clear_scheduled_hook('cgs_cleanup');
});

add_action('admin_menu', 'cgs_admin_menu');
add_action('admin_enqueue_scripts', 'cgs_admin_assets');
add_action('admin_post_cgs_settings', 'cgs_save_settings');
add_action('admin_post_cgs_secret_revoke', 'cgs_handle_secret_revoke');
add_action('admin_post_cgs_erase', 'cgs_handle_erase');

add_action('rest_api_init', 'cgs_register_api');
add_action('cgs_cleanup', 'cgs_cleanup');

add_action('wp_enqueue_scripts', 'cgs_assets', 99);
add_action('wp', 'cgs_seo_page_isolation', 20);
add_action('wp_head', 'cgs_seo_wp_head', 1);
add_filter('pre_get_document_title', 'cgs_seo_filter_title', 999);
add_filter('template_include', 'cgs_template', 99);
add_shortcode('citra_grosir', 'cgs_render');

add_filter('rest_post_dispatch', function ($response, $server, $request) {
    if ($response instanceof WP_REST_Response && strpos($request->get_route(), '/citra-handoff/v1/') === 0) {
        $response->header('Cache-Control', 'private, no-store, max-age=0');
        $response->header('Pragma', 'no-cache');
        $response->header('X-Content-Type-Options', 'nosniff');
    }
    return $response;
}, 10, 3);
