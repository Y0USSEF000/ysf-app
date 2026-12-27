// The opening page: points form a turning globe, the globe becomes yssf (#buddy), and the points write the name below
{
const $ = id => document.getElementById(id);
const art = $('art'), buddy = $('buddy'), calm = matchMedia('(prefers-reduced-motion: reduce)');
const COUNT = 7000;
const GATHER = 2.2, MORPH = 1.7;                        // seconds
const HOLD = 1.4;                                       // how long the globe turns; the name stays for good
const UP = .3, R = .6, NAME = -.88;                     // where the globe and the name are

const rnd = Math.random, inOut = x => x < .5 ? 4 * x ** 3 : 1 - (2 - 2 * x) ** 3 / 2;
const make = f => { const o = new Float32Array(COUNT * 3); for (let i = 0; i < COUNT; i++) o.set(f(i), i * 3); return o; };

const shapes = {
  dust: make(() => [(rnd() - .5) * 5, (rnd() - .5) * 7, (rnd() - .5) * 4]),
  globe: make(i => {
    const grid = i % 3 > 0, a = rnd() * Math.PI * 2;      // two of three points draw the lines of the map
    let y = rnd() * 2 - 1, t = a;
    if (grid) { if (i % 2) { y = Math.sin(a); t = (rnd() * 6 | 0) * Math.PI / 6 + (Math.cos(a) < 0 ? Math.PI : 0); } else y = Math.sin(((rnd() * 5 | 0) - 2) * Math.PI / 6); }
    const r = Math.sqrt(1 - y * y);
    return [R * r * Math.cos(t), UP + R * y, R * r * Math.sin(t)];
  }),
  name: null,
};
function nameShape() {
  const c = document.createElement('canvas'), w = c.width = 640, h = c.height = 640, g = c.getContext('2d', { willReadFrequently: true });
  const text = $('name').textContent, font = s => `700 ${s}px "Reem Kufi", system-ui, sans-serif`;
  g.font = font(200);
  g.font = font(Math.min(480, 200 * 600 / g.measureText(text).width));
  const m = g.measureText(text);
  g.fillText(text, (w - m.width) / 2, (h + m.actualBoundingBoxAscent - m.actualBoundingBoxDescent) / 2);
  const d = g.getImageData(0, 0, w, h).data, on = [];
  for (let i = 0; i < w * h; i++) if (d[i * 4 + 3] > 128) on.push(i);
  if (!on.length) return shapes.globe;
  return make(() => { const i = on[rnd() * on.length | 0]; return [(i % w + rnd() - w / 2) / 480, NAME + (h / 2 - (i / w | 0) - rnd()) / 480, (rnd() - .5) * .1]; });
}
const pose = {   // [turn, tilt] of each shape at a given time
  dust: t => [t * .12, 0],
  globe: t => [t * .9, 0], name: t => [Math.sin(t * .8) * .2, 0],
};

const gl = art.getContext('webgl', { alpha: false, antialias: false });
let W = 1, H = 1, dpr = 1, unit = 1, mid = [0, 0], U = {}, buf = {}, ready = false, raf = 0;
let clock = 0, last = 0, from = 'dust', to = 'globe', since = 0;
let burst = 0, burstRun = null, touch = [0, 0], push = 0, held = false;

function setup() {
  const p = gl.createProgram();
  for (const [type, id] of [[gl.VERTEX_SHADER, 'vert'], [gl.FRAGMENT_SHADER, 'frag']]) {
    const s = gl.createShader(type); gl.shaderSource(s, $(id).textContent); gl.compileShader(s); gl.attachShader(p, s);
  }
  gl.linkProgram(p);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) return false;
  gl.useProgram(p);
  U = new Proxy({}, { get: (o, k) => o[k] ??= gl.getUniformLocation(p, k) });
  for (const [k, n] of [['a', 3], ['b', 3], ['seed', 4]]) {
    const at = gl.getAttribLocation(p, k);
    buf[k] = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, buf[k]);
    gl.enableVertexAttribArray(at); gl.vertexAttribPointer(at, n, gl.FLOAT, false, 0, 0);
  }
  gl.bufferData(gl.ARRAY_BUFFER, Float32Array.from({ length: COUNT * 4 }, rnd), gl.STATIC_DRAW);
  gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); gl.clearColor(0, 0, 0, 1);
  load();
  return true;
}
function load() {
  for (const [k, s] of [['a', from], ['b', to]]) { gl.bindBuffer(gl.ARRAY_BUFFER, buf[k]); gl.bufferData(gl.ARRAY_BUFFER, shapes[s], gl.DYNAMIC_DRAW); }
}
function layout() {
  dpr = Math.min(devicePixelRatio || 1, 2.5); W = innerWidth; H = innerHeight;
  art.width = W * dpr; art.height = H * dpr;
  const hid = $('welcome').hidden; $('welcome').hidden = false;
  const room = H - $('welcome').offsetHeight; $('welcome').hidden = hid;
  mid = [W / 2, room * .52]; unit = Math.min(W * .4, room * .4, 330);
  const size = unit * R * 2.4;                          // the drawn world covers the globe of points
  Object.assign(buddy.style, { width: size * 1.4 + 'px', left: mid[0] - size * .62 + 'px', top: mid[1] - unit * UP - size * .6 + 'px' });
}

