'use strict';
// Card 3: Fiverr Manager. It never talks to Fiverr: it has buttons that open Fiverr, numbers that he types himself,
// and the public facts in fiverr-data.js, which Claude fills in when he asks.
// Never add a Fiverr password field or claim live data here.
{
const $ = id => document.getElementById(id);
const KEY = 'ysf.fiverr';   // { checked, days, orders, stats, shots, goals, offer, language } on this phone only; agent.js erases it with "Delete all data"
// Public facts of his profile
const GIG = { user: '@youssef_dahi', title: 'I will build a fast mobile friendly website for your small business', prices: 'Basic $50 · Standard $100 · Premium $250',
  link: 'https://www.fiverr.com/youssef_dahi/build-a-fast-mobile-friendly-website-for-your-small-business', profile: 'https://www.fiverr.com/youssef_dahi' };
// Only addresses that were checked on 2026-12-29. Orders, earnings, statistics and notifications have no confirmed address
// (fiverr.com/analytics is the profile of another person), so they open the first page and the text says where to press.
const INBOX = 'https://www.fiverr.com/inbox', FIVERR = 'https://www.fiverr.com/';

// The numbers he can type. kind: whole, money, percent, stars or text
const ORDERS = [['month', 'Earnings this month', 'money'], ['recent', 'Recent income', 'money'], ['pending', 'Pending clearance', 'money'], ['active', 'Active orders', 'whole'], ['completed', 'Completed orders', 'whole']];
const STATS = [['impressions', 'Impressions', 'whole'], ['clicks', 'Clicks', 'whole'], ['orders', 'Orders', 'whole'], ['conversion', 'Conversion', 'percent'], ['rating', 'Rating', 'stars'],
  ['reviews', 'Reviews', 'whole'], ['rate', 'Response rate', 'percent'], ['time', 'Response time', 'text', '1 hour'], ['level', 'Level', 'text', 'Level 1']];
const SHOT = [['impressions', 'Impressions', 'whole'], ['clicks', 'Clicks', 'whole'], ['orders', 'Orders', 'whole'], ['month', 'Earnings this month', 'money']];   // what a snapshot keeps
const DAILY = [['inbox', 'Check inbox', INBOX], ['reply', 'Reply to new messages', INBOX], ['orders', 'Check orders', FIVERR], ['stats', 'Check gig statistics', FIVERR], ['share', 'Share gig or post once']];
const OFFER = ['I read the whole message again', 'What is included, and the number of pages', 'What is not included', 'Price, and what an extra costs', 'Delivery time that I can keep', 'Number of revisions', 'What I need from the buyer: logo, texts, photos', 'The offer and the payment stay on Fiverr'];
const TEXTS = {
  en: [
    ['First reply to a buyer', 'Hi [name], thank you for your message! 👋\n\nYes, I can help you with [project]. I build fast websites that work well on phones.\n\nTo give you the right price and delivery time, can you tell me a little more about your business and what you need?\n\nYoussef'],
    ['Ask for project details', 'Hi [name], to start well I need a few details:\n\n1. What is your business, and in which city?\n2. Which pages do you need?\n3. Do you have a logo, texts and photos?\n4. Which languages do you need?\n5. Is there a website that you like?\n6. When do you need it?\n\nYou can send everything here on Fiverr.'],
    ['Price or discount', 'Hi [name], thank you for being open about your budget.\n\nThe price for [project] is [price]. It includes [what is included].\n\nIf your budget is [budget], I can make a smaller version with [smaller version]. That way the quality stays the same.\n\nWhich one do you prefer?'],
    ['Delivery message', 'Hi [name], your website is ready! 🎉\n\nHere it is: [link]\n\nWhat I made:\n- [item 1]\n- [item 2]\n- [item 3]\n\nPlease check it on your phone and on a computer. If you want a change, tell me and I will use one of your revisions.\n\nThank you for working with me!'],
    ['Ask for a review', 'Hi [name], thank you for your order. I enjoyed working on [project].\n\nIf you have a minute, you can leave an honest review on Fiverr. It helps other buyers know how I work.\n\nIf something is not right, tell me first and I will help.'],
  ],
  fr: [
    ['Première réponse', "Bonjour [nom], merci pour votre message ! 👋\n\nOui, je peux vous aider pour [projet]. Je crée des sites rapides qui marchent bien sur téléphone.\n\nPour vous donner le bon prix et le bon délai, pouvez-vous me parler un peu de votre activité et de vos besoins ?\n\nYoussef"],
    ['Demander les détails', "Bonjour [nom], pour bien commencer, j'ai besoin de quelques détails :\n\n1. Quelle est votre activité, et dans quelle ville ?\n2. De quelles pages avez-vous besoin ?\n3. Avez-vous un logo, des textes et des photos ?\n4. Quelles langues voulez-vous ?\n5. Y a-t-il un site que vous aimez ?\n6. Pour quand en avez-vous besoin ?\n\nVous pouvez tout m'envoyer ici, sur Fiverr."],
    ['Prix ou réduction', "Bonjour [nom], merci de m'avoir parlé de votre budget.\n\nLe prix pour [projet] est de [prix]. Il comprend [ce qui est inclus].\n\nSi votre budget est de [budget], je peux faire une version plus simple avec [version simple]. La qualité reste la même.\n\nQuelle version préférez-vous ?"],
    ['Message de livraison', "Bonjour [nom], votre site est prêt ! 🎉\n\nLe voici : [lien]\n\nCe que j'ai fait :\n- [élément 1]\n- [élément 2]\n- [élément 3]\n\nRegardez-le sur votre téléphone et sur un ordinateur. Si vous voulez un changement, dites-le-moi et j'utiliserai une de vos révisions.\n\nMerci pour votre confiance !"],
    ['Demander un avis', "Bonjour [nom], merci pour votre commande. J'ai aimé travailler sur [projet].\n\nSi vous avez une minute, vous pouvez laisser un avis honnête sur Fiverr. Cela aide les autres clients à savoir comment je travaille.\n\nSi quelque chose ne va pas, dites-le-moi d'abord et je vous aiderai."],
  ],
};
const STARTER = 'Write a reply to a buyer on Fiverr. My gig: fast websites for small businesses, from $50 to $250.\n\nThe buyer wrote: [paste the message here]\n\nReply in: [English or French]';

// ---- saved on the phone ----
const read = () => { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch { return {}; } };
function keep(change) {   // false when the phone has no space left
  try { localStorage.setItem(KEY, JSON.stringify({ ...read(), ...change })); return true; }
  catch { tell('This phone has no space left, so this was not saved.'); return false; }
}

// ---- small helpers ----
function el(tag, props = {}, ...kids) { const e = Object.assign(document.createElement(tag), props); e.append(...kids.filter(k => k != null && k !== false)); return e; }
function icon(name, look = '') {
  const make = tag => document.createElementNS('http://www.w3.org/2000/svg', tag), svg = make('svg'), use = make('use');
  svg.setAttribute('class', 'i ' + look); svg.setAttribute('aria-hidden', 'true'); use.setAttribute('href', '#i-' + name); svg.append(use);
  return svg;
}
const button = (text, name, onclick, className = '') => el('button', { type: 'button', className, onclick }, icon(name), el('span', { textContent: text }));
const link = (text, name, href, className = '') => el('a', { href, target: '_blank', rel: 'noopener noreferrer', className }, icon(name), el('span', { textContent: text }));
const soft = text => el('p', { className: 'm-soft', textContent: text });
const title = (text, more) => el('div', { className: 'bar-title' }, el('h3', { textContent: text }), more);
const card = (...kids) => el('section', { className: 'm-card' }, ...kids);
function tell(text) { $('f-note').textContent = text; clearTimeout(tell.end); tell.end = setTimeout(() => { $('f-note').textContent = ''; }, 5000); }
const copy = (text, done, failed) => navigator.clipboard.writeText(text).then(() => tell(done), () => tell(failed));
const share = () => copy(GIG.link, 'Gig link copied.', 'Couldn\'t copy. Press "Open gig" and copy the link there.');

const key = (d = new Date()) => d.toLocaleDateString('en-CA');   // 2026-12-29, in the time of this phone
const date = time => new Date(time).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
const clock = time => new Date(time).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
function lastChecked() {
  const { checked } = read(), now = new Date(); if (!checked) return 'Last checked: never';
  const day = key(new Date(checked)), word = day === key(now) ? 'today' : day === key(new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1)) ? 'yesterday' : date(checked);
  return `Last checked: ${word}, ${clock(checked)}`;
}
const checkedToday = () => { const { checked } = read(); return !!checked && key(new Date(checked)) === key(); };
window.fiverrNow = () => ({ due: !checkedToday(), line: lastChecked() });   // for the reminder on Home

