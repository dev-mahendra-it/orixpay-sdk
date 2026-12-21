/**
 * ORIXPAY Official Node.js SDK v2.1.0
 */
const crypto = require('crypto');

class OrixPay {
  constructor(secretKey, options = {}) {
    if (!secretKey || !String(secretKey).startsWith('oxsk_')) {
      throw new Error('Invalid secret key. Must start with oxsk_');
    }
    this.secretKey = secretKey;
    const host = (options.baseUrl || process.env.ORIXPAY_URL || 'http://localhost:3000').replace(/\/+$/, '');
    this.baseUrl = host.endsWith('/api/v1') ? host : host + '/api/v1';
    this.origin = host.endsWith('/api/v1') ? host.slice(0, -7) : host;
  }

  async createPayment(amountOrOpts, orderId, description, expiryMinutes = 5) {
    const body = typeof amountOrOpts === 'object' && amountOrOpts !== null
      ? { expires_in_minutes: 5, ...amountOrOpts }
      : { amount: amountOrOpts, order_id: orderId, description, expires_in_minutes: Number(expiryMinutes) || 5 };
    const res = await fetch(this.baseUrl + '/payments', {
      method: 'POST',
      headers: { Authorization: 'Bearer ' + this.secretKey, 'Content-Type': 'application/json' },
      body: JSON.stringify(body)
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'ORIXPAY API error');
    return data;
  }

  async getPayment(id) {
    const res = await fetch(this.baseUrl + '/payments/' + encodeURIComponent(id), {
      headers: { Authorization: 'Bearer ' + this.secretKey }
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'ORIXPAY API error');
    return data;
  }

  async listPayments(limit = 25) {
    const res = await fetch(this.baseUrl + '/payments?limit=' + encodeURIComponent(limit), {
      headers: { Authorization: 'Bearer ' + this.secretKey }
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'ORIXPAY API error');
    return data;
  }

  async verifyByUtr(checkoutToken, utr) {
    if (!checkoutToken || !utr) throw new Error('checkoutToken and utr are required');
    const res = await fetch(this.baseUrl + '/payments/' + encodeURIComponent(checkoutToken) + '/verify-utr', {
      method: 'POST',
      headers: { Authorization: 'Bearer ' + this.secretKey, 'Content-Type': 'application/json' },
      body: JSON.stringify({ utr: String(utr).trim() })
    });
    const data = await res.json();
    if (!res.ok && res.status !== 202 && res.status !== 409) throw new Error(data.error || 'UTR verification failed');
    return data;
  }

  async getWalletBalance() {
    const res = await fetch(this.baseUrl + '/wallet', {
      headers: { Authorization: 'Bearer ' + this.secretKey }
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'ORIXPAY API error');
    return data;
  }

  static verifyWebhookSignature(rawBody, signatureHeader, timestampHeader, webhookSecret) {
    if (!signatureHeader || !timestampHeader || !webhookSecret) return false;
    const raw = Buffer.isBuffer(rawBody) ? rawBody.toString('utf8') : String(rawBody || '');
    const expected = 'sha256=' + crypto.createHmac('sha256', webhookSecret).update(`${timestampHeader}.${raw}`).digest('hex');
    const a = Buffer.from(String(signatureHeader));
    const b = Buffer.from(expected);
    return a.length === b.length && crypto.timingSafeEqual(a, b);
  }

  static parseWebhookEvent(rawBody, signatureHeader, timestampHeader, webhookSecret) {
    if (!OrixPay.verifyWebhookSignature(rawBody, signatureHeader, timestampHeader, webhookSecret)) {
      throw new Error('Invalid ORIXPAY webhook signature');
    }
    const raw = Buffer.isBuffer(rawBody) ? rawBody.toString('utf8') : String(rawBody || '{}');
    return JSON.parse(raw);
  }
}

module.exports = OrixPay;
