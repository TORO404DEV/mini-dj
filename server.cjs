#!/usr/bin/env node
/* Mini DJ — the server. No dependencies: Node ≥ 22 (it uses the built-in fetch and WebSocket).

     node server.cjs                 → http://127.0.0.1:4848 (opens it in your browser)

   Settings (environment variables, all optional):
     MINIDJ_PORT          the page's port                                   (4848)
     MINIDJ_CDP_PORT      the DevTools port of the player's own browser      (9334)
     MINIDJ_DATA          where it keeps its state, library, cache, profile  (./data)
     MINIDJ_BROWSER       path to Brave / Chrome / Edge / Chromium           (found by itself; Brave first)
     MINIDJ_YTDLP         path to yt-dlp   (on the PATH by default: liked songs are downloaded so they never stall; optional)
     MINIDJ_FFMPEG        path to ffmpeg   (on the PATH by default; optional)
     MINIDJ_VIBE          what it plays when nothing is queued               ("pop latino actual")
     MINIDJ_HL / MINIDJ_GL  YouTube's language and country for searches     (es / MX)
     MINIDJ_KEEP_PLAYING  1 = keep playing with no page open                (off: it pauses ~2 min after the last page closes)
     MINIDJ_SHIELDS       Brave's ad blocker: auto (Brave on this PC, else the public sources Brave uses) · local · public · off   (auto)
     MINIDJ_BROWSER_ARGS  extra flags for the player's browser, space-separated (e.g. --mute-audio)
     MINIDJ_NO_OPEN       1 = do not open the page on start

   It listens on 127.0.0.1 only, and answers only to Host 127.0.0.1 / localhost (no DNS rebinding). */
'use strict';
const http = require('http'), fs = require('fs'), path = require('path'), { execFile } = require('child_process');

const env = process.env, PORT = Number(env.MINIDJ_PORT) || 4848;
const DJ = require('./lib/dj.cjs')({
  dataDir: env.MINIDJ_DATA || path.join(__dirname, 'data'), httpPort: PORT, cdpPort: Number(env.MINIDJ_CDP_PORT) || 9334,
  browser: env.MINIDJ_BROWSER || '', ytdlp: env.MINIDJ_YTDLP || '', ffmpeg: env.MINIDJ_FFMPEG || '',
  vibe: env.MINIDJ_VIBE || undefined, hl: env.MINIDJ_HL || undefined, gl: env.MINIDJ_GL || undefined,
  keepPlaying: /^(1|true|yes|on)$/i.test(env.MINIDJ_KEEP_PLAYING || ''),
  shields: (env.MINIDJ_SHIELDS || 'auto').toLowerCase(), browserArgs: String(env.MINIDJ_BROWSER_ARGS || '').split(/\s+/).filter(Boolean),
});

const PUB = path.join(__dirname, 'public');
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png', '.ico': 'image/x-icon', '.json': 'application/json' };
const HOSTS = new Set([`127.0.0.1:${PORT}`, `localhost:${PORT}`]);

const server = http.createServer(async (req, res) => {
  try {
    if (!HOSTS.has(String(req.headers.host || '').toLowerCase())) { res.writeHead(421); res.end(); return; }
    const u = new URL(req.url, `http://127.0.0.1:${PORT}`);
    if (await DJ.handle(req, res, u)) return;
    if (req.method !== 'GET' && req.method !== 'HEAD') { res.writeHead(405); res.end(); return; }
    const rel = decodeURIComponent(u.pathname === '/' ? '/index.html' : u.pathname);
    const f = path.join(PUB, path.normalize(rel).replace(/^([/\\])+/, ''));
    if (!f.startsWith(PUB + path.sep)) { res.writeHead(403); res.end(); return; }
    fs.stat(f, (err, st) => {
      if (err || !st.isFile()) { res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' }); res.end('No existe.'); return; }
      res.writeHead(200, { 'Content-Type': TYPES[path.extname(f).toLowerCase()] || 'application/octet-stream', 'Content-Length': st.size, 'Cache-Control': 'no-cache', 'X-Content-Type-Options': 'nosniff' });
      if (req.method === 'HEAD') res.end(); else fs.createReadStream(f).pipe(res);
    });
  } catch (e) { if (!res.headersSent) res.writeHead(500); res.end(); console.error('[mini-dj]', e && e.message); }
});

server.on('error', e => {
  console.error(e.code === 'EADDRINUSE' ? `[mini-dj] El puerto ${PORT} ya está en uso: ¿ya está abierto Mini DJ? (o usa MINIDJ_PORT=otro)` : '[mini-dj] ' + e.message);
  process.exit(1);
});
server.listen(PORT, '127.0.0.1', () => {
  const url = `http://127.0.0.1:${PORT}/`;
  console.log(`♪ Mini DJ en ${url}  (Ctrl+C para salir)`);
  if (/^(1|true|yes|on)$/i.test(env.MINIDJ_NO_OPEN || '')) return;
  const [cmd, args] = process.platform === 'win32' ? ['cmd', ['/c', 'start', '', url]] : process.platform === 'darwin' ? ['open', [url]] : ['xdg-open', [url]];
  execFile(cmd, args, { windowsHide: true }, () => {});
});
