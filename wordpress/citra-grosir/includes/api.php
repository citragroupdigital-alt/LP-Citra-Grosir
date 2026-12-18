<?php
defined('ABSPATH') || exit;

function cgs_api_permission($request, $private = false) {
    $s = cgs_settings();
    if ($s['mode'] === 'off') {
        return new WP_Error('cgs_off', 'Integrasi belum aktif.', array('status' => 503));
    }
    if (!is_ssl() && wp_get_environment_type() !== 'local') {
        return new WP_Error('cgs_https', 'HTTPS wajib.', array('status' => 403));
    }
    if ($private) {
        if (!cgs_verify_sync_secret($request->get_header('authorization'))) {
            return new WP_Error('cgs_unauthorized', 'Tidak diizinkan.', array('status' => 401));
        }
    } else {
        if ($s['mode'] === 'staging' && !current_user_can('manage_options')) {
            return new WP_Error('cgs_staging', 'Staging terbatas untuk admin.', array('status' => 403));
        }
        $origin = $request->get_header('origin');
        $home = wp_parse_url(home_url());
        $expected = ($home['scheme'] ?? '') . '://' . ($home['host'] ?? '') . (isset($home['port']) ? ':' . $home['port'] : '');
        if ($origin !== $expected ||
            stripos((string) $request->get_header('content-type'), 'application/json') !== 0 ||
            strlen((string) $request->get_body()) > 8192) {
            return new WP_Error('cgs_request', 'Request tidak valid.', array('status' => 403));
        }
        if (cgs_active_blocked($s)) {
            return new WP_Error('cgs_unavailable', 'Gunakan WhatsApp tanpa kode.', array('status' => 503));
        }
    }
    try {
        if (!cgs_rate_limit($private ? 'private' : 'public', $private ? 120 : 30)) {
            return new WP_Error('cgs_rate', 'Coba lagi nanti.', array('status' => 429));
        }
    } catch (Throwable $e) {
        return new WP_Error('cgs_unavailable', 'Layanan sementara tidak tersedia.', array('status' => 503));
    }
    return true;
}

function cgs_register_api() {
    register_rest_route('citra-handoff/v1', '/handoff', array(
        'methods' => 'POST',
        'permission_callback' => 'cgs_api_permission',
        'callback' => function ($request) {
            try {
                if (!cgs_wa_url()) {
                    return new WP_Error('cgs_phone', 'Nomor CS belum tersedia.', array('status' => 503));
                }
                $input = cgs_validate_handoff($request->get_json_params(), cgs_settings());
                $reference = cgs_handoff_store($input);
                return new WP_REST_Response(array(
                    'reference_code' => $reference['reference_code'],
                    'expires_at' => cgs_iso($reference['expires_at']),
                    'wa_url' => cgs_wa_url($reference['reference_code']),
                ));
            } catch (InvalidArgumentException $e) {
                return new WP_Error('cgs_invalid', 'Data handoff tidak valid.', array('status' => 400));
            } catch (Throwable $e) {
                update_option(
                    'cgs_health',
                    $e->getMessage() === 'capacity' ? 'Kapasitas 9.999 kode habis.' : 'Handoff gagal; periksa database.',
                    false
                );
                return new WP_Error('cgs_unavailable', 'Gunakan WhatsApp tanpa kode.', array('status' => 503));
            }
        },
    ));

    register_rest_route('citra-handoff/v1', '/handoffs', array(
        'methods' => 'GET',
        'permission_callback' => function ($r) {
            return cgs_api_permission($r, true);
        },
        'callback' => function ($request) {
            $cursor = (string) ($request->get_param('after_change_id') ?? '0');
            $limit = (string) ($request->get_param('limit') ?? '100');
            if (!ctype_digit($cursor) || strlen($cursor) > 15 || !ctype_digit($limit) || (int) $limit < 1 || (int) $limit > 100) {
                return new WP_Error('cgs_invalid', 'Cursor atau limit tidak valid.', array('status' => 400));
            }
            try {
                return new WP_REST_Response(cgs_sync_store((int) $cursor, (int) $limit));
            } catch (Throwable $e) {
                $expired = $e->getMessage() === 'cursor_expired';
                return new WP_Error(
                    $expired ? 'cgs_cursor_expired' : 'cgs_unavailable',
                    'Sinkronisasi perlu diperiksa admin.',
                    array('status' => $expired ? 410 : 503)
                );
            }
        },
    ));

    register_rest_route('citra-handoff/v1', '/reconcile', array(
        'methods' => 'POST',
        'permission_callback' => function ($r) {
            return cgs_api_permission($r, true);
        },
        'callback' => function ($request) {
            $body = $request->get_json_params();
            if (!is_array($body) || !isset($body['purchases']) || !is_array($body['purchases']) ||
                count($body['purchases']) > 100 || strlen((string) $request->get_body()) > 32768) {
                return new WP_Error('cgs_invalid', 'Batch rekonsiliasi tidak valid.', array('status' => 400));
            }
            try {
                $validated = array();
                foreach ($body['purchases'] as $purchase) {
                    if (!is_array($purchase) || !cgs_valid_reference($purchase['reference_code'] ?? '') ||
                        !isset($purchase['key']) || !is_int($purchase['key']) || $purchase['key'] < 2) {
                        throw new InvalidArgumentException('invalid_purchase');
                    }
                    $paid = cgs_parse_utc($purchase['paid_at'] ?? '');
                    if ($paid > time()) {
                        throw new InvalidArgumentException('future');
                    }
                    $validated[] = array($purchase['key'], $purchase['reference_code'], cgs_utc($paid));
                }
                $data = array();
                foreach ($validated as $p) {
                    $data[] = array_merge(array('key' => $p[0]), cgs_lookup_store($p[1], $p[2]));
                }
                return new WP_REST_Response(array('success' => true, 'data' => $data));
            } catch (InvalidArgumentException $e) {
                return new WP_Error('cgs_invalid', 'Data pembayaran tidak valid.', array('status' => 400));
            } catch (Throwable $e) {
                return new WP_Error('cgs_unavailable', 'Rekonsiliasi belum berhasil.', array('status' => 503));
            }
        },
    ));
}
