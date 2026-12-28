// The opening page: points form turning glasses, which stop and stay; then some of the points write the name below
{
const $ = id => document.getElementById(id);
const art = $('art'), calm = matchMedia('(prefers-reduced-motion: reduce)');
const COUNT = 11000;
const GATHER = 2.2, MORPH = 1.7;                        // seconds
const REST = 1.2;                                       // how long the finished name stays before Home opens
const HOLD = 1.4;                                       // how long the glasses keep turning; the name stays for good
const UP = .24, NAME = -.56, SIZE = 1.7 / 160;           // where the glasses and the name are, and one unit of the logo's drawing

const rnd = Math.random, inOut = x => x < .5 ? 4 * x ** 3 : 1 - (2 - 2 * x) ** 3 / 2;
const make = f => { const o = new Float32Array(COUNT * 3); for (let i = 0; i < COUNT; i++) o.set(f(i), i * 3); return o; };

const shapes = {
  dust: make(() => [(rnd() - .5) * 5, (rnd() - .5) * 7, (rnd() - .5) * 4]),
  glasses: make(i => {                                    // the same drawing as #logo, with arms that go back
    const side = i % 2 ? 1 : -1, part = rnd(), near = () => (rnd() - .5) * 7;
    let x, y, z = near();
    if (part < .68) { const a = rnd() * Math.PI * 2, r = 28 + near(); x = side * 38 + r * Math.cos(a); y = r * Math.sin(a); }
    else if (part < .78) { const t = rnd() * 2 - 1; x = t * 11; y = 13.5 - 6.5 * t * t + near(); }
    else if (part < .92) { const t = rnd(); x = side * (66 + 5 * Math.sin(t * 3)) + near() / 2; y = 12 + near() / 2 - (t > .8 ? (t - .8) * 60 : 0); z = -t * 62; }
    else { const a = 1.75 + rnd() * 1.3, r = 15 + near() / 3; x = side * 38 + r * Math.cos(a); y = r * Math.sin(a); }   // the shine
    return [x * SIZE, UP + y * SIZE, z * SIZE];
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
  if (!on.length) return shapes.glasses;
  return make(n => {
    if (n % 20 < 11) return shapes.glasses.subarray(n * 3, n * 3 + 3);   // these points stay where they are
    const i = on[rnd() * on.length | 0];
    return [(i % w + rnd() - w / 2) / 480, NAME + (h / 2 - (i / w | 0) - rnd()) / 480, (rnd() - .5) * .1];
  });
}
const pose = {   // [turn, tilt] of each shape at a given time
  dust: t => [t * .12, 0],
  glasses: t => { const left = 1 - Math.min(1, t / (GATHER + HOLD)); return [left * left * -7, left * .3]; },   // slows down and faces you
  name: t => [Math.sin(Math.max(0, t - GATHER - HOLD) * .8) * .2, 0],   // glasses and name sway together
};

const gl = art.getContext('webgl', { antialias: false });
let W = 1, H = 1, dpr = 1, unit = 1, mid = [0, 0], U = {}, buf = {}, ready = false, raf = 0;
let clock = 0, last = 0, from = 'dust', to = 'glasses', since = 0;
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
  gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); gl.clearColor(0, 0, 0, 0);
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
}

function frame(now) {
  raf = 0;
  if (!calm.matches) clock += Math.min((now - last) / 1000, .05);
  last = now;
  const long = from === 'dust' ? GATHER : MORPH;
  if (!calm.matches && !burst && to === 'glasses' && clock - since > long + HOLD) {
    from = 'glasses'; to = 'name'; since = clock; load();
  }
  const blend = calm.matches ? 1 : inOut(Math.min(1, (clock - since) / (from === 'dust' ? GATHER : MORPH)));
  if (to === 'name' && !calm.matches && !played && !burstRun && !burst && clock - since > MORPH + REST) leave();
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
const leave = $('start').onclick = () => {
  if (burstRun || $('welcome').hidden) return;
  $('welcome').hidden = true; held = false;
  burstTo(1, () => window.openHub());
};
let played = false;   // Home opens by itself after the name is written, unless he plays with the points
art.addEventListener('pointerdown', e => { played = true; held = !calm.matches; touch = [e.clientX, e.clientY]; });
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
  layout();
  ready = !!gl && setup();
  if (!ready) document.body.classList.add('flat');
  last = performance.now(); draw();
  if (ready && !calm.matches) for (const [id, delay] of [['hello', 1500], ['start', 1700]])
    $(id).animate([{ transform: 'translateY(18px)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 800, delay, easing: 'cubic-bezier(.16,1,.3,1)', fill: 'backwards' });
});

if ('serviceWorker' in navigator) try { navigator.serviceWorker.register('sw.js').catch(() => {}); } catch {}
}
