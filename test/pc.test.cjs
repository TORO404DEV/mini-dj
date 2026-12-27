/* The desktop's hands (lib/dj.cjs) with a false browser: every scene of scenes.js again, and what only a computer has. Its own folder is thrown
   away at the end. `node test/pc.test.cjs` · SCENE=<part of a name> runs one · VERBOSE=1 prints the ones that are right too */
'use strict';
const fs = require('fs'), os = require('os'), path = require('path'), vm = require('vm'), cp = require('child_process');
const { check, report } = require('./report.cjs'), flush = setImmediate, W = require('./world.js')(() => new Promise(r => flush(r))), { clock, net, LEN, near, num, mixes, results } = W, { later } = clock;
const TMP = fs.mkdtempSync(path.join(os.tmpdir(), 'minidj-')); process.on('exit', () => { try { fs.rmSync(TMP, { recursive: true, force: true }); } catch (e) {} });
Object.assign(global, { setTimeout: (f, ms, ...a) => later(() => f(...a), ms), setInterval: (f, ms) => later(f, ms, ms), clearTimeout: clock.cancel, clearInterval: clock.cancel }); Date.now = clock.now;

/* ── the browser: one tab, its page and its player; what the DJ evaluates there really runs. When a song ends and nobody says what follows,
      YouTube puts one of its own ── */
const HTTP = 4848, tab = {}; let D = null;
function load(url) { tab.url = url; tab.v = null; const u = new URL(url), id = u.searchParams.get('v'); if (!/watch$/.test(u.pathname) || !id) return; const local = u.hostname === '127.0.0.1'; if (!local && !net.youtube) { tab.url = 'chrome-error://chromewebdata/'; return; }
  const from = parseInt(u.searchParams.get('t'), 10) || 0; tab.v = { id, local, from: clock.now() + 1500, at: from, paused: false, dead: net.dead.has(id), stuck: net.stuck.has(id), vol: local ? +(u.searchParams.get('vol') || 100) : 100 }; D.shown.push(id + (from ? '@' + from : '')); }
const V = { t: v => (v.dead || v.stuck ? 0 : v.paused ? v.at : Math.min(net.cut || LEN, v.at + Math.max(0, clock.now() - v.from) / 1000)), st: v => (v.dead ? -1 : v.stuck || (net.cut && V.t(v) >= net.cut) ? 3 : V.t(v) >= LEN ? 0 : v.paused ? 2 : clock.now() < v.from ? 3 : 1) };
const live = () => { const v = tab.v; if (!v) return; if (V.t(v) > 1 && D.heard[D.heard.length - 1] !== v.id) D.heard.push(v.id); if (!v.local && V.st(v) === 0 && clock.now() - v.from > (LEN - v.at + 7) * 1000) load('https://www.youtube.com/watch?v=AUTOPLAYxxx'); };
const rect = { getBoundingClientRect: () => ({ x: 0, y: 0, width: 1280, height: 720 }) }, player = { ...rect, getPlayerState: () => V.st(tab.v), getCurrentTime: () => V.t(tab.v), getDuration: () => (tab.v.dead ? 0 : LEN), getVideoData: () => ({ video_id: tab.v.id, title: 'x', author: 'y' }),
  playVideo: () => { const v = tab.v; if (v.paused) { v.paused = false; v.from = clock.now(); } }, pauseVideo: () => { const v = tab.v; if (!v.paused) { v.at = V.t(v); v.paused = true; } }, seekTo: t => { tab.v.at = t; tab.v.from = clock.now(); }, setVolume: x => { tab.v.vol = x; }, unMute() {}, mute() {}, getPlaybackQuality: () => 'medium', setPlaybackQualityRange() {}, unloadModule() {} };
const page = vm.createContext({ URL, innerWidth: 1280, innerHeight: 720, localStorage: { setItem() {} }, location: { get href() { return tab.url; } }, document: { visibilityState: 'visible', documentElement: { classList: { toggle: (c, on) => { tab.audio = on; } } }, head: { appendChild() {} }, createElement: () => ({}), getElementById: () => null,
  querySelector: q => (q === '#movie_player' ? (tab.v ? player : null) : q === '#movie_player video' ? rect : null), querySelectorAll: q => (/ytp-error/.test(q) && tab.v && tab.v.dead ? [{ offsetWidth: 9, offsetHeight: 9 }] : []) } });
global.WebSocket = class { constructor() { this.readyState = 0; later(() => { this.readyState = 1; if (this.onopen) this.onopen({}); }, 1); }
  send(m) { const { id, method, params } = JSON.parse(m); later(async () => { let result = {}; if (method === 'Page.navigate') load(params.url); else if (method === 'Runtime.evaluate') { let value; try { value = await vm.runInContext(params.expression, page); } catch (e) { value = undefined; } result = { result: { value } }; }
    else if (/getWindow/.test(method)) result = { windowId: 1, bounds: { windowState: 'normal', left: -12000, top: -12000, width: 1280, height: 720 } }; else if (method === 'Browser.setWindowBounds') tab.bounds = params.bounds; if (this.onmessage) this.onmessage({ data: JSON.stringify({ id, result: JSON.parse(JSON.stringify(result)) }) }); }, 2); }
  close() { this.readyState = 3; if (this.onclose) this.onclose({}); } };
