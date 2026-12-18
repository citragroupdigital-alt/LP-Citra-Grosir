<?php
/**
 * Minimal WordPress function shim for running PHP unit tests outside a live WP install.
 * Intended for PHP CLI / CI / staging verification (NOT bundled into plugin ZIP).
 */
if (!defined('ABSPATH')) { define('ABSPATH', __DIR__ . '/'); }
if (!defined('DB_NAME')) { define('DB_NAME', 'citra_test'); }
if (!defined('CGS_DIR')) { define('CGS_DIR', dirname(__DIR__) . '/wordpress/citra-grosir/'); }
if (!defined('CGS_URL')) { define('CGS_URL', 'https://citragrosir.com/wp-content/plugins/citra-grosir/'); }
if (!defined('CGS_VERSION')) { define('CGS_VERSION', '1.0.0-rc2'); }

$GLOBALS['__cgs_options'] = array();
$GLOBALS['__cgs_transients'] = array();
$GLOBALS['__cgs_images'] = array();
$GLOBALS['__cgs_caps'] = array('manage_options' => true);
$GLOBALS['__cgs_ssl'] = true;

class WP_Error {
    public $code;
    public $message;
    public $data;
    public function __construct($code = '', $message = '', $data = array()) {
        $this->code = $code; $this->message = $message; $this->data = $data;
    }
    public function get_error_code() { return $this->code; }
    public function get_error_data() { return $this->data; }
}

class WP_REST_Response {
    public $data;
    public $status;
    public $headers = array();
    public function __construct($data = null, $status = 200) { $this->data = $data; $this->status = $status; }
    public function header($k, $v) { $this->headers[$k] = $v; }
}

class WP_REST_Request {
    private $headers = array();
    private $params = array();
    private $body = '';
    public function __construct($headers = array(), $body = '', $params = array()) {
        foreach ($headers as $k => $v) { $this->headers[strtolower($k)] = $v; }
        $this->body = $body; $this->params = $params;
    }
    public function get_header($k) { return $this->headers[strtolower($k)] ?? ''; }
    public function get_body() { return $this->body; }
    public function get_json_params() { return json_decode($this->body, true); }
    public function get_param($k) { return $this->params[$k] ?? null; }
}

function get_option($key, $default = false) { return array_key_exists($key, $GLOBALS['__cgs_options']) ? $GLOBALS['__cgs_options'][$key] : $default; }
function update_option($key, $value, $autoload = null) { $GLOBALS['__cgs_options'][$key] = $value; return true; }
function delete_option($key) { unset($GLOBALS['__cgs_options'][$key]); return true; }
function set_transient($key, $value, $expiration = 0) { $GLOBALS['__cgs_transients'][$key] = $value; return true; }
function get_transient($key) { return $GLOBALS['__cgs_transients'][$key] ?? false; }
function delete_transient($key) { unset($GLOBALS['__cgs_transients'][$key]); return true; }
function check_admin_referer($action = -1, $query_arg = '_wpnonce') { return true; }
function nocache_headers() { return true; }
function current_user_can($cap) { return !empty($GLOBALS['__cgs_caps'][$cap]); }
function get_current_user_id() { return 1; }
function is_ssl() { return !empty($GLOBALS['__cgs_ssl']); }
function wp_get_environment_type() { return 'production'; }
function home_url($path = '/') { return 'https://citragrosir.com' . ($path ? '/' . ltrim($path, '/') : ''); }
function wp_parse_url($url) { return parse_url($url); }
function wp_salt($scheme = 'auth') { return 'citra-test-salt-only-not-for-production-use'; }
function wp_json_encode($data, $flags = 0) { return json_encode($data, $flags); }
function wp_attachment_is_image($id) { return !empty($GLOBALS['__cgs_images'][(int) $id]); }
function wp_get_attachment_image_url($id, $size = 'full') { return wp_attachment_is_image($id) ? "data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7" : false; }
function wp_get_attachment_image($id, $size = 'large', $icon = false, $attrs = array()) {
    if (!wp_attachment_is_image($id)) return '';
    $src = wp_get_attachment_image_url($id, $size);
    $html = '<img src="' . esc_attr($src) . '"';
    foreach ((array) $attrs as $k => $v) {
        if ($v === false || $v === null) continue;
        $html .= ' ' . esc_attr($k) . '="' . esc_attr((string) $v) . '"';
    }
    return $html . '>';
}
function get_privacy_policy_url() { return !empty($GLOBALS['__cgs_privacy_url']) ? $GLOBALS['__cgs_privacy_url'] : 'https://citragrosir.com/kebijakan-privasi/'; }
function is_page($id = 0) { return true; }
function get_post_field($field, $id) {
    if ($field === 'post_name') return 'supplier-pakaian-dalam';
    if ($field === 'post_content') return '[citra_grosir]';
    return '';
}
function has_shortcode($content, $tag) { return strpos($content, '[' . $tag . ']') !== false; }
function get_permalink($id) { return home_url('/supplier-pakaian-dalam/'); }
function rest_url($path = '') { return home_url('/wp-json/' . ltrim($path, '/')); }
function esc_html($v) { return htmlspecialchars((string) $v, ENT_QUOTES, 'UTF-8'); }
function esc_attr($v) { return esc_html($v); }
function esc_url($v) { return esc_html($v); }
