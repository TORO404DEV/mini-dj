// The player speaks English on an English system: every Spanish text it shows has its English one.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const load = async (langs, q = '') => {
  Object.defineProperty(globalThis, 'navigator', { value: { languages: langs, language: langs[0] }, configurable: true });
  globalThis.location = { search: q };
  globalThis.localStorage = { getItem: () => null };
  return import('../public/i18n.js?' + langs.join(',') + q);
};
const SAME = new Set(['Radio', 'Playlist', 'Playlists', '»…', '»']);
const player = fs.readFileSync(new URL('../public/player.js', import.meta.url), 'utf8');

test('every literal the player wraps has its English text', async () => {
  const { tx, LANG } = await load(['en-US', 'en']);
  assert.equal(LANG, 'en');
  const missing = [];
  for (const m of player.matchAll(/tx\('((?:\\.|[^'])*)'\)/g)) { const s = m[1]; if (!SAME.has(s) && tx(s) === s) missing.push(s); }
  for (const m of player.matchAll(/tx\(`((?:\\.|[^`\\])*)`\)/g)) { const s = m[1].replace(/\$\{[^}]*\}/g, '3'); if (tx(s) === s) missing.push(s); }   // a name or a number inside
  assert.deepEqual(missing, []);
});

/* the texts the DJ sends (its reasons, its notices, its refusals), read from its files */
test('everything the DJ says has its English text', async () => {
  const { tx } = await load(['en-US', 'en']);
  const code = f => fs.readFileSync(new URL(f, import.meta.url), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|\s)\/\/[^\n]*/g, '$1');
  const SPANISH = /[áéíóúñ¿¡«]|\b(la|el|los|las|una|de|que|tu|pedida|pude|puse|Ambiente|Mis)\b/, SEARCH = new Set(['éxitos del momento']);   // a search, never shown
  const said = new Set();
  for (const f of ['../core/brain.js', '../core/youtube.js', '../lib/dj.cjs'])
    for (const m of code(f).matchAll(/'((?:\\.|[^'\\\n])*)'|`((?:\\.|[^`\\])*)`/g)) {
      const s = (m[1] ?? m[2]).replace(/\$\{[^}]*\}/g, '3');
      if (!SPANISH.test(s) || SEARCH.has(s) || /^(op|cmd|play|playlist): /.test(s)) continue;
      /* what a radio is anchored to goes inside a sentence */
      if (/^en «/.test(s)) said.add('Sigue sola, siempre ' + s); else if (/^(a «|a las? )/.test(s)) said.add('Sigue sola, siempre con canciones parecidas ' + s); else said.add(s);
    }
  assert.ok(said.size > 40, 'read ' + said.size);
  assert.deepEqual([...said].filter(s => tx(s) === s), []);
});

test('texts with a name inside, and the server\'s reasons', async () => {
  const { tx } = await load(['en-GB']);
  assert.equal(tx('Añadida a «Gym»'), 'Added to «Gym»');
  assert.equal(tx('Tu playlist · Gym · 3/12 · aleatorio'), 'Your playlist · Gym · 3/12 · shuffle');
  assert.equal(tx('Porque escuchaste Flowers'), 'Because you listened to Flowers');
  assert.equal(tx('No encontré «abc» como canción (sin mixes ni recopilaciones).'), "Couldn't find «abc» as a song (no mixes or compilations)");
  assert.equal(tx('Some song title'), 'Some song title');
  assert.equal(tx(undefined), undefined);
});

test('a page that opens the player can force its language', async () => {
  const m = await load(['en-US'], '?x=1');
  assert.equal(m.tx('Mis canciones'), 'My songs');
  m.setLang('es'); assert.equal(m.LANG, 'es'); assert.equal(m.LOCALE, 'es'); assert.equal(m.tx('Mis canciones'), 'Mis canciones');
  m.setLang('xx'); assert.equal(m.LANG, 'es');
});

test('Spanish systems keep Spanish; the first known language wins; ?lang forces', async () => {
  assert.equal((await load(['es-MX', 'en'])).LANG, 'es');
  assert.equal((await load(['fr-FR', 'es-ES'])).LANG, 'es');
  assert.equal((await load(['de-DE'])).LANG, 'en');
  assert.equal((await load(['es-ES'], '?lang=en')).LANG, 'en');
  const { tx } = await load(['es-AR']);
  assert.equal(tx('Mis canciones'), 'Mis canciones');
});
