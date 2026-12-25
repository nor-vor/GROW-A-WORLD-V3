// ===== MMO: satu dunia, server yang menentukan =====
(() => {
  let land = {}, busy = false, last = null, online = false;
  const T = (e, i) => window.LANG === 'id' ? i : e, key = p => p.x + ',' + p.y;
  const otherOwns = k => land[k] && land[k].o !== MP.mine();
  const sync = d => { window.SRV = d.mm; S.inf = 1; S.dev = d.dev; };
  window.onWorld = m => {
    if (m.type === 'world') { land = m.land; online = true; last = null; if (S) sync(m); return false; }
    if (!S) return false;
    if (m.type === 'market') { sync(m); return true; }
    if (m.type === 'land') { for (const [k, v] of Object.entries(m.changed)) v ? land[k] = v : delete land[k]; return true; }
    if (m.type === 'event') { startInc(m.n); S.inf = 1; return true; }
    if (m.type === 'disaster') { dis = null; startDis(m.kind, m.at); return true; }
    return false;
  };
  const free = (x, y) => { const i = (x - 1) / 8, j = (y - 1) / 8, k = x + ',' + y; return !land[k] && !isWater(i, j) && !isLM(i, j) && !S.pl.some(p => p.o && key(p) === k); };
  const nearest = (x, y) => { for (let r = 1; r < 40; r++) for (let a = -r; a <= r; a++) for (let b = -r; b <= r; b++) if (Math.max(Math.abs(a), Math.abs(b)) === r && free(x + a * 8, y + b * 8)) return [x + a * 8, y + b * 8]; };
  // kirim tanah milikku; kalau sudah dipunyai orang, pindah ke petak kosong terdekat
  setInterval(async () => {
    if (!window.MP?.on() || !window.TICKET() || !S || busy) { if (!window.MP?.on()) { window.SRV = null; online = false; } return; }
    incT = disT = 1e9; busy = true;
    const list = S.pl.filter(p => p.o && p.x !== undefined).map(p => [p.x, p.y, p.co?.p || null, p.co?.lvl || 0]);
    const r = await MP.send({ type: 'mine', list });
    (r.denied || []).forEach(([x, y]) => { const p = S.pl.find(q => q.o && q.x === x && q.y === y), to = p && nearest(x, y); if (!to) return; [p.x, p.y] = to; log(T(`Plot already owned, yours moved to (${to[0]}, ${to[1]}).`, `Petak sudah ada pemiliknya, punyamu dipindah ke (${to[0]}, ${to[1]}).`)); });
    // penjualan memengaruhi harga semua pemain
    const now = Object.fromEntries(PR.map(p => [p.id, (S.gd?.[p.id] || 0) + S.pl.reduce((a, q) => a + (q.co?.p === p.id ? q.co.stock : 0), 0)]));
    if (last) for (const id in now) if (now[id] < last[id]) MP.send({ type: 'sold', id, qty: last[id] - now[id] });
    last = now; save(); busy = false;
  }, 2000);
  // tidak bisa membeli tanah milik orang lain
  addEventListener('click', e => { if (!online || !e.target.closest?.('[data-a=land]')) return; const p = S.pl[sel]; if (p && otherOwns(key(p))) { e.stopImmediatePropagation(); e.preventDefault(); alert(T('This plot belongs to ', 'Tanah ini milik ') + land[key(p)].o); } }, true);
  const space1 = space;
  space = (it, t) => { space1(it, t); if (!online) return; it.push({ d: 3.9e9, f: () => { const W = cv.width / DPR / Z, H = cv.height / DPR / Z; cx.font = '800 4px Nunito,sans-serif'; cx.textAlign = 'center';
    for (const [k, v] of Object.entries(land)) { if (v.o === MP.mine()) continue; const [x, y] = k.split(',').map(Number), q = P(x + 3.5, y + 3.5, 14); if (q[0] < camX - 40 || q[0] > camX + W + 40 || q[1] < camY - 20 || q[1] > camY + H + 20) continue;
      const text = '🔒 ' + v.o + (v.co ? ' · ' + PM[v.co].n + ' Lv' + v.l : ''), w = cx.measureText(text).width + 5; fr(q[0] - w / 2, q[1] - 4, w, 6, '#ffb4a2', 2); cx.fillStyle = '#111'; cx.fillText(text, q[0], q[1] + .4); } } }); };
})();
