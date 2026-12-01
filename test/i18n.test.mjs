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
  assert.deepEqual(missing, []);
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

test('Spanish systems keep Spanish; the first known language wins; ?lang forces', async () => {
  assert.equal((await load(['es-MX', 'en'])).LANG, 'es');
  assert.equal((await load(['fr-FR', 'es-ES'])).LANG, 'es');
  assert.equal((await load(['de-DE'])).LANG, 'en');
  assert.equal((await load(['es-ES'], '?lang=en')).LANG, 'en');
  const { tx } = await load(['es-AR']);
  assert.equal(tx('Mis canciones'), 'Mis canciones');
});
