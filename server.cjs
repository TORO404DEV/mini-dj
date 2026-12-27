#!/usr/bin/env node
/* Mini DJ — from the command line, in your browser. (The desktop app is desktop/main.cjs.) No dependencies: Node ≥ 22.

     node server.cjs                 → http://127.0.0.1:4848 (opens it in your browser)

   Settings (environment variables, all optional):
     MINIDJ_PORT          the page's port                                   (4848)
     MINIDJ_CDP_PORT      the DevTools port of the player's own browser      (9334)
     MINIDJ_DATA          where it keeps its state, library, cache, profile  (./data)
     MINIDJ_BROWSER       path to Brave / Chrome / Edge / Chromium           (found by itself; Brave first)
     MINIDJ_YTDLP         path to yt-dlp   (on the PATH by default: liked songs are downloaded so they never stall; optional)
     MINIDJ_FFMPEG        path to ffmpeg   (on the PATH by default; optional)
     MINIDJ_VIBE          what it plays the first time, before any song      ("pop hits"; Spanish systems "pop latino actual")
     MINIDJ_HL / MINIDJ_GL  YouTube's language and country for searches     (your system's)
     MINIDJ_KEEP_PLAYING  1 = keep playing with no page open                (off: it pauses when the last page closes)
     MINIDJ_SHIELDS       Brave's ad blocker: auto (Brave on this PC, else the public sources Brave uses) · local · public · off   (auto)
     MINIDJ_BROWSER_ARGS  extra flags for the player's browser, space-separated (e.g. --mute-audio)
     MINIDJ_NO_OPEN       1 = do not open the page on start */
'use strict';
const { execFile } = require('child_process');
const { startMiniDJ, optionsFromEnv } = require('./lib/app.cjs');

const opts = optionsFromEnv();
const ES = (() => { try { return /^es/i.test(Intl.DateTimeFormat().resolvedOptions().locale); } catch (e) { return false; } })();
startMiniDJ(opts).then(({ url }) => {
  console.log(ES ? `♪ Mini DJ en ${url}  (Ctrl+C para salir)` : `♪ Mini DJ at ${url}  (Ctrl+C to quit)`);
  if (/^(1|true|yes|on)$/i.test(process.env.MINIDJ_NO_OPEN || '')) return;
  const [cmd, args] = process.platform === 'win32' ? ['cmd', ['/c', 'start', '', url]] : process.platform === 'darwin' ? ['open', [url]] : ['xdg-open', [url]];
  execFile(cmd, args, { windowsHide: true }, () => {});
}).catch(e => {
  console.error(e.code === 'EADDRINUSE' ? (ES ? `[mini-dj] El puerto ${opts.port} ya está en uso: ¿ya está abierto Mini DJ? (o usa MINIDJ_PORT=otro)` : `[mini-dj] Port ${opts.port} is already in use: is Mini DJ already running? (or set MINIDJ_PORT=another)`) : '[mini-dj] ' + e.message);
  process.exit(1);
});
