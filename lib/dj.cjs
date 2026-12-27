/* Mini DJ — THE HANDS, on a computer. What plays, what follows it and every list is the brain's (core/brain.js, the same copy on every Mini
   DJ); this file gives it a player, a network and a disk, and its HTTP.

     const DJ = require('./lib/dj.cjs')({ dataDir, httpPort, cdpPort, browser, ytdlp, ffmpeg, vibe, keepPlaying, listenMs, hl, gl, shields, guard, embedded })
     DJ.handle(req, res, u) → true when it answered: /api/dj… (core/brain.js lists them), and what only a computer has:
                              GET /api/dj/frame (the video, a JPEG) · POST /api/dj/mode { audio } (solo audio) · POST /api/dj/bye (the page closed) ·
                              /dj/watch and /dj/file (the songs that play from the disk)
     DJ.command(cmd, q, body) · DJ.summary() · DJ.shutdown()
     guard  the header every POST must carry as «1» (x-dj): a page on another site cannot send it without a CORS preflight, which this
            server never allows

   HOW IT PLAYS. Its own Chromium browser (Brave recommended: its Shields block YouTube's ads; Chrome, Edge or Chromium work too),
   with a profile of its own (dataDir/profile), started off-screen with its DevTools port open (127.0.0.1 only). One tab on YouTube,
   driven through that port: a watch page and the player's own API (#movie_player: state, time, duration, the video's data, volume).
   The video fills that tab (an injected style), and the tab's own screencast is the live video view.
   HOW LOUD. The page says how loud (POST /api/dj/listen, every few seconds) and the player's volume follows. No page listening for
   `listenMs`: it pauses (never, with keepPlaying); back: it plays. */
'use strict';
const fs = require('fs'), os = require('os'), path = require('path'), { spawn, execFile } = require('child_process');
const brain = require('../core/brain.js');

