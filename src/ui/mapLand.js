// The land of the map, painted square by square like ink and water colour on paper: the colours of the country,
// hills lit from the upper left, contour lines, water, roads, trees and roofs. What nobody has seen stays paper, with
// a torn, soft rim. A square is painted once and kept. New ones are painted a few at a time, so the map opens at once.

import { COUNTRY, waves } from '../game/wild/country.js';

const N = 20, DOTS = 96, PAGE = [244, 236, 217], INK = '#4b3a22';
const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)), mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t), soft = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const LOOK = Object.fromEntries(Object.entries(COUNTRY).map(([id, c]) => [id, { ground: c.ground.map(rgb), rock: rgb(c.rock[0]), inland: c.inland && rgb(c.inland) }])), SHOAL = rgb('#8cc4cf'), DEEP = rgb('#4f93ad');
const LEAVES = { meadow: ['#6b9a43', '#5c8c3e'], forest: ['#477d3a', '#3b6d35'], autumn: ['#cf6a2c', '#dd9a33', '#b9472b'], pine: ['#35694a', '#2c5a42'], snow: ['#6f949a', '#5f868f'], coast: ['#62a055', '#79ad54'], desert: ['#6f8f4a', '#84984f'], marsh: ['#57875a', '#6a934e'], ash: ['#4d454b', '#5d525a'], city: ['#5f8a48', '#6f9a50'] };
const POINTED = new Set(['pine', 'snow']);

