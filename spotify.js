'use strict';
// Card 2: Spotify Manager. Talks to Spotify straight from this phone. It needs only a Client ID, which is not a secret.
// Never write a client secret or a token in this file: the repository is public.
{
const $ = id => document.getElementById(id);
const KEY = 'ysf.spotify';   // { clientId, access, refresh, until, pending } on this phone only; agent.js erases it with "Delete all data"
const BACK = location.origin + location.pathname.replace(/[^/]*$/, '');   // where Spotify returns to; must be the same in the dashboard
const PAGE = 20, FRESH = 5 * 60000;   // rows for each "Load more"; how long an answer is used again, in ms
const SCOPES = ['user-top-read', 'user-read-recently-played', 'user-read-currently-playing', 'user-modify-playback-state', 'user-library-read', 'user-library-modify',
  'user-follow-read', 'user-follow-modify', 'playlist-read-private', 'playlist-modify-private', 'playlist-modify-public'];   // said in simple words in index.html
const PERIODS = { short_term: 'Last month', medium_term: '6 months', long_term: '1 year' };

// ---- saved on the phone ----
const read = () => { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch { return {}; } };
function keep(change) {
  try { localStorage.setItem(KEY, JSON.stringify({ ...read(), ...change })); }
  catch { throw new Trouble('This phone has no space left to save the connection.'); }
}
const connected = () => !!read().refresh;
const forget = () => { keep({ access: undefined, refresh: undefined, until: undefined, pending: undefined }); answers.clear(); who = null; };

// ---- small helpers ----
class Trouble extends Error { constructor(text, extra = {}) { super(text); Object.assign(this, extra); } }
function el(tag, props = {}, ...kids) { const e = Object.assign(document.createElement(tag), props); e.append(...kids.filter(k => k != null && k !== false)); return e; }
function icon(name) {
  const make = tag => document.createElementNS('http://www.w3.org/2000/svg', tag), svg = make('svg'), use = make('use');
  svg.setAttribute('class', 'i'); svg.setAttribute('aria-hidden', 'true'); use.setAttribute('href', '#i-' + name); svg.append(use);
  return svg;
}
const button = (text, name, onclick, className = '') => el('button', { type: 'button', className, onclick }, name && icon(name), el('span', { textContent: text }));
const words = (tag, text, className = '') => el(tag, { className, dir: 'auto', textContent: text });
const said = e => { if (!(e instanceof Trouble)) console.error(e); return e instanceof Trouble ? e.message : 'Something went wrong. Try again.'; };
const time = ms => `${Math.floor(ms / 60000)}:${String(Math.floor(ms / 1000) % 60).padStart(2, '0')}`;
const page = x => { const [, kind, id] = (x?.uri || '').split(':'); return /^(track|artist|album|playlist|user|episode|show)$/.test(kind) && /^[\w.%-]+$/.test(id) ? `https://open.spotify.com/${kind}/${id}` : ''; };
// The two marks keep an Arabic name from moving the words around it
const names = x => x.artists?.length ? `\u2068${x.artists.map(a => a.name).join(', ')}\u2069` : '';

// ---- login: OAuth with PKCE, which needs no secret ----
const text64 = bytes => btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const random = () => text64(crypto.getRandomValues(new Uint8Array(48)));
async function connect() {
  const clientId = $('m-client').value.trim(), note = $('m-setup-note');
  note.textContent = '';
  if (!/^[0-9a-f]{32}$/i.test(clientId)) { note.textContent = 'A Client ID has 32 letters and numbers. Copy it again from your Spotify dashboard. Never paste the Client secret.'; return; }
  if (!navigator.onLine) { note.textContent = "You're offline. Connect to the internet and try again."; return; }
  try {
    const verifier = random(), state = random();
    const challenge = text64(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(verifier))));
    keep({ clientId, pending: { verifier, state, at: Date.now() } });
    waiting();
    location.assign('https://accounts.spotify.com/authorize?' + new URLSearchParams({
      client_id: clientId, response_type: 'code', redirect_uri: BACK, state, scope: SCOPES.join(' '), code_challenge_method: 'S256', code_challenge: challenge }));
  } catch (e) { note.textContent = said(e); }
}
async function token(fields) {
  let res;
  try { res = await fetch('https://accounts.spotify.com/api/token', { method: 'POST', body: new URLSearchParams({ client_id: read().clientId, ...fields }), signal: AbortSignal.timeout(20000) }); }
  catch { throw new Trouble(navigator.onLine ? "Couldn't reach Spotify. Try again." : "You're offline. Connect to the internet and try again."); }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Trouble(data.error === 'invalid_client' ? 'Spotify does not know this Client ID. Copy it again from your dashboard.'
    : data.error === 'invalid_grant' ? 'This login is not valid any more. Press Connect Spotify again.' : res.status === 429 ? 'Too many tries. Wait a minute.' : 'Spotify could not finish the login. Try again.', { code: data.error });
  if (!data.access_token) throw new Trouble('Spotify could not finish the login. Try again.');
  keep({ access: data.access_token, until: Date.now() + (data.expires_in || 3600) * 1000, ...(data.refresh_token && { refresh: data.refresh_token }), pending: undefined });
}
// Comes back from Spotify, with the link of this page or with a pasted one
async function finish(link) {
  const { pending } = read();
  let q; try { q = new URL(link).searchParams; } catch { throw new Trouble('This is not the whole link. Copy it again.'); }
  if (!pending || q.get('state') !== pending.state) throw new Trouble('This login was not started here, or it is an old one. Press Connect Spotify again.');
  if (q.get('error')) { keep({ pending: undefined }); throw new Trouble(q.get('error') === 'access_denied' ? 'You said no on the Spotify page. Nothing was connected.' : 'Spotify could not finish the login. Try again.'); }
  if (!q.get('code')) throw new Trouble('This is not the whole link. Copy it again.');
  await token({ grant_type: 'authorization_code', code: q.get('code'), redirect_uri: BACK, code_verifier: pending.verifier });
}
let renewing = null;   // one at a time: Spotify can replace the refresh token each time
const renew = () => renewing ??= (async () => {
  const { refresh } = read();
  try { await token({ grant_type: 'refresh_token', refresh_token: refresh }); }
  catch (e) {
    if (e.code !== 'invalid_grant') throw e;
    if (read().refresh !== refresh) return;   // another window of the app already did it
    forget(); setup('Your Spotify connection ended. Spotify ends it after 180 days, or when you remove the app. Connect again.');
    throw new Trouble('Your Spotify connection ended. Connect again.', { ended: true });
  }
})().finally(() => { renewing = null; });

