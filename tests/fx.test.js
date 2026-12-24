import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { ROOT } from './helpers.js';
import { BENDS, CAPS, FLAT, LINES, MARKS, OLD_MARKS, SHAPES, SKINS, SOLIDS, STUFFS } from '../src/game/fx/kinds.js';
import { EFFECTS, TITLES } from '../src/game/fx/list.js';
import { createPainter } from '../src/game/fx/painter.js';

const longOf = (e, L = e.reach ?? 6) => (typeof e.long === 'function' ? e.long(L) : e.long), all = Object.values(EFFECTS), flatKinds = new Set([...Object.values(FLAT), ...Object.values(LINES)]);
/** Layers that draw nothing, but write down and check everything they are asked for. */
function counting() {
  const n = { flat: 0, ribbons: 0, points: 0, sheets: 0, marks: 0, bends: 0, solids: {} }, log = [], fine = (who, v) => { for (const x of v) assert.ok(Number.isFinite(x), `${who} is asked to draw at ${v}`); log.push(...v); };
  const solid = (shape, stuff) => { assert.ok(shape in SOLIDS, `no solid "${shape}"`); assert.ok(stuff in STUFFS, `nothing is made of "${stuff}"`); n.solids[shape] = (n.solids[shape] || 0) + 1; };
  const layers = {
    flat: { put(kind, ...v) { assert.ok(flatKinds.has(kind), 'a flat piece of no kind'); const c = v.splice(6, 1)[0]; fine('flat', [...v, ...c]); if (v[9] > 0.003) n.flat += 1; } },
    ribbons: { put(kind, at, count, w0, w1, c, fade, seed) { assert.ok(Number.isInteger(kind), 'a ribbon of no kind'); fine('ribbon', [...at.subarray(0, count * 3), w0, w1, ...c, fade, seed]); if (fade > 0.003) { n.ribbons += 1; n.points += count; } } },
    sheets: { put(shape, skin, m, a, b, c, d, one, two, fade, k, seed, more) { assert.ok(shape in SHAPES, `no surface "${shape}"`); assert.ok(skin in SKINS, `no skin "${skin}"`); fine('sheet', [...m, a, b, c, d, ...one, ...two, fade, k, seed, more]); if (fade > 0.003) n.sheets += 1; } },
    solids: { put(shape, stuff, ...v) { solid(shape, stuff); const c = v.splice(6, 1)[0]; fine(shape, [...v, ...c]); }, between(shape, stuff, ...v) { solid(shape, stuff); const c = v.splice(7, 1)[0]; fine(shape, [...v, ...c]); } },
    ground: { put(kind, x, z, rx, rz, yaw, c, ...v) { assert.ok(kind in MARKS, `no mark "${kind}"`); fine('mark', [x, z, rx, rz, yaw, ...c, ...v]); if (v[0] > 0.003 && rx > 0.01) n.marks += 1; } },
    marks: { mark(kind, x, z, r, c, o) { assert.ok(OLD_MARKS.includes(kind)); fine('mark', [x, z, r, o.strength, o.age, o.seed]); if (o.strength > 0.003 && r > 0.01) n.marks += 1; } },
    bend: { put(kind, ...v) { assert.ok(kind in BENDS, `no bend "${kind}"`); fine('bend', v); if (v[4] > 0.01) n.bends += 1; } }, lamps: { put(x, y, z, c, power) { fine('lamp', [x, y, z, ...c, power]); } },
  };
  return { layers, n, log };
}
function draw(e, t, { end = Infinity, seed = 3, warm = false, L = e.reach ?? 6 } = {}) {
  const { layers, n, log } = counting(), P = createPainter(layers); P.place(2, 0, -3, 0.7, 1); Object.assign(P, { seed, end, warm, tone: e.tone, second: e.second || '#7a86ff', L, H: 0.4 }); e.draw(P, t); return { n, log, total: n.flat + n.ribbons + n.sheets + n.marks + n.bends + Object.values(n.solids).reduce((a, b) => a + b, 0) };
}

test('effects: every one is described, and in a group with a title', () => {
  assert.ok(all.length >= 100); for (const e of all) { assert.ok(TITLES[e.group], `${e.id}: no title for ${e.group}`); assert.ok(e.note?.length > 15, `${e.id} has no note`); assert.ok(e.span > 0, `${e.id} has no size`); assert.match(e.tone, /^#[0-9a-f]{6}$/i, `${e.id} has no colour`); assert.ok(e.loops || longOf(e) > 0, `${e.id} never ends`); }
});
test('effects: each draws only things that exist, at real places, within the limits', () => {
  for (const e of all) {
    let most = 0; const long = e.loops ? 6 : longOf(e);
    for (let i = 0; i <= 24; i++) { const { n, total } = draw(e, (i / 24) * long * 0.999); most = Math.max(most, total); assert.ok(n.flat <= CAPS.flat * 0.2, `${e.id} uses ${n.flat} flat pieces at once`); assert.ok(n.sheets <= CAPS.sheets / 4 && n.ribbons <= CAPS.ribbons / 3 && n.marks <= CAPS.marks / 4 && n.bends <= CAPS.bends / 4, `${e.id} uses too much at once: ${JSON.stringify(n)}`); for (const [s, c] of Object.entries(n.solids)) assert.ok(c <= SOLIDS[s][0] * 0.4, `${e.id} uses ${c} of ${s}`); }
    assert.ok(most >= 1, `${e.id} shows nothing`);
  }
});
test('effects: the same moment always gives the same picture, in any order', () => {
  for (const e of all) { const t = (e.loops ? 4 : longOf(e)) * 0.37, a = draw(e, t).log; draw(e, t * 1.7); assert.deepEqual(draw(e, t).log, a, `${e.id} is not repeatable`); }
});
test('effects: lasting ones clear away after they are stopped', () => {
  const late = []; for (const e of all.filter((q) => q.loops)) for (const warm of [false, true]) { const after = draw(e, 5 + (e.fade ?? 2.5), { end: 5, warm }), seen = after.total; if (seen > 4) late.push(`${e.id} still shows ${seen} pieces when it is taken away: ${JSON.stringify(after.n)}`); }
  assert.deepEqual(late, []);
});
test('effects: those that fly work over any distance', () => { for (const e of all.filter((q) => q.reach)) for (const L of [1, 15]) for (let i = 0; i < 12; i++) draw(e, (i / 12) * (e.loops ? 4 : longOf(e, L)), { L }); });
test('effects: the ones without a page stay without Three.js', () => { for (const f of readdirSync(`${ROOT}src/game/fx`)) if (!['library.js', 'page.js', 'flat.js', 'ribbons.js', 'sheets.js', 'solids.js', 'ground.js', 'bend.js', 'volume.js'].includes(f)) assert.ok(!/from 'three/.test(readFileSync(`${ROOT}src/game/fx/${f}`, 'utf8')), `${f} loads Three.js`); });
