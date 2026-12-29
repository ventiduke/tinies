// The map of the wild: everything the player has seen, painted on a sheet of paper, with the names of the country,
// roads, towns, landmarks and the player's own pins. Out there Tab opens it, at home it hangs in the map room.
// mapLand.js paints the land. The signs on top are drawn here. What it shows comes from the seed
// (src/core/trip/world.js), the list of squares seen, and the pins (map.js).

import { about, known, pinAt, withPin } from '../core/trip/map.js';
import { createWorld } from '../core/trip/world.js';
import { h, button, sheet } from './parts.js';
import { icon, iconPath } from './icons.js';
import { createMapLand } from './mapLand.js';

const NS = 'http://www.w3.org/2000/svg', RATIO = 1.35;
/** How a place looks from the side, on a field of 24 with its foot at 21: pairs of points and colour. */
const HUT = (x, y, w, wall, roof) => [`${x},${y} ${x},${y - w * 0.7} ${x + w},${y - w * 0.7} ${x + w},${y} ${wall}`, `${x - w * 0.18},${y - w * 0.62} ${x + w / 2},${y - w * 1.35} ${x + w * 1.18},${y - w * 0.62} ${roof}`], TENT = (x, y, w, c, d) => [`${x},${y} ${x + w / 2},${y - w} ${x + w},${y} ${c}`, `${x + w * 0.36},${y} ${x + w / 2},${y - w * 0.55} ${x + w * 0.64},${y} ${d}`], STONE = (x, y, w, t, c) => [`${x},${y} ${x + w * 0.15},${y - t} ${x + w * 0.8},${y - t - 1.5} ${x + w},${y} ${c}`];
const PLACES = {
  quarry: ['1,21 5,10 9,15 12,3 16,13 20,8 23,21 #5a5a70', '12,3 16,13 12,21 9,15 #8a8aa6', '6,17 9,16 9,18 #ff5a3a', '15,16 18,17 15,18 #ff5a3a'],
  burntNest: ['1,15 23,15 20,21 4,21 #5a3a2c', '3,15 12,9 21,15 12,17 #7a5238', '5,12 2,3 8,9 #3a2a30', '19,12 22,3 16,9 #3a2a30', '9,13 11,12.500 11,14 #ff5a3a', '13,12.500 15,13 13,14 #ff5a3a'],
  silentCourt: ['3,21 3,6 7,6 7,21 #8f8b7c', '17,21 17,6 21,6 21,21 #8f8b7c', '2,3 22,3 22,7 2,7 #a8a390', '9,21 9,11 15,11 15,21 #4a4a4c', '10.500,14 13.500,14 12,16.500 #ff5a3a'],
  village: [...HUT(2, 21, 8, '#ecdcb8', '#b2553a'), ...HUT(13, 21, 8, '#e2cfa6', '#8c4433'), ...HUT(7.5, 13, 7, '#f2e4c4', '#c46a44')],
  harbour: [...HUT(3, 17, 8, '#ecdcb8', '#3f7f93'), '15,17 15,3 16,3 16,17 #6b4a33', '16.5,4 22,14 16.5,14 #f4ecd9', '9,18 23,18 20,22 12,22 #8a5a38'],
  shipyard: ['2,15 22,13 18,21 6,21 #7a5a44', '10,14 10,3 11.500,3 11.500,14 #5b4232', '12,4 19,10 12,11 #b8ab90', '5,17 8,17 8,19 6,19 #3a2c26'],
  camp: [...TENT(2, 21, 11, '#5c9a58', '#2c4a34'), ...TENT(12, 21, 10, '#c98a3c', '#5b3a26')],
  snowcamp: [...HUT(3, 21, 9, '#8a5f42', '#f4f8fd'), ...TENT(13, 21, 9, '#d8e2ea', '#5a6a78')],
  market: ['2,21 2,12 12,12 12,21 #e8d0a0', '1,12 3,7 11,7 13,12 #d8412f', '5,12 6,7 8,7 9,12 #fff0ea', ...TENT(12.5, 21, 10, '#3f9a92', '#22504e')],
  stilts: [...HUT(3, 14, 9, '#a87a50', '#6d8a4a'), ...HUT(14, 16, 7, '#b88a5c', '#5c7a40'), '4,14 5,14 5,22 4,22 #5b4232', '10,14 11,14 11,22 10,22 #5b4232', '15,16 16,16 16,22 15,22 #5b4232', '19,16 20,16 20,22 19,22 #5b4232'],
  oldCity: ['2,21 2,9 5,6 7,9 8,21 #8f8b7c', '9,21 9,3 13,2 15,6 15,21 #a8a390', '17,21 17,11 20,9 22,13 22,21 #7f7b6e', '11,8 13,8 13,11 11,11 #4a4a4c', '11,14 13,14 13,17 11,17 #4a4a4c'],
  giants: ['7,21 7,10 10,8 14,8 17,10 17,21 #8b8f98', '8.500,8 9,2 15,2 15.500,8 #a2a6ae', '10,4.500 11.500,4.500 11.500,6 10,6 #3a3d44', '12.800,4.500 14.300,4.500 14.300,6 12.800,6 #3a3d44'],
  moonfall: ['1,18 6,21 18,21 23,18 18,16 6,16 #5d5861', '6,17 8,8 14,5 18,10 18,17 12,19 #cfd3e0', '14,5 18,10 18,17 13,12 #a4a9bd'],
  hollow: ['2,21 4,11 9,6 16,6 21,12 22,21 #5a5a5c', '8,21 9,14 12,11 15,14 16,21 #1d1a22', '9.500,16 11,16 11,17.500 9.500,17.500 #ff7ad0', '13,16 14.500,16 14.500,17.500 13,17.500 #ff7ad0'],
  greatTree: ['10,21 14,21 13.4,11 10.6,11 #5b3a26', '2,11 6,4 12,1 18,4 22,11 17,14 7,14 #3f7a3a', '6,4 12,1 18,4 12,8 #5c9a48'],
  arch: ['2,21 3.500,9 9,3 15,3 20.500,9 22,21 16.500,21 15,12 12,9 9,12 7.500,21 #77736c', '3.500,9 9,3 15,3 20.500,9 15,7 9,7 #6f9a48'],
  tower: ['7,21 7.500,2 13,4 15.500,9 16,21 #8e8b84', '13,4 15.500,9 16,21 13,21 #6d6a66', '9,6 11,6 11,9 9,9 #3c4142', '9,12 11,12 11,15 9,15 #3c4142', '18,21 18,15 22,17 22,21 #8e8b84'],
  giantLog: ['4,14 20,8 22,13 7,21 #8a5a38', '4,14 8,15.500 7,21 3,19 #d0a878', '13,9 14,5 16,9 #6b4329'],
  bridge: ['1,7 23,7 23,11 1,11 #8e8b84', '4,11 8,11 8,21 4,21 #77736c', '15,11 19,11 19,21 15,21 #77736c', '9,11 10,11 10,16 #5c9a48', '20.500,11 21.500,11 21,17 #5c9a48'],
  standingStones: ['2,21 3,11 6,10 7,21 #8b8f98', '9.500,21 10,5 14,4 15,21 #a2a6ae', '17.500,21 18,12 21,11 22,21 #8b8f98', '12.500,4.300 14,4 15,21 13,21 #7a7e88'],
  mill: ['9,21 10,9 14,9 15,21 #ecdcb8', '9,9 12,5 15,9 #8c4433', '11,9 3,2 5,1 13,8 #6b4a33', '13,8 20,1 21,3 12.500,10 #6b4a33', '13,9 20,16 18,17 11,10 #6b4a33', '12,10 4,17 3,15 11,8 #6b4a33'],
  turbines: ['11.300,21 11.700,8 12.300,8 12.700,21 #d8dde2', '12,8 11,0 13,0 #eef2f5', '12,8 20,12 19,14 #c4ccd4', '12,8 4,12 5,14 #c4ccd4'],
  watch: ['7,21 9,9 10.500,9 9,21 #6b4a33', '17,21 15,9 13.500,9 15,21 #6b4a33', '6,9 6,5 18,5 18,9 #8a5f42', '4,5 12,1 20,5 #5b3a26'],
  shrine: ['4,21 5,6 7,6 7,21 #b2452f', '17,21 17,6 19,6 20,21 #b2452f', '1,6 3,3 21,3 23,6 #8c3324', '5,10 19,10 19,11.500 5,11.500 #b2452f'],
  farm: [...HUT(2, 21, 11, '#b2452f', '#5b3a26'), '16,21 16,8 21,8 21,21 #a8a390', '15.500,8 18.500,5 21.500,8 #7f7b6e'],
  rocketfall: ['9,18 9,7 12,1 15,7 15,18 #d8dde2', '9,18 5,21 9,13 #d8412f', '15,18 19,21 15,13 #d8412f', '11,8 13,8 13,10 11,10 #3f7f93'],
  bones: ['2,21 3,9 5,8 5,21 #e8e0cc', '8,21 8,6 10,5 11,21 #e8e0cc', '14,21 14,6 16,7 16,21 #e8e0cc', '19,21 19,10 21,11 21,21 #e8e0cc', '3,9 9,5 16,6 21,11 15,8 9,7 #cfc4a8'],
  dome: ['2,21 4,12 9,7 15,7 20,12 22,21 #8fd0d8', '11,7 13,7 13,21 11,21 #5f8f98', '5,14 19,14 19,15 5,15 #5f8f98', '7,21 9,16 11,21 #5c9a48'],
  well: ['5,21 5,15 19,15 19,21 #8b8f98', '6,15 6,6 7.500,6 7.500,15 #6b4a33', '16.500,15 16.500,6 18,6 18,15 #6b4a33', '3,7 12,2 21,7 #8c4433'],
  oasis: ['11,21 12.500,8 14,8 13.500,21 #8a5f42', '13,8 4,6 2,11 #5c9a48', '13,8 22,6 23,11 #5c9a48', '13,8 7,2 14,3 20,2 #79ad54', '3,21 7,18 19,18 22,21 #5f9fb0'],
  icecave: ['1,21 4,10 10,5 17,7 23,21 #c4dcea', '4,10 10,5 12,12 #eef6fc', '8,21 9,15 12,12 15,15 16,21 #3c5a78'],
  smithy: [...HUT(3, 21, 12, '#77736c', '#4a4650'), '17,21 17,8 21,8 21,21 #5d5861', '6,21 6,16 10,16 10,21 #ff8a3c'],
  basalt: ['2,21 2,12 6,11 6,21 #5d5861', '6,21 6,6 10,5 10,21 #746d74', '10,21 10,3 14,2 14,21 #5d5861', '14,21 14,8 18,7 18,21 #746d74', '18,21 18,14 22,13 22,21 #5d5861'],
  treehouse: ['10,21 14,21 13.400,11 10.600,11 #5b3a26', '2,10 6,3 12,1 18,3 22,10 17,13 7,13 #3f7a3a', ...HUT(8.500, 12, 7, '#ecdcb8', '#b2553a')],
};
const poly = (points, fill, more = '') => `<polygon points="${points}" fill="${fill}"${more}/>`, shape = (list, more = '') => list.map((q) => { const at = q.lastIndexOf(' '); return poly(q.slice(0, at), q.slice(at + 1), more); }).join('');
const n1 = (v) => v.toFixed(1), safeText = (s) => s.replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[c]);
/** An uneven round patch, always the same for the same place. */
function blob(x, z, r, sides = 11) { const out = []; for (let i = 0; i < sides; i++) { const a = (i / sides) * Math.PI * 2, q = r * (1 + 0.1 * Math.sin(i * 2.4 + x * 0.7 + z)); out.push(`${n1(x + Math.sin(a) * q)},${n1(z + Math.cos(a) * q)}`); } return out.join(' '); }

