// A small drawn view of the wild for the two ways out: flat facets, like the game itself. It is a wide
// strip with the gate and the sun or moon on its right side, which is the side that is kept when it is cut.

const NS = 'http://www.w3.org/2000/svg';
const LOOKS = {
  day: { sky: ['#6fc0ee', '#e8f4ee'], far: ['#9cc3cf', '#84b0be'], hill: ['#8dbb62', '#7aa954', '#6a9a49'], trunk: '#5b3a26', fir: ['#3f7a4a', '#2f6440'], path: '#c9a877', light: '#fff3c4', gate: '#5b3a26', lamp: '#ffd98a' },
  night: { sky: ['#0d1c3a', '#38598a'], far: ['#2b4a76', '#233f68'], hill: ['#2f5a63', '#264c57', '#1e3f4b'], trunk: '#1b2030', fir: ['#1d4450', '#163642'], path: '#5a5f78', light: '#eaf2ff', gate: '#241c20', lamp: '#ffc35c' },
};
const GATE = 452;

export function landscape(time) {
  const C = LOOKS[time] || LOOKS.day, svg = document.createElementNS(NS, 'svg');
  svg.setAttribute('viewBox', '0 0 640 170'); svg.setAttribute('preserveAspectRatio', 'xMaxYMid slice'); svg.setAttribute('class', 'landscape'); svg.setAttribute('aria-hidden', 'true');
  const poly = (points, fill) => `<polygon points="${points}" fill="${fill}"/>`, G = GATE;
  const fir = (x, y, s) => poly(`${x - 2 * s},${y} ${x + 2 * s},${y} ${x + 2 * s},${y - 8 * s} ${x - 2 * s},${y - 8 * s}`, C.trunk) + [0, 1, 2].map((i) => { const w = (13 - i * 3) * s, b = y - (6 + i * 11) * s, t = b - 18 * s; return poly(`${x - w},${b} ${x},${t} ${x},${b}`, C.fir[0]) + poly(`${x},${b} ${x},${t} ${x + w},${b}`, C.fir[1]); }).join('');
  const stars = time === 'night' ? [[60, 30], [128, 58], [190, 34], [262, 52], [318, 28], [372, 62], [420, 34], [500, 42], [618, 78], [530, 84]].map(([x, y], i) => poly(`${x},${y - 2.4} ${x + 1.9},${y} ${x},${y + 2.4} ${x - 1.9},${y}`, i % 3 ? '#cfe0ff' : '#ffffff')).join('') : '';
  const orb = time === 'night' ? `<path d="M574 28a21 21 0 1 0 16 35a18 18 0 0 1-16-35z" fill="${C.light}"/>` : poly('572,28 587,33 594,47 589,61 575,68 560,62 553,48 558,34', C.light);
  const lamp = (x) => poly(`${x - 3},98 ${x + 3},98 ${x + 3},107 ${x - 3},107`, C.lamp);
  svg.innerHTML = `<defs><linearGradient id="sky-${time}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${C.sky[0]}"/><stop offset="1" stop-color="${C.sky[1]}"/></linearGradient></defs>`
    + `<rect width="640" height="170" fill="url(#sky-${time})"/>${stars}${orb}`
    + poly('0,96 60,70 130,98 190,62 262,100 330,66 392,98 440,76 510,102 566,80 640,100 640,130 0,130', C.far[0]) + poly('190,62 262,100 214,106 180,90', C.far[1]) + poly('330,66 392,98 346,104 322,88', C.far[1]) + poly('566,80 640,100 580,106', C.far[1])
    + poly('0,112 140,102 300,112 470,104 640,112 640,170 0,170', C.hill[0]) + fir(350, 116, 0.8) + fir(384, 112, 0.6) + fir(530, 112, 0.7) + fir(612, 116, 1) + fir(270, 114, 0.7)
    + poly('0,134 200,122 420,126 640,120 640,170 0,170', C.hill[1]) + poly('0,158 260,146 640,152 640,170 0,170', C.hill[2])
    + poly(`${G - 9},128 ${G + 9},128 ${G + 52},170 ${G - 52},170`, C.path)
    + poly(`${G - 34},134 ${G - 27},134 ${G - 28},84 ${G - 33},84`, C.gate) + poly(`${G + 27},134 ${G + 34},134 ${G + 33},84 ${G + 28},84`, C.gate) + poly(`${G - 44},84 ${G},76 ${G + 44},84 ${G + 44},90 ${G},82 ${G - 44},90`, C.gate) + lamp(G - 21) + lamp(G + 21)
    + fir(326, 164, 1.5) + fir(622, 164, 1.4);
  return svg;
}
