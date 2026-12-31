// The chess pieces, drawn for this app: turned wood with light from the left, no pictures.
// A part is the right side of a turned shape, from top to bottom: [half width, y] is a line, [w1, y1, w2, y2, w, y] a curve. The left side is its mirror.
const FOOT = [[[0, 78], [17, 78], [20, 79, 20, 83, 17.5, 84], [0, 84]], [[0, 84], [20, 84], [26, 86, 27, 94, 26, 95], [0, 95]]];
const ring = (y, w, h = 4) => [[0, y], [w - 1.5, y], [w + 1.5, y + .5, w + 1.5, y + h - .5, w - 1.5, y + h], [0, y + h]];
const stem = (top, w) => [[0, top], [w, top], [w + .5, top + 16, 9, 68, 16.5, 78], [0, 78]];
const TURNED = {
  p: [stem(48, 6), ring(44, 12), [[0, 19], [9, 19, 13.5, 25, 13.5, 32], [13.5, 38, 10, 42, 7, 44], [0, 44]]],
  b: [stem(44, 6.5), ring(43, 12.5), ring(39, 9.5), [[0, 13], [7, 18, 13, 26, 12.5, 31], [12, 35, 9, 37, 7.5, 39], [0, 39]], [[0, 6], [4, 6, 4.5, 12, 2.5, 14], [0, 14]]],
  r: [[[0, 38], [10, 38], [10.5, 52, 11, 68, 17, 78], [0, 78]], ring(34, 15), [[0, 16], [16.5, 16], [16, 34], [0, 34]]],
  q: [stem(38, 7), ring(38, 13), ring(33.5, 10), [[0, 15], [17, 15], [14, 24, 10, 28, 8.5, 33.5], [0, 33.5]], ],
  k: [stem(38, 7.5), ring(38, 13.5), ring(33.5, 10.5), [[0, 17], [9, 17], [15, 18.5], [14, 24, 10.5, 28, 9, 33.5], [0, 33.5]]],
};
const OVER = {   // details on top of the turned parts
  b: '<path class="s-cut" d="M52.5 19.5l5 9"/>',
  r: '<path class="s-fill" d="M33.5 9.5h8v5h4.5v-5h8v5h4.5v-5h8v9h-33z"/><path class="s-cut" d="M36.5 23h27"/>',
  q: '<path class="s-fill" d="M33 15.5l-3-7 7.5 3.5 3-6 5.5 5.5 4-3.5 4 3.5 5.5-5.5 3 6 7.5-3.5-3 7z"/><circle class="s-fill" cx="50" cy="7" r="3.6"/>',
  k: '<path class="s-fill" d="M47.5 17v-4.5h-5v-5h5V3h5v4.5h5v5h-5V17z"/>',
  n: '<path class="s-fill" d="M66.5 78C73 58 71 33 55 22.5 53.5 18 51 14.5 47.5 12c-1 3.5-1.5 6-1.5 8.5C37 25 33 33 28 43.5c-3 5-4 8.5-2 11.5 2 3 5.5 3.5 8.5 1.5 3-2 5-3.5 9-4 3-.4 5.5-1 7.5-2.5C50 60 36 64 33.5 78z"/><path class="s-cut" d="M55 24.5c10 11 12 30 8 49M51 30c4 3 6 7 6.5 12"/><circle class="s-eye" cx="42" cy="32.5" r="2"/><circle class="s-eye" cx="29.5" cy="50" r="1.2"/>',
};
function outline(part) {
  let right = `M${50 + part[0][0]} ${part[0][1]}`, back = '', from = part[0];
  for (const s of part.slice(1)) {
    if (s.length === 2) { right += `L${50 + s[0]} ${s[1]}`; back = `L${50 - from.at(-2)} ${from.at(-1)}` + back; }
    else { right += `C${50 + s[0]} ${s[1]} ${50 + s[2]} ${s[3]} ${50 + s[4]} ${s[5]}`; back = `C${50 - s[2]} ${s[3]} ${50 - s[0]} ${s[1]} ${50 - from.at(-2)} ${from.at(-1)}` + back; }
    from = s;
  }
  return `<path class="s-fill" d="${right}${back}Z"/>`;
}
const inside = Object.fromEntries('kqrbnp'.split('').map(k => [k, [...FOOT, ...(TURNED[k] || [])].map(outline).join('') + (OVER[k] || '')]));
const svg = (text, look) => { const box = document.createElement('div'); box.innerHTML = `<svg viewBox="16 0 68 98" class="${look}" aria-hidden="true">${text}</svg>`; return box.firstChild; };
export const piece = (color, kind) => svg(inside[kind], `c-piece s-${color}`);
// The light on the pieces, one time for the whole page. It must stay drawn, so it has no size instead of being hidden
const shade = (id, stops) => `<linearGradient id="${id}" gradientUnits="userSpaceOnUse" x1="24" x2="76" y1="0" y2="0">${stops.map(([at, color]) => `<stop offset="${at}" stop-color="${color}"/>`).join('')}</linearGradient>`;
export function light() {
  if (document.getElementById('s-white')) return;
  const box = svg(`<defs>${shade('s-white', [[0, '#a9acc2'], [.3, '#ffffff'], [.52, '#eceef7'], [.78, '#b4b8d0'], [1, '#8487a3']])}${shade('s-black', [[0, '#14151f'], [.3, '#7d8099'], [.5, '#3a3c4d'], [.75, '#1b1c27'], [1, '#0b0c13']])}</defs>`, 's-light');
  document.body.append(box);
}
