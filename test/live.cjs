/* THE REAL YOUTUBE, read only (about 20 s, nothing sounds): does it still answer the way core/youtube.js reads it, and does what follows a song
   stay with that song? Not part of `npm test`, which never touches the network. Run it when a search or a radio comes out empty:

     npm run live                 VERBOSE=1 npm run live   prints the songs that followed */
'use strict';
const { check, report } = require('./report.cjs'), brain = require('../core/brain.js'), youtube = require('../core/youtube.js');
const http = async (url, o = {}) => { const r = await fetch(url, { ...o, signal: AbortSignal.timeout(15000) }); return { status: r.status, text: await r.text() }; };
const wait = ms => new Promise(r => setTimeout(r, ms));
const about = (l, re) => l.filter(x => re.test(x.title + ' ' + (x.author || ''))).length;

/* the brain with a player that says every song is on */
function start(first = 'rock') {
  let v = null; const files = {};
  const player = { ready: async () => true, has: () => false, mine() {}, soon: async () => true, load: async s => { v = { id: s.id, at: Date.now() }; return true; }, look: async () => v && { there: true, id: v.id, title: '', author: '', state: 1, t: (Date.now() - v.at) / 1000 + 1, d: 200, err: false },
    play: async () => {}, pause: async () => {}, seek: async () => true, volume: async () => {} };
  return brain({ http, wait, read: n => files[n] || '', write: (n, x) => { files[n] = x; }, player }, { listenMs: 0, first, hl: 'en', gl: 'US' });
}
const ask = async (dj, path, b) => (await dj.api('POST', path, {}, b)).json;

/* who usually sounds around Nirvana */
const AROUND = /nirvana|foo fighters|pearl jam|alice in chains|soundgarden|stone temple|radiohead|green day|smashing pumpkins|red hot chili|audioslave|offspring|rage against|cranberries|system of a down|linkin park|weezer|blink|metallica|blur|hole|bush/i;
report('the real YouTube', [
  ['what follows a song', async () => {
    const dj = start(), r = await ask(dj, '/api/dj/play', { id: 'PbgKEjNBHqM', title: 'Nirvana - In Bloom (Official Music Video)', author: 'Nirvana' }); check('it plays the one that was picked', r.ok, true);
    const l = []; for (let i = 0; i < 80; i++) { for (let k = 0; k < 40 && !dj.library().list.length; k++) await wait(250); const n = await dj.next(); if (!n.ok) break; l.push(dj.state.track); }
    if (process.env.VERBOSE) console.log(l.map((x, i) => `    ${i + 1}. ${x.title} — ${x.author}`).join('\n'));
    check('80 songs after «In Bloom»', l.length, 80); check('…none twice', new Set(l.map(x => x.id)).size, l.length);
    check('…and at least half are by the bands around it', about(l, AROUND) >= 40 || about(l, AROUND), true);
    check('no reggaeton among them', about(l, /el alfa|bad bunny|daddy yankee|ozuna|anuel|karol g|farruko|j ?balvin|maluma|arc[aá]ngel|dembow|reggaet/i), 0);
  }],
  ['the search', async () => {
    const dj = start(); let r = await ask(dj, '/api/dj/find', { q: 'nirvana' }), l = r.items || []; for (let n = 0; n < 6 && r.more; n++) { r = await ask(dj, '/api/dj/find', { q: 'nirvana', from: l.length }); l = l.concat(r.items || []); }
    check('«nirvana» finds more than 150 songs', l.length > 150 || l.length, true); check('…none twice', new Set(l.map(x => x.id)).size, l.length); check('…and of the first 100, at least 90 are theirs', about(l.slice(0, 100), /nirvana/i) >= 90, true);
    r = await ask(start(), '/api/dj/find', { q: 'radio ga ga' }); check('«radio ga ga» finds Queen', about((r.items || []).slice(0, 5), /queen/i) > 0, true);
  }],
  ['each reading on its own', async () => {
    for (const [hl, gl, style] of [['es', 'MX', 'rock en español'], ['en', 'US', '90s rock']]) { const Y = youtube({ http, hl, gl });
      const [radio, artist, list, page, mix] = await Promise.all([Y.radio('PbgKEjNBHqM'), Y.artist('nirvana'), Y.style(style), Y.results('nirvana'), Y.mix('PbgKEjNBHqM').catch(e => e.message)]);
      check(`${hl}: a station, an artist, a style, youtube.com's page`, [radio.length >= 30, (artist || {}).name, list.length >= 10, page.length >= 10], [true, 'Nirvana', true, true]);
      console.log(`  ${hl}-${gl}: station ${radio.length} · style ${list.length} · youtube.com ${page.length} · its mix ${Array.isArray(mix) ? mix.length : mix}`); }
  }],
]);
