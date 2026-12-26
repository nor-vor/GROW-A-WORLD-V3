// Server mabar Grow a World. Jalankan: node mabar.js  (tanpa npm install)
const http = require('http'), fs = require('fs'), path = require('path'), os = require('os'), crypto = require('crypto');
const PORT = process.env.PORT || 3000, players = new Map(); // token -> pemain
const history = [], owners = new Map(), MAX_ROOM = 500, MAX_ALL = 500, trades = new Map(), KASAR = /(anjing|bangsat|kontol|memek|ngentot|bajingan|fuck)/gi;
const file = f => fs.readFileSync(path.join(__dirname, f), 'utf8');
const push = (p, ev) => p.res && p.res.write(`data: ${JSON.stringify(ev)}\n\n`);
const all = () => [...players.values()];
const clean = (v, n) => String(v || '').replace(/[^\p{L}\p{N} _-]/gu, '').trim().slice(0, n);
const pub = p => ({ id: p.id, name: p.name, x: p.x, y: p.y, car: p.car, clan: p.clan });
const goods = g => ({ item: clean(g?.item, 10) || 'money', qty: Math.max(0, Math.min(1e12, Math.floor(+g?.qty || 0))) });
function endTrade(id, ok) { const t = trades.get(id); if (!t) return; trades.delete(id); for (const [p, get] of [[t.a, t.want], [t.b, t.give]]) push(p, ok ? { type: 'tdone', tid: id, get } : { type: 'trefund', tid: id }); }
// ===== DUNIA BERSAMA (server yang menentukan) =====
const ITEMS = 'gandum kayu batu besi kain kopi elek mobil chip ram rom batre layar cpu gpu hp laptop uran ak47'.split(' ');
const URL_DB = process.env.UPSTASH_REDIS_REST_URL, KEY_DB = process.env.UPSTASH_REDIS_REST_TOKEN, LOCAL = path.join(__dirname, 'world.json');
let world = { born: Date.now(), land: {}, trend: {}, sold: {} }, dirty = false, ready = false;
const db = (cmd) => fetch(URL_DB, { method: 'POST', headers: { authorization: 'Bearer ' + KEY_DB }, body: JSON.stringify(cmd) }).then(r => { if (!r.ok) throw new Error('DB ' + r.status); return r.json(); });
(async () => { try { const raw = URL_DB ? (await db(['GET', 'gaw:world'])).result : fs.existsSync(LOCAL) && fs.readFileSync(LOCAL, 'utf8'); if (raw) world = { ...world, ...JSON.parse(raw) }; ready = true; console.log('Dunia dimuat dari', URL_DB ? 'Upstash' : 'world.json'); }
  catch (e) { console.error('GAGAL memuat dunia, tidak akan menimpa data:', e.message); } ITEMS.forEach(id => { world.trend[id] ||= 1; world.sold[id] ||= 0; }); })();
setInterval(() => { if (!dirty || !ready) return; dirty = false; const raw = JSON.stringify(world); if (URL_DB) db(['SET', 'gaw:world', raw]).catch(e => { dirty = true; console.error(e.message); }); else fs.writeFile(LOCAL, raw, () => {}); }, 30000);
let shock = {}, infl = 1;
const state = () => ({ dev: Math.floor((Date.now() - world.born) / 1000), inf: infl, mm: Object.fromEntries(ITEMS.map(id => [id, +(((world.trend[id] || 1) + (shock[id] || 0)) * (1 - (world.sold[id] || 0)) * infl).toFixed(3)])) });
setInterval(() => { ITEMS.forEach(id => { world.trend[id] = Math.max(.6, Math.min(1.6, (world.trend[id] || 1) + (Math.random() - .5) * .06 + (1 - (world.trend[id] || 1)) * .03)); world.sold[id] = (world.sold[id] || 0) * .97; shock[id] = (shock[id] || 0) * .95; }); infl = 1 + (infl - 1) * .97; dirty = true; const s = state(); all().forEach(p => push(p, { type: 'market', ...s })); }, 4000);
const INC = [[.18, ['gandum', 'kopi'], .25], [.08, ['kayu', 'besi', 'elek'], .4], [.12, ['mobil', 'chip'], .3], [-.15, ['gandum', 'kain', 'elek'], -.3], [.15, ['gandum', 'batu', 'kopi'], .35]];
const event = () => { if (!players.size) return; if (Math.random() < .5) { const n = Math.random() * INC.length | 0, [f, ids, d] = INC[n]; infl = Math.max(.7, Math.min(1.6, infl + f)); ids.forEach(id => shock[id] = d); all().forEach(p => push(p, { type: 'event', n })); }
  else { const who = all()[Math.random() * players.size | 0], at = [Math.floor(who.x / 8) + (Math.random() * 6 | 0) - 3, Math.floor(who.y / 8) + (Math.random() * 6 | 0) - 3], kind = ['api', 'api', 'runtuh', 'banjir', 'gempa', 'pesta'][Math.random() * 6 | 0]; all().forEach(p => push(p, { type: 'disaster', kind, at })); } };
