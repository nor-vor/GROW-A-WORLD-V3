// ===== AKUN SERVER: progres ikut akun, bukan ikut browser =====
(() => {
  const T = (e, i) => window.LANG === 'id' ? i : e, k = u => 'gaw_t_' + String(u).toLowerCase();
  const get = u => { try { return localStorage.getItem(k(u)); } catch (e) { return null; } };
  const post = (url, m) => fetch(url, { method: 'POST', body: JSON.stringify(m) });
  let loaded = null, loading = false, warned = null;
  window.TICKET = () => loaded && loaded === USER ? get(USER) : null;
  async function login() {
    const name = document.getElementById('au').value.trim(), pass = document.getElementById('ap').value; if (name.length < 3 || pass.length < 4) return;
    const r = await post('/login', { name, pass });
    if (r.ok) { localStorage.setItem(k(name), (await r.json()).ticket); loaded = null; }
    else alert(r.status === 403 ? T('This name is taken online, or the password is wrong. You are playing offline only.', 'Nama ini sudah dipakai online, atau sandinya salah. Kamu hanya main offline.') : T('Online login failed, try again in a minute.', 'Login online gagal, coba lagi sebentar.'));
  }
  addEventListener('click', e => { if (e.target.closest?.('#as')) login(); }, true);
  addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.id === 'ap') login(); }, true);
  // admin: uang, gold, dan diamond tidak pernah habis
  setInterval(() => { if (window.ADMIN && window.ADMIN === USER && loaded === USER) { S.money = S.gold = S.dia = 9e11; const w = document.getElementById('who'); if (w && !w.textContent.includes('ADMIN')) w.textContent = '🛡️ ADMIN ' + w.textContent; } }, 500);
  setInterval(async () => {
    if (!USER || loading || loaded === USER) return; const ticket = get(USER);
    if (!ticket) { if (warned !== USER) { warned = USER; setTimeout(() => { if (USER && !get(USER)) alert(T('To play online: log out, then log in again.', 'Untuk main online: keluar, lalu masuk lagi.')); }, 4000); } return; }
    loading = true; const u = USER;
    try { const r = await post('/load', { name: u, ticket });
      if (r.status === 401) localStorage.removeItem(k(u));
      else if (r.ok && u === USER) { const { save: c, admin } = await r.json(); window.ADMIN = admin ? u : null; if (c && (c.ts || 0) > (S.ts || 0)) { S = c; mig(); save(); sel = -1; panel(); } loaded = u; }
    } finally { loading = false; }
  }, 1000);
  const upload = async () => { const t = window.TICKET(); if (!t) return; const r = await post('/save', { name: USER, ticket: t, save: S }); if (r.ok) { S.ts = (await r.json()).ts; save(); } if (r.status === 401) { localStorage.removeItem(k(USER)); loaded = null; } };
  setInterval(upload, 30000); addEventListener('visibilitychange', () => document.hidden && upload());
})();
