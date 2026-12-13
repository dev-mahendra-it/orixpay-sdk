<?php
class OrixPay {
    private $secret_key;
    private $base_url;

    public function __construct($secret_key, $base_url = 'http://localhost:3000') {
        $this->secret_key = $secret_key;
        $host = rtrim($base_url, '/');
        $this->base_url = substr($host, -7) === '/api/v1' ? $host : $host . '/api/v1';
    }

    public function create_payment($amount, $order_id = null, $description = null, $expiry_minutes = 5) {
        $payload = ['amount' => $amount, 'expires_in_minutes' => max(1, (int)$expiry_minutes)];
        if ($order_id !== null) $payload['order_id'] = $order_id;
        if ($description !== null) $payload['description'] = $description;
        $ch = curl_init($this->base_url . '/payments');
        curl_setopt($ch, CURLOPT_POST, 1);
        curl_setopt($ch, CURLOPT_POSTFIELDS, json_encode($payload));
        curl_setopt($ch, CURLOPT_HTTPHEADER, ['Authorization: Bearer ' . $this->secret_key, 'Content-Type: application/json']);
        curl_setopt($ch, CURLOPT_RETURNTRANSFER, true);
        curl_setopt($ch, CURLOPT_TIMEOUT, 15);
        return json_decode(curl_exec($ch), true);
    }

    public function get_payment($payment_id) {
        $ch = curl_init($this->base_url . '/payments/' . urlencode((string)$payment_id));
        curl_setopt($ch, CURLOPT_HTTPHEADER, ['Authorization: Bearer ' . $this->secret_key]);
        curl_setopt($ch, CURLOPT_RETURNTRANSFER, true);
        curl_setopt($ch, CURLOPT_TIMEOUT, 15);
        return json_decode(curl_exec($ch), true);
    }

    public static function verify_webhook_signature($raw_body, $signature_header, $timestamp_header, $webhook_secret) {
        if (!$signature_header || !$timestamp_header || !$webhook_secret) return false;
        $expected = 'sha256=' . hash_hmac('sha256', $timestamp_header . '.' . $raw_body, $webhook_secret);
        return hash_equals($expected, (string)$signature_header);
    }
}
?>
