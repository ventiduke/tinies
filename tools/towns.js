// Works out what blocks the way in the towns and landmarks of data/towns.json, from the sizes of their pieces:
//   node tools/towns.js          writes `solids` again. Run it after changing `pieces`.
// A piece is { id, at: [x, z], turn, size }, with more if needed: `over` (stands in the water or lies flat: a road does not remove it),
// `float` (stands on the water, not on its bed), `soft` (nobody bumps into it). -Z is towards the sea where a town is `by` it.

import { readFileSync, writeFileSync } from 'node:fs';
import { shapeOf } from '../src/core/trip/city.js';

const file = new URL('../data/towns.json', import.meta.url), data = JSON.parse(readFileSync(file, 'utf8')), city = JSON.parse(readFileSync(new URL('../data/city.json', import.meta.url), 'utf8')), info = new Map(JSON.parse(readFileSync(new URL('../assets/nature/list.json', import.meta.url), 'utf8')).map((p) => [p.id, p]));
const THIN = /^(lamp|lamppost|signpost|scarecrow|statue|totem|windturbine|antenna|pylon|sign)/, SOFT = /^(dock|steps|road|rails|crater|slimepit|lilypad|lotus|fern|leafpile|flowerpatch|daisy|poppy|tulip|lavender|snowdrift|pebbles|shells|stones|moss|glowshroom|mushroom|cabbage|carrot|corn|wheat|pumpkin|campseat|lampline|washline|hoverpad|bush|berrybush|hedge|agave|drygrass|sunflower|moonrock2|crystal|dune|reeds|cattail|bench|eggs|seaweed|driftwood|vine|ivy)/;
const POSTS = { doorway1: 0.42, gatering1: 0.42, gate1: 0.44, webarch1: 0.44, overpass1: 0.36, overpass2: 0.36, arch1: 0.42, arbor1: 0.42, monorail1: 0.34, arcade1: 0.44 }, TREE = 0.3;
const n2 = (v) => Math.round(v * 100) / 100;

function solidsOf(pieces) {
  const out = [];
  pieces.forEach((p, n) => {
    const q = info.get(p.id); if (!q) throw new Error(`no piece ${p.id}`); if (p.soft || SOFT.test(p.id)) return;
    const s = p.size ?? 1, [w, h, d] = q.size.map((v) => v * s), turn = p.turn || 0, c = Math.cos(turn), m = Math.sin(turn), put = (x, more) => out.push({ kind: 'body', n, at: [n2(p.at[0] + x * c), n2(p.at[1] - x * m)], ...more, top: n2(h * 0.95) });
    if (q.group === 'city') { if (!city.shapes[p.id]) throw new Error(`data/city.json: no shape for ${p.id}`); for (const b of shapeOf(city, p)) out.push({ kind: 'body', n, at: b.at.map(n2), ...(b.half ? { half: b.half.map(n2), turn: n2(turn) } : { r: n2(b.r) }), top: n2(b.top) }); return; }
    if (q.group === 'trees') { if (/^(log|stump|sapling)/.test(p.id)) put(0, { r: n2(Math.min(w, d) * 0.45) }); else put(0, { r: n2(TREE * s * (p.id === 'giant1' ? 5.5 : 1)) }); }
    else if (POSTS[p.id]) for (const e of [-1, 1]) put(e * w * POSTS[p.id], { r: n2(Math.min(1.5, w * 0.12)) });
    else if (THIN.test(p.id)) put(0, { r: n2(Math.max(0.22, Math.min(w, d) * 0.22)) });
    else if (Math.max(w, d) / Math.min(w, d) > 1.35) put(0, { half: [n2(w * 0.43), n2(Math.max(0.2, d * 0.43))], turn: n2(turn) });
    else put(0, { r: n2(((w + d) / 4) * (h > 1.6 ? 0.86 : 0.8)) });
  });
  return out;
}
for (const list of [data.towns, data.marks, data.nooks]) for (const t of list) { t.solids = solidsOf(t.pieces); const far = Math.max(...t.pieces.map((p) => Math.hypot(...p.at))); if (far > (t.by ? 29 : t.radius + 1)) console.warn(`${t.id}: a piece lies ${far.toFixed(1)} m out`); }
/** One line for each piece and solid, so changes are easy to read. */
const row = (o) => JSON.stringify(o).replace(/"([a-zA-Z]\w*)":/g, '"$1": ').replace(/,"/g, ', "');
const block = (t) => { const { pieces, solids, ...head } = t; return `    { ${row(head).slice(1, -1)},\n      "pieces": [\n${pieces.map((p) => `        ${row(p)}`).join(',\n')}\n      ],\n      "solids": [\n${solids.map((p) => `        ${row(p)}`).join(',\n')}\n      ] }`; };
writeFileSync(file, `{\n  "towns": [\n${data.towns.map(block).join(',\n')}\n  ],\n  "marks": [\n${data.marks.map(block).join(',\n')}\n  ],\n  "nooks": [\n${data.nooks.map(block).join(',\n')}\n  ]\n}\n`);
console.log(`${data.towns.length} towns, ${data.marks.length} landmarks, ${data.nooks.length} small finds, ${[...data.towns, ...data.marks, ...data.nooks].reduce((n, t) => n + t.solids.length, 0)} solids`);
