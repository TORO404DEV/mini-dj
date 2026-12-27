/* Mini DJ — YOUTUBE, READ WITHOUT AN ACCOUNT. What the DJ follows and where a search finds its songs: YouTube Music first, youtube.com
   beside it. Why YouTube Music: the «related» column a visitor gets on youtube.com is hour-long mixes now, and the second page of its
   search is live streams and repeats; YouTube Music has only music: a song's own station (its «radio»), an artist's whole list by plays,
   searches that go on. Its ids are YouTube's, so whatever it names can be played.

   Part of the core (see brain.js): plain JavaScript, no Node, no browser. The network is given to it.

     const Y = youtube({ http, hl, gl })      http(url, { method, headers, body }) → { status, text }   (it throws when there is no answer)
     await Y.radio(id)                 ~50 songs like that one, the closest first (the song itself left out)
     for await (const page of Y.songs(q))      a search, page after page (20 each): the records
     for await (const page of Y.videos(q))     …and the videos (official ones, live, lyrics, covers)
     await Y.artist(q)                 { id, name } when what was written is an artist, else null
     for await (const page of Y.artistSongs(id))   ALL the artist's songs, the most played first (100, then 50 a page)
     await Y.style(q)                  the songs of the playlist that fits a style best («rock en español 90s»)
     await Y.results(q)                youtube.com's own first page for a search, as YouTube ranks it
     await Y.mix(id)                   youtube.com's own «Mix» of a song (~25)

   A song: { id, title: 'Artist - Song', author: 'Artist', dur (seconds), official }. official = published by its record company (the audio or
   the video); false = uploaded by anybody (a lyrics video, a cover, an AMV). Podcasts never come. Everything throws when YouTube does not
   answer: the caller decides. This is the private API YouTube Music's own web page calls (youtubei); if YouTube changes it, `results` and
   `mix` are still there. `npm run live` reads the real thing and says whether it all still comes as this file expects. */
