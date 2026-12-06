/* Mini DJ — the engine. A YouTube music player that plays SONGS, one after another, never mixes.

     const DJ = require('./lib/dj.cjs')({ dataDir, httpPort, cdpPort, browser, ytdlp, ffmpeg, vibe, keepPlaying, hl, gl })
     DJ.handle(req, res, u) → true when it answered: GET /api/dj (what is playing) · GET /api/dj/frame (the video, a JPEG) ·
                              POST /api/dj { cmd: next | play | queue | vibe | stop | start, q } · POST /api/dj/listen { vol, visible }
     DJ.summary()           → { on, playing, title, author, at, dur, queue, … }

   HOW IT PLAYS. Its own Chromium browser (Brave recommended: its Shields block YouTube's ads; Chrome, Edge or Chromium work too),
   with a profile of its own (dataDir/profile), started off-screen with its DevTools port open (127.0.0.1 only). One tab on YouTube,
   driven through that port: a search, a watch page, the player's own API (#movie_player: state, time, duration, the video's data,
   volume). The tab's own screencast is the live video view.
   WHAT IT PLAYS. SONGS, one after another: when one ends, the next one comes from what YouTube suggests beside it (so it follows the
   vibe), or from the queue, or from a search for the vibe. Never a mix, a compilation, a playlist, an album, a live set, a radio or
   anything longer than 8 minutes (BANNED, MAX_S): such a video is skipped even if YouTube's own autoplay puts it on. Nothing it
   played in the last 60 songs again.
   HOW LOUD. The page says how loud (POST /api/dj/listen, every few seconds) and the player's volume follows. No page listening for a
   minute: it pauses (unless keepPlaying); back: it plays.
   THE LIBRARY. dataDir/library.json: «Mis canciones» (liked songs) and playlists. Playing a playlist (or «Mis canciones») is a QUEUE
   SOURCE: next() takes its songs in order (or shuffled) before anything YouTube suggests; at its end it goes back to the vibe. A song
   chosen by its id plays even if the songs-only rule would not have picked it: `chosen` on the track.
     GET  /api/dj/library                       → { now, history, likes, playlists, list }
     POST /api/dj/like { id, on, title? }       · POST /api/dj/playlist { op: create|rename|delete|add|remove, pid, name, id, title }
     POST /api/dj/play { id } | { pid | mine: true, shuffle, from }   (public/player.js is the page's player)
     POST /api/dj/radio { id, title }          → a radio from that song (see «RADIO»)
     POST /api/dj/mode { audio }               → solo audio on / off (see «SOLO AUDIO»)
   Every POST needs the header X-DJ: 1 (a page on another site cannot send it without a CORS preflight, which this server never allows). */
'use strict';
const fs = require('fs'), path = require('path'), { spawn, execFile } = require('child_process');

/* the browsers it can drive, in order of preference (Brave first: no YouTube ads) */
const L_ = process.env.LOCALAPPDATA || '', PF = process.env.PROGRAMFILES || 'C:\\Program Files', PF86 = process.env['PROGRAMFILES(X86)'] || 'C:\\Program Files (x86)';
const BROWSERS = process.platform === 'win32' ? [
    path.join(PF, 'BraveSoftware', 'Brave-Browser', 'Application', 'brave.exe'), path.join(L_, 'BraveSoftware', 'Brave-Browser', 'Application', 'brave.exe'),
    path.join(PF, 'Google', 'Chrome', 'Application', 'chrome.exe'), path.join(L_, 'Google', 'Chrome', 'Application', 'chrome.exe'),
    path.join(PF86, 'Microsoft', 'Edge', 'Application', 'msedge.exe'), path.join(PF, 'Microsoft', 'Edge', 'Application', 'msedge.exe')]
  : process.platform === 'darwin' ? ['/Applications/Brave Browser.app/Contents/MacOS/Brave Browser', '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    '/Applications/Chromium.app/Contents/MacOS/Chromium', '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge']
  : ['/usr/bin/brave-browser', '/usr/bin/brave', '/snap/bin/brave', '/usr/bin/google-chrome', '/usr/bin/google-chrome-stable', '/usr/bin/chromium', '/usr/bin/chromium-browser', '/snap/bin/chromium', '/usr/bin/microsoft-edge'];
/* a program on the PATH (yt-dlp, ffmpeg), or '' */
function onPath(name) { const exts = process.platform === 'win32' ? ['.exe', '.cmd', ''] : [''];
  for (const d of String(process.env.PATH || '').split(path.delimiter)) for (const e of exts) { const f = path.join(d, name + e); try { if (fs.statSync(f).isFile()) return f; } catch (x) {} } return ''; }
const MIN_S = 95, MAX_S = 480;
/* a song, never a collection: «mix» but not «remix», playlists, compilations, albums, hours, sets, sessions, radios, top-N, «lo mejor de»… */
const BANNED = /(^|[^e])mix\b|\bmixes\b|megamix|playlist|lista de reproducci|compilaci|recopilaci|full album|[áa]lbum completo|\b\d+\s*(hours?|horas?|hrs?)\b|non ?-?stop|grandes [ée]xitos|greatest hits|best of|lo mejor de|\btop \d+|dj set|live set|\bsesi[óo]n\b|\bsession\b|enganchado|mashup|medley|24\/7|\bradio\b|concierto completo|full concert|\bcanciones\b|\bsongs\b|\bvol\.? ?\d/i;
const secs = s => { const p = String(s || '').trim().split(':').map(Number); if (!p.length || p.some(n => !Number.isFinite(n))) return 0; return p.reduce((a, n) => a * 60 + n, 0); };
const norm = t => String(t || '').toLowerCase().replace(/\(.*?\)|\[.*?\]|official|oficial|video|lyrics?|letra|visualizer|audio|hd|4k|\|.*$/g, '').replace(/[^a-z0-9áéíóúñü ]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 40);
const nap = ms => new Promise(r => setTimeout(r, ms));
const okSong = c => c && c.id && c.title && !BANNED.test(c.title) && c.dur >= MIN_S && c.dur <= MAX_S;
/* the library's limits: a YouTube video id, a playlist's name, how much it keeps */
const VID = /^[A-Za-z0-9_-]{11}$/, MAX_LIKES = 2000, MAX_LISTS = 60, MAX_IN_LIST = 500;
const cleanName = s => String(s || '').replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 40);
const cleanTitle = s => String(s || '').replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 200);
const cover = id => `https://i.ytimg.com/vi/${id}/hqdefault.jpg`;
/* «Artist - Song (Official Video)» → its artist and its song; no dash: the channel is the artist («X - Topic», «XVEVO» cleaned) */
function split(title, author) {
  const t = String(title || '').replace(/^[\s|/\-–—]+/, '').replace(/\s*[([][^)\]]*(official|oficial|video|v[ií]deo|lyric|letra|audio|visuali|\bhd\b|4k|\bmv\b|clip)[^)\]]*[)\]]/gi, '').replace(/\s*\{[^}]*\}/g, '')
    .replace(/\s*(\||\/\/).*$/, '').replace(/\s+/g, ' ').trim();
  const ch = String(author || '').replace(/\s*-\s*topic$/i, '').replace(/vevo$/i, '').replace(/\s*(official|oficial)\b.*$/i, '').trim();
  const m = t.match(/^(.+?)\s+[-–—]\s+(.+)$/);
  return m ? { artist: m[1].trim(), song: m[2].trim() } : { artist: ch, song: t || String(title || '') };
}

