// The map of the wild, drawn as a sheet of paper: the squares the player has seen, with their land, woods and
// landmarks, and a side with what was clicked. Out there Tab opens it, at home it hangs in the map room.
// What it shows comes from the seed (src/core/trip/world.js) and the list of squares seen (map.js).

import { about, known } from '../core/trip/map.js';
import { createWorld } from '../core/trip/world.js';
import { waterAt } from '../core/trip/ground.js';
import { h, button, sheet } from './parts.js';
import { icon, iconPath } from './icons.js';

const NS = 'http://www.w3.org/2000/svg';
const TREES = { sunlitClearing: '#7f9f45', tallGrass: '#5d8a3e', marsh: '#6d9a63', ashField: '#6b5f58', shadedRocks: '#3f6b4c' };
/** How a landmark looks from the side, on a field of 24 with its foot at 21: pairs of points and colour. */
const MARKS = {
  quarry: ['1,21 5,10 9,15 12,3 16,13 20,8 23,21 #5a5a70', '12,3 16,13 12,21 9,15 #8a8aa6', '6,17 9,16 9,18 #ff5a3a', '15,16 18,17 15,18 #ff5a3a'],
  burntNest: ['1,15 23,15 20,21 4,21 #5a3a2c', '3,15 12,9 21,15 12,17 #7a5238', '5,12 2,3 8,9 #3a2a30', '19,12 22,3 16,9 #3a2a30', '9,13 11,12.500 11,14 #ff5a3a', '13,12.500 15,13 13,14 #ff5a3a'],
  silentCourt: ['3,21 3,6 7,6 7,21 #8f8b7c', '17,21 17,6 21,6 21,21 #8f8b7c', '2,3 22,3 22,7 2,7 #a8a390', '9,21 9,11 15,11 15,21 #4a4a4c', '10.500,14 13.500,14 12,16.500 #ff5a3a'],
  greatTree: ['10,21 14,21 13.4,11 10.6,11 #5b3a26', '2,11 6,4 12,1 18,4 22,11 17,14 7,14 #3f7a3a', '6,4 12,1 18,4 12,8 #5c9a48'],
  arch: ['2,21 3.500,9 9,3 15,3 20.500,9 22,21 16.500,21 15,12 12,9 9,12 7.500,21 #77736c', '3.500,9 9,3 15,3 20.500,9 15,7 9,7 #6f9a48'],
  tower: ['7,21 7.500,2 13,4 15.500,9 16,21 #8e8b84', '13,4 15.500,9 16,21 13,21 #6d6a66', '9,6 11,6 11,9 9,9 #3c4142', '9,12 11,12 11,15 9,15 #3c4142', '18,21 18,15 22,17 22,21 #8e8b84'],
  giantLog: ['4,14 20,8 22,13 7,21 #8a5a38', '4,14 8,15.500 7,21 3,19 #d0a878', '13,9 14,5 16,9 #6b4329'],
  bridge: ['1,7 23,7 23,11 1,11 #8e8b84', '4,11 8,11 8,21 4,21 #77736c', '15,11 19,11 19,21 15,21 #77736c', '9,11 10,11 10,16 #5c9a48', '20.500,11 21.500,11 21,17 #5c9a48'],
  standingStones: ['2,21 3,11 6,10 7,21 #8b8f98', '9.500,21 10,5 14,4 15,21 #a2a6ae', '17.500,21 18,12 21,11 22,21 #8b8f98', '12.500,4.300 14,4 15,21 13,21 #7a7e88'],
};
const poly = (points, fill, more = '') => `<polygon points="${points}" fill="${fill}"${more}/>`;
const n1 = (v) => v.toFixed(1);
const DOTS = 30, mixed = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t), PAPER = { low: [168, 190, 115], dry: [190, 178, 120], stone: [150, 146, 138], snow: [240, 240, 236], water: [92, 156, 184], deep: [70, 128, 162] };
/** The lie of the land in a square as a small picture, lit from the upper left: hills, bare tops, rivers. */
const sheets = new Map();
function landPicture(w, c) {
  const id = `${w.seed} ${c.key}`; if (sheets.has(id)) return sheets.get(id);
  const canvas = document.createElement('canvas'), pen = canvas.getContext('2d'), step = (c.box[2] - c.box[0]) / DOTS; canvas.width = canvas.height = DOTS; const img = pen.createImageData(DOTS, DOTS);
  for (let j = 0; j < DOTS; j++) for (let i = 0; i < DOTS; i++) {
    const x = c.box[0] + (i + 0.5) * step, z = c.box[1] + (j + 0.5) * step, y = w.heightAt(x, z), sea = waterAt(w, x, z), light = 1 + Math.max(-0.4, Math.min(0.28, (w.heightAt(x + 1.5, z + 1.5) - w.heightAt(x - 1.5, z - 1.5)) * 0.13));
    let color = sea ? mixed(PAPER.water, PAPER.deep, Math.min(1, -y / 1.5)) : y < 14 ? mixed(PAPER.low, PAPER.dry, Math.max(0, (y - 5) / 9)) : y < 26 ? mixed(PAPER.dry, PAPER.stone, (y - 14) / 12) : mixed(PAPER.stone, PAPER.snow, Math.min(1, (y - 26) / 8));
    const k = (j * DOTS + i) * 4; for (let n = 0; n < 3; n++) img.data[k + n] = Math.min(255, color[n] * (sea ? 1 : light)); img.data[k + 3] = 255;
  }
  pen.putImageData(img, 0, 0); const url = canvas.toDataURL(); sheets.set(id, url); return url;
}
/** An uneven round patch, always the same for the same place. */
function blob(x, z, r, sides = 11) { const out = []; for (let i = 0; i < sides; i++) { const a = (i / sides) * Math.PI * 2, q = r * (1 + 0.1 * Math.sin(i * 2.4 + x * 0.7 + z)); out.push(`${n1(x + Math.sin(a) * q)},${n1(z + Math.cos(a) * q)}`); } return out.join(' '); }

