/* Mini DJ — THE BRAIN: what plays, what follows it, the searches, the queue, the liked songs and the playlists.

   ONE COPY FOR EVERY MINI DJ. This file and youtube.js are the DJ itself, in plain JavaScript that needs neither Node nor a browser; each
   place it runs in only gives it HANDS: a network, two small files and a player. The desktop app and the command line give it theirs in
   lib/dj.cjs (Node, a hidden Chromium on YouTube); the Android app gives it others (its own player, this file inside a small JavaScript
   engine) and builds with this very copy. A change here reaches all of them: nothing about what plays is written anywhere else.

     const dj = brain(host, opts)

   host — the hands
     http(url, { method, headers, body })   → { status, text }; throws when there is no answer
     wait(ms)                               → a promise that ends later
     read(name) · write(name, text)         two small texts kept between runs: 'state' and 'library'
     player.ready()                         → is there a player to put songs on (it may start it) · player.why()  why there is none
     player.load({ id, title, author, song, artist }, { from, play, volume })   puts that song on, from second `from`, this loud (song, artist: what a
                                            lock screen shows). False: it cannot be played here.
                                            It throws { offline: true } when the network is what failed; anything else is the player's own failure
     player.look()                          → null, or { there, id, title, author, state (0 ended · 1 playing · 2 paused · 3 loading), t, d, err, local, wait }
                                            there: a song is on · err: it shows an error · local: it plays from the disk · wait: leave it alone now
     player.play() · pause() · seek(seconds) (true: it moved) · volume(0–100)
     player.has(id)                         → that song is on the disk
     player.mine(ids)                       their songs (liked and in playlists): on the disk, never thrown away
     player.soon(song)                      optional: the one that comes next, to have it ready. False: it cannot be played here
     extra()                                optional: more fields for GET /api/dj
     told({ on, track })                    optional: after every change
   opts — { hl, gl (language and country), first (the style of a first start), listenMs (nobody said «listening» for this long: it pauses; 0 = never), vol }

   dj.api(method, path, query, body)        → { code, json } for /api/dj…, null for a path that is not its own
     GET  /api/dj                           what is playing                        · GET /api/dj/library   everything the player shows
     GET  /api/dj/feed ?page &fresh         «For you»
     POST /api/dj { cmd, q }                next · prev · play · queue · vibe · stop · start · like · unlike · likes · mine · playlist
     POST /api/dj/listen { vol }            somebody listens, this loud            · /api/dj/seek { t }
     POST /api/dj/play { id } | { pid | mine: true, shuffle, from }                · /api/dj/radio { id, title }
     POST /api/dj/find { q, from }          → { items, more }: a search that goes on as the list is scrolled
     POST /api/dj/queue { id, title }       · /api/dj/queue/edit { op, qid | li, id, to }
     POST /api/dj/like { id, on }           · /api/dj/dislike { id, on }           · /api/dj/playlist { op, pid, name, id }
   dj.tick()    the host calls it every 2 s · dj.ended()  the song just ended (sooner than the tick would see it) · dj.gone()  nobody listens now
   dj.turn(on)  paused or resumed from outside (a call, the headphones) · dj.command(cmd, q, body) · dj.next() · dj.prev() · dj.summary()

   WHAT IT PLAYS. SONGS, one after another: the queue; then the playlist that was put on; and ALWAYS behind them the station of what was
   chosen (WHAT FOLLOWS, below): songs like that one, for as long as it plays, never anything else. Never several songs in one video (a mix,
   a compilation, an album, a live set: SEVERAL, LOOSE) nor anything longer than 8 minutes by itself (MAX_S). Nothing of the last 60 songs again.
   A song chosen by its id plays even if those rules would not have picked it. `me` on a song = a person chose it: their taste, for what
   follows and for «For you».
   Its texts are in Spanish; the page puts them in the listener's language (public/i18n.js). `npm test` tries all this with a false YouTube. */
