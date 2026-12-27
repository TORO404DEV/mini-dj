/* Mini DJ's tests — THE SCENES: what a person does and what must sound, on whatever DJ is put behind them (see world.js).

     scenes(W, start, check, { stream })   → [[name, async () => …], …]
       start(state, library, disk) → D, a DJ switched on with a page that listens:
         D.ask(path, body)   what the page asks (GET, or POST with a body) → its answer
         D.heard             the songs that sounded, in order · D.shown  every one it put on («id», or «id@40» from second 40)
         D.now()             { id, t } of the one that is on, or null
         D.again()           the DJ's process starts again (what it wrote is there) · D.close()  its player goes away
         D.intrude(id)       YouTube puts another video on by itself (stream only)
       stream  true: the songs come from the network while they sound (the desktop); false: each one is on the disk before (the phone) */
(function (root, make) {
  if (typeof module === 'object' && module.exports) module.exports = make(); else root.DjScenes = make();
})(typeof globalThis === 'object' ? globalThis : this, function () {
  'use strict';
  return function scenes(W, start, check, { stream }) {
    const { clock, net, vid, num, song, range, FEW, LEN } = W, run = clock.run, parts = [], part = (name, f) => parts.push([name, f]);
    const FAR = 120;   // what is like the songs that are like it
    const far = (l, c) => Math.max(0, ...l.map(id => (Number.isFinite(num(id)) ? Math.abs(num(id) - c) : 9999)));
    /* a state of version 2.2: a style saved long ago, that has nothing to do with what is picked now */
    const OLD = { on: true, vibe: 'martillazos del año, éxitos pop y reggaeton', queue: [], history: [], track: null, list: null };
    let D, l, r; const lib = () => D.ask('/api/dj/library'), play = s => D.ask('/api/dj/play', { id: s.id, title: s.title, author: s.author }), cmd = (c, q) => D.ask('/api/dj', { cmd: c, q });
    const begin = async (...a) => { D = await start(...a); };
    const songs = async n => { const from = D.heard.length; for (let i = 0; i < n * 40 && D.heard.length < from + n; i++) await run(5); return D.heard.slice(from); };
    const at = () => (D.now() || {}).id;

    part('what follows a song', async () => {
      await begin(OLD); await play(song(1000)); l = await songs(120);
      check('a song is put on and 120 sound: none goes away from it', { sound: l.length, far: far(l, 1000) }, { sound: 120, far: Math.min(FAR, far(l, 1000)) });
      check('none comes again within 60', l.some((x, i) => l.slice(Math.max(0, i - 60), i).includes(x)), false);
      check('never three in a row by the same artist', l.some((x, i) => i > 1 && num(x) >> 3 === num(l[i - 1]) >> 3 && num(x) >> 3 === num(l[i - 2]) >> 3), false);
      r = await lib(); check('the queue says whose radio it is and what comes', [r.list_radio, r.list_name, r.list.length >= 8], [true, 'Radio · Tune 1000', true]);
      await begin(OLD); await play(FEW[0]); l = await songs(20); check('one with only five like it: those again, never anything else', [l.length, l.every(x => FEW.some(f => f.id === x))], [20, true]);
    });
    part('the queue and the playlists', async () => {
      await begin(OLD); await play(song(1000)); await songs(2); await D.ask('/api/dj/queue', song(3000)); await D.ask('/api/dj/queue', song(3100)); l = await songs(6);
      check('the queue sounds first, then the radio goes on', [l.slice(0, 2), far(l.slice(2), 1000) <= FAR], [[vid(3000), vid(3100)], true]);
      await begin(OLD, { likes: [], playlists: [{ id: 'p1', name: 'Mine', songs: [2000, 2500, 2001].map(song) }] }); await D.ask('/api/dj/play', { pid: 'p1' }); l = await songs(16);
      check('a playlist sounds in order', l.slice(0, 3), [vid(2000), vid(2500), vid(2001)]); check('and songs like those come after it', Math.max(...l.slice(3).map(x => Math.min(far([x], 2000), far([x], 2500)))) <= FAR, true);
      r = await D.ask('/api/dj/play', { pid: 'p1', from: vid(2500) }); l = await songs(1); check('from the song that is tapped', [r.ok, D.now().id], [true, vid(2500)]);
    });
    part('leaving a playlist, and a DJ that is off', async () => {
      await begin(OLD, { likes: [], playlists: [{ id: 'p1', name: 'Mine', songs: [2000, 2500, 3900].map(song) }] }); await D.ask('/api/dj/play', { pid: 'p1' }); await songs(1); await D.ask('/api/dj/queue/edit', { op: 'list_stop' }); await run(4); r = await lib();
      check('a playlist that is left says what follows at once: songs like the one that sounds', [r.list_name, r.list.length >= 8], ['Radio · Tune 2000', true]); l = await songs(5); check('and that sounds', far(l, 2000) <= FAR, true);
      await begin({ ...OLD, on: false, track: { ...song(1000), me: true }, list: { pid: 'radio', radio: true, name: 'Radio · Tune 1000', of: 'a «Tune 1000»', core: [vid(1000)], g: 0, items: [song(1000)], i: 1 } }); await lib(); await run(4); r = await lib(); check('off, the player says what comes too, and nothing sounds', [r.now.on, r.list.length >= 8, D.shown.length], [false, true, 0]);
      await play(song(1500)); l = await songs(1); check('a song that is picked turns it on', [(await D.ask('/api/dj')).on, l[0]], [true, vid(1500)]);
    });
    part('the search', async () => {
      const search = async q => { let got = [], a; do { a = await D.ask('/api/dj/find', { q, from: got.length }); if (!a.ok) return a; got = got.concat(a.items); } while (a.more && a.items.length && got.length < 700); return got; };
      await begin(OLD); l = await search('nirvana');
      check('«nirvana» gives far more than a page, none twice, no mixes', { many: l.length > 150, twice: l.length - new Set(l.map(x => x.id)).size, mixes: l.filter(x => /mix|greatest/i.test(x.title)).length }, { many: true, twice: 0, mixes: 0 });
      check('first what YouTube puts first', (l[0] || {}).title, 'Nirvana - Song 0 (Official Music Video)'); check('the same song is not there again under another upload', l.filter(x => /Song 5( \(Official Music Video\))?$/.test(x.title)).length, 1);
      l = await search('radio ga ga'); check('«radio ga ga» is a song, not a radio', (l[0] || {}).title, 'Queen - Radio Ga Ga (Official Video)');
      await begin(OLD); net.music = false; l = await search('nirvana'); check('without YouTube Music, youtube.com\'s page', l.length, 18);
      await begin(OLD); net.music = net.youtube = false; r = await D.ask('/api/dj/find', { q: 'nirvana' }); check('without a network it says so, it does not say there is nothing', [r.ok, !!r.error], [false, true]);
      r = await cmd('play', 'nirvana'); check('and so does an order', [r.ok, /No encontré/.test(r.error)], [false, false]);
      net.music = net.youtube = true; l = await search('nirvana'); check('and the next time it searches', l.length > 150, true);
    });
    part('asked for by name', async () => {
      await begin(OLD); r = await cmd('play', 'tune 1500'); l = await songs(5); check('«play tune 1500»: that one and those like it', [r.track && r.track.id, far(l, 1500) <= FAR], [vid(1500), true]);
      r = await cmd('vibe', 'rock'); l = (await songs(40)).slice(1); check('a style that is asked for: that style all the time', l.every(x => num(x) >= 2000 - FAR && num(x) <= 2030 + FAR), true);
      r = await cmd('play', 'qwertyuiop'); check('what does not exist is said', [r.ok, r.error, 'none' in r], [false, 'No encontré «qwertyuiop» como canción (sin mixes ni recopilaciones).', false]);
    });
    part('without YouTube', async () => {
      await begin(OLD); net.music = false; await play(song(1000)); l = await songs(30); check('without YouTube Music it goes on with YouTube\'s «Mix»', far(l, 1000) <= FAR, true);
      const mine = range(700, 706, song); await begin(OLD, { likes: mine }, mine.map(x => x.id)); await play(song(1000)); await run(30); net.music = net.youtube = false; await songs(stream ? 1 : 2); l = await songs(3);
      check('without a network their liked songs sound, not the silence', [l.length, new Set(l).size, l.every(x => mine.some(m => m.id === x))], [3, 3, true]); r = await lib(); check('what never sounded is not in the history', r.history.filter(x => !D.heard.includes(x.id)).length, 0);
      net.music = net.youtube = true; l = (await songs(8)).slice(2); check('and when it comes back, so does the radio', far(l, 1000) <= FAR, true);
      await begin({ ...OLD }); net.music = net.youtube = false; await run(200); check('a first start without a network: nothing to play…', D.heard.length, 0); const asked = net.asked; await run(200); check('…and it does not ask every moment', net.asked - asked < 60, true);
      net.music = net.youtube = true; l = await songs(3); check('it plays as soon as there is one', l.length, 3);
    });
    part('those that cannot be played here', async () => {
      await begin(OLD); await play(song(1000)); await run(5); r = await lib(); const [a, b, c] = r.list.map(x => x.id), t0 = clock.now(); if (stream) { net.dead.add(a); net.stuck.add(b); l = await songs(1);
        check('a blocked one is skipped (and one that never starts)', [l[0], clock.now() - t0 < (LEN + 75) * 1000], [c, true]); r = await D.ask('/api/dj'); check('and it says so', /no se puede reproducir aquí/.test(r.note), true); }
      else { net.dead.add(b); l = await songs(2); check('a blocked one is known before its turn: no silence for it', [l, clock.now() - t0 < (2 * LEN + 15) * 1000], [[a, c], true]); }
      await run(5); await play(song(1000)); await run(5); r = await lib(); check('and it is not offered again', r.list.some(x => x.id === (stream ? a : b)), false);
      await begin(OLD); net.dead.add(vid(1000)); await play(song(1000)); l = await songs(2); check('one that is picked and cannot be played: the next one like it', [l.includes(vid(1000)), far(l, 1000) <= FAR, l.length], [false, true, 2]);
      if (!stream) return;
      await begin(OLD); await play(song(1000)); net.cut = 40; await run(60); net.cut = 0; const cut = D.shown.length; D.freeze(40); await run(40);
      check('one that stops halfway comes back where it was', [D.shown.length - cut, Math.abs(parseInt((D.shown[D.shown.length - 1] || '').split('@')[1], 10) - 40) <= 2, D.now().id, D.now().t > 41], [1, true, vid(1000), true]);
      net.cut = 60; await run(120); check('and if it stops again in the same place, another one', at() !== vid(1000), true);
    });
    part('started again, its player closed', async () => {
      await begin(OLD); await play(song(1000)); await songs(3); r = await lib(); const next1 = (r.list[0] || {}).id; await run(20); let cur = at(); const n = D.shown.length; D.again();
      await run(20); if (stream) check('started again, the song is not cut', [at(), D.shown.length], [cur, n]); else check('started again, the song that was on is on', at(), cur); l = await songs(3); check('and the same radio goes on', [l[0], far(l, 1000) <= FAR], [next1, true]);
      await cmd('stop'); cur = (await D.ask('/api/dj')).id; D.close(); D.again(); await run(10); await cmd('start'); await run(30);
      check('▶ with its player closed: the song the player shows', at(), cur); if (!stream) return; D.intrude('AUTOPLAYxxx'); await run(20); check('what YouTube puts on by itself does not stay', far([at()], 1000) <= FAR, true);
    });
    part('⏮, 👎 and taking one out', async () => {
      await begin(OLD); await play(song(1000)); l = await songs(4); await cmd('prev'); await run(5); check('⏮ goes back to the one before', at(), l[2]); await cmd('next'); await run(5); check('and ⏭ goes on where it was', at(), l[3]);
      await play(song(2500)); await run(5); await cmd('prev'); l = await songs(6); check('⏮ to one of before brings its radio with it', far(l, 1000) <= FAR, true);
      await begin(OLD); await play(song(1000)); await songs(1); const cur = at(); await D.ask('/api/dj/dislike', { id: cur, title: 'x' }); await run(5); check('👎 goes to another one', at() !== cur, true); r = await lib(); const gone = (r.list[2] || {}).id; await D.ask('/api/dj/queue/edit', { op: 'list_skip', id: gone });
      l = await songs(90); check('neither that one nor the one taken out of the radio comes back', [l.includes(cur), l.includes(gone)], [false, false]);
      await play(song(1001)); await run(5); r = await lib(); check('nor is the disliked one in a new radio', [r.list.length >= 8, r.list.some(x => x.id === cur)], [true, false]);
    });
    part('what it learns', async () => {
      await begin({ ...OLD, history: [{ ...song(500), me: true }, ...range(3500, 3520, song)] }, { likes: [song(520)] }); r = await D.ask('/api/dj/feed?page=0'); check('«For you» comes from what was chosen, not from what the DJ put on', [r.items.length, r.items.every(x => num(x.id) < 1500)], [20, true]);
      await begin(OLD, { likes: [song(300), song(310)] }); l = await songs(5); check('switched on with nothing chosen: songs like the liked ones, never a style nobody asked for', far(l, 305) <= FAR, true);
    });
    part('what version 2.2 left', async () => {
      await begin({ ...OLD, track: { ...song(1000), chosen: true }, list: { pid: 'radio:' + vid(1000), name: 'Radio · Tune 1000', radio: true, shuffle: false, i: 5, items: range(1000, 1050, song) } }); l = await songs(60);
      check('a radio saved by 2.2 goes on about the same', [l.length, far(l, 1025) <= FAR], [60, true]); r = await D.ask('/api/dj'); check('and the old style is gone', r.vibe, '');
      await begin({ ...OLD, track: { ...song(1000), chosen: true }, history: [{ ...song(990), chosen: true }] }, { likes: [song(3000)] }); l = await songs(6); check('and what a person chose then is still theirs: songs like it, not like the others', far(l, 1000) <= FAR, true);
    });
    part('the player\'s orders', async () => {
      await begin(OLD); check('a video that is none is refused', (await D.ask('/api/dj/play', { id: 'no' })).error, 'Ese no es un vídeo de YouTube.'); await play(song(1000)); await run(10); await D.ask('/api/dj/seek', { t: 70 }); await run(6);
      check('the bar moves the song', [D.now().id, D.now().t >= 70 && D.now().t < 80], [vid(1000), true]); r = await D.ask('/api/dj'); check('and the page hears where it is', r.pos.t >= 70, true);
      await cmd('stop'); r = D.now().t; await run(20); check('paused, it stays there', [D.now().id, D.now().t - r < 1], [vid(1000), true]); await cmd('start'); await run(5); check('and goes on from there', [D.now().id, D.now().t > r], [vid(1000), true]);
      l = []; for (const ms of [40, 250, 700]) { clock.later(() => { cmd('stop'); }, ms); await play(song(1500 + ms)); await run(9); l.push([(await D.ask('/api/dj')).on, D.now().id, D.now().t < 3]); }
      check('paused while a song loads: it does not start by itself', l, [1540, 1750, 2200].map(n => [false, vid(n), true]));
      await cmd('start'); await run(5); check('and ▶ starts it', [D.now().id, D.now().t > 2], [vid(2200), true]); await play(song(1000)); await run(6);
      r = await D.ask('/api/dj/like', { id: vid(1000), title: 'x' }); r = await D.ask('/api/dj/playlist', { op: 'create', name: 'New' }); await D.ask('/api/dj/playlist', { op: 'add', pid: r.playlist.id, id: vid(1001), title: 'Artist 125 - Tune 1001' }); D.again(); await run(6); r = await lib();
      check('liked songs and playlists are there after a restart', [r.likes.map(x => x.id), r.playlists.map(p => [p.name, p.songs.map(x => x.id)])], [[vid(1001), vid(1000)], [['New', [vid(1001)]]]]);
      await D.ask('/api/dj/radio', { id: at() }).then(x => { r = x; }); check('📻 says how many songs it found', [r.ok, r.n >= 30], [true, true]);
      if (!stream) { await run(20); r = await lib(); check('the next one is on the disk before its turn', D.disk.has(r.list[0].id), true);
        let moves = 0; for (let ms = 5; ms < 2000; ms += 10) { clock.later(() => { cmd('stop'); }, ms); await run(2.6); const t = at() + D.now().t; await run(2); if (at() + D.now().t !== t) moves++; await cmd('start'); await run(1); } check('paused at any moment, it stays paused', moves, 0); }
    });
    return parts;
  };
});
