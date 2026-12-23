// three.js view of the sim. Reads sim state every frame and never writes game rules.
// Creatures use their model from data/models.json when there is one (models.js). The rest is
// placeholder art: primitives tinted by dominant fundamental, statuses as orbiting orbs.

import * as THREE from 'three';
import { FUND_COLORS, dominant } from '../core/vec.js';
import { activeStatuses } from '../core/combat.js';
import { sizeMultiplier, isCloaked } from '../core/energy.js';
import { createYardScene } from './yardScene.js';
import { createAtmosphere } from './scenery/atmosphere.js';
import { shared } from './scenery/kit.js';
import { createPlayer, sackState } from './player.js';
import { placeholderBody } from './creatureBody.js';
import { flap } from './models.js';
import { createMotion, follow } from './creatures/motion.js';

const FACTION_RING = { player: 0x58d0ff, wild: 0xff5a4a, neutral: 0xf4f4f4 };

function groundTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const g = c.getContext('2d');
  g.fillStyle = '#5f8a4a'; g.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 500; i++) {
    g.fillStyle = `rgba(${70 + Math.random() * 50},${120 + Math.random() * 60},${55 + Math.random() * 35},0.5)`;
    g.fillRect(Math.random() * 256, Math.random() * 256, 2 + Math.random() * 4, 2 + Math.random() * 4);
  }
  g.strokeStyle = 'rgba(255,255,255,0.16)'; g.lineWidth = 2; g.strokeRect(0, 0, 256, 256);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export function createRenderer(canvas, db, sim, models = null) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
  renderer.setPixelRatio(Math.min(2, devicePixelRatio || 1));
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(60, 1, 0.1, 300);

  const air = createAtmosphere(scene, renderer);
  // A fixed set of lamps, moved to where they are needed: adding or removing a light would make
  // the graphics driver prepare every material again.
  const lamps = [0, 1, 2, 3].map(() => { const l = new THREE.PointLight(0xffffff, 0, 12, 1.6); scene.add(l); return l; });

  const half = db.tuning.world.arenaHalfSize;
  const tex = groundTexture();
  tex.repeat.set(half / 2, half / 2);
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(half * 2, half * 2), new THREE.MeshStandardMaterial({ map: tex, roughness: 1 }));
  ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true;
  // Everything that belongs to the wild area sits in one group, hidden while at home.
  const wildGroup = new THREE.Group();
  wildGroup.add(ground);
  scene.add(wildGroup);
  // Scattered rocks, purely for a sense of place and motion.
  const rockGeo = new THREE.DodecahedronGeometry(1, 0);
  const rockMat = new THREE.MeshStandardMaterial({ color: 0x6f7480, roughness: 1, flatShading: true });
  let seed = 12345;
  const rand = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < 60; i++) {
    const x = (rand() - 0.5) * half * 1.9, z = (rand() - 0.5) * half * 1.9;
    if (Math.hypot(x, z) < 5) continue;
    const r = new THREE.Mesh(rockGeo, rockMat);
    const s = 0.3 + rand() * 0.9;
    r.position.set(x, s * 0.3, z); r.scale.set(s, s * 0.7, s); r.rotation.y = rand() * 6;
    wildGroup.add(r);
  }

  // ---- The wild area: terrain, gate, material nodes, lantern --------------------------------
  const terrainViews = [];
  const propMat = (color) => new THREE.MeshStandardMaterial({ color, roughness: 1, flatShading: true });
  const tuftGeo = new THREE.ConeGeometry(0.22, 1.1, 5), stumpGeo = new THREE.CylinderGeometry(0.12, 0.2, 0.9, 6);
  for (const t of db.world.terrains) {
    const disc = new THREE.Mesh(new THREE.CircleGeometry(t.radius, 48), new THREE.MeshStandardMaterial({ color: t.color, roughness: 1, transparent: true, opacity: 0.82 }));
    disc.rotation.x = -Math.PI / 2; disc.position.set(t.center[0], 0.012, t.center[1]);
    wildGroup.add(disc);
    terrainViews.push({ t, disc });
    // A few props so each terrain reads from a distance.
    const prop = t.id === 'tallGrass' ? [tuftGeo, propMat(0x6fae4a), 90, 0.55] : t.id === 'shadedRocks' ? [rockGeo, propMat(0x4b5068), 26, 0.5]
      : t.id === 'ashField' ? [stumpGeo, propMat(0x2c2826), 22, 0.45] : t.id === 'marsh' ? [tuftGeo, propMat(0x35606a), 40, 0.5] : null;
    if (!prop) continue;
    for (let i = 0; i < prop[2]; i++) {
      const ang = rand() * Math.PI * 2, r = Math.sqrt(rand()) * t.radius * 0.97;
      const m = new THREE.Mesh(prop[0], prop[1]);
      const s = 0.7 + rand() * 1.1;
      m.scale.setScalar(s * (t.id === 'shadedRocks' ? 1.5 : 1));
      m.position.set(t.center[0] + Math.cos(ang) * r, prop[3] * s, t.center[1] + Math.sin(ang) * r);
      m.rotation.y = rand() * 6;
      wildGroup.add(m);
    }
  }
  const gate = new THREE.Group();
  const postGeo = new THREE.BoxGeometry(0.4, 3.2, 0.4), postMat = propMat(0x7a5a3a);
  for (const x of [-2, 2]) { const post = new THREE.Mesh(postGeo, postMat); post.position.set(x, 1.6, 0); gate.add(post); }
  const lintel = new THREE.Mesh(new THREE.BoxGeometry(4.8, 0.4, 0.5), postMat); lintel.position.y = 3.3; gate.add(lintel);
  gate.position.set(db.world.gate[0], 0, db.world.gate[2] - 1.5);
  const gateRing = new THREE.Mesh(new THREE.RingGeometry(db.tuning.wild.gateRadius - 0.15, db.tuning.wild.gateRadius, 40), new THREE.MeshBasicMaterial({ color: 0xffe9a8, transparent: true, opacity: 0.0, side: THREE.DoubleSide, depthWrite: false }));
  gateRing.rotation.x = -Math.PI / 2; gateRing.position.set(db.world.gate[0], 0.03, db.world.gate[2]);
  wildGroup.add(gateRing);
  const droppedSack = new THREE.Mesh(new THREE.SphereGeometry(0.45, 10, 8), new THREE.MeshStandardMaterial({ color: 0x8a5a2b, roughness: 1 }));
  droppedSack.scale.set(1, 0.75, 1); droppedSack.visible = false;
  wildGroup.add(droppedSack);
  wildGroup.add(gate);

  const nodeGeo = new THREE.IcosahedronGeometry(0.28, 0);
  let nodeSource = null;
  const nodeViews = [];
  function syncNodes(time) {
    const nodes = sim.wild ? sim.wild.nodes : null;
    if (nodes !== nodeSource) {
      for (const v of nodeViews) { scene.remove(v.m); v.m.material.dispose(); }
      nodeViews.length = 0;
      nodeSource = nodes;
      for (const n of nodes || []) {
        const color = FUND_COLORS[dominant(db.materials[n.materialId].composition)];
        const m = new THREE.Mesh(nodeGeo, new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 0.35, roughness: 0.4, flatShading: true }));
        scene.add(m); nodeViews.push({ n, m });
      }
    }
    for (const { n, m } of nodeViews) {
      m.visible = !n.taken;
      m.position.set(n.pos[0], 0.45 + Math.sin(time * 2 + n.id) * 0.08, n.pos[2]);
      m.rotation.y = time * 0.8 + n.id;
    }
  }

  // Defeated hostile creatures: a slumped body with a ring of stars while it can still be netted,
  // and what it drops floating over it.
  const huskGeo = new THREE.SphereGeometry(1, 12, 8);
  const starGeo = new THREE.TorusGeometry(1, 0.05, 6, 20);
  const huskViews = new Map();
  function syncHusks(time) {
    const husks = sim.wild ? sim.wild.husks : [];
    const seen = new Set();
    for (const hk of husks) {
      if (hk.taken) continue;
      seen.add(hk.id);
      let v = huskViews.get(hk.id);
      if (!v) {
        const species = db.species[hk.speciesId];
        const g = new THREE.Group();
        const col = new THREE.Color(FUND_COLORS[dominant(species.composition)]).multiplyScalar(0.55);
        const body = new THREE.Mesh(huskGeo, new THREE.MeshStandardMaterial({ color: col, roughness: 1, flatShading: true }));
        const r = Math.max(0.3, hk.radius * 1.3);
        body.scale.set(r, r * 0.45, r * 0.8); body.position.y = r * 0.4; body.rotation.z = 0.25;
        const stars = new THREE.Mesh(starGeo, new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.9 }));
        stars.rotation.x = Math.PI / 2; stars.position.y = r * 0.9 + 0.35; stars.scale.setScalar(r * 0.8);
        g.add(body, stars);
        let gem = null;
        if (hk.materialId) {
          const c = FUND_COLORS[dominant(db.materials[hk.materialId].composition)];
          gem = new THREE.Mesh(nodeGeo, new THREE.MeshStandardMaterial({ color: c, emissive: c, emissiveIntensity: 0.5, roughness: 0.4, flatShading: true }));
          gem.scale.setScalar(0.7);
          g.add(gem);
        }
        g.position.set(hk.pos[0], 0, hk.pos[2]);
        scene.add(g);
        v = { g, body, stars, gem, top: r * 0.9 };
        huskViews.set(hk.id, v);
      }
      v.stars.visible = hk.dazed > 0;
      v.stars.rotation.z = time * 3;
      // The ring fades through the last three seconds.
      v.stars.material.opacity = Math.min(0.9, hk.dazed / 3) * (0.75 + 0.25 * Math.sin(time * 9));
      if (v.gem) {
        v.gem.visible = hk.count > 0;
        v.gem.position.y = v.top + 0.75 + Math.sin(time * 2 + hk.id) * 0.08;
        v.gem.rotation.y = time * 1.2;
      }
    }
    for (const [id, v] of huskViews) {
      if (seen.has(id)) continue;
      scene.remove(v.g);
      v.body.material.dispose(); v.stars.material.dispose(); if (v.gem) v.gem.material.dispose();
      huskViews.delete(id);
    }
  }

  const lantern = new THREE.Group();
  const lampColor = db.effects[db.tuning.tools.lanternEffect].color;
  const lampMat = new THREE.MeshStandardMaterial({ color: lampColor, emissive: lampColor, emissiveIntensity: 1.6 });
  const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.22, 12, 8), lampMat); lamp.position.y = 0.75;
  const lampPost = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.08, 0.6, 6), propMat(0x3a3a3a)); lampPost.position.y = 0.3;
  lantern.add(lamp, lampPost);
  lantern.visible = false;
  scene.add(lantern);

  // Home: a fenced yard in late-afternoon light.
  const yard = createYardScene(db);
  yard.group.visible = false;
  scene.add(yard.group);

  let shownTime = null;
  function syncWorld(time, dt) {
    const tod = sim.yard ? 'home' : sim.wild ? sim.wild.time : 'day';
    if (tod !== shownTime) {
      shownTime = tod;
      const atHome = tod === 'home';
      wildGroup.visible = !atHome;
      yard.group.visible = atHome;
      air.set(tod);
      lamps.forEach((l, i) => { const at = atHome ? yard.lamps[i] : null; l.intensity = at ? at[4] : 0; if (at) { l.position.set(at[0], at[1], at[2]); l.color.set(at[3]); l.distance = at[5]; } });
      for (const v of terrainViews) v.disc.material.opacity = v.t.activeAt && v.t.activeAt !== tod ? 0.3 : 0.82;
    }
    gateRing.material.opacity = sim.wild && sim.wild.leftGate ? 0.55 + 0.25 * Math.sin(time * 3) : 0;
    droppedSack.visible = !!sim.droppedSack;
    if (sim.droppedSack) droppedSack.position.set(sim.droppedSack.pos[0], 0.3, sim.droppedSack.pos[2]);
    lantern.visible = !!sim.lantern;
    if (sim.lantern) { lantern.position.set(sim.lantern.pos[0], 0, sim.lantern.pos[2]); lamps[0].position.set(sim.lantern.pos[0], 0.9, sim.lantern.pos[2]); lamps[0].color.set(lampColor); lamps[0].distance = 16; }
    if (!sim.yard) lamps[0].intensity = sim.lantern ? (tod === 'night' ? 60 : 12) * (0.92 + 0.08 * Math.sin(time * 9)) : 0;
    else lamps[0].intensity = yard.lamps[0][4] * (0.85 + 0.15 * Math.sin(time * 11) * Math.sin(time * 7.3));
    syncNodes(time);
    syncHusks(time);
    if (sim.yard) yard.sync(sim, time, dt, camera, shared.focus.value);
  }

  // ---- Shared geometry --------------------------------------------------------------------
  const sphere = new THREE.SphereGeometry(1, 14, 10);
  const ringGeo = new THREE.RingGeometry(1.0, 1.15, 28);
  const orbGeo = new THREE.SphereGeometry(0.09, 8, 6);
  const discGeo = new THREE.CircleGeometry(1, 32);

  // ---- Player -----------------------------------------------------------------------------
  const traveller = createPlayer(), playerView = traveller.view;
  scene.add(playerView);

  const aimRing = new THREE.Mesh(new THREE.RingGeometry(0.5, 0.62, 28), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.6, depthWrite: false }));
  aimRing.rotation.x = -Math.PI / 2; aimRing.position.y = 0.03;
  scene.add(aimRing);

  // ---- Agents -----------------------------------------------------------------------------
  const views = new Map();

  function buildAgent(a) {
    const group = new THREE.Group();
    const loco = a.card.body.locomotion;
    const mat = new THREE.MeshStandardMaterial({ color: FUND_COLORS[a.card.dominant], roughness: 0.65, flatShading: loco === 'fly' });
    const n = a.card.body.swarmSize;
    const units = [];
    const size = a.card.stats.size;
    const maxUnits = n > 1 ? n * 2 : 1; // room for Multiply
    // A finished model if the species has one, else the placeholder shapes.
    const dressed = models?.has(a.speciesId) ? models.dress(a.speciesId, maxUnits, FUND_COLORS[a.card.dominant]) : null;
    const skins = dressed ? dressed.skins : [{ mat, color: mat.color.clone(), emissive: null, transparent: false, opacity: 1 }];
    for (let i = 0; i < maxUnits; i++) {
      const u = dressed ? dressed.bodies[i] : placeholderBody(loco, size, mat);
      // Swarm units sit on a disc around the centre.
      const ang = i * 2.399963, r = n > 1 ? a.radius * 0.75 * Math.sqrt((i + 0.5) / n) : 0;
      u.visible = false;
      u.userData.base = [Math.cos(ang) * r, Math.sin(ang) * r];
      u.userData.phase = i * 1.7;
      group.add(u); units.push(u);
    }
    const ring = new THREE.Mesh(ringGeo, new THREE.MeshBasicMaterial({ color: FACTION_RING[a.faction], transparent: true, opacity: 0.75, side: THREE.DoubleSide, depthWrite: false }));
    ring.rotation.x = -Math.PI / 2; ring.scale.setScalar(a.radius * 1.15);
    scene.add(ring);
    const orbs = [];
    for (let i = 0; i < 4; i++) {
      const o = new THREE.Mesh(orbGeo, new THREE.MeshBasicMaterial({ color: 0xffffff }));
      o.visible = false; group.add(o); orbs.push(o);
    }
    group.traverse((o) => { if (o.isMesh && !orbs.includes(o)) { o.castShadow = true; o.receiveShadow = true; } });
    scene.add(group);
    return { group, units, ring, orbs, skins, motion: createMotion(a.id * 1.7), petted: 9, dominant: a.card.dominant, radius: a.radius };
  }

  function dropAgent(id) {
    const v = views.get(id);
    scene.remove(v.group, v.ring);
    for (const s of v.skins) s.mat.dispose();
    views.delete(id);
  }

  const ICE = new THREE.Color(0xc8f4ff), FLASH = new THREE.Color(0xffffff);

  function syncAgents(time, dt) {
    const seen = new Set();
    for (const a of sim.agents) {
      seen.add(a.id);
      let v = views.get(a.id);
      if (v && (v.dominant !== a.card.dominant || Math.abs(v.radius - a.radius) > 1e-6)) { dropAgent(a.id); v = null; }
      if (!v) { v = buildAgent(a); views.set(a.id, v); }
      const sink = a.burrowed ? -a.card.stats.size * 1.1 : 0;
      // Two happy hops when it is petted.
      if (v.petted < 0.9) v.petted += dt;
      const joy = v.petted < 0.9 ? Math.abs(Math.sin((v.petted / 0.9) * Math.PI * 2)) * 0.32 * (1 - v.petted * 0.6) : 0;
      v.group.position.set(a.pos[0], a.pos[1] + sink + joy, a.pos[2]);
      v.group.rotation.y = a.yaw;
      v.group.scale.setScalar(sizeMultiplier(a.rt));
      const cloaked = isCloaked(a.rt);
      v.ring.position.set(a.pos[0], 0.04, a.pos[2]);
      v.ring.visible = a.state === 'active' && !sim.yard;
      const alive = sim.unitsAlive(a);
      const moving = Math.hypot(a.vel[0], a.vel[2]) > 0.3;
      if (v.units[0].userData.pose) follow(v.motion, a, sim, dt);
      v.units.forEach((u, i) => {
        u.visible = i < alive;
        if (u.userData.pose) { if (u.visible) { u.position.set(u.userData.base[0], 0, u.userData.base[1]); u.userData.pose(v.motion); if (u.userData.wings?.length) flap(u.userData.wings, time + u.userData.phase); } return; }
        const [bx, bz] = u.userData.base;
        const wob = v.units.length > 1 ? 0.06 : 0;
        u.position.set(bx + Math.sin(time * 5 + u.userData.phase) * wob, moving ? Math.abs(Math.sin(time * 9 + u.userData.phase)) * 0.06 : 0, bz + Math.cos(time * 4 + u.userData.phase) * wob);
        if (u.userData.wings?.length) flap(u.userData.wings, time + u.userData.phase);
        if (u.userData.wing) u.userData.wing.rotation.z = Math.sin(time * 22 + u.userData.phase) * 0.5;
      });
      // Tint: frozen solid goes icy, stunned flickers.
      const frozen = a.rt.frozenLock > 0, flash = !frozen && a.rt.stun > 0 && Math.sin(time * 40) > 0;
      for (const s of v.skins) {
        s.mat.transparent = cloaked || s.transparent;
        s.mat.opacity = cloaked ? 0.3 : s.opacity;
        if (s.color) {
          s.mat.color.copy(s.color);
          if (frozen) s.mat.color.lerp(ICE, 0.8); else if (flash) s.mat.color.lerp(FLASH, 0.6);
        }
        // A model's texture can be dark enough to hide the tint, so it glows a little as well.
        if (s.emissive) {
          s.mat.emissive.copy(s.emissive);
          if (frozen) s.mat.emissive.lerp(ICE, 0.35); else if (flash) s.mat.emissive.lerp(FLASH, 0.35);
        }
      }
      // Status orbs.
      const st = activeStatuses(a.rt);
      v.orbs.forEach((o, i) => {
        const s = st[i];
        o.visible = !!s && a.state === 'active';
        if (!s) return;
        o.material.color.set(db.effects[s.id].color);
        const ang = time * 2.5 + (i * Math.PI * 2) / Math.max(1, st.length);
        const r = a.radius + 0.22;
        o.position.set(Math.cos(ang) * r, a.radius * 0.9 + Math.sin(time * 3 + i) * 0.08 - sink, Math.sin(ang) * r);
        o.scale.setScalar(0.7 + s.strength * 1.1);
      });
    }
    for (const id of [...views.keys()]) if (!seen.has(id)) dropAgent(id);
  }

  // ---- Zones and projectiles --------------------------------------------------------------
  const zoneViews = new Map();
  function syncZones(time) {
    const seen = new Set();
    for (const z of sim.zones) {
      seen.add(z.id);
      let m = zoneViews.get(z.id);
      if (!m) {
        if (z.kind === 'mist' || z.airborne) {
          const color = z.kind === 'mist' ? 0xe6edf2 : new THREE.Color(db.effects[z.statusId].color);
          m = new THREE.Mesh(sphere, new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.4, depthWrite: false }));
          m.scale.set(z.radius, z.radius * 0.55, z.radius);
          m.position.set(z.pos[0], 0.2, z.pos[2]);
        } else {
          m = new THREE.Mesh(discGeo, new THREE.MeshBasicMaterial({ color: db.effects[z.statusId].color, transparent: true, opacity: 0.5, depthWrite: false }));
          m.rotation.x = -Math.PI / 2; m.scale.setScalar(z.radius);
          m.position.set(z.pos[0], 0.02 + (z.id % 7) * 0.002, z.pos[2]);
        }
        scene.add(m); zoneViews.set(z.id, m);
      }
      const fade = Math.min(1, z.ttl / 1.5);
      m.material.opacity = (z.kind === 'mist' ? 0.5 : z.airborne ? 0.3 : 0.45) * fade * (0.9 + 0.1 * Math.sin(time * 3 + z.id));
    }
    for (const [id, m] of zoneViews) if (!seen.has(id)) { scene.remove(m); m.material.dispose(); zoneViews.delete(id); }
  }

  const shotViews = new Map();
  function syncProjectiles() {
    const seen = new Set();
    for (const p of sim.projectiles) {
      seen.add(p.id);
      let m = shotViews.get(p.id);
      if (!m) { m = new THREE.Mesh(orbGeo, new THREE.MeshBasicMaterial({ color: p.color })); m.scale.setScalar(1.6); scene.add(m); shotViews.set(p.id, m); }
      m.position.set(...p.pos);
    }
    for (const [id, m] of shotViews) if (!seen.has(id)) { scene.remove(m); m.material.dispose(); shotViews.delete(id); }
  }

  // ---- Effects ----------------------------------------------------------------------------
  const fx = [];
  function burst(pos, color, size, ttl = 0.6) {
    const m = new THREE.Mesh(sphere, new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.7, depthWrite: false }));
    m.position.set(...pos);
    scene.add(m);
    fx.push({ m, age: 0, ttl, update(k) { m.scale.setScalar(0.2 + size * k); m.material.opacity = 0.7 * (1 - k); } });
  }
  function lightning(segments, color) {
    const pts = [];
    for (const [a, b] of segments) {
      // A jagged bolt between the two ends.
      let prev = a;
      for (let i = 1; i <= 5; i++) {
        const t = i / 5, j = i < 5 ? 0.25 : 0;
        const p = [a[0] + (b[0] - a[0]) * t + (Math.random() - 0.5) * j, a[1] + (b[1] - a[1]) * t + Math.random() * j, a[2] + (b[2] - a[2]) * t + (Math.random() - 0.5) * j];
        pts.push(...prev, ...p); prev = p;
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
    const m = new THREE.LineSegments(g, new THREE.LineBasicMaterial({ color, transparent: true }));
    scene.add(m);
    fx.push({ m, age: 0, ttl: 0.45, update(k) { m.material.opacity = 1 - k; }, dispose: () => g.dispose() });
  }

  /** Turn sim events into visual effects. */
  function onEvent(e) {
    const act = { throw: 'throw', playerAttack: 'attack', scoop: 'bend', gather: 'bend', net: 'net' }[e.type] || (e.type === 'yard' && { pickedUp: 'bend', letOut: 'throw', pet: 'bend' }[e.kind]);
    if (act) traveller.act(act);
    if (e.type === 'yard' && e.kind === 'pet' && views.has(e.id)) views.get(e.id).petted = 0;
    if (e.type === 'reaction') {
      const eff = db.effects[e.id];
      const size = eff.params.blast ? eff.params.blast.radius : eff.params.chain ? 1.6 : 2;
      burst(e.pos, eff.color, size, eff.params.blast ? 0.7 : 0.5);
      if (e.chain.length) lightning(e.chain, eff.color);
    } else if (e.type === 'net') {
      burst(e.pos, e.caught ? 0xffffff : 0x9aa6b8, e.caught ? 1.4 : 0.8, 0.3);
    } else if (e.type === 'gather') {
      burst([e.pos[0], 0.5, e.pos[2]], 0xfff3b0, 0.9, 0.35);
    } else if (e.type === 'death') {
      burst([e.pos[0], e.pos[1] + 0.4, e.pos[2]], 0x333333, 1.2, 0.5);
    } else if (e.type === 'attack' && e.style === 'pulse') {
      const a = sim.byId(e.id);
      if (a) burst(e.pos, a.card.hitStatus ? db.effects[a.card.hitStatus].color : '#ffffff', a.card.stats.range, 0.35);
    }
  }

  // ---- Frame ------------------------------------------------------------------------------
  const tmp = new THREE.Vector3();

  /** Project a world position to screen pixels; returns null if behind the camera. */
  function project(pos) {
    tmp.set(pos[0], pos[1], pos[2]).project(camera);
    if (tmp.z > 1 || tmp.z < -1) return null;
    return { x: (tmp.x * 0.5 + 0.5) * canvas.clientWidth, y: (-tmp.y * 0.5 + 0.5) * canvas.clientHeight };
  }

  function render(dt, { charge = null, fixed = null } = {}) {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    if (canvas.width !== Math.floor(w * renderer.getPixelRatio()) || canvas.height !== Math.floor(h * renderer.getPixelRatio())) {
      renderer.setSize(w, h, false);
      camera.aspect = w / h; camera.updateProjectionMatrix();
    }
    const time = sim.time;
    const p = sim.player;
    playerView.visible = p.state === 'active';
    playerView.position.set(...p.pos);
    playerView.rotation.y = p.yaw;
    traveller.mat.color.set(p.rt.frozenLock > 0 ? 0x9fe6ff : 0xffffff);
    traveller.mat.emissive.set(p.rt.frozenLock > 0 ? 0x2a6a80 : p.rt.stun > 0 && Math.sin(time * 40) > 0 ? 0x666666 : 0x000000);
    traveller.pose({ time, dt, vel: p.vel, up: p.pos[1], yaw: p.yaw, charge, hurt: p.rt.sinceDamage, ...sackState(db, sim) });

    // Over-the-shoulder camera looking exactly along the aim, so the reticle is the aim.
    const aim = sim.aimDirection();
    const rx = -Math.cos(p.yaw), rz = Math.sin(p.yaw);
    const focus = [p.pos[0] + rx * 1.2, p.pos[1] + 2.1, p.pos[2] + rz * 1.2];
    const dist = 6.5;
    camera.position.set(focus[0] - aim[0] * dist, Math.max(0.3, focus[1] - aim[1] * dist), focus[2] - aim[2] * dist);
    camera.lookAt(camera.position.x + aim[0], camera.position.y + aim[1], camera.position.z + aim[2]);
    if (fixed) { camera.position.set(...fixed.from); camera.lookAt(...fixed.to); }

    const land = sim.throwLanding(charge ?? 1);
    aimRing.position.set(land[0], 0.03, land[2]);
    aimRing.material.opacity = charge != null ? 0.9 : 0.35;
    aimRing.visible = !sim.yard;

    shared.time.value = time;
    shared.focus.value.set(p.pos[0], p.pos[1] + 1.1, p.pos[2]);
    syncWorld(time, dt);
    // Shadows cover the ground ahead of the camera, where the eye is.
    camera.getWorldDirection(tmp); tmp.y = 0; if (tmp.lengthSq() > 1e-6) tmp.normalize();
    air.follow(camera, fixed ? tmp.multiplyScalar(10).add(camera.position).setY(0) : tmp.multiplyScalar(11).add(shared.focus.value).setY(0), time);
    syncAgents(time, dt);
    syncZones(time);
    syncProjectiles();
    for (const f of fx) { f.age += dt; f.update(Math.min(1, f.age / f.ttl)); }
    for (let i = fx.length - 1; i >= 0; i--) {
      if (fx[i].age >= fx[i].ttl) { scene.remove(fx[i].m); fx[i].m.material.dispose(); fx[i].dispose?.(); fx.splice(i, 1); }
    }
    renderer.render(scene, camera);
  }

  /** The creature nearest the reticle, for the target card. */
  function lookedAt(maxAngle = 0.12) {
    const aim = sim.aimDirection();
    let best = null, bestA = maxAngle;
    for (const a of sim.agents) {
      if (a.state !== 'active') continue;
      const dx = a.pos[0] - camera.position.x, dy = a.pos[1] + a.radius - camera.position.y, dz = a.pos[2] - camera.position.z;
      const d = Math.hypot(dx, dy, dz);
      if (d < 0.5 || d > 45) continue;
      const cos = (dx * aim[0] + dy * aim[1] + dz * aim[2]) / d;
      const ang = Math.acos(Math.min(1, cos)) - Math.atan2(a.radius, d);
      if (ang < bestA) { best = a; bestA = ang; }
    }
    return best;
  }

  return { render, onEvent, project, lookedAt, camera, scene, info: renderer.info };
}