// ---- calls ----
const answers = new Map();   // only in memory
async function api(path, query = {}, { method = 'GET', body } = {}, again = true) {
  const url = 'https://api.spotify.com/v1/' + path + (Object.keys(query).length ? '?' + new URLSearchParams(query) : ''), get = method === 'GET';
  const old = get && answers.get(url); if (old && Date.now() - old.at < FRESH) return old.data;
  if (!connected()) throw new Trouble('Connect Spotify first.', { ended: true });
  if (read().until < Date.now() + 60000) await renew();
  const access = read().access;
  let res;
  try { res = await fetch(url, { method, headers: { authorization: 'Bearer ' + access, ...(body && { 'content-type': 'application/json' }) }, body: body && JSON.stringify(body), signal: AbortSignal.timeout(20000) }); }
  catch { throw new Trouble(!navigator.onLine ? "You're offline. Connect to the internet and try again." : get ? "Couldn't reach Spotify. Try again." : 'Spotify did not answer. Look in Spotify first to see if it was done, then try again.'); }
  if (res.status === 401 && again) { if (read().access === access) await renew(); return api(path, query, { method, body }, false); }
  const text = await res.text(); let data = null; try { data = JSON.parse(text); } catch {}
  if (!res.ok) throw new Trouble(explain(res, text, data), { status: res.status });
  if (get) { if (!/^me\/(player|library)/.test(path)) answers.set(url, { at: Date.now(), data }); } else if (!path.startsWith('me/player')) answers.clear();
  return data;
}
function explain(res, text, data) {
  const { status } = res;
  if (status === 401) return 'Spotify did not accept the connection. Open Account, disconnect, and connect again.';
  if (status === 403 && /premium/i.test(text)) return 'Spotify says that Premium is needed. The owner of the Spotify app and this account need Spotify Premium.';
  if (status === 403 && /regist|dashboard|allowlist/i.test(text)) return 'This Spotify account is not allowed in your Spotify app. Log in with the account that made the app, or add this one in User Management in your dashboard.';
  if (status === 403 && /scope/i.test(text)) return 'A permission is missing. Open Account, disconnect, and connect again.';
  if (status === 403) return "Spotify doesn't allow this. Check that your account has Premium and is allowed in your Spotify app.";
  if (status === 404) return "Spotify can't find this, or doesn't show it to apps.";
  if (status === 429) {
    const wait = +res.headers.get('retry-after'), when = wait > 5400 ? `${Math.ceil(wait / 3600)} hours` : wait > 90 ? `${Math.ceil(wait / 60)} minutes` : wait ? `${wait} seconds` : 'a few minutes';
    return data?.error?.reason === 'QUOTA_EXCEEDED' ? `You used all that Spotify allows for now. Try again in ${when}.` : `Too many requests. Wait ${when} and try again.`;
  }
  return status >= 500 ? 'Spotify is busy right now. Try again in a moment.' : 'Spotify could not do this. Try again.';
}
let who = null;
const profile = async () => who ??= await api('me');

// ---- screens ----
const show = id => { for (const s of $('music').querySelectorAll('.screen')) s.hidden = s.id !== id; };
function setup(note = '') {
  close(); show('m-setup');
  $('m-client').value = read().clientId || ''; $('m-back-link').textContent = BACK; $('m-setup-note').textContent = note;
  $('m-wait').hidden = !read().pending;
  if (note) $('m-setup-note').scrollIntoView({ block: 'center' });
}
function waiting() { $('m-wait').hidden = false; $('m-paste').value = ''; $('m-wait-note').textContent = ''; }
async function take(link, note) {   // ends the login
  note.textContent = 'Connecting...';
  try { await finish(link); note.textContent = ''; $('m-paste').value = ''; start(); } catch (e) { note.textContent = said(e); }
}

const body = $('m-body');
let stack = [], turn = 0;   // the open pages; "turn" changes with each page, so that a late answer is not drawn on another one
function go(draw, title) { stack.push({ draw, title }); open(); }
function open() {
  const { draw, title } = stack.at(-1);
  turn++; close(); const first = stack.length < 2; $('m-title').textContent = first ? '' : title; $('m-title').dir = 'auto'; $('m-prev').hidden = first; $('m-avatar').hidden = $('m-search').hidden = !first;
  $('m-note').textContent = ''; body.replaceChildren(); show('m-main'); $('m-scroll').scrollTop = 0; draw(body);
}
const start = () => { stack = []; go(overview, 'Spotify'); };
$('m-prev').onclick = () => { stack.pop(); open(); };
function tell(text) { $('m-note').textContent = text; clearTimeout(tell.end); tell.end = setTimeout(() => { $('m-note').textContent = ''; }, 6000); }

