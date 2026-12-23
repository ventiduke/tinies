// The part of home that grows (core/trip/homeland.js): the fence around the yard and all cleared land,
// what grows beyond it, the lots, and what the player has built. It is made anew when one of these changes.

import * as THREE from 'three';
import { createKit, matt, scatter, glows, seeded, shade, speck } from '../scenery/kit.js';
import { groundPatches } from '../scenery/ground.js';
import * as plant from '../scenery/plants.js';
import { WOOD } from './cottage.js';
import { addBuilding, addEmptyLot, addLandSign, LIGHTS } from './buildings.js';
import { landAt, lotsOf } from '../../core/trip/homeland.js';

const TAU = Math.PI * 2, GRASS = '#93a75c', LUSH = '#a2ae60', PATH = '#c9b08e', EARTH = '#b39a72', LEAVES = ['#6f8f3a', '#7d9a3c', '#5f8540', '#8aa242', '#54793f'];

/** The pieces of a circle's edge that no other circle covers, as [from, to]. `open` are other gaps: { angle, half }. */
export function outline(c, others, open = []) {
  const gaps = [...open];
  for (const o of others) { const dx = o.at[0] - c.at[0], dz = o.at[1] - c.at[1], d = Math.hypot(dx, dz); if (d < c.radius + o.radius) gaps.push({ angle: Math.atan2(dz, dx), half: Math.acos((d * d + c.radius ** 2 - o.radius ** 2) / (2 * d * c.radius)) }); }
  if (!gaps.length) return [[0, TAU]];
  gaps.forEach((g) => { g.angle = ((g.angle % TAU) + TAU) % TAU; }); gaps.sort((a, b) => a.angle - b.angle);
  return gaps.map((g, i) => { const next = gaps[(i + 1) % gaps.length]; return [g.angle + g.half, next.angle - next.half + (i === gaps.length - 1 ? TAU : 0)]; }).filter(([a, b]) => b > a + 0.01);
}
/** Posts and two rails along a piece of a circle. */
function addArc(K, { at: [cx, cz], radius }, [from, to], seed) {
  const n = Math.max(1, Math.round(((to - from) * radius) / 2.3)), spot = (i) => { const a = from + ((to - from) * i) / n; return [cx + Math.cos(a) * radius, cz + Math.sin(a) * radius, a]; };
  for (let i = 0; i <= n; i++) {
    const id = seed + i, [x, z, a] = spot(i);
    K.box([0.2, 1.08 + speck(id, 5) * 0.16, 0.2], WOOD, { at: [x, 0, z], turn: [(speck(id, 1) - 0.5) * 0.12, -a, (speck(id, 2) - 0.5) * 0.12], taper: 0.2, vary: 0.24, wonk: 0.05 });
    if (i === n) break;
    const [px, pz] = spot(i + 1); for (const y of [0.42, 0.84]) K.beam([x, y + (speck(id, y) - 0.5) * 0.1, z], [px, y + (speck(id, y, 3) - 0.5) * 0.1, pz], 0.062, shade(WOOD, -0.06 + speck(id, y, 9) * 0.14), { end: 0.055 });
  }
}