const show = (value, kind) => value == null || value === '' ? '–' : kind === 'money' ? '$' + value.toLocaleString('en', { minimumFractionDigits: Number.isInteger(value) ? 0 : 2 }) : kind === 'percent' ? value.toLocaleString('en') + '%' : kind === 'text' ? value : value.toLocaleString('en');
// Takes 1250, 1,250, 1 250, 12,5, $80 and 1.2K. Returns null for an empty field, and NaN for what is not a number
function number(text) {
  let t = text.replace(/[\s$%\u00a0\u202f]/g, ''); if (!t) return null;
  const big = /k$/i.test(t) ? 1000 : /m$/i.test(t) ? 1e6 : 1; if (big > 1) t = t.slice(0, -1);
  t = /^\d{1,3}(,\d{3})+(\.\d+)?$/.test(t) ? t.replaceAll(',', '') : t.replace(',', '.');
  return /^\d{1,12}(\.\d+)?$/.test(t) ? Math.round(+t * big * 100) / 100 : NaN;
}
function wrong(value, kind) {
  if (value === null) return '';
  if (Number.isNaN(value)) return 'write only a number';
  if (kind === 'whole' && !Number.isInteger(value)) return 'write a whole number';
  if (kind === 'percent' && value > 100) return 'the most is 100';
  return kind === 'stars' && value > 5 ? 'the most is 5' : '';
}

