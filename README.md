<div align="center">

<img src="docs/logo.svg" width="112" alt="Mini DJ logo">

# Mini DJ

**A desktop music player for YouTube that plays _songs_ — never hour-long mixes.**<br>
Likes, playlists, song radio, a «for you» feed and an editable queue, with **Brave's ad blocker** built in and a **solo-audio** mode that cuts CPU by 70 %. Windows, macOS and Linux.

[![Latest release](https://img.shields.io/github/v/release/TORO404DEV/mini-dj?color=1fdf64&label=release)](https://github.com/TORO404DEV/mini-dj/releases/latest)
[![CI](https://github.com/TORO404DEV/mini-dj/actions/workflows/ci.yml/badge.svg)](https://github.com/TORO404DEV/mini-dj/actions/workflows/ci.yml)
[![Downloads](https://img.shields.io/github/downloads/TORO404DEV/mini-dj/total?color=6c5ce7)](https://github.com/TORO404DEV/mini-dj/releases)
[![License: MIT](https://img.shields.io/badge/license-MIT-22c55e)](LICENSE)
<br>
[![Desktop app](https://img.shields.io/badge/desktop-Electron-47848f?logo=electron&logoColor=white)](https://www.electronjs.org)
[![Engine: zero runtime dependencies](https://img.shields.io/badge/engine%20dependencies-0-0ea5e9)](package.json)
[![Windows · macOS · Linux](https://img.shields.io/badge/platform-Windows%20%C2%B7%20macOS%20%C2%B7%20Linux-64748b)](#%EF%B8%8F-download)
[![Ad-free](https://img.shields.io/badge/ads-blocked%20by%20Brave%20Shields-fb542b?logo=brave&logoColor=white)](#%EF%B8%8F-brave-shields-without-brave)

[**⬇️ Download**](#%EF%B8%8F-download) · [Website](https://minidj.ih0st.app) · [Features](#-features) · [Screenshots](#-screenshots) · [How it works](#%EF%B8%8F-how-it-works) · [FAQ](#-faq) · [Español](README.es.md)

<br>

<img src="docs/demo.gif" alt="Mini DJ: searching a song, liking it, the queue and a playlist" width="860">

</div>

<br>

## 🤔 Why

YouTube has every song, but it is a terrible music player. Autoplay drifts into a 2-hour «Greatest Hits MIX 2026», ads cut in between songs, and a background tab with video eats your CPU.

Mini DJ fixes that and keeps what YouTube is good at:

- 🎵 **Songs only.** Mixes, compilations, full albums, «top 10» videos, live sets and anything over 8 minutes are skipped, even when YouTube's own autoplay picks them.
- 🛡️ **No ads.** It runs Brave's ad blocker (Brave's own filter lists and scriptlets) inside the app. You do not need Brave.
- 🎧 **Light.** In solo-audio mode no video is decoded at all: about 70 % less CPU and almost no GPU.
- 🔒 **Yours.** It runs on your computer, with no account, no telemetry and no cloud. Your library is a JSON file.

## ⬇️ Download

A real desktop app: **download, install, play**. Nothing else to install — not Node, not a browser.

| | Download | Then |
|---|---|---|
| <img src="https://img.shields.io/badge/-Windows-0078D6?logo=windows&logoColor=white" alt="Windows"> | [**Mini-DJ-Setup.exe**](https://github.com/TORO404DEV/mini-dj/releases/latest/download/Mini-DJ-Setup.exe) | Double-click it. Mini DJ installs and opens; it is in the Start menu and on your desktop. ¹ |
| <img src="https://img.shields.io/badge/-macOS%20(Apple%20silicon)-000000?logo=apple&logoColor=white" alt="macOS Apple silicon"> | [**Mini-DJ-macOS-arm64.dmg**](https://github.com/TORO404DEV/mini-dj/releases/latest/download/Mini-DJ-macOS-arm64.dmg) | Open it and drag **Mini DJ** to **Applications**. ² |
| <img src="https://img.shields.io/badge/-macOS%20(Intel)-000000?logo=apple&logoColor=white" alt="macOS Intel"> | [**Mini-DJ-macOS-x64.dmg**](https://github.com/TORO404DEV/mini-dj/releases/latest/download/Mini-DJ-macOS-x64.dmg) | Open it and drag **Mini DJ** to **Applications**. ² |
| <img src="https://img.shields.io/badge/-Linux-FCC624?logo=linux&logoColor=black" alt="Linux"> | [**Mini-DJ-Linux-x86_64.AppImage**](https://github.com/TORO404DEV/mini-dj/releases/latest/download/Mini-DJ-Linux-x86_64.AppImage) | Make it executable and open it. |

Closing the window closes Mini DJ and the music stops. Play/pause, next and previous work from your keyboard's media keys.

<sub>Mini DJ is free and not code-signed (a signing certificate costs money every year), so the first time your system asks:<br>
¹ Windows: «Windows protected your PC» → **More info** → **Run anyway**.<br>
² macOS: «cannot verify the developer» → right-click Mini DJ → **Open** → **Open** (on macOS 15: System Settings → Privacy & Security → **Open Anyway**).<br>
GitHub Actions builds the installers and opens the app on Windows, macOS and Linux before publishing them; each one has its checksum (`.sha256`) next to it on the [release page](https://github.com/TORO404DEV/mini-dj/releases/latest).</sub>

<details>
<summary><b>Run from source instead</b></summary>

```sh
git clone https://github.com/TORO404DEV/mini-dj.git
cd mini-dj
npm install && npm run desktop     # the desktop app
node server.cjs                    # or in your browser, no npm install needed (Node 22+, plus Chrome / Edge / Brave)
```
</details>

## ✨ Features

| | |
|---|---|
| 📻 **Song radio** | Whatever you play brings its own station behind it: songs like that one, for as long as you listen. It always grows from the song **you** picked, never from the last one that played, so a night that starts with Nirvana does not end in reggaeton. |
| ✨ **For you** | An infinite feed of songs like the ones you play and like, «because you listened to…», refreshable, and no AI. |
| 🔎 **Search** | Any song on YouTube, with its cover and length, as many as there are: the list goes on as you scroll. Your own library comes first. |
| 📜 **Editable queue** | Drag to reorder, play next, remove or play now. You also see what is left of the playlist that is playing. |
| ❤️ **Likes & 👎 dislikes** | Liked songs go to «My songs». A disliked song never comes back by itself. |
| 🗂️ **Playlists** | Create, rename and delete playlists, and add or remove songs. Play them in order or shuffled. |
| 🎬 **Live video** | Turn the cover into the song's video, streamed from the player. |
| 🎧 **Solo audio** | No video decoded: the player is hidden, YouTube drops to 144p unseen, and cached songs play through an `<audio>` element. |
| 💾 **Offline favourites** | With [yt-dlp](https://github.com/yt-dlp/yt-dlp) and ffmpeg on your PATH, every liked song is cached once and plays from disk, so it never stalls. |
| ⌨️ **CLI & HTTP API** | `djctl play "…"`, `djctl next` and more, for scripts, hotkeys, bots or AI agents. |
| ⏯️ **Media keys** | Play/pause, next and previous from your keyboard, even when the window is in the background. |
| 🌍 **Your language** | English or Spanish, picked from your system on its own. YouTube's language and country, and the first song it ever plays, follow it too. |

## 📸 Screenshots

<table>
<tr>
<td width="50%"><img src="docs/screenshots/video.png" alt="Live video of the song"><br><sub><b>Live video</b>: the cover becomes the song's video</sub></td>
<td width="50%"><img src="docs/screenshots/search.png" alt="Search"><br><sub><b>Search</b>: your library first, then YouTube</sub></td>
</tr>
<tr>
<td><img src="docs/screenshots/queue.png" alt="Queue"><br><sub><b>Queue</b>: drag to reorder, a radio that keeps going</sub></td>
<td><img src="docs/screenshots/playlists.png" alt="Playlists"><br><sub><b>Playlists</b> and «Mis canciones»</sub></td>
</tr>
</table>

<details>
<summary><b>On a phone</b></summary>
<p align="center"><img src="docs/screenshots/mobile.png" alt="Mini DJ on a phone" width="300"></p>
</details>

## ⚙️ How it works

```mermaid
flowchart LR
    subgraph APP["🖥️ Mini DJ (one desktop app)"]
      UI["Player window<br/>public/ (what you see)"] -- "local API" --> S["✋ Hands<br/>lib/dj.cjs"]
      S <--> C["🧠 Brain<br/>core/ (what plays next)"]
      S -- "DevTools protocol" --> B["🎵 Player window<br/>invisible, plays YouTube"]
      SH["🛡️ Brave Shields engine<br/>lib/shields.cjs"] -- "scriptlets · CSS · network rules" --> B
    end
    B -- "plays" --> YT["▶️ YouTube"]
    S -. "reads YouTube Music & YouTube<br/>(never touches the playing window)" .-> YT
    S --- L[("💾 your library<br/>state · cache")]
```

Mini DJ is one Electron app with two windows: the one you see, and an **invisible one that plays YouTube** (no taskbar button, never takes the focus, the mouse goes through it). The hands drive the invisible one through the DevTools protocol, the same way it drives a browser in the command-line version. In solo audio that window is hidden altogether and the song plays on.

When a song ends, the next one comes from your queue; then from the playlist you put on; and behind them there is always the station of what you picked. Nothing of the last 60 songs repeats.

**One brain, one page, everywhere.** What plays, what follows it, the search, the queue and your library are decided in one place, [`core/`](core): plain JavaScript that knows nothing of browsers, Node or phones. The page you see, [`public/`](public), is also one. Each system only adds its *hands* (a player, a disk, a network): [`lib/dj.cjs`](lib/dj.cjs) on a computer, and a small Kotlin app on [Android](https://github.com/TORO404DEV/mini-dj-android), which runs these same files. Change something once and it changes everywhere; the same test scenes run on each of them.

## 🛡️ Brave Shields, without Brave

Brave blocks YouTube ads better than most blockers, and everything it uses is public. Brave Shields are three pieces:

1. **Filter lists**: uBlock Origin's, EasyList, EasyPrivacy and Brave's own, from Brave's catalog ([brave/adblock-resources](https://github.com/brave/adblock-resources)).
2. **Scriptlets**: small functions the lists call by name. YouTube sends its ads *inside the video's own data* (`adPlacements`, `playerAds`, `adSlots`), and scriptlets such as `json-prune-fetch-response` delete them before YouTube's player reads them, so the player never learns there was an ad.
3. **The engine** ([adblock-rust](https://github.com/brave/adblock-rust)), which decides which scriptlets, CSS and network rules each page gets.

[`lib/shields.cjs`](lib/shields.cjs) is that engine (3), rewritten in JavaScript for the pages the player opens, running on **Brave's own** lists and scriptlets (1 and 2):

- **Brave installed?** It uses the very files your Brave uses, from its components folder.
- **No Brave?** It assembles the same lists and scriptlets from the same public sources Brave builds them from. uBlock Origin's scriptlets are downloaded code, so they are turned into text in a **child process under Node's permission model** (no network, no writes, no reads outside their folder), never in the server.

On YouTube it applies:
- the `##+js(…)` scriptlets, with their dependencies and `#@#` exceptions;
- the site's cosmetic CSS;
- the network rules: `||host^`, `$domain`, `$third-party`, resource types, `@@`, `$important`, `$badfilter`, and `$redirect` answered with the neutral resource.

It refreshes daily and keeps the YouTube part on disk, so it also works offline. A safety net sits underneath: an ad that still slips through is muted, skipped and fast-forwarded.

> **Measured** in plain Google Chrome, with the same 4 songs. Without Mini DJ, YouTube's player data carried ads for 3 of 4 songs and one ad actually showed. With Mini DJ there were **0 ads** and ~150 ad/tracking requests blocked.

## 🎧 Solo audio

| CPU of the player browser, per 30 s | Video | **Solo audio** |
|---|---|---|
| Renderer | 8.2 s | **3.4 s** |
| GPU | 3.9 s | **0.01 s** |
| Total | 12.9 s | **3.9 s (−70 %)** |

Toggle it with the 🎧 button or `djctl audio on`. In this mode searches never use the playing tab: YouTube is read from the server, so nothing interrupts the music.

## ⌨️ Command line

```sh
node bin/djctl.cjs now                         # what is playing
node bin/djctl.cjs play "rosalía despechá"     # that song, now
node bin/djctl.cjs queue "bad bunny dtmf"      # after this one
node bin/djctl.cjs vibe "90s rock en español"  # a radio of that style, from now on
node bin/djctl.cjs next | prev | stop | start | like | unlike
node bin/djctl.cjs mine shuffle                # your liked songs, shuffled
node bin/djctl.cjs playlist play "Gym"
node bin/djctl.cjs audio on | audio off
```

<details>
<summary><b>⚙️ Configuration</b> (environment variables, all optional)</summary>

| Variable | What it does | Default |
|---|---|---|
| `MINIDJ_PORT` | The page's port | `4848` |
| `MINIDJ_CDP_PORT` | DevTools port of the player's browser | `9334` |
| `MINIDJ_DATA` | Where it keeps state, library, cache and profile | `./data` |
| `MINIDJ_BROWSER` | Path to Brave / Chrome / Edge / Chromium | found by itself |
| `MINIDJ_BROWSER_ARGS` | Extra flags for that browser, e.g. `--mute-audio` | — |
| `MINIDJ_YTDLP` · `MINIDJ_FFMPEG` | Paths to yt-dlp / ffmpeg (offline favourites) | on the PATH |
| `MINIDJ_VIBE` | What plays the very first time, before you pick a song | `pop hits` (Spanish systems: `pop latino actual`) |
| `MINIDJ_HL` · `MINIDJ_GL` | YouTube's language and country for searches | your system's (e.g. `en` · `US`) |
| `MINIDJ_SHIELDS` | Ad blocker: `auto` (local Brave, else public sources) · `local` · `public` · `off` | `auto` |
| `MINIDJ_KEEP_PLAYING` | `1` = keep playing with no page open | off (pauses ~2 min after the last page closes) |
| `MINIDJ_NO_OPEN` | `1` = do not open the page on start | off |

</details>

<details>
<summary><b>🔌 HTTP API</b></summary>

Every `POST` needs the header `X-DJ: 1`. The server only answers on `127.0.0.1` / `localhost`.

| Endpoint | |
|---|---|
| `GET /api/dj` | What is playing (position, list, shields stats…) |
| `GET /api/dj/library` | History, likes, playlists, queue, what comes next |
| `GET /api/dj/feed?page=N&fresh=1` | «For you», 20 per page |
| `GET /api/dj/frame` | The current video frame (JPEG) |
| `POST /api/dj` `{ cmd, q }` | `next · prev · play · queue · vibe · stop · start · like · unlike · likes · mine · playlist · audio` |
| `POST /api/dj/play` `{ id }` · `{ pid \| mine, shuffle, from }` | Play a song, a playlist or your likes |
| `POST /api/dj/find` `{ q, from }` | Search YouTube (songs only): the ones after the first `from`, and whether there are `more` |
| `POST /api/dj/seek` `{ t }` | Go to that second of the song |
| `POST /api/dj/queue` `{ id, title }` | Add to the queue |
| `POST /api/dj/queue/edit` `{ op, qid, to, li, id }` | `remove · move · top · play · clear · list_skip · list_play · list_stop` |
| `POST /api/dj/like` · `/api/dj/dislike` `{ id, on }` | ♥ / 👎 |
| `POST /api/dj/playlist` `{ op, pid, name, id }` | `create · rename · delete · add · remove` |
| `POST /api/dj/radio` `{ id, title }` | A radio from that song |
| `POST /api/dj/mode` `{ audio }` | Solo audio on / off |
| `POST /api/dj/listen` `{ vol }` | Volume 0–100, and «someone is listening» |

</details>

<details>
<summary><b>🗂️ Project layout</b></summary>

```
core/brain.js       the brain: what plays and what follows it, search, queue, likes, playlists, feed (the same file on every system)
core/youtube.js     reads YouTube Music and YouTube without an account
public/             the player page, also the same everywhere: player.js (UI), player.css, i18n.js, kit.js, index.html
server.cjs          HTTP server (static files + the API), zero dependencies
lib/dj.cjs          a computer's hands: drives the browser, live video, solo audio, songs on disk
lib/shields.cjs     Brave's ad-blocking engine, in JS
lib/shields-ubo.cjs turns uBlock Origin's scriptlets into text, in a sandboxed child process
lib/win/            Windows: keeps the player's browser window out of the taskbar and Alt+Tab
desktop/            the desktop app (Electron)
bin/djctl.cjs       command line
scripts/            release helpers
test/               offline tests (npm test): a false YouTube and a false clock; `npm run live` reads the real one
data/               yours, git-ignored: state, library, browser profile, cached songs
```
</details>

## ❓ FAQ

<details>
<summary><b>Do I need Brave?</b></summary>
No, nor any other browser: the desktop app plays YouTube inside itself. Mini DJ runs Brave's ad blocker on its own; if Brave <i>is</i> installed, it uses Brave's files from disk, otherwise it builds the same thing from Brave's public sources.
</details>

<details>
<summary><b>Where does the sound come from? What happens when I close it?</b></summary>
From an invisible window inside the app. Closing Mini DJ's window closes the app and the music stops at once. (In the command-line version, closing the page pauses the music.)
</details>

<details>
<summary><b>Why does it skip some videos?</b></summary>
On purpose: Mini DJ plays songs, not hour-long mixes or compilations. Anything whose title says mix, playlist, compilation, full album, top N, live set… or that is longer than 8 minutes is skipped. A song you pick yourself always plays.
</details>

<details>
<summary><b>Can I use it from my phone?</b></summary>
There is an <a href="https://github.com/TORO404DEV/mini-dj-android">Android app</a>: the same brain and the same page, playing on the phone itself. The one on your computer cannot be opened from another device: it listens on <code>127.0.0.1</code> only, by design, because there is no login.
</details>

<details>
<summary><b>Which languages does it speak?</b></summary>
English and Spanish, chosen from your system's languages. Add <code>?lang=en</code> or <code>?lang=es</code> to force one. Another language is a welcome first contribution: the texts live in <code>public/i18n.js</code>.
</details>

<details>
<summary><b>Is this allowed?</b></summary>
Mini DJ reads YouTube's public pages and drives a regular browser; it does not use YouTube's API, and it may break when YouTube changes its site. Use it for personal listening and respect <a href="https://www.youtube.com/t/terms">YouTube's Terms</a>. Caching songs with yt-dlp may not be allowed where you live; it is optional and off unless yt-dlp is installed.
</details>

## 🤝 Contributing

Issues and pull requests are welcome. See [CONTRIBUTING.md](CONTRIBUTING.md). Run `npm run check && npm test` before you open a PR; there is nothing to install.

## 📜 License

[MIT](LICENSE) © Mini DJ contributors.

The filter lists and scriptlets are **downloaded at run time**, never shipped here, under their own licences: uBlock Origin (GPLv3), EasyList (CC BY-SA 3.0 / GPLv3) and Brave (MPL-2.0). The release downloads include the official Node.js runtime under its own licence (`runtime/NODE-LICENSE`). Mini DJ is not affiliated with YouTube, Google, Brave or uBlock Origin.

<div align="center"><br>
<sub>If Mini DJ saves you from one more 2-hour mix, a ⭐ helps others find it.</sub>
</div>
