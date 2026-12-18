<?php
/**
 * PHP Unit Tests for Citra Grosir Domain, SEO & Sync Secret Logic.
 * Run on PHP 7.4+ staging/CI: php tests/domain.php
 */
require_once __DIR__ . '/wp-shim.php';
require_once CGS_DIR . 'includes/domain.php';
require_once CGS_DIR . 'includes/settings.php';
require_once CGS_DIR . 'includes/seo.php';
require_once CGS_DIR . 'includes/testimonials.php';
require_once CGS_DIR . 'includes/proofs.php';

function cgs_assert($cond, $msg) {
    if (!$cond) { fwrite(STDERR, "FAIL: $msg\n"); exit(1); }
}

// 1. Reference Code format & WIB year rollover
$ts_dec31_wib_2026 = strtotime('2026-12-31 16:59:59 UTC'); // 23:59:59 WIB 2026
$ts_jan01_wib_2027 = strtotime('2026-12-31 17:00:00 UTC'); // 00:00:00 WIB 2027
cgs_assert(cgs_reference($ts_dec31_wib_2026, 1) === 'CG-GA260001', '2026 WIB code');
cgs_assert(cgs_reference($ts_jan01_wib_2027, 1) === 'CG-GA270001', '2027 WIB rollover');
cgs_assert(cgs_reference($ts_dec31_wib_2026, 9999) === 'CG-GA269999', '9999 upper cap');
cgs_assert(cgs_valid_reference('CG-GA260001') === true, 'valid CG-GA code');
cgs_assert(cgs_valid_reference('KK-GA260001') === false, 'reject foreign prefix');
cgs_assert(cgs_valid_reference('CG-GA260000') === false, 'reject 0000');

// 2. WA URL template injection, fallback & locked official phone (T7 / #13)
update_option('cgs_settings', array('phone' => '6281200000000'));
cgs_assert(cgs_settings()['phone'] === '6281232342785', 'stored custom phone is ignored in favor of locked CGS_WA_PHONE');
$waWithCode = cgs_wa_url('CG-GA260001');
cgs_assert(strpos($waWithCode, 'https://wa.me/6281232342785?text=') === 0, 'official WA number');
cgs_assert(strpos(rawurldecode($waWithCode), 'Kode Referensi: CG-GA260001') !== false, 'contains reference line');
$waFallback = cgs_wa_url('');
cgs_assert(strpos(rawurldecode($waFallback), '{reference}') === false, 'fallback strips placeholder');
cgs_assert(strpos(rawurldecode($waFallback), 'Kode Referensi:') === false, 'fallback strips label');

// 3. WP Admin Hashed Sync Secret generate / verify / rotate / revoke without transients (T2 / #8)
cgs_assert(cgs_has_sync_secret() === false, 'no secret initially');
$_SERVER['REQUEST_METHOD'] = 'POST';
$_POST['cgs_action'] = 'cgs_secret_generate';
cgs_handle_secret_generate();
$secret1 = $GLOBALS['cgs_once_secret'] ?? '';
cgs_assert(strlen($secret1) === 64, '64-hex secret entropy from POST handler');
cgs_assert(count($GLOBALS['__cgs_transients']) === 0, 'secret plaintext is never stored in transients');
cgs_assert(get_option('cgs_sync_secret_hash') !== $secret1, 'plaintext is never stored in options');
cgs_assert(cgs_verify_sync_secret('Bearer ' . $secret1) === true, 'valid bearer passes');
cgs_assert(cgs_verify_sync_secret('Bearer ' . str_repeat('0', 64)) === false, 'invalid bearer fails');
$secret2 = cgs_generate_sync_secret();
cgs_assert(cgs_verify_sync_secret('Bearer ' . $secret1) === false, 'rotated old secret fails');
cgs_assert(cgs_verify_sync_secret('Bearer ' . $secret2) === true, 'rotated new secret passes');
cgs_revoke_sync_secret();
cgs_assert(cgs_has_sync_secret() === false, 'revoked secret inactive');
cgs_assert(cgs_verify_sync_secret('Bearer ' . $secret2) === false, 'revoked secret rejected');

