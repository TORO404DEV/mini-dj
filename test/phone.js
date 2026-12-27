/* Mini DJ's tests — THE BRAIN WITH FALSE HANDS: a player like the phone's (each song is on its disk before it sounds), a disk in memory and
   the false YouTube of world.js. Plain JavaScript: it runs in Node (`npm test`) and inside the Android app's JavaScript engine.

     phone(W, brain)(state, library, disk) → D, as scenes.js wants it */
(function (root, make) {
  if (typeof module === 'object' && module.exports) module.exports = make(); else root.DjPhone = make();
})(typeof globalThis === 'object' ? globalThis : this, function () {
  'use strict';
  return function phone(W, brain, opts = {}) {
    const { clock, net, LEN } = W, offline = () => Object.assign(new Error('no network'), { offline: true });
    return function start(state, library = {}, disk0 = []) {
      W.reset(); const D = { heard: [], shown: [], disk: new Set(disk0) }, files = { state: JSON.stringify(state), library: JSON.stringify(library) };
      function boot() {
        clock.clear(); let v = null;                                   // the player: { id, from, at, paused }
        const t = () => (!v ? 0 : v.paused ? v.at : Math.min(LEN, v.at + Math.max(0, clock.now() - v.from) / 1000)), over = () => !!v && !v.paused && t() >= LEN;
        const fetchSong = async id => { if (D.disk.has(id)) return true; await clock.wait(1500); if (net.dead.has(id)) return false; if (!net.youtube) throw offline(); D.disk.add(id); return true; };
        const player = { ready: async () => true, has: id => D.disk.has(id), mine() {}, soon: s => fetchSong(s.id),
          async load(s, { from, play }) { if (!(await fetchSong(s.id))) return false; v = { id: s.id, from: clock.now(), at: from || 0, paused: !play }; D.shown.push(s.id + (from ? '@' + from : '')); return true; },
          look: async () => { await clock.wait(20); return v ? { there: true, id: v.id, title: '', author: '', state: over() ? 0 : v.paused ? 2 : 1, t: t(), d: LEN, err: false, local: true } : null; },
          play: async () => { if (v && v.paused) { v.paused = false; v.from = clock.now(); } }, pause: async () => { if (v && !v.paused) { v.at = t(); v.paused = true; } }, seek: async s => { if (!v) return false; v.at = Math.min(LEN - 1, s); v.from = clock.now(); return true; }, volume: async () => {} };
        const dj = brain({ http: W.http, wait: clock.wait, read: n => files[n] || '', write: (n, x) => { files[n] = x; }, player }, { listenMs: 0, vol: 100, first: 'rock', ...opts });
        let told = ''; clock.later(() => { if (v && t() > .4 && !v.paused && D.heard[D.heard.length - 1] !== v.id) D.heard.push(v.id); if (over() && told !== v.id + v.from) { told = v.id + v.from; dj.ended(); } }, 500, 500); clock.later(dj.tick, 2000, 2000);
        Object.assign(D, { dj, now: () => (v ? { id: v.id, t: t() } : null), close: () => { v = null; },
          ask: (p, b) => { const [path, tail = ''] = p.split('?'); return clock.until(dj.api(b ? 'POST' : 'GET', path, Object.fromEntries(tail.split('&').filter(Boolean).map(x => x.split('='))), b)).then(r => (r && r.json) || r); } });
      }
      D.again = boot; boot(); return D;
    };
  };
});
