const DEFAULT_HOST = "https://pay.yourdomain.com";
const DEFAULT_KEY = "oxpk_live_YOUR_PUBLIC_KEY";
const DEFAULT_EXP = 5;
let pollTimer = null;
let cdTimer = null;

function getCfg() {
  return new Promise(resolve => {
    if (!chrome.storage || !chrome.storage.local) return resolve({ host: DEFAULT_HOST, key: DEFAULT_KEY, exp: DEFAULT_EXP });
    chrome.storage.local.get(['orix_host', 'orix_key', 'orix_exp'], r => {
      resolve({ host: (r.orix_host || DEFAULT_HOST).replace(/\/+$/, ''), key: r.orix_key || DEFAULT_KEY, exp: Number(r.orix_exp || DEFAULT_EXP) || 5 });
    });
  });
}

document.getElementById('optsBtn').onclick = () => chrome.runtime.openOptionsPage();
const expSel = document.getElementById('expSel');
const expCustom = document.getElementById('expCustom');
expSel.onchange = () => { expCustom.style.display = expSel.value === 'custom' ? 'block' : 'none'; };

getCfg().then(cfg => {
  document.getElementById('gatewayLbl').textContent = 'Gateway: ' + cfg.host + ' · Key: ' + cfg.key.slice(0, 14) + '…';
  if ([5,10,15,30,60].includes(cfg.exp)) expSel.value = String(cfg.exp);
  else { expSel.value = 'custom'; expCustom.style.display = 'block'; expCustom.value = String(cfg.exp); }
});

document.getElementById('genBtn').onclick = async () => {
  const errEl = document.getElementById('errBox');
  errEl.style.display = 'none';
  const amount = Number(document.getElementById('amt').value);
  const desc = document.getElementById('desc').value.trim();
  const mins = expSel.value === 'custom' ? Math.max(1, Number(expCustom.value) || 5) : Number(expSel.value) || 5;
  if (!(amount > 0)) { errEl.textContent = 'Enter a valid amount'; errEl.style.display = 'block'; return; }

  const cfg = await getCfg();
  try {
    const res = await fetch(cfg.host + '/api/public/checkout', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ public_key: cfg.key, amount, description: desc || 'Extension Payment', expires_in_minutes: mins })
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Gateway error');

    const checkoutUrl = data.checkout_url && data.checkout_url.startsWith('http') ? data.checkout_url : cfg.host + '/checkout/' + data.token;
    const expiresAt = Number(data.expires_at || (Date.now() + mins * 60000));
    document.getElementById('linkOut').value = checkoutUrl;
    document.getElementById('qrImg').src = cfg.host + '/api/checkout/' + encodeURIComponent(data.token) + '/qr.png';
    document.getElementById('qrImg').style.opacity = '1';
    document.getElementById('resBox').style.display = 'block';
    document.getElementById('statusTag').className = 'status pend';
    document.getElementById('settleTag').textContent = data.settlement_mode === 'admin' ? 'Admin Autopay (Wallet Credit)' : 'Direct UPI Settlement';
    document.getElementById('utrBox').style.display = 'none';
    document.getElementById('utrIn').value = '';

    document.getElementById('verifyUtrBtn').onclick = async () => {
      const utr = document.getElementById('utrIn').value.trim();
      if (!utr) return;
      try {
        const vr = await fetch(cfg.host + '/api/checkout/' + encodeURIComponent(data.token) + '/verify-utr', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ utr })
        });
        const vj = await vr.json();
        if (vj.verified) {
          if (pollTimer) clearInterval(pollTimer);
          if (cdTimer) clearInterval(cdTimer);
          document.getElementById('statusTag').className = 'status ok';
          document.getElementById('statusTag').style.background = '';
          document.getElementById('statusTag').style.color = '';
          document.getElementById('statusTag').textContent = 'Paid · UTR: ' + (vj.payment?.utr || utr);
          document.getElementById('utrBox').style.display = 'none';
        } else {
          errEl.textContent = vj.message || vj.error || 'UTR not matched yet — try again shortly';
          errEl.style.display = 'block';
        }
      } catch (ex) {
        errEl.textContent = ex.message;
        errEl.style.display = 'block';
      }
    };

    if (cdTimer) clearInterval(cdTimer);
    const updCd = () => {
      const rem = Math.max(0, Math.floor((expiresAt - Date.now()) / 1000));
      const mm = String(Math.floor(rem / 60)).padStart(2, '0');
      const ss = String(rem % 60).padStart(2, '0');
      if (rem <= 0) {
        clearInterval(cdTimer);
        if (pollTimer) clearInterval(pollTimer);
        document.getElementById('statusTag').className = 'status';
        document.getElementById('statusTag').style.background = '#fee2e2';
        document.getElementById('statusTag').style.color = '#991b1b';
        document.getElementById('statusTag').textContent = 'QR Expired';
        document.getElementById('qrImg').style.opacity = '0.25';
        document.getElementById('utrBox').style.display = 'block';
      } else {
        document.getElementById('statusTag').textContent = 'Waiting · ' + mm + ':' + ss + ' left';
      }
    };
    updCd();
    cdTimer = setInterval(updCd, 1000);

    document.getElementById('copyBtn').onclick = () => navigator.clipboard.writeText(checkoutUrl);
    document.getElementById('openBtn').onclick = () => chrome.tabs.create({ url: checkoutUrl });

    if (pollTimer) clearInterval(pollTimer);
    pollTimer = setInterval(async () => {
      try {
        const sRes = await fetch(cfg.host + '/api/payment-status/' + encodeURIComponent(data.token));
        const st = await sRes.json();
        if (st.status === 'success') {
          clearInterval(pollTimer); clearInterval(cdTimer);
          document.getElementById('statusTag').className = 'status ok';
          document.getElementById('statusTag').textContent = 'Paid · UTR: ' + (st.utr || 'Verified');
          document.getElementById('utrBox').style.display = 'none';
        } else if (st.status === 'manual_review') {
          clearInterval(pollTimer); clearInterval(cdTimer);
          document.getElementById('statusTag').className = 'status pend';
          document.getElementById('statusTag').textContent = 'Under Review · Check Dashboard';
        } else if (st.status === 'expired' || st.expired) {
          clearInterval(pollTimer); clearInterval(cdTimer);
          document.getElementById('statusTag').textContent = 'QR Expired';
          document.getElementById('qrImg').style.opacity = '0.25';
          document.getElementById('utrBox').style.display = 'block';
        }
      } catch (_) {}
    }, 3000);
  } catch (e) {
    errEl.textContent = e.message;
    errEl.style.display = 'block';
  }
};
