<div align="center">

<img src="docs/logo.svg" width="112" alt="Logo de Mini DJ">

# Mini DJ

**Un reproductor de música de escritorio para YouTube que pone _canciones_, nunca mixes de una hora.**<br>
Me gusta, playlists, radio por canción, un feed «Para ti» y una cola editable, con **el bloqueador de anuncios de Brave** integrado y un modo **solo audio** que gasta un 70 % menos de CPU. Windows, macOS y Linux.

[![Última versión](https://img.shields.io/github/v/release/TORO404DEV/mini-dj?color=1fdf64&label=versi%C3%B3n)](https://github.com/TORO404DEV/mini-dj/releases/latest)
[![CI](https://github.com/TORO404DEV/mini-dj/actions/workflows/ci.yml/badge.svg)](https://github.com/TORO404DEV/mini-dj/actions/workflows/ci.yml)
[![Descargas](https://img.shields.io/github/downloads/TORO404DEV/mini-dj/total?color=6c5ce7&label=descargas)](https://github.com/TORO404DEV/mini-dj/releases)
[![Licencia: MIT](https://img.shields.io/badge/licencia-MIT-22c55e)](LICENSE)
[![App de escritorio](https://img.shields.io/badge/escritorio-Electron-47848f?logo=electron&logoColor=white)](https://www.electronjs.org)

[**⬇️ Descargar**](#%EF%B8%8F-descargar) · [Web](https://minidj.ih0st.dev) · [Funciones](#-funciones) · [Cómo funciona](#%EF%B8%8F-cómo-funciona) · [Preguntas](#-preguntas-frecuentes) · [English](README.md)

<br>

<img src="docs/demo.gif" alt="Mini DJ: buscar una canción, darle me gusta, la cola y una playlist" width="860">

</div>

<br>

## 🤔 Por qué

YouTube tiene todas las canciones, pero como reproductor de música es malo. El autoplay acaba en un «MIX GRANDES ÉXITOS 2026» de dos horas, los anuncios cortan entre canción y canción, y una pestaña de fondo con vídeo se come la CPU.

Mini DJ arregla eso y se queda con lo bueno de YouTube:

- 🎵 **Solo canciones.** Salta mixes, recopilaciones, álbumes completos, «top 10», sesiones en vivo y todo lo que dure más de 8 minutos, aunque lo ponga el autoplay de YouTube.
- 🛡️ **Sin anuncios.** Lleva el bloqueador de Brave (sus listas y sus scriptlets) dentro de la app. No hace falta Brave.
- 🎧 **Ligero.** En solo audio no se decodifica nada de vídeo: un 70 % menos de CPU y casi nada de GPU.
- 🔒 **Tuyo.** Corre en tu ordenador, sin cuenta, sin telemetría y sin nube. Tu biblioteca es un archivo JSON.

## ⬇️ Descargar

Una app de escritorio de verdad: **descargas, instalas y suena**. No hay que instalar nada más: ni Node ni un navegador.

| | Descarga | Luego |
|---|---|---|
| <img src="https://img.shields.io/badge/-Windows-0078D6?logo=windows&logoColor=white" alt="Windows"> | [**Mini-DJ-Setup.exe**](https://github.com/TORO404DEV/mini-dj/releases/latest/download/Mini-DJ-Setup.exe) | Doble clic. Mini DJ se instala y se abre; queda en el menú Inicio y en el escritorio. ¹ |
| <img src="https://img.shields.io/badge/-macOS%20(Apple%20silicon)-000000?logo=apple&logoColor=white" alt="macOS Apple silicon"> | [**Mini-DJ-macOS-arm64.dmg**](https://github.com/TORO404DEV/mini-dj/releases/latest/download/Mini-DJ-macOS-arm64.dmg) | Ábrelo y arrastra **Mini DJ** a **Aplicaciones**. ² |
| <img src="https://img.shields.io/badge/-macOS%20(Intel)-000000?logo=apple&logoColor=white" alt="macOS Intel"> | [**Mini-DJ-macOS-x64.dmg**](https://github.com/TORO404DEV/mini-dj/releases/latest/download/Mini-DJ-macOS-x64.dmg) | Ábrelo y arrastra **Mini DJ** a **Aplicaciones**. ² |
| <img src="https://img.shields.io/badge/-Linux-FCC624?logo=linux&logoColor=black" alt="Linux"> | [**Mini-DJ-Linux-x86_64.AppImage**](https://github.com/TORO404DEV/mini-dj/releases/latest/download/Mini-DJ-Linux-x86_64.AppImage) | Hazlo ejecutable y ábrelo. |

Al cerrar la ventana se cierra Mini DJ y la música para. Pausa, siguiente y anterior funcionan con las teclas multimedia del teclado.

<sub>Mini DJ es gratis y no lleva firma de código (un certificado cuesta dinero cada año), así que la primera vez tu sistema pregunta:<br>
¹ Windows: «Windows protegió tu PC» → **Más información** → **Ejecutar de todas formas**.<br>
² macOS: «no se puede verificar al desarrollador» → clic derecho en Mini DJ → **Abrir** → **Abrir** (en macOS 15: Ajustes del Sistema → Privacidad y seguridad → **Abrir igualmente**).<br>
GitHub Actions construye los instaladores y abre la app en Windows, macOS y Linux antes de publicarlos; cada uno tiene al lado su suma de verificación (`.sha256`) en la [página de la versión](https://github.com/TORO404DEV/mini-dj/releases/latest).</sub>

<details>
<summary><b>O desde el código</b></summary>

```sh
git clone https://github.com/TORO404DEV/mini-dj.git
cd mini-dj
npm install && npm run desktop     # la app de escritorio
node server.cjs                    # o en tu navegador, sin npm install (Node 22+, más Chrome / Edge / Brave)
```
</details>

## ✨ Funciones

| | |
|---|---|
| 📻 **Radio** | Lo que pongas trae detrás su propia estación: canciones parecidas a esa, todo el rato que escuches. Siempre crece desde la canción que elegiste **tú**, nunca desde la última que sonó: una noche que empieza con Nirvana no acaba en reggaetón. |
| ✨ **Para ti** | Canciones parecidas a las que escuchas y te gustan («porque escuchaste…»), en scroll infinito, recargables y sin IA. |
| 🔎 **Buscar** | Cualquier canción de YouTube, con carátula y duración, todas las que haya: la lista sigue al bajar. Primero lo que ya tienes en tu biblioteca. |
| 📜 **Cola editable** | Arrastrar para reordenar, poner la siguiente, quitar o poner ya. También ves lo que queda de la playlist que suena. |
| ❤️ **Me gusta y 👎 no me gusta** | Las que te gustan van a «Mis canciones». Una que no te gusta no vuelve a sonar sola. |
| 🗂️ **Playlists** | Crear, renombrar y borrar playlists, y añadir o quitar canciones. En orden o en aleatorio. |
| 🎬 **Vídeo en vivo** | La carátula se convierte en el vídeo de la canción. |
| 🎧 **Solo audio** | Sin vídeo: el reproductor se oculta, YouTube baja a 144p sin dibujarse y las canciones descargadas suenan con un `<audio>`. |
| 💾 **Favoritas sin cortes** | Con [yt-dlp](https://github.com/yt-dlp/yt-dlp) y ffmpeg en el PATH, cada canción con ♥ se descarga una vez y suena desde el disco. |
| ⌨️ **Terminal y API** | `djctl play "…"`, `djctl next`… para scripts, atajos de teclado, bots o agentes de IA. |
| 🌍 **Tu idioma** | Español o inglés, según el idioma de tu sistema y sin tocar nada. El idioma y el país de YouTube, y lo primero que suena, también lo siguen. |

## ⚙️ Cómo funciona

```mermaid
flowchart LR
    subgraph APP["🖥️ Mini DJ (una sola app)"]
      UI["Ventana del reproductor<br/>public/ (la que ves)"] -- "API local" --> S["✋ Manos<br/>lib/dj.cjs"]
      S <--> C["🧠 Cerebro<br/>core/ (qué suena después)"]
      S -- "protocolo DevTools" --> B["🎵 Ventana invisible<br/>donde suena YouTube"]
      SH["🛡️ Motor de escudos de Brave<br/>lib/shields.cjs"] -- "scriptlets · CSS · reglas de red" --> B
    end
    B -- "reproduce" --> YT["▶️ YouTube"]
    S -. "lee YouTube Music y YouTube<br/>(nunca toca la ventana que suena)" .-> YT
    S --- L[("💾 tu biblioteca<br/>estado · caché")]
```

Mini DJ es una app de Electron con dos ventanas: la que ves y **una invisible donde suena YouTube** (sin botón en la barra de tareas, nunca toma el foco y el ratón la atraviesa). Las manos la manejan por el protocolo de DevTools, igual que manejan un navegador en la versión de terminal. En solo audio esa ventana se oculta del todo y la canción sigue.

Al terminar una canción, la siguiente sale de tu cola; después, de la playlist que pusiste; y detrás está siempre la estación de lo que elegiste. No repite nada de las últimas 60.

**Un cerebro y una pantalla, en todas partes.** Lo que suena, lo que le sigue, la búsqueda, la cola y tu biblioteca se deciden en un solo sitio, [`core/`](core): JavaScript puro que no sabe de navegadores, de Node ni de teléfonos. La pantalla que ves, [`public/`](public), también es una sola. Cada sistema solo pone sus *manos* (un reproductor, un disco, una red): [`lib/dj.cjs`](lib/dj.cjs) en un ordenador y una app pequeña de Kotlin en [Android](https://github.com/TORO404DEV/mini-dj-android), que corre estos mismos archivos. Un cambio se hace una vez y llega a todos; las mismas escenas de prueba corren en cada uno.

## 🛡️ El bloqueador de Brave, sin Brave

Brave bloquea los anuncios de YouTube mejor que casi todos, y todo lo que usa es público. Son tres piezas:

1. **Listas de filtros**: las de uBlock Origin, EasyList, EasyPrivacy y las de Brave, según su catálogo ([brave/adblock-resources](https://github.com/brave/adblock-resources)).
2. **Scriptlets**: funciones pequeñas que las listas llaman por nombre. YouTube manda sus anuncios *dentro de los datos del propio vídeo* (`adPlacements`, `playerAds`, `adSlots`), y scriptlets como `json-prune-fetch-response` los borran antes de que el reproductor los lea: nunca se entera de que había un anuncio.
3. **El motor** ([adblock-rust](https://github.com/brave/adblock-rust)), que decide qué scriptlets, CSS y reglas de red recibe cada página.

[`lib/shields.cjs`](lib/shields.cjs) es ese motor (3) reescrito en JavaScript para las páginas que abre el reproductor, sobre las listas y scriptlets **de Brave** (1 y 2):

- **¿Tienes Brave?** Usa exactamente los archivos de tu Brave.
- **¿No?** Arma lo mismo desde las fuentes públicas de las que lo arma Brave. Los scriptlets de uBlock Origin son código descargado, así que se pasan a texto en un **proceso hijo con el modelo de permisos de Node** (sin red, sin escribir, sin leer nada fuera de su carpeta), nunca en el servidor.

En YouTube aplica:
- los scriptlets `##+js(…)`, con sus dependencias y excepciones `#@#`;
- el CSS cosmético del sitio;
- las reglas de red: `||host^`, `$domain`, `$third-party`, tipos, `@@`, `$important`, `$badfilter` y `$redirect` con el recurso neutro.

Se actualiza una vez al día y lo de YouTube queda guardado para arrancar sin red. Debajo hay una red de seguridad: si aun así se cuela un anuncio, se silencia, se salta y se adelanta.

> **Medido** con Google Chrome normal y las mismas 4 canciones. Sin Mini DJ, los datos del reproductor de YouTube traían anuncios en 3 de 4 y uno llegó a verse. Con Mini DJ hubo **0 anuncios** y unas 150 peticiones de publicidad y rastreo bloqueadas.

## 🎧 Solo audio

| CPU del navegador del reproductor, cada 30 s | Vídeo | **Solo audio** |
|---|---|---|
| Renderizador | 8,2 s | **3,4 s** |
| GPU | 3,9 s | **0,01 s** |
| Total | 12,9 s | **3,9 s (−70 %)** |

Se activa con el botón 🎧 o con `djctl audio on`. En este modo las búsquedas nunca usan la pestaña que suena: YouTube se lee desde el servidor, así que nada corta la música.

## ⌨️ Terminal

```sh
node bin/djctl.cjs now                         # lo que suena
node bin/djctl.cjs play "rosalía despechá"     # esa canción, ya
node bin/djctl.cjs queue "bad bunny dtmf"      # después de esta
node bin/djctl.cjs vibe "rock en español 90s"  # una radio de ese estilo, desde ahora
node bin/djctl.cjs next | prev | stop | start | like | unlike
node bin/djctl.cjs mine shuffle                # tus me gusta, en aleatorio
node bin/djctl.cjs playlist play "Gym"
node bin/djctl.cjs audio on | audio off
```

<details>
<summary><b>⚙️ Configuración</b> (variables de entorno, todas opcionales)</summary>

| Variable | Qué hace | Por defecto |
|---|---|---|
| `MINIDJ_PORT` | Puerto de la página | `4848` |
| `MINIDJ_CDP_PORT` | Puerto DevTools del navegador del reproductor | `9334` |
| `MINIDJ_DATA` | Carpeta de datos | `./data` |
| `MINIDJ_BROWSER` | Ruta a Brave, Chrome, Edge o Chromium | lo busca solo |
| `MINIDJ_BROWSER_ARGS` | Opciones extra para ese navegador (p. ej. `--mute-audio`) | — |
| `MINIDJ_YTDLP` · `MINIDJ_FFMPEG` | Rutas a yt-dlp / ffmpeg (favoritas sin cortes) | el PATH |
| `MINIDJ_VIBE` | Qué suena la primera vez, antes de que elijas una canción | `pop latino actual` (sistemas en otro idioma: `pop hits`) |
| `MINIDJ_HL` · `MINIDJ_GL` | Idioma y país de YouTube para buscar | los de tu sistema (p. ej. `es` · `MX`) |
| `MINIDJ_SHIELDS` | Bloqueador: `auto` (Brave del PC; si no, fuentes públicas) · `local` · `public` · `off` | `auto` |
| `MINIDJ_KEEP_PLAYING` | `1` = sigue sonando sin ninguna página abierta | apagado (pausa a los ~2 min) |
| `MINIDJ_NO_OPEN` | `1` = no abre la página al arrancar | apagado |

</details>

<details>
<summary><b>🔌 API HTTP</b></summary>

Todo `POST` lleva la cabecera `X-DJ: 1`. El servidor solo contesta en `127.0.0.1` / `localhost`.

| Ruta | |
|---|---|
| `GET /api/dj` | Lo que suena (posición, lista, estadísticas del bloqueador…) |
| `GET /api/dj/library` | Historial, me gusta, playlists, cola, lo que viene |
| `GET /api/dj/feed?page=N&fresh=1` | «Para ti», de 20 en 20 |
| `GET /api/dj/frame` | El fotograma actual del vídeo (JPEG) |
| `POST /api/dj` `{ cmd, q }` | `next · prev · play · queue · vibe · stop · start · like · unlike · likes · mine · playlist · audio` |
| `POST /api/dj/play` `{ id }` · `{ pid \| mine, shuffle, from }` | Poner una canción, una playlist o tus me gusta |
| `POST /api/dj/find` `{ q, from }` | Buscar en YouTube (solo canciones): las que siguen a las primeras `from`, y si hay más (`more`) |
| `POST /api/dj/seek` `{ t }` | Ir a ese segundo de la canción |
| `POST /api/dj/queue` `{ id, title }` | A la cola |
| `POST /api/dj/queue/edit` `{ op, qid, to, li, id }` | `remove · move · top · play · clear · list_skip · list_play · list_stop` |
| `POST /api/dj/like` · `/api/dj/dislike` `{ id, on }` | ♥ / 👎 |
| `POST /api/dj/playlist` `{ op, pid, name, id }` | `create · rename · delete · add · remove` |
| `POST /api/dj/radio` `{ id, title }` | Radio desde esa canción |
| `POST /api/dj/mode` `{ audio }` | Solo audio sí / no |
| `POST /api/dj/listen` `{ vol }` | Volumen 0–100, y «alguien escucha» |

</details>

## ❓ Preguntas frecuentes

<details>
<summary><b>¿Necesito Brave?</b></summary>
No, ni ningún otro navegador: la app de escritorio reproduce YouTube dentro de sí misma. Mini DJ lleva el bloqueador de Brave por su cuenta; si tienes Brave instalado usa sus archivos, y si no, arma lo mismo desde las fuentes públicas de Brave.
</details>

<details>
<summary><b>¿De dónde sale el sonido? ¿Qué pasa al cerrarlo?</b></summary>
De una ventana invisible dentro de la app. Al cerrar la ventana de Mini DJ se cierra la app y la música para al momento. (En la versión de terminal, cerrar la página pausa la música.)
</details>

<details>
<summary><b>¿Por qué salta algunos vídeos?</b></summary>
A propósito: pone canciones, no mixes ni recopilaciones de una hora. Lo que en el título diga mix, playlist, recopilación, álbum completo, top N, sesión… o dure más de 8 minutos, se salta. Una canción que eliges tú siempre suena.
</details>

<details>
<summary><b>¿Lo puedo usar desde el móvil?</b></summary>
Hay una <a href="https://github.com/TORO404DEV/mini-dj-android">app para Android</a>: el mismo cerebro y la misma pantalla, y suena en el propio teléfono. El del ordenador no se abre desde otro aparato: solo escucha en <code>127.0.0.1</code>, a propósito, porque no tiene inicio de sesión.
</details>

<details>
<summary><b>¿Esto está permitido?</b></summary>
Mini DJ lee las páginas públicas de YouTube y maneja un navegador normal; no usa la API de YouTube y puede romperse si YouTube cambia su web. Úsalo para escucha personal y respeta los <a href="https://www.youtube.com/t/terms">términos de YouTube</a>. Descargar canciones con yt-dlp puede no estar permitido en tu país; es opcional y está apagado si no instalas yt-dlp.
</details>

## 🤝 Contribuir

Issues y pull requests, bienvenidos: [CONTRIBUTING.md](CONTRIBUTING.md). Corre `npm run check && npm test` antes de abrir un PR; no hay nada que instalar.

## 📜 Licencia

[MIT](LICENSE) © colaboradores de Mini DJ.

Las listas de filtros y los scriptlets se **descargan al usarlo**, no vienen en este repositorio, y tienen sus propias licencias: uBlock Origin (GPLv3), EasyList (CC BY-SA 3.0 / GPLv3) y Brave (MPL-2.0). Las descargas llevan el Node.js oficial con su licencia (`runtime/NODE-LICENSE`). Mini DJ no tiene relación con YouTube, Google, Brave ni uBlock Origin.

<div align="center"><br>
<sub>Si Mini DJ te salva de un mix de dos horas más, una ⭐ ayuda a que otros lo encuentren.</sub>
</div>
