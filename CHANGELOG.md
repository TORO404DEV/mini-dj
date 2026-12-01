# Changelog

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
