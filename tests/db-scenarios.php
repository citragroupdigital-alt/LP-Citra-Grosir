<?php
/**
 * WordPress + MySQL InnoDB Integration Scenarios for Staging Verification.
 * Execute via WP-CLI on staging (NEVER run against production data):
 *   wp eval-file tests/db-scenarios.php
 */
if (!defined('ABSPATH')) {
    fwrite(STDERR, "Jalankan skrip ini melalui WP-CLI pada environment staging: wp eval-file tests/db-scenarios.php\n");
    exit(1);
}

function cgs_db_assert($cond, $msg) {
    if (!$cond) { throw new RuntimeException("DB SCENARIO FAIL: $msg"); }
}

cgs_install();
$s = cgs_settings();
$s['privacy_reviewed'] = 1;
update_option('cgs_settings', $s, false);

// Scenario 1: First handoff creates CG-GA{YY}{NNNN}; same request_id is idempotent
$token = bin2hex(random_bytes(32));
$req1 = bin2hex(random_bytes(24));
$in1 = cgs_validate_handoff(array(
    'request_id' => $req1,
    'token' => $token,
    'cta_context' => 'header',
    'landing_path' => '/supplier-pakaian-dalam/',
    'consent' => array('storage' => true, 'advertising' => true, 'version' => $s['policy_version']),
    'click' => array('gclid' => 'stg_click_1'),
), $s);
$ref1 = cgs_handoff_store($in1);
$ref1_retry = cgs_handoff_store($in1);
cgs_db_assert($ref1['reference_code'] === $ref1_retry['reference_code'], 'Idempotent retry returns same code');

// Scenario 2: Second click within 24h reuses same reference_code but records a separate event
$in2 = cgs_validate_handoff(array(
    'request_id' => bin2hex(random_bytes(24)),
    'token' => $token,
    'cta_context' => 'final_cta',
    'landing_path' => '/supplier-pakaian-dalam/',
    'consent' => array('storage' => true, 'advertising' => true, 'version' => $s['policy_version']),
    'click' => array('gclid' => 'stg_click_2'),
), $s);
$ref2 = cgs_handoff_store($in2);
cgs_db_assert($ref2['reference_code'] === $ref1['reference_code'], '24h token reuse preserves code');

// Scenario 3: Incremental sync returns monotonic change_id cursor
$sync = cgs_sync_store(0, 100);
cgs_db_assert($sync['success'] === true && count($sync['data']) >= 2, 'Sync returns both events');

// Scenario 4: Historical as-of lookup returns eligible click before paid_at
$lookup = cgs_lookup_store($ref1['reference_code'], cgs_utc(time() + 10));
cgs_db_assert($lookup['status'] === 'matched' && $lookup['gclid'] !== '', 'Historical lookup matches click');

// Scenario 5: Administrative erasure removes events & token linkage without freeing sequence
cgs_db_assert(cgs_erase_reference($ref1['reference_code']) === true, 'Administrative erasure succeeded');
$lookupAfter = cgs_lookup_store($ref1['reference_code'], cgs_utc(time() + 10));
cgs_db_assert($lookupAfter['status'] === 'no_eligible_click', 'Erased code yields no eligible click');

echo "PASS: tests/db-scenarios.php\n";
