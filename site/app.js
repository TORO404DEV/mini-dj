/* Mini DJ — landing: English / Spanish, the download for your system, copy, and reveal on scroll. */
(() => {
  'use strict';
  const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
  document.documentElement.classList.add('js');

  /* ── Spanish (English is the HTML itself) ── */
  const ES = {
    'nav.features': 'Funciones', 'nav.shields': 'Bloqueador', 'nav.download': 'Descargar',
    'hero.pill': 'Gratis y de código abierto · MIT',
    'hero.h1a': 'Música de YouTube,', 'hero.h1b': 'sin ruido.',
    'hero.lead': 'Canciones, una tras otra: nunca mixes de dos horas. Sin anuncios, gracias al bloqueador de Brave. Y un modo solo audio que gasta un 70 % menos de CPU.',
    'hero.star': 'Estrella en GitHub', 'hero.note': 'App de escritorio gratis · Windows, macOS y Linux', 'hero.other': 'otros sistemas',
    'chip.ads': 'anuncios', 'chip.cpu': 'CPU', 'chip.songs': 'Solo', 'chip.only': 'canciones',
    'stats.ads': 'anuncios, sin necesitar Brave', 'stats.radio': 'canciones por radio', 'stats.cpu': 'CPU en modo audio', 'stats.deps': 'dependencias',
    'p.title': 'Tres promesas',
    'p1.h': 'Solo canciones', 'p1.p': 'Salta mixes, recopilaciones, álbumes completos y todo lo que dure más de 8 minutos, aunque lo ponga el autoplay de YouTube. No repite nada de tus últimas 60.',
    'p2.chrome': 'Chrome normal', 'p2.three': 'anuncios en 3 de 4 canciones', 'p2.zero': '0 anuncios',
    'p2.h': 'Sin anuncios: el bloqueador de Brave', 'p2.p': 'Usa las listas y los scriptlets de Brave dentro de la app. No hace falta tener Brave instalado.',
    'p3.video': 'vídeo', 'p3.audio': 'solo audio', 'p3.per': 'CPU por cada 30 s de música',
    'p3.h': 'Ligero como una radio', 'p3.p': 'En modo solo audio no se decodifica nada de vídeo: un 70 % menos de CPU y casi nada de GPU. El ventilador de tu portátil lo agradece.',
    'f.title': 'Todo lo que una app de música debe tener',
    'f1.h': 'Radio', 'f1.p': '50 canciones parecidas desde cualquier canción, y sigue creciendo.',
    'f2.h': 'Para ti', 'f2.p': 'Un feed infinito de canciones como las que escuchas. Sin IA.',
    'f3.h': 'Buscar', 'f3.p': 'Cualquier canción de YouTube, con su carátula. Tu biblioteca primero.',
    'f4.h': 'Cola editable', 'f4.p': 'Arrastra para reordenar, pon la siguiente, quita: como debe ser.',
    'f5.h': 'Me gusta y playlists', 'f5.p': 'Tus canciones y tus playlists, en orden o en aleatorio.',
    'f6.h': 'Vídeo en vivo', 'f6.p': 'Convierte la carátula en el vídeo de la canción cuando quieras.',
    'f7.h': 'Favoritas sin cortes', 'f7.p': 'Las que te gustan se guardan una vez y nunca se traban.',
    'f8.h': 'Tuyo', 'f8.p': 'Corre en tu ordenador. Sin cuenta, sin rastreo, sin nube.',
    's1': 'El vídeo de la canción, en vivo', 's2': 'Buscar: tu biblioteca primero', 's3': 'Una radio que no se acaba',
    'sh.title': 'Cómo bloquea los anuncios de YouTube',
    'sh.sub': 'YouTube esconde sus anuncios dentro de los datos del propio vídeo. El bloqueador de Brave los borra antes de que el reproductor los lea, y Mini DJ lleva ese bloqueador a cualquier navegador.',
    'st1.h': 'Las listas de Brave', 'st1.p': 'Las listas de filtros que usa Brave: uBlock Origin, EasyList y las propias de Brave.',
    'st2.h': 'Los scriptlets limpian los datos', 'st2.p': 'Pequeños scripts borran <code>adPlacements</code> de los datos del vídeo, antes de que corra el código de YouTube.',
    'st3.h': 'El reproductor ni se entera', 'st3.p': 'No había ningún anuncio que poner. Las peticiones de publicidad y rastreo también se bloquean.',
    'd.title': 'Descarga Mini DJ', 'd.sub': 'Una app de escritorio de verdad: descargas, instalas y suena. Nada más que instalar.',
    'd.open.win': 'Doble clic para instalar', 'd.open.mac': 'Arrastra a Aplicaciones', 'd.open.linux': 'Hazlo ejecutable y ábrelo', 'd.kind.win': 'Instalador · Windows 10 / 11',
    'd.needs': 'Mini DJ es gratis y no lleva firma de código: la primera vez Windows dice «Más información → Ejecutar de todas formas» y macOS «clic derecho → Abrir».',
    'd.src': 'O desde el código:', 'd.copy': 'Copiar',
    'c.h': 'Hecho a la vista de todos.', 'c.p': 'Mini DJ es gratis y con licencia MIT. Lee el código, abre un issue, manda un pull request, o deja una estrella para que otros lo encuentren.',
    'c.gh': 'Ver en GitHub',
    'foot.note': 'Sin relación con YouTube, Google, Brave ni uBlock Origin. Para escucha personal.',
  };
  const EN = {}; $$('[data-i18n]').forEach(el => { EN[el.dataset.i18n] = el.innerHTML; });
  const DL = { en: { win: 'Download for Windows', mac: 'Download for macOS', linux: 'Download for Linux', copied: 'Copied ✓' },
               es: { win: 'Descargar para Windows', mac: 'Descargar para macOS', linux: 'Descargar para Linux', copied: 'Copiado ✓' } };
  let lang = (() => { try { const s = localStorage.getItem('minidj.lang'); if (s === 'en' || s === 'es') return s; } catch (e) {} return /^es\b/i.test(navigator.language || '') ? 'es' : 'en'; })();
  function setLang(l) {
    lang = l; document.documentElement.lang = l;
    $$('[data-i18n]').forEach(el => { const k = el.dataset.i18n, v = l === 'es' ? ES[k] : EN[k]; if (v != null) el.innerHTML = v; });   // our own strings only
    $('#lang').textContent = l === 'es' ? 'EN' : 'ES';
    document.title = l === 'es' ? 'Mini DJ — Música de YouTube, sin ruido' : 'Mini DJ — YouTube music, without the noise';
    paintDownload();
  }
  $('#lang').addEventListener('click', () => { const n = lang === 'es' ? 'en' : 'es'; try { localStorage.setItem('minidj.lang', n); } catch (e) {} setLang(n); });

  /* ── the download for this computer ── */
  const ua = navigator.userAgent || '', plat = (navigator.userAgentData && navigator.userAgentData.platform) || navigator.platform || '';
  const os = /mac/i.test(plat) || /Mac OS X/.test(ua) ? (/iPhone|iPad/.test(ua) ? '' : 'mac') : /win/i.test(plat) || /Windows/.test(ua) ? 'win' : /linux/i.test(plat) && !/Android/.test(ua) ? 'linux' : '';
  const REL = 'https://github.com/TORO404DEV/mini-dj/releases/latest/download/';
  const FILE = { win: 'Mini-DJ-Setup.exe', mac: 'Mini-DJ-macOS-arm64.dmg', linux: 'Mini-DJ-Linux-x86_64.AppImage' };
  function paintDownload() {
    const main = $('#dl-main'), label = $('#dl-main-label');
    if (os && FILE[os]) { main.href = REL + FILE[os]; label.textContent = DL[lang][os]; }
    else { main.href = '#download'; label.textContent = lang === 'es' ? 'Descargar' : 'Download'; }   // a phone: the list of systems
  }
  $$('.oscard').forEach(c => { if (c.dataset.os === os) c.classList.add('mine'); });
  /* Intel Mac: Chrome tells it (userAgentData.getHighEntropyValues); then the main button gets the x64 build */
  if (os === 'mac' && navigator.userAgentData && navigator.userAgentData.getHighEntropyValues) {
    navigator.userAgentData.getHighEntropyValues(['architecture']).then(v => {
      if (v.architecture === 'x86') { FILE.mac = 'Mini-DJ-macOS-x64.dmg'; paintDownload(); $$('.oscard').forEach(c => c.classList.toggle('mine', c.dataset.os === 'macx')); }
    }).catch(() => {});
  }

  /* ── copy the source command ── */
  $('#copy').addEventListener('click', async () => {
    const b = $('#copy');
    try { await navigator.clipboard.writeText($('#srccode').textContent); b.textContent = DL[lang].copied; b.classList.add('done'); setTimeout(() => { b.classList.remove('done'); b.innerHTML = lang === 'es' ? ES['d.copy'] : EN['d.copy']; }, 1800); } catch (e) {}
  });

  /* ── reveal on scroll, the nav's line ── */
  const io = 'IntersectionObserver' in window ? new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } }), { rootMargin: '0px 0px -8% 0px' }) : null;
  $$('.reveal').forEach((el, i) => { el.style.transitionDelay = (i % 4) * 70 + 'ms'; if (io) io.observe(el); else el.classList.add('in'); });
  const nav = $('.nav'); const onScroll = () => nav.classList.toggle('scrolled', scrollY > 10); addEventListener('scroll', onScroll, { passive: true }); onScroll();

  setLang(lang);
})();
