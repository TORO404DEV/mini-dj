/* Mini DJ speaks the language of the computer it runs on: Spanish when the system (or browser) prefers Spanish, English
   otherwise. The player is written in Spanish; tx() turns a Spanish text into its English one (exact texts first, then
   the patterns of texts with a name or a number inside). Anything it does not know is shown as it is. Forced with
   ?lang=en|es or localStorage «minidj.lang», or by the page that opens the player (its `lang` option → setLang).
   The texts the DJ itself says (core/brain.js, lib/dj.cjs) are here too: test/i18n.test.mjs reads them and fails if one has no English. */
const pick = () => {
  try { const q = new URLSearchParams(location.search).get('lang'); if (q === 'en' || q === 'es') return q; } catch (e) {}
  try { const s = localStorage.getItem('minidj.lang'); if (s === 'en' || s === 'es') return s; } catch (e) {}
  const prefs = (navigator.languages && navigator.languages.length ? navigator.languages : [navigator.language || 'en']);
  for (const l of prefs) { const b = String(l).toLowerCase().slice(0, 2); if (b === 'es') return 'es'; if (b === 'en') return 'en'; }
  return 'en';
};
const localeOf = l => (l === 'es' ? 'es' : (navigator.languages || []).find(x => /^en/i.test(x)) || 'en');
export let LANG = pick();
export let LOCALE = localeOf(LANG);
export function setLang(l) { if (l === 'es' || l === 'en') { LANG = l; LOCALE = localeOf(l); } }

