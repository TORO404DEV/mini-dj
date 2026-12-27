/* Mini DJ — the desktop app (Electron).

   ONE app, nothing else to install: the window you see is the player, and YouTube plays INSIDE the app, in a second window
   nobody sees (opacity 0, no taskbar button, never focused, mouse passes through) that the engine drives through the app's own
   DevTools port — the same engine (lib/dj.cjs) and the same Brave Shields (lib/shields.cjs) as the command line.
   In solo audio that window is HIDDEN: nothing is drawn, and the song plays on.

   CLOSING THE WINDOW QUITS: the music stops at once (2026-12-01: a song kept playing after its page was closed — never again).
   Media keys (play/pause, next, previous) work while it runs. A second launch brings the window back.

     npm run desktop                       run it from the source
     MINIDJ_SMOKE=1 <the app>              start, check, write the result to MINIDJ_SMOKE_OUT (or stdout), quit — used by CI */
'use strict';
const { app, BrowserWindow, Menu, shell, globalShortcut, dialog } = require('electron');
const path = require('path'), fs = require('fs');

const SMOKE = process.env.MINIDJ_SMOKE === '1';
/* the app's own DevTools port (127.0.0.1 only), for its player window: a free one, that Chromium picks and writes down in its folder. A number of
   our own can be taken (WSL and Hyper-V keep blocks of thousands), and then nothing would ever play */
app.commandLine.appendSwitch('remote-debugging-port', '0');
app.commandLine.appendSwitch('autoplay-policy', 'no-user-gesture-required');
app.setName('Mini DJ');
if (process.env.MINIDJ_USERDATA) app.setPath('userData', process.env.MINIDJ_USERDATA);   // tests: a throwaway folder
if (process.platform === 'win32') app.setAppUserModelId('io.github.toro404dev.minidj');
/* an error that nobody caught: Electron would stop everything behind a window with code. It is written down and the music goes on (all that the DJ
   waits for has a time limit) */
let uncaught = 0; process.on('uncaughtException', e => { uncaught++; console.error('[mini-dj]', (e && e.stack) || e); });

