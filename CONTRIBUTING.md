# Contributing to Mini DJ

Thanks for helping! Mini DJ is small on purpose: the **engine has no runtime dependencies and no build step** (Electron and electron-builder are only there to make the desktop app). Keep it that way.

## Run it

```sh
git clone https://github.com/TORO404DEV/mini-dj.git
cd mini-dj
npm install && npm run desktop      # the desktop app
node server.cjs                     # or the engine alone, in your browser (Node 22+, no install)
```

To work without hearing music, start it with a muted player browser:

```sh
MINIDJ_BROWSER_ARGS=--mute-audio node server.cjs
```

## Before a pull request

```sh
npm run check   # syntax of every file
npm test        # offline tests (node:test, no network)
npm run live    # only if a search or a radio comes out empty: reads the real YouTube
```

- **One change per PR**, with a line on *why*.
- **No new dependencies.** Node's standard library and the browser are enough.
- A bug fix comes with a test that fails without it, when it can be tested offline (see `test/`).
- The UI puts what people wrote (song titles, playlist names) on the page as **text**, never as HTML. Keep it that way.
- Never ship filter lists or uBlock Origin's scriptlets in the repo: they are downloaded at run time under their own licences.

## Where things are

| | |
|---|---|
| `core/brain.js` | the brain: what plays and what follows it, the search, the queue, the library, the feed. **The same file runs on the desktop and inside the Android app** |
| `core/youtube.js` | how YouTube Music and YouTube are read |
| `public/player.js` | the whole UI, also the same on every system |
| `lib/dj.cjs` | a computer's *hands*: the browser it drives, live video, solo audio, songs on disk |
| `lib/shields.cjs` | the ad-blocking engine (Brave's lists and scriptlets) |
| `lib/net.cjs` | a computer's network: every request that leaves it (not `fetch`; the file says why) |
| `desktop/main.cjs` | the desktop app (Electron): the window, the invisible player, media keys |

## One brain, one page

Three programs show this player: the desktop app and the command line (this repo), and the [Android app](https://github.com/TORO404DEV/mini-dj-android), which copies `core/` and `public/` from here when it is built. So:

- **A change to what plays, to a list or to a text goes in `core/` or `public/`, once.** If you are about to write the same thing in `lib/dj.cjs` or in Kotlin, it is in the wrong place.
- `core/` is plain JavaScript: no `require` of Node's modules, no `fetch`, no `setTimeout`, no `window`. What it needs from outside comes in through its `host` (see the top of `core/brain.js`).
- A bug goes first into `test/scenes.js` as a scene (what a person does, what must sound). It runs on the brain alone, on the desktop's hands with a false browser, and inside the Android app's JavaScript engine.
- What the DJ says is written in Spanish and translated in `public/i18n.js`; a test fails when a text has no English.

## Good first issues

- A LAN mode with a pairing code, so a phone can be the remote.
- A tray / menu-bar icon with play, pause and next.
- Import a playlist from a YouTube playlist URL.

## Releases

One tag publishes everything, with one version number:

1. If the Android app's own code changed, its `main` branch goes first: a release is built from it.
2. Bump `version` in `package.json`, add the changes to `CHANGELOG.md`, and push a `vX.Y.Z` tag.

GitHub Actions does the rest. It builds the installers on Windows, macOS and Linux, opens each one (`MINIDJ_SMOKE=1`) and only then uploads it. It also builds the Android app with the DJ of that tag inside, runs the same scenes in the phone's JavaScript engine, signs it and uploads it with its source. The signing key lives in the repository's secrets (`ANDROID_KEY`, `ANDROID_KEY_PROPERTIES`; see `release.yml`); without it, the last Android app published stays on offer. The website links to the latest release, and the new one becomes it only when every file is in, so nobody finds a download missing. Running the workflow by hand builds and tests it all without publishing.
