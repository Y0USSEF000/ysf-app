# ysf

A personal web app for iPhone: animated points on black, installable from Safari.

No build step. `index.html` holds the page, `sw.js` makes it work offline.

- Rename: change "ysf" in `index.html` (title, app title tag, h1) and `manifest.webmanifest`.
- Run locally: `python3 -m http.server`, then open http://localhost:8000
- Add or rename a file: update the list in `sw.js` and raise the cache number.