if (!app.requestSingleInstanceLock()) { app.quit(); }
else {
  let win = null, player = null, mdj = null, cdp = 0;
  const ICON = path.join(__dirname, 'icon.png');

  const PORT_FILE = path.join(app.getPath('userData'), 'DevToolsActivePort'); try { fs.rmSync(PORT_FILE, { force: true }); } catch (e) {}   // the last run's
  async function devtoolsPort() {
    for (const end = Date.now() + 15000; Date.now() < end; await new Promise(r => setTimeout(r, 50))) try { const m = /^(\d+)\s/.exec(fs.readFileSync(PORT_FILE, 'utf8')); if (m) return Number(m[1]); } catch (e) {}
    throw new Error('its player window did not answer');
  }

  app.on('second-instance', () => { if (win) { if (win.isMinimized()) win.restore(); win.show(); win.focus(); } });

  async function start() {
    /* the player: a real window (Chromium loads media only in a window that was shown), invisible and out of the way */
    player = new BrowserWindow({
      show: false, width: 1280, height: 720, x: process.platform === 'win32' ? -32000 : undefined, y: process.platform === 'win32' ? -32000 : undefined,
      opacity: 0, frame: false, focusable: false, skipTaskbar: true, resizable: false, minimizable: false, title: 'Mini DJ player',
      webPreferences: { backgroundThrottling: false, partition: 'persist:player', sandbox: true },
    });
    player.setIgnoreMouseEvents(true);
    if (process.env.MINIDJ_MUTE === '1') player.webContents.setAudioMuted(true);
    player.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
    await player.loadURL('about:blank');
    player.showInactive();

    cdp = await devtoolsPort();
    const { startMiniDJ } = require('../lib/app.cjs');
    mdj = await startMiniDJ({
      port: 0, dataDir: path.join(app.getPath('userData'), 'data'), cdpPort: cdp, keepPlaying: true,
      shields: (process.env.MINIDJ_SHIELDS || 'auto').toLowerCase(), vibe: process.env.MINIDJ_VIBE || undefined,
      locale: (app.getPreferredSystemLanguages && app.getPreferredSystemLanguages()[0]) || app.getLocale(),
      embedded: { onAudio: on => { if (!player || player.isDestroyed()) return; if (on) player.hide(); else player.showInactive(); } },
    });

    win = new BrowserWindow({
      width: 1220, height: 800, minWidth: 760, minHeight: 560, show: false, title: 'Mini DJ', backgroundColor: '#07080c', icon: ICON,
      autoHideMenuBar: true, webPreferences: { backgroundThrottling: false, sandbox: true },
    });
    win.loadURL(mdj.url + '?desktop=1');
    win.once('ready-to-show', () => { if (!SMOKE) win.show(); });
    /* links (GitHub, the help) open in the person's browser, never inside the app */
    win.webContents.setWindowOpenHandler(({ url }) => { if (/^https:\/\//.test(url)) shell.openExternal(url); return { action: 'deny' }; });
    win.webContents.on('will-navigate', (e, url) => { if (!url.startsWith(mdj.url)) { e.preventDefault(); if (/^https:\/\//.test(url)) shell.openExternal(url); } });
    win.on('closed', () => { win = null; app.quit(); });

    /* media keys */
    const cmd = c => mdj && mdj.dj.command(c).catch(() => {});
    globalShortcut.register('MediaPlayPause', () => cmd(mdj.dj.summary().on === false ? 'start' : 'stop'));
    globalShortcut.register('MediaNextTrack', () => cmd('next'));
    globalShortcut.register('MediaPreviousTrack', () => cmd('prev'));
    globalShortcut.register('MediaStop', () => cmd('stop'));

    if (SMOKE) smoke();
  }

  /* the menu: the platform's usual one on macOS (Cmd+Q, edit, window), none elsewhere */
  function menu() {
    if (process.platform !== 'darwin') { Menu.setApplicationMenu(null); return; }
    Menu.setApplicationMenu(Menu.buildFromTemplate([
      { role: 'appMenu' }, { role: 'editMenu' },
      { label: 'View', submenu: [{ role: 'reload' }, { role: 'togglefullscreen' }] },
      { role: 'windowMenu' },
      { role: 'help', submenu: [{ label: 'Mini DJ on GitHub', click: () => shell.openExternal('https://github.com/TORO404DEV/mini-dj') }] },
    ]));
  }

  /* CI: the app opened its window, the engine answers, the player window exists, the shields loaded. Playback is reported,
     not required (YouTube may ask a data-centre IP to sign in). */
  async function smoke() {
    const out = { ok: false, version: app.getVersion(), platform: process.platform, arch: process.arch };
    const t0 = Date.now(), get = async p => (await fetch(mdj.url.replace(/\/$/, '') + p)).json();
    try {
      await new Promise((r, j) => { if (!win.webContents.isLoading()) r(); win.webContents.once('did-finish-load', r); setTimeout(() => j(new Error('ui timeout')), 30000); });
      out.ui = await win.webContents.executeJavaScript("!!document.querySelector('.djp.on .djp-win')");
      for (let i = 0; i < 90; i++) { const s = await get('/api/dj'); out.shields = s.shields; out.playing = !!(s.pos && s.pos.t > 1); out.title = s.title; out.note = s.note;
        if (out.playing && s.shields && s.shields.on) break; await new Promise(r => setTimeout(r, 1000)); }
      const targets = await (await fetch(`http://127.0.0.1:${cdp}/json`)).json();
      out.player = targets.some(x => x.type === 'page' && (/youtube|about:blank/.test(x.url) || x.url.includes('/dj/')));
      out.uncaught = uncaught; out.ok = !!(out.ui && out.player && out.shields && out.shields.on && !uncaught);
    } catch (e) { out.error = String(e && e.message || e); }
    if (process.env.MINIDJ_SMOKE_SHOT) try { win.setSize(1280, 800); await new Promise(r => setTimeout(r, 800)); fs.writeFileSync(process.env.MINIDJ_SMOKE_SHOT, (await win.webContents.capturePage()).toPNG()); } catch (e) {}
    out.seconds = Math.round((Date.now() - t0) / 1000);
    const line = JSON.stringify(out);
    if (process.env.MINIDJ_SMOKE_OUT) fs.writeFileSync(process.env.MINIDJ_SMOKE_OUT, line); else console.log(line);
    app.exit(out.ok ? 0 : 1);
  }

  app.whenReady().then(() => { menu(); return start(); }).catch(e => {
    dialog.showErrorBox('Mini DJ', 'Mini DJ could not start:\n\n' + (e && e.message || e));
    app.exit(1);
  });
  app.on('window-all-closed', () => app.quit());   // on macOS too: closing the window = the music stops
  app.on('before-quit', () => { globalShortcut.unregisterAll(); if (mdj) mdj.close(); if (player && !player.isDestroyed()) player.destroy(); });
}
