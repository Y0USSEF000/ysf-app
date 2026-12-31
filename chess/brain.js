// What the Chess Coach understands of a game: it reads the moves, and turns the engine's scores into marks and simple words.
// It says only what it can check on the board; for the rest it says that the engine sees it.
import { Chess } from './chess.js';

const VALUE = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 }, NAME = { p: 'pawn', n: 'knight', b: 'bishop', r: 'rook', q: 'queen', k: 'king' };
const other = c => c === 'w' ? 'b' : 'w';
const uci = m => m.from + m.to + (m.promotion || '');
const take = u => ({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] });

export function readGame(pgn) {
  const chess = new Chess(); chess.loadPgn(pgn);
  const moves = chess.history({ verbose: true }).map(m => ({ san: m.san, uci: uci(m), from: m.from, to: m.to, color: m.color, piece: m.piece, captured: m.captured, promotion: m.promotion, before: m.before, after: m.after }));
  const seconds = [...pgn.matchAll(/\[%clk ([\d:.]+)\]/g)].map(m => m[1].split(':').reduce((sum, x) => sum * 60 + +x, 0));
  return { moves, clocks: seconds.length === moves.length ? seconds : [], result: chess.getHeaders().Result };
}
export const legal = (fen, square) => new Chess(fen).moves({ verbose: true, square }).map(m => ({ to: m.to, promotion: m.promotion }));
export const play = (fen, u) => { const m = new Chess(fen).move(take(u)); return { san: m.san, after: m.after, uci: uci(m) }; };

// ---- openings ----
const hash = s => { let h = 0x811c9dc5; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 0x01000193); return (h >>> 0).toString(36); };
export function readBook(text) {
  const [first, ...lines] = text.trim().split('\n');
  return { names: new Map(lines.map(l => { const at = l.indexOf(' '); return [l.slice(0, at), l.slice(at + 1)]; })), way: new Set(first.split(' ')) };
}
export function opening(moves, book) {   // known: how many half moves are in the list
  let name = '', known = 0;
  moves.forEach((m, i) => { const h = hash(m.after.split(' ').slice(0, 4).join(' ')); if (book.names.has(h)) { name = book.names.get(h); known = i + 1; } else if (book.way.has(h)) known = i + 1; });
  return { name, known };
}

// ---- scores. { cp } or { m } (mate in m moves), always as White sees it; { end } when the game is over there: 'w', 'b' or 'draw' ----
export function over(fen) { const c = new Chess(fen); return c.isCheckmate() ? { end: other(c.turn()) } : c.isStalemate() || c.isInsufficientMaterial() ? { end: 'draw' } : null; }
export function chance(e, side) {   // chance to win from 0 to 100, the public formula of Lichess
  const white = e.end ? { w: 100, b: 0, draw: 50 }[e.end] : e.m != null ? (e.m > 0 ? 100 : 0) : 50 + 50 * (2 / (1 + Math.exp(-0.00368208 * Math.max(-1000, Math.min(1000, e.cp)))) - 1);
  return side === 'w' ? white : 100 - white;
}
export function say(e, side) {   // + is good for the player
  if (e.end) return e.end === 'draw' ? 'draw' : e.end === side ? 'you won' : 'checkmate';
  const sign = side === 'w' ? 1 : -1;
  if (e.m != null) return e.m * sign > 0 ? `mate in ${Math.abs(e.m)} for you` : `mate in ${Math.abs(e.m)} against you`;
  const n = e.cp * sign / 100; return (n > 0 ? '+' : n < 0 ? '−' : '') + Math.abs(n).toFixed(1);
}