function broken(box, e, retry) {
  if (e.ended) return;
  const p = el('div', { className: 'm-error', role: 'alert' }, el('p', { textContent: said(e) }), button('Try again', 'again', () => { p.remove(); retry(); }, 'm-plain'));
  box.append(p);
}
const loading = () => el('p', { className: 'm-soft', role: 'status', textContent: 'Loading...' });
// A list that grows with "Load more". load(at) gives { items, next }
function list(box, load, row, empty) {
  const rows = el('div', { className: 'm-rows' }), foot = el('div'), mine = turn; let at = null, count = 0;
  const more = async () => {
    const wait = loading(); foot.replaceChildren(wait);
    try {
      const { items, next } = await load(at); if (mine !== turn || !box.isConnected) return;
      at = next; count += items.length; rows.append(...items.map((x, i) => row(x, count - items.length + i))); foot.replaceChildren();
      if (next != null) foot.append(button('Load more', 'list', more, 'm-plain')); else if (!count) foot.append(el('p', { className: 'm-soft', textContent: empty }));
    } catch (e) { foot.replaceChildren(); if (mine === turn) broken(foot, e, more); }
  };
  box.append(rows, foot); more();
}
const pages = (path, query = {}, pick = d => d, size = PAGE) => async at => {
  const d = pick(await api(path, { ...query, limit: size, offset: at || 0 }));
  return { items: (d?.items || []).filter(Boolean), next: d?.next ? (at || 0) + size : null };
};
// One choice out of a few, such as the period
function choice(options, now, pick) {
  const bar = el('div', { className: 'chips m-choice', role: 'group' });
  bar.append(...Object.entries(options).map(([id, text]) => el('button', { type: 'button', textContent: text, ariaPressed: String(id === now), onclick: e => {
    for (const b of bar.children) b.ariaPressed = String(b === e.currentTarget); pick(id);
  } })));
  return bar;
}
function cover(images, name) {
  const url = (images || []).filter(i => /^https:\/\/([\w-]+\.)*(scdn\.co|spotifycdn\.com)\//.test(i.url)).sort((a, b) => (a.width || 999) - (b.width || 999)).find(i => (i.width || 999) >= 150)?.url || images?.[0]?.url;
  const box = el('span', { className: 'm-cover' }, icon(name));
  if (url) { const img = el('img', { alt: '', loading: 'lazy', src: url }); img.onerror = () => img.remove(); box.append(img); }
  return box;
}
// Plays a song, album, artist or playlist on the device where Spotify is open. It changes nothing in his account
const NOBODY = 'No active device. Open Spotify, play a song, then try again.';
async function hear(x, button) {
  button.disabled = true;
  try { await api('me/player/play', {}, { method: 'PUT', body: x.uri.startsWith('spotify:track:') ? { uris: [x.uri] } : { context_uri: x.uri } }); tell(`Playing "${x.name}".`); setTimeout(() => look(), 900); }
  catch (e) { tell(e.status === 404 ? NOBODY : said(e)); }
  button.disabled = false;
}
// A row: the picture and names open Spotify (or a page here), "More" shows what can be done, and the round button plays
function row(images, name, title, line, open, more, x) {
  const inside = [cover(images, name), el('span', { className: 'm-words' }, words('b', title), line && words('small', line))];
  const main = typeof open === 'function' ? el('button', { type: 'button', className: 'm-open', onclick: open }, ...inside)
    : open ? el('a', { className: 'm-open', href: open, target: '_blank', rel: 'noopener noreferrer' }, ...inside) : el('div', { className: 'm-open' }, ...inside);
  return el('div', { className: 'm-row' }, main, more && el('button', { type: 'button', className: 'm-more', ariaLabel: 'More for ' + title, onclick: more }, icon('dots'), el('span', { textContent: 'More' })),
    /^spotify:(track|album|artist|playlist):/.test(x?.uri) && el('button', { type: 'button', className: 'm-hear', ariaLabel: 'Play ' + title, onclick: e => hear(x, e.currentTarget) }, icon('play')));
}
const songRow = (t, extra) => row(t.album?.images || t.images, 'music', t.name, [t.explicit === true && 'Explicit', names(t) || t.show?.name, t.duration_ms && time(t.duration_ms), extra].filter(Boolean).join(' · '), page(t), t.uri?.startsWith('spotify:track:') && (() => songSheet(t)), t);
const artistRow = a => row(a.images, 'you', a.name, '', page(a), () => artistSheet(a), a);
const albumRow = a => row(a.images, 'album', a.name, [names(a), a.release_date?.slice(0, 4), a.total_tracks && (a.total_tracks === 1 ? '1 song' : `${a.total_tracks} songs`)].filter(Boolean).join(' · '), page(a), null, a);
const size = p => (p.items || p.tracks)?.total;
const playlistRow = p => row(p.images, 'list', p.name || 'Playlist', [size(p) != null && (size(p) === 1 ? '1 song' : `${size(p)} songs`), p.owner?.display_name && 'by ' + p.owner.display_name].filter(Boolean).join(' · '), () => go(box => songs(box, p), p.name || 'Playlist'), null, p);

// ---- the first page ----
const liked = box => list(box, pages('me/tracks'), x => x.track ? songRow(x.track) : '', 'You have no liked songs yet.');
// Spotify has favorites for three periods only. Each chip says what it really shows; "week" is counted here from the last plays
const RANGES = {
  all: ['All', 'long_term', "Favorites: about 1 year, the longest that Spotify gives."],
  half: ['6 Months', 'medium_term', 'Favorites: about the last 6 months.'],
  year: ['This Year', 'long_term', 'Favorites: about the last 12 months. Spotify has no calendar year, this is the closest.'],
  month: ['Last 30 Days', 'short_term', 'Favorites: about the last 4 weeks.'],
  week: ['Last 7 Days', '', 'Counted from your last plays. Spotify gives only the last 50.'] };
const DAY = 864e5, midnight = (d, back = 0) => new Date(d.getFullYear(), d.getMonth(), d.getDate() - back), short = d => d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
const span = (a, b) => short(a) === short(b) ? short(b) : `${short(a)} to ${short(b)}`;
const SINCE = { year: () => new Date(new Date().getFullYear(), 0, 1), month: () => new Date(Date.now() - 30 * DAY), week: () => new Date(Date.now() - 7 * DAY) };
const head = (name, text, more, open) => el('div', { className: 'bar-title' }, el('h3', {}, icon(name), el('span', { textContent: text })), more && el('button', { type: 'button', textContent: more, ariaLabel: `${more}: ${text}`, onclick: open }));
const panel = (...kids) => el('section', { className: 'm-card' }, ...kids), quiet = text => el('p', { className: 'm-soft', textContent: text });

function overview(box) {
  const here = stack.at(-1), mine = turn, trouble = el('div'), rest = el('div'); here.range ??= 'all';
  box.append(el('h1', { className: 'big', id: 'm-hi', textContent: 'Your Music Statistics' }), el('p', { className: 'm-soft', id: 'm-sub', textContent: 'Discover insights about your listening habits' }), trouble, rest);
  const load = async () => {   // the rest waits for the profile, so that one problem is said only once
    const wait = loading(); rest.replaceChildren(wait);
    try { const u = await profile(); $('m-avatar').replaceChildren(cover(u.images, 'you')); } catch (e) { rest.replaceChildren(shelf()); if (mine === turn) broken(trouble, e, load); return; }
    if (mine === turn) statistics(rest, here, mine);
  };
  if (who) $('m-avatar').replaceChildren(cover(who.images, 'you'));
  load();
}
// Everything that was here before, one tap away
function shelf() {
  const tile = (name, text, draw, title = text) => button(text, name, () => go(draw, title));
  return el('div', {}, words('h3', 'Your music'), el('div', { className: 'm-tiles' },
    tile('heart', 'Favorite songs', b => top(b, 'tracks')), tile('you', 'Favorite artists', b => top(b, 'artists')),
    tile('chart', 'My music type', type), tile('pulse', 'Listening overview', listening, 'Listening'), tile('list', 'My playlists', playlists),
    tile('music', 'Liked songs', liked),
    tile('album', 'Saved albums', b => list(b, pages('me/albums'), x => x.album ? albumRow(x.album) : '', 'You have no saved albums yet.')),
    tile('clock', 'Recently played', played),
    tile('follow', 'Followed artists', b => list(b, followed, artistRow, "You don't follow any artists yet.")),
    tile('find', 'Search', search)), el('p', { className: 'm-soft m-from', textContent: 'Music data and pictures come from Spotify. It gives apps no total hours, no number of streams and no growth, so they are not shown.' }));
}
const played = b => list(b, recent, x => x.track ? songRow(x.track, ago(x.played_at)) : '', 'Nothing here yet.');
function statistics(box, here, mine) {
  const spots = Object.fromEntries(['numbers', 'activity', 'donut', 'artists', 'songs'].map(k => [k, el('div')])), about = quiet(''), now = el('section', { className: 'hero', ariaLabel: 'Now playing' }, el('div', {}, loading())), some = el('div');
  let asked = 0, last = null;
  const plays = () => last ??= api('me/player/recently-played', { limit: 50 }).then(d => (d?.items || []).filter(x => x?.track && !isNaN(new Date(x.played_at))).map(x => ({ track: x.track, at: new Date(x.played_at) })).sort((a, b) => a.at - b.at), e => { last = null; throw e; });
  const fill = async (name, work) => {   // each part loads alone, so that one can fail without the others
    const id = asked, ok = () => mine === turn && (id === asked || name === 'activity'); spots[name].replaceChildren(panel(loading()));
    try { const made = await work(); if (ok()) spots[name].replaceChildren(made); } catch (e) { if (ok()) { spots[name].replaceChildren(); broken(spots[name], e, () => fill(name, work)); } }
  };
  const draw = range => {
    here.range = range; asked++; const [, period, text] = RANGES[range], week = range === 'week'; about.textContent = text;
    const songs = () => api('me/top/tracks', { time_range: period, limit: 50 }).then(d => d.items.filter(Boolean)), artists = () => api('me/top/artists', { time_range: period, limit: 50 }).then(d => d.items.filter(Boolean));
    const inWeek = async () => { const from = SINCE.week(); return (await plays()).filter(p => p.at >= from); };
    fill('numbers', async () => numbers(await plays(), range));
    fill('donut', async () => week ? donut((await inWeek()).map(p => p.track), [], 'plays of the last 7 days') : donut(await songs(), await artists(), 'favorite songs'));
    fill('artists', async () => faces(week ? await weekArtists(await inWeek()) : (await artists()).slice(0, 5).map(a => [a]), () => week ? go(listening, 'Listening') : go(b => top(b, 'artists', period), 'Favorite artists'), week));
    fill('songs', async () => {
      const rows = week ? tally(await inWeek(), p => p.track.uri, p => p.track).slice(0, 5).map(([t, n]) => songRow(t, many(n, 'play'))) : (await songs()).slice(0, 5).map(t => songRow(t));
      return panel(head('music', 'Your Top Tracks', 'See all', () => week ? go(played, 'Recently played') : go(b => top(b, 'tracks', period), 'Favorite songs')), ...(rows.length ? rows : [quiet(week ? 'No songs played in the last 7 days.' : 'Spotify has nothing for this period yet. Listen more and come back.')]));
    });
  };
  box.replaceChildren(choice(Object.fromEntries(Object.entries(RANGES).map(([id, r]) => [id, r[0]])), here.range, draw), about, spots.numbers, spots.activity, spots.donut, spots.artists, spots.songs, now, some, shelf());
  about.id = 'm-about'; fill('activity', async () => activity(await plays())); draw(here.range); playing(now, mine); few(some, mine);
}
function tally(list, key, pick) {   // [thing, how many], the biggest first
  const n = new Map(); for (const x of list) { const k = key(x); if (!k) continue; const old = n.get(k); if (old) old[1]++; else n.set(k, [pick(x), 1]); }
  return [...n.values()].sort((a, b) => b[1] - a[1]);
}
async function weekArtists(list) {   // the last plays have only names, so the photos are asked one by one
  const best = tally(list, p => p.track.artists?.[0]?.id, p => p.track.artists[0]).slice(0, 5);
  return Promise.all(best.map(async ([a, n]) => [await api('artists/' + encodeURIComponent(a.id)).catch(() => a), n]));
}
// The big card: only what can be counted from the last plays
function numbers(all, range) {
  const from = SINCE[range]?.(), list = from ? all.filter(p => p.at >= from) : all, minutes = list.reduce((n, p) => n + (p.track.duration_ms || 0), 0) / 60000;
  const one = (name, value, text) => el('div', {}, el('span', { className: 'm-badge' }, icon(name)), el('b', { textContent: value }), el('small', { textContent: text }));
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); svg.setAttribute('viewBox', '0 0 120 50'); svg.setAttribute('class', 'm-wave'); svg.setAttribute('aria-hidden', 'true');
  const wave = document.createElementNS('http://www.w3.org/2000/svg', 'path'); wave.setAttribute('d', 'M0 50C14 50 14 36 30 36S44 40 52 24 72 22 80 20 92 4 102 4 114 12 120 14V50Z'); svg.append(wave);
  const where = { year: 'since 1 January', month: 'in the last 30 days', week: 'in the last 7 days' }[range];
  const about = !list.length ? `No plays ${where || 'yet'}.` : list.length === all.length ? `Your last ${many(list.length, 'play')}, ${span(list[0].at, list.at(-1).at)}.` : `Your ${many(list.length, 'play')} ${where}.`;
  return el('section', { className: 'm-stats' }, el('div', { className: 'm-three' }, one('clock', minutes < 60 ? `${Math.round(minutes)} min` : `${(minutes / 60).toFixed(1)} hrs`, 'Music time (est.)'), one('music', new Set(list.map(p => p.track.uri)).size.toLocaleString('en'), 'Different songs'), one('star', new Set(list.flatMap(p => p.track.artists?.map(a => a.id || a.name) || [])).size.toLocaleString('en'), 'Different artists')),
    el('p', {}, el('b', { textContent: about }), list.length > 0 && ' Time is estimated as if each song played to the end.'), svg);
}
// Plays for each of the last 7 days. With 50 plays the days before the first one are unknown, so they get no point
function activity(all) {
  const top = head('chart', 'Listening Activity', 'See more', () => go(listening, 'Listening')), today = new Date(), days = Array.from({ length: 7 }, (_, i) => midnight(today, 6 - i));
  const first = all.length >= 50 ? +midnight(all[0].at) : 0, rows = days.map(d => [d.toLocaleDateString('en-GB', { weekday: 'short' }), +d < first ? null : all.filter(p => +midnight(p.at) === +d).length]);
  const known = rows.filter(r => r[1] != null), most = Math.max(0, ...known.map(r => r[1]));
  if (!most) return panel(top, quiet(all.length ? `No plays in the last 7 days. Your last one was on ${short(all.at(-1).at)}.` : 'No plays yet. Listen to some music and come back.'));
  const step = [1, 2, 5, 10, 20, 50].find(n => most / n <= 3) || 100, high = Math.ceil(most / step) * step, x = i => (i + .5) / 7 * 100, y = n => 100 - n / high * 100, points = rows.map((r, i) => r[1] == null ? null : [x(i), y(r[1])]).filter(Boolean), peak = rows.findIndex(r => r[1] === most);
  const make = (tag, props) => { const e = document.createElementNS('http://www.w3.org/2000/svg', tag); for (const k in props) e.setAttribute(k, props[k]); return e; }, svg = make('svg', { viewBox: '0 0 100 100', preserveAspectRatio: 'none', 'aria-hidden': 'true' });
  const line = points.slice(1).reduce((d, [a, b], i) => { const [c, e] = points[i], m = (a + c) / 2; return `${d}C${m} ${e} ${m} ${b} ${a} ${b}`; }, `M${points[0]}`);
  svg.append(make('path', { class: 'm-area', d: `${line}L${points.at(-1)[0]} 100L${points[0][0]} 100Z` }), make('path', { class: 'm-curve', d: line }));
  const plot = el('div', { className: 'm-plot' }, svg); for (let n = 0; n <= high; n += step) { const l = el('i', { className: 'm-grid' }); l.style.top = y(n) + '%'; l.append(el('span', { textContent: n })); plot.append(l); }
  const drop = el('i', { className: 'm-drop' }); drop.style.left = x(peak) + '%'; drop.style.top = y(most) + '%'; plot.append(drop);
  for (const [a, b] of points) { const dot = el('i', { className: 'm-dot' }); dot.style.left = a + '%'; dot.style.top = b + '%'; plot.append(dot); }
  const tip = el('b', { className: 'm-tip', textContent: many(most, 'play') }); tip.style.left = Math.min(88, Math.max(12, x(peak))) + '%'; tip.style.top = y(most) + '%'; plot.append(tip);
  const chart = el('div', { className: 'm-line', role: 'img', ariaLabel: 'Plays for each day. ' + rows.map(([d, n]) => `${d}: ${n ?? 'unknown'}`).join(', ') }, plot, el('div', { className: 'm-days' }, ...rows.map(([d, n]) => el('span', {}, d, el('b', { textContent: n ?? '–' })))));
  return panel(top, chart, quiet(`Plays per day, last 7 days.${known.length < 7 ? ` Spotify gives only the last 50 plays, so days before ${short(all[0].at)} are unknown.` : ''}`));
}
// Genres when Spotify gives them; if not, the years of the songs, which are always real
function donut(songs, artists, what) {
  const genres = artists.flatMap(a => a.genres || []), years = songs.map(t => t.album?.release_date?.slice(0, 4)).filter(y => /^[12]\d{3}$/.test(y)), values = genres.length ? genres : years;
  const top = head('pie', genres.length ? 'Music Genres' : 'Music Years', 'See more', () => go(type, 'My music type'));
  if (!values.length) return panel(top, quiet('Nothing to draw for this period yet.'));
  const all = count(values), parts = all.slice(0, all.length === 4 ? 4 : 3).map(([name, n]) => [name, n]), others = values.length - parts.reduce((n, p) => n + p[1], 0); if (others) parts.push(['Other', others]);
  const percent = n => { const p = n / values.length * 100; return p < 1 ? '<1%' : Math.round(p) + '%'; }, colors = parts.map(([name], i) => name === 'Other' ? 'var(--d-other)' : `var(--d-${i})`);
  let at = 0; const ring = el('div', { className: 'm-ring' }, el('div', {}, el('b', { textContent: percent(parts[0][1]) }), el('span', { textContent: parts[0][0] })));
  ring.style.background = `conic-gradient(${parts.map(([, n], i) => { const from = at; at += n / values.length * 100; return `${colors[i]} ${from}% ${at}%`; }).join(',')})`;
  return panel(top, el('div', { className: 'm-donut' }, ring, el('ul', {}, ...parts.map(([name, n], i) => { const dot = el('i'); dot.style.background = colors[i]; return el('li', {}, dot, words('span', name), el('b', { textContent: percent(n) })); }))),
    quiet(genres.length ? 'Counted from your favorite artists.' : `When your ${what === 'favorite songs' ? many(years.length, 'favorite song') : many(years.length, 'play') + ' of the last 7 days'} came out. Spotify gave no genres.`));
}
function faces(list, all, week) {
  return panel(head('crown', 'Top Artists', 'See all', all), list.length ? el('div', { className: 'm-faces' }, ...list.map(([a, n], i) => el('button', { type: 'button', ariaLabel: `${i + 1}. ${a.name}${n ? ', ' + many(n, 'play') : ''}`, onclick: () => artistSheet(a) }, cover(a.images, 'you'), el('i', { textContent: i + 1 }), words('b', a.name), n && el('small', { textContent: many(n, 'play') })))) : quiet(week ? 'No artists played in the last 7 days.' : 'Spotify has nothing for this period yet. Listen more and come back.'));
}
// The first playlists, on the first page
async function few(box, mine) {
  try {
    const { items } = await pages('me/playlists')(0); if (mine !== turn || !items.length) return;
    box.replaceChildren(el('div', { className: 'bar-title' }, words('h3', 'Your playlists'), el('button', { type: 'button', textContent: 'See all', onclick: () => go(playlists, 'My playlists') })), ...items.slice(0, 3).map(playlistRow));
  } catch (e) { box.replaceChildren(); if (mine === turn) broken(box, e, () => few(box, mine)); }
}
$('m-search').onclick = () => go(search, 'Search');
const recent = async at => { const d = await api('me/player/recently-played', { limit: PAGE, ...(at && { before: at }) }); return { items: d?.items || [], next: d?.next && d.cursors?.before || null }; };
const followed = async at => { const { artists } = await api('me/following', { type: 'artist', limit: PAGE, ...(at && { after: at }) }); return { items: artists.items.filter(Boolean), next: artists.next && artists.cursors?.after || null }; };
function ago(when) {
  const m = Math.max(0, Math.round((Date.now() - new Date(when)) / 60000));
  return m < 1 ? 'now' : m < 60 ? `${m} min ago` : m < 1440 ? `${Math.floor(m / 60)} h ago` : new Date(when).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
}
// What plays now, on any device. The buttons need Premium and an open Spotify app.
let watch = 0, look = () => {};   // look() asks again what plays, if the first page is still open
async function playing(box, mine) {
  clearTimeout(watch);
  const note = el('p', { role: 'status' }), again = look = () => { if (mine === turn) playing(box, mine); };
  const refresh = kind => button('Refresh', 'again', again, kind), inside = (...kids) => box.replaceChildren(el('div', {}, ...kids));
  let d;
  try { d = await api('me/player/currently-playing', { additional_types: 'episode' }); }
  catch (e) { if (mine !== turn) return; inside(words('h3', 'Now playing')); broken(box.firstChild, e, again); return; }
  if (mine !== turn) return;
  if (!d?.item) inside(words('h3', d?.currently_playing_type === 'ad' ? 'An ad is playing' : 'Nothing is playing'), el('p', { textContent: 'Open Spotify and play a song, then press the round button.' }), el('div', { className: 'acts m-play' }, refresh('go')));
  else {
    const t = d.item, act = (text, name, method, path, kind) => button(text, name, async () => {
      for (const x of bar.children) x.disabled = true; note.textContent = '';
      try { await api('me/player/' + path, {}, { method }); setTimeout(again, 900); }
      catch (e) { note.textContent = e.status === 404 ? NOBODY : said(e); for (const x of bar.children) x.disabled = false; }
    }, kind);
    const bar = el('div', { className: 'acts m-play' }, d.is_playing ? act('Pause', 'pause', 'PUT', 'pause', 'go') : act('Play', 'play', 'PUT', 'play', 'go'), act('Next', 'next', 'POST', 'next'), refresh(''),
      t.uri?.startsWith('spotify:track:') && button('More', 'dots', () => songSheet(t)));
    const open = (...kids) => page(t) ? el('a', { href: page(t), target: '_blank', rel: 'noopener noreferrer' }, ...kids) : el('span', {}, ...kids);
    inside(el('small', { textContent: d.is_playing ? 'Now playing' : 'Paused' }), el('h3', { dir: 'auto' }, open(t.name)), words('p', [t.explicit === true && 'Explicit', names(t) || t.show?.name].filter(Boolean).join(' · '), 'm-by'), bar, note);
    box.append(open(cover(t.album?.images || t.images, 'music')));
    box.lastChild.ariaLabel = 'Open in Spotify'; box.lastChild.className = 'm-now';
  }
  if (!$('music').hidden && !document.hidden) watch = setTimeout(() => { if (!$('music').hidden && !document.hidden) again(); }, 30000);
}

