#!/usr/bin/env node
/* Mini DJ from a terminal (or from a script, a bot, an AI agent):
     node bin/djctl.cjs now                 what is playing, the queue, the last songs
     node bin/djctl.cjs next | prev         the next song now / the one before
     node bin/djctl.cjs play "<song or artist>"   that song now, and songs like it after it (a song: never a mix or a compilation)
     node bin/djctl.cjs queue "<song>"      after this one
     node bin/djctl.cjs vibe "<the style>"  a radio of that style, from now on
     node bin/djctl.cjs stop | start        pause / play again
     node bin/djctl.cjs audio on | audio off   solo audio (no video decoded) / video again
   The library («Mis canciones» and playlists, data/library.json):
     node bin/djctl.cjs like | unlike       the song that plays now into / out of «Mis canciones»
     node bin/djctl.cjs likes               the liked songs
     node bin/djctl.cjs mine [shuffle]      play «Mis canciones» (in order, or shuffled); then songs like them
     node bin/djctl.cjs playlist list       the playlists
     node bin/djctl.cjs playlist play "<name>" | playlist shuffle "<name>"   play one (in order / shuffled); then songs like those
     node bin/djctl.cjs playlist new "<name>" | playlist add "<name>"        make one / put the song that plays now in it
   Prints one JSON object. MINIDJ_PORT if the server is not on 4848. */
'use strict';
const [cmd = 'now', ...rest] = process.argv.slice(2);
const op = cmd === 'playlist' ? String(rest[0] || 'list') : '', q = (cmd === 'playlist' ? rest.slice(1) : rest).join(' ').trim();
const base = `http://127.0.0.1:${Number(process.env.MINIDJ_PORT) || 4848}/api/dj`;
(async () => {
  try {
    const r = cmd === 'now' ? await fetch(base) : await fetch(base, { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-DJ': '1' }, body: JSON.stringify({ cmd, q, op }) });
    console.log(JSON.stringify(await r.json()));
  } catch (e) { console.log(JSON.stringify({ ok: false, error: 'Mini DJ no contesta (¿está abierto su servidor?): ' + e.message })); process.exitCode = 1; }
})();