// 4. Handoff payload validation & effective consent mode enforcement (T5 / #11)
$s = cgs_settings();
$s['privacy_reviewed'] = 1;
$s['consent_mode'] = 'disabled';
$validatedDisabled = cgs_validate_handoff(array(
    'request_id' => str_repeat('a', 48),
    'token' => str_repeat('b', 64),
    'cta_context' => 'final_cta',
    'landing_path' => '/supplier-pakaian-dalam/',
    'consent' => array('storage' => true, 'advertising' => true, 'version' => $s['policy_version']),
    'click' => array('gclid' => 'stale_gclid_when_disabled'),
), $s);
cgs_assert($validatedDisabled['token'] === '', 'disabled consent_mode drops token even if privacy_reviewed=1');
cgs_assert($validatedDisabled['click']['gclid'] === '', 'disabled consent_mode drops gclid even if privacy_reviewed=1');

$s['consent_mode'] = 'standalone';
$validated = cgs_validate_handoff(array(
    'request_id' => str_repeat('a', 48),
    'token' => str_repeat('b', 64),
    'cta_context' => 'final_cta',
    'landing_path' => '/supplier-pakaian-dalam/',
    'consent' => array('storage' => false, 'advertising' => false, 'version' => $s['policy_version']),
    'click' => array('gclid' => 'should_be_dropped'),
), $s);
cgs_assert($validated['token'] === '', 'denied storage drops token');
cgs_assert($validated['click']['gclid'] === '', 'denied advertising drops gclid');

// 5. Release blockers require cleanup_enabled (T4 / #10)
$blockersWithoutCleanup = cgs_release_blockers(array_merge($s, array('cleanup_enabled' => 0)));
cgs_assert(in_array('Cleanup retensi 180 hari wajib aktif', $blockersWithoutCleanup, true), 'cleanup_enabled=0 blocks active release');

// 6. Transaction Proofs active-mode 3-slot + approval gating (T6 / #12)
$GLOBALS['__cgs_images'] = array(101 => true, 102 => true, 103 => true, 104 => true);
$sProof = array_merge($s, array('mode' => 'active', 'proof_0' => 101));
cgs_assert(count(cgs_visible_proofs($sProof)) === 0, '1 image is hidden in active mode');
$sProof['proof_1'] = 102;
$sProof['proof_2'] = 103;
cgs_assert(count(cgs_visible_proofs($sProof)) === 0, '3 images with empty labels stay hidden in active mode');
$sProof['proof_0_date'] = '12 Oktober 2026';
$sProof['proof_0_products'] = 'Bra Wanita & Kaos Kaki';
$sProof['proof_1_date'] = '19 Oktober 2026';
$sProof['proof_1_products'] = 'Celana Dalam Pria & Wanita';
$sProof['proof_2_date'] = '25 Oktober 2026';
$sProof['proof_2_products'] = 'Handuk & Sarung Tangan';
cgs_assert(count(cgs_visible_proofs($sProof)) === 0, '3 images + valid labels without approval stay hidden');
$sProof['proofs_approved'] = cgs_proofs_signature($sProof);
cgs_assert($sProof['proofs_approved'] === '101,102,103', 'signature binds 3 attachment IDs');
cgs_assert(count(cgs_visible_proofs($sProof)) === 3, '3 approved invoices render in active mode');
$sProof['proof_2'] = 104;
cgs_assert(count(cgs_visible_proofs($sProof)) === 0, 'replacing any invoice invalidates approval until re-approved');

// 7. SEO, AEO/GEO & JSON-LD assertions
$title = cgs_seo_title_text();
$desc = cgs_seo_description();
cgs_assert(strlen($title) >= 50 && strlen($title) <= 60, 'SEO title must be 50-60 chars');
cgs_assert(strlen($desc) >= 150 && strlen($desc) <= 160, 'SEO meta description must be 150-160 chars');
$graph = cgs_seo_json_ld($s)['@graph'];
$org = $graph[0];
cgs_assert(count($org['knowsAbout']) === 6, 'Organization knowsAbout has 6 B2B entities');
cgs_assert(count($org['areaServed']) === 2 && $org['areaServed'][0]['name'] === 'Surabaya' && $org['areaServed'][1]['name'] === 'Indonesia', 'areaServed lists Surabaya and Indonesia');
cgs_assert(!array_key_exists('address', $org), 'PostalAddress omitted when address setting is empty');
cgs_assert(count(cgs_catalog_items()) === 6, '6 categories in catalog');
$faqs = cgs_faq_items();
cgs_assert(count($faqs) === 7, '7 FAQs in catalog');
foreach ($faqs as $q => $a) {
    $wc = count(preg_split('/\s+/u', trim($a)));
    cgs_assert($wc >= 40 && $wc <= 60, "FAQ answer must be 40-60 words (got $wc): $q");
}
cgs_assert(cgs_seo_robots($s) === 'noindex, nofollow', 'non-active stays noindex');

echo "PASS: tests/domain.php\n";