// ---- favorites, music type and diagrams ----
function top(box, kind, first = 'short_term') {
  const chart = el('div'), rows = el('div');
  const draw = period => {
    turn++; chart.replaceChildren(); rows.replaceChildren();
    const load = pages('me/top/' + kind, { time_range: period });
    list(rows, kind === 'tracks' ? load : async at => {
      const mine = turn, got = await load(at);
      if (!at && mine === turn && got.items.length) chart.replaceChildren(ranks(got.items.slice(0, 8), PERIODS[period]));
      return got;
    }, kind === 'tracks' ? t => songRow(t) : artistRow, 'Spotify has nothing for this period yet. Listen more and come back.');
  };
  box.append(choice(PERIODS, first, draw), chart, rows); draw(first);
}
function count(values) {   // [name, how many, percent], the biggest first
  const n = new Map(); for (const v of values) n.set(v, (n.get(v) || 0) + 1);
  return [...n].sort((a, b) => b[1] - a[1]).map(([name, many]) => [name, many, Math.round(many / values.length * 100)]);
}
const many = (n, one) => `${n} ${one}${n === 1 ? '' : 's'}`;
const card = (title, about, ...kids) => el('section', { className: 'm-card' }, words('h3', title), about && el('p', { className: 'm-soft', textContent: about }), ...kids);
// Lying bars. rows: [name, size, the text at the end]. The longest bar is the biggest size
function bars(rows) {
  const most = Math.max(...rows.map(r => r[1]), 1);
  return rows.map(([name, value, text]) => {
    const line = el('i'); line.style.width = value ? Math.max(value / most * 100, 1.5) + '%' : 0;
    return el('div', { className: 'm-bar' }, el('p', {}, words('b', name), el('span', { textContent: text })), el('div', { ariaHidden: 'true' }, line));
  });
}
// Standing bars, for time. rows: [name, size, a second line under the number]
function columns(rows) {
  const most = Math.max(...rows.map(r => r[1]), 1), box = el('div', { className: 'm-cols', role: 'img', ariaLabel: rows.map(([name, value, text]) => `${name}: ${value}${text ? ` (${text})` : ''}`).join(', ') });
  box.append(...rows.map(([name, value, text]) => {
    const line = el('i'); line.style.height = value ? Math.max(value / most * 120, 3) + 'px' : 0;
    return el('div', {}, el('div', {}, el('b', { textContent: value }), text && el('small', { textContent: text }), line), el('small', { textContent: name }));
  }));
  return box;
}
// Spotify gives only the order of the favorite artists, so the bars show the place and nothing more
const ranks = (artists, period) => card('Your top artists', `${period}. A longer bar is a higher place. Spotify gives the order, not the number of plays.`,
  ...bars(artists.map((a, i) => [a.name, artists.length - i, '#' + (i + 1)])));
