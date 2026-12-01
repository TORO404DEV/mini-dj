# Contributing to Mini DJ

Thanks for helping! Mini DJ is small on purpose: **no dependencies, no build step**. Keep it that way.

## Run it

```sh
git clone https://github.com/TORO404DEV/mini-dj.git
cd mini-dj
node server.cjs            # Node 22+, opens http://127.0.0.1:4848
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
| `scripts/build-release.cjs` | the ready-to-run downloads |

## Good first issues

- An English UI, with the language picked from the browser.
- A LAN mode with a pairing code, so a phone can be the remote.
- Media keys and the Media Session API (play/pause/next from the keyboard and the OS).
- Import a playlist from a YouTube playlist URL.

## Releases

Maintainers bump `version` in `package.json`, add the changes to `CHANGELOG.md` and push a `vX.Y.Z` tag. GitHub Actions builds the downloads and publishes the release.
