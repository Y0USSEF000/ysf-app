'use strict';
// Card 4: Chess Coach. Finished public games from Chess.com (only a username, no password, no key), analysed on this phone.
// The rules, the engine and the words for mistakes are in the folder chess/ and are loaded only when a game is opened.
{
const $ = id => document.getElementById(id);
const KEY = 'ysf.chess';   // { user, player, stats, months, at, solved } in localStorage. Games and analyses are in the database with the same name
const API = 'https://api.chess.com/pub/', DAY = 864e5;
const CLASSES = [['rapid', 'Rapid'], ['blitz', 'Blitz'], ['bullet', 'Bullet'], ['daily', 'Daily']];
const SPEED = { quick: ['Quick', 300], deep: ['Deep', 900] };   // engine time for one position, in ms

// ---- saved on the phone ----
let me = (() => { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch { return {}; } })();
function keep(change) { me = { ...me, ...change }; try { localStorage.setItem(KEY, JSON.stringify(me)); } catch { tell('This phone has no space left, so this was not saved.'); } }
let base;
const open = () => base ??= new Promise((ok, no) => {
  const ask = indexedDB.open(KEY, 1);
  ask.onupgradeneeded = () => { ask.result.createObjectStore('months'); ask.result.createObjectStore('reviews'); };
  ask.onsuccess = () => { ask.result.onversionchange = () => { ask.result.close(); base = null; }; ok(ask.result); }; ask.onerror = () => { base = null; no(ask.error); };
});
// Works without the database too, only slower: the games are then asked again
const store = (name, mode, work) => open().then(db => new Promise((ok, no) => { const r = work(db.transaction(name, mode).objectStore(name)); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); })).catch(() => undefined);
const load = (name, id) => store(name, 'readonly', s => s.get(id)), save = (name, id, value) => store(name, 'readwrite', s => s.put(value, id));
const clear = async () => { await store('months', 'readwrite', s => s.clear()); await store('reviews', 'readwrite', s => s.clear()); };
window.wipeChess = () => new Promise(ok => { const r = indexedDB.deleteDatabase(KEY); r.onsuccess = r.onerror = r.onblocked = ok; });

// ---- small helpers ----
function el(tag, props = {}, ...kids) { const e = Object.assign(document.createElement(tag), props); e.append(...kids.filter(k => k != null && k !== false && k !== '')); return e; }
function icon(name, look = '') {
  const make = tag => document.createElementNS('http://www.w3.org/2000/svg', tag), svg = make('svg'), use = make('use');
  svg.setAttribute('class', 'i ' + look); svg.setAttribute('aria-hidden', 'true'); use.setAttribute('href', '#i-' + name); svg.append(use);
  return svg;
}
const button = (text, name, onclick, className = '') => el('button', { type: 'button', className, onclick }, name && icon(name), el('span', { textContent: text }));
const soft = text => el('p', { className: 'm-soft', textContent: text });
const title = (text, more) => el('div', { className: 'bar-title' }, el('h3', { textContent: text }), more);
const card = (...kids) => el('section', { className: 'm-card' }, ...kids);
const chips = (list, chosen, onclick, label) => el('div', { className: 'chips', role: 'group', ariaLabel: label }, ...list.map(([id, name]) => el('button', { type: 'button', value: id, textContent: name, ariaPressed: String(id === chosen), onclick: () => onclick(id) })));
function tell(text) { $('c-note').textContent = text; clearTimeout(tell.end); if (text) tell.end = setTimeout(() => { $('c-note').textContent = ''; }, 6000); }
const date = seconds => new Date(seconds * 1000).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
const sheet = $('c-sheet'), close = () => { if (sheet.open) sheet.close(); };
function pop(name, ...kids) { sheet.replaceChildren(el('div', { className: 'm-top' }, el('h3', { textContent: name }), button('Close', 'close', close, 'm-icon')), ...kids); if (!sheet.open) sheet.showModal(); }
sheet.onclick = e => { if (e.target === sheet) close(); };

