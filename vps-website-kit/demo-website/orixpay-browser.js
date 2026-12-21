/**
 * ORIXPAY Browser Widget & Checkout SDK v2.1.0
 * Works on any website and connects to your ORIXPAY Gateway / VPS URL.
 *
 * Quick Embed:
 *   <script src="https://YOUR_GATEWAY_HOST/sdk/orixpay-browser.js" data-key="oxpk_live_..." data-base-url="https://YOUR_GATEWAY_HOST" data-expiry-minutes="5"></script>
 *   <button data-orixpay-amount="499" data-orixpay-desc="Order #101" data-orixpay-expiry="5">Pay ₹499 via UPI / FamApp</button>
 *
 * JavaScript API:
 *   OrixPay.init('oxpk_live_...', { baseUrl: 'https://YOUR_GATEWAY_HOST', mode: 'modal', expiryMinutes: 5 });
 *   OrixPay.checkout({
 *     amount: 499,
 *     order_id: 'ORD_101',
 *     description: 'Order #101',
 *     expiry_minutes: 5, // QR stays active for 5 minutes (default) then expires automatically
 *     onSuccess: (payment) => console.log('Paid:', payment.utr),
 *     onFailure: (err) => console.error(err),
 *     onCancel: () => console.log('Cancelled')
 *   });
 */
