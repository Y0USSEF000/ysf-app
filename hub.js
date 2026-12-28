// The cards page. Each card is one part of the app, with its own files and its own saved data.
{
const $ = id => document.getElementById(id);

// To add a card: icon (a #i-... drawing in index.html), name, one short line, and open() and leave() from its own file.
const CARDS = [
  { id: 'chat', icon: 'chat', name: 'AI Chat', line: 'Ask yssf anything', open: () => window.openAgent(), leave: () => window.leaveAgent() },
  { id: 'spotify', icon: 'music', name: 'Spotify Manager', line: 'Your songs and playlists', open: () => window.openMusic(), leave: () => window.leaveMusic() },
];
let now = null;   // the open card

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
$('cards').append(
  ...CARDS.map(card => draw(card, () => { now = card; $('hub').hidden = true; card.open(); })),
  draw({ id: 'new', icon: 'new', name: 'New concept', line: 'Coming soon — tell Bossa your idea' }, () => {
    $('hub-note').textContent = 'Nothing to open here yet. Tell Bossa your idea, and it gets its own card.';
  }),
);

window.openHub = () => {
  now?.leave(); now = null;
  $('hub-note').textContent = ''; $('hub').hidden = false;
  if (window.firstCard) { const id = window.firstCard; window.firstCard = ''; $('cards').querySelector(`[data-id=${id}]`).click(); }   // back from a login page
};
for (const button of document.querySelectorAll('.go-home')) button.onclick = window.openHub;
}