function material(fen, side) { let n = 0; for (const c of fen.split(' ')[0]) { const v = VALUE[c.toLowerCase()]; if (v) n += (c === c.toUpperCase()) === (side === 'w') ? v : -v; } return n; }
function follow(fen, line, side) {   // plays the engine's line until the captures stop, and counts the material
  const c = new Chess(fen), moves = [];
  for (const u of line.slice(0, 10)) { if (moves.length >= 6 && !c.get(u.slice(2, 4))) break; try { moves.push(c.move(take(u))); } catch { break; } }
  return { moves, end: material(c.fen(), side) };
}
const phase = (fen, ply) => fen.split(' ')[0].replace(/[^nbrq]/gi, '').length <= 6 ? 'endgame' : ply < 20 ? 'opening' : 'middlegame';
const list = names => names.length < 2 ? names.join('') : names.slice(0, -1).join(', ') + ' and ' + names.at(-1);

function why(move, before, after, bestLine, reply) {
  const side = move.color, sign = side === 'w' ? 1 : -1, had = before.m != null && before.m * sign > 0, start = material(move.before, side);
  const best = bestLine[0] && play(move.before, bestLine[0]).san;
  if (after.end === other(side)) return ['mate-allowed', 'This move allows checkmate.'];
  if (after.m != null && after.m * sign < 0 && !(before.m != null && !had)) return ['mate-allowed', `After this move your opponent can checkmate you in ${Math.abs(after.m)}.`];
  if (had && !(after.m != null && after.m * sign > 0) && after.end !== side) return ['mate-missed', `You had checkmate in ${Math.abs(before.m)}, starting with ${best}.`];
  if (after.end === 'draw') return ['drawn', 'This move makes the game a draw at once.'];
  const next = follow(move.after, reply, side), lost = start - next.end, first = next.moves[0], points = n => n === 1 ? 'about 1 point (a pawn)' : `about ${n} points`;
  if (first && lost >= 1) {
    const c = new Chess(first.after), hit = [];
    if (first.captured && lost >= Math.min(2, VALUE[first.captured]) && lost <= VALUE[first.captured] + 1) {
      const what = NAME[first.captured];
      return ['hanging', `${first.to === move.to ? `Your ${what} goes to ${first.to}, where it can be taken` : `Your ${what} on ${first.to} can be taken`} with ${first.san}. You lose ${points(lost)}.`];
    }
    for (const row of c.board()) for (const p of row) if (p && p.color === side && c.attackers(p.square, other(side)).includes(first.to) && (p.type === 'k' || VALUE[p.type] > VALUE[first.piece] || (p.type !== 'p' && !c.attackers(p.square, side).length))) hit.push(NAME[p.type]);
    if (hit.length > 1) return ['fork', `Your opponent has ${first.san}, a fork: it attacks your ${list(hit)} at the same time. You lose ${points(lost)}.`];
    return ['material', `Your opponent starts with ${first.san}, and in the engine's line you lose ${points(lost)}.`];
  }
  const could = follow(move.before, bestLine, side).end - start;
  if (could >= 1 && could + lost >= 2) return ['missed', `You could win ${points(could)}, starting with ${best}.`];
  if (move.piece === 'k' && !/^O/.test(move.san) && phase(move.before, 0) !== 'endgame' && new RegExp(side === 'w' ? '[KQ]' : '[kq]').test(move.before.split(' ')[2])) return ['king', 'You moved your king, so you can never castle in this game. The engine says your position gets worse.'];
  return ['position', 'The engine sees no quick loss of a piece, but it says this makes your position worse.'];
}