/** @param get { db, camp(), trip(): the trip that runs or null, player(), onPins(list), onStart(key), toBuild(key): price and button for a start, note(): anything changed } */
export function createMapView(get) {
  const { db } = get, L = db.lands, S = L.cell, PINS = L.map.pins, paint = createMapLand(); let world = null, eye = null, picked = null, live = null, last = { t: 0, x: 0, y: 0 };
  const worldNow = () => { const m = get.trip(), seed = get.camp().wild.seed; if (m) return m.world; if (world?.seed !== seed) world = createWorld(db, seed); return world; };
  const pinsNow = () => { const m = get.trip(); return m ? m.map.pins : get.camp().wild.pins; };
  /** Every square on the map: what was seen, and the middle. Counted once for each time it is opened. */
  function cellsNow() {
    const w = worldNow(), m = get.trip(), seen = m ? [...m.map.seen] : get.camp().wild.seen, n = Math.round(w.middle.half / S), out = seen.map((k) => w.cell(...k.split(',').map(Number))); for (let i = -n; i < n; i++) for (let j = -n; j < n; j++) out.push(w.cell(i, j)); return out;
  }

  function land(t) {
    const [x, z] = t.center, r = t.radius * 1.12; let s = poly(blob(x, z, r), t.id === 'marsh' ? '#7f9a78' : t.color);
    if (t.id === 'marsh') s += poly(blob(x - r * 0.15, z + r * 0.1, r * 0.62, 9), '#5f9fb0') + poly(blob(x + r * 0.55, z - r * 0.5, r * 0.22, 7), '#5f9fb0');
    if (t.id === 'shadedRocks') for (const [a, b, q] of [[-0.4, -0.2, 0.3], [0.25, -0.4, 0.36], [0.35, 0.35, 0.26], [-0.25, 0.45, 0.22]]) s += poly(blob(x + a * r, z + b * r, q * r, 6), '#7d8399') + poly(blob(x + a * r - 0.6, z + b * r - 1, q * r * 0.55, 5), '#9aa0b4');
    if (t.id === 'ashField') for (const [a, b] of [[-0.4, 0], [0.1, -0.35], [0.4, 0.2], [-0.1, 0.45]]) s += poly(`${n1(x + a * r - 1.6)},${n1(z + b * r + 2)} ${n1(x + a * r)},${n1(z + b * r - 3)} ${n1(x + a * r + 1.6)},${n1(z + b * r + 2)}`, '#e2683a');
    if (t.id === 'tallGrass' || t.id === 'sunlitClearing') for (let i = 0; i < 9; i++) { const a = i * 2.4, q = r * 0.27 * Math.sqrt(i); s += poly(`${n1(x + Math.sin(a) * q - 1.3)},${n1(z + Math.cos(a) * q + 1.8)} ${n1(x + Math.sin(a) * q)},${n1(z + Math.cos(a) * q - 2.4)} ${n1(x + Math.sin(a) * q + 1.3)},${n1(z + Math.cos(a) * q + 1.8)}`, t.id === 'tallGrass' ? '#7dbb4e' : '#efe08a'); }
    return s;
  }
  const spot = ([x, z], k, inner, cls = '') => `<g class="${cls}" transform="translate(${n1(x)} ${n1(z)}) scale(${k.toFixed(3)})">${inner}</g>`;
  /** A round sign with an icon in it, 24 wide. */
  const sign = (id, back, front) => `<circle r="13" fill="${back}" stroke="#14282e" stroke-width="2"/><g transform="translate(-8.500 -8.500) scale(.71)"><path d="${iconPath(id)}" fill="${front}"/></g>`;
  const word = (text, y, cls = '') => `<text class="name ${cls}" y="${y}">${safeText(text)}</text>`;
  /** A pin: a drop with its point on the place. */
  const pinShape = (def, on) => `<g class="drop${on ? ' on' : ''}"><path d="M0 0C-3-8-13-13-13-23a13 13 0 0 1 26 0C13-13 3-8 0 0z" fill="${def.color}" stroke="#14282e" stroke-width="2.200"/><g transform="translate(-8.500 -31.500) scale(.71)"><path d="${iconPath(def.icon)}" fill="#14282e"/></g></g>`;
  const pinDef = (id) => PINS.find((p) => p.id === id) || PINS[0];

  /** The names of the country, each across what is known of its region. */
  function countries(cells, k, free) {
    const w = worldNow(), all = new Map(); for (const c of cells) { const { a, b } = w.regions.at(...c.mid), key = `${a},${b}`; if (!all.has(key)) all.set(key, { a, b, n: 0, x: 0, z: 0 }); const q = all.get(key); q.n += 1; q.x += c.mid[0]; q.z += c.mid[1]; }
    return [...all.values()].filter((q) => q.n >= 5).map((q) => { const id = w.regions.kind(q.a, q.b), name = L.biomes.find((b) => b.id === id)?.name; if (!name) return ''; const size = Math.min(1.9, 0.85 + Math.sqrt(q.n) * 0.08), x = q.x / q.n, z = q.z / q.n, off = [0, -34, 34, -68, 68, -102, 102].find((by) => free(x / k, z / k + by, name.length * 10.5 * size, 22 * size)); return off == null ? '' : spot([x, z + off * k], k * size, word(name, 0, 'country')); }).join('');
  }

  /** The signs. `k`: metres in a pixel, so they stay the same size. */
  function signs(svg, cells, k) {
    const w = worldNow(), m = get.trip(), camp = get.camp(), awake = new Set([...camp.wild.gates, ...(m?.woke || [])]), starts = new Set(camp.wild.starts), me = m ? [get.player().pos[0], get.player().pos[2]] : null, from = camp.wild.from, close = k < 0.85, wide = k > 2;
    let s = `<g opacity=".85">${cells.map((c) => (c.land ? land(c.land) : '')).join('')}${w.middle.lands.map(land).join('')}</g>`;
    const place = (c, id, size, name, big = false) => spot(c.at, k * size, `${big ? '<circle r="17" cy="-1" fill="#e2543c" stroke="#3a1a16" stroke-width="1.600"/>' : ''}<g transform="translate(-12 -13)"><g stroke="#f7efdc" stroke-width="3.600" stroke-linejoin="round">${shape(PLACES[id] || PLACES.basalt)}</g><g stroke="#3b2c1a" stroke-width=".8" stroke-linejoin="round">${shape(PLACES[id] || PLACES.basalt)}</g></g>${name ? word(name, big ? 29 : 21, 'place') : ''}`);
    // A name that would run into another one is left out. Lairs and towns come first.
    const taken = [], names = [], fits = (c, text, size, y) => { const w2 = text.length * 3.7 * size + 4, x = c.at[0] / k, z = c.at[1] / k + y * size, box = [x - w2, z - 11 * size, x + w2, z + 5 * size]; if (names.some((b) => box[0] < b[2] && box[2] > b[0] && box[1] < b[3] && box[3] > b[1])) return ''; names.push(box); taken.push(box); return text; };
    for (const c of cells) if (c.town || c.mark?.boss) taken.push([c.at[0] / k - 20, c.at[1] / k - 22, c.at[0] / k + 20, c.at[1] / k + 14]);
    const nameOf = new Map(); for (const c of cells) if (c.mark?.boss) nameOf.set(c, fits(c, c.mark.name, wide ? 0.9 : 1.25, 29)); if (!wide) for (const c of cells) if (c.town) nameOf.set(c, fits(c, c.town.name, 1.7, 21)); if (close) for (const c of cells) if (c.mark && !c.mark.boss) nameOf.set(c, fits(c, c.mark.name, 1.25, 21));
    s += countries(cells, k, (x, z, w2, tall) => { const box = [x - w2, z - tall, x + w2, z + 4]; if (taken.some((b) => box[0] < b[2] && box[2] > b[0] && box[1] < b[3] && box[3] > b[1])) return false; taken.push(box); return true; });
    for (const c of cells) if (c.look) s += spot(c.at, k * 0.8, sign('hill', '#f7f1e3', '#4d5a3a'));
    for (const c of cells) if (c.mark) s += place(c, c.mark.id, wide ? 0.9 : 1.25, nameOf.get(c), !!c.mark.boss);
    for (const c of cells) if (c.town) s += place(c, c.town.id, wide ? 1.15 : 1.7, nameOf.get(c));
    s += spot(w.first.at, k, sign('home', '#ffc35c', '#4a2f12'));
    for (const c of cells) if (c.gate) s += spot(c.at, k, starts.has(c.key) ? sign('gate', '#a5e06f', '#1f3a16') : awake.has(c.key) ? sign('gate', '#ffc35c', '#4a2f12') : sign('gate', '#8b8f98', '#eceef2'));
    if (from) s += spot(w.cell(...from.split(',').map(Number)).at, k, '<path d="M-6 -17h12l-6 8z" fill="#fff" stroke="#14282e" stroke-width="2"/>');
    if (m) {
      const T = db.trip.ring; for (const q of m.sites) if (q.known && !q.nest.dead) s += spot([q.nest.pos[0], q.nest.pos[2]], k * 0.9, sign('nest', '#d8412f', '#fff0ea'));
      for (const f of m.field.foes) if (f.tagged && !f.dead) s += spot([f.pos[0], f.pos[2]], k * 0.7, sign('fear', '#7a2c22', '#ffd2c4'));
      if (m.ringOpen && m.drone.ringKnown) s += spot(T.at, k, sign('ring', '#ffc35c', '#4a2f12'));
    }
    { const l = get.lead?.(); if (l?.at && !l.done) s += spot(l.at, k * 1.15, sign(l.icon, '#ffcf5a', '#4a2f12')); }
    if (picked) s += spot(picked.at, k, '<circle class="chosen" r="19" fill="none" stroke="#14282e" stroke-width="5"/><circle class="chosen" r="19" fill="none" stroke="#fff" stroke-width="2.400"/>');
    for (const p of pinsNow()) s += spot(p.at, k * 1.1, pinShape(pinDef(p.kind)), 'pin');
    for (const q of m?.party?.mates.values() || []) if (q.active) s += spot([q.pos[0], q.pos[2]], k, `<circle r="11" fill="${q.color}" stroke="#14282e" stroke-width="3"/><text y="-17" text-anchor="middle" font-size="17" font-weight="700" fill="#fff" stroke="#14282e" stroke-width="4" paint-order="stroke">${q.name.replace(/[<>&"]/g, '')}</text>`, 'mate');
    if (me) s += spot(me, k, `<circle r="20" fill="#fff" opacity=".28"/><g transform="rotate(${n1(180 - (get.player().yaw * 180) / Math.PI)})"><path d="M0 -15 10 11 0 5 -10 11z" fill="#fff" stroke="#14282e" stroke-width="3" stroke-linejoin="round"/></g>`, 'me');
    svg.innerHTML = s;
  }

  /** What lies where somebody clicked. A sign takes the click if it is close, `reach` metres. In the middle it is one of its lands, or else the first gate. */
  function pick(w, x, z, reach) {
    const pin = pinAt(pinsNow(), [x, z + reach * 0.9], reach * 1.2), near = (at) => Math.hypot(at[0] - x, at[1] - z), cells = live.cells.filter((c) => !c.middle && (c.town || c.gate || c.mark || c.look) && near(c.at) < Math.max(reach, c.radius || 0)).sort((a, b) => near(a.at) - near(b.at)), c = cells[0] || w.cell(...w.square(x, z)); // a pin is as high as its picture
    if (pin) { const q = w.cell(...w.square(...pin.at)); return { ...pick2(w, q, ...pin.at, !q.middle && q.radius > 0 && Math.hypot(q.at[0] - pin.at[0], q.at[1] - pin.at[1]) < 1), at: pin.at.slice() }; }
    return pick2(w, c, x, z, !!cells[0]);
  }
  function pick2(w, c, x, z, sign) {
    if (!c.middle) return { key: c.key, at: sign ? c.at.slice() : [x, z], cell: c, sign, seen: false };
    const t = w.landAt([x, 0, z]), first = Math.hypot(w.first.at[0] - x, w.first.at[1] - z) < 14; return { key: first ? 'first' : t?.id || 'middle', at: first ? w.first.at.slice() : [x, z], cell: c, name: first ? null : t?.name || w.nameAt([x, 0, z]), first, seen: true };
  }

  /** What was clicked, and what can be done with it. */
  function side() {
    const w = worldNow(), camp = get.camp(), m = get.trip(), seen = m ? m.map.seen : new Set(camp.wild.seen), k = known(w, [...seen]), el = h('aside', 'side map-side');
    if (picked) {
      const c = picked.cell, there = picked.seen || seen.has(c.key), a = about(w, c), mine = pinAt(pinsNow(), picked.at, 1), me = m && get.player().pos, name = picked.name || (picked.sign || c.middle ? a.name : w.nameAt([picked.at[0], 0, picked.at[1]]));
      el.append(h('h3', '', there ? name : 'Not seen yet'), h('p', '', [picked.first ? 'Where every way begins.' : c.town?.haven && there && picked.sign ? 'Nobody hunts here. Its fire mends you all.' : a.tier.from && there ? `${a.tier.name}: tougher foes, better finds.` : '', me ? `${Math.round(Math.hypot(me[0] - picked.at[0], me[2] - picked.at[1]))} m from you.` : picked.first ? '' : `${a.metres} m from the gate at home.`].filter(Boolean).join(' ')));
      const who = there && picked.sign && c.mark?.boss && db.modes.foe[c.mark.boss], won = who ? camp.wild.beaten?.[who.id] || 0 : 0; if (who) el.append(h('p', 'big-word', icon('fear'), h('b', '', who.name), ` lives here, on every trip. Its hoard: ${L.lair.hearts + a.tier.hearts} heartstones.${won ? ` Beaten ${won === 1 ? 'once' : `${won} times`}.` : ''}`));
      const goal = get.lead?.(); if (goal?.at && !goal.done && goal.key === picked.key) el.append(h('p', 'big-word', icon(goal.icon), h('b', '', goal.name), ` ${goal.line}`));
      const key = picked.first ? null : picked.key, woken = key == null || camp.wild.gates.includes(key), start = key == null || camp.wild.starts.includes(key);
      if (there && (picked.first || (c.gate && picked.sign))) {
        if (!woken) el.append(h('p', 'hint', m?.woke.includes(key) ? 'It is awake.' : 'It sleeps. Go there and wake it.'));
        else if (!start) el.append(...(m ? [h('p', 'hint', 'It is awake: a way home. At home you can build a start here.')] : [h('p', '', 'It is awake: a way home. Build a start, and trips can begin here.'), get.toBuild(key)]));
        else if (m) el.append(h('p', 'hint', key ? 'Trips can start here.' : ''));
        else el.append(camp.wild.from === key ? h('span', 'sewn', 'Your trips start here') : button('Start trips here', () => { get.onStart(key); get.note(); }, 'main', { mapStart: key ?? 'first' }));
      }
      el.append(h('h4', '', mine ? 'Your pin' : 'Put a pin here'), h('div', 'pin-row', PINS.map((p) => { const on = mine?.kind === p.id, b = button([icon(p.icon), h('span', '', p.name)], () => { get.onPins(on ? pinsNow().filter((q) => q !== mine) : withPin(db, pinsNow(), p.id, picked.at)); get.note(); }, `pin-pick ${on ? 'on' : ''}`, { pin: p.id }); b.style.setProperty('--pin', p.color); b.setAttribute('aria-pressed', on); return b; })));
      if (mine) el.append(button('Take the pin away', () => { get.onPins(pinsNow().filter((q) => q !== mine)); get.note(); }, 'quiet', { unpin: '' }));
    } else el.append(h('h3', '', m ? w.nameAt(get.player().pos) : k.squares ? 'What you have seen' : 'Mostly empty, for now'), h('p', '', k.squares > 3 ? `${document.body.dataset.touch ? 'Tap' : 'Click'} a place to see what it is, or to put a pin there. Out there a pin shows as a light, and on the compass.` : 'The map fills in where you walk and where the drone flies.'));
    if (picked) return el;
    const starts = camp.wild.starts, row = (pic, text) => h('div', 'map-line', pic, text), dot = (id, cls) => h('span', `map-dot ${cls}`, icon(id)), much = (n, one, many) => row(h('b', '', String(n)), n === 1 ? one : many), pins = pinsNow().length;
    el.append(h('div', 'map-lines', much(k.squares, 'place seen', 'places seen'), much(k.towns, 'town or ruin', 'towns and ruins'), much(k.marks, 'landmark', 'landmarks'), starts.length ? row(dot('gate', 'start'), 'a start: trips can begin there') : null, row(dot('gate', 'lit'), 'awake: a way home'), row(dot('gate', ''), 'an old gate, asleep'), row(dot('hill', 'look'), 'a lookout: you see far'), m ? row(dot('nest', 'foe'), 'a nest you know of') : null, pins > 1 ? button(`Take all ${pins} pins away`, () => { get.onPins([]); get.note(); }, 'quiet small', { unpinAll: '' }) : null));
    return el;
  }

  /** What is in view when it opens: all of it, or what is around the player if that is too wide to read. */
  function start(cells) {
    const xs = cells.flatMap((c) => [c.box[0], c.box[2]]), zs = cells.flatMap((c) => [c.box[1], c.box[3]]), goal = get.lead?.(), more = goal?.at && !goal.done ? [xs.push(goal.at[0]), zs.push(goal.at[1])] : null, x0 = Math.min(...xs), x1 = Math.max(...xs), z0 = Math.min(...zs), z1 = Math.max(...zs), most = S * 16, w = Math.max(S * 6, Math.max(x1 - x0, (z1 - z0) * RATIO) + S * 0.6), me = get.trip() ? [get.player().pos[0], get.player().pos[2]] : worldNow().first.at;
    return w > most ? { x: me[0], z: me[1], w: most } : { x: (x0 + x1) / 2, z: (z0 + z1) / 2, w };
  }

  return {
    /** Look at all of it again, with nothing chosen. */
    fresh() { eye = null; picked = null; },
    panel(onClose, more = null) {
      const svg = document.createElementNS(NS, 'svg'), canvas = h('canvas', 'map-land'), scale = h('div', 'map-scale', h('i'), h('span')), zoomer = h('div', 'map-zoom'), paper = h('div', 'paper', canvas, svg, h('div', 'map-rose', h('b', '', 'N'), h('i')), scale, zoomer), cells = cellsNow(), touch = !!document.body.dataset.touch;
      const s = sheet('Map', `${get.trip() && !get.trip().party ? 'The world waits. ' : ''}${touch ? 'Drag to move, two fingers to come closer.' : 'Drag to move, wheel to come closer, double-click for a pin.'}`, onClose, 'wide map-sheet'); live = { cells }; eye ||= start(cells); let waits = 0;
      svg.setAttribute('preserveAspectRatio', 'xMidYMid meet'); svg.setAttribute('class', 'map'); svg.setAttribute('aria-label', 'Map of the wild');
      const perMetre = () => Math.min((paper.clientWidth || 720) / eye.w, (paper.clientHeight || 533) / (eye.w / RATIO));
      function draw() {
        svg.setAttribute('viewBox', `${n1(eye.x - eye.w / 2)} ${n1(eye.z - eye.w / 2 / RATIO)} ${n1(eye.w)} ${n1(eye.w / RATIO)}`); const by = perMetre(), long = [20, 50, 100, 200, 500, 1000].find((m) => m * by > 60) || 1000; signs(svg, cells, 1 / by); scale.firstChild.style.width = `${long * by}px`; scale.lastChild.textContent = `${long} m`; ground();
      }
      function ground() { if (!paper.isConnected || !paper.clientWidth) return; const more = paint.draw(canvas, worldNow(), cells, { x: eye.x, z: eye.z, scale: perMetre() }); if (more && !waits) waits = requestAnimationFrame(() => { waits = 0; ground(); }); }
      const zoom = (x, z, by) => { const q = Math.min(S * 60, Math.max(S * 2.2, eye.w * by)) / eye.w; eye = { x: x + (eye.x - x) * q, z: z + (eye.z - z) * q, w: eye.w * q }; draw(); };
      const step = (label, by, cls) => { const b = button(label, () => zoom(eye.x, eye.z, by), 'quiet', { zoom: cls }); b.setAttribute('aria-label', cls === 'in' ? 'Closer' : 'Farther'); return b; }, whole = button(icon('full'), () => { eye = start(cells); draw(); }, 'quiet', { zoom: 'all' }); whole.setAttribute('aria-label', 'Back to the start'); zoomer.append(step('+', 1 / 1.5, 'in'), step('−', 1.5, 'out'), whole);
      const at = (e) => { const r = paper.getBoundingClientRect(), by = perMetre() * (r.width / paper.clientWidth); return [eye.x + (e.clientX - r.x - r.width / 2) / by, eye.z + (e.clientY - r.y - r.height / 2) / by]; };
      let held = null, moved = 0; const pinch = new Map(), apart = () => { const [a, b] = [...pinch.values()]; return Math.hypot(a[0] - b[0], a[1] - b[1]); };
      svg.addEventListener('pointerdown', (e) => { pinch.set(e.pointerId, [e.clientX, e.clientY]); svg.setPointerCapture(e.pointerId); if (pinch.size === 2) { held = null; return; } held = [e.clientX, e.clientY]; moved = 0; });
      svg.addEventListener('pointermove', (e) => { if (pinch.size === 2 && pinch.has(e.pointerId)) { const was = apart(); pinch.set(e.pointerId, [e.clientX, e.clientY]); zoom(eye.x, eye.z, was / Math.max(20, apart())); return; } if (!held) return; const [ax, az] = at({ clientX: held[0], clientY: held[1] }), [bx, bz] = at(e); moved += Math.hypot(e.clientX - held[0], e.clientY - held[1]); if (moved < 6) return; eye.x -= bx - ax; eye.z -= bz - az; held = [e.clientX, e.clientY]; draw(); });
      for (const end of ['pointerup', 'pointercancel']) svg.addEventListener(end, (e) => pinch.delete(e.pointerId));
      svg.addEventListener('pointerup', (e) => {
        if (held && moved < 6) {
          const now = performance.now(), twice = now - last.t < 380 && Math.hypot(e.clientX - last.x, e.clientY - last.y) < 12, was = picked, c = twice && was ? was : pick(worldNow(), ...at(e), 16 / perMetre()); last = { t: twice ? 0 : now, x: e.clientX, y: e.clientY };
          picked = c; if (twice) { const mine = pinAt(pinsNow(), c.at, 1); get.onPins(mine ? pinsNow().filter((q) => q !== mine) : withPin(db, pinsNow(), 'go', c.at)); }
          held = null; get.note();
        } held = null;
      });
      svg.addEventListener('wheel', (e) => { e.preventDefault(); zoom(...at(e), e.deltaY > 0 ? 1.15 : 1 / 1.15); }, { passive: false });
      new ResizeObserver(() => { if (paper.isConnected) draw(); }).observe(paper); draw();
      const words = side(); if (more) words.append(more); s.body.classList.add('map-body'); s.body.append(paper, words);
      return s.el;
    },
  };
}
