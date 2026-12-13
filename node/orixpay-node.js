/**
 * ORIXPAY Official Node.js SDK v2.0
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
    return await res.json();
  }

  async listPayments(limit = 25) {
    const res = await fetch(this.baseUrl + '/payments?limit=' + encodeURIComponent(limit), {
      headers: { Authorization: 'Bearer ' + this.secretKey }
    });
    return await res.json();
  }

  static verifyWebhookSignature(rawBody, signatureHeader, timestampHeader, webhookSecret) {
    if (!signatureHeader || !timestampHeader || !webhookSecret) return false;
    const expected = 'sha256=' + crypto.createHmac('sha256', webhookSecret).update(`${timestampHeader}.${rawBody}`).digest('hex');
    const a = Buffer.from(String(signatureHeader));
    const b = Buffer.from(expected);
    return a.length === b.length && crypto.timingSafeEqual(a, b);
  }
}

module.exports = OrixPay;
