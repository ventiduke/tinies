// The home yard, drawn from data/home.json (`yard`): placeholder shapes, warm light.
// Reads sim.yard for what each plot is growing; holds no rules.

import * as THREE from 'three';
import { FUND_COLORS } from '../core/vec.js';

export function createYardScene(db) {
  const Y = db.home.yard, R = Y.radius;
  const group = new THREE.Group();
  const solid = (color, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness: 1, flatShading: true, ...extra });
  const lit = (color, intensity = 1.5) => new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: intensity, roughness: 0.6 });
  const add = (geo, mat, x, y, z, parent = group) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); parent.add(m); return m; };
  const box = (w, h, d, mat, x, y, z, parent = group) => add(new THREE.BoxGeometry(w, h, d), mat, x, y, z, parent);
  let seed = 4242;
  const rand = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const station = (kind) => Y.stations.find((s) => s.kind === kind);

  const wood = solid(0x8a6844), darkWood = solid(0x5c432c), stone = solid(0x8d8f9a), warm = lit(0xffd58a, 1.8);

  // ---- Ground: lawn, meadow, paths, pond ------------------------------------------------------
  const flatDisc = (radius, color, x, z, y, opacity = 1) => {
    const m = add(new THREE.CircleGeometry(radius, 48), new THREE.MeshStandardMaterial({ color, roughness: 1, transparent: opacity < 1, opacity }), x, y, z);
    m.rotation.x = -Math.PI / 2;
    return m;
  };
  flatDisc(R + 0.6, 0x8ab866, 0, 0, 0.014);
  flatDisc(Y.meadow.radius + 0.8, 0xa3cc78, Y.meadow.center[0], Y.meadow.center[1], 0.02);
  const pathMat = new THREE.MeshStandardMaterial({ color: 0xd3bd91, roughness: 1 });
  const path = (x1, z1, x2, z2, w = 1.5) => {
    const len = Math.hypot(x2 - x1, z2 - z1);
    const m = add(new THREE.PlaneGeometry(w, len), pathMat, (x1 + x2) / 2, 0.026, (z1 + z2) / 2);
    m.rotation.x = -Math.PI / 2; m.rotation.z = Math.atan2(x2 - x1, z2 - z1);
  };
  const cot = station('cottage'), gateS = station('gate'), bench = station('packing'), evo = station('evolution');
  path(0, cot.pos[1] + 2.2, 0, gateS.pos[1] + 5, 1.8);
  path(0, 2, Y.plots[2][0] - 2, 2, 1.2);
  path(0, bench.pos[1], bench.pos[0] + 1, bench.pos[1], 1.2);
  path(0, evo.pos[1], evo.pos[0] + 1.5, evo.pos[1], 1.2);
  const pondAt = [Y.meadow.center[0] - 3.6, Y.meadow.center[1] + 3.4];
  flatDisc(1.9, 0x6a5a44, pondAt[0], pondAt[1], 0.03);
  const pond = flatDisc(1.65, 0x6fc0dd, pondAt[0], pondAt[1], 0.035, 0.9);
  const reedGeo = new THREE.ConeGeometry(0.06, 0.9, 4);
  for (let i = 0; i < 9; i++) { const a = rand() * 6.28; add(reedGeo, solid(0x4f8a4a), pondAt[0] + Math.cos(a) * 1.75, 0.45, pondAt[1] + Math.sin(a) * 1.75); }
  // Flowers in the meadow.
  const petalGeo = new THREE.SphereGeometry(0.09, 6, 5), petals = [0xffe27a, 0xff9fb8, 0xffffff, 0xc9a6ff].map((c) => lit(c, 0.25));
  for (let i = 0; i < 46; i++) {
    const a = rand() * 6.28, r = Math.sqrt(rand()) * (Y.meadow.radius + 0.5);
    add(petalGeo, petals[i % petals.length], Y.meadow.center[0] + Math.cos(a) * r, 0.12, Y.meadow.center[1] + Math.sin(a) * r);
  }

  // ---- Fence, with a gap at the gate -----------------------------------------------------------
  const gateAngle = Math.atan2(gateS.pos[1], gateS.pos[0]), gap = 2.4 / R;
  const postGeo = new THREE.BoxGeometry(0.16, 1.15, 0.16);
  const posts = Math.floor((2 * Math.PI * R) / 1.7);
  for (let i = 0; i < posts; i++) {
    const a = gateAngle + gap + ((2 * Math.PI - 2 * gap) * i) / (posts - 1);
    add(postGeo, wood, Math.cos(a) * R, 0.57, Math.sin(a) * R).rotation.y = -a;
  }
  for (const y of [0.45, 0.9]) {
    const holder = new THREE.Group();
    holder.rotation.x = Math.PI / 2; holder.position.y = y;
    const rail = new THREE.Mesh(new THREE.TorusGeometry(R, 0.05, 5, 140, 2 * Math.PI - 2 * gap), wood);
    rail.rotation.z = gateAngle + gap;
    holder.add(rail); group.add(holder);
  }

  // ---- Gate ------------------------------------------------------------------------------------
  const gate = new THREE.Group();
  gate.position.set(Math.cos(gateAngle) * R, 0, Math.sin(gateAngle) * R);
  gate.rotation.y = Math.PI / 2 - gateAngle;
  for (const x of [-2.1, 2.1]) box(0.36, 3.3, 0.36, darkWood, x, 1.65, 0, gate);
  box(5, 0.34, 0.44, darkWood, 0, 3.4, 0, gate);
  box(1.9, 0.5, 0.08, solid(0xe9d9b0), 0, 2.85, 0.1, gate);
  const gateLamp = add(new THREE.SphereGeometry(0.2, 10, 8), warm, 1.5, 2.75, 0, gate);
  const gateLight = new THREE.PointLight(0xffc27a, 16, 13, 1.6); gateLight.position.set(0, 2.7, -0.5); gate.add(gateLight);
  group.add(gate);

  // ---- Cottage ---------------------------------------------------------------------------------
  const house = new THREE.Group();
  house.position.set(cot.pos[0], 0, cot.pos[1]);
  box(5.2, 2.9, 4.2, solid(0xf2e4c8), 0, 1.45, 0, house);
  const roof = add(new THREE.ConeGeometry(4.3, 2.3, 4), solid(0xb9553d), 0, 4.0, 0, house);
  roof.rotation.y = Math.PI / 4; roof.scale.set(1, 1, 0.86);
  box(0.6, 1.5, 0.6, solid(0x9a6a55), 1.5, 4.3, -0.6, house);
  box(1.05, 1.95, 0.12, darkWood, 0, 0.98, 2.12, house);
  add(new THREE.SphereGeometry(0.07, 6, 5), warm, 0.36, 1.0, 2.2, house);
  for (const x of [-1.65, 1.65]) { box(1.0, 0.9, 0.1, warm, x, 1.7, 2.12, house); box(1.16, 0.1, 0.16, darkWood, x, 1.2, 2.14, house); }
  box(2.2, 0.16, 1.1, stone, 0, 0.08, 2.6, house);
  const porch = new THREE.PointLight(0xffc27a, 22, 15, 1.5); porch.position.set(0, 2.7, 3.2); house.add(porch);
  add(new THREE.SphereGeometry(0.16, 10, 8), warm, 0, 2.55, 2.3, house);
  // A flower box under each window.
  for (const x of [-1.65, 1.65]) { box(1.1, 0.22, 0.3, wood, x, 1.05, 2.3, house); for (let i = 0; i < 4; i++) add(petalGeo, petals[(i + (x > 0 ? 1 : 0)) % petals.length], x - 0.4 + i * 0.27, 1.25, 2.3, house); }
  group.add(house);

  // ---- Packing bench ---------------------------------------------------------------------------
  const bn = new THREE.Group();
  bn.position.set(bench.pos[0], 0, bench.pos[1]);
  box(2.2, 0.12, 1.0, wood, 0, 0.92, 0, bn);
  for (const [x, z] of [[-1, -0.4], [1, -0.4], [-1, 0.4], [1, 0.4]]) box(0.12, 0.9, 0.12, darkWood, x, 0.45, z, bn);
  const sackOnBench = add(new THREE.SphereGeometry(0.42, 10, 8), solid(0x8a5a2b, { flatShading: false }), -0.45, 1.25, 0, bn);
  sackOnBench.scale.set(1, 0.85, 0.9);
  box(0.5, 0.4, 0.5, solid(0xa98458), 0.6, 1.18, 0.1, bn);
  box(0.6, 0.45, 0.6, solid(0x9c7a50), 1.5, 0.23, 0.2, bn);
  box(0.1, 2.3, 0.1, darkWood, -1.25, 1.15, -0.55, bn);
  add(new THREE.SphereGeometry(0.17, 10, 8), warm, -1.25, 2.35, -0.55, bn);
  const benchLight = new THREE.PointLight(0xffc27a, 10, 9, 1.6); benchLight.position.set(-1.1, 2.3, -0.3); bn.add(benchLight);
  group.add(bn);

  // ---- Evolution station -----------------------------------------------------------------------
  const ev = new THREE.Group();
  ev.position.set(evo.pos[0], 0, evo.pos[1]);
  add(new THREE.CylinderGeometry(1.25, 1.4, 0.5, 10), stone, 0, 0.25, 0, ev);
  add(new THREE.CylinderGeometry(0.75, 0.9, 0.5, 10), solid(0x6f7180), 0, 0.72, 0, ev);
  const vatMat = lit(0xa58bff, 1.6);
  const vat = add(new THREE.SphereGeometry(0.55, 14, 10), vatMat, 0, 1.35, 0, ev);
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2 + 0.5;
    const s = box(0.45, 1.9 + i * 0.3, 0.35, solid(0x7c7e8c), Math.cos(a) * 1.9, 0.95 + i * 0.15, Math.sin(a) * 1.9, ev);
    s.rotation.y = a; s.rotation.z = 0.08 * (i - 1);
  }
  const vatLight = new THREE.PointLight(0xa58bff, 14, 11, 1.6); vatLight.position.set(0, 1.6, 0); ev.add(vatLight);
  group.add(ev);

  // ---- Fire pit with log seats -----------------------------------------------------------------
  const fire = new THREE.Group();
  fire.position.set(Y.firePit[0], 0, Y.firePit[1]);
  const pebble = new THREE.DodecahedronGeometry(0.2, 0);
  for (let i = 0; i < 9; i++) { const a = (i / 9) * 6.283; add(pebble, stone, Math.cos(a) * 0.75, 0.12, Math.sin(a) * 0.75, fire).rotation.y = a * 3; }
  const logGeo = new THREE.CylinderGeometry(0.11, 0.11, 0.9, 6);
  for (let i = 0; i < 3; i++) { const l = add(logGeo, darkWood, 0, 0.2, 0, fire); l.rotation.z = Math.PI / 2 - 0.5; l.rotation.y = (i / 3) * Math.PI * 2; }
  const flame = add(new THREE.ConeGeometry(0.32, 0.9, 7), lit(0xff9a3c, 2.4), 0, 0.6, 0, fire);
  const flame2 = add(new THREE.ConeGeometry(0.18, 0.6, 6), lit(0xffe08a, 2.6), 0.05, 0.55, 0.04, fire);
  const fireLight = new THREE.PointLight(0xff9a4a, 26, 16, 1.5); fireLight.position.set(0, 1.0, 0); fire.add(fireLight);
  const seatGeo = new THREE.CylinderGeometry(0.28, 0.28, 1.7, 8);
  for (const a of [0.9, 2.5, 4.2, 5.5]) { const s = add(seatGeo, wood, Math.cos(a) * 2.3, 0.28, Math.sin(a) * 2.3, fire); s.rotation.z = Math.PI / 2; s.rotation.y = -a + Math.PI / 2; }
  group.add(fire);

  // ---- String lights from the cottage to two poles ---------------------------------------------
  const bulbGeo = new THREE.SphereGeometry(0.09, 6, 5), bulbs = [];
  const bulbMats = [0xffd58a, 0xff9f7a, 0xfff2c0, 0xffb7d0].map((c) => lit(c, 2));
  for (const side of [-1, 1]) {
    const from = [cot.pos[0] + side * 2.5, 3.0, cot.pos[1] + 2.1], to = [side * 7.5, 2.7, cot.pos[1] + 9.5];
    box(0.12, 2.8, 0.12, darkWood, to[0], 1.4, to[2]);
    for (let i = 1; i < 11; i++) {
      const t = i / 11, sag = Math.sin(t * Math.PI) * 0.6;
      bulbs.push(add(bulbGeo, bulbMats[(i + (side > 0 ? 2 : 0)) % bulbMats.length], from[0] + (to[0] - from[0]) * t, from[1] + (to[1] - from[1]) * t - sag, from[2] + (to[2] - from[2]) * t));
    }
  }

  // ---- Trees beyond the fence ------------------------------------------------------------------
  const trunkGeo = new THREE.CylinderGeometry(0.18, 0.26, 1.4, 6), leafGeo = new THREE.ConeGeometry(1.25, 3.2, 7);
  const leaves = [solid(0x3f7a4a), solid(0x4d8a52), solid(0x5c9a58)], trunk = solid(0x5a4630);
  for (let i = 0; i < 64; i++) {
    const a = rand() * Math.PI * 2, r = R + 1.8 + rand() * 11;
    let off = Math.abs(a - gateAngle); if (off > Math.PI) off = 2 * Math.PI - off;
    if (off < 0.2) continue; // keep the way out open
    const s = 0.8 + rand() * 0.9, x = Math.cos(a) * r, z = Math.sin(a) * r;
    add(trunkGeo, trunk, x, 0.7 * s, z).scale.setScalar(s);
    add(leafGeo, leaves[i % 3], x, (1.4 + 1.5) * s, z).scale.setScalar(s);
  }

  // ---- "Stand here" rings at the stations ------------------------------------------------------
  const rings = [];
  for (const s of Y.stations) {
    const m = add(new THREE.RingGeometry(s.radius + 0.55, s.radius + 0.7, 48), new THREE.MeshBasicMaterial({ color: 0xfff0c2, transparent: true, opacity: 0.3, side: THREE.DoubleSide, depthWrite: false }), s.pos[0], 0.04, s.pos[1]);
    m.rotation.x = -Math.PI / 2;
    rings.push(m);
  }

  // ---- Garden plots: rebuilt whenever home changes ---------------------------------------------
  const plotGroup = new THREE.Group();
  group.add(plotGroup);
  const sproutGeo = new THREE.ConeGeometry(0.13, 0.5, 5), leafBall = new THREE.SphereGeometry(0.13, 6, 5);
  let shownVersion = -1;
  function buildPlots(plots) {
    for (const child of [...plotGroup.children]) { plotGroup.remove(child); child.traverse((o) => { if (o.material && o.material.userData.own) o.material.dispose(); }); }
    plots.forEach((plot, i) => {
      if (i >= Y.plots.length) return;
      const g = new THREE.Group();
      g.position.set(Y.plots[i][0], 0, Y.plots[i][1]);
      const size = Y.plotRadius * 1.75, deep = plot.type !== 'garden';
      box(size, deep ? 0.42 : 0.26, size, solid(deep ? 0x3f2a1c : 0x5d4029), 0, deep ? 0.21 : 0.13, 0, g);
      const rim = deep ? 0.55 : 0.36;
      for (const [x, z, w, d] of [[0, size / 2, size + 0.2, 0.14], [0, -size / 2, size + 0.2, 0.14], [size / 2, 0, 0.14, size + 0.2], [-size / 2, 0, 0.14, size + 0.2]]) box(w, rim, d, wood, x, rim / 2, z, g);
      // A signpost, tinted with what grows here.
      box(0.08, 0.9, 0.08, darkWood, -size / 2 - 0.25, 0.45, size / 2 + 0.25, g);
      const tint = plot.dominant != null ? FUND_COLORS[plot.dominant] : '#cfc6b0';
      const signMat = solid(tint); signMat.userData.own = true;
      box(0.5, 0.32, 0.06, signMat, -size / 2 - 0.25, 0.95, size / 2 + 0.25, g);
      if (plot.variantId) {
        const mat = lit(tint, 0.35); mat.userData.own = true;
        for (let r = 0; r < 3; r++) for (let c = 0; c < 4; c++) {
          const x = -size / 2 + 0.5 + c * ((size - 1) / 3), z = -size / 2 + 0.55 + r * ((size - 1.1) / 2), top = deep ? 0.42 : 0.26;
          add(sproutGeo, solid(0x5fa04c), x, top + 0.22, z, g);
          add(leafBall, mat, x, top + 0.5, z, g);
        }
      } else {
        for (let r = 0; r < 3; r++) box(size - 0.6, 0.06, 0.16, solid(0x4a3221), 0, (deep ? 0.42 : 0.26) + 0.02, -size / 2 + 0.55 + r * ((size - 1.1) / 2), g);
      }
      plotGroup.add(g);
    });
  }

  return {
    group,
    /** Lights to dim when the yard is not shown (a hidden group still lights the scene otherwise). */
    sync(sim, time) {
      if (sim.yard.version !== shownVersion) { shownVersion = sim.yard.version; buildPlots(sim.yard.plots); }
      const flick = 0.85 + 0.15 * Math.sin(time * 11) * Math.sin(time * 7.3);
      fireLight.intensity = 26 * flick;
      flame.scale.set(1, 0.9 + 0.2 * Math.sin(time * 9), 1); flame2.scale.set(1, 0.9 + 0.25 * Math.sin(time * 13 + 1), 1);
      flame.rotation.y = time * 2;
      vat.position.y = 1.35 + Math.sin(time * 1.6) * 0.08;
      vatMat.emissiveIntensity = 1.4 + 0.5 * Math.sin(time * 2.2);
      pond.material.opacity = 0.86 + 0.06 * Math.sin(time * 1.3);
      bulbs.forEach((b, i) => { b.scale.setScalar(0.9 + 0.2 * Math.sin(time * 2 + i * 1.3)); });
      gateLamp.position.y = 2.75 + Math.sin(time * 1.4) * 0.03;
      for (const r of rings) r.material.opacity = 0.22 + 0.12 * Math.sin(time * 2.4);
    },
  };
}