// ---- the sheet for typing and for questions ----
const sheet = $('f-sheet');
const close = () => { if (sheet.open) sheet.close(); };
function pop(name, ...kids) { sheet.replaceChildren(el('div', { className: 'm-top' }, el('h3', { textContent: name }), button('Close', 'close', close, 'm-icon')), ...kids.filter(Boolean)); if (!sheet.open) sheet.showModal(); sheet.scrollTop = 0; }
sheet.onclick = e => { if (e.target === sheet) close(); };
function edit(name, part, fields, about) {
  const now = read()[part] || {}, note = el('p', { className: 'm-error-text', role: 'alert' });
  const inputs = fields.map(([id, , kind, example]) => el('input', { id: 'f-' + id, value: now[id] ?? '', inputMode: kind === 'text' ? 'text' : 'decimal', maxLength: 30, autocomplete: 'off', placeholder: example ? 'For example: ' + example : '' }));
  const form = el('form', { onsubmit: e => {
    e.preventDefault(); const next = { at: Date.now() };
    for (const [i, [id, label, kind]] of fields.entries()) {
      const typed = inputs[i].value.trim(), value = kind === 'text' ? typed || null : number(typed), trouble = kind === 'text' ? '' : wrong(value, kind);
      if (trouble) { note.textContent = `${label}: ${trouble}.`; inputs[i].focus(); return; }
      if (value !== null) next[id] = value;
    }
    if (!keep({ [part]: Object.keys(next).length > 1 ? next : undefined })) { note.textContent = 'This phone has no space left, so this was not saved.'; return; }
    close(); draw(); tell('Saved on this phone.');
  } }, ...fields.map(([id, label, kind], i) => el('div', { className: 'field' }, el('label', { htmlFor: 'f-' + id, textContent: label + (kind === 'money' ? ' ($)' : kind === 'percent' ? ' (%)' : '') }), inputs[i])), note, button('Save', 'check', null, 'm-main'));
  form.lastChild.type = 'submit';
  pop(name, soft(about), form);
}

