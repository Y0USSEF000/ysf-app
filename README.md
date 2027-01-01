# ysf

A personal web app for iPhone: golden glasses of points on black, installable from Safari.

No build step. `index.html` holds the pages, `opening.js` the animation, `home.js` and `home.css` the Home dashboard (with the menu and bottom bar), `hub.js` and `hub.css` moving around (`PLACES`) and the page with all cards, `agent.js` and `agent.css` the AI Chat card, `images.js` its images (kept in the phone's database `ysf.images`, the chats hold only their ids), `sw.js` makes it open offline.

The agent uses the Gemini or Claude API with a key that is typed in the app and saved on the phone. Never put a key in this repository.

- Rename: change "ysf" in `index.html` (title, app title tag) and `manifest.webmanifest`.
- Run locally: `python3 -m http.server`, then open http://localhost:8000
- Add or rename a file: update the list in `sw.js` and raise the cache number.
- After any change: raise the cache number in `sw.js` and `version` in `agent.js`.
- Add a card: put it in `CARDS` and `PLACES` in `hub.js`, with its own `<main>` in `index.html`, its own files, and saved data under its own names (`ysf.<card>`). `ysf.agent` and `ysf.chats` belong to AI Chat; never rename them. "Delete all data" in `agent.js` lists the names it erases, so add new ones there.
- Modes (instructions and examples): `MODES` in `agent.js`.
- Design: black with a pink and purple glow in the top corner, lime for what is chosen and the main buttons, lavender for the big cards, gold only for the glasses (red only for delete and warnings), at the top of `index.html`. Shared pieces (`.chips`, `.hero`, `.thumb`) are at the top of `agent.css`, the rows (`.rows`) in `home.css`. The font is Plus Jakarta Sans, in `fonts/`. Icons are the `<symbol>`s there: `i-` plus a name. The glasses of points are yssf's sign: never replace them. They are drawn in `opening.js` (first page) and `agent.js` (`glasses`, everywhere else); `icons/logo.svg` is the drawing of the app icon.
- Models and limits: `CONFIG` at the top of `agent.js`. `imageModel` creates images with the Gemini key; Google has no free plan for it.
- Search: the Search button asks for one searched answer (`search: true` on the message). Gemini uses its `google_search` tool, which needs a key with billing; Claude uses `web_search`. The costs shown in the app are in `askSearch` in `agent.js`.
- Fiverr Manager: `fiverr.js`, `fiverr.css`. It never connects to Fiverr (no login, no scraping, no password): it opens Fiverr pages and keeps numbers that he types, under `ysf.fiverr`, never in share or export. Use only addresses that were checked: `fiverr.com/analytics` is somebody's profile. The reminder on Home comes from `fiverrNow()`. `fiverr-data.js` holds facts that Claude reads (his public page, or the official Fiverr connector); it is public: message counts are allowed, message texts, buyers and earnings never.
- Chess Coach: `coach.js` (screens), `coach.css` (its own navy and blue look, only inside `#coach`), and the folder `chess/`, loaded only when needed: `brain.js` (marks and explanations), the rules, the pieces (`set.js`), the openings, and Stockfish, which runs on the phone in a worker. Licenses are in `chess/README.md`; keep that file and `GPL-3.0.txt`. Games come from the public Chess.com API, one request at a time, no key. The username is in `ysf.chess`, games and analyses in the database `ysf.chess`. Only finished games are analysed.
- Spotify Manager: `spotify.js`, `spotify.css` (first page "Your Music Statistics" in purple, lavender and lime, other diagrams in Spotify's green; numbers come only from the last 50 plays and Spotify's favorites for 4 weeks, 6 months and 1 year; covers are never cropped or covered, as Spotify asks). Login with OAuth PKCE and the owner's own Client ID, typed in the app; there is no client secret. The redirect URI is the address of the app, with the last `/`. Everything is saved under `ysf.spotify`. Personal apps get no genres, plan or followers since 2026.

## When a new version does not appear

A push to `main` is published by the GitHub run "pages build and deployment". If that run stays "queued" for more than 10 minutes, cancel it and push again: a new push makes a new run. The version at the bottom of Settings in the app shows what the phone has.
