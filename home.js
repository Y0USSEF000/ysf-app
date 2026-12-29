// The Home dashboard. It only shows what is really on this phone: agentNow() in agent.js gives the AI and the saved chats.
{
const $ = id => document.getElementById(id);

function ago({ at, begun }) {   // chats from before version 26 have no time of the last message, only of their start
  const time = at || begun, past = Date.now() - time;
  if (!(time > 1e12)) return '';
  const day = new Date(time).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
  if (!at) return 'Started ' + day;
  return past < 60000 ? 'Just now' : past < 3.6e6 ? `${Math.floor(past / 60000)} min ago` : past < 8.64e7 ? `${Math.floor(past / 3.6e6)} h ago` : day;
}
function icon(name, look = '') {
  const make = tag => document.createElementNS('http://www.w3.org/2000/svg', tag), svg = make('svg'), use = make('use');
  svg.setAttribute('class', 'i ' + look); svg.setAttribute('aria-hidden', 'true'); use.setAttribute('href', '#i-' + name); svg.append(use);
  return svg;
}
// The chips under his name. Each one changes the big card, the mode of the message box and the chats below; "shows" are modes
const VIEWS = {
  all: { title: 'What are we doing today?', line: 'Ask, learn, make something new, or just talk.', icon: 'chat', mode: 'chat' },
  chat: { title: 'Talk with yssf', line: 'Questions, code or clients. Ask anything.', icon: 'chat', mode: 'chat', shows: ['chat', 'code', 'freelance'] },
  ideas: { title: 'Explore ideas', line: 'Get inspired for your work and your day.', icon: 'ideas', mode: 'ideas', shows: ['ideas'] },
  study: { title: 'Continue learning', line: 'Improve your skills, step by step.', icon: 'cap', mode: 'study', shows: ['study'] },
};
let view = 'all';
function draw() {
  const now = window.agentNow(), { title, line, icon: sign, shows } = VIEWS[view];
  $('hi-name').textContent = `Hi, ${now.you || 'Youssef'}`;
  for (const b of $('views').children) if (b.value) b.ariaPressed = String(b.value === view);
  $('hi-title').textContent = title; $('hi-line').textContent = line; $('quick-part').hidden = view !== 'all';
  $('hi-go').replaceChildren(icon(sign)); $('hi-go').ariaLabel = 'New chat: ' + title;
  const { due, line: when } = window.fiverrNow(); $('due').hidden = !due; $('due-line').textContent = when;
  $('ai-name').textContent = now.ai;
  $('ai-state').textContent = now.connected ? 'Connected' : 'Not connected'; $('ai-state').className = now.connected ? 'on' : '';
  const chats = now.chats.filter(c => !shows || shows.includes(c.icon)).slice(0, 3);
  $('recent').replaceChildren(...chats.map(c => {
    const button = document.createElement('button'), words = document.createElement('span'), title = document.createElement('b');
    button.type = 'button'; button.onclick = () => window.go('chat', { chat: c.id });
    title.textContent = c.title; title.dir = 'auto';
    words.append(title, [c.mode, ago(c)].filter(Boolean).join(' · ')); button.append(icon(c.icon, 'thumb t-' + c.icon), words, icon('go'));
    return button;
  }));
  if (!chats.length) $('recent').append(Object.assign(document.createElement('p'), { textContent: now.chats.length ? 'No chats of this kind yet.' : 'No chats yet. Your conversations with yssf will show here.' }));
}
window.homeChanged = () => { if (!$('dash').hidden) draw(); };   // an answer can finish while Home is open
window.openHome = () => { view = 'all'; draw(); bell(false); $('dash').lastElementChild.scrollTop = $('views').scrollLeft = 0; };
document.addEventListener('visibilitychange', window.homeChanged);

$('mascot').append(window.glasses('mascot', innerWidth < 360 ? 92 : 112, 1500, 1.1, true));
$('avatar').append(window.glasses('mark', 46, 520, .8, false));
for (const b of $('views').children) if (b.value) b.onclick = () => { view = b.value; draw(); };
$('hi-go').onclick = () => window.go('chat', { mode: VIEWS[view].mode });
$('hi-memory').onclick = () => window.go('settings', { part: 'memory' });

const field = $('home-text');
$('home-ask').onsubmit = e => {
  e.preventDefault();
  const text = field.value.trim(); if (!text) return;
  field.value = ''; field.blur();
  window.go('chat', { mode: VIEWS[view].mode, text });
};
field.onfocus = () => setTimeout(() => { if (document.activeElement === field) $('home-ask').scrollIntoView({ block: 'nearest' }); }, 400);   // after the keyboard is open
for (const b of $('quick').children) if (b.value) b.onclick = () => window.go('chat', { mode: b.value });
$('due').onclick = () => window.go('fiverr', { view: 'inbox' });
$('change').onclick = () => window.go('settings', { part: 'ai' });

// There is nothing yet that makes notices, so the bell says so and never shows a number
function bell(on) { $('bell-note').hidden = !on; $('bell').ariaExpanded = String(on); }
$('bell').onclick = e => { e.stopPropagation(); bell($('bell-note').hidden); };
document.addEventListener('click', () => bell(false));
}
