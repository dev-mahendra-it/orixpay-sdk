<?php
/**
 * ORIXPAY Official PHP SDK v2.1.0
 */
class OrixPay {
    private $secret_key;
    private $base_url;

    public function __construct($secret_key, $base_url = 'http://localhost:3000') {
        $this->secret_key = $secret_key;
        $host = rtrim($base_url, '/');
        $this->base_url = substr($host, -7) === '/api/v1' ? $host : $host . '/api/v1';
    }

    public function create_payment($amount, $order_id = null, $description = null, $expiry_minutes = 5, $customer_email = null, $customer_name = null) {
        $payload = ['amount' => $amount, 'expires_in_minutes' => max(1, (int)$expiry_minutes)];
        if ($order_id !== null) $payload['order_id'] = $order_id;
        if ($description !== null) $payload['description'] = $description;
        if ($customer_email !== null) $payload['customer_email'] = $customer_email;
        if ($customer_name !== null) $payload['customer_name'] = $customer_name;
        return $this->request('POST', '/payments', $payload);
    }

    public function get_payment($payment_id) {
        return $this->request('GET', '/payments/' . rawurlencode((string)$payment_id));
    }

    public function list_payments($limit = 25) {
        return $this->request('GET', '/payments?limit=' . max(1, (int)$limit));
    }

    public function verify_by_utr($checkout_token, $utr) {
        return $this->request('POST', '/payments/' . rawurlencode((string)$checkout_token) . '/verify-utr', ['utr' => trim((string)$utr)]);
    }

    public function get_wallet_balance() {
        return $this->request('GET', '/wallet');
    }

    private function request($method, $path, $payload = null) {
        $ch = curl_init($this->base_url . $path);
        $headers = ['Authorization: Bearer ' . $this->secret_key];
        if ($method === 'POST') {
            curl_setopt($ch, CURLOPT_POST, 1);
            curl_setopt($ch, CURLOPT_POSTFIELDS, json_encode($payload ?: []));
            $headers[] = 'Content-Type: application/json';
        }
        curl_setopt($ch, CURLOPT_HTTPHEADER, $headers);
        curl_setopt($ch, CURLOPT_RETURNTRANSFER, true);
        curl_setopt($ch, CURLOPT_TIMEOUT, 15);
        return json_decode(curl_exec($ch), true);
    }

    public static function verify_webhook_signature($raw_body, $signature_header, $timestamp_header, $webhook_secret) {
        if (!$signature_header || !$timestamp_header || !$webhook_secret) return false;
        $expected = 'sha256=' . hash_hmac('sha256', $timestamp_header . '.' . $raw_body, $webhook_secret);
        return hash_equals($expected, (string)$signature_header);
    }

    public static function parse_webhook_event($raw_body, $signature_header, $timestamp_header, $webhook_secret) {
        if (!self::verify_webhook_signature($raw_body, $signature_header, $timestamp_header, $webhook_secret)) {
            return null;
        }
        $decoded = json_decode((string)$raw_body, true);
        return is_array($decoded) ? $decoded : null;
    }
}
?>