(function (root, make) {
  if (typeof module === 'object' && module.exports) module.exports = make(); else root.MiniDJYouTube = make();
})(typeof globalThis === 'object' ? globalThis : this, function () {
  'use strict';
  const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';
  const ID = /^[A-Za-z0-9_-]{11}$/;
  const text = t => (t ? t.simpleText || (t.runs || []).map(r => r.text).join('') || t.content || '' : '');
  const clean = s => String(s || '').replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim();
  const fold = s => clean(s).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  const secs = s => { const p = String(s || '').trim().split(':').map(Number); return p.some(n => !Number.isFinite(n)) ? 0 : p.reduce((a, n) => a * 60 + n, 0); };

  /* every `key` inside an answer, wherever its layout put it («counterpart» is the same song again as audio or as video) */
  function each(o, key, fn, d = 0) {
    if (!o || typeof o !== 'object' || d > 60) return;
    if (Array.isArray(o)) { for (const x of o) each(x, key, fn, d + 1); return; }
    for (const k in o) { if (k === key) fn(o[k]); else if (k !== 'counterpart') each(o[k], key, fn, d + 1); }
  }
  const typeOf = o => (JSON.stringify(o).match(/"musicVideoType":"MUSIC_VIDEO_TYPE_(\w+)"/) || [])[1] || '';
  /* the artist goes in the title, as YouTube's own videos write it («Nirvana - In Bloom»): every list of the DJ reads it from there */
  function song(id, name, by, dur, type) {
    name = clean(name).slice(0, 200); by = clean(by).slice(0, 80);
    if (!ID.test(id || '') || !name || /PODCAST/.test(type)) return null;
    const official = /ATV|OMV|OFFICIAL/.test(type), one = fold(by).split(/,| y | & | x /)[0], t = fold(name);
    const named = !one || t.startsWith(one) || (t.includes(one) && /\s[-–—|]\s|\/\//.test(name));
    return { id, title: official && !named ? `${by} - ${name}` : name, author: by, dur, official };
  }
  /* the rows of a search or a playlist: the song, «artist • album • 3:44» (or its length in a column of its own) */
  function rows(j) {
    const out = [];
    each(j, 'musicResponsiveListItemRenderer', r => {
      if (/GREY/.test(r.musicItemRendererDisplayPolicy || '')) return;   // shown in grey: it cannot be played here
      const col = (r.flexColumns || []).map(c => text((c.musicResponsiveListItemFlexColumnRenderer || {}).text)), fix = (r.fixedColumns || []).map(c => text((c.musicResponsiveListItemFixedColumnRenderer || {}).text));
      const parts = (col[1] || '').split(' • '), d = [...parts, ...fix].reverse().find(x => /^\s*\d{1,2}(:\d{2}){1,2}\s*$/.test(x));
      const s = song((r.playlistItemData || {}).videoId, col[0], parts[0], secs(d), typeOf(r)); if (s) out.push(s);
    });
    return out;
  }
  const nextOf = j => { const s = JSON.stringify(j); return (s.match(/"nextContinuationData":\{"continuation":"([^"]+)"/) || s.match(/"continuationCommand":\{"token":"([^"]+)"/) || [])[1] || ''; };

  /* the videos a youtube.com page lists, read from its ytInitialData: a «Mix»'s panel first (playlistPanelVideoRenderer), then a search's
     results or the related column, in its old layout or the newer one (lockupViewModel) */
  function listOf(html) {
    const a = html.indexOf('{', html.indexOf('var ytInitialData')), b = html.indexOf('</script>', a);
    if (html.indexOf('var ytInitialData') < 0 || a < 0 || b < 0) throw new Error('YouTube no contestó como esperaba.');
    const data = JSON.parse(html.slice(a, html.lastIndexOf('}', b) + 1)), out = [], seen = new Set();
    const push = (id, title, author, d) => { if (!ID.test(id || '') || seen.has(id)) return; seen.add(id); out.push({ id, title: clean(title).slice(0, 200), author: clean(author).slice(0, 80), dur: secs(d) }); };
    each(data, 'playlistPanelVideoRenderer', v => push(v.videoId, text(v.title), text(v.shortBylineText || v.longBylineText), text(v.lengthText)));
    (function walk(o, d) {
      if (!o || typeof o !== 'object' || d > 60 || out.length >= 80) return;
      if (Array.isArray(o)) { for (const x of o) walk(x, d + 1); return; }
      const v = o.videoRenderer || o.compactVideoRenderer; if (v) { push(v.videoId, text(v.title), text(v.ownerText || v.longBylineText || v.shortBylineText), text(v.lengthText)); return; }
      if (o.lockupViewModel) { const l = o.lockupViewModel; if (l.contentType && !/VIDEO/.test(l.contentType)) return;
        const md = (l.metadata && l.metadata.lockupMetadataViewModel) || {}, line = ((md.metadata && md.metadata.contentMetadataViewModel) || {}).metadataRows || [];
        const part = ((line[0] || {}).metadataParts || [])[0] || {}, len = JSON.stringify(l.contentImage || {}).match(/"text":"(\d{1,2}(?::\d{2}){1,2})"/);
        push(l.contentId, text(md.title), text(part.text), len ? len[1] : ''); return; }
      for (const k in o) walk(o[k], d + 1);
    })(data, 0);
    return out;
  }

  /* the filters of YouTube Music's search («Songs», «Videos», «Featured playlists», «Community playlists»), as its page sends them */
  const ONLY = { songs: 'EgWKAQIIAWoMEA4QChADEAQQCRAF', videos: 'EgWKAQIQAWoMEA4QChADEAQQCRAF', lists: ['EgeKAQQoADgBagwQDhAKEAMQBBAJEAU%3D', 'EgeKAQQoAEABagwQDhAKEAMQBBAJEAU%3D'] };
  /* a style's words: «viejito» and «viejo» are one word here */
  const stem = w => { const s = w.replace(/(it)?[oa]s?$/, ''); return s.length >= 4 ? s : w.slice(0, 5); };
  const heardBy = s => { const m = /([\d.,]+)\s*(K|M|B)?\s*(?:de )?(?:visualizaciones|reproducciones|vistas|views|plays)/i.exec(s);
    return m ? parseFloat(m[1].replace(/[.,](?=\d{3}(?!\d))/g, '').replace(',', '.')) * ({ K: 1e3, M: 1e6, B: 1e9 }[String(m[2] || '').toUpperCase()] || 1) : 0; };

  return function youtube({ http, hl = 'es', gl = 'MX' }) {
    /* read in one of two languages (the names are the same in all of them; what changes is «plays»), always for the listener's country */
    const lang = /^es/i.test(hl) ? 'es' : 'en', ask = `${lang}-${gl},${lang};q=0.9${lang === 'es' ? ',en;q=0.8' : ''}`, COOKIE = 'CONSENT=YES+cb; SOCS=CAI';
    async function call(ep, body, next = '') {
      const day = new Date().toISOString().slice(0, 10).replace(/-/g, ''), c = next ? `&ctoken=${encodeURIComponent(next)}&continuation=${encodeURIComponent(next)}&type=next` : '';
      const r = await http(`https://music.youtube.com/youtubei/v1/${ep}?prettyPrint=false${c}`, { method: 'POST',
        headers: { 'User-Agent': UA, 'Content-Type': 'application/json', Origin: 'https://music.youtube.com', 'Accept-Language': ask, Cookie: COOKIE },
        body: JSON.stringify({ context: { client: { clientName: 'WEB_REMIX', clientVersion: `1.${day}.01.00`, hl: lang, gl } }, ...body }) });
      if (r.status !== 200) throw new Error('YouTube Music contestó ' + r.status);
      return JSON.parse(r.text);
    }
    async function page(url) {
      const r = await http(`${url}&hl=${lang}&gl=${encodeURIComponent(gl)}`, { headers: { 'User-Agent': UA, 'Accept-Language': ask, Cookie: COOKIE } });
      return listOf(r.text);
    }
    async function* pages(ep, body) {
      let j = await call(ep, body);
      for (let n = 0; n < 40; n++) { const got = rows(j); if (!got.length) return; yield got; const c = nextOf(j); if (!c) return; j = await call(ep, {}, c); }
    }
    async function radio(id) {
      const j = await call('next', { videoId: id, playlistId: 'RDAMVM' + id, params: 'wAEB', enablePersistentPlaylistPanel: true, tunerSettingValue: 'AUTOMIX_SETTING_NORMAL' }), out = [];
      each(j, 'playlistPanelVideoRenderer', v => { const s = song(v.videoId, text(v.title), text(v.longBylineText || v.shortBylineText).split(' • ')[0], secs(text(v.lengthText)), typeOf(v)); if (s && s.id !== id && !out.some(x => x.id === s.id)) out.push(s); });
      return out;
    }
    /* an artist is what was written when YouTube Music's own best answer to it is one (the card at the top of its search) */
    async function artist(q) {
      let hit = null;
      each(await call('search', { query: q }), 'musicCardShelfRenderer', c => { const b = ((((c.title || {}).runs || [])[0] || {}).navigationEndpoint || {}).browseEndpoint;
        if (!hit && b && /MUSIC_PAGE_TYPE_ARTIST/.test(JSON.stringify(b))) hit = { id: b.browseId, name: text(c.title) }; });
      return hit;
    }
    async function* artistSongs(id) {
      let shelf = null; each(await call('browse', { browseId: id }), 'musicShelfRenderer', s => { shelf = shelf || s; }); if (!shelf) return;
      const all = (JSON.stringify([shelf.bottomEndpoint, shelf.title]).match(/"browseId":"(VL[^"]+)"/) || [])[1];
      if (all) yield* pages('browse', { browseId: all }); else yield rows(shelf);
    }
    /* a style is a playlist somebody already made: YouTube Music's editors' or people's, the one whose name has most of the words (the
       editors' on a tie). A people's one counts only if many heard it: some are lists where unknown singers put themselves */
    async function style(q) {
      const words = fold(q).split(/[^a-z0-9]+/).filter(w => w.length > 2 && !/^(del?|los|las|con|para|una?|the|and|algo|musica|music|some)$/.test(w)).map(stem), found = [];
      await Promise.all(ONLY.lists.map(async (params, people) => { let n = 0;
        each(await call('search', { query: q, params }), 'musicResponsiveListItemRenderer', r => { const id = (JSON.stringify(r.navigationEndpoint || {}).match(/"browseId":"(VL[^"]+)"/) || [])[1], [name, by] = (r.flexColumns || []).map(c => fold(text((c.musicResponsiveListItemFlexColumnRenderer || {}).text)));
          if (id && (!people || heardBy(by) >= 2e5)) found.push({ id, s: words.filter(w => name.includes(w)).length * 10 - n - people * 6 }); n++; }); }));
      for (const l of found.sort((a, b) => b.s - a.s).slice(0, 3)) { const got = rows(await call('browse', { browseId: l.id })); if (got.length >= 10) return got; }
      return [];
    }
    return { radio, artist, artistSongs, style, songs: q => pages('search', { query: q, params: ONLY.songs }), videos: q => pages('search', { query: q, params: ONLY.videos }),
      results: q => page('https://www.youtube.com/results?search_query=' + encodeURIComponent(q) + '&sp=EgIQAQ%253D%253D'), mix: id => page('https://www.youtube.com/watch?v=' + id + '&list=RD' + id) };
  };
});