/** One square of land as a small picture. */
function paint(world, c) {
  const canvas = document.createElement('canvas'), pen = canvas.getContext('2d'), size = world.size, step = size / N, [x0, z0] = c.box, W = N + 3, high = new Float32Array(W * W), tint = new Float32Array(W * W * 3); canvas.width = canvas.height = DOTS;
  for (let j = 0; j < W; j++) for (let i = 0; i < W; i++) high[j * W + i] = world.heightAt(x0 + (i - 1) * step, z0 + (j - 1) * step);
  const h = (i, j) => high[Math.max(0, Math.min(W - 1, j)) * W + Math.max(0, Math.min(W - 1, i))];
  for (let j = 0; j < W; j++) for (let i = 0; i < W; i++) {
    const x = x0 + (i - 1) * step, z = z0 + (j - 1) * step, at = world.regions.at(x, z), wave = waves(x, z, 0.045, 1), out = [0, 0, 0], dx = (h(i + 1, j) - h(i - 1, j)) / (2 * step), dz = (h(i, j + 1) - h(i, j - 1)) / (2 * step), steep = Math.hypot(dx, dz), light = 1 + Math.max(-0.34, Math.min(0.2, (dx + dz) * 0.42));
    for (const [id, share] of at.list) { const L = LOOK[id]; let color = L.inland ? mix(L.ground[0], L.inland, soft(34, 80, at.inland)) : L.ground[0]; if (!L.inland) color = mix(mix(color, L.ground[1], soft(0.1, 0.8, wave)), L.ground[2], soft(0.1, 0.8, -wave)); color = mix(color, L.rock, soft(0.5, 1, steep) * 0.85); for (let n = 0; n < 3; n++) out[n] += color[n] * share; }
    for (let n = 0; n < 3; n++) tint[(j * W + i) * 3 + n] = (out[n] * 0.84 + PAGE[n] * 0.16) * light;
  }
  const img = pen.createImageData(DOTS, DOTS), wide = DOTS + 1, tall = new Float32Array(wide * wide), q = N / DOTS;
  const between = (list, u, v, n = 0, by = 1) => { const i = Math.floor(u), j = Math.floor(v), a = u - i, b = v - j, k = (j * W + i) * by + n, l = k + W * by; return (list[k] * (1 - a) + list[k + by] * a) * (1 - b) + (list[l] * (1 - a) + list[l + by] * a) * b; };
  for (let j = 0; j < wide; j++) for (let i = 0; i < wide; i++) tall[j * wide + i] = between(high, 1 + i * q, 1 + j * q);
  for (let j = 0; j < DOTS; j++) for (let i = 0; i < DOTS; i++) {
    const at = j * wide + i, y = tall[at], e = tall[at + 1], s = tall[at + wide], k = (j * DOTS + i) * 4, wet = y < -0.05; let r, g, b;
    if (wet) [r, g, b] = mix(SHOAL, DEEP, Math.min(1, -y / 2.4)); else { r = between(tint, 1 + i * q, 1 + j * q, 0, 3); g = between(tint, 1 + i * q, 1 + j * q, 1, 3); b = between(tint, 1 + i * q, 1 + j * q, 2, 3); }
    const shore = wet !== e < -0.05 || wet !== s < -0.05, line = !wet && y > 2 && (Math.floor(y / 6) !== Math.floor(e / 6) || Math.floor(y / 6) !== Math.floor(s / 6)), dark = shore ? 0.62 : line ? 0.88 : 1;
    img.data[k] = r * dark; img.data[k + 1] = g * dark; img.data[k + 2] = b * dark; img.data[k + 3] = 255;
  }
  pen.putImageData(img, 0, 0); const s = DOTS / size, X = (x) => (x - x0) * s, Z = (z) => (z - z0) * s; pen.lineJoin = pen.lineCap = 'round';
  if (c.town || c.gate || c.mark) { pen.beginPath(); for (let i = 0; i < 16; i++) { const a = (i / 16) * Math.PI * 2, r = (c.radius || 8) * (0.94 + 0.08 * Math.sin(i * 2.3 + c.at[0])); pen.lineTo(X(c.at[0] + Math.sin(a) * r), Z(c.at[1] + Math.cos(a) * r)); } pen.closePath(); pen.fillStyle = c.town?.haven ? 'rgba(222,196,142,.75)' : 'rgba(200,180,140,.45)'; pen.fill(); }
  // Footpaths are dashes, roads two lines with light between them.
  const trace = (points) => { pen.beginPath(); for (const p of points) pen.lineTo(X(p[0]), Z(p[1])); };
  pen.setLineDash([3.2, 3.4]); pen.strokeStyle = 'rgba(92,62,30,.75)'; pen.lineWidth = 1.5; for (const t of world.trailsIn(c.i, c.j)) { trace(t); pen.stroke(); } pen.setLineDash([]);
  const roads = world.roads.within(c.box, 12); pen.strokeStyle = 'rgba(82,56,28,.85)'; pen.lineWidth = 5.4; for (const r of roads) { trace(r.points); pen.stroke(); } pen.strokeStyle = '#efdcae'; pen.lineWidth = 3.2; for (const r of roads) { trace(r.points); pen.stroke(); }
  const st = world.city?.streetsOf(c.i, c.j) || []; pen.strokeStyle = 'rgba(98,96,92,.6)'; pen.lineWidth = 6.4; for (const s of st) { trace([s.from, s.to]); pen.stroke(); } pen.strokeStyle = 'rgba(214,208,190,.9)'; pen.lineWidth = 3.6; for (const s of st) { trace([s.from, s.to]); pen.stroke(); }
  for (const o of c.built || []) { if (!o.half) continue; const w = o.half * s * 0.86, q = Math.abs(Math.cos(o.turn)) > 0.5; pen.save(); pen.translate(X(o.at[0]), Z(o.at[1])); if (!q) pen.rotate(Math.PI / 2); const flat = o.id.startsWith('heap'), row = o.id.startsWith('row'), open = o.id.startsWith('shell'); pen.fillStyle = 'rgba(40,40,36,.25)'; pen.fillRect(-w + 1.6, -w + 1.6, w * 2, w * 2); pen.fillStyle = flat ? '#a9a795' : row ? '#a9674f' : open ? '#d6cfba' : o.id.startsWith('high') ? '#7f8a8c' : '#97988f'; pen.strokeStyle = INK; pen.lineWidth = 1; pen.beginPath(); if (flat) pen.arc(0, 0, w * 0.8, 0, 7); else pen.rect(-w, -w, w * 2, w * 2); pen.fill(); pen.stroke(); pen.restore(); }
  if (c.town || c.mark) for (const o of c.solids || []) { if (o.of) continue; if (o.kind === 'tree' || !(o.r > 1.1)) continue; const w = Math.min(6.5, o.r * s * 0.95), a = ((o.at[0] * 7 + o.at[1] * 3) % 6) * 0.26; pen.save(); pen.translate(X(o.at[0]), Z(o.at[1])); pen.rotate(a); pen.fillStyle = c.town?.haven ? '#a9563a' : '#8d8a83'; pen.strokeStyle = INK; pen.lineWidth = 1; pen.beginPath(); pen.rect(-w, -w * 0.75, w * 2, w * 1.5); pen.fill(); pen.stroke(); pen.fillStyle = 'rgba(255,240,210,.3)'; pen.fillRect(-w, -w * 0.75, w * 2, w * 0.75); pen.restore(); }
  // Its real trees, from back to front.
  const inside = (v, r) => Math.max(r, Math.min(DOTS - r, v)); pen.lineWidth = 0.8; pen.strokeStyle = 'rgba(40,44,28,.55)';
  for (const t of c.trees.slice().sort((a, b) => a.at[1] - b.at[1])) {
    const r = 3.1 * t.size, x = inside(X(t.at[0]), r), z = inside(Z(t.at[1]), r + 1), list = LEAVES[t.in] || LEAVES.meadow; pen.fillStyle = 'rgba(40,44,28,.22)'; pen.beginPath(); pen.ellipse(x + 1, z + 1.4, r, r * 0.7, 0, 0, 7); pen.fill(); pen.fillStyle = list[t.pick % list.length]; pen.beginPath();
    if (POINTED.has(t.in)) { pen.moveTo(x - r * 0.9, z + r * 0.6); pen.lineTo(x, z - r * 1.5); pen.lineTo(x + r * 0.9, z + r * 0.6); pen.closePath(); } else pen.arc(x, z - r * 0.35, r * 0.92, 0, 7);
    pen.fill(); pen.stroke(); if (!POINTED.has(t.in)) { pen.fillStyle = 'rgba(255,255,220,.2)'; pen.beginPath(); pen.arc(x - r * 0.25, z - r * 0.65, r * 0.45, 0, 7); pen.fill(); }
  }
  return canvas;
}