(function (root, make) {
  if (typeof module === 'object' && module.exports) module.exports = make(require('./youtube.js')); else root.MiniDJBrain = make(root.MiniDJYouTube);
})(typeof globalThis === 'object' ? globalThis : this, function (youtube) {
  'use strict';
  const MIN_S = 95, MAX_S = 480;
  /* SEVERAL SONGS IN ONE VIDEO, never. Nearly all of them are long, so MAX_S stops them first; these words catch the short ones: SEVERAL whoever
     published it, LOOSE only when it is anybody's upload (what a record company publishes is one song, whatever its name says: `official`).
     A word in ONE song's name is not a mix: «Radio Ga Ga», «Best of You», any «(Original Mix)» are songs. */
  const SEVERAL = /mega ?mix|\bmixes\b|^\W*mix\b|medley|popurr[ií]|mash-?up|enganchad[oa]s?\b|\bdj (?:set|mix)\b|full album|[áa]lbum completo/i;
  const LOOSE = /#mix\b|\bmix\s+(?:de|del|of|by|para|\d)|\b(?:reggaet[oó]n|perreo|cumbias?|salsa|bachata|merengue|guaracha|corridos|banda|rock|pop|dance|house|techno|electr[oó]nica|party|fiesta|antro|hits|radio|workout|gym) mix\b|playlist|lista de reproducci|compilaci|recopilaci|compilation|greatest hits|grandes [ée]xitos|full concert|concierto completo|\blive set\b|non ?-?stop|best of(?! (?:you|me|my|us|both)\b)|lo mejor de(?! (?:m[ií]|ti|tu|nosotros)(?![a-z]))|\btop \d+|#shorts\b/i;
  const oneSong = c => !!(c && c.id && c.title) && !SEVERAL.test(c.title) && (c.official || !LOOSE.test(c.title));
  const okSong = c => oneSong(c) && c.dur >= MIN_S && c.dur <= MAX_S;                                  // what the DJ puts on by itself
  const findable = c => oneSong(c) && c.dur >= 60 && c.dur <= (c.official ? 780 : MAX_S);               // what a person may find and pick: also a short one, or a record's long one («November Rain», 9:17)
  /* the library's limits: a YouTube video id, a playlist's name, how much it keeps */
  const VID = /^[A-Za-z0-9_-]{11}$/, MAX_LIKES = 2000, MAX_LISTS = 60, MAX_IN_LIST = 500, MAX_QUEUE = 30;
  const tidy = (s, n) => String(s == null ? '' : s).replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, n);
  const cleanName = s => tidy(s, 40), cleanTitle = s => tidy(s, 200), cleanBy = s => tidy(s, 80);
  const cover = id => `https://i.ytimg.com/vi/${id}/hqdefault.jpg`;
  const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
  /* «Artist - Song (Official Video)» → its artist and its song; no dash: the channel is the artist («X - Topic», «XVEVO» cleaned) */
  function split(title, author) {
    const t = String(title || '').replace(/^[\s|/\-–—]+/, '').replace(/\s*[([][^)\]]*(official|oficial|video|v[ií]deo|lyric|letra|audio|visuali|\bhd\b|4k|\bmv\b|clip)[^)\]]*[)\]]/gi, '').replace(/\s*\{[^}]*\}/g, '')
      .replace(/\s*(\||\/\/).*$/, '').replace(/\s+/g, ' ').trim();
    const ch = String(author || '').replace(/\s*-\s*topic$/i, '').replace(/vevo$/i, '').replace(/\s*(official|oficial)\b.*$/i, '').trim();
    const m = t.match(/^(.+?)\s+[-–—]\s+(.+)$/);
    return m ? { artist: m[1].trim(), song: m[2].trim() } : { artist: ch, song: t || String(title || '') };
  }
  const fold = s => String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9ñ ]/g, ' ').replace(/\s+/g, ' ').trim();
  /* one song, whatever its upload: «Nirvana - In Bloom (Official Music Video)» and «In Bloom» of YouTube Music are the same (`versions`: its
     live, acoustic or remix versions count as others — in a search they do, in what plays by itself they do not) */
  const lead = a => fold(String(a || '').split(/\s*(?:,|&|\/\/|\+|\by\b|\bx\b|\bfeat\b|\bft\b|\bcon\b)\s*/i)[0]) || fold(a);
  function sameSong(x, versions) { const s = split(x.title, x.author);
    const t = (versions ? s.song.replace(/\s*[([][^)\]]*(remaster|(lp|album|single|original) version|expl[ií]cit|\bfeat|\bft\b|\bcon\b|\bwith\b|\bprod)[^)\]]*[)\]]/gi, '') : s.song.replace(/\s*[([].*$/, '')).replace(/\s+(ft|feat)\.? .*$/i, '');
    return lead(s.artist) + '|' + (fold(t) || fold(s.song)); }
  const leadOf = x => lead(split(x.title, x.author).artist);
  const shuffled = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const plain = x => ({ id: x.id, title: x.title || '', author: x.author || '', dur: x.dur || 0 });
  const NOT_A_VIDEO = { ok: false, bad: true, error: 'Ese no es un vídeo de YouTube.' };

  return function brain(host, opts = {}) {
    const o = { hl: 'es', gl: 'MX', first: 'éxitos del momento', listenMs: 60000, vol: 0, ...opts }, P = host.player;
    const Y = o.youtube || youtube({ http: host.http, hl: o.hl, gl: o.gl });
    const kept = name => { try { const j = JSON.parse(host.read(name) || '{}'); return j && typeof j === 'object' ? j : {}; } catch (e) { return {}; } };

    /* ── what it remembers: the state (what plays, the queue, the history) and the library (liked songs, playlists, disliked) ── */
    const S = Object.assign({ on: true, queue: [], history: [], track: null, list: null }, kept('state')); delete S.vibe;
    for (const k of ['queue', 'history']) if (!Array.isArray(S[k])) S[k] = [];
    for (const x of [S.track, ...S.history]) if (x && x.chosen) { x.me = true; delete x.chosen; }          // the same mark, as versions before 2.3 wrote it
    if (S.list && !Array.isArray(S.list.items)) S.list = null;
    if (S.list && S.list.radio && !S.list.core) Object.assign(S.list, { pid: 'radio', of: 'a las que venían sonando', core: S.list.items.slice(0, 50).map(x => x.id), g: 1 });   // a radio saved by a version before 2.3
    /* every song in the queue has its own qid, so the player can remove, move or play that very one: a video ({ id, title, author }) or a request to search ({ q }) */
    const queued = x => { if (!x) return null; const q = typeof x === 'string' ? { q: x } : { ...x }; if (!q.id && !q.q) return null; if (!q.qid) q.qid = uid(); return q; };
    S.queue = S.queue.map(queued).filter(Boolean);
    const say = () => { if (host.told) host.told({ on: S.on, track: S.track }); };
    const save = () => { host.write('state', JSON.stringify({ ...S, queue: S.queue.slice(0, MAX_QUEUE), history: S.history.slice(-60) }, null, 1)); say(); };
    const L = Object.assign({ likes: [], playlists: [], dislikes: [] }, kept('library'));
    for (const k of ['likes', 'playlists', 'dislikes']) if (!Array.isArray(L[k])) L[k] = [];
    let DIS = new Set(L.dislikes.map(x => x.id));                                                      // never again by themselves
    const own = () => { const have = new Set(); return [...L.likes, ...L.playlists.flatMap(p => p.songs || [])].filter(x => VID.test(x.id) && !have.has(x.id) && have.add(x.id)); };
    const saveLib = () => { DIS = new Set(L.dislikes.map(x => x.id)); host.write('library', JSON.stringify({ likes: L.likes.slice(0, MAX_LIKES), playlists: L.playlists.slice(0, MAX_LISTS), dislikes: L.dislikes.slice(0, 1000) }, null, 1)); P.mine(own().map(x => x.id)); };

    let pos = { t: 0, d: 0, at: 0 };   // where the song is, read every tick
    let miss = 0, vol = o.vol, applied = -1, heard = 0, paused = false, busy = false, turns = 0, note = '', noteAt = 0;
    let still = 0, lastT = 0, again = { id: '', t: 0 }, dead = 0, deadAt = 0, silent = [];   // looks in a row with the song not moving, and where it was · the one loaded again, and from where · songs in a row that failed, and when the last one · those of them that never sounded
    const blocked = new Set();         // songs that cannot be played here (this country, adults only, taken down): known while it runs
    const tell = t => { note = t; noteAt = Date.now(); };   // shown in the player for 20 s
    const listening = () => !o.listenMs || Date.now() - heard < o.listenMs;
    const quiet = () => dead >= 3 && Date.now() - deadAt < 60000;                                      // the network is what fails: it waits before trying again
    const BUSY = { ok: false, error: 'Ya estoy cambiando de canción.' }, noPlayer = () => ({ ok: false, error: (P.why && P.why()) || 'No pude abrir el reproductor.' });
    const failure = e => ({ ok: false, error: e && e.offline ? 'YouTube no contestó. ¿Hay internet?' : String((e && e.message) || e).slice(0, 200) });
    const nowPlays = () => ({ ok: true, track: S.track });

    /* ── putting a song on ── */
    /* the song that was playing goes to the history (once), not one that never sounded (`mute`, see failed); `me`: a person chose it */
    const played = () => { const t = S.track; if (t && t.id && !t.mute && (!S.history.length || S.history[S.history.length - 1].id !== t.id)) S.history.push({ id: t.id, title: t.title, author: t.author || '', at: t.at, ...(t.me ? { me: true } : {}) }); };
    const songName = x => (split(x.title, x.author).song || x.title || 'tu canción').slice(0, 60);
    /* true: it is on. False: it cannot be played here, and it said so */
    async function watch(c, why, me, from) {
      if (await P.load({ id: c.id, title: c.title || '', author: c.author || '', ...split(c.title, c.author) }, { from: from > 5 ? Math.floor(from) : 0, play: S.on, volume: loudness() }) === false) { blocked.add(c.id); tell(`«${songName(c)}» no se puede reproducir aquí: puse otra.`); return false; }
      if (!S.on) await P.pause();                            // paused while it was loading: it stays quiet
      turns++; applied = -1; await loud();
      if (!S.track || S.track.id !== c.id) played();
      S.track = { id: c.id, title: c.title || '', author: c.author || '', dur: c.dur || 0, at: Date.now(), why, ...(me ? { me: true } : {}) }; still = miss = lastT = 0; S.history = S.history.slice(-80); pos = { t: from || 0, d: c.dur || 0, at: Date.now() }; save();
      return true;
    }
    /* volume: what the page asks for, on the player */
    const loudness = () => (paused ? 0 : Math.round(vol));
    async function loud() { const v = loudness(); if (v === applied) return; applied = v; try { await P.volume(v); } catch (e) { applied = -1; } }

    /* ── WHAT FOLLOWS: A STATION. Whatever is put on brings its own station, as in Spotify: S.list = { radio: true, name, of, core, g, items, i }.
         core   the songs it is made from: the one that was picked and the ~50 YouTube Music puts nearest to it. FIXED: a station grows from its
                core and never from its last song, so hours later it is still about that song (when each song led to the next one, a night that
                began with rock ended in anything).
         items  what it plays, in order (the «Queue» shows it); 8 songs before the end it takes 25 more, for as long as it plays.
       Only records: what a company published (official), not what anybody uploads, unless there is nothing else. Never a disliked one, never one
       of the last 60, never a song twice (a live version is the same song), at most 3 of 30 by one artist (the one that was put on has no such
       limit), never three in a row by the same. If there is nothing more like it, it plays its own again: never something else. The queue
       always goes first, and the station waits for it. ── */
    const station = (name, of, core, items = [], more = {}) => ({ pid: 'radio', name, of, radio: true, core: core.slice(0, 60), g: 0, items, i: 0, shuffle: false, ...more });
    function taker(st, lately) {
      const ids = new Set(st.items.map(x => x.id)), names = new Set(st.items.map(x => sameSong(x)));
      for (const h of [...S.history.slice(-lately), ...(S.track ? [S.track] : [])]) { ids.add(h.id); names.add(sameSong(h)); }
      return x => { if (!okSong(x) || DIS.has(x.id) || blocked.has(x.id) || ids.has(x.id)) return false; const n = sameSong(x), a = leadOf(x);
        if (names.has(n) || (lately >= 60 && a !== st.home && st.items.slice(-30).filter(y => leadOf(y) === a).length >= 3)) return false;
        ids.add(x.id); names.add(n); st.items.push(plain(x)); return true; };
    }
    const growing = new WeakMap();
    function grow(st) {
      if (growing.has(st)) return growing.get(st);
      const p = (async () => {
        const first = !st.g, from = first ? st.core.slice(0, 6) : [0, 1, 2].map(k => st.core[(st.g + k) % st.core.length]);
        const lists = await Promise.all([...new Set(from)].map(id => relatedOf(id).catch(() => [])));
        /* one list: in its own order; several: first what more of them name */
        const sc = new Map(); lists.forEach(l => l.forEach((x, k) => { const e = sc.get(x.id) || { x, s: 0 }; e.s += 1 + (60 - Math.min(60, k)) / 100; sc.set(x.id, e); }));
        const rank = [...sc.values()].sort((a, b) => b.s - a.s).map(e => e.x), cap = first ? 50 : 25; let n = 0;
        if (!rank.length) return 0;                         // YouTube did not answer: the next time asks again
        const fill = lately => { const take = taker(st, lately), left = rank.slice();
          while (left.length && n < cap) { const [a, b] = st.items.slice(-2).map(leadOf), k = a && a === b ? left.findIndex(x => leadOf(x) !== a) : 0; if (k < 0 && lately >= 60) break; if (take(left.splice(Math.max(0, k), 1)[0])) n++; } };
        fill(60); if (n < 8) fill(15);                      // few like it, or the same song put on again and again: what sounded an hour ago may come back
        if (first) st.core = [...new Set([...st.core, ...st.items.map(x => x.id)])].slice(0, 60);
        st.g += from.length;
        if (st.i > 80) { st.items.splice(0, st.i - 40); st.i = 40; }   // what it played long ago: dropped, so it never fills up
        if (S.list === st) save();
        return n;
      })().finally(() => growing.delete(st));
      growing.set(st, p); return p;
    }
    /* a station that runs short before its time (YouTube did not answer when it was built, songs were taken out of it): more, once a minute at
       most, while a song plays or the player is open — so it always says what comes */
    let grewAt = 0; const ahead = () => { const st = S.list; if (st && st.radio && st.items.length - st.i < 8 && Date.now() - grewAt > 60000) { grewAt = Date.now(); grow(st).catch(() => {}); } };
    /* the song that is put on, and its station behind it (built while the song loads) */
    function follow(c) { const st = station('Radio · ' + songName(c), `a «${songName(c)}»`, [c.id], [plain(c)], { i: 1, home: leadOf(c) }); S.list = st; save(); return { st, ready: grow(st).catch(() => 0) }; }
    /* a style («some 90s rock»): the songs of a playlist of it, and what is like them */
    async function vibeStation(q) {
      let got = (await Y.style(q).catch(() => [])).filter(x => okSong(x) && !DIS.has(x.id)); if (got.length < 5) got = (await requested(q).catch(() => [])).filter(okSong).slice(0, 10);
      if (!got.length) return null;
      got = shuffled(got); return station('Ambiente · ' + q.slice(0, 60), `en «${q.slice(0, 60)}»`, got.map(x => x.id), got.slice(0, 100).map(plain), { g: 1, vibe: q });
    }
    /* nothing to follow (just switched on, the playlist was left): the last song a person chose; else their liked songs. A style only on a first start */
    const lastMine = () => (S.track && S.track.me ? S.track : [...S.history].reverse().find(h => h.me));
    async function pickUp() {
      const mine = lastMine();
      if (mine) return station('Radio · ' + songName(mine), `a «${songName(mine)}»`, [mine.id], [], { home: leadOf(mine) });
      if (L.likes.length) return station('Radio · Mis canciones', 'a las que te gustan', shuffled(L.likes).slice(0, 6).map(x => x.id));
      return (await vibeStation(o.first)) || station('Radio', 'a la que suena', S.track ? [S.track.id] : []);
    }

    /* what comes now: the queue; then the playlist or the station that plays. A playlist that ends goes on as a station of its own songs.
       `undo` puts it back, for when it could not be put on for lack of network. Null: nothing to play */
    async function pick(jump) {
      while (!jump && S.queue.length) { const q = S.queue.shift(); save();
        const c = q.id ? (VID.test(q.id) ? plain(q) : null) : (await requested(q.q).catch(() => []))[0]; if (!c) continue;
        if (!S.list) follow(c); return { c, why: q.id ? 'en tu cola' : 'pedida: ' + q.q, me: true, undo: () => S.queue.unshift(q) }; }
      for (let k = 0; k < 2; k++) {
        const st = S.list || (S.list = await pickUp());
        if (st.radio) { const skip = () => { while (st.items[st.i] && (DIS.has(st.items[st.i].id) || blocked.has(st.items[st.i].id) || (S.track && S.track.id === st.items[st.i].id))) st.i++; }; skip();
          if (st.items.length - st.i < 8) { const g = grow(st).catch(() => 0); if (!st.items[st.i]) { await Promise.race([g, host.wait(12000)]); if (!st.items[st.i]) await Promise.race([grow(st).catch(() => 0), host.wait(12000)]); } }
          skip(); if (!st.items[st.i]) { st.i = 0; skip(); } }
        const it = st.items[st.i];
        if (it) { st.i++; save(); return { c: plain(it), why: (st.radio ? '' : 'tu playlist: ') + st.name, me: !st.radio, undo: () => { st.i--; } }; }
        if (st.radio) { if (!st.core.length) S.list = null; return null; }   // a first start with no network: the next time it looks for a style again
        S.list = station('Radio · ' + st.name, `a las de «${st.name}»`, shuffled(st.items).slice(0, 6).map(x => x.id)); save();
      }
      return null;
    }
    /* one that is already on the disk, for when YouTube does not answer: their songs (else what they heard), the ones heard lately last */
    function onDisk() { const late = new Set(S.history.slice(-20).map(x => x.id)), can = x => !blocked.has(x.id) && !(S.track && S.track.id === x.id) && P.has(x.id);
      const l = own().filter(can); return shuffled(l.length ? l : S.history.filter(can)).sort((a, b) => late.has(a.id) - late.has(b.id))[0]; }
    /* the next song (`jump`: a place in the list was tapped, so that very song, before the queue; `disk`: YouTube is not loading, one from the
       disk). One that cannot be played here gives way to the one after it; with no network, their own songs; with none, the same one again */
    async function next(jump, disk) {
      if (busy) return BUSY; busy = true;
      try {
        if (!(await P.ready())) return noPlayer();
        let off = null;
        for (let n = 0; n < 6 && !disk && !off; n++) { const a = await pick(jump); if (!a) break;
          try { if (await watch(a.c, a.why, a.me)) return nowPlays(); } catch (e) { if (!e.offline) throw e; a.undo(); save(); off = e; } }
        const m = onDisk(); if (m && await watch(plain(m), 'YouTube no contesta: una de tus canciones')) return nowPlays();
        if (S.track && (!off || P.has(S.track.id)) && await watch(S.track, S.track.why, S.track.me)) return nowPlays();
        if (off) throw off;
        dead++; deadAt = Date.now(); return { ok: false, error: 'YouTube no me dio canciones. Prueba con otra.' };
      } catch (e) { if (e && e.offline) { dead++; deadAt = Date.now(); } return failure(e); } finally { busy = false; }
    }
    /* ⏮ one step back in the same place, so what follows stays the same: the song before in the playlist or the station; else the last one that
       played (one of before this station brings its own back with it) */
    async function prev() {
      if (busy) return BUSY; busy = true; const was = S.list, wi = was && was.i;
      const no = r => { S.list = was; if (was) was.i = wi; save(); return r; };
      try {
        if (!(await P.ready())) return noPlayer();
        const st = S.list, cur = S.track, here = st && (st.items[st.i - 1] || {}).id, back = st && cur && st.i > 1 && here === cur.id ? st.items[st.i - 2] : null, it = back || S.history[S.history.length - 1];
        if (!it) return { ok: false, error: 'No hay una anterior.' };
        if (back) st.i--; else if (it.id !== here && (!st || st.radio)) follow(it);
        pickOn(); if (await watch({ ...plain(it), dur: 0 }, back ? st.name : 'la anterior', back ? !st.radio : !!it.me)) return nowPlays();
        note = ''; return no({ ok: false, error: `«${songName(it)}» no se puede reproducir aquí.` });
      } catch (e) { return no(failure(e)); } finally { busy = false; }
    }
    /* A SONG THAT IS PICKED PLAYS: with the DJ paused, a song, a playlist or a search that is tapped turns it on */
    const pickOn = () => { if (!S.on) { S.on = true; save(); } paused = false; applied = -1; };
    /* a pick, now: what was written (the best result) or one video by its id (a search, the history, the liked songs), as it is — and its station */
    async function playNow(find1, why) {
      if (busy) return BUSY; busy = true; const was = S.list;
      try { if (!(await P.ready())) return noPlayer();
        const c = await find1(); if (!c) return { ok: false, none: true, error: 'No la encontré como canción (sin mixes ni recopilaciones).' };
        pickOn(); const f = follow(c); if (await watch(c, why, true)) return { ...nowPlays(), f };
      } catch (e) { if (S.list !== was) { S.list = was; save(); } return failure(e); } finally { busy = false; }
      return next();                                        // it cannot be played here (it said so): the one after it
    }
    const plainly = ({ f, none, ...r }) => r;               // what the page gets: without the station itself
    const playQuery = async q => { const r = await playNow(async () => (await requested(q))[0], 'pedida: ' + q); return plainly(r.none ? { ...r, error: `No encontré «${q}» como canción (sin mixes ni recopilaciones).` } : r); };
    const playId = async (id, title, author, why) => plainly(await playNow(async () => ({ id, title: title || '', author: author || '', dur: 0 }), why));

    /* ── what YouTube says, kept a while ── */
    const REL = new Map();
    /* YouTube Music's station of a song (records only, unless it has almost none), else youtube.com's own «Mix» of it. An empty answer is not kept */
    async function relatedOf(id) { const hit = REL.get(id); if (hit && Date.now() - hit.at < 3600e3) return hit.items;
      let items = (await Y.radio(id).catch(() => [])).filter(okSong); const records = items.filter(x => x.official); if (records.length >= 10) items = records;
      if (items.length < 5) items = (await Y.mix(id)).filter(x => x.id !== id && okSong(x));
      if (items.length) REL.set(id, { at: Date.now(), items }); if (REL.size > 200) REL.delete(REL.keys().next().value); return items; }

    /* THE SEARCH GOES ON. In this order: youtube.com's page, as YouTube ranks it; then, if what was written is an artist, ALL their songs, the
       most played first; then YouTube Music's songs and videos for it, page after page. The player asks for more as the list is scrolled.
       The same song is not listed again under another upload; its live, acoustic or remix versions are. Kept 10 minutes. */
    const FINDS = new Map(), FIND_MS = 10 * 60000, FIND_MAX = 600, asked1 = q => tidy(q, 120);
    async function* sources(q, st) {
      const who = Y.artist(q).catch(() => null);                                      // asked at the same time, read after the first page
      try { yield await Y.results(q); } catch (e) { st.err = failure(e).error; }
      const a = await who, lists = [Y.songs(q), Y.videos(q)]; if (a) { try { for await (const p of Y.artistSongs(a.id)) yield p; } catch (e) {} }
      while (lists.length) for (const g of [...lists]) { const r = await g.next().catch(e => { st.err = failure(e).error; return { done: true }; }); if (r.done) lists.splice(lists.indexOf(g), 1); else yield r.value; }
    }
    function finding(q) {
      q = asked1(q); const k = q.toLowerCase(), hit = FINDS.get(k); if (hit && Date.now() - hit.at < FIND_MS) return hit;
      const st = { at: Date.now(), items: [], ids: new Set(), names: new Set(), done: q.length < 2, err: '', dry: 0, line: Promise.resolve() }; st.gen = sources(q, st);
      FINDS.delete(k); FINDS.set(k, st); if (FINDS.size > 40) FINDS.delete(FINDS.keys().next().value); return st;
    }
    /* one page more, one at a time: whoever waited and already has what it wanted takes nothing */
    const pull = (st, from) => (st.line = st.line.then(async () => {
      if (st.done || st.items.length > from) return; const r = await st.gen.next().catch(() => ({ done: true }));
      if (r.done || st.items.length >= FIND_MAX) { st.done = true; return; }
      const had = st.items.length;
      for (const x of r.value) { if (!findable(x) || st.ids.has(x.id)) continue; const n = sameSong(x, true); if (st.names.has(n)) continue; st.ids.add(x.id); st.names.add(n); st.items.push(x); }
      st.dry = st.items.length > had ? 0 : st.dry + 1; if (st.dry >= 5) st.done = true; }));   // five pages with nothing new: that is all there is
    /* nothing came because YouTube did not answer, not because there is nothing: said so, and asked again the next time */
    const unanswered = (st, q) => { if (st.err) { FINDS.delete(asked1(q).toLowerCase()); throw new Error(st.err); } };
    /* one search, as it was written: the songs after the first `from` */
    async function find(q, from) {
      q = asked1(q); if (q.length < 2) return { ok: false, bad: true, error: 'Escribe una canción o un artista.' };
      from = Math.max(0, Math.min(FIND_MAX, Number(from) | 0)); const st = finding(q);
      while (!st.done && st.items.length <= from) await pull(st, from);
      if (!st.items.length) try { unanswered(st, q); } catch (e) { return failure(e); }
      const lk = likedSet(), items = st.items.slice(from, from + 60);
      return { ok: true, q, from, items: items.map(x => ({ ...itemOf(x, lk), dur: x.dur })), more: !st.done || st.items.length > from + items.length };
    }
    /* a song that was asked for by its name: the results as YouTube ranks them, ranked by how many of the words are in the title and the channel
       (accents and case ignored), YouTube's order breaking ties */
    async function requested(q) {
      const st = finding(q); while (!st.done && !st.items.length) await pull(st, 0); if (!st.items.length) unanswered(st, q);
      const words = fold(q).split(' ').filter(w => w.length > 1), hit = c => { const hay = fold(c.title + ' ' + (c.author || '')); return words.filter(w => hay.includes(w)).length; };
      return st.items.slice(0, 40).map((c, rank) => ({ c, rank, hit: hit(c) })).sort((a, b) => b.hit - a.hit || a.rank - b.rank).map(x => x.c);
    }

    /* ── FOR YOU, a list that never ends. Seeds in order — what plays, what they chose (newest first), their liked songs in a fresh random
       order — each gives up to 5 of the songs like it, taken in turns; when the seeds run out, the songs already recommended become seeds
       themselves, so a scroll always has more. Never a disliked one, never one heard lately, never twice.
       ?page=N gives songs N·20 … N·20+19 (asking YouTube only for what that page needs, 4 seeds at a time); ?fresh=1 starts it again. ── */
    let FEED = null; const PAGE = 20;
    function feedNew() { const seeds = [], have = new Set(), add = (x, why) => { if (x && VID.test(x.id) && !have.has(x.id) && !DIS.has(x.id)) { have.add(x.id); seeds.push({ id: x.id, title: x.title, author: x.author || '', why }); } };
      /* only what a person chose, and what they like: fed with everything that sounded, it would learn from what the DJ itself put on */
      const back = [...S.history].reverse(); if (S.track && S.track.me) add(S.track, 'Porque suena');
      for (const x of back.filter(h => h.me).slice(0, 25)) add(x, 'Porque escuchaste'); for (const x of shuffled(L.likes)) add(x, 'Porque te gusta'); if (!seeds.length) for (const x of [...(S.track ? [S.track] : []), ...back.slice(0, 10)]) add(x, 'Porque escuchaste');
      return { at: Date.now(), seeds, si: 0, items: [], seen: new Set([...S.history.slice(-50).map(x => x.id), ...(S.track ? [S.track.id] : [])]), have, dry: 0 }; }
    async function feedPage(page, fresh) {
      if (fresh || !FEED || Date.now() - FEED.at > 3600e3) FEED = feedNew();
      const F = FEED, want = (page + 1) * PAGE, lk = likedSet();
      while (F.items.length < want && F.dry < 3) {
        const batch = F.seeds.slice(F.si, F.si + 4); F.si += batch.length;
        if (!batch.length) break;
        const lists = await Promise.all(batch.map(sd => relatedOf(sd.id).catch(() => [])));
        let got = 0;
        for (let k = 0; k < 5; k++) batch.forEach((sd, j) => { const x = lists[j].find(y => !DIS.has(y.id) && !F.seen.has(y.id)); if (!x) return; F.seen.add(x.id); got++;
          F.items.push({ ...itemOf(x, lk), dur: x.dur, why: sd.why + ' ' + (split(sd.title, sd.author).song || sd.title) });
          if (!F.have.has(x.id) && F.seeds.length < 400) { F.have.add(x.id); F.seeds.push({ id: x.id, title: x.title, author: x.author || '', why: 'Parecida a' }); } });
        F.dry = got ? 0 : F.dry + 1;
      }
      const items = F.items.slice(page * PAGE, want).filter(x => !DIS.has(x.id));
      return { ok: true, at: F.at, page, items, more: F.items.length > want || F.si < F.seeds.length };
    }

    /* ── RADIO: the station of a song. Every pick brings it; the button is for the song that already plays (it goes on, only what follows
       changes), and it says how many songs it found ── */
    async function radio(id, title) {
      id = String(id || ''); if (!VID.test(id)) return NOT_A_VIDEO;
      const k = known(id) || {}, seed = { id, title: cleanTitle(k.title || title), author: cleanBy(k.author), dur: 0 };
      let r; if (S.on && !paused && S.track && S.track.id === id) { S.track.me = true; r = { ...nowPlays(), f: follow(seed) }; } else r = await playNow(async () => seed, 'empieza su radio');
      if (!r.ok || !r.f) return plainly(r);
      await Promise.race([r.f.ready, host.wait(12000)]); const n = r.f.st.items.length;
      return n < 5 ? { ok: false, error: 'YouTube no me dio suficientes canciones parecidas a esta. Prueba con otra.' } : { ...plainly(r), radio: r.f.st.name, n };
    }

    /* ── the library: liked, disliked and playlists ── */
    const known = id => { const t = S.track && S.track.id === id ? S.track : null; return t || [...S.history].reverse().find(h => h.id === id) || own().find(x => x.id === id) || null; };
    const likedSet = () => new Set(L.likes.map(x => x.id));
    const findList = k => { k = String(k || '').trim(); const n = cleanName(k).toLowerCase(); return L.playlists.find(p => p.id === k) || L.playlists.find(p => p.name.toLowerCase() === n) || null; };
    function like(id, on = true, title) {
      id = String(id || ''); if (!VID.test(id)) return NOT_A_VIDEO;
      const i = L.likes.findIndex(x => x.id === id);
      if (!on) { if (i >= 0) { L.likes.splice(i, 1); saveLib(); } return { ok: true, liked: false, id }; }
      if (i >= 0) return { ok: true, liked: true, id };
      const k = known(id), t = cleanTitle((k && k.title) || title); if (!t) return { ok: false, bad: true, error: 'No sé qué canción es esa.' };
      if (L.likes.length >= MAX_LIKES) return { ok: false, error: `Ya tienes ${MAX_LIKES} canciones: quita alguna antes.` };
      L.likes.unshift({ id, title: t, author: cleanBy(k && k.author), cover: cover(id), liked_at: Date.now() }); saveLib();   // liked: to the disk (player.mine), so it never stalls
      return { ok: true, liked: true, id, title: t };
    }
    /* «I don't like it»: kept, taken off the liked songs, and if it is the one playing, the next one */
    async function dislike(id, on = true, title) {
      id = String(id || ''); if (!VID.test(id)) return NOT_A_VIDEO;
      const i = L.dislikes.findIndex(x => x.id === id);
      if (!on) { if (i >= 0) { L.dislikes.splice(i, 1); saveLib(); } return { ok: true, disliked: false }; }
      if (i < 0) { const k = known(id); L.dislikes.unshift({ id, title: cleanTitle((k && k.title) || title), at: Date.now() }); }
      const li = L.likes.findIndex(x => x.id === id); if (li >= 0) L.likes.splice(li, 1);
      S.queue = S.queue.filter(x => x.id !== id); if (S.list && S.list.radio) S.list.items = S.list.items.filter((x, k) => k < S.list.i || x.id !== id); save(); saveLib();
      if (S.track && S.track.id === id) { const r = await next(); return { ok: true, disliked: true, skipped: true, track: r.track }; }
      return { ok: true, disliked: true };
    }
    function playlist(op, b = {}) {
      const name = cleanName(b.name), p = b.pid != null ? findList(b.pid) : null, NAME = { ok: false, bad: true, error: 'Ponle un nombre (hasta 40 letras).' };
      const taken = (n, not) => L.playlists.some(x => x !== not && x.name.toLowerCase() === n.toLowerCase());
      if (op === 'create') { if (!name) return NAME;
        if (taken(name)) return { ok: false, bad: true, error: `Ya tienes una playlist «${name}».` };
        if (L.playlists.length >= MAX_LISTS) return { ok: false, error: `Ya tienes ${MAX_LISTS} playlists: borra alguna antes.` };
        const np = { id: 'p' + uid(), name, created: Date.now(), songs: [] }; L.playlists.push(np); saveLib(); return { ok: true, playlist: np }; }
      if (!p) return { ok: false, bad: true, error: 'Esa playlist no existe.' };
      if (op === 'rename') { if (!name) return NAME; if (taken(name, p)) return { ok: false, bad: true, error: `Ya tienes una playlist «${name}».` };
        p.name = name; saveLib(); return { ok: true, playlist: p }; }
      if (op === 'delete') { L.playlists.splice(L.playlists.indexOf(p), 1); if (S.list && S.list.pid === p.id) { S.list = null; save(); } saveLib(); return { ok: true }; }
      const id = String(b.id || ''); if (!VID.test(id)) return NOT_A_VIDEO;
      if (op === 'add') { if (p.songs.some(x => x.id === id)) return { ok: true, playlist: p, already: true };
        if (p.songs.length >= MAX_IN_LIST) return { ok: false, error: `«${p.name}» ya tiene ${MAX_IN_LIST} canciones.` };
        const l = like(id, true, b.title); if (!l.ok) return l;   // what goes in a playlist is one of the liked songs
        const k = L.likes.find(x => x.id === id); p.songs.push({ id, title: k.title, author: k.author || '' }); saveLib(); return { ok: true, playlist: p }; }
      if (op === 'remove') { const i = p.songs.findIndex(x => x.id === id); if (i >= 0) { p.songs.splice(i, 1); saveLib(); } return { ok: true, playlist: p }; }
      return { ok: false, bad: true, error: 'op: create · rename · delete · add · remove' };
    }
    /* a playlist (or the liked songs, newest first, as the player lists them) put on, from a song of it if one was tapped */
    async function playList(src, shuffle, from) {
      const p = src === 'mine' ? { id: 'mine', name: 'Mis canciones', songs: L.likes } : findList(src);
      if (!p) return { ok: false, bad: true, error: 'Esa playlist no existe.' };
      let items = p.songs.filter(x => VID.test(x.id)).map(x => ({ id: x.id, title: x.title, author: x.author || '' }));
      if (!items.length) return { ok: false, error: `«${p.name}» no tiene canciones todavía.` };
      if (busy) return BUSY;
      if (shuffle) items = shuffled(items);
      const at = from ? items.findIndex(x => x.id === from) : -1;
      if (at > 0 && shuffle) items = [items[at], ...items.slice(0, at), ...items.slice(at + 1)];
      /* in order from the song that was tapped: the playlist stays whole (the player says «3/10») and plays on from there */
      S.list = { pid: p.id, name: p.name, items: items.slice(0, MAX_LIKES), i: at > 0 && !shuffle ? at : 0, shuffle: !!shuffle }; pickOn(); save();
      return next(true);
    }

    /* ── what the player shows ── */
    function itemOf(x, liked) { const s = split(x.title, x.author); return { id: x.id, title: x.title, artist: s.artist, song: s.song, cover: cover(x.id), liked: liked.has(x.id), ...(x.at ? { at: x.at } : {}), ...(x.liked_at ? { liked_at: x.liked_at } : {}) }; }
    function summary() { const t = S.track, sp = t ? split(t.title, t.author) : { artist: '', song: '' }, l = S.list;
      return { on: S.on, playing: !!(t && S.on && !paused && listening()), title: t ? t.title : '', author: t ? t.author : '', id: t ? t.id : '', at: t ? t.at : 0, dur: t ? t.dur : 0, why: t ? t.why || '' : '', vibe: (l && l.vibe) || '',
        queue: S.queue.slice(0, 10).map(q => q.title || q.q || q.id), history: S.history.slice(-12).reverse(), note: Date.now() - noteAt < 20000 ? note : (P.why && P.why()) || '',
        artist: sp.artist, song: sp.song, liked: !!(t && L.likes.some(x => x.id === t.id)), disliked: !!(t && DIS.has(t.id)), dislikes: L.dislikes.length, pos,
        list: l ? { pid: l.pid, name: l.name, i: l.i, n: l.items.length, shuffle: !!l.shuffle, radio: !!l.radio } : null, ...(host.extra ? host.extra() : {}) }; }
    function library() {
      ahead(); const lk = likedSet(), hist = [];
      for (const h of [...S.history].reverse()) { if (!VID.test(h.id) || (hist.length && hist[hist.length - 1].id === h.id)) continue; hist.push(itemOf(h, lk)); }
      return { now: summary(), history: hist.slice(0, 60), likes: L.likes.map(x => itemOf(x, lk)),
        playlists: L.playlists.map(p => ({ id: p.id, name: p.name, created: p.created, n: p.songs.length, songs: p.songs.map(x => itemOf(x, lk)) })),
        dislikes: L.dislikes.slice(0, 60).map(x => itemOf(x, lk)), ...upNext(lk) };
    }
    /* WHAT COMES NEXT, in the order it will sound: the queue, then the rest of the playlist or the station that plays, then where the songs
       after those come from */
    function upNext(lk) {
      const l = S.list, queue = S.queue.map(x => (x.id ? { ...itemOf(x, lk), qid: x.qid } : { qid: x.qid, id: '', title: x.q, song: x.q, artist: 'La busca al llegar su turno', search: true }));
      return { queue, list: l ? l.items.slice(l.i, l.i + 40).map((x, k) => ({ ...itemOf(x, lk), li: l.i + k })) : [], list_name: l ? l.name : '', list_left: l ? Math.max(0, l.items.length - l.i) : 0, list_radio: !!(l && l.radio),
        after: l ? (l.vibe ? `Sigue sola, siempre ${l.of}` : l.radio ? `Sigue sola, siempre con canciones parecidas ${l.of}` : `Al acabar «${l.name}», sigue con canciones parecidas a las de esa lista`)
          : lastMine() ? `Sigue con canciones parecidas a «${songName(lastMine())}»` : 'Pon una canción y la siguen otras parecidas a ella' };
    }
    /* edits of what comes next: remove · move (to a place) · top (plays next) · play (now) · clear; and on the playlist or the station: skip one ·
       play from one · leave it */
    async function editQueue(op, b) {
      const i = S.queue.findIndex(x => x.qid === String(b.qid || '')), done = () => { save(); return { ok: true }; };
      if (['remove', 'move', 'top', 'play'].includes(op) && i < 0) return { ok: false, error: 'Esa canción ya no está en la cola.' };
      if (op === 'remove') { S.queue.splice(i, 1); return done(); }
      if (op === 'move' || op === 'top') { const [x] = S.queue.splice(i, 1); S.queue.splice(op === 'top' ? 0 : Math.max(0, Math.min(S.queue.length, Number(b.to) | 0)), 0, x); return done(); }
      if (op === 'play') { const [x] = S.queue.splice(i, 1); S.queue.unshift(x); pickOn(); save(); return next(); }   // first in line, and on
      if (op === 'clear') { S.queue = []; return done(); }
      if (op === 'list_skip' || op === 'list_play') { const l = S.list, li = l && b.id ? l.items.findIndex((x, k) => k >= l.i && x.id === b.id) : Number(b.li);
        if (!l || !Number.isInteger(li) || li < l.i || li >= l.items.length) return { ok: false, error: 'Esa canción ya no está en la playlist que suena.' };
        if (op === 'list_skip') { const [x] = l.items.splice(li, 1); if (l.radio) { l.items.unshift(x); l.i++; } return done(); }   // a playlist keeps it (only this time it is skipped); a station counts it as heard, so it does not bring it back
        l.i = li; pickOn(); save(); return next(true); }
      if (op === 'list_stop') { S.list = null; const st = await pickUp(); if (!S.list) { S.list = st; save(); grow(st).catch(() => {}); } return { ok: true }; }   // what plays now, and songs like it
      return { ok: false, bad: true, error: 'op: remove · move · top · play · clear · list_skip · list_play · list_stop' };
    }

    /* A SONG THAT DOES NOT PLAY never leaves the silence. Stopped in the middle (YouTube's «an error occurred», a connection that went away):
       loaded again where it was, once. Never started (blocked in this country, for adults only, taken down): the next one. Three in a row is
       the network, not the songs: one of theirs, from the disk (and after that one, a single failure brings another); with none there, it
       tries again in a minute */
    async function failed(shut) {
      still = miss = 0; if (quiet()) return; if (dead >= 3) dead = 0;
      if (pos.t > 5 && !(again.id === S.track.id && pos.t < again.t + 20)) { again = { id: S.track.id, t: pos.t }; busy = true; try { await watch(S.track, S.track.why, S.track.me, pos.t); } finally { busy = false; } return; }
      if (shut) tell(`«${songName(S.track)}» no se puede reproducir aquí: puse otra.`); if (!(pos.t > .5)) { S.track.mute = true; if (shut) silent.push(S.track.id); }
      dead++; deadAt = Date.now(); await next(false, dead >= 3);
    }
    /* the one that comes next, made ready while this one plays (a host that downloads it: no silence between two songs) */
    let soon = { id: '', at: 0 };
    function prepare() {
      if (!P.soon) return; const q = S.queue[0], st = S.list, x = q ? (q.id ? q : null) : st ? st.items.slice(st.i).find(y => !DIS.has(y.id) && !blocked.has(y.id)) : null;
      if (!x || (soon.id === x.id && Date.now() - soon.at < 60000) || P.has(x.id)) return; soon = { id: x.id, at: Date.now() };
      P.soon({ id: x.id, title: x.title || '', author: x.author || '' }).then(r => { if (r !== false) return; blocked.add(x.id);
        if (S.list === st && st && st.radio) { const k = st.items.findIndex((y, n) => n >= st.i && y.id === x.id); if (k >= 0) { st.items.splice(k, 1); save(); } } }, () => {});
    }

    /* ── the look, every 2 s: while it is on and somebody listens ── */
    let ticking = false, asked = false, first = true;   // asked: ▶ was just pressed · first: it has not looked at the player yet
    async function tick() {
      if (ticking || busy || !S.on) return; ticking = true;
      try {
        if (!listening()) { if (!paused) { paused = true; await P.pause(); } return; }
        if (!(await P.ready())) return;
        if (paused) { paused = false; applied = -1; await P.play(); }
        if (!S.track) { if (!quiet()) await next(); return; }
        const g = turns, st = await P.look(); if (busy || g !== turns || !S.on) return;      // another song was put on, or it was paused, meanwhile: this look is old
        const there = !!(st && st.there), other = there && st.id && st.id !== S.track.id;
        /* what plays is the song the player shows: after ▶, and when the player was closed since */
        const back = !there ? asked || first : asked && other; asked = first = false;
        if (back) { let on = false; busy = true; try { on = await watch(S.track, S.track.why, S.track.me); } catch (e) { if (!e.offline) throw e; } finally { busy = false; } if (!on) await next(); return; }
        /* loading (a reload, a navigation): give it time — only a player that stays without a song for ~10 s gets another */
        if (!there) { if (++miss >= 5) await failed(); return; } miss = 0;
        if (st.wait) { applied = -1; return; }
        /* YouTube's autoplay put another video on: what follows is ours to say, never YouTube's */
        if (other) { await next(); return; }
        /* a song that does not move (see failed): an error seen twice, or ~24 s in the same place */
        const moves = st.t > .5 && Math.abs(st.t - lastT) > .2; lastT = st.t;
        if (moves) { still = 0; dead = st.local ? Math.min(dead, 2) : 0; if (silent.length && !st.local) { for (const id of silent) if (id !== S.track.id) blocked.add(id); silent = []; } }   // another one sounds, so the network is there: it was those songs
        else if (st.state !== 2 && st.state !== 0 && (still += st.err ? 6 : 1) >= 12) { await failed(true); return; }
        /* a song put on by its id comes with no artist or length: the player says them */
        const t = S.track; if ((!t.author && st.author) || (!t.dur && st.d > 0) || (!t.title && st.title)) { t.author = t.author || st.author || ''; t.dur = t.dur || Math.round(st.d || 0); t.title = t.title || st.title || ''; save(); }
        ahead();
        if (moves) { pos = { t: Number(st.t) || 0, d: Number(st.d) || 0, at: Date.now() }; prepare(); }
        if (st.state === 0 || (st.d > 0 && st.t >= st.d - .6)) { if (!quiet()) await next(); return; }
        if (st.state === 2 && !paused) await P.play();
        await loud();
      } catch (e) { /* the player went away: the next look starts it again */ } finally { ticking = false; }
    }

    /* ── one order, from the page, djctl or a chat ── */
    async function command(cmd, q, b = {}) {
      q = String(q || '').trim().slice(0, 160);
      if (cmd === 'next') return next();
      if (cmd === 'prev') return prev();
      if (cmd === 'play' && q) return playQuery(q);
      if (cmd === 'replay' && q) { const h = [...S.history].reverse().find(x => x.id === q); return h ? playId(h.id, h.title, h.author, 'otra vez, desde el historial') : { ok: false, error: 'Esa ya no está en su historial.' }; }
      if (cmd === 'queue' && q) { S.queue.push(queued(q)); save(); return { ok: true, queue: S.queue }; }
      if (cmd === 'vibe' && q) { const st = await vibeStation(q); if (!st) return { ok: false, error: `No encontré música de «${q}».` }; S.queue = []; S.list = st; pickOn(); return next(true); }
      if (cmd === 'like' || cmd === 'unlike') { const id = q || (S.track && S.track.id) || ''; return id ? like(id, cmd === 'like') : { ok: false, error: 'No está sonando nada.' }; }   // the song that plays, or an id
      if (cmd === 'likes') return { ok: true, likes: L.likes.slice(0, 50).map(x => ({ id: x.id, title: x.title })), total: L.likes.length };
      if (cmd === 'mine') return playList('mine', /^(shuffle|aleatori|mezcl)/i.test(q), '');
      if (cmd === 'playlist') { const op = String(b.op || '').toLowerCase(), name = q;
        if (op === 'list' || !op) return { ok: true, playlists: L.playlists.map(p => ({ name: p.name, songs: p.songs.length })) };
        if (op === 'play' || op === 'shuffle') return playList(name, op === 'shuffle', '');
        if (op === 'new' || op === 'create') return playlist('create', { name });
        if (op === 'add') { if (!S.track) return { ok: false, error: 'No está sonando nada.' }; const p = findList(name); return p ? playlist('add', { pid: p.id, id: S.track.id }) : { ok: false, error: `No tienes una playlist «${name}».` }; }
        return { ok: false, bad: true, error: 'playlist: list · play "<nombre>" · shuffle "<nombre>" · new "<nombre>" · add "<nombre>"' }; }
      if (cmd === 'stop') { turn(false); await P.pause().catch(() => {}); return { ok: true }; }
      if (cmd === 'start') { asked = true; dead = 0; turn(true); tick(); return { ok: true }; }
      return { ok: false, bad: true, error: 'cmd: next · prev · play <q> · queue <q> · vibe <q> · stop · start · like · unlike · likes · mine · playlist' };
    }
    function turn(on) { S.on = !!on; save(); }
    async function seek(t) {
      t = Number(t); if (!Number.isFinite(t) || t < 0) return { ok: false, bad: true, error: 'Ese momento no existe.' };
      if (!S.track) return { ok: false, error: 'No está sonando nada.' };
      let ok = false; try { ok = await P.seek(t); } catch (e) {}
      if (!ok) return { ok: false, error: 'No pude moverla.' };
      pos = { t, d: pos.d, at: Date.now() }; return { ok: true, t };
    }
    function enqueue(b) {
      const id = String(b.id || ''); if (!VID.test(id)) return NOT_A_VIDEO;
      if (S.queue.length >= MAX_QUEUE) return { ok: false, error: `La cola ya tiene ${MAX_QUEUE} canciones.` };
      const k = known(id) || {}; S.queue.push(queued({ id, title: cleanTitle(k.title || b.title), author: cleanBy(b.author || k.author) })); save(); return { ok: true, n: S.queue.length };
    }
    async function api(method, path, query = {}, b = {}) {
      const answer = r => ({ code: r.bad ? 400 : 200, json: r }); b = b && typeof b === 'object' ? b : {};
      if (method === 'GET' || method === 'HEAD') {
        if (path === '/api/dj') return answer(summary());
        if (path === '/api/dj/library') return answer(library());
        if (path === '/api/dj/feed') { try { return answer(await feedPage(Math.max(0, Math.min(200, Number(query.page) | 0)), query.fresh === '1')); } catch (e) { return answer({ ok: false, error: 'YouTube no contestó.', items: [] }); } }
        return null;
      }
      if (path === '/api/dj') return answer(await command(String(b.cmd || ''), b.q, b));
      if (path === '/api/dj/listen') { heard = Date.now(); vol = Math.max(0, Math.min(100, Number(b.vol) || 0)); loud().catch(() => {}); return answer({ ok: true }); }
      if (path === '/api/dj/seek') return answer(await seek(b.t));
      if (path === '/api/dj/like') return answer(like(b.id, b.on !== false, b.title));
      if (path === '/api/dj/dislike') return answer(await dislike(b.id, b.on !== false, b.title));
      if (path === '/api/dj/radio') return answer(await radio(b.id, b.title));
      if (path === '/api/dj/playlist') return answer(playlist(String(b.op || ''), b));
      if (path === '/api/dj/find') return answer(await find(b.q, b.from));
      if (path === '/api/dj/queue') return answer(enqueue(b));
      if (path === '/api/dj/queue/edit') return answer(await editQueue(String(b.op || ''), b));
      if (path === '/api/dj/play') {
        if (b.mine || b.pid != null) return answer(await playList(b.mine ? 'mine' : String(b.pid), !!b.shuffle, VID.test(String(b.from || '')) ? String(b.from) : ''));
        if (b.id == null) return answer({ ok: false, bad: true, error: 'play: { id } · { pid, shuffle, from } · { mine: true, shuffle, from }' });
        const id = String(b.id), k = known(id) || {}; return answer(VID.test(id) ? await playId(id, cleanTitle(k.title || b.title), cleanBy(k.author || b.author), 'la elegiste tú') : NOT_A_VIDEO); }
      return null;
    }

    say(); P.mine(own().map(x => x.id));
    return { api, command, summary, library, tick, next, prev, turn, save, state: S, ended: () => (S.on && !busy ? next() : BUSY), gone: () => { heard = 0; return tick(); } };
  };
});