// ---- the parts ----
function gig() {
  return el('section', { className: 'hero', id: 'f-hero' }, el('div', {}, el('small', { textContent: 'Your gig · ' + GIG.user }), el('h2', { textContent: GIG.title }), el('p', { textContent: GIG.prices }),
    el('div', { className: 'acts' }, link('Open gig', 'out', GIG.link, 'go'), button('Copy gig link', 'copy', share), link('Open profile', 'you', GIG.profile))));
}
// What Claude read on Fiverr, with its date. Never live. What was not seen is said so, never guessed
const row = (name, value) => el('div', {}, el('span', { textContent: name }), el('b', { textContent: value }));
const updated = () => { const d = window.fiverrData; return el('p', { className: 'm-soft f-when', textContent: `Updated ${date(d.at)}, ${clock(d.at)} via Claude, from ${d.from}. Not live. Ask Bossa: refresh Fiverr data.` }); };
function messages() {
  const m = window.fiverrData?.messages, on = m && m !== 'none', box = (id, name, value) => el('div', { id }, el('b', { textContent: value }), el('span', { textContent: name }));
  return [title('Messages'), m === 'none' ? card(el('p', { textContent: 'Messages: not available from Fiverr MCP' }))
    : el('div', { className: 'f-grid f-three' + (on && m.unread ? ' f-new' : ''), id: 'f-messages' }, box('f-unread', 'Unread', on ? show(m.unread) : '–'), box('f-total', 'Total', on ? show(m.total) : '–'), box('f-latest', 'Last message', on && m.last ? new Date(m.last).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' }) : '–')),
    on || m === 'none' ? updated() : el('p', { className: 'm-soft f-when', textContent: 'Connect Fiverr MCP in Claude, then ask Bossa to refresh.' })];
}
function facts() {
  const d = window.fiverrData; if (!d) return [title('Your Fiverr profile'), card(soft('Connect Fiverr MCP in Claude, then ask Bossa to refresh.'))];
  return [title('Your Fiverr profile'), el('div', { className: 'm-card f-lines', id: 'f-facts' }, row('Name', `${d.name} (${GIG.user})`), ...[['Work', d.job], ['Country', d.country], ['Languages', d.languages], ['Member since', d.since]].filter(r => r[1]).map(r => row(...r)),
    row('Level', d.level || 'Not seen'), row('Rating', d.rating == null ? 'Not seen' : `${d.rating} of 5`), row('Reviews', d.reviews == null ? 'Not seen' : show(d.reviews))),
    title(`Your gigs (${d.gigs.length})`), el('div', { className: 'm-card f-lines', id: 'f-gigs' }, ...d.gigs.map(g => row(g.title, 'From ' + show(g.price, 'money')))), updated()];
}
function mark() {
  const { days = {} } = read(), done = days[key()] || [];
  if (keep({ checked: Date.now(), days: { ...days, [key()]: [...new Set([...done, 'inbox'])] } })) { draw(); tell('Marked as checked today.'); }
}
function inbox(all) {
  const today = checkedToday();
  return [title('Inbox'), card(!today && !all && el('p', { className: 'f-due' }, icon('clock'), el('b', { textContent: "You didn't check Fiverr today" })),
    el('p', { textContent: 'yssf cannot check Fiverr alone. Press Inbox to see new messages.' }),
    link('Inbox', 'chat', INBOX, 'm-main'), link('Notifications', 'bell', FIVERR, 'm-plain'), soft('This opens the first page of Fiverr. In the Fiverr app, press the bell.'),
    button(today ? 'Checked today' : 'Mark checked today', 'check', mark, 'm-plain' + (today ? ' f-done' : '')), el('p', { className: 'm-soft', id: 'f-last', textContent: lastChecked() }))];
}
const alerts = () => card(el('h3', { textContent: 'Real alerts on your iPhone' }), soft('Only the Fiverr app can tell you about a new message. In the Fiverr app, open Account, then Notifications, and choose what you want to receive.'));
const full = list => DAILY.every(([id]) => list?.includes(id));
function streak(days) {   // full days in a row. Today counts once it is full, and does not break the row before that
  const now = new Date(); let n = full(days[key(now)]) ? 1 : 0;
  for (let back = 1; full(days[key(new Date(now.getFullYear(), now.getMonth(), now.getDate() - back))]); back++) n++;
  return n;
}
function daily() {
  const { days = {} } = read(), done = days[key()] || [], n = done.length, row = streak(days), bar = el('i'); bar.style.width = n / DAILY.length * 100 + '%';
  const flip = id => {
    const on = !done.includes(id), next = { ...days, [key()]: on ? [...done, id] : done.filter(x => x !== id) };
    for (const old of Object.keys(next).sort().slice(0, -400)) delete next[old];
    if (keep({ days: next, ...(on && id === 'inbox' && { checked: Date.now() }) })) draw();
  };
  return [title('Today'), card(el('div', { className: 'm-bar' }, el('p', {}, el('b', { textContent: `${n} of ${DAILY.length} done` }), el('span', { id: 'f-streak', textContent: `Streak: ${row} ${row === 1 ? 'day' : 'days'}` })), el('div', { ariaHidden: 'true' }, bar)),
    ...DAILY.map(([id, text, href]) => el('div', { className: 'f-item' }, el('button', { type: 'button', className: 'f-tick', value: id, ariaPressed: String(done.includes(id)), onclick: () => flip(id) }, icon('check'), el('span', { textContent: text })),
      href ? link('Open Fiverr: ' + text, 'out', href, 'm-icon') : button('Copy gig link', 'copy', share, 'm-icon'))), soft('The list starts again each day. A day counts for your streak when all 5 are done.'))];
}
function numbers(name, part, fields, about, ...more) {
  const saved = read()[part], change = () => edit(name, part, fields, about);
  return [title(name, saved && el('button', { type: 'button', textContent: 'Edit', onclick: change })),
    saved ? el('div', { className: 'f-grid', id: 'f-' + part }, ...fields.map(([id, label, kind]) => el('div', {}, el('b', { textContent: show(saved[id], kind) }), el('span', { textContent: label }))))
      : card(soft('No numbers yet. yssf cannot read them from Fiverr, so you type them.'), button('Add your numbers', 'edit', change, 'm-main')),
    saved && el('p', { className: 'm-soft f-when', textContent: 'Your own numbers. Last updated: ' + date(saved.at) }), ...more];
}
const editOrders = () => edit('Orders and money', 'orders', ORDERS, 'Copy these from Fiverr. Leave empty what you don\'t know.');
const editStats = () => edit('Statistics', 'stats', STATS, WHERE);
function balance() {   // the black card at the top: the money he typed
  const { orders } = read(), has = orders?.month != null;
  return el('section', {}, el('span', { textContent: 'Earnings this month' }), has ? el('b', { textContent: show(orders.month, 'money') }) : el('button', { type: 'button', onclick: editOrders }, icon('add'), el('span', { textContent: 'Add earnings' })),
    has && el('small', { textContent: 'Typed by you, ' + date(orders.at) }));
}
const lines = () => el('div', { className: 'm-card f-lines', id: 'f-orders' }, ...ORDERS.slice(1).map(([id, name, kind]) => el('div', {}, el('span', { textContent: name }), el('b', { textContent: show(read().orders?.[id], kind) }))));
const orders = () => [lines(), soft(read().orders ? 'You typed these numbers. They are not from Fiverr.' : 'No numbers yet. yssf cannot read them from Fiverr, so you type them.'), button(read().orders ? 'Edit' : 'Add your numbers', 'edit', editOrders, 'm-main'),
  link('Open Fiverr', 'out', FIVERR, 'm-plain'), soft('In the Fiverr app: Manage orders for your orders, and Account > Selling > Earnings for your money.')];
function addNumber() {
  pop('Add numbers', button('Orders and money', 'edit', editOrders, 'm-plain'), button('Statistics', 'chart', editStats, 'm-plain'));
}
function tiles() {
  const inside = (small, name, look) => [icon(look), el('small', { textContent: small }), el('b', { textContent: name })];
  return el('div', { id: 'f-tiles' }, el('button', { type: 'button', onclick: addNumber }, ...inside('Add', 'Numbers', 'add')), el('button', { type: 'button', onclick: () => canSnap() ? snap() : addNumber() }, ...inside('Save', 'Snapshot', 'chart')),
    el('a', { href: INBOX, target: '_blank', rel: 'noopener noreferrer' }, ...inside('Open', 'Inbox', 'chat')));
}
const WHERE = 'Where to find them: on a computer, My Business > Gigs, then press your gig (last 30 days). In the Fiverr app, My Gigs on Home (last 7 days). Always use the same one.';
// Real percentages only: each bar is a share of 100, from the numbers he typed
function report() {
  const { stats: s = {} } = read(), share = (a, b) => a != null && b && a <= b ? a / b * 100 : null, brief = n => n == null ? '–' : (n && n < 10 ? Math.round(n * 10) / 10 : Math.round(n)) + '%';
  const bars = [['Clicks', share(s.clicks, s.impressions), `${show(s.clicks)} clicks from ${show(s.impressions)} impressions`], ['Orders', s.conversion ?? null, 'Conversion that you typed'],
    ['Replies', s.rate ?? null, 'Response rate that you typed'], ['Rating', share(s.rating, 5), `${show(s.rating)} of 5 stars`]], some = bars.some(b => b[1] != null);
  return card(el('h3', { textContent: 'Gig report' }), el('div', { id: 'f-report', role: 'img', ariaLabel: 'Gig report. ' + bars.map(([name, n]) => `${name}: ${n == null ? 'no number' : brief(n)}`).join(', ') },
    ...bars.map(([name, n]) => { const bar = el('i'); bar.style.height = n ? Math.max(n, 2) + '%' : 0; return el('div', {}, el('div', {}, el('b', { textContent: brief(n) }), bar), el('small', { textContent: name })); })),
    ...(some ? [el('ul', { id: 'f-legend' }, ...bars.filter(b => b[1] != null).map(([name, , text]) => el('li', { className: 'f-' + name.toLowerCase() }, `${name}: ${text}`))), soft('From your own numbers, ' + date(s.at) + '.')]
      : [soft('No numbers yet. Add your statistics to fill the bars.'), button('Add statistics', 'edit', editStats, 'm-plain')]));
}
const stats = () => numbers('Statistics', 'stats', STATS, WHERE);

// ---- goals: he makes them and updates them himself ----
const day = text => { const [y, m, d] = text.split('-'); return new Date(y, m - 1, d); };
function goals() {
  const { goals: list = [] } = read();
  return [el('button', { type: 'button', id: 'f-new', onclick: () => goal() }, icon('add'), el('small', { textContent: 'Add' }), el('b', { textContent: 'New goal' })), title('Your goals'),
    ...(list.length ? list.map(g => {
      const n = Math.min(100, Math.floor(g.saved / g.target * 100)), kind = g.kind, bar = el('i'), at = el('b', { textContent: n + '%' }), late = g.deadline && n < 100 && g.deadline < key();
      bar.style.width = n + '%'; at.style.left = Math.min(Math.max(n, 16), 80) + '%';
      return el('section', { className: 'm-card f-goal' }, el('div', { className: 'bar-title' }, el('h3', { textContent: g.name }), el('button', { type: 'button', textContent: 'Edit', ariaLabel: 'Edit goal: ' + g.name, onclick: () => goal(g) })),
        el('p', { className: 'm-soft', textContent: n === 100 ? 'Goal reached! 🎉' : late ? 'The deadline has passed' : 'Progress' }), el('div', { className: 'f-scale' }, el('span', { textContent: n < 12 ? '' : '0%' }), at, el('span', { textContent: n > 80 ? '' : '100%' })), el('div', { className: 'f-track' }, bar),
        el('dl', {}, ...[['Target', show(g.target, kind)], [kind === 'money' ? 'Saved' : 'Done', show(g.saved, kind)], ['Deadline', g.deadline ? day(g.deadline).toLocaleDateString('en-GB') : '–']].map(([name, value]) => el('div', {}, el('dt', { textContent: name }), el('dd', { textContent: value })))));
    }) : [card(soft('No goals yet. For example: first order, or $200 this month.'))])];
}
function goal(old) {
  const name = el('input', { id: 'g-name', maxLength: 40, autocomplete: 'off', placeholder: 'For example: First order', value: old?.name || '' }), deadline = el('input', { id: 'g-deadline', type: 'date', value: old?.deadline || '' }),
    kind = el('select', { id: 'g-kind' }, el('option', { value: 'money', textContent: 'Money ($)' }), el('option', { value: 'whole', textContent: 'A number (orders, reviews...)' })),
    amount = (id, value) => el('input', { id, inputMode: 'decimal', maxLength: 15, autocomplete: 'off', value: value ?? '' }), target = amount('g-target', old?.target), saved = amount('g-saved', old?.saved),
    note = el('p', { className: 'm-error-text', role: 'alert' }), field = (text, input) => el('div', { className: 'field' }, el('label', { htmlFor: input.id, textContent: text }), input);
  kind.value = old?.kind || 'money';
  const store = change => { if (!keep({ goals: change(read().goals || []) })) { note.textContent = 'This phone has no space left, so this was not saved.'; return false; } close(); draw(); return true; };
  const form = el('form', { onsubmit: e => {
    e.preventDefault(); const stop = (text, input) => { note.textContent = text; input.focus(); }, to = number(target.value), now = number(saved.value) ?? 0;
    if (!name.value.trim()) return stop('Write a name for your goal.', name);
    if (!to) return stop(Number.isNaN(to) ? 'Target: write only a number.' : 'Target: write a number bigger than 0.', target);
    for (const [text, n, input] of [['Target', to, target], ['So far', now, saved]]) { const trouble = wrong(n, kind.value); if (trouble) return stop(`${text}: ${trouble}.`, input); }
    const next = { id: old?.id || Math.max(0, ...(read().goals || []).map(g => g.id)) + 1, name: name.value.trim(), kind: kind.value, target: to, saved: now, deadline: deadline.value };
    if (store(list => old ? list.map(g => g.id === old.id ? next : g) : [...list, next])) tell('Goal saved on this phone.');
  } }, field('Goal', name), field('Type', kind), field('Target', target), field('So far', saved), field('Deadline (you can leave it empty)', deadline), note, button('Save goal', 'check', null, 'm-main'));
  form.lastChild.type = 'submit';
  pop(old ? 'Edit goal' : 'New goal', form, old && button('Delete goal', 'delete', () => pop('Delete this goal?', el('p', { textContent: `"${old.name}" will be deleted from this phone. You can't get it back.` }), note, el('div', { className: 'm-two' }, button('No', 'close', close, 'm-plain'),
    button('Yes, delete', 'delete', () => { if (store(list => list.filter(g => g.id !== old.id))) tell('Goal deleted.'); }, 'm-plain m-red'))), 'm-plain m-red'));
}

// ---- snapshots: his numbers on one day, to see how they change ----
const canSnap = () => { const { stats, orders } = read(); return SHOT.some(([id]) => (id === 'month' ? orders : stats)?.[id] != null); };
function snap() {
  const { stats = {}, orders = {}, shots = [] } = read(), now = { at: Date.now() };
  for (const [id] of SHOT) { const v = (id === 'month' ? orders : stats)[id]; if (v != null) now[id] = v; }
  if (Object.keys(now).length < 2) { tell('Add your numbers first.'); return; }
  const others = shots.filter(s => key(new Date(s.at)) !== key());   // one for each day
  if (keep({ shots: [...others, now].sort((a, b) => a.at - b.at) })) { draw(); tell(others.length < shots.length ? "Today's snapshot is updated." : 'Snapshot saved.'); }
}
function drop(shot) {
  pop('Delete this snapshot?', el('p', { textContent: `Your numbers of ${date(shot.at)} will be deleted from this phone. You can't get them back.` }), el('div', { className: 'm-two' }, button('No', 'close', close, 'm-plain'), button('Yes, delete', 'delete', () => {
    if (keep({ shots: (read().shots || []).filter(s => s.at !== shot.at) })) { close(); draw(); tell('Snapshot deleted.'); }
  }, 'm-plain m-red')));
}
function columns(rows, name) {   // rows: [day, value, what is written]
  const most = Math.max(...rows.map(r => r[1]), 1), box = el('div', { className: 'm-cols', role: 'img', ariaLabel: name + '. ' + rows.map(([day, , text]) => `${day}: ${text}`).join(', ') });
  box.append(...rows.map(([day, value, , brief]) => { const line = el('i'); line.style.height = value ? Math.max(value / most * 130, 3) + 'px' : 0; return el('div', {}, el('div', {}, el('b', { textContent: brief }), line), el('small', { textContent: day })); }));
  return box;
}
function history() {
  const { shots = [] } = read(), most = innerWidth < 360 ? 5 : 6, short = new Intl.NumberFormat('en', { notation: 'compact', maximumFractionDigits: 1 });
  const charts = SHOT.map(([id, name, kind]) => {
    const last = shots.filter(s => s[id] != null).slice(-most); if (!last.length) return '';
    return el('section', { className: 'm-card f-c-' + id }, el('h3', { textContent: name }), soft(last.length === 1 ? 'One snapshot. Save another one on a different day to compare.' : `Your last ${last.length} snapshots.`),
      columns(last.map(s => { const d = new Date(s.at); return [`${d.getDate()}/${d.getMonth() + 1}`, s[id], show(s[id], kind), (kind === 'money' ? '$' : '') + short.format(s[id])]; }), name));
  });
  const can = canSnap();
  return [title('Snapshots'), card(soft(can ? 'A snapshot keeps the impressions, clicks, orders and earnings that you typed, with the date of today. Update your numbers first. One for each day.' : 'Add your impressions, clicks, orders or earnings first. Then you can save a snapshot and see diagrams here.'),
    can && button('Save snapshot', 'add', snap, 'm-main')), ...charts.filter(Boolean),
    ...(shots.length ? [title('Saved snapshots'), el('div', { className: 'rows', id: 'f-shots' }, ...shots.toReversed().map(s => el('div', {}, el('span', {}, el('b', { textContent: date(s.at) }), SHOT.filter(([id]) => s[id] != null).map(([id, name, kind]) => `${name} ${show(s[id], kind)}`).join('\u00a0· ')),
      Object.assign(button('Delete', 'delete', () => drop(s), 'm-icon'), { ariaLabel: 'Delete the snapshot of ' + date(s.at) }))))] : [])];
}

// ---- tools ----
const ask = () => window.go('chat', { mode: 'freelance', text: STARTER, wait: true });
const writer = () => card(el('h3', { textContent: 'Write with yssf' }), soft('Opens AI Chat in Freelance mode with a start text. Nothing is sent until you press Send. What you paste there goes to your AI, so leave out private details.'), button('Ask yssf to write a reply', 'chat', ask, 'm-main'));
function templates() {
  const { language = 'en' } = read();
  return [title('Reply templates'), el('div', { className: 'chips', role: 'group', ariaLabel: 'Language', id: 'f-language' }, ...[['en', 'English'], ['fr', 'Français']].map(([id, name]) => el('button', { type: 'button', textContent: name, value: id, ariaPressed: String(id === language), onclick: () => { if (keep({ language: id })) draw(); } }))),
    soft('Change the words in [brackets] before you send.'),
    ...TEXTS[language].map(([name, text]) => card(el('h3', { textContent: name, lang: language }), el('p', { className: 'f-text', textContent: text, lang: language }), button('Copy', 'copy', () => copy(text, 'Copied. Change the words in [brackets].', "Couldn't copy. Press and hold the text to copy it."), 'm-plain')))];
}
function offer() {
  const { offer = [] } = read();
  return [title('Before a custom offer', offer.length > 0 && el('button', { type: 'button', textContent: 'Clear', onclick: () => { if (keep({ offer: [] })) draw(); } })),
    card(...OFFER.map((text, i) => el('div', { className: 'f-item' }, el('button', { type: 'button', className: 'f-tick', ariaPressed: String(offer.includes(i)), onclick: () => { if (keep({ offer: offer.includes(i) ? offer.filter(x => x !== i) : [...offer, i] })) draw(); } }, icon('check'), el('span', { textContent: text })))))];
}
const toolsRow = () => [title('Tools'), el('div', { className: 'rows' }, el('button', { type: 'button', onclick: () => open('tools') }, icon('copy', 'thumb t-chat'), el('span', {}, el('b', { textContent: 'Reply templates' }), 'English and French'), icon('go')),
  el('button', { type: 'button', onclick: ask }, icon('chat', 'thumb t-freelance'), el('span', {}, el('b', { textContent: 'Ask yssf to write a reply' }), 'Freelance mode'), icon('go')))];

const remind = () => !checkedToday() && el('button', { type: 'button', id: 'f-remind', onclick: () => open('inbox') }, icon('clock'), el('span', {}, el('b', { textContent: 'Check Fiverr today' }), lastChecked()), icon('go'));
// id: [chip, title in two lines, parts]
const VIEWS = {
  all: ['All', 'Welcome', 'Youssef!', () => [...messages(), lines(), tiles(), remind(), report(), ...goals(), gig(), ...facts(), ...inbox(true), ...daily(), ...toolsRow()]],
  inbox: ['Inbox', 'Fiverr', 'Inbox', () => [...messages(), ...inbox(), alerts()]], goals: ['Goals', 'Fiverr', 'Goals', goals], orders: ['Orders', 'Fiverr', 'Orders', orders],
  stats: ['Statistics', 'Fiverr', 'Statistics', () => [report(), ...stats(), ...history(), ...facts()]], tools: ['Tools', 'Fiverr', 'Tools', () => [writer(), ...templates(), ...offer()]] };
let view = 'all', drawn = '';
function draw() {
  drawn = key();
  for (const b of $('f-views').children) b.ariaPressed = String(b.value === view);
  const [, small, name, parts] = VIEWS[view];
  $('f-title').replaceChildren(small + ' ', el('b', { textContent: name }));
  $('f-balance').replaceChildren(...(view === 'all' || view === 'orders' ? [balance()] : []));
  $('f-body').replaceChildren(...parts().filter(Boolean));
}
function open(next) {
  view = next; draw(); $('f-scroll').scrollTop = 0; $('f-note').textContent = '';
  const chips = $('f-views'), b = chips.querySelector('[aria-pressed=true]'); chips.scrollLeft = b.offsetLeft - (chips.clientWidth - b.offsetWidth) / 2;
}
$('f-views').append(...Object.entries(VIEWS).map(([id, [name]]) => el('button', { type: 'button', value: id, textContent: name, onclick: () => open(id) })));
// His Fiverr picture comes from Fiverr's own server. Without internet the glasses stay alone
{ const photo = $('f-photo'), from = window.fiverrData?.photo; photo.onload = () => { photo.hidden = false; }; photo.onerror = () => { photo.hidden = true; }; if (from) photo.src = from; }
$('f-avatar').append(window.glasses('mark', 42, 520, .8, false));
window.openFiverr = ({ view: next = 'all' } = {}) => open(next);
// The app can stay open until the next day: then the list and the reminder start again
document.addEventListener('visibilitychange', () => { if (!document.hidden && !$('fiverr').hidden && !sheet.open && drawn !== key()) draw(); });
}