/** `wild` holds what grows beyond the fence, as items for `scatter`: { tufts, firs, rounds, bushes, stones }. `gate` is { angle, half }. */
export function createHomeland(db, group, { wild, gate, solid, leaf, blade }) {
  const R = db.home.yard.radius, B = db.buildings, lands = B.lands.map((l) => landAt(db, l.id)), rand = seeded(5150), far = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
  // Uncleared land is overgrown, so that clearing it shows. Nothing of it stands in the way of the sign.
  for (const l of lands) for (let i = 0, n = 0; i < 90 && n < 25; i++) {
    const a = rand() * TAU, r = Math.sqrt(rand()) * (l.radius - 0.6), at = [l.at[0] + Math.cos(a) * r, l.at[1] + Math.sin(a) * r], kind = ['bushes', 'stones', 'bushes', 'firs', 'bushes'][n % 5];
    if (far(at, [0, 0]) < R + (kind === 'firs' ? 2.4 : 1.1) || far(at, l.door) < 3 || (kind === 'firs' && wild.firs.some((t) => far([t.at[0], t.at[2]], at) < 2))) continue;
    const s = kind === 'firs' ? rand.range(0.6, 0.95) : kind === 'stones' ? rand.range(0.4, 0.85) : rand.range(0.8, 1.5); n += 1;
    wild[kind].push({ at: [at[0], -0.05, at[1]], turn: rand() * TAU, size: kind === 'firs' ? [s, s * rand.range(0.95, 1.2), s] : s, tint: kind === 'stones' ? '#a39d92' : rand.pick(LEAVES) });
  }

  let made = [], shown = null;
  const add = (m) => { made.push(m); group.add(m); return m; };
  const shapes = { firs: plant.firShape, rounds: plant.roundTreeShape, bushes: plant.bushShape, stones: plant.stoneShape };
  function build(yard) {
    for (const m of made) { group.remove(m); if (m.isInstancedMesh) m.dispose(); else m.geometry.dispose(); } made = [];
    const open = lands.filter((l) => yard.lands.includes(l.id)), closed = lands.filter((l) => !yard.lands.includes(l.id)), lots = open.flatMap((l) => lotsOf(db, yard.camp, l.id)), all = [{ at: [0, 0], radius: R }, ...open];
    // ---- The fence, and a sign in front of each piece of land that is still wild
    const K = createKit(310); all.forEach((c, i) => outline(c, all.filter((o) => o !== c), i ? [] : [{ ...gate }]).forEach((piece, k) => addArc(K, c, piece, i * 100 + k * 31)));
    for (const l of closed) K.within(K.place([l.out[0] * (R - 0.5), 0, l.out[1] * (R - 0.5)], [0, Math.atan2(-l.out[0], -l.out[1]), 0]), () => addLandSign(K));
    // ---- What was built, and lots that wait for something
    const lights = [];
    for (const l of lots) if (!l.building) K.within(K.place([l.at[0], 0, l.at[1]], [0, l.turn, 0]), () => addEmptyLot(K));
    for (const b of yard.built) {
      K.within(K.place([b.at[0], 0, b.at[1]], [0, b.turn, 0]), () => addBuilding(K, b.kind));
      const c = Math.cos(b.turn), s = Math.sin(b.turn); for (const [x, y, z, size, strength] of LIGHTS[b.kind] || []) lights.push({ at: [b.at[0] + x * c + z * s, y, b.at[1] - x * s + z * c], size, strength, color: '#ffc070', flat: y < 0.1, flicker: y < 0.1 ? 0 : 0.1 });
    }
    add(K.mesh(solid)); if (lights.length) add(glows(lights));
    // ---- The ground of the new land, and the ways into it
    if (open.length) {
      const P = groundPatches();
      for (const l of open) { P.blob(l.at[0], l.at[1], l.radius + 0.5, GRASS, { sides: 30, wonk: 0.05 }); for (let i = 0; i < 5; i++) { const a = speck(i, l.angle) * TAU, r = speck(i, l.angle, 2) * l.radius * 0.75; P.blob(l.at[0] + Math.cos(a) * r, l.at[1] + Math.sin(a) * r, 1.2 + speck(i, l.angle, 3) * 1.3, i % 2 ? LUSH : shade(GRASS, -0.08), { sides: 11, wonk: 0.3 }); } }
      for (const l of open) { const mid = [l.at[0] - l.out[0] * 1.6, l.at[1] - l.out[1] * 1.6]; P.path([[l.out[0] * 11.5, l.out[1] * 11.5], l.door, mid], 1.45, PATH); for (const o of lots.filter((x) => x.land === l.id)) { const d = far(o.at, mid), k = (d - 1.7) / d; P.path([mid, [mid[0] + (o.at[0] - mid[0]) * k, mid[1] + (o.at[1] - mid[1]) * k]], 1.2, PATH); } P.blob(mid[0], mid[1], 1.15, PATH, { sides: 12, wonk: 0.14 }); }
      for (const o of lots) P.blob(o.at[0], o.at[1], B.lot, o.building ? shade(PATH, -0.04) : EARTH, { sides: 14, wonk: 0.12 });
      add(P.mesh());
    }
    // ---- What grows out there keeps off the cleared land
    const clear = (it, room) => open.every((l) => far([it.at[0], it.at[2]], l.at) > l.radius + room);
    for (const [kind, shape] of Object.entries(shapes)) add(scatter(shape(), leaf, wild[kind].filter((it) => clear(it, kind === 'firs' || kind === 'rounds' ? 1.5 : 0.7)), { cast: true }));
    add(scatter(plant.tuftShape(), blade, wild.tufts.filter((it) => clear(it, 0.3) || (speck(it.at[0], 4) > 0.45 && lots.every((o) => far(o.at, [it.at[0], it.at[2]]) > B.lot + 0.3)))));
    marks();
    /** The arrow hangs over the nearest place where something can be done. */
    function marks() { spots.clear = closed.map((l) => [l.out[0] * (R - 0.5), l.out[1] * (R - 0.5)]); spots.build = lots.filter((l) => !l.building).map((l) => l.at); }
  }

  // ---- The arrow, and something small in the player's hands: a see-through copy where it would stand
  const A = createKit(311); A.lit(0.7, () => A.drum([[0, 0.01], [0.26, 0.17], [0.31, 0.01]], '#ffb01e', { sides: 4 }));
  const spots = { clear: [], build: [] }, arrow = A.mesh(matt(), { cast: false }), ghosts = {}, hold = new THREE.Group(), ringMat = new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.75, side: THREE.DoubleSide, depthWrite: false }), ring = new THREE.Mesh(new THREE.RingGeometry(0.86, 1, 32), ringMat);
  arrow.visible = hold.visible = false; ring.rotation.x = -Math.PI / 2; ring.position.y = 0.04; hold.add(ring); group.add(arrow, hold);
  const faint = matt({ transparent: true, opacity: 0.7 });
  return { sync(sim, time) {
    const yard = sim.yard; if (!yard.lands) return;
    const key = `${yard.lands}/${yard.built.map((b) => `${b.kind}${b.at}${b.turn}`)}`; if (key !== shown) { shown = key; build(yard); }
    const news = yard.news?.land || [], p = sim.player.pos, list = [...(news.includes('clear') ? spots.clear.map((s) => [s, 2.3]) : []), ...(news.some((x) => x !== 'clear') ? spots.build.map((s) => [s, 1.5]) : [])];
    let best = null, least = Infinity; for (const [s, y] of list) { const d = Math.hypot(s[0] - p[0], s[1] - p[2]); if (d < least) { least = d; best = [s, y]; } }
    arrow.visible = !!best && !yard.carry; if (best) { arrow.position.set(best[0][0], best[1] + 0.14 * Math.sin(time * 3), best[0][1]); arrow.rotation.y = time * 1.4; }
    const c = yard.carry; hold.visible = !!c; if (!c) return;
    for (const k in ghosts) ghosts[k].visible = false;
    const g = ghosts[c.kind] ||= (() => { const K = createKit(312); addBuilding(K, c.kind); const m = K.mesh(faint, { cast: false }); hold.add(m); return m; })();
    g.visible = true; hold.position.set(c.at[0], 0.05 + 0.04 * Math.sin(time * 4), c.at[1]); g.rotation.y = c.turn; ring.scale.setScalar(B.building[c.kind].free + 0.25); ringMat.color.set(c.no ? '#ff6a55' : '#8ff0b8');
  } };
}
/** One building on its own, for its picture in the menus. */
export function buildingShape(kind) { const K = createKit(313); addBuilding(K, kind); return K.mesh(matt()); }