function decades(years) {   // from the oldest to the newest, also those with no song
  const all = years.map(y => +y.slice(0, 3) * 10), rows = [];
  for (let d = Math.min(...all); d <= Math.max(...all); d += 10) { const n = all.filter(x => x === d).length; rows.push([d + 's', n, Math.round(n / all.length * 100) + '%']); }
  return rows.length > 5 ? bars(rows.filter(r => r[1]).map(([name, n, percent]) => [name, n, `${many(n, 'song')} · ${percent}`])) : [columns(rows)];
}
function type(box) {
  const rows = el('div'), draw = async period => {
    const mine = ++turn; rows.replaceChildren(loading());
    try {
      const [songs, artists, follows] = await Promise.all([api('me/top/tracks', { time_range: period, limit: 50 }), api('me/top/artists', { time_range: period, limit: 50 }), api('me/following', { type: 'artist', limit: 50 })]);
      if (mine !== turn) return;
      const all = new Map([...artists.items, ...follows.artists.items].filter(Boolean).map(a => [a.id, a])), genres = [...all.values()].flatMap(a => a.genres || []);
      const list = songs.items.filter(Boolean), years = list.map(t => t.album?.release_date).filter(y => /^[12]\d{3}/.test(y)), by = list.flatMap(t => t.artists?.[0]?.name || []), again = count(by).filter(a => a[1] > 1).slice(0, 6);
      const when = PERIODS[period];
      rows.replaceChildren(
        list.length ? card('Years of your music', years.length ? `${when}. When your ${many(years.length, 'favorite song')} came out.` : 'Spotify gives no years for these songs.', ...(years.length ? decades(years) : []))
          : card('Nothing to draw yet', 'Spotify has no favorite songs for this period. Listen more and come back.'),
        ...(by.length ? [card('Artists you repeat', again.length ? `${when}. How many of your ${many(by.length, 'favorite song')} are by the same artist.` : `${when}. No artist repeats in your ${many(by.length, 'favorite song')}.`, ...bars(again.map(([name, n, percent]) => [name, n, `${many(n, 'song')} · ${percent}%`])))] : []),
        genres.length ? card('Genres', 'Counted from your favorite and followed artists.', ...bars(count(genres).slice(0, 8).map(([name, n, percent]) => [name, n, percent + '%'])))
          : card('Genres', "Spotify stopped giving genres (rap, pop...) to personal apps in 2026, so I can't show them. I don't guess."));
    } catch (e) { rows.replaceChildren(); if (mine === turn) broken(rows, e, () => draw(period)); }
  };
  box.append(choice(PERIODS, 'medium_term', draw), rows); draw('medium_term');
}
// Two parts that load alone, so that one can fail without the other
function listening(box) {
  const mine = turn, part = work => {
    const spot = el('div'), load = async () => {
      spot.replaceChildren(loading());
      try { const cards = await work(); if (mine === turn) spot.replaceChildren(...cards); } catch (e) { spot.replaceChildren(); if (mine === turn) broken(spot, e, load); }
    };
    box.append(spot); load();
  };
  part(async () => {
    const plays = ((await api('me/player/recently-played', { limit: 50 }))?.items || []).map(x => new Date(x.played_at)).filter(d => !isNaN(d)).sort((a, b) => a - b);   // 50 is the most that Spotify gives
    if (!plays.length) return [card('When you listen', 'Spotify has no recently played songs yet. Listen to some music and come back.')];
    const day = midnight, last = plays.at(-1), days = [];
    for (let i = 6; i >= 0; i--) { const d = day(last, i); if (days.length || +d >= +day(plays[0])) days.push([d.toLocaleDateString('en-GB', { weekday: 'short' }), plays.filter(p => +day(p) === +d).length]); }
    const shown = days.reduce((n, d) => n + d[1], 0), from = day(last, days.length - 1), hours = [0, 6, 12, 18].map(h => [`${h}–${h + 6} h`, plays.filter(p => Math.floor(p.getHours() / 6) * 6 === h).length]);
    return [card('Songs by day', `Your last ${many(shown, 'played song')}, ${span(from, last)}. Spotify gives only the last 50.`, columns(days)),
      card('Songs by time of day', `Your last ${many(plays.length, 'played song')}, ${span(plays[0], last)}.`, columns(hours))];
  });
  part(async () => {
    const first = { limit: PAGE, offset: 0 };   // the same calls as the first page of each list
    const [lists, liked, albums, follows] = await Promise.all([api('me/playlists', first), api('me/tracks', first), api('me/albums', first), api('me/following', { type: 'artist', limit: PAGE })]);
    const rows = [['Liked songs', liked?.total], ['Playlists', lists?.total], ['Saved albums', albums?.total], ['Followed artists', follows?.artists?.total]].filter(r => Number.isFinite(r[1])).map(([name, n]) => [name, n, n.toLocaleString('en')]);
    return [rows.some(r => r[1]) ? card('Your library', 'How many you have now.', ...bars(rows)) : card('Your library', 'Nothing saved yet. Like a song or make a playlist and come back.')];
  });
}