const EN = {
  'En YouTube': 'On YouTube', 'Hoy': 'Today', 'Ayer': 'Yesterday', '1 canción': '1 song', ' canciones': ' songs',
  'El reproductor no contestó (¿está abierto su servidor?).': 'The player did not answer (is its server running?).',
  'Reproductor del DJ': 'DJ player', 'Me gusta: a Mis canciones': 'Like: add to My songs', 'Me gusta': 'Like',
  'Iniciar radio: canciones parecidas a la que suena': 'Start radio: songs like the one playing', 'Iniciar radio': 'Start radio',
  'Posición en la canción': 'Position in the song', 'No pude moverla.': 'I could not move it.',
  'La anterior': 'The one before', 'Anterior': 'Previous', 'La siguiente': 'Next song', 'Siguiente': 'Next',
  'Busca cualquier canción en YouTube ( / )': 'Search any song on YouTube ( / )', 'Buscar una canción': 'Search a song',
  'No me gusta: pasa a otra y no vuelve a sonar sola': "Dislike: skip it and never play it on its own again", 'No me gusta': 'Dislike',
  'Volumen': 'Volume', 'Activar el sonido': 'Unmute', 'Silenciar': 'Mute', 'Solo audio': 'Audio only',
  'Buscar en el historial': 'Search your history', 'Buscar': 'Search', 'Borrar la búsqueda': 'Clear search',
  'YouTube no contestó.': 'YouTube did not answer.', 'No pude buscar': "Couldn't search", ' y más al bajar': ' and more as you scroll', 'En la cola: ': 'Queued: ', 'No pude ponerla en la cola.': "Couldn't queue it.",
  'Cerrar (Esc)': 'Close (Esc)', 'Cerrar': 'Close', 'Carátula': 'Cover', 'Vídeo': 'Video',
  'Ver la carátula': 'Show the cover', 'Ver el vídeo de la canción en vivo': "Show the song's live video",
  'Nada sonando todavía': 'Nothing playing yet', 'Busca una canción y dale play': 'Search a song and hit play',
  'Quitar de Mis canciones': 'Remove from My songs', 'Cambiando de canción…': 'Changing song…',
  'En pausa': 'Paused', 'Sonando': 'Playing', 'Esperando…': 'Waiting…', 'Pausar': 'Pause', 'Reproducir': 'Play',
  'Solo audio activado: toca para volver al vídeo': 'Audio only is on: tap to bring the video back',
  'Solo audio: no se decodifica vídeo (gasta menos)': 'Audio only: no video is decoded (uses less)',
  'Escudos de Brave': 'Brave Shields', ' bloqueo': ' blocked', ' bloqueos': ' blocked', ' · activos': ' · on',
  '⏭ Después: ': '⏭ Next: ', 'Buscando canciones parecidas…': 'Looking for songs like it…', 'No salió.': "That didn't work.", 'Solo audio: sin vídeo, menos consumo': 'Audio only: no video, less CPU',
  'Vídeo activado': 'Video on', 'No pude cambiarla.': "Couldn't skip it.", 'No pude ponerla.': "Couldn't play it.",
  'En aleatorio ♪': 'Shuffling ♪', 'Sonando ♪': 'Playing ♪', 'Armando la radio de «': 'Building the radio of «', '»…': '»…',
  'No pude armar la radio.': "Couldn't build the radio.", 'Radio': 'Radio', ' canciones, y sigue sola': ' songs, and it keeps going',
  'Añadida a Mis canciones': 'Added to My songs', 'Quitada de Mis canciones': 'Removed from My songs',
  'No volverá a sonar · pasé a otra': "Won't play again · skipped", 'No volverá a sonar': "Won't play again", 'Ya puede volver a sonar': 'It can play again',
  'Para ti · lo parecido a lo que escuchas': 'For you · like what you listen to',
  'Recargar: recomendaciones nuevas desde lo que escuchas ahora': 'Refresh: new picks from what you play now',
  'Buscando…': 'Searching…', 'Recargar': 'Refresh', 'No pude traer recomendaciones': "Couldn't load recommendations",
  'Aún no hay de dónde recomendar': 'Nothing to recommend from yet',
  'Pon unas canciones (o dales ♥) y aquí salen las parecidas.': 'Play a few songs (or ♥ them) and similar ones show up here.',
  'Reintentar': 'Retry', 'Eso es todo por ahora. ': "That's all for now. ", 'Nombre de la playlist': 'Playlist name',
  'Ponle un nombre.': 'Give it a name.', 'Cancelar': 'Cancel', 'Nueva playlist': 'New playlist', 'Crear': 'Create',
  'Playlist creada': 'Playlist created', 'ya está': 'already in', 'Añadir a una playlist': 'Add to a playlist',
  'Aún no tienes playlists: crea la primera.': 'No playlists yet: create your first one.', 'Playlist borrada': 'Playlist deleted',
  'Borrar': 'Delete', '¿Borrar la playlist?': 'Delete the playlist?', 'Para ti': 'For you', 'Cola': 'Queue',
  'Historial': 'History', 'Mis canciones': 'My songs', 'Playlists': 'Playlists', 'Playlist': 'Playlist',
  'Iniciar radio: una lista de canciones parecidas a esta': 'Start radio: a list of songs like this one',
  'Añadir a la cola (suena después de esta)': 'Add to queue (plays after this one)', 'Añadir a la cola': 'Add to queue',
  'Quitar de esta playlist': 'Remove from this playlist', 'Ponerla': 'Play it', 'No me gusta (no vuelve a salir)': "Dislike (won't show up again)",
  'A la cola (suena después de lo que ya está en ella)': "To the queue (plays after what's already there)",
  'Que suene la siguiente': 'Play it next', 'Será la siguiente': "It's next", 'Subir': 'Move up', 'Bajar': 'Move down',
  'Quitar de la cola': 'Remove from queue', 'Quitada de la cola': 'Removed from queue',
  'Saltarla esta vez (sigue en tu playlist)': 'Skip it this time (stays in your playlist)', 'La saltará esta vez': "It'll be skipped this time",
  'Quitarla de la radio': 'Take it out of the radio', 'Quitada de la radio': 'Taken out of the radio',
  'Ponerla ya': 'Play it now', 'Arrastra para cambiarla de sitio': 'Drag to move it', 'Sonando ahora': 'Now playing', 'Ahora': 'Now',
  '¿Vaciar la cola?': 'Clear the queue?', 'Cola vacía': 'Queue cleared', 'Vaciar': 'Clear',
  'Nada en tu cola. Añade canciones con ': 'Your queue is empty. Add songs with ',
  ' desde Buscar, el Historial, Mis canciones o una playlist.': ' from Search, History, My songs or a playlist.',
  'Deja de seguir la playlist: siguen canciones parecidas a la que suena': 'Stop following the playlist: songs like the one playing come next',
  'Ya no sigue la playlist': 'No longer following the playlist', 'Dejar la playlist': 'Leave the playlist',
  '¿Qué quieres escuchar? Canción, artista o un trozo de la letra': 'What do you want to hear? Song, artist or a bit of the lyrics',
  'Buscar en Mis canciones': 'Search My songs', 'Buscar playlists o canciones': 'Search playlists or songs',
  'Pero sí está en tu biblioteca:': 'But it is in your library:',
  'No está en tu historial, ni en tus canciones, ni en tus playlists.': "It's not in your history, your songs or your playlists.",
  'Lo busca en YouTube, en la pestaña Buscar': 'Searches YouTube, in the Search tab',
  'Solo canciones: nunca mixes ni recopilaciones': 'Songs only: never mixes or compilations', '¿Qué quieres escuchar?': 'What do you want to hear?',
  'Escribe la canción, el artista o un trozo de la letra. A la que pongas la siguen otras parecidas. Solo canciones, nunca mixes.':
    'Type the song, the artist or a bit of the lyrics. Whatever you play is followed by songs like it. Songs only, never mixes.',
  'Lo último que buscaste': 'Your recent searches', 'En tu biblioteca': 'In your library',
  'Prueba con el título y el artista. Aquí nunca salen mixes ni recopilaciones.': 'Try the title and the artist. Mixes and compilations never show up here.',
  'Cargando…': 'Loading…', 'Renombrada': 'Renamed',
  'Nada ha sonado todavía': 'Nothing has played yet', 'Lo que ponga el DJ aparece aquí: dale ♥ a las que te gusten.': 'What the DJ plays shows up here: ♥ the ones you like.',
  'No suena': 'Muted', 'Deshacer: que pueda volver a sonar': 'Undo: let it play again', 'Aleatorio': 'Shuffle',
  'Aún no te gusta ninguna': "You haven't liked any yet", 'Dale ♥ a una canción del historial (o a la que suena) y se guarda aquí.': '♥ a song from your history (or the one playing) and it is saved here.',
  'Quitada de «': 'Removed from «', '»': '»', 'Renombrar': 'Rename', 'Renombrar playlist': 'Rename playlist', 'Guardar': 'Save',
  'Borrar la playlist': 'Delete the playlist', 'Está vacía': "It's empty",
  'En el historial o en Mis canciones, toca + en una canción para añadirla aquí.': 'In History or My songs, tap + on a song to add it here.',
  'Bloqueador de anuncios de Brave': "Brave's ad blocker", 'de tu Brave instalado': 'from your installed Brave', 'listas públicas de Brave': "Brave's public lists",
  /* from the DJ (core/brain.js, core/youtube.js, lib/dj.cjs) */
  'Ya estoy cambiando de canción.': "I'm already changing the song.", 'No pude abrir el reproductor.': "Couldn't open the player.",
  'No encontré Brave, Chrome ni Edge. Instala Brave o indica la ruta con MINIDJ_BROWSER.': "Couldn't find Brave, Chrome or Edge. Install one, or set its path with MINIDJ_BROWSER.",
  'YouTube no contestó. ¿Hay internet?': 'YouTube did not answer. Is there internet?', 'YouTube no contestó como esperaba.': "YouTube didn't answer as expected.",
  'YouTube no me dio canciones. Prueba con otra.': 'YouTube gave no songs. Try another one.', 'No hay una anterior.': 'There is no song before this one.',
  'No la encontré como canción (sin mixes ni recopilaciones).': "Couldn't find it as a song (no mixes or compilations).",
  'Ese no es un vídeo de YouTube.': "That isn't a YouTube video.", 'YouTube no me dio suficientes canciones parecidas a esta. Prueba con otra.': "YouTube didn't give enough songs like this one. Try another.",
  'Escribe una canción o un artista.': 'Type a song or an artist.', 'No sé qué canción es esa.': "I don't know that song.",
  'Ponle un nombre (hasta 40 letras).': 'Give it a name (up to 40 letters).', 'Esa playlist no existe.': "That playlist doesn't exist.",
  'Esa canción ya no está en la cola.': "That song isn't in the queue any more.", 'Esa canción ya no está en la playlist que suena.': "That song isn't in the playing playlist any more.",
  'La cola ya tiene 30 canciones.': 'The queue already has 30 songs.', 'No existe.': "It doesn't exist.", 'Esa ya no está en su historial.': "That one isn't in the history any more.",
  'No está sonando nada.': 'Nothing is playing.', 'Ese momento no existe.': "That moment doesn't exist.", 'La busca al llegar su turno': "Searched when it's its turn",
  'Pon una canción y la siguen otras parecidas a ella': 'Play a song and others like it follow',
  'en tu cola': 'from your queue', 'la elegiste tú': 'you picked it', 'la anterior': 'the one before', 'otra vez, desde el historial': 'again, from your history',
  'YouTube no contesta: una de tus canciones': 'YouTube is not answering: one of your songs', 'Radio · Mis canciones': 'Radio · My songs', 'Radio · tu canción': 'Radio · your song', 'tu canción': 'your song',
  'Porque suena': 'Because you play', 'Porque escuchaste': 'Because you listened to', 'Porque te gusta': 'Because you like', 'Parecida a': 'Like',
};
const PAT = [
  [/^📻 (.*) · sigue sola$/, (m, n) => `📻 ${tx(n)} · keeps going`], [/^Ambiente · (.*)$/, 'Vibe · $1'],
  [/^Tu playlist · (.*) · (\d+)\/(\d+)( · aleatorio)?$/, (m, n, i, t, s) => `Your playlist · ${n} · ${i}/${t}${s ? ' · shuffle' : ''}`],
  [/^Ya estaba en «(.*)»$/, 'Already in «$1»'], [/^Añadida a «(.*)»$/, 'Added to «$1»'],
  [/^«(.*)» y su lista de canciones\. Las canciones siguen en Mis canciones\.$/, '«$1» and its song list. The songs stay in My songs.'],
  [/^En tu cola · (\d+)$/, 'In your queue · $1'], [/^Se quitan las (\d+) canciones que esperan\. La que suena sigue\.$/, 'Removes the $1 waiting songs. The one playing goes on.'],
  [/^Después, de tu playlist «(.*)» · (\d+)$/, 'Next, from your playlist «$1» · $2'], [/^Después · (.*)$/, (m, n) => `Next · ${tx(n)}`],
  [/^Eso es todo lo que hay de «(.*)»\.$/, "That's all there is for «$1»."], [/^Buscar en «(.*)»$/, 'Search «$1»'],
  [/^Nada coincide con «(.*)»$/, 'Nothing matches «$1»'], [/^Buscar «(.*)» en YouTube$/, 'Search «$1» on YouTube'],
  [/^No encontré «(.*)» como canción( \(sin mixes ni recopilaciones\))?\.?$/, (m, q, x) => `Couldn't find «${q}» as a song${x ? ' (no mixes or compilations)' : ''}`],
  [/^No me gusta · (\d+)$/, 'Disliked · $1'], [/^(\d+) de (\d+) canci(ón|ones)$/, (m, a, b) => `${a} of ${b} song${b === '1' ? '' : 's'}`],
  [/^Porque suena (.*)$/, 'Because you play $1'], [/^Porque escuchaste (.*)$/, 'Because you listened to $1'], [/^Porque te gusta (.*)$/, 'Because you like $1'],
  [/^Parecida a (.*)$/, 'Like $1'], [/^tu playlist: (.*)$/, (m, n) => `your playlist: ${tx(n)}`], [/^pedida: (.*)$/, 'you asked for: $1'],
  /* where the songs that come after those come from */
  [/^Sigue sola, siempre en «(.*)»$/, 'It keeps going, always in «$1»'],
  [/^Sigue sola, siempre con canciones parecidas a «(.*)»$/, 'It keeps going, always with songs like «$1»'],
  [/^Sigue sola, siempre con canciones parecidas a las que te gustan$/, 'It keeps going, always with songs like the ones you like'],
  [/^Sigue sola, siempre con canciones parecidas a las que venían sonando$/, 'It keeps going, always with songs like the ones that were playing'],
  [/^Sigue sola, siempre con canciones parecidas a la que suena$/, 'It keeps going, always with songs like the one playing'],
  [/^Sigue sola, siempre con canciones parecidas a las de «(.*)»$/, (m, n) => `It keeps going, always with songs like those in «${tx(n)}»`],
  [/^Al acabar «(.*)», sigue con canciones parecidas a las de esa lista$/, (m, n) => `When «${tx(n)}» ends, songs like the ones in it follow`],
  [/^Sigue con canciones parecidas a «(.*)»$/, 'Songs like «$1» follow'],
  [/^«(.*)» no se puede reproducir aquí\.$/, '«$1» cannot be played here.'], [/^«(.*)» no se puede reproducir aquí: puse otra\.$/, '«$1» cannot be played here: another one is on.'],
  [/^No encontré música de «(.*)»\.$/, "Couldn't find music for «$1»."], [/^YouTube Music contestó (.*)$/, 'YouTube Music answered $1'],
  [/^Ya tienes (\d+) canciones: quita alguna antes\.$/, 'You already have $1 songs: remove one first.'],
  [/^Ya tienes una playlist «(.*)»\.$/, 'You already have a playlist «$1».'], [/^Ya tienes (\d+) playlists: borra alguna antes\.$/, 'You already have $1 playlists: delete one first.'],
  [/^«(.*)» ya tiene (\d+) canciones\.$/, '«$1» already has $2 songs.'], [/^«(.*)» no tiene canciones todavía\.$/, '«$1» has no songs yet.'],
  [/^No tienes una playlist «(.*)»\.$/, "You don't have a playlist «$1»."],
];
export function tx(s) {
  if (LANG === 'es' || !s || typeof s !== 'string') return s;
  if (Object.prototype.hasOwnProperty.call(EN, s)) return EN[s];
  for (const [re, to] of PAT) if (re.test(s)) return s.replace(re, to);
  return s;
}
