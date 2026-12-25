// ===== MABAR: karakter, teman, undangan, chat =====
(() => {
  let token = null, myId = null, myName = '', room = new URLSearchParams(location.search).get('room') || 'global', es = null, others = new Map(), status = { friends: {}, clan: [], all: [] }, chats = [], cchats = [], tab = 'players', note = '', asks = [], clan = '', world = [], online = 0;
  const muted = new Set();
  let KEY = ''; try { KEY = localStorage.getItem('gaw_key') || Math.random().toString(36).slice(2) + Math.random().toString(36).slice(2); localStorage.setItem('gaw_key', KEY); } catch (e) {}
  const me = { x: 16.5, y: 16.5, car: 0 }, keys = {}, bubble = {};
  const T = (en, id) => window.LANG === 'id' ? id : en;
  const store = (k, v) => { try { if (v === undefined) return localStorage.getItem(k + USERN); localStorage.setItem(k + USERN, v); } catch (e) {} };
  const friends = () => { try { return JSON.parse(store('gaw_friends_')) || []; } catch (e) { return []; } };
  const addF = n => store('gaw_friends_', JSON.stringify([...new Set([...friends(), n])]));
  const send = m => fetch('/send', { method: 'POST', body: JSON.stringify({ ...m, token }) }).then(r => r.json()).catch(() => ({}));
  const el = (id, cls) => { const d = document.createElement('div'); d.id = id; d.className = cls; d.hidden = true; $('main').append(d); return d; };
  const box_ = el('mp', 'card notr'), ask = el('ask', 'card notr'), pad = el('pad', 'notr'), gc = el('gc', 'card');
  pad.innerHTML = [['a', '↖'], ['w', '↗'], ['shift', '🚗'], ['s', '↙'], ['d', '↘']].map(([k, t]) => `<button class="b" data-k="${k}">${t}</button>`).join('');
  document.head.insertAdjacentHTML('beforeend', `<style>#mp,#ask{position:absolute;left:8px;width:min(340px,calc(100% - 16px));overflow:auto;z-index:10;padding:10px}#mp{top:8px;bottom:64px}#ask{top:56px;left:50%;transform:translateX(-50%);z-index:11}#mp[hidden],#ask[hidden],#gc[hidden],#pad[hidden]{display:none}
  .mt{display:grid;grid-template-columns:repeat(4,1fr);gap:4px;margin:8px 0}.mt .b{padding:8px 0;font-size:12px}.pc{border:2px solid var(--edge);border-radius:8px;padding:8px;margin-bottom:6px;overflow-wrap:anywhere}.row{display:flex;flex-wrap:wrap;gap:4px;margin-top:4px}.row .b{padding:4px 10px}#mp input,#mp select{width:100%;margin-bottom:4px;min-width:0}.two{display:grid;grid-template-columns:1fr 1fr;gap:4px}
  #gc{position:absolute;left:8px;bottom:64px;width:min(320px,calc(100% - 16px));height:min(300px,55%);display:flex;flex-direction:column;gap:4px;z-index:9;padding:8px}.gch{display:flex;justify-content:space-between;align-items:center}#gcl{flex:1;overflow:auto;overflow-wrap:anywhere}#gci{width:100%}.mute{border:0;background:none;cursor:pointer}#dock{justify-content:flex-start}#pad{position:absolute;right:8px;bottom:110px;display:grid;grid-template-columns:repeat(3,44px);gap:4px;z-index:4}#pad .b{height:44px;padding:0;touch-action:none;user-select:none}</style>`);
  $('#dock').insertAdjacentHTML('afterbegin', `<button class="b o" id="mpb">👥 ${T('Multiplayer', 'Mabar')}</button><button class="b" id="gcb">💬 Chat</button>`);
  $('#mpb').onclick = () => { box_.hidden = !box_.hidden; gc.hidden = true; draw(true); };
  gc.innerHTML = `<div class="gch"><b id="gcn"></b><button class="b" id="gcx" aria-label="Close">✕</button></div><div id="gcl" class="notr" aria-live="polite"></div><input id="gci" maxlength="80" placeholder="${T('Type and press Enter', 'Ketik lalu Enter')}">`;
  const gdraw = () => { $('#gcn').textContent = `🌍 GLOBAL CHAT · ${online} online`; const l = $('#gcl'); l.innerHTML = world.filter(c => !muted.has(c.name)).map(c => `<div class="note"><b>${esc(c.name)}:</b> ${esc(c.text)}${c.name !== myName ? ` <button class="mute" data-n="${esc(c.name)}" title="Mute">🔇</button>` : ''}</div>`).join(''); l.scrollTop = l.scrollHeight; };
  $('#gcb').onclick = () => { gc.hidden = !gc.hidden; box_.hidden = true; $('#gcb').classList.remove('o'); gdraw(); };
  $('#gcx').onclick = () => gc.hidden = true;
  $('#gcl').onclick = e => { const n = e.target.dataset.n; if (n) { muted.add(n); gdraw(); } };
  $('#gci').onkeydown = e => { if (e.key === 'Enter' && e.target.value.trim()) { send({ type: 'gchat', text: e.target.value.trim() }); e.target.value = ''; } };
  pad.addEventListener('pointerdown', e => { const k = e.target.dataset.k; if (!k) return; if (k === 'shift') { keys.shift = !keys.shift; e.target.classList.toggle('o', keys.shift); } else { keys[k] = true; const up = () => { keys[k] = false; removeEventListener('pointerup', up); removeEventListener('pointercancel', up); }; addEventListener('pointerup', up); addEventListener('pointercancel', up); } });
  const typing = e => /INPUT|TEXTAREA|SELECT/.test(e.target.tagName), norm = k => ({ arrowup: 'w', arrowdown: 's', arrowleft: 'a', arrowright: 'd' })[k.toLowerCase()] || k.toLowerCase();
  addEventListener('keydown', e => { if (!typing(e)) keys[norm(e.key)] = true; }); addEventListener('keyup', e => keys[norm(e.key)] = false); addEventListener('blur', () => { for (const k in keys) keys[k] = false; });
  const at = o => P(o.x, o.y), look = o => { const p = at(o); camX = p[0] - cv.clientWidth / Z / 2; camY = p[1] - cv.clientHeight / Z / 2; };
  const road = v => Math.floor(v / 8) * 8 + .5;
  const blocked = (x, y) => { const i = Math.floor(x / 8), j = Math.floor(y / 8); return isWall(i, j) && mod(i + j, 12) !== 0; };
  // Karakter hanya bisa lewat jalan, jadi tidak menembus gedung
  function walk(ax, d) {
    const other = ax === 'x' ? 'y' : 'x', line = road(me[other] + 3.5);
    if (Math.abs(me[other] - line) > 4.5) return; const n = { ...me, [ax]: me[ax] + d, [other]: line };
    if (!blocked(n.x, n.y)) Object.assign(me, n);
  }
  let last = performance.now(), sent = '';
  setInterval(() => { const now = performance.now(), dt = Math.min(.1, (now - last) / 1000); last = now; if (!token) return;
    const dx = (keys.d ? 1 : 0) - (keys.a ? 1 : 0), dy = (keys.s ? 1 : 0) - (keys.w ? 1 : 0); me.car = keys.shift ? 1 : 0;
    let left = (me.car ? 90 : 12) * dt;
    if (dx || dy) { while (left > 0) { const step = Math.min(1, left); if (dx) walk('x', dx * step); else walk('y', dy * step); left -= step; } look(me); } }, 33);
  setInterval(() => { if (!token) return; const k = `${me.x.toFixed(1)},${me.y.toFixed(1)},${me.car}`; if (k !== sent) { sent = k; send({ type: 'pos', ...me }); } }, 120);
  // digambar sesuai urutan blok, sebelum gedung di depannya
  peers = (i, j, t) => { if (!token) return; for (const o of [{ ...me, id: myId, name: myName }, ...others.values()]) {
    if (Math.floor(o.x / 8) !== i || Math.floor(o.y / 8) !== j) continue; const p = at(o);
    if (isWater(i, j)) { fr(p[0] - 5, p[1] - 1, 10, 3, '#8a5a33', 1.5); }
    if (o.car) car({ tx: o.x, ty: o.y, k: 'x', c: o.id === myId ? '#ffd23f' : '#9b5de5' });
    else human({ skin: SK[1], hair: '#222', shirt: o.id === myId ? '#ffd23f' : '#9b5de5', pants: '#1d2a3a', ph: t / 90, mv: 1 }, p[0], p[1]); } };
  // label nama selalu di atas supaya gampang dicari
  const space0 = space;
  space = (it, t) => { space0(it, t); if (!token) return; it.push({ d: 4e9, f: () => { cx.font = '800 4px Nunito,sans-serif'; cx.textAlign = 'center';
    const tag = (p, text, col) => { const w = cx.measureText(text).width + 5; fr(p[0] - w / 2, p[1] - 4, w, 6, col, 2); cx.fillStyle = '#111'; cx.fillText(text, p[0], p[1] + .4); };
    for (const o of others.values()) (o.plots || []).forEach(([x, y]) => tag(P(x + 3.5, y + 3.5, 20), '🏪 ' + o.name, '#d9b8ff'));
    for (const o of [{ ...me, id: myId, name: myName, clan }, ...others.values()]) { const p = P(o.x, o.y, 9); tag(p, (o.id === myId ? '⭐ ' : '') + (o.clan ? '[' + o.clan + '] ' : '') + o.name, o.id === myId ? '#ffe17a' : '#d9b8ff'); if (bubble[o.id]?.until > Date.now()) tag([p[0], p[1] - 8], bubble[o.id].text, '#fff'); } } }); };
  // ----- barang untuk trade: uang atau stok
  const names = () => [['money', '💵 ' + T('Money', 'Uang')], ...PR.map(p => [p.id, window.tr ? tr(p.n) : p.n])];
  const label = g => `${fmt(g.qty)} × ${(names().find(n => n[0] === g.item) || [0, g.item])[1]}`;
  const has = g => g.item === 'money' ? S.money : PM[g.item] ? stok(g.item) : 0;
  function take(g) { if (!g.qty) return; if (g.item === 'money') { S.money -= g.qty; return; } S.gd = S.gd || {}; let left = g.qty; const a = Math.min(left, S.gd[g.item] || 0); if (a) S.gd[g.item] -= a; left -= a; S.pl.forEach(x => { if (left && x.co?.p === g.item) { const b = Math.min(left, x.co.stock); x.co.stock -= b; left -= b; } }); }
  function give(g) { if (!g?.qty) return; if (g.item === 'money') S.money += g.qty; else if (PM[g.item]) { S.gd = S.gd || {}; S.gd[g.item] = (S.gd[g.item] || 0) + g.qty; } }
  const say_ = m => { note = m; draw(true); };
  // ----- panel
  function draw(force) {
    if (box_.hidden || !force && box_.contains(document.activeElement) && ['INPUT', 'SELECT'].includes(document.activeElement.tagName)) return;
    const b = (a, v, t, cls = '') => `<button class="b ${cls}" data-mp="${a}" data-v="${esc(v)}">${t}</button>`, F = friends();
    const person = (n, info, btns) => `<div class="pc"><b>${esc(n)}</b><div class="note">${esc(info)}</div><div class="row">${btns}</div></div>`;
    const acts = n => b('inv', n, T('Invite', 'Undang')) + b('tr', n, 'Trade') + (F.includes(n) ? '' : b('add', n, T('+ Friend', '+ Teman'))) + (clan ? b('cinv', n, T('Invite to clan', 'Ajak ke clan')) : '');
    const inp = (id, ph, val = '') => `<input id="${id}" placeholder="${ph}" aria-label="${ph}" value="${esc(val)}">`, empty = t => `<p class="note">${t}</p>`;
    let h = '';
    if (tab === 'players') h = inp('lk', 'link', `${location.origin}/?room=${room}`) + b('link', '', T('🔗 Copy invite link', '🔗 Salin link undangan')) + `<h3>${T('PLAYERS IN', 'PEMAIN DI')} ${esc(room)}</h3>` + ([...others.values()].map(o => person(o.name, NEG[negAt((o.x - o.y) / 16)], b('go', o.id, T('Go to', 'Samperin')) + acts(o.name))).join('') || empty(T('Nobody here yet. Share the link!', 'Belum ada. Bagikan linknya!'))) + b('here', '', T('📍 Move my character here', '📍 Pindahkan karakter ke sini'));
    if (tab === 'friends') h = inp('pname', T('Player name', 'Nama pemain')) + `<div class="row">${b('byname', 'invite', T('Invite', 'Undang'))}${b('byname', 'friend', T('+ Friend', '+ Teman'))}</div><h3>${T('FRIENDS', 'TEMAN')}</h3>` + (F.map(n => person(n, status.friends[n] ? 'online · ' + status.friends[n] : 'offline', status.friends[n] ? acts(n) : '')).join('') || empty(T('No friends yet.', 'Belum punya teman.')));
    if (tab === 'clan') h = clan ? `<h3>CLAN [${esc(clan)}]</h3>${status.clan.map(m => person(m.name, m.room, '')).join('')}<div class="pc">${cchats.map(c => `<div class="note"><b>${esc(c.name)}:</b> ${esc(c.text)}</div>`).join('') || empty(T('Clan chat is empty.', 'Chat clan masih kosong.'))}</div>` + inp('cc', T('Clan message, press Enter', 'Pesan clan, tekan Enter')) + b('leave', '', T('Leave clan', 'Keluar clan'), 'o') : inp('cn', T('Clan name (max 12)', 'Nama clan (maks 12)')) + b('join', '', T('Create / join clan', 'Buat / gabung clan')) + empty(T('Anyone who types the same name joins the same clan.', 'Siapa pun yang mengetik nama sama masuk clan yang sama.'));
    if (tab === 'trade') { const opt = names().map(([v, n]) => `<option value="${v}">${n}</option>`).join(''), list = [...new Set([...(store.to ? [store.to] : []), ...status.all])];
      h = list.length ? `<label>${T('Trade with', 'Trade dengan')}</label><select id="tto">${list.map(n => `<option>${esc(n)}</option>`).join('')}</select><label>${T('You give', 'Kamu kasih')}</label><div class="two"><select id="gi">${opt}</select><input id="gq" type="number" min="0" placeholder="0" aria-label="qty"></div><label>${T('You want', 'Kamu minta')}</label><div class="two"><select id="wi">${opt}</select><input id="wq" type="number" min="0" placeholder="0" aria-label="qty"></div>` + b('offer', '', T('Send offer', 'Kirim tawaran')) + empty(T('Offers expire after 60 seconds. Goods you receive go to your warehouse (TRADE tab in Menu).', 'Tawaran hangus setelah 60 detik. Barang yang diterima masuk gudang (tab DAGANG di Menu).')) : empty(T('No other player online.', 'Belum ada pemain lain yang online.')); }
    const out = b('close', '', T('Close', 'Tutup')) + (!token ? `<p>${T('Connecting… log in first.', 'Menyambung… masuk dulu.')}</p>` : `<div class="mt">${[['players', T('Players', 'Pemain')], ['friends', T('Friends', 'Teman')], ['clan', 'Clan'], ['trade', 'Trade']].map(([k, n]) => b('tab', k, n, tab === k ? 'o' : '')).join('')}</div>${note ? `<div class="pc" role="status">${esc(note)}</div>` : ''}${h}`);
    if (box_._h !== out || force) box_.innerHTML = box_._h = out;
  }
  const invite = async (type, n) => { if (n === myName) return say_(T("You can't invite yourself. Use another player's name.", 'Gak bisa undang diri sendiri. Pakai nama pemain lain.')); const r = await send({ type, to: n }); say_(r.sent ? T('Sent to ', 'Terkirim ke ') + n : n + T(' is not online.', ' gak online.')); };
  box_.addEventListener('click', async e => { const t = e.target.closest('[data-mp]'); if (!t) return; const a = t.dataset.mp, v = t.dataset.v;
    if (a === 'close') box_.hidden = true;
    if (a === 'tab') { tab = v; note = ''; }
    if (a === 'link') { $('#lk').select(); navigator.clipboard?.writeText($('#lk').value).catch(() => {}); document.execCommand?.('copy'); return say_(T('Link copied.', 'Link tersalin.')); }
    if (a === 'go') { const o = others.get(v); if (o) { me.x = o.x; me.y = o.y; look(me); box_.hidden = true; } }
    if (a === 'add') return invite('friend', v);
    if (a === 'inv') return invite('invite', v);
    if (a === 'cinv') return invite('cinvite', v);
    if (a === 'byname') { const n = $('#pname')?.value.trim(); if (n) invite(v, n); return; }
    if (a === 'here') { const g = inv(camX + cv.clientWidth / Z / 2, camY + cv.clientHeight / Z / 2); me.x = road(g[0]); me.y = g[1]; if (blocked(me.x, me.y)) me.x += 8; }
    if (a === 'join') setClan($('#mp #cn').value);
    if (a === 'leave') setClan('');
    if (a === 'tr') { tab = 'trade'; store.to = v; }
    if (a === 'offer') { const g = { item: $('#gi').value, qty: Math.floor(+$('#gq').value || 0) }, w = { item: $('#wi').value, qty: Math.floor(+$('#wq').value || 0) }, to = $('#tto').value;
      if (g.qty < 0 || w.qty < 0 || !g.qty && !w.qty) return say_(T('Enter an amount.', 'Isi jumlahnya.')); if (has(g) < g.qty) return say_(T("You don't have enough.", 'Punyamu kurang.'));
      take(g); const r = await send({ type: 'trade', to, give: g, want: w }); if (r.tid) { (S.escrow ||= {})[r.tid] = g; save(); return say_(T('Offer sent, waiting for ', 'Tawaran terkirim, menunggu ') + to); } give(g); return say_(T('Could not send. Finish your other offer first.', 'Gagal. Selesaikan tawaran sebelumnya dulu.')); }
    draw(true); });
  function setClan(n) { clan = n.replace(/[^\p{L}\p{N} _-]/gu, '').trim().slice(0, 12); store('gaw_clan_', clan); cchats = []; status.clan = []; send({ type: 'clan', clan }); }
  box_.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.id === 'cc' && e.target.value.trim()) { send({ type: 'cchat', text: e.target.value.trim() }); e.target.value = ''; e.target.blur(); } });
  function popup() { const q = asks[0]; ask.hidden = !q; if (q) ask.innerHTML = `<p>${esc(q.text)}</p><div class="row"><button class="b" data-ok="1">${T('Accept', 'Terima')}</button><button class="b o" data-ok="">${T('Decline', 'Tolak')}</button></div>`; }
  const queue = (text, yes, no) => { asks.push({ text, yes, no }); popup(); };
  ask.addEventListener('click', e => { const t = e.target.closest('[data-ok]'); if (!t) return; const q = asks.shift(); (t.dataset.ok ? q.yes : q.no)?.(); popup(); });
  window.MP = { send, on: () => !!token, mine: () => myName };
  function on(m) {
    if (window.onWorld?.(m)) return;
    if (m.type === 'hello') { token = m.token; myId = m.id; myName = m.name; room = m.room; sent = ''; pad.hidden = false; Object.values(S.escrow || {}).forEach(give); S.escrow = {}; const g = new URLSearchParams(location.search).get('goto')?.split(','); if (g) { me.x = +g[0] || me.x; me.y = +g[1] || me.y; setTimeout(() => look(me), 500); history.replaceState(0, '', '/?room=' + room); } }
    if (m.type === 'roster') others = new Map(m.list.filter(o => o.id !== myId).map(o => [o.id, o]));
    if (m.type === 'moves') return m.list.forEach(([id, x, y, car]) => Object.assign(others.get(id) || {}, { x, y, car }));
    if (m.type === 'kicked') { es.close(); token = null; return alert(T('This account was opened on another device.', 'Akun ini dibuka di perangkat lain.')); }
    if (m.type === 'chat') bubble[m.id] = { text: m.text, until: Date.now() + 5000 };
    if (m.type === 'history') { world = m.list; return gdraw(); }
    if (m.type === 'gchat') { world = [...world, m].slice(-30); bubble[m.id] = { text: m.text, until: Date.now() + 5000 }; if (gc.hidden && !muted.has(m.name)) $('#gcb').classList.add('o'); return gdraw(); }
    if (m.type === 'count') { online = m.n; return gdraw(); }
    if (m.type === 'cchat') { cchats = [...cchats, m].slice(-8); const i = $('#mp #cc'); if (i && document.activeElement === i) i.blur(); }
    if (m.type === 'friend') queue(m.from + T(' wants to be your friend.', ' mau jadi temanmu.'), () => { addF(m.from); send({ type: 'accept', to: m.from }); });
    if (m.type === 'accept') { addF(m.from); note = m.from + T(' is now your friend.', ' sekarang temanmu.'); }
    if (m.type === 'invite') queue(m.from + T(' invites you to join them.', ' mengundangmu gabung.'), () => { if (m.room === room) { me.x = m.x; me.y = m.y; look(me); } else location.href = `/?room=${encodeURIComponent(m.room)}&goto=${m.x},${m.y}`; });
    if (m.type === 'cinvite') queue(m.from + T(' invites you to clan ', ' mengajakmu ke clan ') + m.clan, () => setClan(m.clan));
    if (m.type === 'offer') { const reply = ok => send({ type: 'treply', tid: m.tid, ok }); queue(`${m.from} TRADE: ${T('you get', 'kamu dapat')} ${label(m.give)}, ${T('you pay', 'kamu bayar')} ${label(m.want)}`, async () => { if (has(m.want) < m.want.qty) { reply(false); return say_(T("You don't have enough.", 'Punyamu kurang.')); } take(m.want); (S.escrow ||= {})[m.tid] = m.want; save(); const r = await reply(true); if (!r.ok && S.escrow[m.tid]) { give(m.want); delete S.escrow[m.tid]; save(); } }, () => reply(false)); }
    if (m.type === 'tdone' || m.type === 'trefund') { if (m.type === 'tdone') give(m.get); else give(S.escrow?.[m.tid]); if (S.escrow) delete S.escrow[m.tid]; asks = asks.filter(q => !q.tid); save(); note = m.type === 'tdone' ? T('Trade complete!', 'Trade berhasil!') : T('Trade cancelled, your goods are back.', 'Trade batal, barangmu kembali.'); box_.hidden = false; tab = 'trade'; return draw(true); }
    draw();
  }
  let owner = null, plotSent = '';
  setInterval(async () => {
    if (USER !== owner && (!USER || window.TICKET())) { es?.close(); es = null; token = null; pad.hidden = true; others.clear(); owner = USER; if (USER) { clan = store('gaw_clan_') || ''; es = new EventSource(`/events?name=${encodeURIComponent(USERN)}&room=${encodeURIComponent(room)}&key=${window.TICKET()}&clan=${encodeURIComponent(clan)}`); es.onmessage = e => on(JSON.parse(e.data)); es.onerror = () => { token = null; }; } }
    if (!token) return; const pl = S.pl.filter(p => p.o && p.x !== undefined).map(p => [p.x, p.y]), k = JSON.stringify(pl) + token; if (k !== plotSent) { plotSent = k; send({ type: 'plots', plots: pl }); }
    if (!box_.hidden) { const r = await send({ type: 'status', names: friends() }); status = { friends: r.friends || {}, clan: r.clan || [], all: r.all || [] }; const keep = tab === 'trade' && $('#mp #gq'); if (!keep) draw(); }
  }, 1500);
})();
