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
function icon(name) {
  const make = tag => document.createElementNS('http://www.w3.org/2000/svg', tag), svg = make('svg'), use = make('use');
  svg.setAttribute('class', 'i'); svg.setAttribute('aria-hidden', 'true'); use.setAttribute('href', '#i-' + name); svg.append(use);
  return svg;
}
function draw() {
  const now = window.agentNow();
  $('hi-name').textContent = `Hi ${now.you || 'Youssef'}! 🔥`;
  $('ai-name').textContent = now.ai;
  $('ai-state').textContent = now.connected ? 'Connected' : 'Not connected'; $('ai-state').className = now.connected ? 'on' : '';
  $('recent').replaceChildren(...now.recent.map(c => {
    const button = document.createElement('button'), words = document.createElement('span'), title = document.createElement('b');
    button.type = 'button'; button.onclick = () => window.go('chat', { chat: c.id });
    title.textContent = c.title; title.dir = 'auto';
    words.append(title, [c.mode, ago(c)].filter(Boolean).join(' · ')); button.append(icon(c.icon), words, icon('go'));
    return button;
  }));
  if (!now.recent.length) $('recent').append(Object.assign(document.createElement('p'), { textContent: 'No chats yet. Your conversations with yssf will show here.' }));
}
window.homeChanged = () => { if (!$('dash').hidden) draw(); };   // an answer can finish while Home is open
window.openHome = () => { draw(); bell(false); $('dash').lastElementChild.scrollTop = 0; };
document.addEventListener('visibilitychange', window.homeChanged);

$('mascot').append(window.glasses('mascot', innerWidth < 360 ? 92 : 116, 1500, 1.1, true));
$('brand').prepend(window.glasses('mark', 42, 520, .8, false));

const field = $('home-text');
$('home-ask').onsubmit = e => {
  e.preventDefault();
  const text = field.value.trim(); if (!text) return;
  field.value = ''; field.blur();
  window.go('chat', { mode: 'chat', text });
};
field.onfocus = () => setTimeout(() => { if (document.activeElement === field) $('home-ask').scrollIntoView({ block: 'nearest' }); }, 400);   // after the keyboard is open
for (const b of $('quick').children) if (b.value) b.onclick = () => window.go('chat', { mode: b.value });
$('change').onclick = () => window.go('settings', { part: 'ai' });

// There is nothing yet that makes notices, so the bell says so and never shows a number
function bell(on) { $('bell-note').hidden = !on; $('bell').ariaExpanded = String(on); }
$('bell').onclick = e => { e.stopPropagation(); bell($('bell-note').hidden); };
document.addEventListener('click', () => bell(false));
}
