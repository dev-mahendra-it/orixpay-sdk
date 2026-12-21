<?php
/**
 * ORIXPAY PHP SDK Example
 * Run: php php/example.php
 */
require_once __DIR__ . '/OrixPay.php';

$secretKey = getenv('ORIXPAY_SECRET_KEY') ?: 'oxsk_test_YOUR_SECRET_KEY';
$baseUrl   = getenv('ORIXPAY_URL') ?: 'https://pay.yourdomain.com';

$orix = new OrixPay($secretKey, $baseUrl);

// 1. Create a UPI payment link (default QR expiry: 5 minutes)
$payment = $orix->create_payment(499, 'ORD_' . time(), 'Order #101', 5);
print_r($payment);

// 2. Fetch payment status & wallet balance
if (!empty($payment['id'])) {
    $status = $orix->get_payment($payment['id']);
    print_r($status);
}
print_r($orix->get_wallet_balance());

// 3. Verify incoming webhook signature
$rawBody       = file_get_contents('php://input') ?: '{}';
$sigHeader     = $_SERVER['HTTP_X_ORIXPAY_SIGNATURE'] ?? '';
$tsHeader      = $_SERVER['HTTP_X_ORIXPAY_TIMESTAMP'] ?? '';
$webhookSecret = getenv('ORIXPAY_WEBHOOK_SECRET') ?: 'whsec_YOUR_WEBHOOK_SECRET';

$isValid = OrixPay::verify_webhook_signature($rawBody, $sigHeader, $tsHeader, $webhookSecret);
var_dump($isValid);
