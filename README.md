# ORIXPAY SDK & Connectors Suite

Official client SDKs, browser drop-in widget, Chrome extension, WooCommerce payment gateway plugin, and VPS integration kit for connecting any website or backend to your self-hosted **ORIXPAY** UPI & FamApp verification gateway.

## Repository Contents

```text
orixpay-sdk/
├── node/                   # Node.js SDK (`OrixPay` class, zero external deps on Node >= 18)
├── browser/                # Drop-in HTML/React/Next.js checkout modal, popup & QR expiry prompt
├── python/                 # Python SDK (`requests` + `pyproject.toml`)
├── php/                    # PHP SDK (`ext-curl` + `composer.json`)
├── chrome-extension/       # Manifest V3 Chrome/Edge/Brave/Kiwi payment link & QR generator
├── woocommerce-plugin/     # WordPress / WooCommerce payment gateway plugin with webhooks
├── vps-website-kit/        # Nginx, PM2, `.env.vps.example`, setup script & external store demo
├── ORIXPAY-AI-INTEGRATION.md  # Single-file specification for AI coding assistants
├── package.json            # Root npm package entry (`node/orixpay-node.js`)
└── LICENSE                 # MIT License
```

---

## 1. Quick Start by Platform

### Browser Widget (HTML / React / Next.js / Static Sites)

Add [`browser/orixpay-browser.js`](browser/orixpay-browser.js) (or serve it directly from your gateway at `https://YOUR_GATEWAY_HOST/sdk/orixpay-browser.js`):

```html
<script
  src="https://YOUR_GATEWAY_HOST/sdk/orixpay-browser.js"
  data-key="oxpk_live_YOUR_PUBLIC_KEY"
  data-base-url="https://YOUR_GATEWAY_HOST"
  data-expiry-minutes="5"></script>

<button data-orixpay-amount="499" data-orixpay-desc="Order #101">
  Pay ₹499 via UPI / FamApp
</button>

<script>
  window.addEventListener('orixpay:success', function (e) {
    console.log('Verified payment:', e.detail);
  });
</script>
```

Or invoke programmatically with custom modal / popup / redirect mode or user-selected QR expiry (`askExpiry: true`):

```js
OrixPay.init('oxpk_live_YOUR_PUBLIC_KEY', {
  baseUrl: 'https://YOUR_GATEWAY_HOST',
  mode: 'modal',
  expiryMinutes: 5
});

OrixPay.checkout({
  amount: 499,
  order_id: 'ORD_101',
  description: 'Premium Order',
  expires_in_minutes: 5,
  onSuccess: (payment) => console.log('Verified UTR:', payment.utr),
  onFailure: (err) => console.error(err),
  onCancel: () => console.log('Cancelled')
});
```

See [`browser/example.html`](browser/example.html).

---

### Node.js SDK (`node >= 18`)

Install from **GitHub Packages** or directly from GitHub:

```bash
# Option A: From GitHub Packages (set once in .npmrc: @dev-mahendra-it:registry=https://npm.pkg.github.com)
npm install @dev-mahendra-it/orixpay-sdk

# Option B: Direct git install
npm install github:dev-mahendra-it/orixpay-sdk
```

```js
const OrixPay = require('@dev-mahendra-it/orixpay-sdk'); // or require('./node/orixpay-node')

const orix = new OrixPay(process.env.ORIXPAY_SECRET_KEY, {
  baseUrl: 'https://YOUR_GATEWAY_HOST'
});

const payment = await orix.createPayment({
  amount: 499,
  order_id: 'ORD_101',
  description: 'Order #101',
  expires_in_minutes: 5
});

console.log(payment.checkout_url, 'settlement_mode:', payment.settlement_mode);
const status = await orix.getPayment(payment.id);
const recent = await orix.listPayments(25);
const wallet = await orix.getWalletBalance();
// Fallback UTR verification if needed:
// const verified = await orix.verifyByUtr(payment.token, '634020991122');
```

See [`node/example.js`](node/example.js).

---

### Python SDK (`python >= 3.8`)

