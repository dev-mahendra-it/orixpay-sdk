<?php
/**
 * Plugin Name: ORIXPAY UPI & FamApp Payment Gateway
 * Description: Accept verified UPI & FamApp payments on WooCommerce via your ORIXPAY Gateway (https://pay.yourdomain.com). Supports Direct UPI and Managed Autopay plans.
 * Version: 2.1.0
 * Author: ORIXPAY
 */
if (!defined('ABSPATH')) exit;

add_action('plugins_loaded', 'orixpay_wc_init', 11);
function orixpay_wc_init() {
    if (!class_exists('WC_Payment_Gateway')) return;

    class WC_ORIXPAY_Gateway extends WC_Payment_Gateway {
        public function __construct() {
            $this->id                 = 'orixpay';
            $this->method_title       = 'ORIXPAY UPI / FamApp';
            $this->method_description = 'Direct UPI & FamApp verification gateway hosted on your VPS or ORIXPAY server.';
            $this->has_fields         = false;
            $this->init_form_fields();
            $this->init_settings();

            $this->title       = $this->get_option('title', 'Pay via UPI / FamApp (ORIXPAY)');
            $this->description = $this->get_option('description', 'Scan UPI QR or pay using any UPI app. Verified automatically.');
            $this->gateway_url = rtrim($this->get_option('gateway_url', 'https://pay.yourdomain.com'), '/');
            $this->secret_key  = $this->get_option('secret_key', '');
            $this->public_key  = $this->get_option('public_key', 'oxpk_live_YOUR_PUBLIC_KEY');

            add_action('woocommerce_update_options_payment_gateways_' . $this->id, [$this, 'process_admin_options']);
            add_action('woocommerce_api_orixpay_return', [$this, 'handle_return']);
            add_action('woocommerce_api_orixpay_webhook', [$this, 'handle_webhook']);
        }

        public function init_form_fields() {
            $this->form_fields = [
                'enabled' => ['title' => 'Enable', 'type' => 'checkbox', 'label' => 'Enable ORIXPAY UPI Gateway', 'default' => 'yes'],
                'title' => ['title' => 'Title', 'type' => 'text', 'default' => 'UPI / FamApp (ORIXPAY)'],
                'description' => ['title' => 'Description', 'type' => 'textarea', 'default' => 'Pay directly via UPI / QR with automatic verification.'],
                'gateway_url' => ['title' => 'Gateway Host / VPS URL', 'type' => 'text', 'default' => 'https://pay.yourdomain.com', 'description' => 'Your hosted ORIXPAY URL (no trailing slash).'],
                'public_key' => ['title' => 'Public Key (oxpk_...)', 'type' => 'text', 'default' => 'oxpk_live_YOUR_PUBLIC_KEY'],
                'secret_key' => ['title' => 'Secret Key (oxsk_...)', 'type' => 'password', 'description' => 'From ORIXPAY Dashboard -> API Keys.'],
                'qr_expiry_minutes' => ['title' => 'QR Active Time (Minutes)', 'type' => 'number', 'default' => '5', 'description' => 'How many minutes a generated QR link stays active before expiring (Default: 5).'],
                'webhook_secret' => ['title' => 'Webhook Secret (whsec_...)', 'type' => 'password', 'description' => 'Optional HMAC secret for instant server webhook updates.']
            ];
        }

        public function process_payment($order_id) {
            $order = wc_get_order($order_id);
            $resp = wp_remote_post($this->gateway_url . '/api/v1/payments', [
                'timeout' => 15,
                'headers' => ['Authorization' => 'Bearer ' . $this->secret_key, 'Content-Type' => 'application/json'],
                'body'    => wp_json_encode([
                    'amount'             => (float) $order->get_total(),
                    'order_id'           => 'WC_' . $order->get_id(),
                    'description'        => 'Order #' . $order->get_order_number(),
                    'expires_in_minutes' => max(1, (int) $this->get_option('qr_expiry_minutes', 5)),
                    'customer_email'     => $order->get_billing_email(),
                    'customer_name'      => trim($order->get_billing_first_name() . ' ' . $order->get_billing_last_name())
                ])
            ]);
            if (is_wp_error($resp)) {
                wc_add_notice('Gateway connection failed: ' . $resp->get_error_message(), 'error');
                return ['result' => 'fail'];
            }
            $data = json_decode(wp_remote_retrieve_body($resp), true);
            if (empty($data['checkout_url']) || empty($data['id'])) {
                wc_add_notice(!empty($data['error']) ? $data['error'] : 'ORIXPAY checkout creation failed', 'error');
                return ['result' => 'fail'];
            }
            $order->update_meta_data('_orixpay_payment_id', (int) $data['id']);
            $order->update_meta_data('_orixpay_token', sanitize_text_field($data['token']));
            $order->update_status('pending', 'Awaiting ORIXPAY UPI confirmation.');
            $order->save();
            return ['result' => 'success', 'redirect' => esc_url_raw($data['checkout_url'])];
        }

        public function handle_return() {
            $order_id = isset($_GET['order_id']) ? (int) $_GET['order_id'] : 0;
            $order = $order_id ? wc_get_order($order_id) : null;
            if (!$order) wp_die('Order not found');
            $pid = (int) $order->get_meta('_orixpay_payment_id');
            $resp = wp_remote_get($this->gateway_url . '/api/v1/payments/' . $pid, [
                'headers' => ['Authorization' => 'Bearer ' . $this->secret_key]
            ]);
            $data = !is_wp_error($resp) ? json_decode(wp_remote_retrieve_body($resp), true) : null;
            if (!empty($data['data']['status']) && $data['data']['status'] === 'success') {
                $utr = sanitize_text_field($data['data']['utr'] ?? '');
                $order->payment_complete($utr);
                $order->add_order_note('ORIXPAY verified UPI payment. UTR: ' . $utr);
            }
            wp_safe_redirect($this->get_return_url($order));
            exit;
        }

        public function handle_webhook() {
            $raw = file_get_contents('php://input');
            $sig = $_SERVER['HTTP_X_ORIXPAY_SIGNATURE'] ?? '';
            $ts  = $_SERVER['HTTP_X_ORIXPAY_TIMESTAMP'] ?? '';
            $sec = $this->get_option('webhook_secret', '');
            if ($sec) {
                $expected = 'sha256=' . hash_hmac('sha256', $ts . '.' . $raw, $sec);
                if (!hash_equals($expected, $sig)) { status_header(401); exit('Invalid signature'); }
            }
            $ev = json_decode($raw, true);
            if (($ev['event'] ?? '') === 'payment.success' && !empty($ev['data']['order_id'])) {
                $wcId = (int) str_replace('WC_', '', $ev['data']['order_id']);
                $order = wc_get_order($wcId);
                if ($order && !$order->is_paid()) {
                    $utr = sanitize_text_field($ev['data']['utr'] ?? '');
                    $order->payment_complete($utr);
                    $order->add_order_note('ORIXPAY webhook confirmed UPI payment. UTR: ' . $utr);
                }
            }
            status_header(200);
            exit('ok');
        }
    }

    add_filter('woocommerce_payment_gateways', function ($methods) {
        $methods[] = 'WC_ORIXPAY_Gateway';
        return $methods;
    });
}
