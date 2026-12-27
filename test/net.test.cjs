/* A computer's network (lib/net.cjs), offline: small servers that answer well, answer oddly or leave halfway. */
'use strict';
const test = require('node:test'), assert = require('node:assert/strict'), http = require('node:http'), net = require('node:net'), zlib = require('node:zlib');
const { Worker } = require('node:worker_threads'), { randomBytes } = require('node:crypto');
const request = require('../lib/net.cjs');

const listen = (t, server) => new Promise(ok => server.listen(0, '127.0.0.1', () => { t.after(() => { server.close(); if (server.closeAllConnections) server.closeAllConnections(); }); ok(`http://127.0.0.1:${server.address().port}/`); }));
/* says these very bytes to whoever calls, and hangs up */
const says = (t, bytes) => listen(t, net.createServer(c => { c.on('error', () => {}); c.once('data', () => c.end(bytes)); }));
const LONG = 'canción ñ 🎵 '.repeat(3000);

test('a long squeezed list that ends when its connection does', async t => {
  /* this is how one of the ad blocker's lists comes, and what fetch cannot take in Node 24: the connection ends while the list is still being opened, and
     the error comes out of nowhere and ends the app. The server is in another thread: like a real one, it does not wait for this one */
  let list = ''; while (list.length < 1.5e6) list += `||${randomBytes(4).toString('hex')}.example.com^$third-party\n`;
  const server = new Worker(`const { parentPort, workerData } = require('node:worker_threads'), bytes = Buffer.from(workerData);
    const s = require('node:net').createServer(c => { c.on('error', () => {}); c.once('data', () => c.end(bytes)); }); s.listen(0, '127.0.0.1', () => parentPort.postMessage(s.address().port));`,
    { eval: true, workerData: Buffer.concat([Buffer.from('HTTP/1.1 200 OK\r\nConnection: close\r\nContent-Encoding: gzip\r\n\r\n'), zlib.gzipSync(list)]) }); t.after(() => server.terminate());
  const port = await new Promise(ok => server.once('message', ok));
  for (const r of await Promise.all(Array.from({ length: 10 }, () => request(`http://127.0.0.1:${port}/`, { ms: 8000 })))) assert.deepEqual([r.status, r.text === list], [200, true]);
});

test('squeezed answers, moved pages, errors and what is sent', async t => {
  const got = [], url = await listen(t, http.createServer((q, r) => {
    let b = ''; q.setEncoding('utf8'); q.on('data', d => { b += d; }); q.on('end', () => {
      got.push([q.method, q.url, b, q.headers['x-mine'] || '']);
      if (q.url === '/moved') { r.writeHead(302, { Location: '/gzip' }); r.end(); }
      else if (q.url === '/gzip') { r.writeHead(200, { 'Content-Encoding': 'gzip' }); r.end(zlib.gzipSync(LONG)); }
      else if (q.url === '/br') { r.writeHead(200, { 'Content-Encoding': 'br' }); r.end(zlib.brotliCompressSync(LONG)); }
      else if (q.url === '/loop') { r.writeHead(302, { Location: '/loop' }); r.end('round and round'); }
      else { r.writeHead(404); r.end('nothing here'); } }); }));
  assert.deepEqual(await request(url + 'moved'), { status: 200, text: LONG });
  assert.deepEqual(await request(url + 'br'), { status: 200, text: LONG });
  assert.deepEqual(await request(url + 'no', { method: 'POST', headers: { 'X-Mine': 'yes' }, body: '{"q":"canción"}' }), { status: 404, text: 'nothing here' });
  assert.deepEqual(got.at(-1), ['POST', '/no', '{"q":"canción"}', 'yes']);
  assert.equal((await request(url + 'loop')).status, 302);
});

test('half an answer, none in time, nobody there: it says so, and only once', async t => {
  await assert.rejects(request(await says(t, 'HTTP/1.1 200 OK\r\nContent-Length: 999\r\n\r\nonly this')));
  await assert.rejects(request(await says(t, Buffer.concat([Buffer.from('HTTP/1.1 200 OK\r\nConnection: close\r\nContent-Encoding: gzip\r\n\r\n'), zlib.gzipSync(LONG).subarray(0, 60)]))));
  const t0 = Date.now(), mute = await listen(t, net.createServer(c => c.on('error', () => {}))); await assert.rejects(request(mute, { ms: 200 }), /no answer in 200 ms/); assert.ok(Date.now() - t0 < 3000);
  const gone = net.createServer(); await new Promise(r => gone.listen(0, '127.0.0.1', r)); const { port } = gone.address(); await new Promise(r => gone.close(r)); await assert.rejects(request(`http://127.0.0.1:${port}/`));
  await assert.rejects(request('not a url'));
});

test('a kept connection the server had just closed: asked again on a new one', async t => {
  let calls = 0; const url = await listen(t, net.createServer(c => { c.on('error', () => {}); let n = 0; c.on('data', () => { calls++; if (++n > 1) c.destroy(); else c.write('HTTP/1.1 200 OK\r\nContent-Length: 2\r\n\r\nok'); }); }));
  for (let i = 0; i < 3; i++) assert.deepEqual(await request(url), { status: 200, text: 'ok' });
  assert.ok(calls > 3, 'some of them had to be asked twice');
});