/** @param get { db, camp(), trip(): the trip that runs or null, player(), onFlag(at), onStart(key), note(): anything changed } */
export function createMapView(get) {
  const { db } = get, L = db.lands, S = L.cell; let world = null, eye = null, picked = null;
  const worldNow = () => { const m = get.trip(), seed = get.camp().wild.seed; if (m) return m.world; if (world?.seed !== seed) world = createWorld(db, seed); return world; };

  function land(t) {
    const [x, z] = t.center, r = t.radius * 1.12; let s = poly(blob(x, z, r), t.id === 'marsh' ? '#7f9a78' : t.color);
    if (t.id === 'marsh') s += poly(blob(x - r * 0.15, z + r * 0.1, r * 0.62, 9), '#5f9fb0') + poly(blob(x + r * 0.55, z - r * 0.5, r * 0.22, 7), '#5f9fb0');
    if (t.id === 'shadedRocks') for (const [a, b, q] of [[-0.4, -0.2, 0.3], [0.25, -0.4, 0.36], [0.35, 0.35, 0.26], [-0.25, 0.45, 0.22]]) s += poly(blob(x + a * r, z + b * r, q * r, 6), '#7d8399') + poly(blob(x + a * r - 0.6, z + b * r - 1, q * r * 0.55, 5), '#9aa0b4');
    if (t.id === 'ashField') for (const [a, b] of [[-0.4, 0], [0.1, -0.35], [0.4, 0.2], [-0.1, 0.45]]) s += poly(`${n1(x + a * r - 1.6)},${n1(z + b * r + 2)} ${n1(x + a * r)},${n1(z + b * r - 3)} ${n1(x + a * r + 1.6)},${n1(z + b * r + 2)}`, '#e2683a');
    if (t.id === 'tallGrass' || t.id === 'sunlitClearing') for (let i = 0; i < 9; i++) { const a = i * 2.4, q = r * 0.27 * Math.sqrt(i); s += poly(`${n1(x + Math.sin(a) * q - 1.3)},${n1(z + Math.cos(a) * q + 1.8)} ${n1(x + Math.sin(a) * q)},${n1(z + Math.cos(a) * q - 2.4)} ${n1(x + Math.sin(a) * q + 1.3)},${n1(z + Math.cos(a) * q + 1.8)}`, t.id === 'tallGrass' ? '#7dbb4e' : '#efe08a'); }
    return s;
  }
  const lie = (c) => `<image href="${landPicture(worldNow(), c)}" x="${c.box[0] - 0.4}" y="${c.box[1] - 0.4}" width="${S + 0.8}" height="${S + 0.8}" preserveAspectRatio="none"/>`;
  function groundOf(c) {
    if (c.middle) return lie(c);
    let s = lie(c);
    if (c.land) s += `<g opacity=".8">${land(c.land)}</g>`; else if (c.gate || c.mark) s += poly(blob(...c.at, c.radius), '#c2ab78');
    // Its real trees. Each is one point of a single shape, so a wide map stays quick.
    const color = c.wood?.color || TREES[c.land?.id] || '#5d8a3e', size = c.wood ? 3.3 : 2.4;
    return `${s}<path fill="${color}" stroke="#3b4a2c" stroke-opacity=".35" stroke-width=".5" d="${c.trees.map(({ at: [x, z] }) => `M${n1(x - size)} ${n1(z + size * 0.8)}L${n1(x)} ${n1(z - size * 1.3)}L${n1(x + size)} ${n1(z + size * 0.8)}Z`).join('')}"/>`;
  }
  const spot = ([x, z], k, inner, cls = '') => `<g class="${cls}" transform="translate(${n1(x)} ${n1(z)}) scale(${k.toFixed(3)})">${inner}</g>`;
  /** A round sign with an icon in it, 24 wide. */
  const sign = (id, back, front) => `<circle r="13" fill="${back}" stroke="#14282e" stroke-width="2"/><g transform="translate(-8.500 -8.500) scale(.71)"><path d="${iconPath(id)}" fill="${front}"/></g>`;

  function draw(svg) {
    const w = worldNow(), m = get.trip(), camp = get.camp(), seen = m ? [...m.map.seen] : camp.wild.seen, cells = seen.map((k) => w.cell(...k.split(',').map(Number))), n = Math.round(w.middle.half / S), middle = [];
    for (let i = -n; i < n; i++) for (let j = -n; j < n; j++) middle.push(w.cell(i, j));
    const all = [...middle, ...cells], awake = new Set([...camp.wild.gates, ...(m?.woke || [])]), me = m ? [get.player().pos[0], get.player().pos[2]] : null, from = camp.wild.from;
    if (!eye) { // all of it, or what is around the player if that is too wide to read
      const pts = [...all.flatMap((c) => [[c.box[0], c.box[1]], [c.box[2], c.box[3]]])], xs = pts.map((p) => p[0]), zs = pts.map((p) => p[1]), x0 = Math.min(...xs), x1 = Math.max(...xs), z0 = Math.min(...zs), z1 = Math.max(...zs), wide = Math.max(x1 - x0, (z1 - z0) * 1.35) + S;
      eye = { x: (x0 + x1) / 2, z: (z0 + z1) / 2, w: Math.max(S * 6, wide) }; const most = S * 15; if (eye.w > most) eye = { x: (me || w.first.at)[0], z: (me || w.first.at)[1], w: most };
    }
    const k = eye.w / 720; svg.setAttribute('viewBox', `${n1(eye.x - eye.w / 2)} ${n1(eye.z - eye.w / 2.7)} ${n1(eye.w)} ${n1(eye.w / 1.35)}`);
    const edge = (c, by, fill) => `<rect x="${c.box[0] - by}" y="${c.box[1] - by}" width="${S + by * 2}" height="${S + by * 2}" rx="${by}" fill="${fill}"/>`;
    let s = all.map((c) => edge(c, 9, '#e2d3ae')).join('') + all.map((c) => edge(c, 4, '#c5b27f')).join('') + all.map(groundOf).join('') + w.middle.lands.map(land).join('');
    if (picked) s += `<rect x="${picked.box[0] + 1}" y="${picked.box[1] + 1}" width="${picked.box[2] - picked.box[0] - 2}" height="${picked.box[3] - picked.box[1] - 2}" rx="3" fill="#fff6d8" fill-opacity=".18" stroke="#14282e" stroke-width="${n1(2.5 * k)}"/>`;
    for (const c of cells) if (c.mark) s += spot(c.at, Math.max(0.95, 1.7 * k), `${c.mark.boss ? '<circle r="15" cy="-4" fill="#e2543c" stroke="#3a1a16" stroke-width="1.6"/>' : ''}<g transform="translate(-12 -16)">${(MARKS[c.mark.id] || MARKS.standingStones).map((q) => { const at = q.lastIndexOf(' '); return poly(q.slice(0, at), q.slice(at + 1)); }).join('')}</g>`);
    for (const c of cells) if (c.look) s += spot(c.at, k * 0.85, sign('hill', '#f7f1e3', '#4d5a3a'));
    s += spot(w.first.at, k, sign('home', '#ffc35c', '#4a2f12'));
    for (const c of cells) if (c.gate) s += spot(c.at, k, awake.has(c.key) ? sign('gate', '#ffc35c', '#4a2f12') : sign('gate', '#8b8f98', '#eceef2'));
    if (from) s += spot(startAt(from), k, '<path d="M-6 -17h12l-6 8z" fill="#fff" stroke="#14282e" stroke-width="2"/>');
    if (m) {
      const T = db.trip.ring; for (const q of m.sites) if (q.known && !q.nest.dead) s += spot([q.nest.pos[0], q.nest.pos[2]], k, sign('nest', '#d8412f', '#fff0ea'));
      if (m.ringOpen && m.drone.ringKnown) s += spot(T.at, k, sign('ring', '#ffc35c', '#4a2f12'));
    }
    const flag = flagNow(); if (flag) s += spot(flag, k, '<path d="M-2 0V-26" stroke="#14282e" stroke-width="3" stroke-linecap="round"/><path d="M-1 -26 17 -20 -1 -13z" fill="#e6397e" stroke="#14282e" stroke-width="1.500" stroke-linejoin="round"/>', 'flag');
    if (me) s += spot(me, k, `<g transform="rotate(${n1(180 - (get.player().yaw * 180) / Math.PI)})"><path d="M0 -15 10 11 0 5 -10 11z" fill="#fff" stroke="#14282e" stroke-width="3" stroke-linejoin="round"/></g>`, 'me');
    svg.innerHTML = s;
  }
  const startAt = (key) => worldNow().cell(...key.split(',').map(Number)).at;
  const flagNow = () => { const m = get.trip(); return m ? m.map.flag : get.camp().wild.flag; };

  /** What lies where somebody clicked. In the middle that is one of its lands, or else the first gate. */
  function pick(w, x, z) {
    const c = w.cell(...w.square(x, z)); if (!c.middle) return { key: c.key, at: c.at, box: c.box, cell: c, seen: false };
    const t = w.landAt([x, 0, z]), at = t ? t.center : w.first.at, r = t ? t.radius + 2 : 9;
    return { key: t ? t.id : 'first', at, box: [at[0] - r, at[1] - r, at[0] + r, at[1] + r], cell: c, name: t?.name, first: !t, seen: true };
  }

  /** What was clicked, and what can be done with it. */
  function side() {
    const w = worldNow(), camp = get.camp(), m = get.trip(), seen = m ? m.map.seen : new Set(camp.wild.seen), k = known(w, [...seen]), el = h('aside', 'side map-side');
    if (picked) {
      const c = picked.cell, there = picked.seen || seen.has(c.key), a = about(w, c), flag = flagNow(), flagged = flag && flag[0] === picked.at[0] && flag[1] === picked.at[1];
      el.append(h('h3', '', there ? picked.name || a.name : 'Not seen yet'), h('p', '', picked.first ? 'Where every way begins.' : c.middle ? 'In the middle, close to the first gate.' : c.gate && there ? `${Math.round(Math.hypot(c.at[0] - w.first.at[0], c.at[1] - w.first.at[1]))} m from the first gate.` : `${a.metres} m from the nearest gate.${a.tier.from ? ` ${a.tier.name}: tougher foes, better finds.` : ''}`));
      const who = there && c.mark?.boss && db.modes.foe[c.mark.boss], won = who ? camp.wild.beaten?.[who.id] || 0 : 0; if (who) el.append(h('p', 'big-word', icon('fear'), h('b', '', who.name), ` lives here, on every trip. Its hoard: ${db.lands.lair.hearts + a.tier.hearts} heartstones.${won ? ` Beaten ${won === 1 ? 'once' : `${won} times`}.` : ''}`));
      const key = picked.first ? null : picked.key, woken = key == null || camp.wild.gates.includes(key);
      if (there && (picked.first || c.gate)) {
        if (!woken) el.append(h('p', 'hint', m?.woke.includes(key) ? 'It is awake.' : 'It sleeps. Go there and wake it.'));
        else if (!m) el.append(camp.wild.from === key ? h('span', 'sewn', 'Your trips start here') : button('Start trips here', () => { get.onStart(key); get.note(); }, 'main', { mapStart: key ?? 'first' }));
      }
      el.append(button(flagged ? 'Take the flag away' : 'Put the flag here', () => { get.onFlag(flagged ? null : picked.at.slice()); get.note(); }, flagged ? 'quiet' : '', { flag: '' }));
    } else el.append(h('h3', '', k.squares ? 'What you have seen' : 'Mostly empty, for now'), h('p', '', k.squares ? 'Click a place to see what it is, or to put your flag there.' : 'Go past the edge of the paper. The map fills in where you walk and where the drone flies.'));
    const row = (pic, text) => h('div', 'map-line', pic, text), dot = (id, cls) => h('span', `map-dot ${cls}`, icon(id));
    el.append(h('div', 'map-lines', row(h('b', '', String(k.squares)), k.squares === 1 ? 'place seen' : 'places seen'), row(h('b', '', String(k.marks)), k.marks === 1 ? 'landmark' : 'landmarks'), row(dot('gate', 'lit'), 'awake: a way home'), row(dot('gate', ''), 'an old gate, asleep'), row(dot('hill', 'look'), 'a lookout: you see far'), m ? row(dot('nest', 'foe'), 'a nest you know of') : null));
    return el;
  }

  return {
    /** Look at all of it again, with nothing chosen. */
    fresh() { eye = null; picked = null; },
    panel(onClose, more = null) {
      const s = sheet('Map', `${get.trip() ? 'The world waits. ' : ''}${document.body.dataset.touch ? 'Drag to move, two fingers to come closer.' : 'Drag to move, wheel to come closer.'}`, onClose, 'wide'), svg = document.createElementNS(NS, 'svg'), paper = h('div', 'paper', svg);
      svg.setAttribute('preserveAspectRatio', 'xMidYMid meet'); svg.setAttribute('class', 'map'); svg.setAttribute('aria-label', 'Map of the wild'); draw(svg);
      const at = (e) => { const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(svg.getScreenCTM().inverse()); return [p.x, p.y]; };
      let held = null, moved = 0;
      const pinch = new Map(), zoom = (x, z, by) => { const q = Math.min(S * 40, Math.max(S * 3, eye.w * by)) / eye.w; eye = { x: x + (eye.x - x) * q, z: z + (eye.z - z) * q, w: eye.w * q }; draw(svg); }, apart = () => { const [a, b] = [...pinch.values()]; return Math.hypot(a[0] - b[0], a[1] - b[1]); };
      paper.addEventListener('pointerdown', (e) => { pinch.set(e.pointerId, [e.clientX, e.clientY]); if (pinch.size === 2) { held = null; paper.setPointerCapture(e.pointerId); return; } held = [e.clientX, e.clientY]; moved = 0; paper.setPointerCapture(e.pointerId); });
      paper.addEventListener('pointermove', (e) => { if (pinch.size === 2 && pinch.has(e.pointerId)) { const was = apart(); pinch.set(e.pointerId, [e.clientX, e.clientY]); zoom(eye.x, eye.z, was / Math.max(20, apart())); return; } if (!held) return; const q = 1 / svg.getScreenCTM().a, dx = e.clientX - held[0], dz = e.clientY - held[1]; moved += Math.hypot(dx, dz); if (moved < 5) return; eye.x -= dx * q; eye.z -= dz * q; held = [e.clientX, e.clientY]; draw(svg); });
      for (const end of ['pointerup', 'pointercancel']) paper.addEventListener(end, (e) => pinch.delete(e.pointerId));
      paper.addEventListener('pointerup', (e) => { if (held && moved < 5) { const c = pick(worldNow(), ...at(e)); picked = picked?.key === c.key ? null : c; held = null; get.note(); } held = null; });
      paper.addEventListener('wheel', (e) => { e.preventDefault(); zoom(...at(e), e.deltaY > 0 ? 1.15 : 1 / 1.15); }, { passive: false });
      const about = side(); if (more) about.append(more); s.body.classList.add('map-body'); s.body.append(paper, about);
      return s.el;
    },
  };
}
