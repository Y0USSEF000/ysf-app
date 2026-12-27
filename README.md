# ysf

A personal web app for iPhone: animated points on black, installable from Safari.

No build step. `index.html` holds the pages, `opening.js` the animation, `agent.js` and `agent.css` the AI agent, `sw.js` makes it open offline.

The agent uses the Gemini or Claude API with a key that is typed in the app and saved on the phone. Never put a key in this repository.

- Rename: change "ysf" in `index.html` (title, app title tag) and `manifest.webmanifest`.
- Run locally: `python3 -m http.server`, then open http://localhost:8000
- Add or rename a file: update the list in `sw.js` and raise the cache number.
- After any change: raise the cache number in `sw.js` and `version` in `agent.js`.
- Modes (instructions and examples): `MODES` in `agent.js`.
- Design: black, dark blue and purple with white text (red only for delete and warnings) at the top of `index.html`; `waves.svg` is the background. Icons are the `<symbol>`s there: `i-` plus a name. The glasses of points are drawn in `opening.js` (first page) and `agent.js` (chat); `icons/logo.svg` is the drawing of the app icon.
- Models and limits: `CONFIG` at the top of `agent.js`.