(function (global) {
  'use strict';

  function detectOrigin() {
    try {
      const s = document.currentScript || document.querySelector('script[src*="orixpay-browser.js"]');
      if (s && s.dataset && s.dataset.baseUrl) return s.dataset.baseUrl.replace(/\/+$/, '');
      if (s && s.src) {
        const u = new URL(s.src, global.location ? global.location.href : 'https://pay.yourdomain.com');
        return u.origin;
      }
    } catch (_) {}
    return (global.location && global.location.origin && global.location.origin !== 'null')
      ? global.location.origin
      : 'https://pay.yourdomain.com';
  }

  function ensureModalAnim() {
    if (document.getElementById('orixpay-anim-css')) return;
    const st = document.createElement('style');
    st.id = 'orixpay-anim-css';
    st.textContent = '@keyframes orixFadeIn{from{opacity:0}to{opacity:1}}@keyframes orixPopSpring{from{opacity:0;transform:translateY(22px) scale(.92)}65%{opacity:1;transform:translateY(-2px) scale(1.01)}to{opacity:1;transform:none}}';
    document.head.appendChild(st);
  }

  function closeModalOverlay(el) {
    if (!el || !el.parentNode) return;
    el.style.transition = 'opacity .18s ease';
    el.style.opacity = '0';
    setTimeout(() => { if (el.parentNode) el.parentNode.removeChild(el); }, 180);
  }

  function openCheckoutModal(checkoutUrl, onClose) {
    ensureModalAnim();
    const wrap = document.createElement('div');
    wrap.id = 'orixpay-modal-overlay';
    wrap.style.cssText = 'position:fixed;inset:0;z-index:2147483647;background:rgba(0,0,0,0.65);backdrop-filter:blur(6px);display:flex;align-items:center;justify-content:center;padding:16px;animation:orixFadeIn .2s ease both;';

    const box = document.createElement('div');
    box.style.cssText = 'width:100%;max-width:480px;height:min(86vh,700px);background:#fff;border-radius:14px;overflow:hidden;box-shadow:0 24px 60px rgba(0,0,0,.35);display:flex;flex-direction:column;border:1px solid #e4e4e7;animation:orixPopSpring .34s cubic-bezier(0.22,1.26,0.36,1) both;';

    const bar = document.createElement('div');
    bar.style.cssText = 'display:flex;align-items:center;justify-content:space-between;padding:10px 14px;border-bottom:1px solid #e4e4e7;background:#fafafa;font-family:system-ui,-apple-system,sans-serif;font-size:13px;font-weight:600;color:#09090b;';
    bar.innerHTML = '<span>ORIXPAY UPI Checkout</span>';

    const actions = document.createElement('div');
    actions.style.cssText = 'display:flex;align-items:center;gap:8px;';

    const ext = document.createElement('a');
    ext.href = checkoutUrl;
    ext.target = '_blank';
    ext.rel = 'noopener noreferrer';
    ext.textContent = 'Open Tab';
    ext.style.cssText = 'font-size:11.5px;color:#52525b;text-decoration:none;padding:4px 8px;border:1px solid #d4d4d8;border-radius:6px;background:#fff;';

    const closeBtn = document.createElement('button');
    closeBtn.type = 'button';
    closeBtn.textContent = 'Close';
    closeBtn.style.cssText = 'font-size:12px;color:#09090b;background:#fff;border:1px solid #d4d4d8;border-radius:6px;padding:4px 10px;cursor:pointer;';
    closeBtn.onclick = function () {
      closeModalOverlay(wrap);
      if (onClose) onClose();
    };

    actions.appendChild(ext);
    actions.appendChild(closeBtn);
    bar.appendChild(actions);

    const frame = document.createElement('iframe');
    frame.src = checkoutUrl;
    frame.style.cssText = 'flex:1;width:100%;border:0;background:#fff;';
    frame.setAttribute('allow', 'clipboard-write');

    box.appendChild(bar);
    box.appendChild(frame);
    wrap.appendChild(box);
    document.body.appendChild(wrap);
    return wrap;
  }

  function askWebsiteExpiry(defaultMins, cb) {
    ensureModalAnim();
    const wrap = document.createElement('div');
    wrap.style.cssText = 'position:fixed;inset:0;z-index:2147483647;background:rgba(0,0,0,0.6);backdrop-filter:blur(5px);display:flex;align-items:center;justify-content:center;padding:16px;animation:orixFadeIn .18s ease both;';
    const card = document.createElement('div');
    card.style.cssText = 'width:100%;max-width:360px;background:#fff;border:1px solid #e4e4e7;border-radius:14px;padding:20px;box-shadow:0 20px 50px rgba(0,0,0,.25);font-family:system-ui,-apple-system,sans-serif;color:#09090b;animation:orixPopSpring .28s cubic-bezier(0.22,1.26,0.36,1) both;';
    card.innerHTML =
      '<div style="font-size:15px;font-weight:700;margin-bottom:6px;">Select QR Active Time</div>' +
      '<div style="font-size:12.5px;color:#71717a;margin-bottom:14px;">Choose how long the UPI QR should stay active before expiring (Default: 5 min).</div>' +
      '<select id="orix-exp-pick" style="width:100%;height:38px;border:1px solid #d4d4d8;border-radius:8px;padding:0 10px;font-size:13px;margin-bottom:10px;background:#fff;color:#09090b;">' +
        '<option value="5">5 minutes (Default)</option>' +
        '<option value="10">10 minutes</option>' +
        '<option value="15">15 minutes</option>' +
        '<option value="30">30 minutes</option>' +
        '<option value="60">1 hour</option>' +
        '<option value="1440">24 hours</option>' +
        '<option value="custom">Custom minutes...</option>' +
      '</select>' +
      '<input id="orix-exp-custom" type="number" min="1" max="129600" placeholder="Enter minutes" style="display:none;width:100%;height:38px;border:1px solid #d4d4d8;border-radius:8px;padding:0 10px;font-size:13px;margin-bottom:10px;box-sizing:border-box;">' +
      '<div style="display:flex;gap:8px;justify-content:flex-end;margin-top:8px;">' +
        '<button type="button" id="orix-exp-cancel" style="padding:8px 14px;border:1px solid #d4d4d8;background:#fff;border-radius:8px;font-size:12.5px;cursor:pointer;">Cancel</button>' +
        '<button type="button" id="orix-exp-go" style="padding:8px 16px;border:0;background:#09090b;color:#fff;border-radius:8px;font-size:12.5px;font-weight:600;cursor:pointer;">Generate QR</button>' +
      '</div>';
    wrap.appendChild(card);
    document.body.appendChild(wrap);
    const sel = card.querySelector('#orix-exp-pick');
    const cust = card.querySelector('#orix-exp-custom');
    if (['5', '10', '15', '30', '60', '1440'].includes(String(defaultMins))) sel.value = String(defaultMins);
    else if (defaultMins > 0) { sel.value = 'custom'; cust.style.display = 'block'; cust.value = String(defaultMins); }
    sel.onchange = () => { cust.style.display = sel.value === 'custom' ? 'block' : 'none'; };
    card.querySelector('#orix-exp-cancel').onclick = () => { closeModalOverlay(wrap); cb(null); };
    card.querySelector('#orix-exp-go').onclick = () => {
      const m = sel.value === 'custom' ? Math.max(1, Number(cust.value) || 5) : Number(sel.value) || 5;
      closeModalOverlay(wrap);
      cb(m);
    };
  }

  const OrixPay = {
    config: { baseUrl: detectOrigin(), publicKey: null, mode: 'modal', expiryMinutes: 5, askExpiry: false },

    init(publicKey, options = {}) {
      if (!publicKey || !publicKey.startsWith('oxpk_')) {
        throw new Error('Invalid public key. Must start with oxpk_');
      }
      this.config.publicKey = publicKey.trim();
      if (options.baseUrl) this.config.baseUrl = String(options.baseUrl).replace(/\/+$/, '');
      if (options.mode) this.config.mode = options.mode;
      if (options.expiryMinutes > 0 || options.expiry_minutes > 0) {
        this.config.expiryMinutes = Math.max(1, Math.round(Number(options.expiryMinutes || options.expiry_minutes)));
      }
      if (options.askExpiry !== undefined) this.config.askExpiry = !!options.askExpiry;
      return this;
    },

    async checkout(opts) {
      const { amount, order_id, description, customer_email, customer_name, mode, expiry_minutes, expires_in_minutes, askExpiry, onSuccess, onFailure, onCancel } = opts || {};
      if (!this.config.publicKey) throw new Error('Call OrixPay.init(publicKey, { baseUrl }) first');
      if (!amount || Number(amount) <= 0) throw new Error('Valid positive amount required');

      const shouldAsk = (askExpiry !== undefined ? askExpiry : this.config.askExpiry) &&
        !(expiry_minutes > 0 || expires_in_minutes > 0) &&
        typeof document !== 'undefined';

      let chosenMinutes = Number(expiry_minutes || expires_in_minutes || this.config.expiryMinutes || 5);
      if (shouldAsk) {
        chosenMinutes = await new Promise(resolve => askWebsiteExpiry(chosenMinutes, resolve));
        if (!chosenMinutes) { if (onCancel) onCancel(); return null; }
      }
      chosenMinutes = Math.max(1, Math.round(chosenMinutes || 5));

      const uiMode = mode || this.config.mode || 'modal';
      try {
        const res = await fetch(this.config.baseUrl + '/api/public/checkout', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            public_key: this.config.publicKey,
            amount: Number(amount),
            order_id: order_id || 'ORD_' + Date.now(),
            description: description || undefined,
            customer_email: customer_email || undefined,
            customer_name: customer_name || undefined,
            expires_in_minutes: chosenMinutes
          })
        });

        const data = await res.json();
        if (!res.ok) throw new Error(data.error || 'Failed to create checkout');

        const checkoutUrl = data.checkout_url && data.checkout_url.startsWith('http')
          ? data.checkout_url
          : this.config.baseUrl + '/checkout/' + data.token;

        if (uiMode === 'redirect') {
          global.location.href = checkoutUrl;
          return data;
        }

        let stopped = false;
        let overlay = null;
        let popup = null;
        let interval = null;

        function cleanup() {
          stopped = true;
          if (interval) { clearInterval(interval); interval = null; }
          if (overlay) { closeModalOverlay(overlay); overlay = null; }
          if (popup && !popup.closed) { try { popup.close(); } catch (_) {} }
        }

        if (uiMode === 'popup') {
          popup = global.open(checkoutUrl, 'orixpay_checkout', 'width=480,height=740');
          if (!popup) overlay = openCheckoutModal(checkoutUrl, () => { cleanup(); if (onCancel) onCancel(); });
        } else {
          overlay = openCheckoutModal(checkoutUrl, () => { cleanup(); if (onCancel) onCancel(); });
        }

        interval = setInterval(async () => {
          if (stopped) return;
          if (popup && popup.closed && !overlay) {
            cleanup();
            if (onCancel) onCancel();
            return;
          }
          try {
            const statusRes = await fetch(this.config.baseUrl + '/api/payment-status/' + encodeURIComponent(data.token));
            const status = await statusRes.json();
            if (status.status === 'success') {
              cleanup();
              if (onSuccess) onSuccess(status);
            } else if (status.status === 'expired' || status.expired) {
              cleanup();
              global.dispatchEvent(new CustomEvent('orixpay:expired', { detail: status }));
              if (onFailure) onFailure(new Error('QR payment link expired'));
            } else if (status.status === 'failed') {
              cleanup();
              if (onFailure) onFailure(new Error('Payment failed'));
            }
          } catch (_) {}
        }, 3000);

        return data;
      } catch (e) {
        if (onFailure) onFailure(e);
        throw e;
      }
    },

    async getStatus(token) {
      if (!token) throw new Error('Checkout token is required');
      const res = await fetch(this.config.baseUrl + '/api/payment-status/' + encodeURIComponent(token));
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to read status');
      return data;
    },

    async verifyUtr(token, utr) {
      if (!token || !utr) throw new Error('Checkout token and UTR are required');
      const res = await fetch(this.config.baseUrl + '/api/checkout/' + encodeURIComponent(token) + '/verify-utr', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ utr: String(utr).trim() })
      });
      const data = await res.json();
      if (!res.ok && res.status !== 202 && res.status !== 409) throw new Error(data.error || 'UTR verification failed');
      if (data && data.verified) {
        global.dispatchEvent(new CustomEvent('orixpay:success', { detail: data }));
      }
      return data;
    }
  };

  function autoBind() {
    try {
      const s = document.querySelector('script[src*="orixpay-browser.js"]');
      if (s && s.dataset) {
        if (s.dataset.baseUrl) OrixPay.config.baseUrl = s.dataset.baseUrl.replace(/\/+$/, '');
        if (s.dataset.expiryMinutes && Number(s.dataset.expiryMinutes) > 0) OrixPay.config.expiryMinutes = Math.max(1, Math.round(Number(s.dataset.expiryMinutes)));
        if (s.dataset.askExpiry === 'true') OrixPay.config.askExpiry = true;
        if (s.dataset.key && s.dataset.key.startsWith('oxpk_')) OrixPay.init(s.dataset.key, { baseUrl: OrixPay.config.baseUrl });
      }
      document.addEventListener('click', (e) => {
        const btn = e.target.closest && e.target.closest('[data-orixpay-amount]');
        if (!btn) return;
        e.preventDefault();
        const key = btn.dataset.orixpayKey || OrixPay.config.publicKey;
        const base = btn.dataset.orixpayUrl || OrixPay.config.baseUrl;
        const exp = btn.dataset.orixpayExpiry ? Number(btn.dataset.orixpayExpiry) : undefined;
        const ask = btn.dataset.orixpayAskExpiry === 'true' ? true : undefined;
        if (key && key !== OrixPay.config.publicKey) OrixPay.init(key, { baseUrl: base });
        OrixPay.checkout({
          amount: Number(btn.dataset.orixpayAmount),
          order_id: btn.dataset.orixpayOrder || 'ORD_' + Date.now(),
          description: btn.dataset.orixpayDesc || btn.textContent.trim(),
          expires_in_minutes: exp,
          askExpiry: ask,
          onSuccess: (p) => global.dispatchEvent(new CustomEvent('orixpay:success', { detail: p })),
          onFailure: (err) => global.dispatchEvent(new CustomEvent('orixpay:failure', { detail: err }))
        });
      });
    } catch (_) {}
  }

  if (typeof document !== 'undefined') {
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', autoBind);
    else autoBind();
  }

  if (typeof module !== 'undefined' && module.exports) module.exports = OrixPay;
  else global.OrixPay = OrixPay;
})(typeof window !== 'undefined' ? window : global);