function frame(now) {
  raf = 0;
  if (!calm.matches) clock += Math.min((now - last) / 1000, .05);
  last = now;
  const long = from === 'dust' ? GATHER : MORPH;
  if (!calm.matches && !burst && to === 'globe' && clock - since > long + HOLD) {
    from = 'globe'; to = 'name'; since = clock; load(); buddy.classList.add('here');
  }
  const blend = calm.matches ? 1 : inOut(Math.min(1, (clock - since) / (from === 'dust' ? GATHER : MORPH)));
  if (burstRun) {
    const u = Math.min(1, (now - burstRun.at) / 850);
    burst = burstRun.from + (burstRun.to - burstRun.from) * inOut(u);
    if (u === 1) { const done = burstRun.done; burstRun = null; done(); }
  }
  push += ((held ? 1 : 0) - push) * (held ? .2 : .06);
  const [tA, kA] = pose[from](clock), [tB, kB] = pose[to](clock);
  gl.viewport(0, 0, art.width, art.height); gl.clear(gl.COLOR_BUFFER_BIT);
  const set = { time: clock, blend, turnA: tA, tiltA: kA, turnB: tB, tiltB: kB, burst, push, unit, px: dpr, show: calm.matches ? 1 : Math.min(1, clock / .9) };
  for (const k in set) gl.uniform1f(U[k], set[k]);
  gl.uniform2f(U.view, W, H); gl.uniform2f(U.mid, ...mid); gl.uniform2f(U.touch, ...touch);
  gl.drawArrays(gl.POINTS, 0, COUNT);
  if (!calm.matches && burst < 1 || burstRun) draw();    // nothing to draw while the agent is open
}
const draw = () => { if (ready) raf ||= requestAnimationFrame(frame); };

function burstTo(goal, done) {
  if (!ready || calm.matches) { burst = goal; done(); draw(); return; }
  last = performance.now(); burstRun = { from: burst, to: goal, at: last, done }; draw();
}
$('start').onclick = () => {
  if (burstRun) return;
  $('welcome').hidden = true; held = false; buddy.classList.remove('here');
  burstTo(1, () => { buddy.remove(); window.openAgent(); });
};
art.addEventListener('pointerdown', e => { held = !calm.matches; touch = [e.clientX, e.clientY]; });
art.addEventListener('pointermove', e => { if (held) touch = [e.clientX, e.clientY]; });
for (const k of ['pointerup', 'pointercancel']) addEventListener(k, () => { held = false; });
addEventListener('resize', () => { layout(); draw(); });
calm.addEventListener('change', () => { last = performance.now(); draw(); });
// iOS can drop the drawing context while the app is in the background
art.addEventListener('webglcontextlost', e => { e.preventDefault(); ready = false; cancelAnimationFrame(raf); raf = 0; });
art.addEventListener('webglcontextrestored', () => { ready = setup(); last = performance.now(); draw(); });

Promise.race([document.fonts.load('700 90px "Reem Kufi"'), new Promise(r => setTimeout(r, 600))]).catch(() => {}).then(() => {
  shapes.name = nameShape();
  if (calm.matches) from = to = 'name';
  if (calm.matches) buddy.classList.add('here');
  layout();
  ready = !!gl && setup();
  if (!ready) { document.body.classList.add('flat'); buddy.classList.add('here'); layout(); }
  last = performance.now(); draw();
  if (ready && !calm.matches) for (const [id, delay] of [['hello', 1500], ['start', 1700]])
    $(id).animate([{ transform: 'translateY(18px)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 800, delay, easing: 'cubic-bezier(.16,1,.3,1)', fill: 'backwards' });
});

if ('serviceWorker' in navigator) try { navigator.serviceWorker.register('sw.js').catch(() => {}); } catch {}
}