setInterval(event, 50000);
function claim(p, list) {
  if (!ready) return []; const uid = p.uid, mine = new Set(), denied = [], changed = {};
  for (const a of list) { const [x, y, co, lvl] = Array.isArray(a) ? a : []; if (!Number.isInteger(x) || !Number.isInteger(y) || Math.abs(x) > 1e5 || Math.abs(y) > 1e5) continue; const k = x + ',' + y, old = world.land[k];
    if (old && old.u !== uid) { denied.push([x, y]); continue; } mine.add(k); const v = { u: uid, o: p.name, co: ITEMS.includes(co) ? co : null, l: Math.min(99, +lvl || 0) }; if (JSON.stringify(old) !== JSON.stringify(v)) world.land[k] = changed[k] = v; }
  for (const [k, v] of Object.entries(world.land)) if (v.u === uid && !mine.has(k)) { delete world.land[k]; changed[k] = null; }
  if (Object.keys(changed).length) { dirty = true; all().forEach(q => push(q, { type: 'land', changed })); }
  return denied;
}
// ===== AKUN & SIMPAN CLOUD =====
const ADMIN = 'faww', ADMIN_PASS = process.env.ADMIN_PASSWORD || ''; // sandi admin diisi di Environment, jangan ditulis di kode
const cache = new Map(), tries = new Map(), ACC_DIR = path.join(__dirname, 'akun');
const sha = v => crypto.createHash('sha256').update(String(v || '')).digest('hex');
async function loadAcc(n) { if (cache.has(n)) return cache.get(n); let raw; if (URL_DB) raw = (await db(['GET', 'gaw:acc:' + n])).result; else { try { raw = fs.readFileSync(path.join(ACC_DIR, encodeURIComponent(n) + '.json'), 'utf8'); } catch (e) { if (e.code !== 'ENOENT') throw e; } } const a = raw ? JSON.parse(raw) : null; if (a) cache.set(n, a); return a; }
async function storeAcc(n) { const a = cache.get(n), raw = JSON.stringify(a); a.dirty = false; if (URL_DB) await db(['SET', 'gaw:acc:' + n, raw]); else { fs.mkdirSync(ACC_DIR, { recursive: true }); fs.writeFileSync(path.join(ACC_DIR, encodeURIComponent(n) + '.json'), raw); } }
setInterval(() => cache.forEach((a, n) => a.dirty && storeAcc(n).catch(e => { a.dirty = true; console.error(e.message); })), 60000);
for (const sig of ['SIGTERM', 'SIGINT']) process.on(sig, async () => { try { await Promise.all([...cache].filter(([, a]) => a.dirty).map(([n]) => storeAcc(n))); const raw = JSON.stringify(world); if (ready) URL_DB ? await db(['SET', 'gaw:world', raw]) : fs.writeFileSync(LOCAL, raw); } catch (e) { console.error(e.message); } process.exit(0); });
function limited(k, max) { const now = Date.now(), t = tries.get(k); if (!t || now - t.at > 60000) { tries.set(k, { at: now, n: 1 }); return false; } return ++t.n > max; }
function account(req, res, route) {
  const reply = (code, o = {}) => { res.writeHead(code, { 'content-type': 'application/json' }); res.end(JSON.stringify(o)); };
  let body = ''; req.on('data', d => { body += d; if (body.length > 80000) req.destroy(); });
  req.on('end', async () => {
    try {
      const m = JSON.parse(body), shown = clean(m.name, 16), n = shown.toLowerCase(); if (n.length < 3) return reply(400);
      if (!ready) return reply(503);
      let a = await loadAcc(n);
      if (route === '/login') {
        const ip = String(req.headers['x-forwarded-for'] || req.socket.remoteAddress).split(',')[0];
        if (limited('ip:' + ip, 20) || limited('u:' + n, 8)) return reply(429);
        const pass = String(m.pass || ''); if (pass.length < 4 || pass.length > 100) return reply(400);
        const hash = salt => crypto.scryptSync(pass, salt, 32).toString('hex');
        if (n === ADMIN) { if (!ADMIN_PASS || sha(pass) !== sha(ADMIN_PASS)) return reply(403); if (!a) { a = { n: ADMIN, salt: '', h: '', t: [], save: null }; cache.set(n, a); } }
        else if (!a) { const salt = crypto.randomBytes(16).toString('hex'); a = { n: shown, salt, h: hash(salt), t: [], save: null }; cache.set(n, a); }
        else if (hash(a.salt) !== a.h) return reply(403);
        const ticket = crypto.randomBytes(24).toString('hex'); a.t = [...a.t, sha(ticket)].slice(-5); await storeAcc(n); return reply(200, { ticket });
      }
      if (!a || !a.t.includes(sha(m.ticket))) return reply(401);
      if (route === '/save') { const s = m.save, num = v => Number.isFinite(v) && v >= 0 && v < 1e12;
        if (!s || !num(s.money) || !num(s.gold) || !num(s.dia) || !Array.isArray(s.pl) || s.pl.length > 400) return reply(400);
        s.ts = Date.now(); a.save = s; a.dirty = true; return reply(200, { ts: s.ts }); }
      reply(200, { save: a.save, admin: n === ADMIN && !!ADMIN_PASS });
    } catch (e) { console.error(e.message); reply(500); }
  });
}
const count = () => all().forEach(p => push(p, { type: 'count', n: players.size }));
setInterval(() => all().forEach(p => p.res.write(': ping\n\n')), 20000);
const dirtyRooms = new Set(), roster = room => dirtyRooms.add(room);
setInterval(() => { const moved = all().filter(p => p.moved); if (!moved.length) return; all().forEach(q => { const list = moved.filter(p => p !== q && p.room === q.room && Math.abs(q.x - p.x) < 150 && Math.abs(q.y - p.y) < 150).slice(0, 60).map(p => [p.id, p.x, p.y, p.car]); if (list.length) push(q, { type: 'moves', list }); }); moved.forEach(p => p.moved = false); }, 200);
setInterval(() => { dirtyRooms.forEach(sendRoster); dirtyRooms.clear(); }, 1000);
const sendRoster = room => { const list = all().filter(p => p.room === room); list.forEach(p => push(p, { type: 'roster', list: list.map(pub) })); };
http.createServer((req, res) => {
  const url = new URL(req.url, 'http://x');
  if (url.pathname === '/') { res.writeHead(200, { 'content-type': 'text/html; charset=utf-8' }); return res.end(file('legacy-singleplayer.html').replace('</body>', '<script src="/account.js"></script><script src="/mabar-client.js"></script><script src="/mmo.js"></script></body>')); }
  if (url.pathname === '/mmo.js') { res.writeHead(200, { 'content-type': 'text/javascript; charset=utf-8' }); return res.end(file('mmo.js')); }
  if (url.pathname === '/account.js') { res.writeHead(200, { 'content-type': 'text/javascript; charset=utf-8' }); return res.end(file('account.js')); }
  if (url.pathname === '/mabar-client.js') { res.writeHead(200, { 'content-type': 'text/javascript; charset=utf-8' }); return res.end(file('mabar-client.js')); }
  if (url.pathname === '/events') {
    const ip = String(req.headers['x-forwarded-for'] || req.socket.remoteAddress).split(',')[0];
    if (players.size >= MAX_ALL || all().filter(q => q.ip === ip).length >= 6) { res.writeHead(503); return res.end(); }
    const uname = clean(url.searchParams.get('name'), 16).toLowerCase(), acc = cache.get(uname);
    if (!acc || !acc.t.includes(sha(url.searchParams.get('key')))) { res.writeHead(401); return res.end(); }
    const name = acc.n; players.forEach((q, tk) => { if (q.name === name) { push(q, { type: 'kicked' }); q.res.end(); players.delete(tk); } });
    const want = clean(url.searchParams.get('room'), 12) || 'global'; let room = want, n = 1;
    while (all().filter(q => q.room === room).length >= MAX_ROOM) room = want.slice(0, 10) + (++n);
    const token = crypto.randomUUID(), p = { id: crypto.randomUUID().slice(0, 8), name, room, ip, at: 0, clan: clean(url.searchParams.get('clan'), 12), x: 4.5, y: 4.5, car: 0, plots: [], res };
    res.writeHead(200, { 'content-type': 'text/event-stream', 'cache-control': 'no-cache', connection: 'keep-alive', 'x-accel-buffering': 'no' });
    p.uid = uname; players.set(token, p); push(p, { type: 'hello', token, id: p.id, name, room: p.room }); push(p, { type: 'history', list: history }); push(p, { type: 'world', land: world.land, ...state() }); roster(p.room); count();
    return req.on('close', () => { players.delete(token); trades.forEach((t, id) => (t.a === p || t.b === p) && endTrade(id, false)); roster(p.room); count(); });
  }
  if (req.method === 'POST' && ['/login', '/load', '/save'].includes(url.pathname)) return account(req, res, url.pathname);
  if (req.method === 'POST' && url.pathname === '/send') {
    let body = ''; req.on('data', d => { body += d; if (body.length > 20000) req.destroy(); });
    return req.on('end', () => {
      let m; try { m = JSON.parse(body); } catch (e) { res.writeHead(400); return res.end(); }
      const p = players.get(m?.token); if (!p) { res.writeHead(401); return res.end(); }
      const same = all().filter(q => q.room === p.room);
      if (m.type === 'pos' && Number.isFinite(m.x) && Number.isFinite(m.y)) { p.x = m.x; p.y = m.y; p.car = m.car ? 1 : 0; p.moved = true; }
      if (m.type === 'plots' && Array.isArray(m.plots)) { p.plots = m.plots.slice(0, 100).filter(a => Array.isArray(a) && Number.isFinite(a[0]) && Number.isFinite(a[1])).map(a => [a[0], a[1]]); roster(p.room); }
      if ((m.type === 'chat' || m.type === 'gchat') && Date.now() - p.at > 1200) { const text = String(m.text || '').slice(0, 80).replace(KASAR, '***').trim();
        if (text) { p.at = Date.now(); const ev = { type: m.type, id: p.id, name: p.name, text };
          if (m.type === 'gchat') { history.push(ev); if (history.length > 30) history.shift(); }
          (m.type === 'gchat' ? all() : same).forEach(q => push(q, ev)); } }
      let out = {};
      if (['friend', 'accept', 'invite', 'cinvite'].includes(m.type)) { const to = all().filter(q => q.name === m.to && q !== p); out.sent = to.length; to.forEach(q => push(q, { type: m.type, from: p.name, room: p.room, x: p.x, y: p.y, clan: p.clan })); }
      if (m.type === 'mine' && Array.isArray(m.list)) out.denied = claim(p, m.list.slice(0, 200));
      if (m.type === 'sold' && ITEMS.includes(m.id)) world.sold[m.id] = Math.min(.6, world.sold[m.id] + Math.max(0, Math.min(500, +m.qty || 0)) * .002);
      if (m.type === 'clan') { p.clan = clean(m.clan, 12); roster(p.room); }
      if (m.type === 'cchat' && p.clan) { const text = String(m.text || '').slice(0, 80).replace(KASAR, '***').trim(); if (text) all().filter(q => q.clan === p.clan).forEach(q => push(q, { type: 'cchat', name: p.name, text })); }
      if (m.type === 'trade') { const b = all().find(q => q.name === m.to && q !== p); if (b && ![...trades.values()].some(t => t.a === p)) { const tid = crypto.randomUUID(), t = { a: p, b, give: goods(m.give), want: goods(m.want) }; trades.set(tid, t); out.tid = tid; push(b, { type: 'offer', tid, from: p.name, give: t.give, want: t.want }); setTimeout(() => endTrade(tid, false), 60000).unref(); } }
      if (m.type === 'treply' && trades.get(m.tid)?.b === p) { endTrade(m.tid, !!m.ok); out.ok = 1; }
      if (m.type === 'status') { (Array.isArray(m.names) ? m.names : []).slice(0, 50).forEach(n => { const q = all().find(q => q.name === n); if (q) (out.friends ||= {})[n] = q.room; });
        out.clan = p.clan ? all().filter(q => q.clan === p.clan).map(q => ({ name: q.name, room: q.room })) : []; out.all = all().filter(q => q !== p).slice(0, 100).map(q => q.name); }
      res.writeHead(200, { 'content-type': 'application/json' }); res.end(JSON.stringify(out));
    });
  }
  res.writeHead(404); res.end('Tidak ada');
}).listen(PORT, '0.0.0.0', () => {
  console.log(`\nMABAR JALAN!\n  Di PC ini   : http://localhost:${PORT}`);
  Object.values(os.networkInterfaces()).flat().filter(n => n.family === 'IPv4' && !n.internal).forEach(n => console.log(`  Buat teman  : http://${n.address}:${PORT}  (satu WiFi)`));
});
