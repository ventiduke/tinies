// The home yard, drawn from data/home.json (`yard`): a fenced lawn in late afternoon light.
// Reads sim.yard for what has news and how large the hearth burns; holds no rules.

import * as THREE from 'three';
import { createKit, matt, scatter, glows, seeded, shade, speck } from './scenery/kit.js';
import { groundSheet, groundPatches } from './scenery/ground.js';
import * as plant from './scenery/plants.js';
import { buildCottage } from './yard/cottage.js';
import { buildShelf } from './yard/shelf.js';
import { addGate, addBench, addStation, addFirePit, addLights, createFlames } from './yard/furniture.js';
import { addStable, addPen } from './yard/stable.js';
import { createHomeland } from './yard/homeland.js';
import { landAt } from '../core/trip/homeland.js';

const GRASS = '#93a75c', LUSH = '#a6b062', PATH = '#c9b08e', MUD = '#8a6b45', WATER = '#5fb3cf';
const LEAVES = ['#6f8f3a', '#7d9a3c', '#5f8540', '#8aa242', '#54793f'], PETALS = ['#f2dd98', '#eab4bf', '#f6f1e6', '#c9b6e2', '#eec795'];

export function createYardScene(db) {
  const Y = db.home.yard, H = db.trip.home, S = H.stable, R = Y.radius, group = new THREE.Group(), rand = seeded(4242);
  const station = (kind) => H.stations.find((s) => s.kind === kind);
  const cot = station('cottage').pos, gate = station('gate').pos, bench = station('bench').pos, evo = station('stones').pos, awake = !!db.trip.evolution /* the changing stones sleep while evolution waits */, [mx, mz] = Y.meadow.center, fire = Y.firePit;
  const gateAngle = Math.atan2(gate[1], gate[0]), pond = [mx - 3.6, mz + 3.4];

  // ---- Land: a flat yard and flat land around it (yard/homeland.js), with low rises beyond ---------
  const lands = db.buildings.lands.map((l) => landAt(db, l.id));
  const rise = (x, z) => {
    const r = Math.hypot(x, z), out = Math.max(0, r - R - 3);
    let off = Math.abs(Math.atan2(z, x) - gateAngle); if (off > Math.PI) off = 2 * Math.PI - off;
    return Math.min(1, out / 16) * Math.min(1, Math.max(0, off - 0.16) * 3) * (1.3 + 1.1 * Math.sin(x * 0.09 + 1) + 1.1 * Math.cos(z * 0.11)) * (r > 90 ? Math.max(0, 1 - (r - 90) / 60) : 1) * lands.reduce((k, l) => Math.min(k, Math.min(1, Math.max(0, Math.hypot(x - l.at[0], z - l.at[1]) - l.radius - 2) / 7)), 1);
  };
  group.add(groundSheet({ flat: R + 3, step: 2.4, height: rise, paint: (x, z) => (Math.hypot(x, z) < R + 1 ? GRASS : shade('#88a05a', -0.05 + 0.08 * speck(Math.round(x / 9), Math.round(z / 9)))) }));
  const P = groundPatches();
  for (let i = 0; i < 9; i++) { const a = rand() * 6.28, r = 5 + rand() * 11; P.blob(Math.cos(a) * r, Math.sin(a) * r, 1.3 + rand() * 1.9, shade(GRASS, i % 2 ? 0.07 : -0.09), { sides: 11, wonk: 0.3 }); }
  P.blob(mx, mz, Y.meadow.radius + 0.8, LUSH, { sides: 30, wonk: 0.09 });
  P.path([[0, cot[1] + 2.3], [0.15, -5], [0, fire[1]]], 1.75, PATH); P.path([[0, fire[1]], [-0.1, 8], [0, gate[1] + 0.6], [0.5, gate[1] + 6], [2.5, gate[1] + 13], [2, gate[1] + 24]], 1.75, PATH); P.path([[2, gate[1] + 24], [0.5, gate[1] + 36], [-4, gate[1] + 52]], 1.75, shade(PATH, -0.05));
  P.path([[0.5, 1.6], [5, 1.4], [S.front - 1.4, 1.2]], 1.4, PATH); P.path([[S.front - 1.1, S.z[0] - 0.6], [S.front - 1.2, 1.2], [S.front - 1.1, S.z[1] + 0.6]], 1.9, PATH);
  P.path([[0, bench[1]], [bench[0] + 0.8, bench[1]]], 1.3, PATH);
  P.path([[0, evo[1] + 0.4], [-5, evo[1] - 0.2], [evo[0] + 1.3, evo[1]]], 1.3, PATH);
  P.blob(fire[0], fire[1], 1.95, shade(PATH, -0.1), { sides: 16, wonk: 0.12 }); P.blob(fire[0], fire[1], 1.05, '#6b4b38', { sides: 12 });
  P.blob(bench[0], bench[1], 1.75, PATH, { sides: 13, wonk: 0.16 }); P.blob(evo[0], evo[1], 2.55, '#a3957f', { sides: 15, wonk: 0.12 });
  P.blob(pond[0], pond[1], 2.0, MUD, { sides: 16, wonk: 0.12 }); P.blob(pond[0], pond[1], 1.66, WATER, { sides: 16, wonk: 0.1, vary: 0.14 });
  for (let i = 0; i < 26; i++) { const z = cot[1] + 3 + i * 1.08, x = (speck(i, 21) - 0.5) * 1.2; if (Math.abs(z - fire[1]) > 2.4) P.blob(x, z, 0.16 + speck(i, 22) * 0.14, shade(PATH, i % 2 ? 0.16 : -0.16), { sides: 6, wonk: 0.3, stretch: 1.3 }); }
  group.add(P.mesh());

  // ---- Structures -------------------------------------------------------------------------------
  const solid = matt({ clear: true }), K = createKit(300);
  K.within(K.place([Math.cos(gateAngle) * R, 0, Math.sin(gateAngle) * R], [0, Math.PI / 2 - gateAngle, 0]), () => addGate(K));
  K.within(K.place([bench[0], 0, bench[1]]), () => addBench(K));
  K.within(K.place([evo[0], 0, evo[1]]), () => addStation(K, { awake }));
  K.within(K.place([fire[0], 0, fire[1]]), () => addFirePit(K));
  for (let i = 0; i < 13; i++) { const a = (i / 13) * 6.283; K.rock([0.2 + speck(i, 1) * 0.14, 0.14 + speck(i, 2) * 0.09, 0.2], '#a39d92', { at: [pond[0] + Math.sin(a) * 1.92, 0, pond[1] + Math.cos(a) * 1.92], turn: [0, a * 2, 0], sides: 6, rows: 4 }); }
  const bulbs = [], W = createKit(303); // the wires are too thin to throw a clean shadow
  for (const s of [-1, 1]) {
    const post = [s * 7.9, 2.75, cot[1] + 5.4];
    K.box([0.17, 2.95, 0.17], '#5b3a26', { at: [post[0], 0, post[2]], taper: 0.15 });
    bulbs.push(...addLights(W, [s * 2.7, 2.6, cot[1] + 2.35], post, 11, 0.55));
  }
  const hung = addStable(K, S); addPen(K, H.guestSpot);
  group.add(K.mesh(solid), W.mesh(solid, { cast: false }));

  const treasures = station('treasures'), shelf = buildShelf(db, treasures.pos); group.add(shelf.group);
  const house = buildCottage();
  house.group.position.set(cot[0], 0, cot[1]);
  group.add(house.group);

  // ---- Plants -----------------------------------------------------------------------------------
  const near = (x, z, [px, pz], r) => Math.hypot(x - px, z - pz) < r;
  const free = (x, z, room = 0) => !(Math.abs(x) < 1.25 + room && z > cot[1]) && !near(x, z, cot, 3.6 + room) && !near(x, z, fire, 3 + room) && !near(x, z, bench, 2.2 + room) && !near(x, z, evo, 2.5 + room) && !near(x, z, pond, 2.1 + room)
    && !(x > S.front - 2.3 - room && x < S.x + 1.8 && z > S.z[0] - 1.4 - room && z < S.z[1] + 2.2 + room) && !(Math.abs(z - 1.5) < 1 && x > 0 && x < 9) && !(Math.abs(z - bench[1]) < 0.9 && x < 0 && x > bench[0]) && !(Math.abs(z - evo[1]) < 1.0 && x < 0 && x > evo[0]);
  const tufts = [], outside = [], sprigs = [], flowers = [], clovers = [];
  for (let i = 0; i < 600 && tufts.length < 150; i++) {
    // Thickest along the fence, where nobody walks.
    const a = rand() * 6.283, r = rand() < 0.6 ? R - 0.4 - rand() * 2.2 : Math.sqrt(rand()) * R, x = Math.cos(a) * r, z = Math.sin(a) * r;
    if (free(x, z, 0.2) && !near(x, z, Y.meadow.center, Y.meadow.radius)) tufts.push({ at: [x, 0, z], turn: rand() * 6.28, size: rand.range(0.75, 1.35), tint: rand.pick(['#96b04f', '#86a248', '#a9ba5a', '#789a47']) });
  }
  for (let i = 0; i < 220; i++) { const a = rand() * 6.283, r = R + 0.8 + rand() * 22, x = Math.cos(a) * r, z = Math.sin(a) * r; if (Math.abs(x) > 1.6 || z < 0) outside.push({ at: [x, rise(x, z) - 0.03, z], turn: rand() * 6.28, size: rand.range(0.9, 1.7), tint: rand.pick(['#93a953', '#86a04f', '#9bae58']) }); }
  for (let i = 0; i < 900 && sprigs.length < 210; i++) { const a = rand() * 6.283, r = Math.sqrt(rand()) * R, x = Math.cos(a) * r, z = Math.sin(a) * r; if (free(x, z)) sprigs.push({ at: [x, 0, z], turn: rand() * 6.28, size: rand.range(0.7, 1.3), tint: rand.pick(['#9bb253', '#8ca64c', '#aebc5e']) }); }
  for (let i = 0; i < 88; i++) {
    // In small groups around the edge of the meadow, so the creatures have the middle.
    const k = Math.floor(i / 4), a = k * 0.286 + (rand() - 0.5) * 0.2, r = Y.meadow.radius + 0.5 - speck(k, 8) * 1.6 + (rand() - 0.5) * 1.1, x = mx + Math.cos(a) * r, z = mz + Math.sin(a) * r; if (free(x, z)) clovers.push({ at: [x, 0, z], turn: rand() * 6.28, size: rand.range(0.5, 0.75), tint: rand.pick(PETALS) }); }
  for (let i = 0; i < 72; i++) {
    const k = Math.floor(i / 6), a = k * 0.62 + 0.2, r = R - 1.6 - speck(k) * 6, x = Math.cos(a) * r + (rand() - 0.5) * 1.7, z = Math.sin(a) * r + (rand() - 0.5) * 1.7;
    if (free(x, z)) flowers.push({ at: [x, 0, z], turn: rand() * 6.28, size: rand.range(0.85, 1.3), tint: PETALS[(k + 2 * Math.floor(rand() * 2)) % PETALS.length] });
  }
  const blade = matt({ sway: 0.07, leafy: true });
  group.add(scatter(plant.tuftShape(), blade, tufts), scatter(plant.sprigShape(), blade, sprigs), scatter(plant.cloverShape(), blade, clovers), scatter(plant.flowerShape(), blade, flowers));
  const reeds = [], pads = [];
  for (let i = 0; i < 9; i++) { const a = 2.4 + (i / 9) * 3.4; reeds.push({ at: [pond[0] + Math.sin(a) * 1.75, 0, pond[1] + Math.cos(a) * 1.75], turn: i * 2, size: rand.range(0.75, 1.1), tint: rand.pick(['#7f9a45', '#6d8b42']) }); }
  for (let i = 0; i < 5; i++) pads.push({ at: [pond[0] + Math.sin(i * 1.4) * (0.5 + 0.12 * i), 0.012, pond[1] + Math.cos(i * 1.4) * (0.5 + 0.12 * i)], turn: i * 2.2, size: 0.8 + 0.25 * (i % 3), tint: '#6fa04b' });
  group.add(scatter(plant.reedShape(), blade, reeds, { cast: true }), scatter(plant.lilyShape(), blade, pads));

  const leaf = matt({ sway: 0.006, clear: true }), firs = [], rounds = [], bushes = [], stones = [];
  for (let i = 0; i < 120 && firs.length + rounds.length < 74; i++) {
    const a = rand() * Math.PI * 2, r = R + 2.6 + rand() ** 1.3 * 26, x = Math.cos(a) * r, z = Math.sin(a) * r;
    let off = Math.abs(a - gateAngle); if (off > Math.PI) off = 2 * Math.PI - off;
    if (off < 0.24 || [...firs, ...rounds].some((t) => near(x, z, [t.at[0], t.at[2]], 2.3))) continue; // keep the way out open
    const item = { at: [x, rise(x, z) - 0.1, z], turn: rand() * 6.28, lean: (rand() - 0.5) * 0.07, tint: rand.pick(LEAVES) }, s = rand.range(0.85, 1.55);
    if (rand() < 0.8) firs.push({ ...item, size: [s, s * rand.range(0.92, 1.25), s] }); else rounds.push({ ...item, size: s * 0.95, tint: rand.pick(['#93a53e', '#a8a63d', '#7e9a3f']) });
  }
  for (let i = 0; i < 34; i++) { const a = rand() * 6.283, r = R + 1.2 + rand() * 12, x = Math.cos(a) * r, z = Math.sin(a) * r; if (Math.abs(x) > 2.6 || z < 0) (i % 3 ? bushes : stones).push({ at: [x, rise(x, z) - 0.05, z], turn: rand() * 6.28, size: rand.range(0.7, 1.5) * (i % 3 ? 1 : 0.6), tint: i % 3 ? rand.pick(LEAVES) : '#a39d92' }); }
  const homeland = createHomeland(db, group, { wild: { tufts: outside, firs, rounds, bushes, stones }, gate: { angle: gateAngle, half: 2.4 / R }, solid, leaf, blade });

  // ---- Fire, the floating light, and glows --------------------------------------------------------
  const flames = createFlames();
  flames.mesh.position.set(fire[0], 0.1, fire[1]);
  const O = createKit(301);
  O.lit(1.1, () => O.ball(0.46, '#c49cff', { sides: 10, rows: 7, vary: 0.45 }));
  const orb = O.mesh(matt(), { cast: false, receive: false });
  const M = createKit(302); M.lit(1, () => M.rock([1, 1, 1], '#cfa8ff', { sides: 5, rows: 3, sink: 0 }));
  const motes = new THREE.InstancedMesh(M.mesh(matt()).geometry, matt(), 22); motes.frustumCulled = false;
  group.add(flames.mesh, orb, motes); orb.visible = motes.visible = awake;
  const gx = Math.cos(gateAngle) * R, gz = Math.sin(gateAngle) * R;
  group.add(glows([
    { at: [fire[0], 0.62, fire[1]], size: 1.9, color: '#ff9a45', strength: 0.5, flicker: 0.3 }, { at: [fire[0], 0.03, fire[1]], size: 4.4, color: '#ff8a3a', strength: 0.4, flicker: 0.25, flat: true },
    ...(!awake ? [] : [{ at: [evo[0], 1.72, evo[1]], size: 2.3, color: '#a14dff', strength: 0.85 }, { at: [evo[0], 1.72, evo[1]], size: 0.75, color: '#ffd9ff', strength: 0.9 }, { at: [evo[0], 0.03, evo[1]], size: 3.6, color: '#8a5cff', strength: 0.3, flat: true }]),
    ...[-1, 1].flatMap((s) => [{ at: [gx + s * 1.55, 2.75, gz], size: 0.75, color: '#ffc070', strength: 0.5 }]), { at: [gx, 0.03, gz], size: 3.4, color: '#ffb060', strength: 0.24, flat: true },
    { at: [bench[0] - 0.78, 2.05, bench[1] - 0.42], size: 0.8, color: '#ffc070', strength: 0.55 }, { at: [bench[0], 0.03, bench[1]], size: 2.4, color: '#ffb060', strength: 0.22, flat: true },
    ...house.lights.map(([x, y, z, size, strength]) => ({ at: [cot[0] + x, y, cot[1] + z], size, color: '#ffc070', strength })), { at: [cot[0], 0.03, cot[1] + 3.4], size: 3.6, color: '#ffb060', strength: 0.3, flat: true },
    ...hung.map((p) => ({ at: p, size: 0.6, color: '#ffc070', strength: 0.5, flicker: 0.1 })), ...hung.map((p) => ({ at: [p[0] - 0.3, 0.03, p[2]], size: 2, color: '#ffb060', strength: 0.16, flat: true })),
    ...bulbs.map((p) => ({ at: p, size: 0.3, color: '#ffc878', strength: 0.6, flicker: 0.25 })),
  ]));

  // ---- "Stand here" rings at the stations ---------------------------------------------------------
  const ringMat = new THREE.MeshBasicMaterial({ color: '#fff0c2', transparent: true, opacity: 0.3, side: THREE.DoubleSide, depthWrite: false });
  for (const s of H.stations) if (s.radius && s.kind !== 'hearth' && s.kind !== 'treasures' && (awake || s.kind !== 'stones')) for (let i = 0; i < 10; i++) {
    const m = new THREE.Mesh(new THREE.RingGeometry(s.radius + 0.56, s.radius + 0.68, 4, 1, (i / 10) * 6.283, 0.38), ringMat);
    m.rotation.x = -Math.PI / 2; m.position.set(s.pos[0], 0.03, s.pos[1]); group.add(m);
  }

  // An amber arrow over a place where there is something to do.
  const arrows = {}, A = createKit(304); A.lit(0.7, () => A.drum([[0, 0.01], [0.26, 0.17], [0.31, 0.01]], '#ffb01e', { sides: 4 }));
  for (const [kind, y] of [['bench', 2.7], ['stones', 3.5], ['hearth', 2.5]]) { const m = A.mesh(matt(), { cast: false }), [x, z] = station(kind).pos; m.position.set(x, y, z); m.userData.y = y; m.visible = false; arrows[kind] = m; group.add(m); }
  { const m = A.mesh(matt(), { cast: false }); m.position.set(S.front - 0.5, 3.75, (S.z[0] + S.z[1]) / 2); m.userData.y = 3.75; m.visible = false; arrows.stables = m; group.add(m); }
  // One stall for each kind. The ones that are not built yet are boarded up.
  let boarded = null, shownRooms = -1;
  function boards(rooms) {
    shownRooms = rooms; if (boarded) { group.remove(boarded); boarded.geometry.dispose(); boarded = null; }
    const open = rooms, gap = (S.z[1] - S.z[0]) / (S.stalls - 1); if (open >= S.stalls) return;
    const B = createKit(305);
    for (let i = open; i < S.stalls; i++) for (let k = 0; k < 4; k++) { const z = S.z[0] + (i - 0.5) * gap, y = 0.55 + k * 0.46, tip = (speck(i, k, 9) - 0.5) * 0.3; B.beam([S.front - 0.09, y + tip, z + 0.04], [S.front - 0.09, y - tip, z + gap - 0.04], 0.1, k % 2 ? '#a9794c' : '#8f633d'); }
    boarded = B.mesh(matt()); group.add(boarded);
  }
  const box = new THREE.Box3(new THREE.Vector3(cot[0] - 3.4, 0, cot[1] - 2.8), new THREE.Vector3(cot[0] + 3.4, 5, cot[1] + 2.75)), ray = new THREE.Ray(), hit = new THREE.Vector3(), m4 = new THREE.Matrix4(), v = new THREE.Vector3(), s3 = new THREE.Vector3(), q0 = new THREE.Quaternion();

  return {
    group,
    /** Where the shared lamps should shine while at home: [x, y, z, colour, strength, reach]. */
    lamps: [[fire[0], 1.1, fire[1], '#ff9a4a', 30, 15], [cot[0], 2.6, cot[1] + 3.2, '#ffc27a', 18, 12], [gx, 2.6, gz - 0.6, '#ffc27a', 16, 11], ...(awake ? [[evo[0], 1.8, evo[1], '#a070ff', 16, 9]] : [])],
    sync(sim, time, dt, camera, focus) {
      homeland.sync(sim, time); shelf.sync(sim.yard.camp?.treasures);
      if (sim.yard.rooms !== shownRooms) boards(sim.yard.rooms);
      for (const k in arrows) { const m = arrows[k]; m.visible = !!sim.yard.news?.[k]?.length; m.position.y = m.userData.y + 0.14 * Math.sin(time * 3); m.rotation.y = time * 1.4; }
      ray.origin.copy(camera.position); ray.direction.copy(focus).sub(camera.position); const far = ray.direction.length(); ray.direction.normalize();
      const at = box.containsPoint(camera.position) ? camera.position : ray.intersectBox(box, hit);
      house.sync(time, dt, !!at && at.distanceTo(camera.position) < far);
      flames.sync(time, 0.72 + 0.24 * (sim.yard.hearth || 1));
      orb.position.set(evo[0], 1.72 + Math.sin(time * 1.6) * 0.09, evo[1]); orb.rotation.y = time * 0.5;
      for (let i = 0; i < 22; i++) {
        const k = (time * (0.1 + 0.05 * speck(i)) + i / 22) % 1, a = i * 2.4 + time * (0.5 + speck(i, 2) * 0.5), r = 0.62 + 0.55 * speck(i, 3) * (1 - k * 0.4);
        motes.setMatrixAt(i, m4.compose(v.set(evo[0] + Math.sin(a) * r, 1.0 + k * 2.1, evo[1] + Math.cos(a) * r), q0, s3.setScalar(0.055 * Math.sin(k * Math.PI) * (0.6 + speck(i, 4)))));
      }
      motes.instanceMatrix.needsUpdate = true;
      ringMat.opacity = 0.2 + 0.1 * Math.sin(time * 2.4);
    },
  };
}
