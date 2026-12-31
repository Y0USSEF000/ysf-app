// Moving around the app: the Home dashboard, the page with all cards, the bottom bar and the menu.
// Each card is one part of the app, with its own files and its own saved data.
{
const $ = id => document.getElementById(id);

// To add a card: icon (a #i-... drawing in index.html), name, one short line, and the place in PLACES that it opens.
const CARDS = [
  { id: 'chat', icon: 'chat', name: 'AI Chat', line: 'Ask yssf anything' },
  { id: 'spotify', icon: 'music', name: 'Spotify Manager', line: 'Your songs and playlists' },
  { id: 'fiverr', icon: 'fiverr', name: 'Fiverr Manager', line: 'Your gig, day by day' },
  { id: 'chess', icon: 'chess', name: 'Chess Coach', line: 'Learn from your games' },
];
// Every place: the <main> it is in, and the button of the bottom bar that lights up
const PLACES = {
  home: { page: 'dash', open: () => window.openHome() },
  cards: { page: 'hub', bar: 'home', open: () => { $('hub-note').textContent = ''; } },
  chat: { page: 'app', bar: 'chats', open: more => window.openAgent({ screen: 'chat', ...more }) },
  chats: { page: 'app', open: () => window.openAgent({ screen: 'list' }) },
  settings: { page: 'app', open: more => window.openAgent({ screen: 'settings', ...more }) },
  fiverr: { page: 'fiverr', open: more => window.openFiverr(more) },
  chess: { page: 'coach', bar: 'home', open: () => window.openCoach() },
  spotify: { page: 'music', open: again => window.openMusic(again) },
};
const LEAVE = { app: () => window.leaveAgent(), music: () => window.leaveMusic() };   // these keep what is open and typed
let page = null;   // the open <main>

function light(name) { for (const b of $('nav').children) if (b.dataset.go === name) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current'); }
window.go = (to, more) => {
  const place = PLACES[to], again = page === place.page;
  $('menu').close();
  if (page && !again) { if (LEAVE[page]) LEAVE[page](); else $(page).hidden = true; }
  page = place.page; $(page).hidden = $('nav').hidden = false;
  light(place.bar || to);
  place.open(more ?? (to === 'spotify' && again ? { first: true } : undefined));
};
// AI Chat tells which of its screens is open, since its own buttons change it too
window.onScreen = id => { if (page !== 'app') return; if (/^(settings|wipe)$/.test(id)) light('settings'); else if (id !== 'share') light('chats'); };

function drawing(name) {
  const ns = 'http://www.w3.org/2000/svg', svg = document.createElementNS(ns, 'svg'), use = document.createElementNS(ns, 'use');
  svg.setAttribute('class', 'i'); svg.setAttribute('aria-hidden', 'true'); use.setAttribute('href', '#i-' + name); svg.append(use);
  return svg;
}
function draw({ id, icon, name, line }, onclick) {
  const button = document.createElement('button'), title = document.createElement('b'), text = document.createElement('span');
  button.type = 'button'; button.dataset.id = id; button.onclick = onclick;
  title.textContent = name; text.textContent = line;
  button.append(drawing(icon), title, text);
  return button;
}
const newConcept = () => { $('hub-note').textContent = 'Nothing to open here yet. Tell Bossa your idea, and it gets its own card.'; };
$('cards').append(...CARDS.map(card => draw(card, () => window.go(card.id))),
  draw({ id: 'new', icon: 'new', name: 'New concept', line: 'Coming soon. Tell Bossa your idea' }, newConcept));

// The end of the opening page
window.openHub = () => {
  const first = window.firstCard; window.firstCard = '';   // back from a login page
  window.go(first || 'home');
};
for (const b of document.querySelectorAll('.go-home')) b.onclick = () => window.go('home');
for (const b of document.querySelectorAll('[data-go]')) b.onclick = () => window.go(b.dataset.go);
$('menu-new').onclick = () => { window.go('cards'); newConcept(); };
$('open-menu').onclick = $('f-menu').onclick = () => $('menu').showModal();
$('close-menu').onclick = () => $('menu').close();
$('menu').onclick = e => { if (e.target === $('menu')) $('menu').close(); };
}