// ---- playlists and search ----
function playlists(box) { box.append(button('New playlist', 'new', () => newPlaylist(), 'm-main')); list(box, pages('me/playlists'), playlistRow, 'You have no playlists yet.'); }
function songs(box, p) {
  if (page(p)) box.append(el('a', { className: 'm-plain m-link', href: page(p), target: '_blank', rel: 'noopener noreferrer' }, icon('go'), el('span', { textContent: 'Open in Spotify' })));
  const load = pages(`playlists/${encodeURIComponent(p.id)}/items`, { additional_types: 'track,episode' });
  list(box, async at => {
    try { return await load(at); }
    catch (e) { if ([403, 404].includes(e.status)) throw new Trouble("Spotify doesn't show the songs of this playlist to apps. Open it in Spotify."); throw e; }
  }, x => { const t = x.item || typeof x.track === 'object' && x.track; return t ? songRow(t) : ''; }, 'This playlist is empty.');
}
function search(box) {
  const KINDS = { track: ['Songs', t => songRow(t)], artist: ['Artists', artistRow], album: ['Albums', albumRow], playlist: ['Playlists', playlistRow] };
  const here = stack.at(-1); here.q ??= ''; here.kind ??= 'track';
  const field = el('input', { type: 'search', placeholder: 'Song, artist...', ariaLabel: 'Search Spotify', value: here.q, enterKeyHint: 'search', maxLength: 200, dir: 'auto' }), rows = el('div');
  const find = () => { turn++; rows.replaceChildren(); if (here.q) list(rows, pages('search', { q: here.q, type: here.kind }, d => d?.[here.kind + 's'], 10), KINDS[here.kind][1], 'Nothing found.'); };   // 10 is the most that Spotify gives
  box.append(el('form', { className: 'm-find', onsubmit: e => { e.preventDefault(); here.q = field.value.trim(); field.blur(); find(); } }, field, el('button', { className: 'm-go' }, icon('find'), el('span', { textContent: 'Search' }))),
    choice(Object.fromEntries(Object.entries(KINDS).map(([k, v]) => [k, v[0]])), here.kind, k => { here.kind = k; here.q = field.value.trim(); find(); }), rows);
  find();
}

