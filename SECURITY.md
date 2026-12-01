# Security

Mini DJ is meant to run on your own computer. The server listens on `127.0.0.1` only, answers only to `localhost` (against DNS rebinding) and refuses every `POST` without the `X-DJ: 1` header (against cross-site requests). The player's browser exposes its DevTools port on `127.0.0.1` only.

If you find a way around any of that, or anything else that puts users at risk, please **do not open a public issue**. Report it privately through [GitHub's security advisories](https://github.com/TORO404DEV/mini-dj/security/advisories/new). You will get an answer within a few days.