/** Which parts are known, as a picture of what may be seen through: 5 metres a dot, soft and uneven at the rim. */
function uncover(world, cells) {
  const S = world.size, by = 12, step = S / by; let i0 = Infinity, i1 = -Infinity, j0 = Infinity, j1 = -Infinity; for (const c of cells) { i0 = Math.min(i0, c.i); i1 = Math.max(i1, c.i); j0 = Math.min(j0, c.j); j1 = Math.max(j1, c.j); }
  i0 -= 1; j0 -= 1; const w = (i1 - i0 + 2) * by, h = (j1 - j0 + 2) * by; let v = new Float32Array(w * h); for (const c of cells) for (let j = 0; j < by; j++) v.fill(1, ((c.j - j0) * by + j) * w + (c.i - i0) * by, ((c.j - j0) * by + j) * w + (c.i - i0 + 1) * by);
  const R = 3; for (const [a, b, along] of [[h, w, 1], [w, h, w], [h, w, 1], [w, h, w]]) { const out = new Float32Array(w * h), next = along === 1 ? w : 1; for (let q = 0; q < a; q++) { let sum = 0; const at = (k) => (k < 0 || k >= b ? 0 : v[q * next + k * along]); for (let k = -R; k < R; k++) sum += at(k); for (let k = 0; k < b; k++) { sum += at(k + R); out[q * next + k * along] = sum / (2 * R + 1); sum -= at(k - R); } } v = out; }
  const make = (from, to, color) => { const canvas = document.createElement('canvas'), pen = canvas.getContext('2d'); canvas.width = w; canvas.height = h; const img = pen.createImageData(w, h); for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const k = j * w + i, rough = 0.09 * (1 + waves(i0 * S + i * step, j0 * S + j * step, 0.11, 5)); img.data.set([...color, 255 * soft(from, to, v[k] - rough)], k * 4); } pen.putImageData(img, 0, 0); return canvas; };
  return { x: i0 * S, z: j0 * S, w: w * step, h: h * step, clear: make(0.5, 0.74, [0, 0, 0]), rim: make(0.12, 0.62, [122, 90, 44]) };
}