Install dependencies (`requests`):

```bash
pip install -r python/requirements.txt
# or install package locally:
pip install ./python
```

```python
from orixpay import OrixPay

client = OrixPay(secret_key="oxsk_live_YOUR_SECRET_KEY", base_url="https://YOUR_GATEWAY_HOST")
payment = client.create_payment(
    amount=499,
    order_id="ORD_101",
    description="Order #101",
    customer_email="buyer@example.com",
    expiry_minutes=5,
)
print(payment["checkout_url"])
status = client.get_payment(payment["id"])
```

See [`python/example.py`](python/example.py).

---

### PHP SDK (`php >= 7.4`, `ext-curl`, `ext-json`)

Require [`php/OrixPay.php`](php/OrixPay.php):

```php
<?php
require_once __DIR__ . '/php/OrixPay.php';

$orix = new OrixPay('oxsk_live_YOUR_SECRET_KEY', 'https://YOUR_GATEWAY_HOST');
$payment = $orix->create_payment(499, 'ORD_101', 'Order #101', 5);
$status = $orix->get_payment($payment['id']);
```

See [`php/example.php`](php/example.php).

---

## 2. Webhook Signature Verification & Withdrawal Events

ORIXPAY delivers signed `POST` webhooks with headers:
- `X-ORIXPAY-Signature: sha256=<hex>`
- `X-ORIXPAY-Timestamp: <unix_ms_or_seconds>`
- `X-ORIXPAY-Event: payment.success | payment.failed | payment.manual_review | withdrawal.requested | withdrawal.processing | withdrawal.paid | withdrawal.rejected`

Always compute the HMAC-SHA256 digest over `` `${timestamp}.${rawBody}` `` using constant-time comparison before fulfilling orders:

- **Node.js:** `OrixPay.verifyWebhookSignature(rawBody, signatureHeader, timestampHeader, webhookSecret)` or `OrixPay.parseWebhookEvent(...)`
- **Python:** `OrixPay.verify_webhook_signature(...)` or `OrixPay.parse_webhook_event(...)`
- **PHP:** `OrixPay::verify_webhook_signature(...)` or `OrixPay::parse_webhook_event(...)`

---

## 3. Ready-Made Connectors & Kits

| Connector | Folder | Purpose |
| :--- | :--- | :--- |
| **Chrome / Browser Extension** | [`chrome-extension/`](chrome-extension/) | Manifest V3 extension (`Load unpacked` in Chrome/Edge/Brave/Kiwi) to create UPI/FamApp links & QR codes from any tab. Configure host & `oxpk_...` key under `Options -> VPS / Keys`. |
| **WooCommerce Plugin** | [`woocommerce-plugin/`](woocommerce-plugin/) | WordPress / WooCommerce payment gateway supporting custom QR expiry, return verification, and signed `payment.success` webhooks (`/?wc-api=orixpay_webhook`). |
| **VPS & External Website Kit** | [`vps-website-kit/`](vps-website-kit/) | Ready-to-use `nginx-orixpay.conf`, `ecosystem.config.js`, `.env.vps.example`, `vps-setup.sh`, and a standalone store demo (`demo-website/index.html`). |
| **AI Assistant Integration Guide** | [`ORIXPAY-AI-INTEGRATION.md`](ORIXPAY-AI-INTEGRATION.md) | Copy/paste specification you can hand to any AI coding tool to integrate ORIXPAY into an existing app. |

> Pre-configured bundles containing your exact live domain and public key can also be downloaded anytime from your ORIXPAY Dashboard (`Dashboard -> SDKs & Extensions`).

---

## 4. Security Best Practices

- **Never expose `oxsk_...` Secret Keys or `whsec_...` Webhook Secrets** in frontend JavaScript, HTML, Chrome extensions, or public repositories.
- Use `oxpk_...` **Public Keys** only for client-side widgets/extensions (`POST /api/public/checkout`), and confirm payment status server-side (`GET /api/v1/payments/:id` or signed webhooks) before unlocking products or services.

## License

Licensed under the [MIT License](LICENSE).
