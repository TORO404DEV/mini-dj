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
```

- **One change per PR**, with a line on *why*.
- **No new dependencies.** Node's standard library and the browser are enough.
- A bug fix comes with a test that fails without it, when it can be tested offline (see `test/`).
- The UI puts what people wrote (song titles, playlist names) on the page as **text**, never as HTML. Keep it that way.
- Never ship filter lists or uBlock Origin's scriptlets in the repo: they are downloaded at run time under their own licences.

## Where things are

| | |
|---|---|
| `lib/dj.cjs` | the engine: choosing songs, the browser, library, radio, feed, solo audio |
| `lib/shields.cjs` | the ad-blocking engine (Brave's lists and scriptlets) |
| `public/player.js` | the whole UI |
| `desktop/main.cjs` | the desktop app (Electron): the window, the invisible player, media keys |

## Good first issues

- An English UI, with the language picked from the browser.
- A LAN mode with a pairing code, so a phone can be the remote.
- A tray / menu-bar icon with play, pause and next.
- Import a playlist from a YouTube playlist URL.

## Releases

Maintainers bump `version` in `package.json`, add the changes to `CHANGELOG.md` and push a `vX.Y.Z` tag. GitHub Actions builds the installers on Windows, macOS and Linux, installs and opens each one (`MINIDJ_SMOKE=1`), and only then publishes the release.
