/* Mini DJ's tests — A FALSE WORLD: a false YouTube and a clock that jumps from one timer to the next, so hours of music take a few seconds.
   Nothing sounds and nothing leaves the PC. Plain JavaScript, like the core: the same scenes (scenes.js) run on the brain alone and on the
   desktop's hands with a false browser (`npm test`), and inside the Android app's JavaScript engine (that repo's own tests).

   Songs 0…3999 in a line, each one like those beside it: song 1000 sounds like 960…1080 and nothing like 3500. So «how far it went» is a
   number. YouTube names more of the ones on one side than on the other (there, one thing leads to a more played one), so a DJ that lets
   each song lead to the next one walks away along the line. */
(function (root, make) {
  if (typeof module === 'object' && module.exports) module.exports = make(); else root.DjWorld = make();
})(typeof globalThis === 'object' ? globalThis : this, function () {
  'use strict';
  return function world(flush) {   // flush: lets everything that was asked for be answered (setImmediate in Node; a turn of promises elsewhere)
    /* ── the clock: it jumps to the next timer once everything asked for has been answered ── */
    let now = 1.8e12, tn = 0; const timers = new Map();
    const later = (f, ms, every) => { const t = { id: ++tn, at: now + Math.max(0, +ms || 0), f, every, unref: () => t, ref: () => t }; timers.set(t.id, t); return t; };
    const settle = async () => { for (let i = 0; i < 3; i++) await flush(); };
    async function step(end) { await settle(); let t = null; for (const x of timers.values()) if (!t || x.at < t.at) t = x; if (!t || t.at > end) { now = end; return false; } now = Math.max(now, t.at); if (t.every) t.at = now + t.every; else timers.delete(t.id); t.f(); return true; }
    const clock = { later, now: () => now, cancel: t => { if (t) timers.delete(t.id); }, wait: ms => new Promise(r => later(r, ms)), clear: () => timers.clear(),
      async until(p) { let r, done = false; p.then(x => { r = x; done = true; }, e => { r = e; done = true; }); while (!done) { await settle(); if (!done) await step(now + 60000); } return r; },
      async run(s) { const end = now + s * 1000; while (await step(end)); } };

    /* ── the songs ── */
    const LEN = 100, vid = n => 'SONG' + String(n).padStart(7, '0'), num = id => (/^SONG\d{7}$/.test(id) ? +id.slice(4) : NaN), range = (a, b, f) => Array.from({ length: b - a }, (_, k) => f(a + k));
    const song = n => ({ id: vid(n), title: `Artist ${n >> 3} - Tune ${n}`, author: `Artist ${n >> 3}`, dur: LEN, official: true });
    const near = (n, many = 120) => { const l = []; for (let k = 1; k <= many / 3; k++) for (const x of [n + 2 * k - 1, n - k, n + 2 * k]) if (x >= 0 && x < 4000) l.push(song(x)); return l; };
    const FEW = range(3900, 3906, song);   // songs with only five like them, and those among themselves
    const nir = (n, how = '') => ({ id: 'NIRV' + String(n).padStart(6, '0') + (how ? how[2] : '0'), title: `Nirvana - Song ${n}${how}`, author: 'Nirvana', dur: 200, official: true }), isN = q => /^nirvana$/i.test(q);
    const mixes = range(0, 12, n => ({ id: 'MIXES' + String(n).padStart(6, '0'), title: 'Mix rock 90s ' + n, author: 'Mixes', dur: 5400 }));

    /* ── YouTube: what answers, and which songs cannot be played ── */
    const net = {}; const reset = () => Object.assign(net, { music: true, youtube: true, column: 'mixes', dead: new Set(), stuck: new Set(), cut: 0, asked: 0 }); reset();   // cut: every video stops at that second
    const mmss = s => (s >= 3600 ? Math.floor(s / 3600) + ':' + String(Math.floor(s / 60) % 60).padStart(2, '0') : Math.floor(s / 60)) + ':' + String(s % 60).padStart(2, '0'), runs = t => ({ runs: [{ text: t }] });
    /* youtube.com: a page of results, and the «Mix» of a song */
    function results(q) { if (/reggaeton|martillazos/i.test(q)) return range(3500, 3518, song); if (isN(q)) return [mixes[0], ...range(0, 18, n => ({ ...nir(n, ' (Official Music Video)'), dur: 210 })), { id: 'NIRVMIX0001', title: 'Nirvana Greatest Hits', author: 'X', dur: 400 }];
      if (/radio ga ga/i.test(q)) return [{ id: 'QUEENradio1', title: 'Queen - Radio Ga Ga (Official Video)', author: 'Queen Official', dur: 355 }]; const m = /tune (\d+)/i.exec(q); return m ? [mixes[1], song(+m[1] + 1), song(+m[1])] : []; }
    const video = (k, s) => ({ [k]: { videoId: s.id, title: runs(s.title), ownerText: runs(s.author), shortBylineText: runs(s.author), lengthText: { simpleText: mmss(s.dur) } } });
    const html = l => '<html><script>var ytInitialData = ' + JSON.stringify({ contents: l }) + ';</script><script>var other = {};</script></html>';
    /* YouTube Music: its rows say the song alone, its artist beside it */
    const bare = s => s.title.replace(/^.*? - /, ''), kind = s => ({ musicVideoType: 'MUSIC_VIDEO_TYPE_' + (s.official ? 'ATV' : 'UGC') });
    const row = s => ({ musicResponsiveListItemRenderer: { playlistItemData: { videoId: s.id }, overlay: kind(s), flexColumns: [runs(bare(s)), runs(`${s.author} • Album • ${mmss(s.dur)}`)].map(text => ({ musicResponsiveListItemFlexColumnRenderer: { text } })) } });
    const panel = s => ({ playlistPanelVideoRenderer: { videoId: s.id, title: runs(bare(s)), longBylineText: runs(`${s.author} • Album • 1994`), lengthText: runs(mmss(s.dur)), navigationEndpoint: kind(s) } });
    const lists = { songs: q => (isN(q) ? range(0, 90, nir) : []), videos: q => (isN(q) ? range(0, 60, n => nir(n, ' (Live)')) : []), all: () => range(0, 130, nir), style: () => range(2000, 2030, song) };
    const pageOf = (name, q, from, size) => { const l = lists[name](q), more = from + size < l.length; return { contents: l.slice(from, from + size).map(row), ...(more ? { continuations: [{ nextContinuationData: { continuation: [name, q, from + size, size].join('|') } }] } : {}) }; };
    function musicSays(ep, b, next) {
      if (next) { const [name, q, from, size] = next.split('|'); return pageOf(name, q, +from, +size); }
      if (ep === 'next') { const n = num(b.videoId), l = FEW.some(x => x.id === b.videoId) ? FEW.filter(x => x.id !== b.videoId) : Number.isFinite(n) ? near(n) : []; return { contents: [panel({ ...song(0), id: b.videoId }), ...l.map(panel)] }; }
      if (ep === 'browse') return b.browseId === 'UC1' ? { contents: [{ musicShelfRenderer: { title: { ...runs('Songs'), navigationEndpoint: { browseEndpoint: { browseId: 'VLall' } } }, contents: range(0, 5, nir).map(row) } }] } : pageOf(b.browseId === 'VLall' ? 'all' : 'style', '', 0, 100);
      const p = b.params || '', q = b.query;
      if (/^EgWKAQII/.test(p)) return pageOf('songs', q, 0, 20); if (/^EgWKAQIQ/.test(p)) return pageOf('videos', q, 0, 20);
      if (/^EgeKAQQ/.test(p)) return /rock/i.test(q) && /DgB/.test(p) ? { contents: [{ musicResponsiveListItemRenderer: { navigationEndpoint: { browseEndpoint: { browseId: 'VLrock' } }, flexColumns: [runs('Rock hits'), runs('YouTube Music • 90 songs')].map(text => ({ musicResponsiveListItemFlexColumnRenderer: { text } })) } }] } : {};
      return isN(q) ? { contents: [{ musicCardShelfRenderer: { title: { runs: [{ text: 'Nirvana', navigationEndpoint: { browseEndpoint: { browseId: 'UC1', page: 'MUSIC_PAGE_TYPE_ARTIST' } } }] } } }] } : {};
    }
    async function http(url, { body } = {}) {
      const [head, tail = ''] = url.split('?'), q = Object.fromEntries(tail.split('&').map(x => x.split('=').map(decodeURIComponent))), music = head.startsWith('https://music.youtube.com/'), offline = () => Object.assign(new Error('no network'), { offline: true });
      net.asked++; if (!(music ? net.music : net.youtube)) throw offline();
      if (music) return { status: 200, text: JSON.stringify(musicSays(head.split('/').pop(), JSON.parse(body), q.ctoken || '')) };
      if (head === 'https://www.youtube.com/results') return { status: 200, text: html(results(q.search_query).map(s => video('videoRenderer', s))) };
      if (head === 'https://www.youtube.com/watch') return { status: 200, text: html(near(num(q.v), 24).map(s => video('playlistPanelVideoRenderer', s))) };
      throw new Error('the false world has no ' + url);
    }
    return { clock, net, reset, http, LEN, vid, num, song, near, range, nir, FEW, mixes, results };
  };
});
