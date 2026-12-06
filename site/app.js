/* Mini DJ — landing: English / Spanish, the download for your system (hero, cards and the mini player), copy, reveal on scroll. */
(() => {
  'use strict';
  const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
  document.documentElement.classList.add('js');

  /* ── Spanish (English is the HTML itself) ── */
  const ES = {
    'nav.features': 'Funciones', 'nav.shields': 'Bloqueador', 'nav.download': 'Descargar', 'nav.get': 'Descargar',
    'hero.h1a': 'Tu música.', 'hero.h1b': 'Sin ruido.',
    'hero.lead': 'Un reproductor gratis para YouTube —en tu ordenador y en Android— que pone canciones, nunca mixes de dos horas. Sin anuncios. Un 70 % más ligero en modo audio.',
    'hero.star': 'Estrella en GitHub', 'hero.note': 'Gratis · Código abierto · Sin cuenta', 'hero.other': 'todos los sistemas',
    'chip.ads': 'anuncios', 'chip.cpu': 'CPU', 'chip.songs': 'Solo', 'chip.only': 'canciones',
    'stats.ads': 'anuncios, sin necesitar Brave', 'stats.radio': 'canciones por radio', 'stats.cpu': 'CPU en modo audio', 'stats.os': 'sistemas: Windows, macOS, Linux, Android',
    'f.title1': 'Todo lo que una app de música debe hacer.', 'f.title2': 'Nada de lo que no.',
    'k.songs': 'Solo canciones', 't1.h': 'Nunca más un mix de dos horas.', 't1.p': 'Salta mixes, recopilaciones, álbumes completos y todo lo que dure más de 8 minutos, aunque lo ponga el autoplay de YouTube.',
    'k.ads': 'Sin anuncios', 't2.h': 'El bloqueador de Brave, dentro.', 't2.chrome': 'Chrome normal', 't2.three': 'anuncios en 3 de 4 canciones', 't2.zero': '0 anuncios',
    'k.light': 'Ligero', 't3.h': 'Solo audio, 70 % menos CPU.', 't3.video': 'vídeo', 't3.audio': 'audio',
    'k.radio': 'Radio', 't4.h': '50 canciones como la que te encanta.', 't4.p': 'Del propio Mix de YouTube de esa canción, máximo 3 por artista, y no se acaba.',
    't5.h': 'Para ti', 't5.p': 'Un feed infinito de canciones como las tuyas. Sin IA.',
    't6.h': 'Cola editable', 't6.p': 'Arrastra, reordena, pon la siguiente.',
    't7.h': 'Me gusta y playlists', 't7.p': 'Las tuyas, en orden o en aleatorio.',
    't8.h': 'Vídeo en vivo', 't8.p': 'La carátula se convierte en el vídeo.',
    't9.h': 'Teclas multimedia', 't9.p': 'Play, pausa, siguiente: desde tu teclado.',
    't10.h': 'Tuyo', 't10.p': 'Sin cuenta, sin rastreo, sin nube.',
    's1': 'El vídeo de la canción, en vivo', 's2': 'Buscar: tu biblioteca primero', 's3': 'Una radio que no se acaba',
    'sh.title': 'Cómo bloquea los anuncios de YouTube',
    'sh.sub': 'YouTube esconde sus anuncios dentro de los datos del propio vídeo. El bloqueador de Brave los borra antes de que el reproductor los lea, y Mini DJ lleva ese bloqueador dentro de la app.',
    'st1.h': 'Las listas de Brave', 'st1.p': 'Las listas de filtros que usa Brave: uBlock Origin, EasyList y las propias de Brave.',
    'st2.h': 'Los scriptlets limpian los datos', 'st2.p': 'Pequeños scripts borran <code>adPlacements</code> de los datos del vídeo, antes de que corra el código de YouTube.',
    'st3.h': 'El reproductor ni se entera', 'st3.p': 'No había ningún anuncio que poner. Las peticiones de publicidad y rastreo también se bloquean.',
    'd.title': 'Consigue Mini DJ', 'd.sub': 'Una app de verdad: descargas, instalas y suena. Nada más que instalar.',
    'd.kind.win': 'Instalador · Windows 10 / 11', 'd.open.win': 'Doble clic para instalar', 'd.open.mac': 'Arrastra a Aplicaciones', 'd.open.linux': 'Hazlo ejecutable y ábrelo', 'd.kind.android': 'Móvil y tablet · APK', 'd.open.android': 'Ábrelo para instalar', 'd.soon': 'Próximamente',
    'd.needs': 'Mini DJ es gratis y no lleva firma de código: la primera vez Windows dice «Más información → Ejecutar de todas formas», macOS «clic derecho → Abrir» y Android te pide permitir instalar desde tu navegador.',
    'd.gpl': 'La app de Android no tiene anuncios y sigue sonando con la pantalla apagada. Es GPL-3.0: <a href="https://github.com/TORO404DEV/mini-dj/releases/latest/download/Mini-DJ-Android-source.zip">su código fuente</a>.',
    'd.src': 'O desde el código:', 'd.copy': 'Copiar',
    'c.h': 'Hecho a la vista de todos.', 'c.p': 'Mini DJ es gratis y con licencia MIT. Lee el código, abre un issue, manda un pull request, o deja una estrella para que otros lo encuentren.',
    'c.gh': 'Ver en GitHub',
    'foot.note': 'Sin relación con YouTube, Google, Brave ni uBlock Origin. Para escucha personal.',
    'dock.s': 'Tu música, sin ruido', 'dock.dl': 'Descargar',
  };
  const EN = {}; $$('[data-i18n]').forEach(el => { EN[el.dataset.i18n] = el.innerHTML; });
  const UI = { en: { win: 'Download for Windows', mac: 'Download for macOS', linux: 'Download for Linux', android: 'Download for Android', any: 'Download', copied: 'Copied ✓', mine: 'Your system' },
               es: { win: 'Descargar para Windows', mac: 'Descargar para macOS', linux: 'Descargar para Linux', android: 'Descargar para Android', any: 'Descargar', copied: 'Copiado ✓', mine: 'Tu sistema' } };
  let lang = (() => { try { const s = localStorage.getItem('minidj.lang'); if (s === 'en' || s === 'es') return s; } catch (e) {} /* the visitor's languages in order: the first one we speak wins (a French visitor who also reads Spanish gets Spanish) */
    for (const l of (navigator.languages && navigator.languages.length ? navigator.languages : [navigator.language || 'en'])) { const b = String(l).toLowerCase().slice(0, 2); if (b === 'es' || b === 'en') return b; }
    return 'en'; })();

  /* ── the download for this computer ── */
  const ua = navigator.userAgent || '', plat = (navigator.userAgentData && navigator.userAgentData.platform) || navigator.platform || '';
  const os = /Android/.test(ua) ? 'android' : /iPhone|iPad/.test(ua) ? '' : /mac/i.test(plat) || /Mac OS X/.test(ua) ? 'mac' : /win/i.test(plat) || /Windows/.test(ua) ? 'win' : /linux/i.test(plat) ? 'linux' : '';
  const REL = 'https://github.com/TORO404DEV/mini-dj/releases/latest/download/';
  const FILE = { win: 'Mini-DJ-Setup.exe', mac: 'Mini-DJ-macOS-arm64.dmg', linux: 'Mini-DJ-Linux-x86_64.AppImage', android: 'Mini-DJ-Android.apk' };
  let card = os === 'mac' ? 'mac' : os;
  function paintDownload() {
    const href = os && FILE[os] ? REL + FILE[os] : os === 'mac' ? 'https://github.com/TORO404DEV/mini-dj/releases' : '#download';
    $('#dl-main').href = href; $('#dl-dock').href = href;
    $('#dl-main-label').textContent = os ? UI[lang][os] : UI[lang].any;
    $$('.oscard').forEach(c => { const m = c.dataset.os === card; c.classList.toggle('mine', m); if (m) c.dataset.mine = UI[lang].mine; else delete c.dataset.mine; });
  }
  /* an Intel Mac says so to Chrome (userAgentData.getHighEntropyValues): then the x64 build */
  if (os === 'mac' && navigator.userAgentData && navigator.userAgentData.getHighEntropyValues) {
    navigator.userAgentData.getHighEntropyValues(['architecture']).then(v => { if (v.architecture === 'x86') { if (FILE.mac) FILE.mac = 'Mini-DJ-macOS-x64.dmg'; card = 'macx'; paintDownload(); } }).catch(() => {});
  }

  function setLang(l) {
    lang = l; document.documentElement.lang = l;
    $$('[data-i18n]').forEach(el => { const k = el.dataset.i18n, v = l === 'es' ? ES[k] : EN[k]; if (v != null) el.innerHTML = v; });   // our own strings only
    $('#lang').textContent = l === 'es' ? 'EN' : 'ES';
    document.title = l === 'es' ? 'Mini DJ — Tu música. Sin ruido.' : 'Mini DJ — Your music. No noise.';
    paintDownload();
  }
  $('#lang').addEventListener('click', () => { const n = lang === 'es' ? 'en' : 'es'; try { localStorage.setItem('minidj.lang', n); } catch (e) {} setLang(n); });

  /* ── copy the source command ── */
  $('#copy').addEventListener('click', async () => {
    const b = $('#copy');
    try { await navigator.clipboard.writeText($('#srccode').textContent); b.textContent = UI[lang].copied; b.classList.add('done');
      setTimeout(() => { b.classList.remove('done'); b.innerHTML = lang === 'es' ? ES['d.copy'] : EN['d.copy']; }, 1800); } catch (e) {}
  });

  /* ── reveal on scroll ── */
  const io = 'IntersectionObserver' in window ? new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } }), { rootMargin: '0px 0px -6% 0px' }) : null;
  $$('.reveal').forEach((el, i) => { el.style.transitionDelay = (i % 4) * 60 + 'ms'; if (io) io.observe(el); else el.classList.add('in'); });

  setLang(lang);
})();