require.cache[require.resolve('../lib/net.cjs')] = { loaded: true, exports: (url, o) => W.http(String(url), o) };   // the network outside; fetch is only for the browser's own port
global.fetch = async url => { const u = new URL(url); if (u.hostname !== '127.0.0.1') throw new Error('fetch is not for ' + url);
  if (!tab.open) throw new Error('closed'); return { ok: true, json: async () => (u.pathname === '/json' ? [{ id: 'T', type: 'page', url: tab.url, webSocketDebuggerUrl: 'ws://tab' }] : { webSocketDebuggerUrl: 'ws://browser' }) }; };
Object.assign(cp, { spawn: () => { tab.open = true; tab.url = 'https://www.youtube.com/'; tab.v = null; return { unref() {}, on() {} }; }, execFile: (f, a, o, cb) => { later(() => cb(new Error('no')), 5); } });

/* ── a DJ in a folder of its own, asked as the page asks it ── */
const make = require(process.env.ENGINE || '../lib/dj.cjs'); let seq = 0;   // ENGINE: the same scenes with another version of it
const ask = (DJ, p, b, headers = { 'x-dj': '1' }, method = b ? 'POST' : 'GET') => new Promise((ok, no) => { let code = 0, head = {}; const on = (e, f) => { if (e === 'data' && b) f(JSON.stringify(b)); if (e === 'end') f(); };
  DJ.handle({ method, headers, on, destroy() {} }, { writeHead(c, h) { code = c; head = h || {}; }, end: s => ok({ code, head, body: s }) }, new URL('http://127.0.0.1' + p)).then(r => { if (!r) ok({ code: 0 }); }, no); });
function start(state, library = {}, disk = [], opts = {}) {
  const dir = path.join(TMP, 'f' + ++seq); fs.mkdirSync(path.join(dir, 'cache'), { recursive: true }); W.reset();
  fs.writeFileSync(path.join(dir, 'state.json'), JSON.stringify(state)); fs.writeFileSync(path.join(dir, 'library.json'), JSON.stringify(library)); for (const id of disk) fs.writeFileSync(path.join(dir, 'cache', id + '.mp4'), Buffer.alloc(200001));
  Object.assign(tab, { open: true, url: 'https://www.youtube.com/', v: null }); D = { heard: [], shown: [], dir };
  const boot = () => { clock.clear(); later(live, 500, 500); const DJ = make({ dataDir: dir, httpPort: HTTP, shields: 'off', browser: process.execPath, vibe: 'rock', ...opts });
    Object.assign(D, { DJ, http: (...a) => clock.until(ask(DJ, ...a)), ask: (p, b) => D.http(p, b).then(r => JSON.parse(r.body)) }); D.page = later(() => { ask(DJ, '/api/dj/listen', { vol: 50 }); }, 0, 5000); };
  Object.assign(D, { now: () => (tab.v ? { id: tab.v.id, t: V.t(tab.v) } : null), again: boot, close: () => { tab.open = false; tab.v = null; }, intrude: id => load('https://www.youtube.com/watch?v=' + id), freeze: at => { tab.v.from = clock.now() + 1e9; tab.v.at = at; } });
  boot(); return D;
}

/* ── what only a computer has ── */
const own = [['the desktop\'s own', async () => {
  const { run } = clock, a = W.song(1000), mine = W.song(700); start({}, { likes: [mine] }, [mine.id]); await D.ask('/api/dj/play', { id: mine.id, title: mine.title }); await run(5);
  check('a liked song plays from the disk, at the volume it is asked for', [tab.url.startsWith('http://127.0.0.1:4848/dj/watch?v=' + mine.id), tab.v.vol], [true, 50]);
  let r = await D.http('/dj/file/' + mine.id + '.mp4', null, { range: 'bytes=0-9' }, 'HEAD').catch(() => null); r = await D.http('/dj/watch', null); check('its page and only the songs it has are served', [r.code, /movie_player/.test(r.body), (await D.http('/dj/file/' + a.id + '.mp4', null)).code], [200, true, 404]);
  check('an order without its header is refused', [(await D.http('/api/dj', { cmd: 'next' }, {})).code, (await D.http('/api/dj/nothing', { x: 1 })).code, (await D.http('/index.html', null)).code], [403, 404, 0]);
  await D.ask('/api/dj/play', { id: a.id, title: a.title }); await run(10); r = await D.ask('/api/dj/mode', { audio: true }); await run(3); check('solo audio: said, kept, and its window minimized', [r.audio, (await D.ask('/api/dj')).audio, tab.audio, tab.bounds.windowState], [true, true, true, 'minimized']);
  D.again(); await run(5); check('and it is still on after a restart', (await D.ask('/api/dj')).audio, true); r = await D.ask('/api/dj', { cmd: 'audio', q: 'off' }); check('and off by an order', r, { ok: true, audio: false });
  clock.cancel(D.page); await D.http('/api/dj/bye', null, {}, 'POST'); await run(3); check('the page closes: the music stops now', [V.st(tab.v), (await D.ask('/api/dj')).playing], [2, false]);
  await D.http('/api/dj/listen', { vol: 30 }); await run(4); check('and it goes on when one listens again', [V.st(tab.v), tab.v.vol, tab.v.id], [1, 30, a.id]);
  await run(200); check('nobody listens for a while: it stops', V.st(tab.v), 2); D.DJ.shutdown();
  start({}, {}, [], { guard: 'x-hq', keepPlaying: true }); clock.cancel(D.page); r = await D.http('/api/dj/play', { id: a.id, title: a.title }, { 'x-hq': '1' }); await run(400); check('a host with a header of its own, playing with no page open', [r.code, D.heard.length >= 4, V.st(tab.v)], [200, true, 1]);
}]];
report('the desktop', [...require('./scenes.js')(W, start, check, { stream: true }), ...own]);