// ---- what changes his account: always asked first ----
const sheet = $('m-sheet');
function close() { if (sheet.open) sheet.close(); }
function pop(title, ...kids) { sheet.replaceChildren(el('div', { className: 'm-top' }, words('h3', title), button('Close', 'close', close, 'm-icon')), ...kids); if (!sheet.open) sheet.showModal(); sheet.scrollTop = 0; }
sheet.onclick = e => { if (e.target === sheet) close(); };
function confirm(title, text, yes, name, work, done) {
  const note = el('p', { className: 'm-error-text', role: 'alert' }), ok = button(yes, name, async () => {
    ok.disabled = no.disabled = true; note.textContent = '';
    try { await work(); close(); tell(done); }
    catch (e) { note.textContent = said(e); ok.disabled = no.disabled = false; }
  }, 'm-main'), no = button('No', 'close', close, 'm-plain');
  pop(title, words('p', text), note, el('div', { className: 'm-two' }, no, ok));
}
// Looks if the song is liked or the artist followed, then offers the other
async function toggle(box, uri, texts) {
  const wait = loading(); box.append(wait);
  try {
    const [on] = await api('me/library/contains', { uris: uri }); if (!wait.isConnected) return;
    const t = texts[on ? 1 : 0];
    wait.replaceWith(button(t.yes, t.icon, () => confirm(t.yes + '?', t.ask, 'Yes', 'check', () => api('me/library', { uris: uri }, { method: on ? 'DELETE' : 'PUT' }), t.done), 'm-plain'));
  } catch (e) { if (wait.isConnected) wait.replaceWith(el('p', { className: 'm-error-text', role: 'alert', textContent: said(e) })); }
}
const link = x => el('a', { className: 'm-plain m-link', href: page(x), target: '_blank', rel: 'noopener noreferrer' }, icon('go'), el('span', { textContent: 'Open in Spotify' }));
function songSheet(t) {
  const like = el('div');
  pop(t.name, words('p', names(t), 'm-soft'), like, button('Add to a playlist', 'new', () => choose(t), 'm-plain'), link(t));
  toggle(like, t.uri, [{ yes: 'Like this song', icon: 'heart', ask: `"${t.name}" will be added to Liked Songs in your Spotify account.`, done: 'Liked.' },
    { yes: 'Unlike this song', icon: 'heart', ask: `"${t.name}" will be taken out of Liked Songs in your Spotify account.`, done: 'Unliked.' }]);
}
function artistSheet(a) {
  const follow = el('div'); pop(a.name, follow, link(a));
  toggle(follow, a.uri, [{ yes: 'Follow this artist', icon: 'follow', ask: `Your Spotify account will follow ${a.name}.`, done: 'Followed.' },
    { yes: 'Unfollow this artist', icon: 'follow', ask: `Your Spotify account will stop following ${a.name}.`, done: 'Unfollowed.' }]);
}
function choose(t) {
  const box = el('div'); pop('Add to which playlist?', button('New playlist', 'new', () => newPlaylist(t), 'm-plain'), box);
  const load = pages('me/playlists');
  list(box, async at => { const { id } = await profile(), d = await load(at); return { ...d, items: d.items.filter(p => p.owner?.id === id || p.collaborative) }; },   // only the ones he can change
    p => row(p.images, 'list', p.name, '', () => addTo(p, t)), 'You have no playlist of your own yet.');
}
const put = (p, t) => api(`playlists/${encodeURIComponent(p.id)}/items`, {}, { method: 'POST', body: { uris: [t.uri] } });
const addTo = (p, t) => confirm('Add this song?', `"${t.name}" will be added to your playlist "${p.name}". If it is already there, it will be there twice.`, 'Yes, add it', 'check', () => put(p, t), 'Added.');
function newPlaylist(t) {
  const field = el('input', { ariaLabel: 'Name of the playlist', placeholder: 'Name', maxLength: 100, dir: 'auto' }), next = el('button', { className: 'm-main' }, icon('go'), el('span', { textContent: 'Next' }));
  let made = null;   // if adding the song fails, "Yes" tries only that part again
  pop('New playlist', el('form', { onsubmit: e => {
    e.preventDefault(); const name = field.value.trim(); if (!name) return;
    confirm('Create this playlist?', `A private playlist "${name}" will be made in your Spotify account${t ? `, with "${t.name}" in it` : ''}.`, 'Yes, create it', 'check', async () => {
      made ??= await api('me/playlists', {}, { method: 'POST', body: { name, public: false } });
      if (t) try { await put(made, t); } catch (e) { throw new Trouble('The playlist is made, but the song was not added. ' + said(e) + ' Press Yes to add it.'); }
      if (stack.at(-1).title === 'My playlists') open();
    }, 'Playlist created.');
  } }, field, next));
  field.focus();
}

