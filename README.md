# ♪ Mini DJ

Un reproductor de música sobre YouTube que pone **canciones, una tras otra, nunca mixes**. Tiene me gusta, playlists, radio, un feed «Para ti», una cola editable, modo solo audio, **el bloqueador de anuncios de Brave** y copias locales de tus canciones favoritas para que no se corten. Sin dependencias: Node y cualquier navegador Chromium (Chrome, Edge, Brave…). **No hace falta instalar Brave.**

> **English:** a self-hosted YouTube music player that plays *songs*, never mixes or compilations. Likes, playlists, song radio, an infinite «for you» feed, an editable queue, live video and offline copies of your liked songs. Brave's own ad blocker (its filter lists and scriptlets) runs inside any Chromium, so Brave is not required, and a solo-audio mode cuts the browser's CPU by ~70 %. Zero npm dependencies: Node ≥ 22 plus Chrome, Edge, Brave or Chromium. The UI is in Spanish for now.

## Qué hace

- **Solo canciones.** Descarta mixes, recopilaciones, álbumes completos, sesiones, radios, «top 10», «grandes éxitos» y todo lo que dure más de 8 minutos, incluso si el autoplay de YouTube lo pone. No repite nada de las últimas 60.
- **Sigue el ambiente.** Al terminar una canción pone una parecida (lo que YouTube sugiere al lado), luego tu cola, y si no, una búsqueda de tu «vibe».
- **Para ti.** Recomendaciones a partir de lo que escuchas y de tus ♥, en scroll infinito y recargables. Sin IA.
- **Buscar.** Cualquier canción de YouTube, con carátula y duración. Primero muestra lo que ya tienes en tu biblioteca.
- **Cola.** Reordenar (arrastrando o con ↑ ↓), subir a «la siguiente», quitar y poner ya. También ves lo que queda de la playlist que suena.
- **Mis canciones y playlists.** Me gusta, no me gusta (esa canción no vuelve sola), crear, renombrar y borrar playlists, reproducir en orden o en aleatorio.
- **Radio.** Desde cualquier canción arma una estación de canciones parecidas que crece sola al acercarse al final, con como mucho 3 canciones por artista.
- **Vídeo en vivo.** La carátula puede cambiar al vídeo de la canción.
- **Solo audio.** No se decodifica vídeo: el navegador del reproductor se minimiza, YouTube baja a 144p sin dibujarse y tus canciones descargadas suenan con un `<audio>`. Medido: unos **12,9 s de CPU cada 30 s con vídeo frente a 3,9 s en solo audio** (−70 %), con la GPU prácticamente a cero.
- **Sin anuncios, con el bloqueador de Brave** (ver abajo).
- **Sin cortes en tus favoritas.** Si tienes [yt-dlp](https://github.com/yt-dlp/yt-dlp) y ffmpeg, cada canción con ♥ se descarga una vez (360p) y suena desde el disco.
- **Control desde la terminal** con `bin/djctl.cjs`, útil para scripts, bots o agentes de IA.

## Cómo funciona

El servidor abre **su propio navegador** (Brave, Chrome o Edge, el que encuentre), con un perfil aparte, fuera de la pantalla, y lo maneja por el protocolo de DevTools (solo en `127.0.0.1`). El sonido sale de ese navegador. La página que abres es el control remoto: dice el volumen y avisa de que alguien escucha. Si cierras todas las páginas, la música se pausa a los ~2 minutos, salvo que actives `MINIDJ_KEEP_PLAYING=1`.

## El bloqueador de Brave, sin Brave

Los «Shields» de Brave son tres piezas, y las tres son públicas:

1. **Listas de filtros**: las de uBlock Origin, EasyList, EasyPrivacy y las propias de Brave, según el catálogo de Brave ([brave/adblock-resources](https://github.com/brave/adblock-resources)).
2. **Recursos**: los *scriptlets* que esas listas llaman por nombre (por ejemplo `json-prune-fetch-response`, que borra `adPlacements` de la respuesta del reproductor de YouTube) y archivos neutros para responder a los anuncios.
3. **El motor** (adblock-rust), que decide qué scriptlets y qué CSS recibe cada página y qué peticiones se bloquean.

`lib/shields.cjs` reimplementa el motor (3) en JS para las páginas que abre el reproductor, sobre las listas y recursos **de Brave** (1 y 2):

- **Si tienes Brave instalado**, usa exactamente sus archivos (los componentes de su carpeta de datos).
- **Si no**, los arma desde las mismas fuentes públicas de las que los arma Brave. Los scriptlets de uBlock Origin son código descargado, así que se convierten a texto en un proceso hijo con el modelo de permisos de Node (sin red, sin escribir y sin leer nada más que su carpeta), nunca en el servidor.

En YouTube aplica, como adblock-rust: los scriptlets `##+js(...)` con sus dependencias y excepciones, el CSS cosmético del sitio y el bloqueo de red (`||host^`, `$domain`, `$third-party`, tipos, `@@`, `$important`, `$badfilter` y `$redirect` con el recurso neutro). Se actualiza una vez al día y lo de YouTube queda guardado para arrancar sin red. Debajo hay una red de seguridad: si aun así se cuela un anuncio, se silencia, se salta y se adelanta a 16×.

Prueba hecha con Google Chrome (sin bloqueador propio) y las mismas 4 canciones: sin Mini DJ, YouTube mandó anuncios en 3 de 4 y uno llegó a verse. Con Mini DJ, ninguno, con unas 150 peticiones de publicidad y rastreo bloqueadas.

```
public/         la página: player.js (la UI), player.css, kit.js, index.html
lib/dj.cjs      el motor: elige canciones, maneja el navegador, la biblioteca, la radio y el feed
lib/shields.cjs el bloqueador de Brave (y shields-ubo.cjs, que lee los scriptlets de uBlock en un proceso aislado)
lib/win/        en Windows, esconde la ventana del navegador (sin botón en la barra de tareas ni Alt+Tab)
bin/djctl.cjs   control por terminal
server.cjs      el servidor HTTP (sin dependencias)
data/           lo tuyo, fuera de git: estado, biblioteca, perfil del navegador y canciones descargadas
```

## Instalar y usar

Necesitas:
- **Node 22 o más nuevo.**
- **Chrome, Edge, Brave o Chromium**, el que ya tengas.
- Opcional: **yt-dlp** y **ffmpeg** en el PATH, para las copias locales.

```sh
git clone <este repo> mini-dj
cd mini-dj
node server.cjs        # abre http://127.0.0.1:4848
```

En Windows también puedes hacer doble clic en `Mini DJ.cmd`.

Atajos: `/` o `Ctrl+F` van al buscador, `Esc` cierra lo que está encima y `Enter` en el buscador pone la primera.

### Desde la terminal

```sh
node bin/djctl.cjs now
node bin/djctl.cjs play "bad bunny dakiti"
node bin/djctl.cjs queue "rosalía despechá"
node bin/djctl.cjs vibe "rock en español de los 90"
node bin/djctl.cjs next | stop | start | like | mine shuffle
node bin/djctl.cjs audio on | audio off
node bin/djctl.cjs playlist play "Gym"
```

## Configuración

Todo es opcional y va por variables de entorno:

| Variable | Qué hace | Por defecto |
|---|---|---|
| `MINIDJ_PORT` | Puerto de la página | `4848` |
| `MINIDJ_CDP_PORT` | Puerto DevTools del navegador del reproductor | `9334` |
| `MINIDJ_DATA` | Carpeta de datos | `./data` |
| `MINIDJ_BROWSER` | Ruta a Brave, Chrome, Edge o Chromium | lo busca solo |
| `MINIDJ_YTDLP` / `MINIDJ_FFMPEG` | Rutas a yt-dlp / ffmpeg | el PATH |
| `MINIDJ_VIBE` | Qué suena cuando no hay nada pedido | `pop latino actual` |
| `MINIDJ_HL` / `MINIDJ_GL` | Idioma y país de YouTube para buscar | `es` / `MX` |
| `MINIDJ_KEEP_PLAYING` | `1` = sigue sonando sin ninguna página abierta | apagado |
| `MINIDJ_NO_OPEN` | `1` = no abre la página al arrancar | apagado |
| `MINIDJ_SHIELDS` | Bloqueador de Brave: `auto` (el Brave del PC; si no, fuentes públicas) · `local` · `public` · `off` | `auto` |
| `MINIDJ_BROWSER_ARGS` | Opciones extra para el navegador del reproductor (p. ej. `--mute-audio`) | — |

## API

Todas las peticiones POST llevan la cabecera `X-DJ: 1`.

| | |
|---|---|
| `GET /api/dj` | lo que suena |
| `GET /api/dj/library` | historial, me gusta, playlists, cola |
| `GET /api/dj/feed?page=N&fresh=1` | «Para ti» |
| `GET /api/dj/frame` | el fotograma actual del vídeo (JPEG) |
| `POST /api/dj` `{ cmd, q }` | `next · play · queue · vibe · stop · start · like · unlike · likes · mine · playlist` |
| `POST /api/dj/play` `{ id }` · `{ pid \| mine, shuffle, from }` | poner una canción o una playlist |
| `POST /api/dj/find` `{ q }` | buscar en YouTube |
| `POST /api/dj/queue` `{ id, title }` · `/api/dj/queue/edit` `{ op, qid, to, li }` | la cola |
| `POST /api/dj/like` · `/api/dj/dislike` `{ id, on }` | ♥ / 👎 |
| `POST /api/dj/playlist` `{ op, pid, name, id }` | `create · rename · delete · add · remove` |
| `POST /api/dj/radio` `{ id }` | radio desde una canción |
| `POST /api/dj/listen` `{ vol }` | volumen 0–100, y «alguien escucha» |
| `POST /api/dj/mode` `{ audio }` | solo audio sí / no |

## Avisos

- Mini DJ lee las páginas públicas de YouTube y controla un navegador normal. No usa la API oficial y puede romperse si YouTube cambia su web. Úsalo para escucha personal y respeta los [términos de YouTube](https://www.youtube.com/t/terms).
- Descargar canciones con yt-dlp puede no estar permitido en tu país o por los términos del servicio. Es opcional y se apaga simplemente no instalando yt-dlp.
- Las listas de filtros y los scriptlets se **descargan al usarlo**, no vienen en este repositorio, y tienen sus propias licencias: uBlock Origin (GPLv3), EasyList (CC BY-SA 3.0 / GPLv3) y Brave (MPL-2.0). Mini DJ no tiene relación con Brave ni con uBlock Origin.
- El servidor solo escucha en `127.0.0.1` y no está pensado para exponerse a internet.

## Licencia

MIT