module.exports = function dj({ dataDir, httpPort = 4848, cdpPort = 9334, browser = '', ytdlp = '', ffmpeg = '', vibe = 'pop latino actual', keepPlaying = false, hl = 'es', gl = 'MX', browserArgs = [], shields = 'auto', embedded = null } = {}) {
  /* EMBEDDED (the desktop app, desktop/main.cjs): the player is a hidden window of the app itself, reached on the same DevTools
     port — no browser is started, no other page is closed (the app's own window is one), and the window is the app's to
     place: { onAudio(on) } hides it in solo audio and shows it (invisibly) for video. */
  const LISTEN_MS = 150000;   // no page has said «listening» for this long (a background tab is throttled to ~1 call a minute): it pauses
  const PORT = cdpPort, HOST = `http://127.0.0.1:${httpPort}`, LOC = `hl=${encodeURIComponent(hl)}&gl=${encodeURIComponent(gl)}`;
  const DIR = path.resolve(dataDir || path.join(__dirname, '..', 'data')), PROF = path.join(DIR, 'profile'), STF = path.join(DIR, 'state.json');
  /* Brave's ad blocker (lib/shields.cjs): its lists and scriptlets, from the Brave on this PC or from the public sources Brave uses */
  const SH = require('./shields.cjs')({ dataDir: DIR, mode: shields, log: m => console.error('[mini-dj] ' + m) });
  setImmediate(() => SH.load().catch(() => {}));   // after the server is listening: reading the lists takes a second or two
  try { fs.mkdirSync(DIR, { recursive: true }); } catch (e) {}
  const S = Object.assign({ on: true, audio: false, vibe, queue: [], history: [], track: null, list: null }, (() => { try { return JSON.parse(fs.readFileSync(STF, 'utf8')); } catch (e) { return {}; } })());
  /* every song in his queue has its own qid, so the player can remove, move or play that very one: a video ({ id, title, author }) or a request to search ({ q }) */
  const QN = x => { if (!x) return null; const o = typeof x === 'string' ? { q: x } : { ...x }; if (!o.id && !o.q) return null;
    if (!o.qid) o.qid = Date.now().toString(36) + Math.random().toString(36).slice(2, 7); return o; };
  S.queue = (Array.isArray(S.queue) ? S.queue : []).map(QN).filter(Boolean);
  const save = () => { try { fs.writeFileSync(STF + '.tmp', JSON.stringify({ on: S.on, audio: !!S.audio, vibe: S.vibe, queue: S.queue.slice(0, 30), history: S.history.slice(-60), track: S.track, list: S.list }, null, 1)); fs.renameSync(STF + '.tmp', STF); } catch (e) {} };
  /* his library: «Mis canciones» (newest first) and his playlists, each { id, name, created, songs: [{ id, title }] } */
  const LIBF = path.join(DIR, 'library.json');
  const L = Object.assign({ likes: [], playlists: [], dislikes: [] }, (() => { try { return JSON.parse(fs.readFileSync(LIBF, 'utf8')); } catch (e) { return {}; } })());
  if (!Array.isArray(L.likes)) L.likes = []; if (!Array.isArray(L.playlists)) L.playlists = []; if (!Array.isArray(L.dislikes)) L.dislikes = [];
  /* HIS «NO ME GUSTA»: those songs never come back by themselves */
  let DIS = new Set(L.dislikes.map(x => x.id));
  /* ── HIS SONGS, ON THIS PC. Every song he likes is downloaded once (yt-dlp: the 360p picture and its sound, joined into one mp4 by ffmpeg, the
     size the DJ's screen shows anyway) into office/dj/cache/<id>.mp4, one at a time, in the background; all of «Mis canciones» on start.
     When the DJ puts one of those on, its tab opens /dj/watch?v=<id> from this server instead of YouTube: a page whose #movie_player
     answers the same calls YouTube's player does (state, time, length, the video's data, volume, play, pause), so nothing else in the DJ
     changes, and the song plays from the disk, with no network to stall it. */
  const CACHE = path.join(DIR, 'cache'), YTDLP = ytdlp || onPath('yt-dlp'), FFMPEG = ffmpeg || onPath('ffmpeg'); /* YouTube serves picture and sound apart: ffmpeg joins them */ try { fs.mkdirSync(CACHE, { recursive: true }); } catch (e) {}
  const cached = vid => { if (!VID.test(String(vid || ''))) return ''; const f = path.join(CACHE, vid + '.mp4'); try { return fs.statSync(f).size > 200000 ? f : ''; } catch (e) { return ''; } };
  const dlQ = [], dlFail = new Map(); let dlBusy = false;
  function wantLocal(vid) { if (!VID.test(String(vid || '')) || cached(vid) || dlQ.includes(vid) || (dlFail.get(vid) || 0) >= 2) return; dlQ.push(vid); pumpDl(); }
  function pumpDl() { if (dlBusy || !dlQ.length || !YTDLP || !fs.existsSync(YTDLP)) return; const vid = dlQ.shift(); if (cached(vid)) return pumpDl(); dlBusy = true;
    const tmp = path.join(CACHE, vid + '.tmp.mp4'); try { fs.unlinkSync(tmp); } catch (e) {}
    execFile(YTDLP, ['-f', 'bv*[height<=360][vcodec^=avc1]+ba[ext=m4a]/bv*[height<=360]+ba/18', '--merge-output-format', 'mp4', ...(FFMPEG ? ['--ffmpeg-location', FFMPEG] : []), '--no-playlist', '--no-part', '--quiet', '--no-warnings', '--socket-timeout', '20', '-o', tmp, 'https://www.youtube.com/watch?v=' + vid],
      { windowsHide: true, timeout: 6 * 60000 }, err => {
        try { if (!err && fs.statSync(tmp).size > 200000) fs.renameSync(tmp, path.join(CACHE, vid + '.mp4')); else { dlFail.set(vid, (dlFail.get(vid) || 0) + 1); try { fs.unlinkSync(tmp); } catch (e) {} } }
        catch (e) { dlFail.set(vid, (dlFail.get(vid) || 0) + 1); }
        dlBusy = false; setTimeout(pumpDl, 1500); }); }
  setTimeout(() => { for (const x of L.likes) wantLocal(x.id); }, 20000);   // all of «Mis canciones», after the office has started
  const LOCAL_PAGE = '<!doctype html><html><head><meta charset="utf-8"><title>DJ</title><style>html,body{margin:0;background:#000;height:100%;overflow:hidden}.dj-audio video{display:none}#movie_player,#movie_player video{position:fixed;inset:0;width:100%;height:100%;object-fit:contain;background:#000}</style></head>'
    + '<body><div id="movie_player"><video playsinline preload="auto"></video></div><script>' + String.raw`
const q = new URLSearchParams(location.search), id = q.get('v') || '', p = document.getElementById('movie_player'); let ended = false, v = document.querySelector('video');
if (q.get('a') === '1') { const a = document.createElement('audio'); a.preload = 'auto'; v.replaceWith(a); v = a; }
v.src = '/dj/file/' + encodeURIComponent(id) + '.mp4'; const t0 = +q.get('t') || 0; v.addEventListener('loadedmetadata', () => { if (t0) v.currentTime = t0; }, { once: true });
v.addEventListener('ended', () => { ended = true; });
Object.assign(p, { getPlayerState: () => ended ? 0 : v.paused ? 2 : v.readyState < 3 ? 3 : 1, getCurrentTime: () => v.currentTime, getDuration: () => isFinite(v.duration) ? v.duration : 0,
  getVideoData: () => ({ video_id: id, title: q.get('title') || '', author: q.get('author') || '' }), setVolume: x => { v.volume = Math.max(0, Math.min(1, x / 100)); }, getVolume: () => Math.round(v.volume * 100),
  mute: () => { v.muted = true; }, unMute: () => { v.muted = false; }, isMuted: () => v.muted, playVideo: () => { ended = false; v.play().catch(() => {}); }, pauseVideo: () => v.pause(), seekTo: s => { v.currentTime = s; },
  getPlaybackQuality: () => 'medium', setPlaybackQualityRange: () => {}, unloadModule: () => {} });
v.play().catch(() => {});` + '</' + 'script></body></html>';
  const saveLib = () => { DIS = new Set(L.dislikes.map(x => x.id)); try { fs.writeFileSync(LIBF + '.tmp', JSON.stringify({ likes: L.likes.slice(0, MAX_LIKES), playlists: L.playlists.slice(0, MAX_LISTS), dislikes: L.dislikes.slice(0, 1000) }, null, 1)); fs.renameSync(LIBF + '.tmp', LIBF); } catch (e) {} };
  let pos = { t: 0, d: 0, at: 0 };   // where the song is, read every tick (getCurrentTime / getDuration)
  let miss = 0, crop = [0, 0, 1, 1], ws = null, wsReady = null, id = 0, pend = new Map(), frame = null, frameAt = 0, casting = false, wantFrames = 0, vol = 0, applied = -1, heard = 0, paused = false, busy = false, note = '';

  /* ── Brave and its DevTools port ── */
  const exe = () => [browser, ...BROWSERS].filter(Boolean).find(p => { try { return fs.existsSync(p); } catch (e) { return false; } });
  async function tabs() { try { const r = await fetch(`http://127.0.0.1:${PORT}/json`, { signal: AbortSignal.timeout(2500) }); return await r.json(); } catch (e) { return null; } }
  async function ensureBrave() {
    let t = await tabs(); if (t || embedded) return t;
    const b = exe(); if (!b) { note = 'No encontré Brave, Chrome ni Edge. Instala Brave o indica la ruta con MINIDJ_BROWSER.'; return null; }
    const ch = spawn(b, [`--remote-debugging-port=${PORT}`, '--remote-debugging-address=127.0.0.1', `--user-data-dir=${PROF}`, '--no-first-run', '--no-default-browser-check',
      '--autoplay-policy=no-user-gesture-required', '--disable-background-timer-throttling', '--disable-renderer-backgrounding', '--disable-backgrounding-occluded-windows',
      '--window-position=-12000,-12000', '--window-size=1280,720', '--hide-crash-restore-bubble', '--disable-session-crashed-bubble', ...browserArgs, 'https://www.youtube.com/'], { detached: true, stdio: 'ignore', windowsHide: false });
    ch.unref();
    for (let i = 0; i < 60 && !(t = await tabs()); i++) await nap(250);
    keepOff(); tuck(); setTimeout(tuck, 2500);
    return t;
  }
  async function connect() {
    if (ws && ws.readyState === 1) return true;
    if (wsReady) return wsReady;
    wsReady = (async () => {
      const t = await ensureBrave(); const isPlayer = x => x.type === 'page' && (/youtube|about:blank|newtab/.test(x.url) || x.url.startsWith(HOST + '/dj/'));
      const tab = t && t.find(isPlayer) || (t && !embedded && t.find(x => x.type === 'page'));
      if (!tab) return false;
      /* ONE tab only: after each server restart
         this picked whichever YouTube tab came first, and the one it drove before went on playing by itself (YouTube's autoplay), out of
         reach of pause and of the office's volume — four tabs, two playing. Every other page of the DJ's own profile is closed. */
      if (!embedded) for (const x of t) if (x.type === 'page' && x.id !== tab.id) await fetch(`http://127.0.0.1:${PORT}/json/close/${x.id}`, { signal: AbortSignal.timeout(2500) }).catch(() => {});
      const w = new WebSocket(tab.webSocketDebuggerUrl);
      const ok = await new Promise(r => { w.onopen = () => r(true); w.onerror = () => r(false); setTimeout(() => r(false), 5000); });
      if (!ok) return false;
      ws = w; casting = false;
      w.onmessage = e => { let m; try { m = JSON.parse(e.data); } catch (x) { return; }
        if (m.id && pend.has(m.id)) { pend.get(m.id)(m); pend.delete(m.id); }
        else if (m.method === 'Page.screencastFrame') { frame = Buffer.from(m.params.data, 'base64'); frameAt = Date.now(); send('Page.screencastFrameAck', { sessionId: m.params.sessionId }).catch(() => {}); }
        else if (m.method === 'Fetch.requestPaused') SH.paused(m.params, send);
        else if (m.method === 'Page.loadEventFired') dress().catch(() => {}); };
      w.onclose = () => { if (ws === w) ws = null; casting = false; for (const r of pend.values()) r({ error: 'closed' }); pend.clear(); };
      await send('Page.enable'); await send('Runtime.enable').catch(() => {}); await send('Page.addScriptToEvaluateOnNewDocument', { source: LITE }).catch(() => {});
      if (!(await SH.attach(send).catch(() => false))) await send('Page.addScriptToEvaluateOnNewDocument', { source: ADBLOCK }).catch(() => {});   // no lists yet (first start, offline): the minimal pruning below
      tabId = tab.id; await place();
      if (embedded && embedded.onAudio) try { embedded.onAudio(!!S.audio); } catch (e) {}
      return true;
    })().finally(() => { wsReady = null; });
    return wsReady;
  }
  /* its window: normal and OFF the screen (left of it), never minimized or hidden — a hidden tab draws no frames, so no screen; and
     never in his way (Brave restores the last window state, maximized on his monitor) */
  let tabId = '', placedAt = 0, tuckedAt = 0, offAt = 0; const OFF = -12000;
  /* out of his way: no taskbar button, no Alt+Tab, never the focus, far off every monitor — but still SHOWN (office/dj-hide.ps1) */
  function tuck() { tuckedAt = Date.now(); if (process.platform !== 'win32' || embedded) return; execFile('powershell', ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', path.join(__dirname, 'win', 'hide-window.ps1'), '-Profile', PROF], { windowsHide: true, timeout: 30000 }, () => {}); }
  async function place() {
    if (embedded) return;
    placedAt = Date.now();
    try { const v = await (await fetch(`http://127.0.0.1:${PORT}/json/version`, { signal: AbortSignal.timeout(2500) })).json();
      const b = new WebSocket(v.webSocketDebuggerUrl); await new Promise((ok, no) => { b.onopen = ok; b.onerror = no; setTimeout(no, 4000); });
      let n = 0; const call = (method, params) => new Promise(ok => { const i = ++n; b.onmessage = e => { const m = JSON.parse(e.data); if (m.id === i) ok(m.result || {}); }; b.send(JSON.stringify({ id: i, method, params })); setTimeout(() => ok({}), 4000); });
      const w = await call('Browser.getWindowForTarget', { targetId: tabId });
      if (w.windowId) { const was = w.bounds || {}; await call('Browser.setWindowBounds', { windowId: w.windowId, bounds: { windowState: 'normal' } }); await call('Browser.setWindowBounds', { windowId: w.windowId, bounds: { left: OFF, top: OFF, width: 1280, height: 720 } }); tuck();   // moved off in the same call: «normal» puts it back where it was, on his monitor, and the tuck (a PowerShell) took seconds — that is when it showed over the office
        /* resized: YouTube's layout stays broken until the page loads again — load it again where the song was */
        /* …but NEVER while a song is playing: a reload cut the song for 2–3 s every time Windows called the off-screen window hidden. The screen may look odd until
           the next song loads; the music never stops for it. */
        if (was.windowState !== 'normal' || was.width !== 1280 || was.height !== 720) await ev(`(() => { const p = document.querySelector('#movie_player'); if (p && p.getVideoData && /watch/.test(location.href) && p.getPlayerState() !== 1) location.href = (location.hostname === '127.0.0.1' ? '/dj/watch?v=' : 'https://www.youtube.com/watch?v=') + p.getVideoData().video_id + '&t=' + Math.floor(p.getCurrentTime()); })()`).catch(() => {}); }
      b.close();
    } catch (e) {}
  }
  /* NEVER ON HIS SCREEN: Brave restores its last window state, and Windows pulls a window back onto a monitor now and then. Every
     window of the DJ's Brave is looked at through its DevTools; one that is on a screen or not «normal» is moved off with ONE bounds call
     (never minimized: a minimized window draws no frames, and the booth's screen is its video) */
  async function keepOff() {
    if (embedded) return;
    offAt = Date.now();
    try { const v = await (await fetch(`http://127.0.0.1:${PORT}/json/version`, { signal: AbortSignal.timeout(2500) })).json(), t = (await tabs()) || [];
      const b = new WebSocket(v.webSocketDebuggerUrl); await new Promise((ok, no) => { b.onopen = ok; b.onerror = no; setTimeout(no, 4000); });
      let n = 0; const call = (method, params) => new Promise(ok => { const i = ++n; b.onmessage = e => { const m = JSON.parse(e.data); if (m.id === i) ok(m.result || {}); }; b.send(JSON.stringify({ id: i, method, params })); setTimeout(() => ok({}), 4000); });
      const seen = new Set();
      for (const x of t) { if (x.type !== 'page') continue; const w = await call('Browser.getWindowForTarget', { targetId: x.id }); if (!w.windowId || seen.has(w.windowId)) continue; seen.add(w.windowId);
        const bd = w.bounds || {};
        /* SOLO AUDIO: the window is MINIMIZED — nothing drawn, and Chrome stops decoding the video of a page nobody sees. The audio plays on. */
        if (S.audio) { if (bd.windowState !== 'minimized') await call('Browser.setWindowBounds', { windowId: w.windowId, bounds: { windowState: 'minimized' } }); continue; }
        if (bd.windowState !== 'normal') { await call('Browser.setWindowBounds', { windowId: w.windowId, bounds: { windowState: 'normal' } }); }
        if (bd.windowState !== 'normal' || bd.left > OFF / 2 || bd.top > OFF / 2) await call('Browser.setWindowBounds', { windowId: w.windowId, bounds: { left: OFF, top: OFF, width: 1280, height: 720 } }); }
      b.close();
    } catch (e) {}
  }
  /* THE MUSIC'S OWN ROOM. The DJ's Brave fought the office's 3D render (and everything else on the PC) for the CPU at normal priority, and its
     audio ran dry. Its audio service gets HIGH priority and the YouTube tab and the browser ABOVE NORMAL, through Windows (os.setPriority;
     the processes come from Brave's own DevTools: SystemInfo.getProcessInfo). Checked every minute: Brave starts new ones as it goes. */
  const os = require('os'), PRIO = os.constants.priority;
  let guardedAt = 0; const guarded = new Map();
  async function guardAudio() {
    if (embedded) return;
    guardedAt = Date.now();
    try { const v = await (await fetch(`http://127.0.0.1:${PORT}/json/version`, { signal: AbortSignal.timeout(2500) })).json();
      const b = new WebSocket(v.webSocketDebuggerUrl); await new Promise((ok, no) => { b.onopen = ok; b.onerror = no; setTimeout(no, 4000); });
      const info = await new Promise(ok => { b.onmessage = e => { const m = JSON.parse(e.data); if (m.id === 1) ok(m.result || {}); }; b.send(JSON.stringify({ id: 1, method: 'SystemInfo.getProcessInfo' })); setTimeout(() => ok({}), 4000); });
      b.close();
      for (const p of info.processInfo || []) {
        const want = /audio/i.test(p.type) ? PRIO.PRIORITY_HIGH : p.type === 'browser' || p.type === 'renderer' || p.type === 'GPU' ? PRIO.PRIORITY_ABOVE_NORMAL : null;
        if (want === null || guarded.get(p.id) === want) continue;
        try { os.setPriority(p.id, want); guarded.set(p.id, want); } catch (e) {}
      }
    } catch (e) {}
  }
  /* A LIGHT VIDEO. Measured that day: YouTube served the booth AV1 at 720p (av01 itag 398, the heaviest codec to decode)
     plus its «ambient mode» canvas redrawn behind the video every frame — on top of the office's 3D render, the audio ran dry. The booth's
     screen is 960×330, so the DJ asks for H.264 (decoded by the GPU on any PC) at 360p at most: before YouTube's scripts run on every page,
     VP9 and AV1 are «not supported» (h264ify's trick) and the stored quality is 360p; on each song the player's range is capped. The
     AUDIO is a separate stream (opus 251) and is never touched by any of this. A song already playing keeps its codec until the next one:
     nothing here reloads it. */
  /* ── ADS. The blocker is Brave's (lib/shields.cjs). Two nets under it:
     - ADBLOCK, only while Brave's lists are not there yet (a first start without network): the core of what Brave's YouTube rules do,
       deleting the ads from the video's own data (adPlacements, playerAds, adSlots) before YouTube's player reads them;
     - an ad that still shows (.ad-showing) is muted, skipped when it can be, and run to its end at 16× (in tick). ── */
  const ADBLOCK = `(() => { try {
      const AD = ['adPlacements', 'playerAds', 'adSlots', 'adBreakHeartbeatParams'];
      const prune = o => { try { if (!o || typeof o !== 'object') return o;
          for (const k of AD) if (k in o) delete o[k];
          if (o.playerResponse && typeof o.playerResponse === 'object') for (const k of AD) delete o.playerResponse[k];
          const mr = o.auxiliaryUi && o.auxiliaryUi.messageRenderers; if (mr && mr.enforcementMessageViewModel) delete mr.enforcementMessageViewModel;
        } catch (e) {} return o; };
      const JP = JSON.parse; JSON.parse = function () { return prune(JP.apply(this, arguments)); };
      const RJ = Response.prototype.json; Response.prototype.json = function () { return RJ.call(this).then(prune); };
      let ipr; Object.defineProperty(window, 'ytInitialPlayerResponse', { configurable: true, get: () => ipr, set: v => { ipr = prune(v); } });
    } catch (e) {} })()`;
  let adsSeen = 0, adNow = false;

  const LITE = `(() => { try {
      const no = t => /vp0?9|av01|vp8/i.test(String(t || ''));
      const MS = window.MediaSource; if (MS && MS.isTypeSupported) { const f = MS.isTypeSupported.bind(MS); MS.isTypeSupported = t => no(t) ? false : f(t); }
      const MSM = window.ManagedMediaSource; if (MSM && MSM.isTypeSupported) { const g = MSM.isTypeSupported.bind(MSM); MSM.isTypeSupported = t => no(t) ? false : g(t); }
      const cp = HTMLMediaElement.prototype.canPlayType; HTMLMediaElement.prototype.canPlayType = function (t) { return no(t) ? '' : cp.call(this, t); };
      const now = Date.now(); const ql = localStorage.getItem('minidj-audio') === '1' ? 144 : 360; localStorage.setItem('yt-player-quality', JSON.stringify({ data: JSON.stringify({ quality: ql, previousQuality: ql }), expiration: now + 31536e6, creation: now }));
    } catch (e) {} })()`;
  const LOW = new Set(['tiny', 'small', 'medium']);
  let litFor = '';
  /* SOLO AUDIO: no screencast, YouTube's video at its smallest (144p) and not drawn at all, and a song from the disk played by an
     <audio> element (no frame decoded). Switching never reloads the song that plays: the range and the class change in place. */
  const capQuality = () => ev(`(() => { const a = ${!!S.audio}; document.documentElement.classList.toggle('dj-audio', a); try { localStorage.setItem('minidj-audio', a ? '1' : '0'); } catch (e) {}
    const p = document.querySelector('#movie_player'); if (p && p.setPlaybackQualityRange) { p.setPlaybackQualityRange('tiny', a ? 'tiny' : 'medium'); return true; } })()`);
  const litKey = vid => vid + (S.audio ? ':a' : '');
  async function setAudio(on) { S.audio = !!on; save(); litFor = ''; if (ws) await capQuality().catch(() => {}); if (S.audio) frame = null; keepOff(); if (embedded && embedded.onAudio) try { embedded.onAudio(S.audio); } catch (e) {} return { ok: true, audio: S.audio }; }   // keepOff: minimized in audio mode, back to normal (and off-screen) for video
  const send = (method, params = {}) => new Promise((res, rej) => { if (!ws || ws.readyState !== 1) return rej(new Error('no tab')); const i = ++id; const tm = setTimeout(() => { pend.delete(i); rej(new Error('timeout ' + method)); }, 15000);
    pend.set(i, m => { clearTimeout(tm); m.error ? rej(new Error(String(m.error.message || m.error))) : res(m.result); }); ws.send(JSON.stringify({ id: i, method, params })); });
  const ev = async x => { const r = await send('Runtime.evaluate', { expression: x, returnByValue: true, awaitPromise: true }); return r && r.result ? r.result.value : undefined; };
  /* the DJ's screen is the VIDEO of that tab: YouTube's chrome, captions and overlays hidden; where the video sits in the tab is measured
     every tick (crop, 0–1 of the tab) and goes with each frame, so the office draws exactly that rectangle */
  const dress = () => ev(`(()=>{ if (!/watch/.test(location.href) || document.getElementById('mo-dj')) return; const s = document.createElement('style'); s.id = 'mo-dj';
    s.textContent = '.ytp-chrome-bottom,.ytp-chrome-top,.ytp-gradient-top,.ytp-gradient-bottom,.ytp-ce-element,.ytp-pause-overlay,.ytp-paid-content-overlay,.ytp-endscreen-content,.ytp-autonav-endscreen,.ytp-caption-window-container,.caption-window,.ytp-caption-segment,.ytp-unmute,.ytp-bezel,.ytp-spinner,.ytp-cued-thumbnail-overlay,.ytp-watermark,ytd-popup-container,tp-yt-paper-dialog,#cinematics,#cinematics-container{display:none!important}.dj-audio #movie_player video{display:none!important}.dj-audio ytd-app>*:not(#content),.dj-audio #content>*:not(ytd-page-manager),.dj-audio #secondary,.dj-audio #below,.dj-audio ytd-masthead,.dj-audio tp-yt-app-drawer{display:none!important}';
    document.head.appendChild(s); try { document.querySelector('#movie_player').unloadModule('captions'); } catch (e) {} })()`);

  /* ── choosing songs ── */
  const recent = () => new Set(S.history.slice(-60).flatMap(h => [h.id, norm(h.title)]));
  const fresh = c => { const r = recent(); return !DIS.has(c.id) && !r.has(c.id) && !r.has(norm(c.title)) && !(S.track && (S.track.id === c.id || norm(S.track.title) === norm(c.title))); };
  async function waitFor(expr, ms = 9000) { const end = Date.now() + ms; while (Date.now() < end) { try { if (await ev(expr)) return true; } catch (e) {} await nap(350); } return false; }
  /* the videos a YouTube page lists — both of its layouts (ytd-video-renderer, and the newer yt-lockup-view-model), never a sponsored one */
  const LIST = `[...document.querySelectorAll('ytd-video-renderer, ytd-compact-video-renderer, yt-lockup-view-model')].slice(0, 40).map(v => { const a = v.querySelector('a[href*="watch?v="]'); let id = '';
    try { id = new URL(a.href).searchParams.get('v') || ''; } catch (e) {}
    const badges = [...v.querySelectorAll('badge-shape, .yt-badge-shape__text, #time-status #text, [class*=badge]')].map(b => b.textContent.trim());
    return { id, title: ((v.querySelector('#video-title, h3, .yt-lockup-metadata-view-model__title') || {}).textContent || '').trim(), d: badges.find(x => /^\\d{1,2}(:\\d{2}){1,2}$/.test(x)) || '',
      author: ((v.querySelector('#channel-name a, ytd-channel-name a, .yt-content-metadata-view-model__metadata-text') || {}).textContent || '').trim(), ad: /patrocinado|sponsored/i.test(v.textContent) }; })`;
  const listed = async () => ((await ev(LIST)) || []).filter(c => !c.ad).map(c => ({ ...c, dur: secs(c.d) })).filter(okSong).filter(fresh);
  /* SEARCHES FROM THE SERVER: YouTube's results read here (ytPage), never by sending the tab that plays to a results page — so a search
     never stops the music, and it works while the window is minimized (solo audio), where a results page is never drawn. The tab is
     only the fallback, if YouTube does not answer the plain request. */
  const resultsUrl = q => 'https://www.youtube.com/results?search_query=' + encodeURIComponent(q) + '&sp=EgIQAQ%253D%253D&' + LOC;
  async function search(q) {
    try { const r = (await ytPage(resultsUrl(q))).filter(okSong).filter(fresh); if (r.length) return r; } catch (e) {}
    return searchTab(q);
  }
  async function searchTab(q) {
    await send('Page.navigate', { url: 'https://www.youtube.com/results?search_query=' + encodeURIComponent(q) + '&sp=EgIQAQ%253D%253D' });
    await waitFor(`document.querySelectorAll('ytd-video-renderer, yt-lockup-view-model').length > 3`);
    return listed();
  }
  /* A SONG HE ASKED FOR. The vibe's filters were wrong here: «not played lately» dropped what he asked for, and a result whose duration YouTube had
     not drawn yet (lazy) counted as 0 s and was dropped too — so the FIRST LEFTOVER played. Now: the results as YouTube ranks them, never a
     mix or a compilation (BANNED) nor anything known to be over 8 min, ranked by how many of his words are in the title and the channel
     (accents and case ignored), YouTube's order breaking ties. */
  const fold = s => String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9ñ ]/g, ' ');
  async function requested(q) {
    try { const r = await ytPage(resultsUrl(q)); if (r.length) return rankAsked(q, r.map((c, i) => ({ ...c, rank: i }))); } catch (e) {}
    return requestedTab(q);
  }
  function rankAsked(q, list) {
    const words = fold(q).split(/\s+/).filter(w => w.length > 1);
    const all = list.filter(c => c.id && c.title && !BANNED.test(c.title) && !(c.dur && (c.dur < 60 || c.dur > MAX_S)));
    for (const c of all) { const hay = fold(c.title + ' ' + (c.author || '')); c.hit = words.filter(w => hay.includes(w)).length; }
    return all.sort((a, b) => b.hit - a.hit || a.rank - b.rank);
  }
  async function requestedTab(q) {
    await send('Page.navigate', { url: 'https://www.youtube.com/results?search_query=' + encodeURIComponent(q) + '&sp=EgIQAQ%253D%253D' });
    await waitFor(`document.querySelectorAll('ytd-video-renderer, yt-lockup-view-model').length > 3`);
    await waitFor(`[...document.querySelectorAll('ytd-video-renderer, yt-lockup-view-model')].slice(0, 6).every(e => /\\d:\\d\\d/.test(e.innerText))`, 2500).catch(() => {});   // the duration badges, drawn late
    return rankAsked(q, ((await ev(LIST)) || []).filter(c => !c.ad && c.id && c.title).map((c, i) => ({ ...c, dur: secs(c.d), rank: i })));
  }
  async function related() {
    if (S.track && S.track.id) { try { const r = (await relatedOf(S.track.id)).filter(fresh).filter(c => !DIS.has(c.id)); if (r.length) return r; } catch (e) {} }
    return relatedTab();
  }
  async function relatedTab() { await waitFor(`document.querySelectorAll('#secondary ytd-compact-video-renderer, #secondary yt-lockup-view-model').length > 3`, 6000); return listed(); }
  /* the song that was playing goes to the history (once) */
  const played = () => { const t = S.track; if (t && t.id && (!S.history.length || S.history[S.history.length - 1].id !== t.id)) S.history.push({ id: t.id, title: t.title, author: t.author || '', at: t.at }); };
  async function watch(c, why, chosen) {
    const local = !!cached(c.id);   // on the disk: from this server, never stalled by the network
    await send('Page.navigate', { url: local ? `${HOST}/dj/watch?v=${c.id}&title=${encodeURIComponent(c.title || '')}&author=${encodeURIComponent(c.author || '')}${S.audio ? '&a=1' : ''}` : 'https://www.youtube.com/watch?v=' + c.id });
    await waitFor(`(() => { const p = document.querySelector('#movie_player'); return p && p.getPlayerState && p.getVideoData().video_id === ${JSON.stringify(c.id)}; })()`, 12000);
    await dress().catch(() => {}); await capQuality().catch(() => {}); litFor = litKey(c.id); applied = -1; await loud();
    played();
    S.track = { id: c.id, title: c.title, author: c.author || '', dur: c.dur, at: Date.now(), why, ...(chosen ? { chosen: true } : {}) }; S.history = S.history.slice(-80); pos = { t: 0, d: c.dur || 0, at: Date.now() }; save();
  }
  async function next(why = 'sigue') {
    if (busy) return { ok: false, error: 'Ya estoy cambiando de canción.' }; busy = true;
    try {
      if (!(await connect())) return { ok: false, error: note || 'No pude abrir Brave.' };
      while (S.queue.length) { const q = S.queue.shift(); save();
        if (q && q.id) { if (VID.test(q.id)) { await watch({ id: q.id, title: q.title || '', author: q.author || '', dur: 0 }, 'en tu cola', true); return { ok: true, track: S.track }; } continue; }   // «+ cola» from the player's search: that very video
        const ask = q && typeof q === 'object' ? q.q : q; if (!ask) continue;
        const c = (await requested(ask))[0]; if (c) { await watch(c, 'pedida: ' + ask, true); return { ok: true, track: S.track }; } }
      /* a playlist he put on: its next song, by id; at its end, back to his vibe (not to what follows its last song) */
      let ended = false;
      if (S.list) { const it = S.list.items[S.list.i];
        if (it) { S.list.i++; save(); radioGrow(); await watch({ id: it.id, title: it.title, author: it.author || '', dur: 0 }, (S.list.radio ? '' : 'tu playlist: ') + S.list.name, true); return { ok: true, track: S.track }; }
        S.list = null; ended = true; save(); }
      const here = (await ev('location.href')) || '';
      if (!ended && S.track && /127\.0\.0\.1/.test(here)) { const r = (await relatedOf(S.track.id).catch(() => [])).filter(x => x.id !== S.track.id && !DIS.has(x.id) && fresh(x));   // a song from the disk: what YouTube suggests beside it
        if (r.length) { await watch(r[Math.floor(Math.random() * Math.min(3, r.length))], why); return { ok: true, track: S.track }; } }
      if (!ended && S.track && /watch/.test(here) && !/127\.0\.0\.1/.test(here)) { const r = await related(); if (r.length) { await watch(r[Math.floor(Math.random() * Math.min(3, r.length))], why); return { ok: true, track: S.track }; } }
      const r = await search(S.vibe); if (r.length) { await watch(r[Math.floor(Math.random() * Math.min(6, r.length))], (ended ? 'terminó tu playlist · ' : '') + 'el ambiente: ' + S.vibe); return { ok: true, track: S.track }; }
      return { ok: false, error: 'No encontré una canción que no sea un mix.' };
    } catch (e) { return { ok: false, error: String(e.message || e).slice(0, 200) }; } finally { busy = false; }
  }
  async function playQuery(q) {
    if (busy) return { ok: false, error: 'Ya estoy cambiando de canción.' }; busy = true;
    try { if (!(await connect())) return { ok: false, error: note || 'No pude abrir Brave.' };
      const r = await requested(q); if (!r.length) return { ok: false, error: `No encontré «${q}» como canción (sin mixes ni recopilaciones).` };
      S.list = null; await watch(r[0], 'pedida: ' + q, true); return { ok: true, track: S.track };
    } catch (e) { return { ok: false, error: String(e.message || e).slice(0, 200) }; } finally { busy = false; }
  }
  /* one video by its id (his history, his songs): his choice, so it plays as it is */
  async function playId(vid, title, why) {
    if (busy) return { ok: false, error: 'Ya estoy cambiando de canción.' }; busy = true;
    try { if (!(await connect())) return { ok: false, error: note || 'No pude abrir Brave.' };
      S.list = null; await watch({ id: vid, title: title || '', author: '', dur: 0 }, why, true); return { ok: true, track: S.track };
    } catch (e) { return { ok: false, error: String(e.message || e).slice(0, 200) }; } finally { busy = false; }
  }

  /* ── THE PLAYER'S SONG SEARCH. No AI: what he wrote is searched
     as it is. Searching NEVER touches the Brave tab that plays: YouTube's results page is fetched here, plainly, and read from its
     ytInitialData (videoRenderer, or the newer lockupViewModel). Songs only, as everywhere (BANNED, 95 s – 8 min; no length = a live or
     a radio: out). Each answer is kept 5 minutes. */
  const FIND = new Map(), FIND_MS = 5 * 60000;
  const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';
  const txt = t => (t ? t.simpleText || (t.runs || []).map(r => r.text).join('') || t.content || '' : '');
  /* the videos a YouTube page lists (a search, or a video's «related» column), read from its ytInitialData: videoRenderer (search),
     compactVideoRenderer (the old related column) or lockupViewModel (the new one). Plain fetch: never the Brave tab that plays */
  async function ytPage(url) {
    const r = await fetch(url, { headers: { 'User-Agent': UA, 'Accept-Language': 'es-MX,es;q=0.9,en;q=0.8', Cookie: 'CONSENT=YES+cb; SOCS=CAI' }, signal: AbortSignal.timeout(9000) });
    const html = await r.text(), m = html.match(/var ytInitialData\s*=\s*(\{.+?\});\s*<\/script>/s);
    if (!m) throw new Error('YouTube no contestó como esperaba.');
    const out = [], seen = new Set(), data = JSON.parse(m[1]);
    const push = c => { if (!c.id || !VID.test(c.id) || seen.has(c.id)) return; seen.add(c.id); const dur = secs(c.d); out.push({ id: c.id, title: cleanTitle(c.title), author: cleanTitle(c.author).slice(0, 80), dur }); };
    /* SONGS LIKE THIS ONE: YouTube's own «Mix» of a song (watch?v=ID&list=RDID, its playlist panel) is its radio — ~25 songs, nearly all
       real songs. Read FIRST: since late 2026 the «related» column YouTube gives a visitor with no account is almost only hour-long mixes
       and compilations, which the songs-only rule drops (19 related → 0–2 songs), so a radio found «not enough songs» for any song. */
    (function panel(o, depth) { if (!o || typeof o !== 'object' || depth > 60) return; if (Array.isArray(o)) { for (const x of o) panel(x, depth + 1); return; }
      if (o.playlistPanelVideoRenderer) { const v = o.playlistPanelVideoRenderer; push({ id: v.videoId, title: txt(v.title), author: txt(v.shortBylineText || v.longBylineText), d: txt(v.lengthText) }); return; }
      for (const key in o) panel(o[key], depth + 1); })(data, 0);
    (function walk(o, depth) {
      if (!o || typeof o !== 'object' || depth > 60 || out.length >= 80) return;
      if (Array.isArray(o)) { for (const x of o) walk(x, depth + 1); return; }
      if (o.videoRenderer || o.compactVideoRenderer) { const v = o.videoRenderer || o.compactVideoRenderer; push({ id: v.videoId, title: txt(v.title), author: txt(v.ownerText || v.longBylineText || v.shortBylineText), d: txt(v.lengthText) }); return; }
      if (o.lockupViewModel) { const v = o.lockupViewModel; if (v.contentType && !/VIDEO/.test(v.contentType)) return;
        const md = (v.metadata && v.metadata.lockupMetadataViewModel) || {}, rows = ((md.metadata && md.metadata.contentMetadataViewModel) || {}).metadataRows || [];
        const part = ((rows[0] || {}).metadataParts || [])[0] || {}, dm = JSON.stringify(v.contentImage || {}).match(/"text":"(\d{1,2}(?::\d{2}){1,2})"/);
        push({ id: v.contentId, title: txt(md.title), author: txt(part.text), d: dm ? dm[1] : '' }); return; }
      for (const key in o) walk(o[key], depth + 1);
    })(data, 0);
    return out;
  }
  /* ── FOR YOU: YouTube's own «related» column of what he
     played last and of a few of his songs, one shelf per seed («Porque escuchaste …»), songs only, never one he disliked, never one he
     just heard. Each seed's page is read once an hour; the whole feed is kept 10 minutes. ── */
  const REL = new Map(); let RECS = null;
  async function relatedOf(id) { const hit = REL.get(id); if (hit && Date.now() - hit.at < 3600e3) return hit.items;
    const items = (await ytPage('https://www.youtube.com/watch?v=' + id + '&list=RD' + id + '&' + LOC)).filter(x => x.id !== id && okSong(x));
    REL.set(id, { at: Date.now(), items }); if (REL.size > 200) REL.delete(REL.keys().next().value); return items; }
  async function recs(force) {
    if (!force && RECS && Date.now() - RECS.at < 600e3) return RECS.data;
    const lk = likedSet(), seeds = [], have = new Set();
    const addSeed = (x, why) => { if (x && VID.test(x.id) && !have.has(x.id) && !DIS.has(x.id) && seeds.length < 6) { have.add(x.id); seeds.push({ ...x, why }); } };
    if (S.track) addSeed(S.track, 'Porque suena');
    for (const x of [...S.history].reverse()) addSeed(x, 'Porque escuchaste');
    for (const x of L.likes.slice().sort(() => Math.random() - .5).slice(0, 3)) addSeed(x, 'Porque te gusta');
    const heard = new Set([...S.history.slice(-50).map(x => x.id), ...(S.track ? [S.track.id] : [])]), used = new Set();
    const lists = await Promise.all(seeds.map(s => relatedOf(s.id).catch(() => [])));
    const shelves = seeds.map((s, i) => { const sp = split(s.title, s.author);
      const items = lists[i].filter(x => !DIS.has(x.id) && !heard.has(x.id) && !used.has(x.id)).slice(0, 10); items.forEach(x => used.add(x.id));
      return { why: s.why, seed: { id: s.id, song: sp.song || s.title, artist: sp.artist || s.author || '' }, items: items.map(x => ({ ...itemOf(x, lk), dur: x.dur })) }; }).filter(s => s.items.length >= 3);
    RECS = { at: Date.now(), data: { ok: true, at: Date.now(), shelves } }; return RECS.data;
  }
  /* ── THE FEED, as a list that never ends. Seeds in order — what plays, what he heard (newest first), his ♥ in
     a fresh random order — each gives up to 5 of YouTube's related songs, taken in turns; when the seeds run out, the songs already
     recommended become seeds themselves, so a scroll always has more. Never one he disliked, never one heard lately, never twice.
     ?page=N gives songs N·20 … N·20+19 (asking YouTube only for what that page needs, 4 seeds at a time); ?fresh=1 starts it again. ── */
  let FEED = null; const PAGE = 20;
  function feedNew() { const seeds = [], have = new Set(), add = (x, why) => { if (x && VID.test(x.id) && !have.has(x.id) && !DIS.has(x.id)) { have.add(x.id); seeds.push({ id: x.id, title: x.title, author: x.author || '', why }); } };
    if (S.track) add(S.track, 'Porque suena'); for (const x of [...S.history].reverse().slice(0, 25)) add(x, 'Porque escuchaste'); for (const x of L.likes.slice().sort(() => Math.random() - .5)) add(x, 'Porque te gusta');
    return { at: Date.now(), seeds, si: 0, items: [], seen: new Set([...S.history.slice(-50).map(x => x.id), ...(S.track ? [S.track.id] : [])]), seedHave: have, dry: 0 }; }
  async function feedPage(page, fresh) {
    if (fresh || !FEED || Date.now() - FEED.at > 3600e3) FEED = feedNew();
    const F = FEED, want = (page + 1) * PAGE, lk = likedSet();
    while (F.items.length < want && F.dry < 3) {
      const batch = F.seeds.slice(F.si, F.si + 4); F.si += batch.length;
      if (!batch.length) break;
      const lists = await Promise.all(batch.map(sd => relatedOf(sd.id).catch(() => [])));
      let got = 0;
      for (let k = 0; k < 5; k++) batch.forEach((sd, j) => { const x = lists[j].filter(y => !DIS.has(y.id) && !F.seen.has(y.id))[0]; if (!x) return; F.seen.add(x.id); got++;
        const sp = split(sd.title, sd.author); F.items.push({ ...itemOf(x, lk), dur: x.dur, why: sd.why + ' ' + (sp.song || sd.title) });
        if (!F.seedHave.has(x.id) && F.seeds.length < 400) { F.seedHave.add(x.id); F.seeds.push({ id: x.id, title: x.title, author: x.author || '', why: 'Parecida a' }); } });
      F.dry = got ? 0 : F.dry + 1;
    }
    const items = F.items.slice(page * PAGE, want).filter(x => !DIS.has(x.id));
    return { ok: true, at: F.at, page, items, more: F.items.length > want || F.si < F.seeds.length };
  }
  /* ── RADIO. No AI: the song itself first, then YouTube's related songs of it and of the
     first five of those (two steps away, taken in turns, so the station drifts slowly from the song), songs only, never one he
     disliked, never one he heard in the last 50, never the same song twice (two uploads of one title count once), at most 3 by one
     artist. It plays as a playlist («Radio · <song>») and, five songs before its end, grows by itself from its last songs (radioGrow):
     it never stops on its own. ── */
  const RMAX = 50;
  function radioTaker(list, heardIds) {
    const ids = new Set(list.map(x => x.id)), names = new Set(list.map(x => norm(x.title)).filter(Boolean)), by = new Map();
    for (const x of list) { const a = (split(x.title, x.author).artist || '').toLowerCase(); by.set(a, (by.get(a) || 0) + 1); }
    return x => { if (!x || !VID.test(x.id) || ids.has(x.id) || DIS.has(x.id) || heardIds.has(x.id) || !okSong(x)) return false;
      const n = norm(x.title); if (n && names.has(n)) return false;
      const a = (split(x.title, x.author).artist || '').toLowerCase(); if (a && (by.get(a) || 0) >= 3) return false;
      ids.add(x.id); if (n) names.add(n); by.set(a, (by.get(a) || 0) + 1); list.push({ id: x.id, title: x.title, author: x.author || '' }); return true; };
  }
  async function radioFrom(seeds, list, heardIds, cap) {
    const take = radioTaker(list, heardIds);
    const r1 = (await Promise.all(seeds.map(id => relatedOf(id).catch(() => [])))).flat();
    const hop = await Promise.all(r1.slice(0, 5).map(x => relatedOf(x.id).catch(() => [])));
    /* what is closest first: a song YouTube relates to several of these lists is nearer the seed than one only a far list names.
       Score = 3 if the seed itself relates it + 1 per second-step list that names it, a little for its place in each list */
    const sc = new Map(), add = (x, w) => { if (!x || !VID.test(x.id)) return; const e = sc.get(x.id) || { x, s: 0 }; e.s += w; sc.set(x.id, e); };
    r1.forEach((x, k) => add(x, 3 + (20 - Math.min(20, k)) / 40)); hop.forEach(h => h.forEach((x, k) => add(x, 1 + (20 - Math.min(20, k)) / 60)));
    for (const e of [...sc.values()].sort((a, b) => b.s - a.s)) { if (list.length >= cap) break; take(e.x); }
    return list;
  }
  let growing = false;
  function radioGrow() {
    const L0 = S.list; if (!L0 || !L0.radio || growing || L0.items.length - L0.i > 5 || L0.items.length > 400) return;
    growing = true;
    const heardIds = new Set(S.history.slice(-50).map(x => x.id));
    radioFrom(L0.items.slice(-3).map(x => x.id), L0.items, heardIds, L0.items.length + 25).then(() => { if (S.list === L0) save(); }).catch(() => {}).finally(() => { growing = false; });
  }
  async function radio(vid, title) {
    vid = String(vid || ''); if (!VID.test(vid)) return { ok: false, bad: true, error: 'Ese no es un vídeo de YouTube.' };
    if (busy) return { ok: false, error: 'Ya estoy cambiando de canción.' };
    const k = known(vid) || {}, seed = { id: vid, title: cleanTitle(k.title || title), author: cleanTitle(k.author || '').slice(0, 80) }, sp = split(seed.title, seed.author);
    const items = [seed];
    try { await radioFrom([vid], items, new Set(S.history.slice(-50).map(x => x.id).filter(x => x !== vid)), RMAX); } catch (e) {}
    if (items.length < 5) return { ok: false, error: 'YouTube no me dio suficientes canciones parecidas a esta. Prueba con otra.' };
    S.queue = []; S.list = { pid: 'radio:' + vid, name: 'Radio · ' + (sp.song || seed.title || 'tu canción').slice(0, 60), items, i: 0, shuffle: false, radio: true }; save();
    const r2 = await next('empieza la radio de ' + (sp.song || seed.title));
    return r2.ok ? { ...r2, radio: S.list && S.list.name, n: items.length } : r2;
  }
  /* a «no me gusta»: kept, taken off his songs, and if it is the one playing, the next one */
  async function dislike(vid, on = true, title) {
    vid = String(vid || ''); if (!VID.test(vid)) return { ok: false, bad: true, error: 'Ese no es un vídeo de YouTube.' };
    const i = L.dislikes.findIndex(x => x.id === vid);
    if (!on) { if (i >= 0) { L.dislikes.splice(i, 1); saveLib(); } return { ok: true, disliked: false }; }
    if (i < 0) { const k = known(vid); L.dislikes.unshift({ id: vid, title: cleanTitle((k && k.title) || title), at: Date.now() }); }
    const li = L.likes.findIndex(x => x.id === vid); if (li >= 0) L.likes.splice(li, 1);
    S.queue = S.queue.filter(x => x.id !== vid); save(); saveLib(); if (RECS) RECS.at = 0;
    if (S.track && S.track.id === vid) { const r = await next('no te gustó la anterior'); return { ok: true, disliked: true, skipped: true, track: r.track }; }
    return { ok: true, disliked: true };
  }
  async function ytFind(q) {
    q = String(q || '').replace(/\s+/g, ' ').trim().slice(0, 120); if (q.length < 2) return [];
    const k = q.toLowerCase(), hit = FIND.get(k); if (hit && Date.now() - hit.at < FIND_MS) return hit.items;
    const items = (await ytPage('https://www.youtube.com/results?search_query=' + encodeURIComponent(q) + '&sp=EgIQAQ%253D%253D&' + LOC)).filter(okSong).slice(0, 20);
    FIND.set(k, { at: Date.now(), items }); if (FIND.size > 120) FIND.delete(FIND.keys().next().value);
    return items;
  }
  /* one search, as he wrote it */
  async function find(q) {
    q = String(q || '').replace(/\s+/g, ' ').trim().slice(0, 160); if (q.length < 2) return { ok: false, bad: true, error: 'Escribe una canción o un artista.' };
    const lk = likedSet();
    try { return { ok: true, q, items: (await ytFind(q)).map(x => ({ ...itemOf(x, lk), dur: x.dur })) }; } catch (e) { return { ok: false, error: String(e.message || e).slice(0, 160) }; }
  }

  /* ── his library: likes and playlists ── */
  const known = vid => { const t = S.track && S.track.id === vid ? S.track : null; return t || [...S.history].reverse().find(h => h.id === vid) || L.likes.find(x => x.id === vid)
    || L.playlists.flatMap(p => p.songs).find(x => x.id === vid) || null; };
  const likedSet = () => new Set(L.likes.map(x => x.id));
  const findList = k => { k = String(k || '').trim(); const n = cleanName(k).toLowerCase(); return L.playlists.find(p => p.id === k) || L.playlists.find(p => p.name.toLowerCase() === n) || null; };
  function like(vid, on = true, title) {
    vid = String(vid || ''); if (!VID.test(vid)) return { ok: false, bad: true, error: 'Ese no es un vídeo de YouTube.' };
    const i = L.likes.findIndex(x => x.id === vid);
    if (!on) { if (i >= 0) { L.likes.splice(i, 1); saveLib(); } return { ok: true, liked: false, id: vid }; }
    if (i >= 0) return { ok: true, liked: true, id: vid };
    const k = known(vid), t = cleanTitle((k && k.title) || title); if (!t) return { ok: false, bad: true, error: 'No sé qué canción es esa.' };
    if (L.likes.length >= MAX_LIKES) return { ok: false, error: `Ya tienes ${MAX_LIKES} canciones: quita alguna antes.` };
    L.likes.unshift({ id: vid, title: t, author: cleanTitle(k && k.author).slice(0, 80), cover: cover(vid), liked_at: Date.now() }); saveLib(); wantLocal(vid);   // liked: to the disk, so it never stalls
    return { ok: true, liked: true, id: vid, title: t };
  }
  function playlist(op, b = {}) {
    const name = cleanName(b.name), p = b.pid != null ? findList(b.pid) : null;
    const taken = (n, not) => L.playlists.some(x => x !== not && x.name.toLowerCase() === n.toLowerCase());
    if (op === 'create') { if (!name) return { ok: false, bad: true, error: 'Ponle un nombre (hasta 40 letras).' };
      if (taken(name)) return { ok: false, bad: true, error: `Ya tienes una playlist «${name}».` };
      if (L.playlists.length >= MAX_LISTS) return { ok: false, error: `Ya tienes ${MAX_LISTS} playlists: borra alguna antes.` };
      const np = { id: 'p' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6), name, created: Date.now(), songs: [] }; L.playlists.push(np); saveLib(); return { ok: true, playlist: np }; }
    if (!p) return { ok: false, bad: true, error: 'Esa playlist no existe.' };
    if (op === 'rename') { if (!name) return { ok: false, bad: true, error: 'Ponle un nombre (hasta 40 letras).' }; if (taken(name, p)) return { ok: false, bad: true, error: `Ya tienes una playlist «${name}».` };
      p.name = name; saveLib(); return { ok: true, playlist: p }; }
    if (op === 'delete') { L.playlists.splice(L.playlists.indexOf(p), 1); if (S.list && S.list.pid === p.id) { S.list = null; save(); } saveLib(); return { ok: true }; }
    const vid = String(b.id || ''); if (!VID.test(vid)) return { ok: false, bad: true, error: 'Ese no es un vídeo de YouTube.' };
    if (op === 'add') { if (p.songs.some(x => x.id === vid)) return { ok: true, playlist: p, already: true };
      if (p.songs.length >= MAX_IN_LIST) return { ok: false, error: `«${p.name}» ya tiene ${MAX_IN_LIST} canciones.` };
      const l = like(vid, true, b.title); if (!l.ok) return l;   // what goes in a playlist is one of his songs
      const k = L.likes.find(x => x.id === vid); p.songs.push({ id: vid, title: k.title, author: k.author || '' }); saveLib(); return { ok: true, playlist: p }; }
    if (op === 'remove') { const i = p.songs.findIndex(x => x.id === vid); if (i >= 0) { p.songs.splice(i, 1); saveLib(); } return { ok: true, playlist: p }; }
    return { ok: false, bad: true, error: 'op: create · rename · delete · add · remove' };
  }
  /* a playlist (or «Mis canciones», newest liked first, as the player lists them) as the queue source, from a song of it if he tapped one */
  async function playList(src, shuffle, from) {
    const p = src === 'mine' ? { id: 'mine', name: 'Mis canciones', songs: L.likes.slice() } : findList(src);
    if (!p) return { ok: false, bad: true, error: 'Esa playlist no existe.' };
    let items = p.songs.filter(x => VID.test(x.id)).map(x => ({ id: x.id, title: x.title, author: x.author || '' }));
    if (!items.length) return { ok: false, error: `«${p.name}» no tiene canciones todavía.` };
    if (busy) return { ok: false, error: 'Ya estoy cambiando de canción.' };
    if (shuffle) { for (let i = items.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [items[i], items[j]] = [items[j], items[i]]; } }
    const at = from ? items.findIndex(x => x.id === from) : -1;
    if (at > 0 && shuffle) items = [items[at], ...items.slice(0, at), ...items.slice(at + 1)];
    /* in order from the song he tapped: the playlist stays whole (the player says «3/10») and plays on from there */
    S.list = { pid: p.id, name: p.name, items: items.slice(0, MAX_LIKES), i: at > 0 && !shuffle ? at : 0, shuffle: !!shuffle }; save();
    return next('empieza tu playlist');
  }
  function itemOf(x, liked) { const s = split(x.title, x.author); return { id: x.id, title: x.title, artist: s.artist, song: s.song, cover: cover(x.id), liked: liked.has(x.id), ...(x.at ? { at: x.at } : {}), ...(x.liked_at ? { liked_at: x.liked_at } : {}) }; }
  function library() {
    const lk = likedSet(), hist = [];
    for (const h of [...S.history].reverse()) { if (!VID.test(h.id) || (hist.length && hist[hist.length - 1].id === h.id)) continue; hist.push(itemOf(h, lk)); }
    return { now: summary(), history: hist.slice(0, 60), likes: L.likes.map(x => itemOf(x, lk)),
      playlists: L.playlists.map(p => ({ id: p.id, name: p.name, created: p.created, n: p.songs.length, songs: p.songs.map(x => itemOf(x, lk)) })),
      dislikes: L.dislikes.slice(0, 60).map(x => itemOf(x, lk)), ...upNext(lk) };
  }
  /* WHAT COMES NEXT, in the order it will sound: his queue, then the rest of the playlist that plays, then where the songs after
     those come from (songs like the one playing, or his vibe) */
  function upNext(lk) {
    const queue = S.queue.map(x => (x.id ? { ...itemOf(x, lk), qid: x.qid } : { qid: x.qid, id: '', title: x.q, song: x.q, artist: 'La busca al llegar su turno', search: true }));
    const list = S.list ? S.list.items.slice(S.list.i, S.list.i + 40).map((x, k) => ({ ...itemOf(x, lk), li: S.list.i + k })) : [];
    return { queue, list, list_name: S.list ? S.list.name : '', list_left: S.list ? Math.max(0, S.list.items.length - S.list.i) : 0,
      after: S.list && S.list.radio ? `La radio sigue sola: al acercarse al final suma canciones parecidas a las últimas` : S.list ? `Al acabar «${S.list.name}», vuelve a tu ambiente: ${S.vibe}` : `Después, canciones parecidas a la que suena, en tu ambiente: ${S.vibe}`, vibe: S.vibe };
  }
  /* his edits: remove · move (to a place) · top (plays next) · play (now) · clear; and on the playlist: skip one · play from one */
  async function editQueue(op, b) {
    const i = S.queue.findIndex(x => x.qid === String(b.qid || ''));
    if (['remove', 'move', 'top', 'play'].includes(op) && i < 0) return { ok: false, error: 'Esa canción ya no está en la cola.' };
    if (op === 'remove') { S.queue.splice(i, 1); save(); return { ok: true }; }
    if (op === 'move' || op === 'top') { const [x] = S.queue.splice(i, 1); const to = op === 'top' ? 0 : Math.max(0, Math.min(S.queue.length, Number(b.to) | 0)); S.queue.splice(to, 0, x); save(); return { ok: true }; }
    if (op === 'play') { const [x] = S.queue.splice(i, 1); S.queue.unshift(x); save(); return next('la elegiste de tu cola'); }   // first in line, and on
    if (op === 'clear') { S.queue = []; save(); return { ok: true }; }
    if (op === 'list_skip' || op === 'list_play') {
      const li = Number(b.li); if (!S.list || !Number.isInteger(li) || li < S.list.i || li >= S.list.items.length) return { ok: false, error: 'Esa canción ya no está en la playlist que suena.' };
      if (op === 'list_skip') { S.list.items.splice(li, 1); save(); return { ok: true }; }   // only for this time it plays: the playlist itself keeps it
      S.list.i = li; save(); return next('tu playlist: ' + S.list.name); }
    if (op === 'list_stop') { S.list = null; save(); return { ok: true }; }
    return { ok: false, bad: true, error: 'op: remove · move · top · play · clear · list_skip · list_play · list_stop' };
  }

  /* ── volume: what the office page asks for, on the player ── */
  async function loud() {
    const v = paused ? 0 : Math.round(vol); if (v === applied) return; applied = v;
    await ev(`(() => { const p = document.querySelector('#movie_player'); if (!p || !p.setVolume) return; p.setVolume(${v}); if (${v} > 0) p.unMute(); })()`).catch(() => { applied = -1; });
  }

  /* ── the loop: every 2 s while it is on and someone listens ── */
  let ticking = false;
  async function tick() {
    if (ticking || !S.on) return; ticking = true;
    try {
      const listening = keepPlaying || Date.now() - heard < LISTEN_MS;
      if (!listening) { if (ws && !paused) { paused = true; await ev(`document.querySelector('#movie_player')?.pauseVideo()`).catch(() => {}); } return; }
      if (!(await connect())) return;
      if (paused) { paused = false; applied = -1; await ev(`document.querySelector('#movie_player')?.playVideo()`).catch(() => {}); }
      if (!S.track) { await next('empieza'); return; }
      const st = await ev(`(() => { const p = document.querySelector('#movie_player'); if (!p || !p.getPlayerState) return null; const v = p.getVideoData();
        const skip = document.querySelector('.ytp-skip-ad-button, .ytp-ad-skip-button, .ytp-ad-skip-button-modern'); if (skip) skip.click();
        const vr = (document.querySelector('#movie_player video') || p).getBoundingClientRect();
        return { hidden: document.visibilityState === 'hidden', crop: [vr.x / innerWidth, vr.y / innerHeight, vr.width / innerWidth, vr.height / innerHeight], st: p.getPlayerState(), t: p.getCurrentTime(), d: p.getDuration(), id: v.video_id, title: v.title, author: v.author, q: p.getPlaybackQuality ? p.getPlaybackQuality() : '', ad: !!document.querySelector('.ad-showing'), url: location.href }; })()`);
      /* loading (a reload, a navigation): give it time — only a tab that stays off a video for ~10 s gets a new song */
      if (!st || !/watch/.test(st.url || '')) { if (++miss >= 5 && !busy) { miss = 0; await next('volvió'); } return; } miss = 0;
      if (st.hidden && !S.audio && Date.now() - placedAt > 15000) await place();
      if (Date.now() - offAt > 15000) keepOff();   // a cheap look (DevTools) every 15 s: if the window came back on a screen, off it goes — no hide/show, no reload, the music goes on
      if (Date.now() - tuckedAt > 600000) tuck();   // every 10 min (was 3): its WMI query and a hide/show of the window are not free for the music
      if (Date.now() - guardedAt > 60000) guardAudio();
      if (st.crop && st.crop[2] > .05) crop = st.crop.map(v => Math.round(v * 1000) / 1000);
      /* a song YouTube's autoplay put on (or the one playing when the server started): its quality capped ONCE — a switch of the video's
         quality never stops the audio, which plays from its own buffer */
      if (st.id && st.q && (S.audio ? st.q !== 'tiny' : !LOW.has(st.q)) && st.q !== 'auto' && litFor !== litKey(st.id)) { litFor = litKey(st.id); capQuality().catch(() => {}); }
      if (st.ad) { if (!adNow) { adNow = true; adsSeen++; }
        await ev(`(() => { const p = document.querySelector('#movie_player'); p && p.mute && p.mute(); const v = document.querySelector('#movie_player video');
          if (v && isFinite(v.duration) && v.duration > 0) { v.playbackRate = 16; v.currentTime = Math.max(v.currentTime, v.duration - .2); } })()`); applied = -1; return; }
      adNow = false;
      /* YouTube's own autoplay put something on: kept if it is a song, skipped if it is a mix or too long — and never while his playlist plays */
      if (st.id && S.track && st.id !== S.track.id) { if (S.list) { await next('sigue tu playlist'); return; }
        const c = { id: st.id, title: st.title, author: st.author, dur: Math.round(st.d || 0) };
        if (okSong(c) && !DIS.has(c.id)) { played(); S.track = { ...c, at: Date.now(), why: 'YouTube la siguió' }; save(); await dress().catch(() => {}); } else { await next(DIS.has(c.id) ? 'saltó una que no te gusta' : 'saltó un mix'); return; } }
      /* a song put on by its id comes with no artist or length: the player says them */
      if (st.id && S.track && st.id === S.track.id && ((!S.track.author && st.author) || (!S.track.dur && st.d > 0) || (!S.track.title && st.title))) {
        S.track.author = S.track.author || st.author || ''; S.track.dur = S.track.dur || Math.round(st.d || 0); S.track.title = S.track.title || st.title || ''; save(); }
      if (st.id && S.track && st.id === S.track.id) pos = { t: Number(st.t) || 0, d: Number(st.d) || 0, at: Date.now() };
      if (st.d > MAX_S + 5 && !busy && !(S.track && S.track.chosen)) { await next('era demasiado larga'); return; }
      if (st.st === 0 || (st.d > 0 && st.t >= st.d - .6)) { await next('sigue'); return; }
      if (st.st === 2 && !paused) await ev(`document.querySelector('#movie_player')?.playVideo()`).catch(() => {});
      await loud();
      /* the screencast only while a page draws the screen (asks for frames) */
      const want = !S.audio && Date.now() - wantFrames < 5000;
      if (want && !casting) { casting = true; await send('Page.startScreencast', { format: 'jpeg', quality: 55, maxWidth: 640, maxHeight: 360, everyNthFrame: 3 }   /* the video is 360p (LITE): a bigger frame only cost the PC encoding pixels that are not there */).catch(() => { casting = false; }); }
      else if (!want && casting) { casting = false; await send('Page.stopScreencast').catch(() => {}); }
    } catch (e) { /* Brave went away: the next tick starts it again */ } finally { ticking = false; }
  }
  const ticker = setInterval(tick, 2000); ticker.unref();
  /* the app is closing: the song stops now (never left playing in a window nobody can reach) */
  function shutdown() { clearInterval(ticker); save(); if (ws) { ev(`document.querySelector('#movie_player')?.pauseVideo()`).catch(() => {}); try { ws.close(); } catch (e) {} } }

  const json = (res, code, j) => { res.writeHead(code, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' }); res.end(JSON.stringify(j)); };
  const body = req => new Promise(r => { let b = ''; req.on('data', c => { b += c; if (b.length > 1e5) req.destroy(); }); req.on('end', () => { try { r(JSON.parse(b || '{}')); } catch (e) { r({}); } }); });
  function summary() { const t = S.track, sp = t ? split(t.title, t.author) : { artist: '', song: '' };
    return { on: S.on, audio: !!S.audio, ads_seen: adsSeen, shields: SH.status(), playing: !!(t && S.on && !paused && (keepPlaying || Date.now() - heard < LISTEN_MS)), title: t ? t.title : '', author: t ? t.author : '', id: t ? t.id : '', at: t ? t.at : 0, dur: t ? t.dur : 0, why: t ? t.why || '' : '', vibe: S.vibe, queue: S.queue.slice(0, 10).map(q => (typeof q === 'string' ? q : q.title || q.q || q.id)), history: S.history.slice(-12).reverse(), note,
      artist: sp.artist, song: sp.song, liked: !!(t && L.likes.some(x => x.id === t.id)), disliked: !!(t && DIS.has(t.id)), dislikes: L.dislikes.length, pos,
      list: S.list ? { pid: S.list.pid, name: S.list.name, i: S.list.i, n: S.list.items.length, shuffle: S.list.shuffle, radio: !!S.list.radio } : null }; }
  async function handle(req, res, u) {
    if (u.pathname === '/dj/watch') { res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' }); res.end(LOCAL_PAGE); return true; }
    { const m = /^\/dj\/file\/([A-Za-z0-9_-]{11})\.mp4$/.exec(u.pathname); if (m) { const f = cached(m[1]); if (!f) { res.writeHead(404); res.end(); return true; }
      const size = fs.statSync(f).size, rg = /^bytes=(\d*)-(\d*)$/.exec(String(req.headers.range || ''));
      if (rg && (rg[1] || rg[2])) { const a = rg[1] ? +rg[1] : size - +rg[2], b = rg[1] && rg[2] ? Math.min(+rg[2], size - 1) : size - 1;
        if (a >= size || a > b) { res.writeHead(416, { 'Content-Range': 'bytes */' + size }); res.end(); return true; }
        res.writeHead(206, { 'Content-Type': 'video/mp4', 'Content-Length': b - a + 1, 'Content-Range': `bytes ${a}-${b}/${size}`, 'Accept-Ranges': 'bytes' }); fs.createReadStream(f, { start: a, end: b }).pipe(res); return true; }
      res.writeHead(200, { 'Content-Type': 'video/mp4', 'Content-Length': size, 'Accept-Ranges': 'bytes' }); fs.createReadStream(f).pipe(res); return true; } }
    if (!u.pathname.startsWith('/api/dj')) return false;
    if (u.pathname === '/api/dj' && req.method === 'GET') { json(res, 200, summary()); return true; }
    if (u.pathname === '/api/dj/library' && req.method === 'GET') { json(res, 200, library()); return true; }
    if (u.pathname === '/api/dj/feed' && req.method === 'GET') { try { json(res, 200, await feedPage(Math.max(0, Math.min(200, Number(u.searchParams.get('page')) || 0)), u.searchParams.get('fresh') === '1')); } catch (e) { json(res, 200, { ok: false, error: 'YouTube no contestó.', items: [] }); } return true; }
    if (u.pathname === '/api/dj/recs' && req.method === 'GET') { try { json(res, 200, await recs(u.searchParams.get('fresh') === '1')); } catch (e) { json(res, 200, { ok: false, error: 'YouTube no contestó.', shelves: [] }); } return true; }
    if (u.pathname === '/api/dj/frame') { wantFrames = Date.now(); if (S.audio || !frame || Date.now() - frameAt > 8000) { res.writeHead(204, { 'Cache-Control': 'no-store' }); res.end(); return true; }
      res.writeHead(200, { 'Content-Type': 'image/jpeg', 'Cache-Control': 'no-store', 'X-Frame-At': String(frameAt), 'X-Crop': crop.join(',') }); res.end(frame); return true; }
    /* «I'm gone» (the page closing: navigator.sendBeacon, which cannot send headers): nobody listens any more, so the music
       pauses NOW, not minutes later (2026-12-01, the owner closed the tab and the song went on). It can only stop the music. */
    if (u.pathname === '/api/dj/bye' && req.method === 'POST') { heard = 0; json(res, 200, { ok: true }); tick().catch(() => {}); return true; }
    if (req.method !== 'POST' || req.headers['x-dj'] !== '1') { json(res, 403, { ok: false }); return true; }
    const b = await body(req);
    if (u.pathname === '/api/dj/listen') { heard = Date.now(); vol = Math.max(0, Math.min(100, Number(b.vol) || 0)); if (b.visible === false) vol = 0; loud().catch(() => {}); json(res, 200, { ok: true }); return true; }
    /* his library (the page's player, public/djplayer.js) */
    if (u.pathname === '/api/dj/mode') { json(res, 200, await setAudio(b.audio)); return true; }
    /* the player's bar, dragged: that moment of the song (YouTube's player and the local page both answer seekTo) */
    if (u.pathname === '/api/dj/seek') { const t = Number(b.t);
      if (!Number.isFinite(t) || t < 0) { json(res, 400, { ok: false, error: 'Ese momento no existe.' }); return true; }
      if (!S.track || !ws) { json(res, 200, { ok: false, error: 'No está sonando nada.' }); return true; }
      const ok = await ev(`(() => { const p = document.querySelector('#movie_player'); if (!p || !p.seekTo) return false; p.seekTo(${t}, true); return true; })()`).catch(() => false);
      if (ok) pos = { t, d: pos.d, at: Date.now() };
      json(res, 200, ok ? { ok: true, t } : { ok: false, error: 'No pude moverla.' }); return true; }
    if (u.pathname === '/api/dj/like') { const r = like(b.id, b.on !== false, b.title); json(res, r.bad ? 400 : 200, r); return true; }
    if (u.pathname === '/api/dj/dislike') { const r = await dislike(b.id, b.on !== false, b.title); json(res, r.bad ? 400 : 200, r); return true; }
    if (u.pathname === '/api/dj/radio') { const r2 = await radio(b.id, b.title); json(res, r2.bad ? 400 : 200, r2); return true; }
    if (u.pathname === '/api/dj/playlist') { const r = playlist(String(b.op || ''), b); json(res, r.bad ? 400 : 200, r); return true; }
    /* the player's song search, and «+ cola» of one of its results (that very video, after the song that plays) */
    if (u.pathname === '/api/dj/find') { const r = await find(b.q); json(res, r.bad ? 400 : 200, r); return true; }
    if (u.pathname === '/api/dj/queue') { const vid = String(b.id || ''); if (!VID.test(vid)) { json(res, 400, { ok: false, error: 'Ese no es un vídeo de YouTube.' }); return true; }
      if (S.queue.length >= 30) { json(res, 200, { ok: false, error: 'La cola ya tiene 30 canciones.' }); return true; }
      S.queue.push(QN({ id: vid, title: cleanTitle((known(vid) || {}).title || b.title), author: cleanTitle(b.author).slice(0, 80) })); save(); json(res, 200, { ok: true, n: S.queue.length }); return true; }
    /* EDIT what comes next (the player's «Cola»): his queue by qid, and the rest of the playlist that plays by its place in it */
    if (u.pathname === '/api/dj/queue/edit') { const r = await editQueue(String(b.op || ''), b); json(res, r.bad ? 400 : 200, r); return true; }
    if (u.pathname === '/api/dj/play') { let r;
      if (b.id != null && b.pid == null && !b.mine) { const vid = String(b.id); r = !VID.test(vid) ? { ok: false, bad: true, error: 'Ese no es un vídeo de YouTube.' } : await playId(vid, cleanTitle((known(vid) || {}).title || b.title), 'la elegiste tú'); }
      else if (b.mine || b.pid != null) r = await playList(b.mine ? 'mine' : String(b.pid), !!b.shuffle, VID.test(String(b.from || '')) ? String(b.from) : '');
      else r = { ok: false, bad: true, error: 'play: { id } · { pid, shuffle, from } · { mine: true, shuffle, from }' };
      json(res, r.bad ? 400 : 200, r); return true; }
    if (u.pathname !== '/api/dj') { json(res, 404, { ok: false, error: 'No existe.' }); return true; }
    const r = await command(String(b.cmd || ''), b.q, b); json(res, r.bad ? 400 : 200, r); return true;
  }
  /* one order, from the page, his chat (djctl.cjs) or his console's box */
  async function command(cmd, q, b = {}) {
    q = String(q || '').trim().slice(0, 160);
    if (cmd === 'next') return next('la pediste cambiar');
    if (cmd === 'play' && q) return playQuery(q);
    /* again, from the history: that very video */
    if (cmd === 'replay' && q) { const h = [...S.history].reverse().find(x => x.id === q); if (!h) return { ok: false, error: 'Esa ya no está en su historial.' };
      return playId(h.id, h.title, 'otra vez, desde el historial'); }
    if (cmd === 'queue' && q) { S.queue.push(QN(q)); save(); return { ok: true, queue: S.queue }; }
    if (cmd === 'vibe' && q) { S.vibe = q; S.queue = []; S.list = null; save(); return next('cambió el ambiente a ' + q); }
    /* his library, for his chat: like / unlike (the song that plays, or an id) · mine [shuffle] · likes · playlist <op> "<name>" */
    if (cmd === 'like' || cmd === 'unlike') { const vid = q || (S.track && S.track.id) || ''; if (!vid) return { ok: false, error: 'No está sonando nada.' }; return like(vid, cmd === 'like'); }
    if (cmd === 'likes') return { ok: true, likes: L.likes.slice(0, 50).map(x => ({ id: x.id, title: x.title })), total: L.likes.length };
    if (cmd === 'mine') return playList('mine', /^(shuffle|aleatori|mezcl)/i.test(q), '');
    if (cmd === 'playlist') { const op = String(b.op || '').toLowerCase(), name = q;
      if (op === 'list' || !op) return { ok: true, playlists: L.playlists.map(p => ({ name: p.name, songs: p.songs.length })) };
      if (op === 'play' || op === 'shuffle') return playList(name, op === 'shuffle', '');
      if (op === 'new' || op === 'create') return playlist('create', { name });
      if (op === 'add') { if (!S.track) return { ok: false, error: 'No está sonando nada.' }; const p = findList(name); if (!p) return { ok: false, error: `No tienes una playlist «${name}».` }; return playlist('add', { pid: p.id, id: S.track.id }); }
      return { ok: false, bad: true, error: 'playlist: list · play "<nombre>" · shuffle "<nombre>" · new "<nombre>" · add "<nombre>"' }; }
    if (cmd === 'audio') return setAudio(!/^(off|no|0|false|video|v[ií]deo)$/i.test(q));
    if (cmd === 'stop') { S.on = false; save(); await ev(`document.querySelector('#movie_player')?.pauseVideo()`).catch(() => {}); return { ok: true }; }
    if (cmd === 'start') { S.on = true; save(); tick(); return { ok: true }; }
    return { ok: false, bad: true, error: 'cmd: next · play <q> · queue <q> · vibe <q> · audio on|off · stop · start · like · unlike · likes · mine · playlist' };
  }
  return { handle, summary, command, shutdown };
};
