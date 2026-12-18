<?php
/**
 * Render the actual WordPress plugin template (templates/landing.php + includes/seo.php)
 * using the lightweight WP shim so preview & browser QA test the real PHP code.
 */
define('CGS_LOCAL_PREVIEW', true);

$opts = isset($argv[1]) ? (array) json_decode($argv[1], true) : array();
$mode = $opts['mode'] ?? 'staging';
$consent_mode = $opts['consentMode'] ?? 'disabled';
$asset_base = $opts['assetBase'] ?? '/assets/';
$endpoint = $opts['endpoint'] ?? '/wp-json/citra-handoff/v1/handoff';
$proofs_case = (string) ($opts['proofs'] ?? '0');

define('CGS_URL', $asset_base === '/assets/' ? '/' : rtrim(dirname($asset_base), '/') . '/');

require_once dirname(__DIR__) . '/tests/wp-shim.php';
require_once CGS_DIR . 'includes/domain.php';
require_once CGS_DIR . 'includes/settings.php';
require_once CGS_DIR . 'includes/seo.php';
require_once CGS_DIR . 'includes/testimonials.php';
require_once CGS_DIR . 'includes/proofs.php';
require_once CGS_DIR . 'includes/presentation.php';

$settings = array_merge(cgs_settings(), array(
    'mode' => $mode,
    'page_id' => 10,
    'consent_mode' => $consent_mode,
    'policy_version' => 'draft-1',
    'privacy_reviewed' => ($consent_mode !== 'disabled' || $mode === 'active') ? 1 : 0,
    'claims_reviewed' => $mode === 'active' ? 1 : 0,
    'assets_reviewed' => $mode === 'active' ? 1 : 0,
    'release_reviewed' => $mode === 'active' ? 1 : 0,
    'cleanup_enabled' => $mode === 'active' ? 1 : 0,
));

if ($mode === 'active') {
    cgs_generate_sync_secret();
    if ($settings['consent_mode'] === 'disabled') {
        $settings['consent_mode'] = 'standalone';
    }
    foreach (array('hero' => 11, 'about' => 12, 'category_0' => 20, 'category_1' => 21, 'category_2' => 22, 'category_3' => 23, 'category_4' => 24, 'category_5' => 25) as $k => $id) {
        $GLOBALS['__cgs_images'][$id] = true;
        $settings[$k] = $id;
    }
}

if ($proofs_case === '1') {
    $GLOBALS['__cgs_images'][101] = true;
    $settings['proof_0'] = 101;
    $settings['proof_0_date'] = '12 Oktober 2026';
    $settings['proof_0_products'] = 'Bra Wanita & Kaos Kaki';
} elseif ($proofs_case === '3-unapproved' || $proofs_case === '3-approved' || $proofs_case === '3-tampered') {
    foreach (array(0 => 101, 1 => 102, 2 => 103) as $i => $id) {
        $GLOBALS['__cgs_images'][$id] = true;
        $settings["proof_{$i}"] = $id;
        $settings["proof_{$i}_date"] = (10 + $i) . ' Oktober 2026';
        $settings["proof_{$i}_products"] = 'Bra Wanita & Celana Dalam Grosir ' . ($i + 1);
    }
    if ($proofs_case === '3-approved') {
        $settings['proofs_approved'] = cgs_proofs_signature($settings);
    } elseif ($proofs_case === '3-tampered') {
        $settings['proofs_approved'] = cgs_proofs_signature($settings);
        $GLOBALS['__cgs_images'][104] = true;
        $settings['proof_2'] = 104;
    }
}

update_option('cgs_settings', $settings);

// When mode=active and consentMode was explicitly requested as disabled for UI check, keep robots valid via active settings above
$effective_consent = ($opts['consentMode'] ?? 'disabled') === 'disabled' ? 'disabled' : cgs_consent_mode($settings);
if (($opts['consentMode'] ?? '') === 'disabled') {
    $settings['consent_mode'] = 'disabled';
    update_option('cgs_settings', $settings);
}

$cgs_config = array(
    'endpoint' => $endpoint,
    'fallback' => cgs_wa_url(),
    'consentMode' => $effective_consent,
    'policyVersion' => $settings['policy_version'],
    'landingPath' => '/supplier-pakaian-dalam/',
    'nonce' => '',
);

ob_start();
?>
<!doctype html>
<html lang="id-ID">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title><?php echo esc_html(cgs_seo_title_text()); ?></title>
<?php
// Render head using active-unblocked settings when mode=active so robots reflects live active state
$head_settings = $settings;
if ($mode === 'active' && $head_settings['consent_mode'] === 'disabled') {
    $head_settings['consent_mode'] = 'standalone';
}
cgs_seo_render_head($head_settings);
?>
  <link rel="stylesheet" href="<?php echo esc_attr($asset_base . 'landing.css'); ?>">
</head>
<body class="cgs-page">
<?php echo cgs_render(); ?>
  <script>window.CGS=<?php echo wp_json_encode($cgs_config, JSON_UNESCAPED_SLASHES); ?>;</script>
  <script src="<?php echo esc_attr($asset_base . 'landing.js'); ?>"></script>
</body>
</html>
<?php
echo ob_get_clean();
