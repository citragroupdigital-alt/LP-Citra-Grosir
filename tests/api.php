<?php
/**
 * PHP REST API Permission & Error Contract Tests for Citra Grosir.
 * Run on PHP 7.4+ staging/CI: php tests/api.php
 */
require_once __DIR__ . '/wp-shim.php';
require_once CGS_DIR . 'includes/domain.php';
require_once CGS_DIR . 'includes/settings.php';
require_once CGS_DIR . 'includes/api.php';

function cgs_rate_limit($scope, $limit) { return true; }
function cgs_assert_api($cond, $msg) {
    if (!$cond) { fwrite(STDERR, "FAIL: $msg\n"); exit(1); }
}

// Mode off -> 503
update_option('cgs_settings', array_merge(cgs_settings(), array('mode' => 'off')));
$req = new WP_REST_Request(array('origin' => 'https://citragrosir.com', 'content-type' => 'application/json'), '{}');
$res = cgs_api_permission($req, false);
cgs_assert_api($res instanceof WP_Error && $res->get_error_code() === 'cgs_off', 'mode=off returns 503');

// Mode active + bad origin -> 403
update_option('cgs_settings', array_merge(cgs_settings(), array('mode' => 'active')));
$badOrigin = new WP_REST_Request(array('origin' => 'https://evil.example', 'content-type' => 'application/json'), '{}');
$res2 = cgs_api_permission($badOrigin, false);
cgs_assert_api($res2 instanceof WP_Error && $res2->get_error_code() === 'cgs_request', 'foreign origin blocked');

// Private route without secret -> 401; with generated admin hash secret -> true
$privFail = cgs_api_permission(new WP_REST_Request(array('authorization' => 'Bearer ' . str_repeat('z', 64))), true);
cgs_assert_api($privFail instanceof WP_Error && $privFail->get_error_code() === 'cgs_unauthorized', 'missing secret rejected 401');

$secret = cgs_generate_sync_secret();
$privOk = cgs_api_permission(new WP_REST_Request(array('authorization' => 'Bearer ' . $secret)), true);
cgs_assert_api($privOk === true, 'valid admin-hashed bearer accepted');

// T1 (#7 + #3): Active mode requires 0 release blockers on public endpoint; revoking secret blocks public handoff with 503
$GLOBALS['__cgs_images'] = array(1 => true, 2 => true, 3 => true, 4 => true, 5 => true, 6 => true, 7 => true, 8 => true);
update_option('cgs_settings', array_merge(cgs_settings(), array(
    'mode' => 'active',
    'page_id' => 10,
    'consent_mode' => 'standalone',
    'privacy_reviewed' => 1,
    'claims_reviewed' => 1,
    'assets_reviewed' => 1,
    'release_reviewed' => 1,
    'cleanup_enabled' => 1,
    'hero' => 1,
    'about' => 2,
    'category_0' => 3,
    'category_1' => 4,
    'category_2' => 5,
    'category_3' => 6,
    'category_4' => 7,
    'category_5' => 8,
)));
$pubOk = cgs_api_permission($req, false);
cgs_assert_api($pubOk === true, 'active mode with 0 blockers allows public handoff');

cgs_revoke_sync_secret();
$pubBlocked = cgs_api_permission($req, false);
cgs_assert_api($pubBlocked instanceof WP_Error && $pubBlocked->get_error_code() === 'cgs_unavailable', 'revoking secret closes public active handoff with 503');
$secret = cgs_generate_sync_secret();

// Non-HTTPS -> 403
$GLOBALS['__cgs_ssl'] = false;
$noSsl = cgs_api_permission(new WP_REST_Request(array('authorization' => 'Bearer ' . $secret)), true);
cgs_assert_api($noSsl instanceof WP_Error && $noSsl->get_error_code() === 'cgs_https', 'non-HTTPS blocked 403');

echo "PASS: tests/api.php\n";
