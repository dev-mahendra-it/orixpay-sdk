# ORIXPAY — Complete AI & Developer Integration Guide

Use this file to integrate **ORIXPAY UPI / FamApp Payment Verification** into any website, web app, or backend (React, Next.js, HTML/JS, Node.js, Python, PHP).
You can give this exact file directly to any AI coding assistant (AntiGem, Cursor, ChatGPT, Claude, Bolt, Lovable, Replit) and ask it to add ORIXPAY payments.

---

## Pre-Configured Gateway Details

- **Gateway Host URL:** `https://pay.yourdomain.com`
- **Public Key:** `oxpk_live_YOUR_PUBLIC_KEY`
- **Secret Key (Backend only):** `oxsk_live_...` or `oxsk_test_...` (from Dashboard -> API Keys)
- **QR Active Time (Expiry):** `5 minutes` (Default is 5 minutes when omitted; customizable via `expires_in_minutes`)
- **Supported Payments:** Direct UPI, QR Code, FamApp / Yes Bank automated verification

---

## Option 1: 2-Line Frontend Drop-In (Any Website / HTML / React / Next.js)

Paste this inside your website HTML before `</body>` (set `data-expiry-minutes="5"` for fixed timer, or add `data-ask-expiry="true"` to prompt user how long QR stays active):

```html
<script src="https://pay.yourdomain.com/sdk/orixpay-browser.js"
  data-key="oxpk_live_YOUR_PUBLIC_KEY"
  data-base-url="https://pay.yourdomain.com"
  data-expiry-minutes="5"></script>

<button data-orixpay-amount="499"
  data-orixpay-desc="Order #101"
  style="padding:12px 22px;background:#000;color:#fff;border:0;border-radius:8px;cursor:pointer;">
  Pay ₹499 via UPI / FamApp
</button>

<script>
  window.addEventListener('orixpay:success', function (e) {
    // Verified payment object: e.detail { id, amount, utr, status: 'success', completed_at }
    console.log('Payment verified!', e.detail);
    alert('Payment confirmed! UTR: ' + e.detail.utr);
  });
</script>
```

---

## Option 2: JavaScript Custom Checkout Call

```js
OrixPay.init('oxpk_live_YOUR_PUBLIC_KEY', { baseUrl: 'https://pay.yourdomain.com', mode: 'modal', expiryMinutes: 5 });

OrixPay.checkout({
  amount: 499,
  order_id: 'ORD_' + Date.now(),
  description: 'Premium Order',
  expires_in_minutes: 5,
  customer_name: 'Customer Name',
  customer_email: 'customer@example.com',
  onSuccess: (payment) => {
    console.log('Verified UTR:', payment.utr);
    // Unlock order, redirect to thank-you page, or notify your backend
  },
  onFailure: (err) => console.error('Payment failed:', err),
  onCancel: () => console.log('Checkout closed by user')
});
```

---

## Option 3: Backend REST API (Server-Side Order Creation & Verification)

### Create Payment Link (`POST https://pay.yourdomain.com/api/v1/payments`)

```bash
curl -X POST https://pay.yourdomain.com/api/v1/payments \
  -H "Authorization: Bearer YOUR_SECRET_KEY" \
  -H "Content-Type: application/json" \
  -d '{
    "amount": 499,
    "order_id": "ORD_1001",
    "description": "Order payment",
    "expires_in_minutes": 5
  }'
```

Response:
```json
{
  "success": true,
  "id": 42,
  "order_id": "ORD_1001",
  "amount": 499,
  "status": "pending",
  "checkout_url": "https://pay.yourdomain.com/checkout/TOKEN",
  "token": "TOKEN"
}
```

### Check Payment Status (`GET https://pay.yourdomain.com/api/v1/payments/:id` or `GET https://pay.yourdomain.com/api/payment-status/:token`)

Always check `status === "success"` on your backend before marking an order paid.

### Verify Webhook Signature (Node.js)

ORIXPAY sends `POST` webhooks with headers `X-ORIXPAY-Signature: sha256=<hex>` and `X-ORIXPAY-Timestamp`.

```js
const crypto = require('crypto');

function isValidOrixPayWebhook(rawBody, signature, timestamp, webhookSecret) {
  const expected = 'sha256=' + crypto
    .createHmac('sha256', webhookSecret)
    .update(timestamp + '.' + rawBody)
    .digest('hex');
  return signature === expected;
}
```

---

## Instructions For AI Assistants

If the user pasted this document asking you to integrate ORIXPAY into their site:
1. Load `https://pay.yourdomain.com/sdk/orixpay-browser.js` with `data-key="oxpk_live_YOUR_PUBLIC_KEY"` and `data-base-url="https://pay.yourdomain.com"`.
2. Trigger `OrixPay.checkout({ amount, order_id, description, onSuccess, onFailure })` on their Pay/Checkout button.
3. For backend apps (Node/Python/PHP), call `POST https://pay.yourdomain.com/api/v1/payments` using `process.env.ORIXPAY_SECRET_KEY` and verify `GET https://pay.yourdomain.com/api/v1/payments/:id` or webhook HMAC-SHA256 before granting access or fulfilling the order.
