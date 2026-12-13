const DEFAULT_HOST = "https://pay.yourdomain.com";
const DEFAULT_KEY = "oxpk_live_YOUR_PUBLIC_KEY";
chrome.storage.local.get(['orix_host', 'orix_key'], r => {
  document.getElementById('host').value = r.orix_host || DEFAULT_HOST;
  document.getElementById('key').value = r.orix_key || DEFAULT_KEY;
});
document.getElementById('saveBtn').onclick = () => {
  const host = document.getElementById('host').value.trim().replace(/\/+$/, '');
  const key = document.getElementById('key').value.trim();
  chrome.storage.local.set({ orix_host: host, orix_key: key }, () => {
    document.getElementById('msg').textContent = 'Saved! Connected to ' + host;
  });
};
document.getElementById('testBtn').onclick = async () => {
  const host = document.getElementById('host').value.trim().replace(/\/+$/, '');
  const msg = document.getElementById('msg');
  msg.textContent = 'Checking ' + host + '/api/health ...';
  try {
    const r = await fetch(host + '/api/health');
    const j = await r.json();
    msg.textContent = j.status === 'ok' ? 'Connected! Gateway is online.' : 'Unexpected response';
  } catch (e) { msg.textContent = 'Connection failed: ' + e.message; }
};