export function createMapLand() {
  const done = new Map(); let seed = null, mask = null, maskOf = '', sheet = null;
  return {
    /**
     * Draws the land. `view`: { x, z: what is in the middle, scale: pixels per metre }. True if some squares still wait
     * for their picture, so it wants to be called again soon.
     */
    draw(canvas, world, cells, view) {
      if (seed !== world.seed) { done.clear(); seed = world.seed; maskOf = ''; } const id = `${cells.length} ${cells[cells.length - 1]?.key}`; if (maskOf !== id) { maskOf = id; mask = uncover(world, cells); }
      const dpr = Math.min(2, devicePixelRatio || 1), w = Math.max(1, Math.round(canvas.clientWidth * dpr)), h = Math.max(1, Math.round(canvas.clientHeight * dpr)); if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; } sheet ||= document.createElement('canvas'); if (sheet.width !== w || sheet.height !== h) { sheet.width = w; sheet.height = h; }
      const s = view.scale * dpr, X = (x) => (x - view.x) * s + w / 2, Z = (z) => (z - view.z) * s + h / 2, pen = canvas.getContext('2d'), low = sheet.getContext('2d'), S = world.size; pen.clearRect(0, 0, w, h);
      pen.strokeStyle = 'rgba(122,92,46,.13)'; pen.lineWidth = dpr; pen.beginPath(); const every = S * 2 * s < 40 * dpr ? S * 8 : S * 2; for (let x = Math.ceil((view.x - w / 2 / s) / every) * every; X(x) < w; x += every) { pen.moveTo(X(x), 0); pen.lineTo(X(x), h); } for (let z = Math.ceil((view.z - h / 2 / s) / every) * every; Z(z) < h; z += every) { pen.moveTo(0, Z(z)); pen.lineTo(w, Z(z)); } pen.stroke();
      const visible = cells.filter((c) => X((c.i + 1) * S) > 0 && X(c.i * S) < w && Z((c.j + 1) * S) > 0 && Z(c.j * S) < h), waiting = visible.filter((c) => !done.has(c.key)).sort((a, b) => Math.hypot(a.at[0] - view.x, a.at[1] - view.z) - Math.hypot(b.at[0] - view.x, b.at[1] - view.z)), began = performance.now();
      while (waiting.length && performance.now() - began < 12) { const c = waiting.shift(); done.set(c.key, paint(world, c)); }
      low.globalCompositeOperation = 'source-over'; low.clearRect(0, 0, w, h); low.imageSmoothingQuality = 'high';
      for (const c of visible) { const x = Math.round(X(c.i * S)), z = Math.round(Z(c.j * S)), a = Math.round(X((c.i + 1) * S)) - x, b = Math.round(Z((c.j + 1) * S)) - z, img = done.get(c.key); if (img) low.drawImage(img, x, z, a, b); else { low.fillStyle = 'rgba(214,196,150,.6)'; low.fillRect(x, z, a, b); } }
      low.globalCompositeOperation = 'destination-in'; low.drawImage(mask.clear, X(mask.x), Z(mask.z), mask.w * s, mask.h * s); pen.globalAlpha = 0.5; pen.drawImage(mask.rim, X(mask.x), Z(mask.z), mask.w * s, mask.h * s); pen.globalAlpha = 1; pen.drawImage(sheet, 0, 0);
      return waiting.length > 0;
    },
  };
}