// ---- Chess.com: one request at a time, as they ask ----
const SAY = { none: 'Chess.com has no player with this name. Check the spelling.', offline: "I can't reach Chess.com. Check your internet and try again.", refused: "Chess.com didn't answer this phone. Check your internet. If it works, Chess.com is blocking the request for now: wait some minutes and try again.", busy: 'Chess.com asks to wait. Try again in a minute.', broken: 'Chess.com has a problem now. Try again later.' };
const fail = code => Object.assign(new Error(SAY[code]), { code });
let line = Promise.resolve();
const ask = path => { const now = line.then(() => get(path)); line = now.catch(() => {}); return now; };
async function get(path, again) {
  let r;
  try { r = await fetch(API + path, { signal: AbortSignal.timeout(25000), referrerPolicy: 'strict-origin-when-cross-origin' }); }
  catch { if (again || !navigator.onLine) throw fail(navigator.onLine ? 'refused' : 'offline'); await new Promise(ok => setTimeout(ok, 1500)); return get(path, true); }   // now and then Chess.com refuses once
  if (r.status === 404 || r.status === 410) throw fail('none');
  if (r.status === 429) throw fail('busy');
  if (!r.ok) throw fail('broken');
  return r.json().catch(() => { throw fail('broken'); });
}
const month = m => { const [y, n] = m.split('/'); return new Date(y, n - 1, 1).toLocaleDateString('en-GB', { month: 'long', year: 'numeric' }); };
const DRAWS = ['agreed', 'repetition', 'stalemate', 'insufficient', '50move', 'timevsinsufficient'], HOW = { checkmated: 'checkmate', timeout: 'time', resigned: 'resignation', abandoned: 'game left', agreed: 'agreement', repetition: 'repetition', stalemate: 'stalemate', insufficient: 'too few pieces', '50move': '50 move rule', timevsinsufficient: 'time, too few pieces' };
function slim(g) {
  if (!g?.url || !g.white?.username || !g.black?.username) return null;
  const side = g.white.username.toLowerCase() === me.user ? 'w' : 'b', mine = side === 'w' ? g.white : g.black, foe = side === 'w' ? g.black : g.white;
  const name = decodeURIComponent((g.pgn?.match(/\[ECOUrl "[^"]*\/openings\/([^"]+)"/) || g.eco?.match?.(/\/openings\/(.+)/))?.[1] || '').replace(/-?\.{3}.*|-\d+\..*/, '').replaceAll('-', ' ').trim();
  return { url: g.url, end: g.end_time, speed: g.time_class, control: g.time_control, rules: g.rules, side, rating: mine.rating, foe: foe.username, foeRating: foe.rating, opening: name, accuracy: g.accuracies?.[side === 'w' ? 'white' : 'black'], pgn: g.pgn,
    result: mine.result === 'win' ? 'win' : DRAWS.includes(mine.result) ? 'draw' : mine.result ? 'loss' : '', how: HOW[mine.result === 'win' ? foe.result : mine.result] || '' };
}
async function readMonth(m, fresh) {
  const id = `${me.user}/${m}`, [y, n] = m.split('/'), saved = await load('months', id);
  if (saved && (!fresh || saved.at > +new Date(y, n, 1) + DAY)) return saved.games;   // an old month never changes any more
  const user = me.user, games = ((await ask(`player/${user}/games/${m}`)).games || []).map(slim).filter(Boolean);
  if (user === me.user) await save('months', id, { at: Date.now(), games });
  return games;
}

let games = [], deep = 2, reviews = new Map(), busy = '', trouble = '';
async function refresh(fresh) {
  if (busy) return;
  const user = me.user; busy = 'Loading your games...'; trouble = ''; draw();
  try {
    if (fresh || !me.months) {
      const player = await ask(`player/${user}`), stats = await ask(`player/${user}/stats`), { archives = [] } = await ask(`player/${user}/games/archives`);
      if (user !== me.user) return;
      keep({ player: person(player), stats: numbers(stats), months: archives.map(a => a.match(/\d{4}\/\d{2}$/)?.[0]).filter(Boolean), at: Date.now() });
    }
    const all = [];
    for (const [i, m] of me.months.slice(-deep).reverse().entries()) { all.push(...await readMonth(m, fresh && i < 2)); if (user !== me.user) return; }
    games = [...new Map(all.map(g => [g.url, g])).values()].sort((a, b) => b.end - a.end);
  } catch (e) { trouble = e.code ? e.message : 'Something went wrong. Try again.'; if (!games.length && me.months) await fromPhone(); }
  finally { if (user === me.user) { busy = ''; draw(); } }
}
async function fromPhone() { for (const m of me.months.slice(-deep).reverse()) games.push(...((await load('months', `${me.user}/${m}`))?.games || [])); games.sort((a, b) => b.end - a.end); }
const person = p => ({ name: p.username, full: p.name, title: p.title, avatar: /^https:\/\/images\.chesscomfiles\.com\//.test(p.avatar) ? p.avatar : '', country: p.country?.match(/\/([A-Z]{2})$/)?.[1] || '' });
const numbers = s => Object.fromEntries(CLASSES.map(([id]) => [id, s['chess_' + id]]).filter(([, x]) => x?.last).map(([id, x]) => [id, { rating: x.last.rating, best: x.best?.rating, win: x.record?.win || 0, draw: x.record?.draw || 0, loss: x.record?.loss || 0 }]));
const land = code => { const own = { XE: 'England', XS: 'Scotland', XW: 'Wales' }[code]; if (own) return own; try { const name = new Intl.DisplayNames(['en'], { type: 'region' }).of(code); return name === code ? '' : name; } catch { return ''; } };

// ---- connecting ----
function connect() {
  const input = el('input', { id: 'c-user', maxLength: 50, autocomplete: 'off', autocapitalize: 'none', spellcheck: false, placeholder: 'For example: my_name', enterKeyHint: 'go' }), note = el('p', { className: 'm-error-text', role: 'alert' }), go = button('Connect', 'check', null, 'm-main'); go.type = 'submit';
  return [el('section', { className: 'hero', id: 'c-hero' }, el('div', {}, el('h2', { textContent: 'Learn from your own games' }), el('p', { textContent: 'See your Chess.com games, find your most important mistake, and play it again.' })), el('span', { className: 'm-art' }, icon('chess'))),
    card(el('form', { onsubmit: async e => {
      e.preventDefault(); const name = input.value.trim().replace(/^@/, '').toLowerCase(); note.textContent = '';
      if (!/^[a-z0-9_-]{1,50}$/.test(name)) { note.textContent = 'Write only your username: letters, numbers, - and _.'; return; }
      go.disabled = true; go.lastChild.textContent = 'Connecting...';
      try { const player = await ask(`player/${name}`); await clear(); games = []; reviews = new Map(); deep = 2; me = {}; keep({ user: name, player: person(player) }); view = 'you'; refresh(true); }
      catch (e) { note.textContent = e.code ? e.message : 'Something went wrong. Try again.'; go.disabled = false; go.lastChild.textContent = 'Connect'; }
    } }, el('div', { className: 'field' }, el('label', { htmlFor: 'c-user', textContent: 'Your Chess.com username' }), input), note, go), soft('Only your username. No password and no API key: your games are public on Chess.com. The name is saved only on this phone.')),
    limits()];
}
const limits = () => card(el('h3', { textContent: 'Good to know' }), el('ul', { className: 'c-list' }, ...['Only finished public games. No help during a game that is still being played.', 'Chess.com can be up to 12 hours or more behind.', 'The analysis runs on this phone. The first time it downloads the engine (1.8 MB). A long game can take a minute or more.', 'The accuracy here is our own estimate. Chess.com can show another number.'].map(t => el('li', { textContent: t }))));
$('c-account').onclick = () => pop('Your Chess.com name', el('p', { textContent: `Connected: ${me.player?.name || me.user}` }), soft('To change the name, disconnect first. This deletes the saved games and analyses from this phone. Nothing changes on Chess.com.'),
  button('Disconnect', 'close', async () => { stop(); close(); await clear(); me = {}; try { localStorage.removeItem(KEY); } catch {} games = []; reviews = new Map(); busy = trouble = ''; game = retry = null; view = 'you'; draw(); tell('Disconnected.'); }, 'm-plain m-red'));
$('c-refresh').onclick = () => { if (!busy) refresh(true); };

// ---- the four views ----
const again = () => trouble && el('div', { className: 'm-error', role: 'alert' }, el('p', { textContent: trouble }), button('Try again', 'again', () => refresh(true), 'm-plain'));
const loading = () => busy && el('p', { className: 'c-busy', role: 'status' }, busy);
function you() {
  const p = me.player || {}, stats = me.stats || {}, have = CLASSES.filter(([id]) => stats[id]), most = Math.max(...have.map(([id]) => stats[id].rating), 1);
  const photo = p.avatar && el('img', { id: 'c-photo', src: p.avatar, alt: '', referrerPolicy: 'no-referrer', onerror: e => e.target.remove() });
  const bar = (id, name) => { const s = stats[id], i = el('i'); i.style.width = s.rating / most * 100 + '%'; return el('div', { className: 'm-bar' }, el('p', {}, el('b', { textContent: name }), el('span', { textContent: s.rating + (s.best ? `, best ${s.best}` : '') })), el('div', { ariaHidden: 'true' }, i)); };
  const record = (id, name) => { const s = stats[id], all = s.win + s.draw + s.loss; if (!all) return ''; return el('div', { className: 'm-bar' }, el('p', {}, el('b', { textContent: name }), el('span', { textContent: `${Math.round(s.win / all * 100)}% won` })), el('div', { className: 'c-wdl', ariaHidden: 'true' }, ...['win', 'draw', 'loss'].filter(k => s[k]).map(k => { const i = el('i', { className: 'c-' + k }); i.style.flexGrow = s[k]; return i; })), el('small', { textContent: `${s.win} won, ${s.draw} draw, ${s.loss} lost` })); };
  return [el('section', { className: 'hero', id: 'c-hero' }, el('div', {}, el('small', { textContent: 'Chess.com' + (p.title ? ' · ' + p.title : '') }), el('h2', { textContent: p.name || me.user }), el('p', { textContent: [p.full, land(p.country)].filter(Boolean).join(' · ') || 'Connected' })), photo || el('span', { className: 'm-art' }, icon('chess'))),
    again(), loading(), title('Ratings'), have.length ? card(...have.map(x => bar(...x))) : card(soft(me.stats ? 'Chess.com shows no ratings for you yet.' : 'Your ratings come here.')),
    have.length > 0 && title('Won, draw, lost'), have.length > 0 && card(el('p', { className: 'c-legend' }, ...[['win', 'Won'], ['draw', 'Draw'], ['loss', 'Lost']].map(([k, name]) => el('span', {}, el('i', { className: 'c-' + k }), name))), ...have.map(x => record(...x))), title('Last games', games.length > 0 && el('button', { type: 'button', textContent: 'See all', onclick: () => turn('games') })), games.length ? rows(games.slice(0, 3)) : !busy && card(soft('No games in the last two months that you played.')),
    me.at && soft(`Updated ${date(me.at / 1000)}, ${new Date(me.at).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })}. Chess.com can be some hours behind.`)];
}
const rows = list => el('div', { className: 'rows c-games' }, ...list.map(g => el('button', { type: 'button', onclick: () => show(g) }, el('span', { className: 'c-end c-' + (g.result || 'draw'), textContent: { win: 'Won', draw: 'Draw', loss: 'Lost' }[g.result] || '?' }),
  el('span', {}, el('b', { textContent: `${g.foe} (${g.foeRating ?? '?'})` }), `${g.side === 'w' ? 'White' : 'Black'} · ${g.speed} · ${date(g.end)}`, g.opening && el('span', { textContent: g.opening }), (g.accuracy != null || reviews.has(g.url)) && el('span', { className: 'c-good', textContent: [g.accuracy != null && `Accuracy ${Math.round(g.accuracy)}% (Chess.com)`, reviews.has(g.url) && 'Analysed ✓'].filter(Boolean).join(' · ') })), icon('go'))));
let speed = 'all', end = 'any', find = '', most = 30;
function list() {
  const box = el('div', {}), input = el('input', { id: 'c-find', type: 'search', value: find, placeholder: 'Search opponent', ariaLabel: 'Search opponent', autocomplete: 'off', autocapitalize: 'none', oninput: () => { find = input.value; most = 30; fill(); } });
  const fill = () => {
    const found = games.filter(g => (speed === 'all' || g.speed === speed) && (end === 'any' || g.result === end) && g.foe.toLowerCase().includes(find.trim().toLowerCase())), left = (me.months?.length || 0) - deep;
    box.replaceChildren(...[soft(`${found.length} ${found.length === 1 ? 'game' : 'games'}, from ${Math.min(deep, me.months?.length || 0)} of ${me.months?.length || 0} months.`), found.length ? rows(found.slice(0, most)) : !busy && card(soft(games.length ? 'No game fits. Change the filters.' : 'No games yet.')),
      found.length > most && button('Show more', 'list', () => { most += 30; fill(); }, 'm-plain'), left > 0 && !busy && button(`Load older (${month(me.months[me.months.length - deep - 1])})`, 'clock', () => { deep++; refresh(false); }, 'm-plain')].filter(Boolean));
  };
  fill();
  return [again(), loading(), chips([['all', 'All'], ...CLASSES], speed, id => { speed = id; most = 30; draw(); }, 'Kind of game'), chips([['any', 'All results'], ['win', 'Wins'], ['loss', 'Losses'], ['draw', 'Draws']], end, id => { end = id; most = 30; draw(); }, 'Result'), el('div', { className: 'field' }, input), box];
}
function better() {
  const mine = [...reviews.values()].filter(r => r.user === me.user).sort((a, b) => b.end - a.end), worst = mine.filter(r => r.mine[0]?.loss >= 5);
  if (!mine.length) return [card(el('h3', { textContent: 'Nothing analysed yet' }), soft('Open a game and press Analyse. Then your weak points and your training come here.'), button('Choose a game', 'list', () => turn('games'), 'm-main'))];
  return [...advice(mine), title('Play your mistakes again'), worst.length ? el('div', { className: 'rows' }, ...worst.slice(0, 30).map(r => el('button', { type: 'button', onclick: () => practise(r, r.mine[0]) }, icon(me.solved?.[r.url] ? 'check' : 'chess', 'thumb t-chess'), el('span', {}, el('b', { textContent: `Move ${turnOf(r.mine[0].ply)} against ${r.foe}` }), `${me.solved?.[r.url] ? 'Solved' : 'Not solved yet'} · ${date(r.end)}`), icon('go')))) : card(soft('No big mistake in your analysed games. Well played!'))];
}
let brain;
const think = async () => brain ??= await import('./chess/brain.js');
function advice(list) {
  const { bad, small, hurry, phases, weakness, where, todo } = brain.improve(list.map(r => r.mine)), n = list.length, of = n === 1 ? '1 game' : `${n} games`;
  if (!bad) return [title('How to improve'), card(el('b', { textContent: 'No mistakes found' }), soft(`In ${of}. Analyse games that you lost: they teach the most.`))];
  const top = Math.max(...Object.values(phases));
  return [title('How to improve'), card(el('small', { className: 'c-tag', textContent: 'Main weakness' }), el('p', { className: 'c-strong', textContent: `${weakness}, most of all in the ${where}.` }),
    ...['opening', 'middlegame', 'endgame'].map(k => { const i = el('i'); i.style.width = (phases[k] || 0) / top * 100 + '%'; return el('div', { className: 'm-bar' }, el('p', {}, el('b', { textContent: k[0].toUpperCase() + k.slice(1) }), el('span', { textContent: `${phases[k] || 0} ${phases[k] === 1 ? 'mistake' : 'mistakes'}` })), el('div', { ariaHidden: 'true' }, i)); }),
    soft(`${small ? 'Only small mistakes (inaccuracies)' : 'Mistakes and blunders'} in ${of}.${hurry ? ` ${hurry} of ${bad} with little time left.` : ''}${n < 5 ? ' Analyse 5 games or more for a better picture.' : ''}`)),
    card(el('small', { className: 'c-tag', textContent: 'Your training' }), el('ol', { className: 'c-list' }, ...todo.map(t => el('li', { textContent: t }))))];
}
const PIECES = [
  ['k', 'King', 'The king is the tallest piece, with a cross on top. The whole game is about it: when your king is attacked and can\'t escape, that is checkmate and you lose.', 'One square in any direction. One time in the game it can castle: it goes two squares to the side, and the rook jumps over it.', 'No points, because you can never lose it.', 'Castle early. In the endgame, bring your king to the center.'],
  ['q', 'Queen', 'The queen wears a crown and is your strongest piece. She does the work of a rook and a bishop together.', 'Any number of squares: straight or diagonal.', '9 points.', "Don't bring her out too soon. Your opponent attacks her and wins time."],
  ['r', 'Rook', 'The rook looks like a tower. It starts in the corner and becomes strong later, when lines are open.', 'Any number of squares: forward, back or to the side.', '5 points.', 'Put it on a line without pawns.'],
  ['b', 'Bishop', 'The bishop has a cut in its top. You have two, and each one stays on its own color for the whole game.', 'Any number of squares, only diagonal.', '3 points.', 'Keep both bishops when the board is open: together they reach every color.'],
  ['n', 'Knight', 'The knight is the horse. It is the only piece that can jump over others.', 'An L: two squares one way, then one square to the side.', '3 points.', 'Bring it near the center. On the edge it reaches only half as many squares.'],
  ['p', 'Pawn', 'The pawn is the smallest piece, and you have eight. If it reaches the last row, it becomes a queen or another piece.', 'One square forward, or two on its first move. It takes one square diagonal.', '1 point.', "Pawns can't go back, so think before you push one."]];
let shown = 'k';
function gallery() {
  if (!set) { art().then(() => { if (view === 'learn' && !game && !retry) draw(); }, () => {}); return el('div'); }
  const text = el('div', { id: 'c-about' }), row = el('div', { id: 'c-gallery', role: 'group', ariaLabel: 'Pieces' });
  const pick = (id, move) => {
    shown = id; const [, name, about, how, value, tip] = PIECES.find(p => p[0] === id);
    for (const b of row.children) b.ariaPressed = String(b.value === id);
    text.replaceChildren(el('h3', { textContent: `About the ${name.toLowerCase()}` }), el('p', { textContent: about }), ...[['How it moves', how], ['Value', value], ['Tip', tip]].map(([t, line]) => el('p', {}, el('b', { textContent: t }), line)));
    if (move) { const b = row.querySelector(`[value=${id}]`); row.scrollTo({ left: b.offsetLeft - (row.clientWidth - b.offsetWidth) / 2, behavior: move === 'soft' && !matchMedia('(prefers-reduced-motion: reduce)').matches ? 'smooth' : 'instant' }); }
  };
  row.append(...PIECES.map(([id, name]) => el('button', { type: 'button', value: id, onclick: () => pick(id, 'soft') }, el('span', { textContent: name }), set.piece('w', id))));
  row.onscroll = () => { clearTimeout(row.late); row.late = setTimeout(() => { if (!row.isConnected) return; const mid = row.scrollLeft + row.clientWidth / 2, near = [...row.children].sort((a, b) => Math.abs(a.offsetLeft + a.offsetWidth / 2 - mid) - Math.abs(b.offsetLeft + b.offsetWidth / 2 - mid))[0]; if (near.value !== shown) pick(near.value); }, 90); };
  pick(shown); setTimeout(() => pick(shown, 'now'));
  return el('section', {}, row, text);
}
const LEARN = [['Opening', ['Put a pawn in the center: e4, d4, e5 or d5.', 'Bring out knights and bishops first. Move each piece one time.', 'Castle early, so your king is safe.', "Don't bring the queen out too soon."]],
  ['Tactics', ['Fork: one piece attacks two pieces at the same time.', "Pin: a piece can't move, because a bigger piece is behind it.", 'Skewer: the big piece is in front. It must move, and you take the one behind.', 'Back rank: a king behind its own pawns can be mated on the last row. Give it a small window (h3 or h6).']],
  ['Before each move', ['What does the last move of my opponent want?', 'Look at checks, captures and threats, for both sides.', 'Is my piece safe on its new square?']],
  ['Endgame', ['The king is strong now: bring it to the center.', 'Push a pawn that no enemy pawn can stop.', 'Put rooks behind passed pawns.']]];
const BOOKS = [['Logical Chess: Move by Move', 'Irving Chernev', 'explains every move of whole games. A good first book.'], ['My System', 'Aron Nimzowitsch', 'the classic about plans and strong squares.'], ["Silman's Complete Endgame Course", 'Jeremy Silman', 'endgames in the order of your level.']];
const learn = () => [gallery(), title('Good rules'), ...LEARN.map(([name, lines]) => card(el('h3', { textContent: name }), el('ul', { className: 'c-list' }, ...lines.map(t => el('li', { textContent: t }))))), title('Famous books'), card(...BOOKS.map(([name, by, line]) => el('p', {}, el('b', { textContent: name }), ` by ${by}: ${line}`)), soft('The rules above are in our own words. The app has no text from these books.')), limits(),
  card(el('h3', { textContent: 'Thanks to' }), el('p', { className: 'm-soft' }, 'Engine: Stockfish 19 Lite (Stockfish.js, © Chess.com, and the Stockfish authors), free software under the ', a('GPL 3 license', 'chess/GPL-3.0.txt'), '. ', a('Source code', 'https://github.com/nmrugg/stockfish.js'), '. Rules: chess.js by Jeff Hlywa (BSD). Pieces: drawn for this app. Openings: Lichess (public domain). ', a('All licenses', 'https://github.com/Y0USSEF000/ysf-app/tree/main/chess'), '. This app is not made by Chess.com.'))];
const a = (text, href) => el('a', { textContent: text, href, target: '_blank', rel: 'noopener noreferrer' });

// ---- the board ----
let set;
async function art() { set ??= await import('./chess/set.js'); set.light(); }
const ready = () => Promise.all([think(), art()]);
const NAMES = { p: 'pawn', n: 'knight', b: 'bishop', r: 'rook', q: 'queen', k: 'king' };
const FILES = 'abcdefgh';
function board({ fen, side, last, arrows = [], tap, chosen, dots = [], label }) {
  const at = {}; fen.split(' ')[0].split('/').forEach((row, r) => { let f = 0; for (const c of row) if (c > '0' && c < '9') f += +c; else at[FILES[f++] + (8 - r)] = (c === c.toUpperCase() ? 'w' : 'b') + c.toLowerCase(); });
  const box = el('div', { className: 'c-board', role: tap ? 'group' : 'img', ariaLabel: label || 'Chess board' }), files = side === 'w' ? [...FILES] : [...FILES].reverse(), ranks = side === 'w' ? [8, 7, 6, 5, 4, 3, 2, 1] : [1, 2, 3, 4, 5, 6, 7, 8];
  for (const rank of ranks) for (const file of files) {
    const square = file + rank, cell = el(tap ? 'button' : 'div', { className: (FILES.indexOf(file) + rank) % 2 ? 'c-light' : 'c-dark' });
    if (tap) { cell.type = 'button'; cell.value = square; cell.ariaLabel = square + (at[square] ? ' ' + ({ w: 'white ', b: 'black ' })[at[square][0]] + NAMES[at[square][1]] : ''); cell.onclick = () => tap(square); }
    if (last?.includes(square)) cell.classList.add('c-last'); if (chosen === square) cell.classList.add('c-chosen'); if (dots.includes(square)) cell.classList.add('c-dot');
    if (at[square]) cell.append(set.piece(...at[square]));
    box.append(cell);
  }
  if (arrows.length) {
    const make = (tag, props) => { const e = document.createElementNS('http://www.w3.org/2000/svg', tag); for (const k in props) e.setAttribute(k, props[k]); return e; }, svg = make('svg', { viewBox: '0 0 8 8', class: 'c-arrows', 'aria-hidden': 'true' }), spot = s => [files.indexOf(s[0]) + .5, ranks.indexOf(+s[1]) + .5];
    for (const [move, look] of arrows) {
      const [x1, y1] = spot(move.slice(0, 2)), [x2, y2] = spot(move.slice(2, 4)), long = Math.hypot(x2 - x1, y2 - y1), ux = (x2 - x1) / long, uy = (y2 - y1) / long, ex = x2 - ux * .36, ey = y2 - uy * .36;
      svg.append(make('path', { class: look, d: `M${x1} ${y1}L${ex} ${ey}` }), make('path', { class: look + ' c-tip', d: `M${x2 - ux * .02} ${y2 - uy * .02}L${ex - uy * .24} ${ey + ux * .24}L${ex + uy * .24} ${ey - ux * .24}Z` }));
    }
    box.append(svg);
  }
  const edge = (list, where) => el('div', { className: 'c-edge c-' + where, ariaHidden: 'true' }, ...list.map(t => el('span', { textContent: t })));
  return el('div', { className: 'c-frame' }, edge(files.map(f => f.toUpperCase()), 'top'), edge(ranks, 'left'), box, edge(ranks, 'right'), edge(files.map(f => f.toUpperCase()), 'bottom'));
}
const turnOf = ply => Math.floor(ply / 2) + 1, moveName = (ply, san) => `${turnOf(ply)}${ply % 2 ? '...' : '.'} ${san}`;

// ---- the engine: Stockfish in its own worker, so the app never freezes ----
let engine = null;
class Engine {
  constructor() {
    this.worker = new Worker('chess/stockfish-19-lite-single.js');
    this.ready = new Promise((ok, no) => { this.no = no; this.worker.onerror = () => no(new Error('engine')); this.worker.onmessage = e => { if (e.data === 'uciok') { this.send('setoption name Hash value 16'); this.send('isready'); } if (e.data === 'readyok') ok(); }; this.late = setTimeout(() => no(new Error('engine')), 60000); });
    this.ready.finally(() => clearTimeout(this.late)).catch(() => {}); this.send('uci');
  }
  send(text) { this.worker.postMessage(text); }
  look(fen, ms) {   // { score as White sees it, line }
    return new Promise((ok, no) => {
      this.no = no; let best = null; const sign = fen.split(' ')[1] === 'w' ? 1 : -1, late = setTimeout(() => no(new Error('engine')), ms + 20000);
      this.worker.onerror = () => { clearTimeout(late); no(new Error('engine')); };
      this.worker.onmessage = ({ data }) => {
        const s = typeof data === 'string' && !/(lower|upper)bound/.test(data) && data.match(/ score (cp|mate) (-?\d+).* pv (.+)/);
        if (s) best = { score: s[1] === 'cp' ? { cp: s[2] * sign } : { m: s[2] * sign }, line: s[3].trim().split(' ').slice(0, 10) };
        if (/^bestmove/.test(data)) { clearTimeout(late); best ? ok(best) : no(new Error('engine')); }
      };
      this.send('position fen ' + fen); this.send('go movetime ' + ms);
    });
  }
  end() { this.worker.terminate(); this.no(Object.assign(new Error('stopped'), { stopped: true })); }
}
async function getEngine() { engine ??= new Engine(); try { await engine.ready; } catch (e) { engine?.worker.terminate(); engine = null; throw e; } return engine; }
function stop() { work = null; engine?.end(); engine = null; }

// ---- one game ----
let game = null, retry = null, work = null, pace = 'quick';   // game: { g, moves, clocks, ply, flip, wrong }
async function show(g, ply) {
  if (work && work.url !== g.url) stop();
  tell(''); retry = null; game = { g, moves: [], clocks: [], ply: 0 }; draw(); $('c-scroll').scrollTop = 0;
  try {
    await ready(); const read = brain.readGame(g.pgn || ''); if (game?.g !== g) return;
    Object.assign(game, read, { start: read.moves[0]?.before || 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1' }); game.ply = ply ?? game.moves.length; face(g.foe);
  } catch { if (game?.g !== g) return; game.wrong = navigator.onLine ? "I can't read the moves of this game." : 'Open a game one time with internet first, then it works offline too.'; }
  draw();
}
const fenAt = i => i ? game.moves[i - 1].after : game.start;
const chosenMove = g => { const base = +g.control?.split('+')[0]; return /^\d+(\+\d+)?$/.test(g.control || '') ? base : 0; };
function refuse(g) {
  if (!g.result || !g.end || game.result === '*') return 'This game has no result yet. I never help during a game that is still being played. Come back when it is finished.';
  if (g.rules !== 'chess') return 'This is a chess variant. I can analyse only normal chess.';
  return game.moves.length < 4 ? 'This game is too short to analyse.' : '';
}
async function analyse() {
  const { g, moves, clocks } = game; if (work || refuse(g)) return;
  const job = work = { url: g.url, now: 0, all: moves.length + 1, text: 'Getting the engine ready. The first time it downloads 1.8 MB.' }, ms = SPEED[pace][1], user = me.user; draw();
  try {
    const [sf, book] = await Promise.all([getEngine(), fetch('chess/openings.txt').then(r => r.ok ? r.text() : Promise.reject(new Error('book'))).then(brain.readBook)]);
    if (work !== job) return;
    sf.send('ucinewgame'); const scores = [], lines = [];
    for (let i = 0; i <= moves.length; i++) {
      const fen = i ? moves[i - 1].after : moves[0].before, done = brain.over(fen); job.now = i; job.text = ''; progress(); 
      if (done) { scores.push(done); lines.push([]); continue; }
      const seen = await sf.look(fen, ms); if (work !== job) return;
      scores.push(seen.score); lines.push(seen.line);
    }
    const start = brain.opening(moves, book), r = { url: g.url, user, end: g.end, foe: g.foe, side: g.side, pace, scores, opening: start.name, ...brain.judge({ moves, clocks, side: g.side, base: chosenMove(g), scores, lines, known: start.known }) };
    if (user !== me.user) return;
    reviews.set(g.url, r); await save('reviews', g.url, r); work = null;
    if (game?.g === g) { if (r.mine[0]) game.ply = r.mine[0].ply; draw(); if (!$('coach').hidden) $('c-result')?.scrollIntoView({ block: 'start' }); }
  } catch (e) { if (work !== job || e.stopped) return; stop(); if (game) { game.wrong = navigator.onLine ? 'The engine stopped. Close other apps and try again.' : 'The first time, the engine needs internet. Connect and try again.'; draw(); } }
}
function progress() { const bar = $('c-progress'); if (!bar || !work) return; bar.querySelector('p').textContent = work.text || `Looking at move ${Math.ceil(work.now / 2)} of ${Math.ceil((work.all - 1) / 2)}`; bar.querySelector('i').style.width = work.now / work.all * 100 + '%'; }

// The two players, with the result between them
const faces = new Map();   // photos of the opponents, asked one time while the app is open
async function face(name) {
  if (faces.has(name)) return; faces.set(name, '');
  try { const { avatar } = person(await ask('player/' + encodeURIComponent(name.toLowerCase()))); faces.set(name, avatar); } catch { return; }
  if (faces.get(name) && game?.g.foe === name) $('c-players')?.replaceWith(players());
}
function players() {
  const { g } = game;
  const one = (name, rating, src, color) => el('div', { className: 'c-face' }, el('span', { className: 'c-pic', ariaHidden: 'true' }, name[0].toUpperCase(), src && el('img', { src, alt: '', referrerPolicy: 'no-referrer', onerror: e => e.target.remove() })), el('b', { textContent: name }), el('small', { textContent: `${rating ?? '?'} · ${color === 'w' ? 'White' : 'Black'}` }));
  return el('div', { id: 'c-players' }, one(me.player?.name || me.user, g.rating, me.player?.avatar, g.side), el('div', { className: 'c-middle' }, el('b', { className: 'c-ring c-' + (g.result || 'draw'), textContent: { win: 'Won', draw: 'Draw', loss: 'Lost' }[g.result] || '?' }), el('span', { textContent: g.speed })), one(g.foe, g.foeRating, faces.get(g.foe), g.side === 'w' ? 'b' : 'w'));
}
const clock = c => { const s = game.clocks[game.ply - 1 - ((game.moves[game.ply - 1]?.color ?? 'b') === c ? 0 : 1)]; return s == null || game.g.speed === 'daily' ? '' : `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`; };
function taken(color) {   // the pieces this side has taken until now, and its clock
  const list = game.moves.slice(0, game.ply).filter(m => m.captured && m.color === color).map(m => m.captured).sort((a, b) => 'qrbnp'.indexOf(a) - 'qrbnp'.indexOf(b));
  return el('div', { className: 'c-side' }, el('div', { className: 'c-taken', role: 'img', ariaLabel: `${color === game.g.side ? 'You' : 'Your opponent'} took: ${list.map(k => NAMES[k]).join(', ') || 'nothing'}` }, ...list.map(k => set.piece(color === 'w' ? 'b' : 'w', k))), el('time', { textContent: clock(color) }));
}
const MARK = { inaccuracy: '?!', mistake: '?', blunder: '??' };
function table() {   // the board with the taken pieces, the score bar and the buttons
  const { g, moves, ply } = game, r = reviews.get(g.url), side = game.flip ? (g.side === 'w' ? 'b' : 'w') : g.side, last = moves[ply - 1], was = r && [...r.mine, ...r.turns].find(s => s.ply === ply - 1), score = r?.scores[ply];
  const go = n => { game.ply = Math.max(0, Math.min(moves.length, n)); redraw(); }, press = (text, name, n) => Object.assign(button(text, name, () => go(n), 'm-icon'), { disabled: n < 0 || n > moves.length || n === ply });
  const bar = el('i'); if (r) bar.style.width = brain.chance(score, g.side) + '%';
  const text = !last ? 'Start of the game' : moveName(ply - 1, last.san) + (r && MARK[r.marks[ply - 1]] ? ` ${brain.MARKS[r.marks[ply - 1]]}${was ? `. Better: ${was.bestSan}` : ''}` : r ? ` ${brain.MARKS[r.marks[ply - 1]]}` : '');
  const round = (label, name, onclick, className = '') => button(label, name, onclick, 'c-round ' + className), next = ply < moves.length;
  return el('div', { id: 'c-table' }, taken(side === 'w' ? 'b' : 'w'), board({ fen: fenAt(ply), side, last: last && [last.from, last.to], arrows: was ? [[was.best, 'c-green']] : [], label: `Board after ${last ? moveName(ply - 1, last.san) : 'the start'}` }), taken(side),
    r && el('div', { className: 'c-eval', role: 'img', ariaLabel: 'Engine: ' + brain.say(score, g.side) }, bar),
    el('div', { className: 'c-keys' }, Object.assign(round('Back', 'back', () => go(ply - 1)), { disabled: !ply }), Object.assign(round('Next', 'go', () => go(ply + 1), 'c-main'), { disabled: !next }),
      round('Analyse', 'spark', () => { const no = refuse(g); if (no) return tell(no); game.wrong = ''; analyse(); ($('c-progress') || $('c-run'))?.scrollIntoView({ block: 'center' }); }),
      round('Retry', 'again', () => { if (r?.mine[0]) practise(r, r.mine[0]); else tell(r ? 'No mistake to retry in this game.' : 'Press Analyse first. Then you can retry your mistake.'); }), round('Flip', 'flip', () => { game.flip = !game.flip; redraw(); })),
    el('div', { className: 'c-line' }, press('First move', 'first', 0), el('p', { id: 'c-now', role: 'status' }, el('b', { textContent: text }), r && el('span', { textContent: brain.say(score, g.side) })), press('Last move', 'last', moves.length)));
}
function redraw() { const at = document.activeElement?.closest?.('#c-table') && document.activeElement.textContent; $('c-table').replaceWith(table()); if (at) [...$('c-table').querySelectorAll('button')].find(b => b.textContent === at)?.focus({ preventScroll: true }); const now = $('c-moves')?.querySelector(`[value="${game.ply}"]`); for (const b of $('c-moves')?.querySelectorAll('[aria-current]') || []) b.removeAttribute('aria-current'); if (now) { now.setAttribute('aria-current', 'true'); $('c-moves').scrollTop = now.offsetTop - $('c-moves').clientHeight / 2; } const dot = $('c-graph')?.querySelector('line'); if (dot) for (const k of ['x1', 'x2']) dot.setAttribute(k, game.ply / game.moves.length * 100); }
const jump = ply => { game.ply = ply; redraw(); $('c-table').scrollIntoView({ block: 'start', behavior: 'smooth' }); };
function graph(r) {
  const n = r.scores.length - 1, make = (tag, props) => { const e = document.createElementNS('http://www.w3.org/2000/svg', tag); for (const k in props) e.setAttribute(k, props[k]); return e; }, y = i => 100 - brain.chance(r.scores[i], r.side), path = r.scores.map((_, i) => `L${i / n * 100} ${y(i)}`).join('');
  const svg = make('svg', { viewBox: '0 0 100 100', preserveAspectRatio: 'none' }); svg.append(make('path', { class: 'c-area', d: 'M0 100' + path + 'L100 100Z' }), make('path', { class: 'c-mid', d: 'M0 50H100' }), make('path', { class: 'c-line', d: 'M' + path.slice(1) }), make('line', { x1: game.ply / n * 100, x2: game.ply / n * 100, y1: 0, y2: 100 }));
  const box = el('div', { id: 'c-graph', role: 'img', ariaLabel: 'Graph of the game. High is good for you.', onclick: e => { const b = box.getBoundingClientRect(); game.ply = Math.round(Math.max(0, Math.min(1, (e.clientX - b.left) / b.width)) * n); redraw(); } }, svg);
  for (const s of r.mine.filter(s => s.loss >= 10)) { const i = el('i', { className: 'c-m-' + s.mark }); i.style.left = (s.ply + 1) / n * 100 + '%'; i.style.top = y(s.ply + 1) + '%'; box.append(i); }
  return card(el('h3', { textContent: 'The game in one picture' }), box, soft('High is good for you, low is good for your opponent. Dots are your mistakes. Tap to jump there.'));
}
function worst(r) {
  const s = r.mine[0]; if (!s) return card(el('small', { className: 'c-tag', textContent: 'Most important mistake' }), el('p', { className: 'c-strong', textContent: 'No real mistake found. Well played!' }));
  return el('section', { className: 'm-card', id: 'c-worst' }, el('small', { className: 'c-tag', textContent: 'Most important mistake' }), el('p', { className: 'c-strong', textContent: `Move ${turnOf(s.ply)}: you played ${s.san}` }), board({ fen: s.fen, side: r.side, arrows: [[s.uci, 'c-red'], [s.best, 'c-green']], label: `Position before move ${turnOf(s.ply)}` }),
    el('p', { className: 'c-key' }, el('span', { className: 'c-red-text', textContent: `Played: ${s.san}` }), el('span', { className: 'c-green-text', textContent: `Best: ${s.bestSan}` })), el('p', { textContent: s.text }), soft(`Before: ${brain.say(s.before, r.side)}. After: ${brain.say(s.after, r.side)}. + is good for you.${s.hurry ? ' You had little time left.' : ''}`),
    button('Retry this position', 'again', () => practise(r, s), 'm-main'), button('Show on the board', 'chess', () => jump(s.ply), 'm-plain'), button('Ask yssf to explain', 'chat', () => window.go('chat', { mode: 'study', wait: true, text: `Explain my chess mistake in simple words.\n\nPosition (FEN): ${s.fen}\nI played ${r.side === 'w' ? 'White' : 'Black'}, move ${turnOf(s.ply)}: ${s.san}\nThe engine says ${s.bestSan} was best.\nScore for me: before ${brain.say(s.before, r.side)}, after ${brain.say(s.after, r.side)}.\n\nWhy was my move bad, and how can I see it next time?` }), 'm-plain'), soft('This opens AI Chat with a ready message. It uses your AI key only when you press Send.'));
}
function oneGame() {
  const { g, moves, wrong } = game, r = reviews.get(g.url);
  const head = el('p', { className: 'm-soft c-how' }, `${{ win: 'You won', draw: 'Draw', loss: 'You lost' }[g.result] || 'No result'}${g.how ? ` by ${g.how}` : ''} · ${g.end ? date(g.end) : ''}`);
  if (!moves.length) return [head, wrong ? el('p', { className: 'm-error-text', role: 'alert', textContent: wrong }) : el('p', { className: 'c-busy', textContent: 'Opening the game...' })];
  const no = refuse(g), doing = work?.url === g.url, start = r && (r.known >= moves.length ? 'The whole game is in our opening list.' : r.known ? `Known moves until ${moveName(r.known - 1, moves[r.known - 1].san)}. Then ${moves[r.known].color === g.side ? 'you' : 'your opponent'} played ${moveName(r.known, moves[r.known].san)}, which is not in our list.` : 'The first move is not in our opening list.');
  const run = card(el('h3', { id: 'c-run', textContent: r ? 'Analyse again' : 'Find your mistakes' }), wrong && el('p', { className: 'm-error-text', role: 'alert', textContent: wrong }), no ? soft(no) : doing ? el('div', { id: 'c-progress' }, el('div', { className: 'm-bar' }, el('p', { role: 'status' }), el('div', {}, el('i')))) : chips(Object.entries(SPEED).map(([id, [name]]) => [id, name]), pace, id => { pace = id; draw(); }, 'Speed'),
    doing && button('Cancel', 'stop', () => { stop(); draw(); tell('Stopped.'); }, 'm-plain'), !no && !doing && soft(`About ${Math.max(5, Math.ceil(moves.length * SPEED[pace][1] / 5000) * 5)} seconds. Keep the app open.`), !no && !doing && button('Analyse', 'spark', () => { game.wrong = ''; analyse(); }, r ? 'm-plain' : 'm-main'));
  const text = el('div', { id: 'c-moves' }, ...moves.flatMap((m, i) => [(i % 2 === 0 || !i) && el('span', { textContent: turnOf(i) + '.' }), el('button', { type: 'button', value: i + 1, className: r ? 'c-m-' + r.marks[i] : '', textContent: m.san + (r && MARK[r.marks[i]] || ''), onclick: () => { game.ply = i + 1; redraw(); } })]).filter(Boolean));
  setTimeout(() => { if (game && $('c-table')) { redraw(); progress(); } });
  return [players(), table(), head, !r && run, r && el('div', { id: 'c-result' }), r && worst(r), r && graph(r),
    r && card(el('h3', { textContent: 'Your moves' }), el('p', { className: 'c-score' }, el('b', { textContent: r.accuracy == null ? '–' : r.accuracy + '%' }), el('span', { textContent: 'accuracy, our estimate' })), el('div', { className: 'c-counts' }, ...Object.entries(brain.MARKS).map(([id, name]) => el('p', { className: 'c-m-' + id }, el('span', { textContent: name }), el('b', { textContent: r.counts[id] })))), g.accuracy != null && soft(`Chess.com says ${Math.round(g.accuracy)}%.`)),
    r && r.turns.length > 0 && title('Turning points'), r && r.turns.length > 0 && el('div', { className: 'rows', id: 'c-turns' }, ...r.turns.map(s => el('button', { type: 'button', onclick: () => jump(s.ply + 1) }, el('span', { className: 'c-end c-' + (s.mine ? 'loss' : 'win'), textContent: MARK[s.mark] }), el('span', {}, el('b', { textContent: `${s.mine ? 'You' : g.foe}: ${moveName(s.ply, s.san)}` }), `Better was ${s.bestSan}`), icon('go')))),
    ...(r ? advice([r]) : []), title('Opening'), card(el('b', { textContent: r?.opening || g.opening || 'No name found' }), soft(start || 'Analyse the game to see where it left the known moves.')), title('All moves'), card(text), r && run];
}

// ---- play a mistake again ----
function practise(r, s) { retry = { r, s, from: game ? 'game' : 'better', chosen: '', say: '', tried: '' }; ready().then(draw, () => { retry = null; tell('This needs internet the first time.'); draw(); }); $('c-scroll').scrollTop = 0; }
function puzzle() {
  const { r, s, chosen, say, done, tried, wait, hint } = retry, moves = chosen ? brain.legal(s.fen, chosen) : [], again = change => { Object.assign(retry, change); draw(); };
  const tap = async square => {
    if (retry.done || retry.wait) return;
    const mine = brain.legal(s.fen, square).length; if (!retry.chosen || (mine && square !== retry.chosen)) { if (mine) again({ chosen: square, tried: '', say: '' }); return; }
    if (square === retry.chosen) return again({ chosen: '' });
    const to = moves.filter(m => m.to === square); if (!to.length) return again({ chosen: '' });
    const u = chosen + square + (to[0].promotion ? (s.best.slice(0, 4) === chosen + square && s.best[4]) || 'q' : ''), now = brain.play(s.fen, u), mine2 = retry;
    if (u === s.best) return win(`Correct! ${s.bestSan} is the best move.`, u);
    if (u === s.uci) return again({ chosen: '', tried: u, say: `${now.san} is the move you played in the game. Look for a better one.` });
    again({ chosen: '', tried: u, wait: true, say: 'Checking your move...' });
    let after = brain.over(now.after);
    try { after ??= (await (await getEngine()).look(now.after, 500)).score; } catch { if (retry === mine2) again({ wait: false, say: `${now.san} is not the best move of the engine. Try again.` }); return; }
    if (retry !== mine2) return;
    const loss = brain.chance(s.before, r.side) - brain.chance(after, r.side);
    if (loss < 3) return win(`Good move! ${now.san} is fine too. The engine likes ${s.bestSan}.`, u);
    again({ wait: false, say: `Not this one. After ${now.san} the score is ${brain.say(after, r.side)}. Try again.` });
  };
  const win = (text, u) => { keep({ solved: { ...me.solved, [r.url]: 1 } }); again({ chosen: '', tried: u, wait: false, done: true, say: text }); };
  const fen = done && tried ? brain.play(s.fen, tried).after : s.fen;
  return [el('p', { className: 'c-strong', textContent: `You play ${r.side === 'w' ? 'White' : 'Black'}. Find a better move.` }), soft(`Move ${turnOf(s.ply)} against ${r.foe}. Tap a piece, then a square.`), board({ fen, side: r.side, chosen, dots: moves.map(m => m.to), tap, last: done && tried ? [tried.slice(0, 2), tried.slice(2, 4)] : hint ? [s.best.slice(0, 2)] : [], arrows: !done && tried ? [[tried, 'c-red']] : [], label: 'Your position. Tap a piece, then a square.' }),
    el('p', { id: 'c-say', role: 'status', className: done ? 'c-green-text' : '', textContent: say || 'Your turn.' }), done && el('p', { textContent: `In the game you played ${s.san}. ${s.text}` }),
    done ? button('Play it again', 'again', () => again({ done: false, tried: '', say: '', hint: false }), 'm-plain') : el('div', { className: 'm-two' }, button('Hint', 'ideas', () => again({ hint: true, say: 'The marked piece makes the best move.' }), 'm-plain'), button('Show the answer', 'see', () => again({ chosen: '', tried: s.best, done: true, say: `The best move is ${s.bestSan}.` }), 'm-plain')),
    button(retry.from === 'game' ? 'Back to the game' : 'Back to my training', 'back', back, 'm-plain')];
}

// ---- drawing and moving around ----
const VIEWS = { you: ['Overview', you], games: ['Games', list], better: ['Improve', better], learn: ['Learn', learn] };
let view = 'you';
function draw() {
  const inside = retry || game; $('c-title').textContent = !me.user ? 'Chess Coach' : retry ? 'Retry' : game ? 'Against ' + game.g.foe : 'Chess Coach';
  $('c-account').hidden = !me.user || !!inside; $('c-refresh').hidden = !me.user || !!inside; $('c-refresh').disabled = !!busy; $('c-views').hidden = !me.user || !!inside;
  for (const b of $('c-views').children) b.ariaPressed = String(b.value === view);
  const typing = document.activeElement?.id === 'c-find', at = typing && document.activeElement.selectionStart;
  $('c-body').replaceChildren(...(!me.user ? connect() : retry ? puzzle() : game ? oneGame() : VIEWS[view][1]()).filter(Boolean));
  if (typing && $('c-find')) { $('c-find').focus(); $('c-find').setSelectionRange(at, at); }
}
async function turn(next) { if (next === 'better') await think().catch(() => {}); if (next === 'better' && !brain) { tell('This needs internet the first time.'); return; } view = next; tell(''); draw(); $('c-scroll').scrollTop = 0; const row = $('c-views'), b = row.querySelector('[aria-pressed=true]'); row.scrollLeft = b.offsetLeft - (row.clientWidth - b.offsetWidth) / 2; }
$('c-views').append(...Object.entries(VIEWS).map(([id, [name]]) => el('button', { type: 'button', value: id, textContent: name, onclick: () => turn(id) })));
function back() {
  if (retry) { const { from } = retry; retry = null; if (from === 'better') game = null; }
  else if (game) { if (work) { stop(); tell('Analysis stopped.'); } game = null; }
  else return window.go('home');
  draw(); $('c-scroll').scrollTop = 0;
}
$('c-back').onclick = back;
let started = false;
window.openCoach = async () => {
  art().then(() => { if (!$('c-far')) $('coach').prepend(el('div', { id: 'c-far', ariaHidden: 'true' }, ...['k', 'n', 'q', 'p'].map(k => set.piece('w', k)))); }, () => {});
  if (started || !me.user) return draw();
  started = true; draw();
  const ids = await store('reviews', 'readonly', s => s.getAll()); reviews = new Map((ids || []).map(r => [r.url, r]));
  refresh(!me.at || Date.now() - me.at > DAY / 2);   // new data at most every 12 hours; the button asks at once
};
}
