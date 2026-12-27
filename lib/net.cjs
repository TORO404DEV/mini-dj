/* Mini DJ — the network of a computer: a request, and its whole answer as text.

     const { status, text } = await require('./net.cjs')(url, { method, headers, body, ms });      it throws when there is no whole answer within ms

   With Node's own https, not with fetch: in Node 24 (the desktop app's) an answer that ends when its connection does, all of it there before
   anybody reads it, makes fetch throw where nobody can catch it (undici, «assert(!this.paused)»). One of the ad blocker's lists comes like that:
   one start in five ended in an error window and no music. */
'use strict';
const http = require('http'), https = require('https'), zlib = require('zlib'), { pipeline } = require('stream');
const OPEN = { gzip: zlib.createGunzip, br: zlib.createBrotliDecompress, deflate: zlib.createInflate };

module.exports = (url, { method = 'GET', headers = {}, body, ms = 30000 } = {}) => new Promise((ok, no) => {
  let req = null, over = false; const end = (f, x) => { if (over) return; over = true; clearTimeout(tm); f(x); }, bad = e => { end(no, e); if (req) req.destroy(); };
  const tm = setTimeout(() => bad(new Error(`no answer in ${ms} ms: ${url}`)), ms);
  const go = (u, hops, again) => {
    req = (u.protocol === 'http:' ? http : https).request(u, { method, headers: { 'Accept-Encoding': 'gzip, br', ...headers, ...(body == null ? {} : { 'Content-Length': Buffer.byteLength(body) }) } }, res => {
      const to = res.statusCode >= 300 && res.statusCode < 400 && res.headers.location;
      if (to && hops) { res.resume(); try { go(new URL(to, u), hops - 1); } catch (e) { bad(e); } return; }
      const parts = [], open = OPEN[res.headers['content-encoding']], last = e => (e ? bad(e) : end(ok, { status: res.statusCode, text: Buffer.concat(parts).toString('utf8').replace(/^\uFEFF/, '') }));
      const take = async from => { for await (const d of from) parts.push(d); };
      if (open) pipeline(res, open(), take, last); else pipeline(res, take, last);
    });
    const mine = req;   // a kept connection the server had just closed: once more, on a new one
    req.on('error', e => { if (mine !== req || over) return; if (again && mine.reusedSocket && e.code === 'ECONNRESET') go(u, hops, false); else bad(e); });
    req.end(body);
  };
  try { go(new URL(url), 5, true); } catch (e) { bad(e); }
});
