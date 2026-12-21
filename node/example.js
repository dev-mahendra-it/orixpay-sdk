/**
 * ORIXPAY Node.js SDK Example
 * Run: ORIXPAY_SECRET_KEY=oxsk_test_... ORIXPAY_URL=https://pay.yourdomain.com node node/example.js
 */
const OrixPay = require('./orixpay-node');

async function main() {
  const secretKey = process.env.ORIXPAY_SECRET_KEY || 'oxsk_test_YOUR_SECRET_KEY';
  const baseUrl = process.env.ORIXPAY_URL || 'https://pay.yourdomain.com';

  const orix = new OrixPay(secretKey, { baseUrl });

  // 1. Create a UPI / FamApp payment link (default QR expiry: 5 minutes)
  const payment = await orix.createPayment({
    amount: 499,
    order_id: 'ORD_' + Date.now(),
    description: 'Order #101',
    expires_in_minutes: 5
  });
  console.log('Checkout URL:', payment.checkout_url);

  // 2. Fetch current payment status
  const status = await orix.getPayment(payment.id);
  console.log('Payment Status:', status);

  // 3. List recent payments & wallet balance
  const list = await orix.listPayments(10);
  console.log('Recent Payments Count:', Array.isArray(list.data) ? list.data.length : list);
  console.log('Wallet Balance:', await orix.getWalletBalance().catch(() => null));

  // 4. Verify & parse incoming webhook payload (payment.* & withdrawal.*)
  const sampleRawBody = JSON.stringify({ event: 'payment.success', data: { order_id: 'ORD_101' } });
  const isValid = OrixPay.verifyWebhookSignature(
    sampleRawBody,
    'sha256=replace_with_X-ORIXPAY-Signature_header',
    'replace_with_X-ORIXPAY-Timestamp_header',
    process.env.ORIXPAY_WEBHOOK_SECRET || 'whsec_YOUR_WEBHOOK_SECRET'
  );
  console.log('Webhook Valid:', isValid);
}

main().catch((err) => {
  console.error(err.message || err);
  process.exit(1);
});