/* the browsers it can drive, in order of preference (Brave first: no YouTube ads) */
const L_ = process.env.LOCALAPPDATA || '', PF = process.env.PROGRAMFILES || 'C:\\Program Files', PF86 = process.env['PROGRAMFILES(X86)'] || 'C:\\Program Files (x86)';
const BROWSERS = process.platform === 'win32' ? [
    path.join(PF, 'BraveSoftware', 'Brave-Browser', 'Application', 'brave.exe'), path.join(L_, 'BraveSoftware', 'Brave-Browser', 'Application', 'brave.exe'),
    path.join(PF, 'Google', 'Chrome', 'Application', 'chrome.exe'), path.join(L_, 'Google', 'Chrome', 'Application', 'chrome.exe'),
    path.join(PF86, 'Microsoft', 'Edge', 'Application', 'msedge.exe'), path.join(PF, 'Microsoft', 'Edge', 'Application', 'msedge.exe')]
  : process.platform === 'darwin' ? ['/Applications/Brave Browser.app/Contents/MacOS/Brave Browser', '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    '/Applications/Chromium.app/Contents/MacOS/Chromium', '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge']
  : ['/usr/bin/brave-browser', '/usr/bin/brave', '/snap/bin/brave', '/usr/bin/google-chrome', '/usr/bin/google-chrome-stable', '/usr/bin/chromium', '/usr/bin/chromium-browser', '/snap/bin/chromium', '/usr/bin/microsoft-edge'];
const isFile = f => { try { return fs.statSync(f).isFile(); } catch (e) { return false; } };
/* a program on the PATH (yt-dlp, ffmpeg), or '' */
function onPath(name) { for (const d of String(process.env.PATH || '').split(path.delimiter)) for (const e of process.platform === 'win32' ? ['.exe', '.cmd', ''] : ['']) { const f = path.join(d, name + e); if (isFile(f)) return f; } return ''; }
const nap = ms => new Promise(r => setTimeout(r, ms));
const VID = /^[A-Za-z0-9_-]{11}$/;
/* in the tab: an error it shows («Video unavailable», «An error occurred») */
const ERR = `[...document.querySelectorAll('.ytp-error, yt-playability-error-supported-renderers, ytd-background-promo-renderer')].some(e => e.offsetWidth > 0 && e.offsetHeight > 0)`;

module.exports = function dj({ dataDir, httpPort = 4848, cdpPort = 9334, browser = '', ytdlp = '', ffmpeg = '', vibe = 'pop latino actual', keepPlaying = false, listenMs = 150000, hl = 'es', gl = 'MX', browserArgs = [], shields = 'auto', guard = 'x-dj', embedded = null } = {}) {
  /* listenMs: a background tab is throttled to about one call a minute, so it waits well over one before it pauses.
     EMBEDDED (the desktop app, desktop/main.cjs): the player is a hidden window of the app itself, reached on the same DevTools
     port — no browser is started, no other page is closed (the app's own window is one), and the window is the app's to
     place: { onAudio(on) } hides it in solo audio and shows it (invisibly) for video. */
  const PORT = cdpPort, HOST = `http://127.0.0.1:${httpPort}`;
  const DIR = path.resolve(dataDir || path.join(__dirname, '..', 'data')), PROF = path.join(DIR, 'profile'), CACHE = path.join(DIR, 'cache');
  try { fs.mkdirSync(CACHE, { recursive: true }); } catch (e) {}
  const read = name => { try { return fs.readFileSync(path.join(DIR, name + '.json'), 'utf8'); } catch (e) { return ''; } };
  const write = (name, text) => { const f = path.join(DIR, name + '.json'); try { fs.writeFileSync(f + '.tmp', text); fs.renameSync(f + '.tmp', f); } catch (e) {} };

  /* ── THEIR SONGS, ON THIS PC: every liked song is downloaded once (yt-dlp: the 360p picture and its sound, joined into one mp4 by ffmpeg)
     into dataDir/cache/<id>.mp4, one at a time, in the background. When one of those is put on, the tab opens /dj/watch?v=<id> from this
     server instead of YouTube: a page whose #movie_player answers the same calls YouTube's player does, so nothing else changes, and the
     song plays from the disk, with no network to stall it. ── */
  const YTDLP = ytdlp || onPath('yt-dlp'), FFMPEG = ffmpeg || onPath('ffmpeg');   // YouTube serves picture and sound apart: ffmpeg joins them
  const cached = id => { if (!VID.test(String(id || ''))) return ''; const f = path.join(CACHE, id + '.mp4'); try { return fs.statSync(f).size > 200000 ? f : ''; } catch (e) { return ''; } };
  const dlQ = [], dlFail = new Map(); let dlBusy = false, theirs = new Set(), warm = false;
  const wantLocal = id => { if (cached(id) || dlQ.includes(id) || (dlFail.get(id) || 0) >= 2) return; dlQ.push(id); pumpDl(); };
  function pumpDl() { if (dlBusy || !dlQ.length || !YTDLP || !isFile(YTDLP)) return; const id = dlQ.shift(); if (cached(id)) return pumpDl(); dlBusy = true;
    const tmp = path.join(CACHE, id + '.tmp.mp4'), drop = () => { try { fs.unlinkSync(tmp); } catch (e) {} }, lost = () => { dlFail.set(id, (dlFail.get(id) || 0) + 1); drop(); }; drop();
    execFile(YTDLP, ['-f', 'bv*[height<=360][vcodec^=avc1]+ba[ext=m4a]/bv*[height<=360]+ba/18', '--merge-output-format', 'mp4', ...(FFMPEG ? ['--ffmpeg-location', FFMPEG] : []), '--no-playlist', '--no-part', '--quiet', '--no-warnings', '--socket-timeout', '20', '-o', tmp, 'https://www.youtube.com/watch?v=' + id],
      { windowsHide: true, timeout: 6 * 60000 }, err => { try { if (!err && fs.statSync(tmp).size > 200000) fs.renameSync(tmp, path.join(CACHE, id + '.mp4')); else lost(); } catch (e) { lost(); } dlBusy = false; setTimeout(pumpDl, 1500); }); }
  setTimeout(() => { warm = true; theirs.forEach(wantLocal); }, 20000).unref();     // all of them, once everything has started
  const LOCAL_PAGE = '<!doctype html><html><head><meta charset="utf-8"><title>DJ</title><style>html,body{margin:0;background:#000;height:100%;overflow:hidden}.dj-audio video{display:none}#movie_player,#movie_player video{position:fixed;inset:0;width:100%;height:100%;object-fit:contain;background:#000}</style></head>'
    + '<body><div id="movie_player"><video playsinline preload="auto"></video></div><script>' + String.raw`
const q = new URLSearchParams(location.search), id = q.get('v') || '', p = document.getElementById('movie_player'); let ended = false, v = document.querySelector('video');
if (q.get('a') === '1') { const a = document.createElement('audio'); a.preload = 'auto'; v.replaceWith(a); v = a; }
if (q.has('vol')) v.volume = Math.max(0, Math.min(1, (+q.get('vol') || 0) / 100));
v.src = '/dj/file/' + encodeURIComponent(id) + '.mp4'; const t0 = +q.get('t') || 0; v.addEventListener('loadedmetadata', () => { if (t0) v.currentTime = t0; }, { once: true });
v.addEventListener('ended', () => { ended = true; });
Object.assign(p, { getPlayerState: () => ended ? 0 : v.paused ? 2 : v.readyState < 3 ? 3 : 1, getCurrentTime: () => v.currentTime, getDuration: () => isFinite(v.duration) ? v.duration : 0,
  getVideoData: () => ({ video_id: id, title: q.get('title') || '', author: q.get('author') || '' }), setVolume: x => { v.volume = Math.max(0, Math.min(1, x / 100)); }, getVolume: () => Math.round(v.volume * 100),
  mute: () => { v.muted = true; }, unMute: () => { v.muted = false; }, isMuted: () => v.muted, playVideo: () => { ended = false; v.play().catch(() => {}); }, pauseVideo: () => v.pause(), seekTo: s => { v.currentTime = s; },
  getPlaybackQuality: () => 'medium', setPlaybackQualityRange: () => {}, unloadModule: () => {} });
v.play().catch(() => {});` + '</' + 'script></body></html>';

  /* Brave's ad blocker (lib/shields.cjs): its lists and scriptlets, from the Brave on this PC or from the public sources Brave uses */
  const SH = require('./shields.cjs')({ dataDir: DIR, mode: shields, log: m => console.error('[mini-dj] ' + m) });
  setImmediate(() => SH.load().catch(() => {}));   // after the server is listening: reading the lists takes a second or two

  /* ── the browser and its DevTools port ── */
  let crop = [0, 0, 1, 1], ws = null, wsReady = null, id = 0, frame = null, frameAt = 0, casting = false, wantFrames = 0, trouble = ''; const pend = new Map();
  const devtools = p => fetch(`http://127.0.0.1:${PORT}${p}`, { signal: AbortSignal.timeout(2500) });
  async function tabs() { try { return await (await devtools('/json')).json(); } catch (e) { return null; } }
  async function ensureBrowser() {
    let t = await tabs(); if (t || embedded) return t;
    const b = [browser, ...BROWSERS].filter(Boolean).find(isFile); if (!b) { trouble = 'No encontré Brave, Chrome ni Edge. Instala Brave o indica la ruta con MINIDJ_BROWSER.'; return null; }
    const ch = spawn(b, [`--remote-debugging-port=${PORT}`, '--remote-debugging-address=127.0.0.1', `--user-data-dir=${PROF}`, '--no-first-run', '--no-default-browser-check',
      '--autoplay-policy=no-user-gesture-required', '--disable-background-timer-throttling', '--disable-renderer-backgrounding', '--disable-backgrounding-occluded-windows',
      '--window-position=-12000,-12000', '--window-size=1280,720', '--hide-crash-restore-bubble', '--disable-session-crashed-bubble', ...browserArgs, 'https://www.youtube.com/'], { detached: true, stdio: 'ignore', windowsHide: false });
    ch.unref(); if (ch.on) ch.on('error', () => {});
    for (let i = 0; i < 60 && !((t = await tabs()) && t.some(x => x.type === 'page')); i++) await nap(250);   // its port answers before its tab is there
    keepOff(); tuck(); setTimeout(tuck, 2500);
    return t;
  }
  async function connect() {
    if (ws && ws.readyState === 1) return true;
    if (wsReady) return wsReady;
    wsReady = (async () => {
      trouble = ''; const t = await ensureBrowser(), isPlayer = x => x.type === 'page' && (/youtube|about:blank|newtab/.test(x.url) || x.url.startsWith(HOST + '/dj/'));
      const tab = t && (t.find(isPlayer) || (!embedded && t.find(x => x.type === 'page')));
      if (!tab) return false;
      /* ONE tab only: another one left open would go on playing by itself (YouTube's autoplay), out of reach of pause and of the volume.
         Every other page of the DJ's own profile is closed. */
      if (!embedded) for (const x of t) if (x.type === 'page' && x.id !== tab.id) await devtools('/json/close/' + x.id).catch(() => {});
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
      if (shields !== 'off' && !(await SH.attach(send).catch(() => false))) await send('Page.addScriptToEvaluateOnNewDocument', { source: ADBLOCK }).catch(() => {});   // no lists yet (first start, offline): the minimal pruning below
      tabId = tab.id; await place();
      tellAudio(); return true;
    })().finally(() => { wsReady = null; });
    return wsReady;
  }
  const send = (method, params = {}) => new Promise((res, rej) => { if (!ws || ws.readyState !== 1) return rej(new Error('no tab')); const i = ++id; const tm = setTimeout(() => { pend.delete(i); rej(new Error('timeout ' + method)); }, 15000);
    pend.set(i, m => { clearTimeout(tm); m.error ? rej(new Error(String(m.error.message || m.error))) : res(m.result); }); ws.send(JSON.stringify({ id: i, method, params })); });
  const ev = async x => { const r = await send('Runtime.evaluate', { expression: x, returnByValue: true, awaitPromise: true }); return r && r.result ? r.result.value : undefined; };
  const onPlayer = code => ev(`(() => { const p = document.querySelector('#movie_player'); if (!p) return false; ${code}; return true; })()`);
  async function waitFor(expr, ms) { const end = Date.now() + ms; while (Date.now() < end) { try { if (await ev(expr)) return true; } catch (e) {} await nap(350); } return false; }

  /* orders to the browser itself (its windows, its processes), not to its tab: a connection that opens and closes */
  async function onBrowser(work) {
    try { const v = await (await devtools('/json/version')).json(), b = new WebSocket(v.webSocketDebuggerUrl); await new Promise((ok, no) => { b.onopen = ok; b.onerror = no; setTimeout(no, 4000); });
      let n = 0; const call = (method, params) => new Promise(ok => { const i = ++n; b.onmessage = e => { const m = JSON.parse(e.data); if (m.id === i) ok(m.result || {}); }; b.send(JSON.stringify({ id: i, method, params })); setTimeout(() => ok({}), 4000); });
      try { await work(call); } finally { b.close(); }
    } catch (e) {}
  }
  /* its window: normal and OFF the screen (left of it), never minimized or hidden — a hidden tab draws no frames, so no live video; and
     never in the way (Brave restores the last window state, maximized on the monitor) */
  let tabId = '', placedAt = 0, tuckedAt = 0, offAt = 0, guardedAt = 0; const OFF = -12000, AWAY = { left: OFF, top: OFF, width: 1280, height: 720 };
  /* no taskbar button, no Alt+Tab, never the focus, far off every monitor — but still SHOWN (lib/win/hide-window.ps1) */
  function tuck() { tuckedAt = Date.now(); if (process.platform !== 'win32' || embedded) return; execFile('powershell', ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', path.join(__dirname, 'win', 'hide-window.ps1'), '-Profile', PROF], { windowsHide: true, timeout: 30000 }, () => {}); }
  async function place() {
    if (embedded) return; placedAt = Date.now();
    await onBrowser(async call => { const w = await call('Browser.getWindowForTarget', { targetId: tabId }); if (!w.windowId) return; const was = w.bounds || {};
      await call('Browser.setWindowBounds', { windowId: w.windowId, bounds: { windowState: 'normal' } }); await call('Browser.setWindowBounds', { windowId: w.windowId, bounds: AWAY }); tuck();   // moved off in the same call: «normal» puts it back where it was, on the monitor, and the tuck (a PowerShell) takes seconds
      /* resized: YouTube's layout stays broken until the page loads again — loaded again where the song was, but NEVER while a song is
         playing: a reload cuts it for 2–3 s. The picture may look odd until the next song; the music never stops for it. */
      if (was.windowState !== 'normal' || was.width !== AWAY.width || was.height !== AWAY.height) await ev(`(() => { const p = document.querySelector('#movie_player'); if (p && p.getVideoData && /watch/.test(location.href) && p.getPlayerState() !== 1) location.href = (location.hostname === '127.0.0.1' ? '/dj/watch?v=' : 'https://www.youtube.com/watch?v=') + p.getVideoData().video_id + '&t=' + Math.floor(p.getCurrentTime()); })()`).catch(() => {}); });
  }
  /* NEVER ON THE SCREEN: Brave restores its last window state, and Windows pulls a window back onto a monitor now and then. Every window of
     the DJ's browser is looked at through its DevTools; one that is on a screen or not «normal» is moved off with ONE bounds call.
     In SOLO AUDIO it is MINIMIZED: nothing drawn, and Chrome stops decoding the video of a page nobody sees. The audio plays on. */
  async function keepOff() {
    if (embedded) return; offAt = Date.now(); const t = (await tabs()) || [];
    await onBrowser(async call => { const seen = new Set();
      for (const x of t) { if (x.type !== 'page') continue; const w = await call('Browser.getWindowForTarget', { targetId: x.id }); if (!w.windowId || seen.has(w.windowId)) continue; seen.add(w.windowId);
        const bd = w.bounds || {}, put = bounds => call('Browser.setWindowBounds', { windowId: w.windowId, bounds });
        if (solo()) { if (bd.windowState !== 'minimized') await put({ windowState: 'minimized' }); continue; }
        if (bd.windowState !== 'normal') await put({ windowState: 'normal' });
        if (bd.windowState !== 'normal' || bd.left > OFF / 2 || bd.top > OFF / 2) await put(AWAY); } });
  }
  /* THE MUSIC'S OWN ROOM: at normal priority the player fights everything else on the PC for the CPU, and its audio runs dry. Its audio
     service gets HIGH priority and the tab and the browser ABOVE NORMAL (os.setPriority; the processes come from the browser's own
     DevTools). Checked every minute: it starts new ones as it goes. */
  const PRIO = os.constants.priority, guarded = new Map();
  async function guardAudio() {
    if (embedded) return; guardedAt = Date.now();
    await onBrowser(async call => { for (const p of (await call('SystemInfo.getProcessInfo')).processInfo || []) {
      const want = /audio/i.test(p.type) ? PRIO.PRIORITY_HIGH : ['browser', 'renderer', 'GPU'].includes(p.type) ? PRIO.PRIORITY_ABOVE_NORMAL : null;
      if (want === null || guarded.get(p.id) === want) continue;
      try { os.setPriority(p.id, want); guarded.set(p.id, want); } catch (e) {} } });
  }

  /* ── ADS. The blocker is Brave's (lib/shields.cjs). Two nets under it:
     - ADBLOCK, only while Brave's lists are not there yet (a first start without network): the core of what Brave's YouTube rules do,
       deleting the ads from the video's own data (adPlacements, playerAds, adSlots) before YouTube's player reads them;
     - an ad that still shows (.ad-showing) is muted, skipped when it can be, and run to its end at 16× (in look). ── */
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
  /* A LIGHT VIDEO. YouTube serves AV1 at 720p when it can (the heaviest codec to decode), and on a busy PC the audio runs dry. The DJ asks
     for H.264 (decoded by the GPU on any PC) at 360p at most: before YouTube's scripts run on every page, VP9 and AV1 are «not supported»
     (h264ify's trick) and the stored quality is 360p; on each song the player's range is capped. The AUDIO is a separate stream and is
     never touched by any of this. */
  const LITE = `(() => { try {
      const no = t => /vp0?9|av01|vp8/i.test(String(t || ''));
      const MS = window.MediaSource; if (MS && MS.isTypeSupported) { const f = MS.isTypeSupported.bind(MS); MS.isTypeSupported = t => no(t) ? false : f(t); }
      const MSM = window.ManagedMediaSource; if (MSM && MSM.isTypeSupported) { const g = MSM.isTypeSupported.bind(MSM); MSM.isTypeSupported = t => no(t) ? false : g(t); }
      const cp = HTMLMediaElement.prototype.canPlayType; HTMLMediaElement.prototype.canPlayType = function (t) { return no(t) ? '' : cp.call(this, t); };
      const now = Date.now(); const ql = localStorage.getItem('minidj-audio') === '1' ? 144 : 360; localStorage.setItem('yt-player-quality', JSON.stringify({ data: JSON.stringify({ quality: ql, previousQuality: ql }), expiration: now + 31536e6, creation: now }));
    } catch (e) {} })()`;
  const LOW = new Set(['tiny', 'small', 'medium']);
  /* SOLO AUDIO: no screencast, YouTube's video at its smallest (144p) and not drawn at all, and a song from the disk played by an
     <audio> element (no frame decoded). Switching never reloads the song that plays: the range and the class change in place. */
  let litFor = ''; const solo = () => !!dj.state.audio, litKey = v => v + (solo() ? ':a' : '');
  const capQuality = () => ev(`(() => { const a = ${solo()}; document.documentElement.classList.toggle('dj-audio', a); try { localStorage.setItem('minidj-audio', a ? '1' : '0'); } catch (e) {}
    const p = document.querySelector('#movie_player'); if (p && p.setPlaybackQualityRange) { p.setPlaybackQualityRange('tiny', a ? 'tiny' : 'medium'); return true; } })()`);
  const tellAudio = () => { if (embedded && embedded.onAudio) try { embedded.onAudio(solo()); } catch (e) {} };
  async function setAudio(on) { dj.state.audio = !!on; dj.save(); litFor = ''; if (ws) await capQuality().catch(() => {}); if (solo()) frame = null; keepOff(); tellAudio(); return { ok: true, audio: solo() }; }   // keepOff: minimized in audio mode, back to normal (and off-screen) for video
  /* what the live view shows is the VIDEO of that tab: YouTube's chrome, captions and overlays hidden; where the video sits in the tab is measured
     every look (crop, 0–1 of the tab) and goes with each frame, so the page draws exactly that rectangle */
  const dress = () => ev(`(()=>{ if (!/watch/.test(location.href) || document.getElementById('mo-dj')) return; const s = document.createElement('style'); s.id = 'mo-dj';
    s.textContent = '.ytp-chrome-bottom,.ytp-chrome-top,.ytp-gradient-top,.ytp-gradient-bottom,.ytp-ce-element,.ytp-pause-overlay,.ytp-paid-content-overlay,.ytp-endscreen-content,.ytp-autonav-endscreen,.ytp-caption-window-container,.caption-window,.ytp-caption-segment,.ytp-unmute,.ytp-bezel,.ytp-spinner,.ytp-cued-thumbnail-overlay,.ytp-watermark,ytd-popup-container,tp-yt-paper-dialog,#cinematics,#cinematics-container{display:none!important}.dj-audio #movie_player video{display:none!important}.dj-audio ytd-app>*:not(#content),.dj-audio #content>*:not(ytd-page-manager),.dj-audio #secondary,.dj-audio #below,.dj-audio ytd-masthead,.dj-audio tp-yt-app-drawer{display:none!important}';
    document.head.appendChild(s); try { document.querySelector('#movie_player').unloadModule('captions'); } catch (e) {} })()`);

  /* ── THE PLAYER the brain puts songs on: that tab ── */
  const player = {
    ready: connect, why: () => trouble, has: v => !!cached(v),
    async load(c, { from = 0, play = true, volume = 100 } = {}) {
      const local = !!cached(c.id);   // on the disk: from this server, never stalled by the network
      await send('Page.navigate', { url: (local ? `${HOST}/dj/watch?v=${c.id}&title=${encodeURIComponent(c.title)}&author=${encodeURIComponent(c.author)}&vol=${volume}${solo() ? '&a=1' : ''}` : 'https://www.youtube.com/watch?v=' + c.id) + (from ? '&t=' + from + (local ? '' : 's') : '') });
      await waitFor(`(() => { const p = document.querySelector('#movie_player'); return (p && p.getPlayerState && p.getVideoData().video_id === ${JSON.stringify(c.id)}) || ${ERR}; })()`, 12000);
      await dress().catch(() => {}); await capQuality().catch(() => {}); litFor = litKey(c.id);
      if (play) await player.play();   // a page that came up paused (after «stop») starts
    },
    async look() {
      const st = await ev(`(() => { const p = document.querySelector('#movie_player'); if (!p || !p.getPlayerState) return null; const v = p.getVideoData();
        const skip = document.querySelector('.ytp-skip-ad-button, .ytp-ad-skip-button, .ytp-ad-skip-button-modern'); if (skip) skip.click();
        const vr = (document.querySelector('#movie_player video') || p).getBoundingClientRect();
        return { err: ${ERR}, hidden: document.visibilityState === 'hidden', crop: [vr.x / innerWidth, vr.y / innerHeight, vr.width / innerWidth, vr.height / innerHeight], state: p.getPlayerState(), t: p.getCurrentTime(), d: p.getDuration(), id: v.video_id, title: v.title, author: v.author, q: p.getPlaybackQuality ? p.getPlaybackQuality() : '', ad: !!document.querySelector('.ad-showing'), url: location.href }; })()`);
      if (!st || !/watch/.test(st.url || '')) return null;
      /* the housekeeping, while a song is on */
      if (st.hidden && !solo() && Date.now() - placedAt > 15000) await place();
      if (Date.now() - offAt > 15000) keepOff();   // a cheap look (DevTools) every 15 s: if the window came back on a screen, off it goes — no hide/show, no reload, the music goes on
      if (Date.now() - tuckedAt > 600000) tuck();   // every 10 min: its query and a hide/show of the window are not free for the music
      if (Date.now() - guardedAt > 60000) guardAudio();
      if (st.crop && st.crop[2] > .05) crop = st.crop.map(v => Math.round(v * 1000) / 1000);
      /* the one playing when the server started: its quality capped ONCE — a switch of the video's quality never stops the audio */
      if (st.id && st.q && (solo() ? st.q !== 'tiny' : !LOW.has(st.q)) && st.q !== 'auto' && litFor !== litKey(st.id)) { litFor = litKey(st.id); capQuality().catch(() => {}); }
      if (st.ad) { if (!adNow) { adNow = true; adsSeen++; }
        await onPlayer(`p.mute && p.mute(); const v = document.querySelector('#movie_player video'); if (v && isFinite(v.duration) && v.duration > 0) { v.playbackRate = 16; v.currentTime = Math.max(v.currentTime, v.duration - .2); }`);
        return { there: true, id: st.id, wait: true }; }
      adNow = false;
      /* the screencast only while a page draws the video (asks for frames); the video is 360p (LITE): a bigger frame only costs */
      const want = !solo() && Date.now() - wantFrames < 5000;
      if (want && !casting) { casting = true; await send('Page.startScreencast', { format: 'jpeg', quality: 55, maxWidth: 640, maxHeight: 360, everyNthFrame: 3 }).catch(() => { casting = false; }); }
      else if (!want && casting) { casting = false; await send('Page.stopScreencast').catch(() => {}); }
      return { there: true, id: st.id, title: st.title, author: st.author, state: st.state, t: st.t, d: st.d, err: st.err, local: st.url.startsWith(HOST) };
    },
    play: () => onPlayer('p.playVideo()').catch(() => {}), pause: () => onPlayer('p.pauseVideo()').catch(() => {}),
    seek: t => onPlayer(`if (!p.seekTo) return false; p.seekTo(${Number(t)}, true)`),
    volume: v => onPlayer(`if (!p.setVolume) return; p.setVolume(${v}); if (${v} > 0) p.unMute()`),
    mine(ids) { const had = theirs; theirs = new Set(ids); if (warm) for (const v of ids) if (!had.has(v)) wantLocal(v); },
  };
  async function http(url, { method = 'GET', headers, body } = {}) {
    try { const r = await fetch(url, { method, headers, body, signal: AbortSignal.timeout(9000) }); return { status: r.status, text: await r.text() }; }
    catch (e) { throw Object.assign(new Error('YouTube no contestó.'), { offline: true }); }
  }
  const dj = brain({ http, wait: nap, read, write, player, extra: () => ({ audio: solo(), ads_seen: adsSeen, shields: SH.status() }) }, { hl, gl, first: vibe, listenMs: keepPlaying ? 0 : listenMs });
  const ticker = setInterval(dj.tick, 2000); ticker.unref();

  /* ── HTTP ── */
  const json = (res, code, j) => { res.writeHead(code, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' }); res.end(JSON.stringify(j)); return true; };
  const bodyOf = req => new Promise(r => { let b = ''; req.on('data', c => { b += c; if (b.length > 1e5) req.destroy(); }); req.on('end', () => { try { r(JSON.parse(b || '{}')); } catch (e) { r({}); } }); });
  /* a song from the disk, by ranges (the player asks for the piece it needs) */
  function file(req, res, f) {
    if (!f) { res.writeHead(404); res.end(); return true; }
    const size = fs.statSync(f).size, rg = /^bytes=(\d*)-(\d*)$/.exec(String(req.headers.range || ''));
    if (!rg || !(rg[1] || rg[2])) { res.writeHead(200, { 'Content-Type': 'video/mp4', 'Content-Length': size, 'Accept-Ranges': 'bytes' }); fs.createReadStream(f).pipe(res); return true; }
    const a = rg[1] ? +rg[1] : size - +rg[2], b = rg[1] && rg[2] ? Math.min(+rg[2], size - 1) : size - 1;
    if (a >= size || a > b) { res.writeHead(416, { 'Content-Range': 'bytes */' + size }); res.end(); return true; }
    res.writeHead(206, { 'Content-Type': 'video/mp4', 'Content-Length': b - a + 1, 'Content-Range': `bytes ${a}-${b}/${size}`, 'Accept-Ranges': 'bytes' }); fs.createReadStream(f, { start: a, end: b }).pipe(res); return true;
  }
  async function handle(req, res, u) {
    const p = u.pathname, m = /^\/dj\/file\/([A-Za-z0-9_-]{11})\.mp4$/.exec(p);
    if (p === '/dj/watch') { res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' }); res.end(LOCAL_PAGE); return true; }
    if (m) return file(req, res, cached(m[1]));
    if (p !== '/api/dj' && !p.startsWith('/api/dj/')) return false;
    if (p === '/api/dj/frame') { wantFrames = Date.now(); if (solo() || !frame || Date.now() - frameAt > 8000) { res.writeHead(204, { 'Cache-Control': 'no-store' }); res.end(); return true; }
      res.writeHead(200, { 'Content-Type': 'image/jpeg', 'Cache-Control': 'no-store', 'X-Frame-At': String(frameAt), 'X-Crop': crop.join(',') }); res.end(frame); return true; }
    /* «I'm gone» (the page closing: navigator.sendBeacon, which cannot send headers): nobody listens any more, so the music
       pauses NOW, not minutes later. It can only stop the music. */
    if (p === '/api/dj/bye' && req.method === 'POST') { dj.gone(); return json(res, 200, { ok: true }); }
    const get = req.method === 'GET' || req.method === 'HEAD';
    if (!get && (req.method !== 'POST' || req.headers[guard] !== '1')) return json(res, 403, { ok: false });
    const b = get ? {} : await bodyOf(req);
    if (!get && p === '/api/dj/mode') return json(res, 200, await setAudio(b.audio));
    if (!get && p === '/api/dj' && b.cmd === 'audio') return json(res, 200, await command('audio', b.q));
    const r = await dj.api(req.method, p, Object.fromEntries(u.searchParams), b);
    return r ? json(res, r.code, r.json) : json(res, 404, { ok: false, error: 'No existe.' });
  }
  /* one order, from the page, djctl or whoever holds this DJ */
  const command = async (cmd, q, b) => (cmd === 'audio' ? setAudio(!/^(off|no|0|false|video|v[ií]deo)$/i.test(String(q || '').trim())) : dj.command(cmd, q, b));
  /* the app is closing: the song stops now (never left playing in a window nobody can reach) */
  function shutdown() { clearInterval(ticker); dj.save(); if (ws) { player.pause(); try { ws.close(); } catch (e) {} } }
  return { handle, command, summary: dj.summary, shutdown };
};
