# Changelog

## 2.3.1 — 2026-12-27

### Fixed
- **The ad blocker could be missing** on a connection that many people share (an office, a campus, a mobile network): on its first start the app read the list of the blocker's files from an address with a quota per connection. It does not need it any more.

The Android app of this version comes later: for now its download is still the previous one (1.1.0).

## 2.3.0 — 2026-12-27

**What you pick is what you keep hearing**, and one brain for every system.

### Fixed
- **The music walked away.** Put on Nirvana, come back an hour later and something from another planet was playing: each song led to the next one, and when YouTube had nothing to offer a style saved long ago came back. Now every song you pick brings its own station, which always grows from that song.
- **The search stopped at 18 songs.** It goes on as you scroll, and finds songs it used to miss («Radio Ga Ga» was taken for a radio).
- A song that cannot be played in your country is skipped at once, and not offered again.
- Without internet your liked songs play from the disk instead of silence.
- **The desktop app could open in silence, or stop behind an error window.** It used to pick its own internal port, which other programs may hold (WSL and Hyper-V keep thousands), and an ad-blocker list that ended abruptly took the whole app down. Now the system gives it a free port, and downloads can end as they like.
- Pausing while a song was still loading did not stop it: it started playing a moment later.
- On a touch screen the buttons of each song were invisible until you touched them. On a phone the titles have room, and with the keyboard open so do the results.

### Added
- The player says what comes next under the song.
- ⏮ goes back one step and ⏭ returns to where you were, also from the keyboard's media keys and `djctl prev`.

### Changed
- **One brain, one page.** What plays, the search, the queue and the library live in `core/`, and the page in `public/`: the desktop app, the command line and the Android app run the same files.
- `djctl vibe "…"` starts a radio of that style, instead of a style that stays behind forever.

## 2.2.0 — 2026-12-01

- **Green:** the mark, the icons, the app and the website turn green.
- **Your language, on its own:** the app speaks English or Spanish depending on your system, and YouTube's language, country and first vibe follow it.
- **macOS is here:** .dmg downloads for Apple silicon and Intel, each tested by opening the app on a Mac before it is published.

## 2.1.0 — 2026-12-01

- **A brand of its own:** the Mini DJ mark (a pink circle with an equalizer), the Figtree typeface, and new app icons for Windows, macOS and Linux.
- The app shows the mark when nothing is playing yet.
- The website, redesigned.
- Each system's installer is published as soon as it passes its own test.

## 2.0.0 — 2026-12-01

**Mini DJ is a desktop app.** It has its own window, with no browser tab or `localhost`, and nothing else to install.

### Added
- Installers: `Mini-DJ-Setup.exe` (Windows, one click, Start menu and desktop shortcuts, uninstall from Windows settings), `.dmg` for macOS (Apple silicon and Intel) and an AppImage for Linux, with the new app icon.
- YouTube plays inside the app, in an invisible window the engine drives. Chrome, Edge or Brave are no longer needed.
- Media keys: play/pause, next and stop.
- Every installer is built, installed and opened by GitHub Actions before it is published.

### Changed
- Closing the window closes the app and the music stops at once. In the command-line version, closing the page pauses the music right away instead of ~2 minutes later.
- The portable zips and their `.cmd` / `.command` launchers are gone; the installers replace them.

### Fixed
- The engine never repositioned the player browser after connecting (a stray `//` comment swallowed the call).

## 1.1.0 — 2026-12-01

### Added
- **Ready-to-run downloads** for Windows, macOS (Apple silicon and Intel) and Linux, each bundling the official Node.js runtime and a double-click launcher.
- **Brave Shields without Brave**: Brave's ad-blocking engine reimplemented in JS (`lib/shields.cjs`), running Brave's own filter lists and scriptlets in any Chromium. It uses the local Brave's files if Brave is installed, and otherwise the same public sources Brave builds them from.
- **Solo audio**: no video is decoded, for about 70 % less CPU in the player browser and almost no GPU.
- Volume control, a live-video view of the song, and the tab title following the song.
- Offline tests and CI on Windows, macOS and Linux with Node 22 and 24.

### Fixed
- **Radio**: «YouTube did not give me enough similar songs» for any song. The «similar songs» now come first from YouTube's own Mix of the song, because the related column YouTube shows logged-out visitors is now mostly hour-long mixes.
- Searches no longer navigate the tab that plays.
- Buttons that should be hidden showed when nothing was playing.

## 1.0.0 — 2026-12-01

First public release, split out of a private project: songs only (never mixes), «for you», search, an editable queue, history, likes and dislikes, playlists, radio, offline copies of liked songs, the CLI and the HTTP API.
