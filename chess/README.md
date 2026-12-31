# Files of the Chess Coach card, and their licenses

- `stockfish-19-lite-single.js` and `.wasm`: Stockfish.js 19.0.2, unchanged from the npm package `stockfish`. License GPL-3.0 (`GPL-3.0.txt`). (c) Chess.com, LLC, based on Stockfish by T. Romstad, M. Costalba, J. Kiiski, G. Linscott and other contributors. Source code: https://github.com/nmrugg/stockfish.js/tree/v19.0.2 and https://github.com/official-stockfish/Stockfish. It runs as its own program in a worker; the app only sends it text commands.
- `chess.js`: chess.js 1.4.0 by Jeff Hlywa, the rules of chess. License BSD-2-Clause, at the top of the file. https://github.com/jhlywa/chess.js
- `pieces.js`: drawings by Colin M.L. Burnett, taken from https://github.com/lichess-org/chessground (GPL-3.0).
- `openings.txt`: made from https://github.com/lichess-org/chess-openings (public domain, CC0). The first line has the positions on the way to an opening, then one line for each named opening: a hash of the position, then its name.
