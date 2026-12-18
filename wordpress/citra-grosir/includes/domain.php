<?php
defined('ABSPATH') || exit;

if (!defined('CGS_WA_PHONE')) {
    define('CGS_WA_PHONE', '6281232342785');
}

/**
 * Generate a Citra Grosir reference code: CG-GA{YY}{NNNN} in Asia/Jakarta (WIB).
 * Annual sequence range is strictly 0001..9999.
 */
function cgs_reference($timestamp, $sequence) {
    if ($sequence < 1 || $sequence > 9999) {
        throw new RuntimeException('capacity');
    }
    $date = (new DateTimeImmutable('@' . $timestamp))->setTimezone(new DateTimeZone('Asia/Jakarta'));
    return 'CG-GA' . $date->format('y') . sprintf('%04d', $sequence);
}

/** Validate reference code format CG-GA{YY}{0001..9999}. */
function cgs_valid_reference($value) {
    return is_string($value) && preg_match('/^CG-GA\d{2}(?!0000)\d{4}$/D', $value) === 1;
}

function cgs_utc($timestamp) {
    return gmdate('Y-m-d H:i:s', $timestamp);
}

function cgs_iso($value) {
    return str_replace(' ', 'T', $value) . 'Z';
}

function cgs_parse_utc($value) {
    if (!is_string($value)) {
        throw new InvalidArgumentException('invalid_time');
    }
    $date = DateTimeImmutable::createFromFormat('!Y-m-d\TH:i:s\Z', $value, new DateTimeZone('UTC'));
    if (!$date || $date->format('Y-m-d\TH:i:s\Z') !== $value) {
        throw new InvalidArgumentException('invalid_time');
    }
    return $date->getTimestamp();
}

function cgs_allowed_cta_contexts() {
    return array('header', 'hero', 'category', 'faq', 'sticky', 'final_cta', 'footer');
}

function cgs_validate_handoff($body, $settings) {
    if (!is_array($body) || strlen((string) json_encode($body)) > 8192) {
        throw new InvalidArgumentException('invalid_body');
    }
    $allowed = array('request_id', 'token', 'cta_context', 'landing_path', 'consent', 'click');
    if (array_diff(array_keys($body), $allowed)) {
        throw new InvalidArgumentException('unknown_fields');
    }
    $context = $body['cta_context'] ?? '';
    if (!in_array($context, cgs_allowed_cta_contexts(), true) ||
        ($body['landing_path'] ?? '') !== '/supplier-pakaian-dalam/' ||
        !is_string($body['request_id'] ?? null) ||
        !preg_match('/^[a-f0-9-]{36,64}$/D', $body['request_id'])) {
        throw new InvalidArgumentException('invalid_context');
    }
    $consent = $body['consent'] ?? array();
    if (!is_array($consent) || ($consent['version'] ?? '') !== $settings['policy_version']) {
        throw new InvalidArgumentException('invalid_consent');
    }
    $consent_active = cgs_consent_mode($settings) !== 'disabled';
    $storage = $consent_active && ($consent['storage'] ?? false) === true;
    $ads = $consent_active && ($consent['advertising'] ?? false) === true;
    $token = $body['token'] ?? '';
    if (!is_string($token) || ($token !== '' && !preg_match('/^[a-f0-9]{64}$/D', $token))) {
        throw new InvalidArgumentException('invalid_token');
    }
    $click = array('gclid' => '', 'gbraid' => '', 'wbraid' => '');
    if ($ads) {
        $input = $body['click'] ?? array();
        if (!is_array($input) || array_diff(array_keys($input), array_keys($click))) {
            throw new InvalidArgumentException('invalid_click');
        }
        foreach ($click as $key => $unused) {
            $value = $input[$key] ?? '';
            if (!is_string($value) || strlen($value) > 512 ||
                ($value !== '' && !preg_match('/^[A-Za-z0-9_-]+$/D', $value))) {
                throw new InvalidArgumentException('invalid_click');
            }
            $click[$key] = $value;
        }
    }
    return array(
        'request_id' => $body['request_id'],
        'token' => $storage ? $token : '',
        'cta_context' => $context,
        'click' => $click,
        'consent' => array(
            'storage' => $storage,
            'advertising' => $ads,
            'version' => $settings['policy_version'],
        ),
    );
}

/**
 * Build official Citra Grosir WhatsApp URL.
 * When $code is provided, injects "Kode Referensi: {code}".
 * When $code is empty (fallback / API failure), strips the {reference} line cleanly without blank double gaps.
 */
function cgs_wa_url($code = '') {
    $settings = cgs_settings();
    $message = (string) $settings['message'];
    if ($code) {
        $message = str_replace('{reference}', 'Kode Referensi: ' . $code, $message);
    } else {
        $message = preg_replace("/(\r?\n){1,2}[ \t]*\{reference\}[ \t]*(?=\r?\n|$)/", "\n", $message);
        $message = str_replace('{reference}', '', $message);
        $message = preg_replace("/(\r?\n){3,}/", "\n\n", $message);
    }
    return 'https://wa.me/' . CGS_WA_PHONE . '?text=' . rawurlencode(trim($message));
}