// ---- account ----
function account(box) {
  const name = words('p', '', 'lead'); name.id = 'm-who'; box.append(name);
  profile().then(u => { name.textContent = u.display_name || u.id || ''; }, () => {});
  const off = button('Disconnect Spotify', 'close', () => confirm('Disconnect Spotify?', 'The connection is deleted from this phone. Your music, playlists and likes stay in Spotify.', 'Yes, disconnect', 'check', async () => { forget(); setup(); }, ''), 'm-plain m-red');
  box.append(el('p', { textContent: 'Your connection is saved only on this phone. It is sent only to Spotify, and it is never in Share or Export. Spotify asks you to connect again after 180 days.' }),
    el('p', { className: 'm-soft', textContent: 'Never put another website under y0ussef000.github.io: it could read this connection.' }), off,
    el('p', { className: 'm-soft' }, 'To remove the permission at Spotify too, open ', el('a', { href: 'https://www.spotify.com/account/apps/', target: '_blank', rel: 'noopener noreferrer', textContent: 'your Spotify apps' }), '.'));
}
$('m-account').onclick = () => { if (stack.at(-1).draw !== account) go(account, 'Account'); };
$('m-form').onsubmit = e => { e.preventDefault(); connect(); };
$('m-copy').onclick = () => navigator.clipboard.writeText(BACK).then(() => { $('m-copy').lastChild.textContent = 'Copied'; }, () => { $('m-copy').lastChild.textContent = 'Hold to copy'; });
$('m-paste-form').onsubmit = e => { e.preventDefault(); take($('m-paste').value.trim(), $('m-wait-note')); };

// ---- opening the card, and coming back from Spotify ----
window.openMusic = ({ first } = {}) => {   // first: back to the first page
  $('music').hidden = false;
  if (came) { const link = came; came = ''; if (!read().pending) return elsewhere(link); setup(); take(link, $('m-setup-note')); return; }
  if (!connected()) { if ($('m-setup').hidden) setup(); } else if (first || !stack.length) start(); else if (stack.length === 1) open();
};
window.leaveMusic = () => { close(); clearTimeout(watch); $('music').hidden = true; };
// The iPhone can come back in Safari instead of the Home Screen app. Safari has no part of this login, so he takes the link
// back by hand. The link alone is useless to others: the other half of the login stays in the app.
function elsewhere(link) {
  show('m-return'); $('m-link').textContent = link;
  $('m-link-copy').onclick = () => navigator.clipboard.writeText(link).then(() => { $('m-link-copy').lastChild.textContent = 'Copied'; }, () => { $('m-link-copy').lastChild.textContent = 'Hold the link to copy'; });
}
// The login page can also finish in a sheet over the app: look again when the app is back in front
document.addEventListener('visibilitychange', () => {
  if (document.hidden || $('music').hidden) return;
  if (!$('m-setup').hidden && connected()) start(); else if (stack.length === 1 && !$('m-main').hidden && !sheet.open) open();
});
let came = '';
if (/[?&](code|error)=/.test(location.search) && /[?&]state=/.test(location.search)) {
  came = location.href; history.replaceState(null, '', BACK);   // the code does not stay in the address
  window.firstCard = 'spotify'; addEventListener('DOMContentLoaded', () => $('start').click());
}
}
