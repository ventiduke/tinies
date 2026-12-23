// A small drawn view of the wild for the two ways out: flat facets, like the game itself.

const NS = 'http://www.w3.org/2000/svg';
const LOOKS = {
  day: { sky: ['#6fc0ee', '#e8f4ee'], far: ['#9cc3cf', '#84b0be'], hill: ['#8dbb62', '#7aa954', '#6a9a49'], trunk: '#5b3a26', fir: ['#3f7a4a', '#2f6440'], path: '#c9a877', light: '#fff3c4', gate: '#5b3a26', lamp: '#ffd98a' },
  night: { sky: ['#0d1c3a', '#38598a'], far: ['#2b4a76', '#233f68'], hill: ['#2f5a63', '#264c57', '#1e3f4b'], trunk: '#1b2030', fir: ['#1d4450', '#163642'], path: '#5a5f78', light: '#eaf2ff', gate: '#241c20', lamp: '#ffc35c' },
};

export function landscape(time) {
  const C = LOOKS[time] || LOOKS.day, svg = document.createElementNS(NS, 'svg');
  svg.setAttribute('viewBox', '0 0 360 200'); svg.setAttribute('preserveAspectRatio', 'xMidYMid slice'); svg.setAttribute('class', 'landscape'); svg.setAttribute('aria-hidden', 'true');
  const poly = (points, fill) => `<polygon points="${points}" fill="${fill}"/>`;
  const fir = (x, y, s) => poly(`${x - 2 * s},${y} ${x + 2 * s},${y} ${x + 2 * s},${y - 8 * s} ${x - 2 * s},${y - 8 * s}`, C.trunk) + [0, 1, 2].map((i) => { const w = (13 - i * 3) * s, b = y - (6 + i * 11) * s, t = b - 18 * s; return poly(`${x - w},${b} ${x},${t} ${x},${b}`, C.fir[0]) + poly(`${x},${b} ${x},${t} ${x + w},${b}`, C.fir[1]); }).join('');
  const stars = time === 'night' ? [[40, 30], [92, 52], [140, 22], [196, 44], [232, 18], [318, 66], [64, 78], [272, 88]].map(([x, y], i) => poly(`${x},${y - 2} ${x + 1.6},${y} ${x},${y + 2} ${x - 1.6},${y}`, i % 3 ? '#cfe0ff' : '#ffffff')).join('') : '';
  const orb = time === 'night' ? `<path d="M296 26a20 20 0 1 0 15 33a17 17 0 0 1-15-33z" fill="${C.light}"/>` : poly('292,20 306,25 313,38 308,52 295,58 281,53 274,40 279,26', C.light);
  const lamp = (x) => poly(`${x - 3},114 ${x + 3},114 ${x + 3},122 ${x - 3},122`, C.lamp);
  svg.innerHTML = `<defs><linearGradient id="sky-${time}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${C.sky[0]}"/><stop offset="1" stop-color="${C.sky[1]}"/></linearGradient></defs>`
    + `<rect width="360" height="200" fill="url(#sky-${time})"/>${stars}${orb}`
    + poly('0,120 46,86 90,112 136,74 190,116 236,88 290,118 330,92 360,108 360,150 0,150', C.far[0]) + poly('136,74 190,116 150,122 120,104', C.far[1]) + poly('46,86 90,112 52,120', C.far[1]) + poly('236,88 290,118 246,122', C.far[1])
    + poly('0,132 80,120 180,130 280,118 360,130 360,200 0,200', C.hill[0]) + fir(34, 140, 1.1) + fir(70, 134, 0.8) + fir(322, 138, 1.2) + fir(288, 130, 0.75) + fir(108, 130, 0.6)
    + poly('0,156 110,142 240,146 360,140 360,200 0,200', C.hill[1]) + poly('0,182 140,170 360,176 360,200 0,200', C.hill[2])
    + poly('172,146 188,146 226,200 134,200', C.path)
    + poly('150,150 156,150 155,104 151,104', C.gate) + poly('204,150 210,150 209,104 205,104', C.gate) + poly('142,104 180,97 218,104 218,109 180,102 142,109', C.gate) + lamp(161) + lamp(199)
    + fir(18, 196, 1.7) + fir(346, 194, 1.6);
  return svg;
}
