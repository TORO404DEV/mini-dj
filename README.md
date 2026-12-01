# ♪ Mini DJ

Un reproductor de música sobre YouTube que pone **canciones, una tras otra, nunca mixes**. Tiene me gusta, playlists, radio, un feed «Para ti», una cola editable y copias locales de tus canciones favoritas para que no se corten. Sin dependencias: Node y un navegador Chromium.

> **English:** a self-hosted YouTube music player that plays *songs*, never mixes or compilations. Likes, playlists, song radio, an infinite «for you» feed, an editable queue, live video and offline copies of your liked songs. Zero npm dependencies: Node ≥ 22 plus Brave, Chrome, Edge or Chromium. The UI is in Spanish for now.

## Qué hace

- **Solo canciones.** Descarta mixes, recopilaciones, álbumes completos, sesiones, radios, «top 10», «grandes éxitos» y todo lo que dure más de 8 minutos, incluso si el autoplay de YouTube lo pone. No repite nada de las últimas 60.
- **Sigue el ambiente.** Al terminar una canción pone una parecida (lo que YouTube sugiere al lado), luego tu cola, y si no, una búsqueda de tu «vibe».
- **Para ti.** Recomendaciones a partir de lo que escuchas y de tus ♥, en scroll infinito y recargables. Sin IA.
- **Buscar.** Cualquier canción de YouTube, con carátula y duración. Primero muestra lo que ya tienes en tu biblioteca.
- **Cola.** Reordenar (arrastrando o con ↑ ↓), subir a «la siguiente», quitar y poner ya. También ves lo que queda de la playlist que suena.
- **Mis canciones y playlists.** Me gusta, no me gusta (esa canción no vuelve sola), crear, renombrar y borrar playlists, reproducir en orden o en aleatorio.
- **Radio.** Desde cualquier canción arma una estación de canciones parecidas que crece sola al acercarse al final, con como mucho 3 canciones por artista.
- **Vídeo en vivo.** La carátula puede cambiar al vídeo de la canción.
- **Sin cortes en tus favoritas.** Si tienes [yt-dlp](https://github.com/yt-dlp/yt-dlp) y ffmpeg, cada canción con ♥ se descarga una vez (360p) y suena desde el disco.
- **Control desde la terminal** con `bin/djctl.cjs`, útil para scripts, bots o agentes de IA.

## Cómo funciona

El servidor abre **su propio navegador** (Brave si lo tienes: sus Shields bloquean los anuncios de YouTube), con un perfil aparte, fuera de la pantalla, y lo maneja por el protocolo de DevTools (solo en `127.0.0.1`). El sonido sale de ese navegador. La página que abres es el control remoto: dice el volumen y avisa de que alguien escucha. Si cierras todas las páginas, la música se pausa a los ~2 minutos, salvo que actives `MINIDJ_KEEP_PLAYING=1`.

```
public/         la página: player.js (la UI), player.css, kit.js, index.html
lib/dj.cjs      el motor: elige canciones, maneja el navegador, la biblioteca, la radio y el feed
lib/win/        en Windows, esconde la ventana del navegador (sin botón en la barra de tareas ni Alt+Tab)
bin/djctl.cjs   control por terminal
server.cjs      el servidor HTTP (sin dependencias)
data/           lo tuyo, fuera de git: estado, biblioteca, perfil del navegador y canciones descargadas
```

## Instalar y usar

Necesitas:
- **Node 22 o más nuevo.**
- **Brave** (recomendado), Chrome, Edge o Chromium.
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

## Avisos

- Mini DJ lee las páginas públicas de YouTube y controla un navegador normal. No usa la API oficial y puede romperse si YouTube cambia su web. Úsalo para escucha personal y respeta los [términos de YouTube](https://www.youtube.com/t/terms).
- Descargar canciones con yt-dlp puede no estar permitido en tu país o por los términos del servicio. Es opcional y se apaga simplemente no instalando yt-dlp.
- El servidor solo escucha en `127.0.0.1` y no está pensado para exponerse a internet.

## Licencia

MIT
