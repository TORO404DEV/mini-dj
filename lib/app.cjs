/* Mini DJ — the engine and its HTTP server, started by the command line (server.cjs) and by the desktop app (desktop/main.cjs).

     const { startMiniDJ, optionsFromEnv } = require('./lib/app.cjs');
     const mdj = await startMiniDJ({ port: 0, dataDir, … })   → { port, url, dj, close() }

   port 0 = any free port (the desktop app). The server listens on 127.0.0.1 only and answers only to Host 127.0.0.1 / localhost
   (no DNS rebinding). Options are lib/dj.cjs's, plus `port`. */
'use strict';
const http = require('http'), fs = require('fs'), path = require('path');

const PUB = path.join(__dirname, '..', 'public');
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png', '.ico': 'image/x-icon', '.json': 'application/json', '.woff2': 'font/woff2', '.txt': 'text/plain; charset=utf-8' };
const yes = v => /^(1|true|yes|on)$/i.test(String(v || ''));

/* the command line's settings (see server.cjs) */
function optionsFromEnv(env = process.env) {
  return {
    port: Number(env.MINIDJ_PORT) || 4848, dataDir: env.MINIDJ_DATA || path.join(__dirname, '..', 'data'), cdpPort: Number(env.MINIDJ_CDP_PORT) || 9334,
    browser: env.MINIDJ_BROWSER || '', ytdlp: env.MINIDJ_YTDLP || '', ffmpeg: env.MINIDJ_FFMPEG || '',
    vibe: env.MINIDJ_VIBE || undefined, hl: env.MINIDJ_HL || undefined, gl: env.MINIDJ_GL || undefined,
    keepPlaying: yes(env.MINIDJ_KEEP_PLAYING), shields: (env.MINIDJ_SHIELDS || 'auto').toLowerCase(),
    browserArgs: String(env.MINIDJ_BROWSER_ARGS || '').split(/\s+/).filter(Boolean),
  };
}

/* YouTube in the person's language and country, and what plays the very first time, before they picked a song (a Spanish system: pop
   latino; any other: pop hits). From the system locale (the desktop app passes Electron's); MINIDJ_HL / MINIDJ_GL / MINIDJ_VIBE still win. */
function localeDefaults(locale) {
  let l = String(locale || ''); if (!l) { try { l = Intl.DateTimeFormat().resolvedOptions().locale; } catch (e) {} }
  const [lang = 'en', ...rest] = String(l || 'en-US').replace(/_/g, '-').split('-'), region = rest.find(x => /^[a-z]{2}$/i.test(x));
  const es = /^es$/i.test(lang);
  return { hl: /^[a-z]{2,3}$/i.test(lang) ? lang.toLowerCase() : 'en', gl: region ? region.toUpperCase() : es ? 'MX' : 'US', vibe: es ? 'pop latino actual' : 'pop hits' };
}

function startMiniDJ(opts = {}) {
  const loc = localeDefaults(opts.locale);
  opts = { ...opts, hl: opts.hl || loc.hl, gl: opts.gl || loc.gl, vibe: opts.vibe || loc.vibe };
  return new Promise((resolve, reject) => {
    let DJ = null, PORT = 0, HOSTS = new Set();
    const server = http.createServer(async (req, res) => {
      try {
        if (!DJ || !HOSTS.has(String(req.headers.host || '').toLowerCase())) { res.writeHead(421); res.end(); return; }
        const u = new URL(req.url, `http://127.0.0.1:${PORT}`);
        if (await DJ.handle(req, res, u)) return;
        if (req.method !== 'GET' && req.method !== 'HEAD') { res.writeHead(405); res.end(); return; }
        const rel = decodeURIComponent(u.pathname === '/' ? '/index.html' : u.pathname);
        const f = path.join(PUB, path.normalize(rel).replace(/^([/\\])+/, ''));
        if (!f.startsWith(PUB + path.sep)) { res.writeHead(403); res.end(); return; }
        fs.stat(f, (err, st) => {
          if (err || !st.isFile()) { res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' }); res.end('Not found.'); return; }
          res.writeHead(200, { 'Content-Type': TYPES[path.extname(f).toLowerCase()] || 'application/octet-stream', 'Content-Length': st.size, 'Cache-Control': 'no-cache', 'X-Content-Type-Options': 'nosniff' });
          if (req.method === 'HEAD') res.end(); else fs.createReadStream(f).pipe(res);
        });
      } catch (e) { if (!res.headersSent) res.writeHead(500); res.end(); console.error('[mini-dj]', e && e.message); }
    });
    server.once('error', reject);
    server.listen(opts.port == null ? 4848 : opts.port, '127.0.0.1', () => {
      PORT = server.address().port; HOSTS = new Set([`127.0.0.1:${PORT}`, `localhost:${PORT}`]);
      DJ = require('./dj.cjs')({ ...opts, httpPort: PORT });   // the engine needs the real port (the songs it plays from disk come from here)
      const url = `http://127.0.0.1:${PORT}/`;
      resolve({ port: PORT, url, dj: DJ, server, close: () => new Promise(r => { try { DJ.shutdown && DJ.shutdown(); } catch (e) {} server.close(() => r()); setTimeout(r, 1500); }) });
    });
  });
}

module.exports = { localeDefaults, startMiniDJ, optionsFromEnv };