export const MARKS = { best: 'Best', good: 'Good', inaccuracy: 'Inaccuracy', mistake: 'Mistake', blunder: 'Blunder' };
// scores: one for each position, so one more than the moves. lines: the engine's best line in each position
export function judge({ moves, clocks, side, base, scores, lines, known }) {
  const marks = [], counts = { best: 0, good: 0, inaccuracy: 0, mistake: 0, blunder: 0 }, points = [], slips = [];
  moves.forEach((move, i) => {
    const same = lines[i]?.[0] === move.uci, loss = same ? 0 : Math.max(0, chance(scores[i], move.color) - chance(scores[i + 1], move.color));
    const mark = same || loss < 1 ? 'best' : loss < 5 ? 'good' : loss < 10 ? 'inaccuracy' : loss < 15 ? 'mistake' : 'blunder';
    marks.push(mark);
    if (move.color === side) { counts[mark]++; points.push(Math.max(0, Math.min(100, 103.1668 * Math.exp(-0.04354 * loss) - 3.1669))); }
    if (loss < 5 || !lines[i]?.length) return;
    const slip = { ply: i, mine: move.color === side, loss, mark, san: move.san, uci: move.uci, fen: move.before, best: lines[i][0], bestSan: play(move.before, lines[i][0]).san, before: scores[i], after: scores[i + 1] };
    if (slip.mine) {
      [slip.kind, slip.text] = why(move, scores[i], scores[i + 1], lines[i], lines[i + 1] || []);
      slip.phase = phase(move.before, i); slip.hurry = !!base && clocks[i] != null && clocks[i] < Math.max(10, base * .1);
    }
    slips.push(slip);
  });
  const mean = points.reduce((a, b) => a + b, 0) / points.length, harmonic = points.length / points.reduce((a, b) => a + 1 / Math.max(b, 1), 0);
  slips.sort((a, b) => b.loss - a.loss);
  return { marks, counts, accuracy: points.length ? Math.round((mean + harmonic) / 2) : null, known, mine: slips.filter(s => s.mine), turns: slips.slice(0, 3).sort((a, b) => a.ply - b.ply) };
}

// ---- how to improve, from one game or from many ----
const KINDS = {
  hanging: ['You leave pieces where they can be taken', 'Before every move ask: "What can my opponent take now?" Look at each of your pieces.'],
  fork: ['Forks surprise you', 'Solve 10 easy fork puzzles a day, most of all with knights.'],
  material: ['You lose material in short tactics', 'Look at every check and every capture of your opponent before you move.'],
  'mate-allowed': ['You miss checkmate threats', 'After each move of your opponent, check first if your king is in danger.'],
  'mate-missed': ['You miss your own checkmates', 'Solve 10 "mate in 1" and "mate in 2" puzzles a day.'],
  missed: ['You miss chances to win material', 'When your opponent moves, ask: "What is not protected now?" Then look for a capture.'],
  king: ['Your king stays in the middle', 'Castle in the first 10 moves when you can.'],
  position: ['Quiet moves make your position worse', 'When there is no tactic, improve the piece that does the least.'],
  drawn: ['You give away wins as draws', 'When you are winning, check that your opponent still has a move before you play.'],
};
const PHASES = { opening: 'Play 3 slow games with the same opening, and check the first 10 moves after each one.', middlegame: 'Take more time in moves 10 to 30. Most games are decided there.', endgame: 'Practise king and pawn endings, then rook endings, for 10 minutes a day.' };
export function improve(games) {   // games: lists of his own slips
  const all = games.flat(), big = all.filter(s => s.loss >= 10), bad = big.length ? big : all.filter(s => s.loss >= 5), count = key => { const n = {}; for (const s of bad) n[s[key]] = (n[s[key]] || 0) + 1; return Object.entries(n).sort((a, b) => b[1] - a[1]); };
  if (!bad.length) return { bad: 0 };
  const kinds = count('kind'), phases = count('phase'), hurry = bad.filter(s => s.hurry).length, rushed = hurry >= 2 && hurry * 2 >= bad.length;
  const todo = [...(rushed ? ['Keep more time for the end: play slower games, or games with extra seconds for each move.'] : []), ...kinds.slice(0, 2).map(([k]) => KINDS[k][1]), PHASES[phases[0][0]], 'Play your worst position again here until you find the best move.', 'Analyse each game you lose on the same day.'].slice(0, 3);
  return { bad: bad.length, small: !big.length, hurry, phases: Object.fromEntries(phases), weakness: rushed ? 'You make most mistakes when your time is low' : KINDS[kinds[0][0]][0], where: phases[0][0], todo };
}
