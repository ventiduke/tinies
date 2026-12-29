// three.js view of the sim. Reads sim state every frame and never writes game rules.
// Creatures come from models.js and creatures/, places from yardScene.js and wild/, effects from
// effects/. This file keeps them in step with the state and turns events into effects.

import * as THREE from 'three';
import { createStrides } from './strides.js';
import { FUND_COLORS, dominant } from '../core/vec.js';
import { activeStatuses } from '../core/combat.js';
import { sizeMultiplier, isCloaked } from '../core/energy.js';
import { inside } from '../core/solids.js';
import { createYardScene } from './yardScene.js';
import { createWildLand } from './wild/land.js';
import { HOURS, hourAt, weatherAt } from './wild/hours.js';
import { createThings, createMaterials } from './wild/things.js';
import { createAtmosphere } from './scenery/atmosphere.js';
import { shared } from './scenery/kit.js';
import { high, afloat, followLand } from './heights.js';
import { createTraveller, sackState } from './players/index.js';
import { readLook } from './players/look.js';
import { placeholderBody } from './creatureBody.js';
import { flap } from './models.js';
import { createMotion, follow } from './creatures/motion.js';
import { createPieces } from './effects/pieces.js';
import { createFloor } from './effects/floor.js';
import { drawZone } from './effects/zones.js';
import { setLight, turnLight, turnSun } from './effects/air.js';
import { createQuality, STEPS } from './quality.js';
import { createBursts } from './effects/bursts.js';
import { drawStatus } from './effects/statuses.js';
import { createPortraits } from './portraits.js';
import { createFieldView } from './modes/fieldView.js';
import { createStaff } from './modes/staff.js';
import { gustOf, hoodOf, turnCamera } from './modes/turnPose.js';
import { createMatesView } from './trip/matesView.js';
import { createTripView } from './trip/tripView.js';
import { wearForm, moveWears } from './creatures/forms.js';

/** How hard each big reaction shakes the view when it happens next to the player. */
const SHAKE = { explosion: 1, shatter: 0.55, shockChain: 0.5 };
const readFlag = (key, otherwise) => { try { const v = localStorage.getItem(key); return v == null ? otherwise : v === '1'; } catch { return otherwise; } };

/** The edge light on each side's creatures out in the wild. */
const SIDE_EDGE = { player: 0x3fd0ff, wild: 0xff3a22 };

export function createRenderer(canvas, db, sim, models = null, { steady = false } = {}) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(60, 1, 0.1, 900);

  const air = createAtmosphere(scene, renderer);
  // A phone has far more pixels than anybody can see at that size, and gets warm drawing them: at most 1600 across.
  const most = () => (matchMedia('(pointer: coarse)').matches ? Math.min(devicePixelRatio || 1, 1600 / Math.max(innerWidth, innerHeight, 1)) : devicePixelRatio || 1);
  const simplify = ({ pixels, shadowEvery }) => { renderer.setPixelRatio(pixels < 1 ? pixels : Math.min(pixels, most())); air.shadowEvery = shadowEvery; };
  simplify(STEPS[0]);
  const quality = steady ? null : createQuality(simplify); // our own pictures always use the full setting

  // A fixed set of lamps, moved to where they are needed: adding or removing a light would make
  // the graphics driver prepare every material again.
  const lamps = [0, 1, 2, 3].map(() => { const l = new THREE.PointLight(0xffffff, 0, 12, 1.6); scene.add(l); return l; });

  // The wild and home each sit in one group, and only the one you are in is shown.
  const wild = createWildLand(db, air), materials = createMaterials(db), things = createThings(db, materials);
  const wildGroup = new THREE.Group();
  wildGroup.add(wild.group, things.group);
  scene.add(wildGroup);

  const D = createPieces(scene), floor = createFloor(scene), bursts = createBursts();

  // Defeated hostile creatures lie where they fell, with stars circling while they can still be
  // netted, and what they drop floats over them.
  /** Takes a creature's body out for good. Its shapes are shared, but its materials and joints are its own. */
  function release(group, skins) {
    scene.remove(group);
    for (const s of skins) s.mat.dispose();
    group.traverse((o) => o.skeleton?.dispose());
  }

  const huskViews = new Map();
  function buildHusk(hk) {
    const species = db.species[hk.speciesId], n = species.body.swarmSize, g = new THREE.Group(), color = FUND_COLORS[dominant(species.composition)];
    const { bodies, skins } = bodiesOf(hk.speciesId, species.body.locomotion, species.body.size, n > 1 ? 3 : 1, color);
    const still = { ...createMotion(hk.id), sinceHurt: 0.02 };
    bodies.forEach((b, i) => {
      if (b.userData.pose) b.userData.pose(still);
      const turn = hk.id * 1.7 + i * 2.1, tip = new THREE.Group();
      tip.add(b); b.rotation.z = 1.25; b.position.set(0, species.body.size * 0.42, 0);
      tip.rotation.y = turn; if (n > 1) tip.position.set(Math.sin(turn) * hk.radius * 2.4, 0, Math.cos(turn) * hk.radius * 2.4);
      g.add(tip);
    });
    for (const s of skins) { s.mat.color.multiplyScalar(0.55); (s.mat.userData.side ||= { value: new THREE.Color() }).value.set(0xb9bfd0); } // dull, with a pale edge
    g.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; o.renderOrder = 1; } });
    g.position.set(hk.pos[0], 0, hk.pos[2]);
    let gem = null;
    if (hk.materialId) { gem = materials.make(hk.materialId); gem.scale.setScalar(0.75); g.add(gem); }
    scene.add(g);
    return { g, gem, skins, top: Math.max(0.35, species.body.size * 1.1), r: Math.max(0.3, species.body.size * 0.7) };
  }
  function syncHusks(time) {
    const seen = new Set();
    for (const hk of sim.wild ? sim.wild.husks : []) {
      if (hk.taken) continue;
      seen.add(hk.id);
      let v = huskViews.get(hk.id);
      if (!v) huskViews.set(hk.id, v = buildHusk(hk));
      // The stars shrink away through the last three seconds.
      if (hk.dazed > 0) for (let i = 0; i < 5; i++) { const a = time * 2.6 + (i / 5) * 6.283, size = 0.2 * Math.min(1, hk.dazed / 3), y = v.top + 0.35 + Math.sin(time * 4 + i) * 0.05; D.sprite('flash', hk.pos[0] + Math.sin(a) * v.r, y, hk.pos[2] + Math.cos(a) * v.r, size, size, '#ffe45c', { pull: 0.2 }); D.sprite('ember', hk.pos[0] + Math.sin(a) * v.r, y, hk.pos[2] + Math.cos(a) * v.r, size * 0.4, size * 0.4, '#ffe45c', { pull: 0.2 }); }
      if (v.gem) { v.gem.visible = hk.count > 0; v.gem.position.y = v.top + 0.75 + Math.sin(time * 2 + hk.id) * 0.06; v.gem.rotation.y = time * 1.2; }
    }
    for (const [id, v] of huskViews) if (!seen.has(id)) { release(v.g, v.skins); huskViews.delete(id); }
  }

  // Home: a fenced yard in late-afternoon light.
  const yard = createYardScene(db);
  yard.group.visible = false;
  scene.add(yard.group);

  let shownTime = null, aimed = null, shownWorld = null, shownSky = null, skyIn = 0, chance = 0, sky = null, held = null;
  const thicken = (w) => Math.min(1, 0.55 * w.rain + 0.65 * w.flakes + 0.5 * w.gale + 0.75 * w.dust + 0.3 * w.ash + 0.35 * w.mist);
  const setLamps = (list) => lamps.forEach((l, i) => { const at = list[i]; l.intensity = at ? at[4] : 0; if (at) { l.position.set(at[0], at[1], at[2]); l.color.set(at[3]); l.distance = at[5]; } });
  function syncWorld(time, dt) {
    const tod = sim.yard ? 'home' : sim.wild ? sim.wild.time : 'day';
    if (tod !== shownTime) {
      shownTime = tod;
      const atHome = tod === 'home';
      wildGroup.visible = !atHome;
      yard.group.visible = atHome;
      air.set(tod);
      setLight(tod, air.toSun); trip?.shows.light(tod, air.toSun); if (!atHome) { trip?.shows.load(renderer, camera); trip?.foes.load(renderer, camera); }
      setLamps(atHome ? yard.lamps : wild.lamps[tod]);
      if (!atHome) wild.set(tod); else { shownSky = sky = null; wild.airOf(null); }
    }
    const world = sim.yard ? null : sim.mode?.world ?? null, eyes = sim.mode?.drone?.eyes?.() || sim.player; let first = false; air.reach(world ? 1.75 : 1);
    if (!sim.yard) {
      if (world !== shownWorld) { shownWorld = world; wild.enter(world, tod); if (world) wild.load(renderer, camera, scene); if (!world) setLamps(wild.lamps[tod]); wild.follow(eyes.pos, null, 0, true); } else wild.follow(eyes.pos, sim.player.pos, dt, steady, sim.mode?.wilds?.gates);
      if (world && ((skyIn -= dt) <= 0 || shownSky !== world)) { skyIn = 0.12; first = shownSky !== world; if (first) chance = sim.rng.getState() % 100003; shownSky = world; // the hour and the weather of this trip (wild/hours.js)
        const here = world.regions.at(eyes.pos[0], eyes.pos[2]), t = sim.mode.time, { a, b, k } = held?.hour ? { a: held.hour, b: held.hour, k: 0 } : hourAt(chance, t, tod); sky = weatherAt(chance, t, here.list, { hour: k < 0.5 ? a : b, ...(held?.front != null ? { front: held.front } : {}) });
        sky.hour = k < 0.5 ? a : b; air.hour(HOURS[a], HOURS[b], k, { cloud: sky.cloud, thick: thicken(sky), storm: sky.storm }); air.country(here.list, 1 - Math.min(1, Math.max(0, (here.inland - 40) / 240))); turnSun(air.toSun);
        wild.scare([[sim.player.pos[0], sim.player.pos[2], 0], ...sim.agents.filter((a) => a.state === 'active' && !a.captive).map((a) => [a.pos[0], a.pos[2], -4]), ...(sim.mode.field?.foes || []).filter((f) => f.pos && f.kind !== 'nest').map((f) => [f.pos[0], f.pos[2], -3])]); } else if (!world && shownSky) { shownSky = sky = null; air.set(tod); air.country(null); wild.airOf(null); }
      if (world) { air.shadowSpan = 34; wild.airOf(sky, camera, dt, eyes.pos, first, sim.solids); }
      const list = wild.lampsAt(sim.player.pos, tod, dt); if (list) setLamps(list);
      lamps[0].intensity = sim.lantern ? (tod === 'night' ? 60 : 12) * (0.92 + 0.08 * Math.sin(time * 9)) : 0;
      if (sim.lantern) { lamps[0].position.set(sim.lantern.pos[0], 0.9 + high(sim.lantern.pos[0], sim.lantern.pos[2]), sim.lantern.pos[2]); lamps[0].color.set(things.lanternColor); lamps[0].distance = 16; }
      // Tall grass gives way around whoever and whatever is in it.
      wild.part([{ pos: sim.player.pos, radius: 0.5 }, ...sim.agents, ...(field?.crowd(sim) || []), ...things.nodes.filter((v) => !v.n.taken).map((v) => ({ pos: v.n.pos, radius: 0.35 })), ...(sim.wild?.husks || []).filter((h) => !h.taken), ...(sim.lantern ? [{ pos: sim.lantern.pos, radius: 0.4 }] : []), ...(aimed ? [{ pos: aimed, radius: 0.8 }] : [])], camera);
    } else lamps[0].intensity = yard.lamps[0][4] * (0.85 + 0.15 * Math.sin(time * 11) * Math.sin(time * 7.3));
    if (!sim.yard) air.gloom(sim.mode?.gloom?.() ?? 0);
    things.sync(sim, time);
    syncHusks(time);
    if (sim.yard) yard.sync(sim, time, dt, camera, shared.focus.value);
  }

  // ---- Player -----------------------------------------------------------------------------
  const traveller = createTraveller(readLook()), playerView = traveller.view, staff = createStaff(traveller);
  scene.add(playerView);
  const field = db.modes ? createFieldView(scene, db, { D, floor, bursts, materials, elsewhere: { has: (f) => !!trip?.foes.has(f) }, jolt: (k) => { jolt = Math.max(jolt, k); } }) : null;
  const trip = db.trip ? createTripView(scene, db, { D, floor, bursts, jolt: (k) => { jolt = Math.max(jolt, k); } }) : null;

  const mates = trip ? createMatesView(scene, db, { D, floor, bursts, afloat }) : null; // the others of a party

  // ---- Agents -----------------------------------------------------------------------------
  const views = new Map();

  /** Bodies for a species: a model if it has one, else the placeholder shapes. */
  function bodiesOf(speciesId, loco, size, count, color) {
    if (models?.has(speciesId)) return models.dress(speciesId, count, color);
    const mat = new THREE.MeshStandardMaterial({ color, roughness: 0.65, flatShading: loco === 'fly' });
    return { bodies: Array.from({ length: count }, () => placeholderBody(loco, size, mat)), skins: [{ mat, color: mat.color.clone(), emissive: null, transparent: false, opacity: 1 }] };
  }
  /** How tall a species stands, measured once. */
  const heights = new Map(), box = new THREE.Box3();
  function heightOf(id, body, size) {
    if (!heights.has(id)) { body.updateMatrixWorld(true); box.setFromObject(body); heights.set(id, Number.isFinite(box.max.y) ? Math.max(0.15, Math.min(2.4, box.max.y)) : size); }
    return heights.get(id);
  }

  function buildAgent(a) {
    const group = new THREE.Group(), n = a.card.body.swarmSize, size = a.card.stats.size, units = [];
    const maxUnits = n > 1 ? n * 2 : 1; // room for Multiply
    const { bodies, skins } = bodiesOf(a.speciesId, a.card.body.locomotion, size, maxUnits, FUND_COLORS[a.card.dominant]);
    if (a.form) wearForm(db, a.speciesId, a.form, bodies, skins);
    const tall = heightOf(a.speciesId, bodies[0], size);
    bodies.forEach((u, i) => {
      // Swarm units sit on a disc around the centre.
      const ang = i * 2.399963, r = n > 1 ? a.radius * 0.75 * Math.sqrt((i + 0.5) / n) : 0;
      u.visible = false;
      u.userData.base = [Math.cos(ang) * r, Math.sin(ang) * r];
      u.userData.phase = i * 1.7;
      group.add(u); units.push(u);
    });
    // Thin wings cast next to nothing, and each would be drawn once more for it.
    group.traverse((o) => { if (o.isMesh) { o.castShadow = !/^wing/i.test(o.name); o.receiveShadow = true; o.renderOrder = 1; } });
    scene.add(group);
    // `body` is what effects need to know: where it is, how wide and tall, and where a swarm's members are.
    const body = { x: 0, y: 0, z: 0, r: n > 1 ? size * 0.9 : Math.max(size * 0.75, a.radius * 0.8), h: tall, f: Math.min(0.55, 0.16 + tall * 0.3), yaw: 0, seed: a.id * 1.3, spots: [], all: units.map((u) => u.userData.base), turned: units.map(() => [0, 0]), held: false };
    return { group, units, skins, body, motion: createMotion(a.id * 1.7), petted: 9, flash: 0, push: [0, 0], falling: false, dominant: a.card.dominant, radius: a.radius, form: a.form };
  }

  function dropAgent(id) {
    const v = views.get(id);
    release(v.group, v.skins);
    views.delete(id);
  }

  const ICE = new THREE.Color(0xc8f4ff), FLASH = new THREE.Color(0xffffff), DAMP = new THREE.Color(0x5f7f9a);

  function syncAgents(time, dt) {
    const seen = new Set();
    for (const a of sim.agents) {
      seen.add(a.id);
      let v = views.get(a.id);
      if (v && (v.dominant !== a.card.dominant || Math.abs(v.radius - a.radius) > 1e-6 || v.form !== a.form)) { dropAgent(a.id); v = null; }
      if (!v) { v = buildAgent(a); views.set(a.id, v); }
      const sink = a.burrowed ? -a.card.stats.size * 1.1 : 0;
      // Two happy hops when it is petted.
      if (v.petted < 0.9) v.petted += dt;
      const joy = v.petted < 0.9 ? Math.abs(Math.sin((v.petted / 0.9) * Math.PI * 2)) * 0.32 * (1 - v.petted * 0.6) : 0;
      // A hit pushes the drawing a little, never the creature itself.
      const give = Math.max(0, 1 - dt * 11); v.push[0] *= give; v.push[1] *= give; v.flash = Math.max(0, v.flash - dt);
      const px = a.pos[0] + v.push[0], pz = a.pos[2] + v.push[1], py = a.pos[1] + sink + joy; v.group.position.set(px, py + afloat(px, pz, v.body.h * 0.45), pz);
      v.group.rotation.y = a.yaw;
      v.group.scale.setScalar(sizeMultiplier(a.rt));
      const cloaked = isCloaked(a.rt);
      if (v.side !== a.faction || v.sideHome !== !!sim.yard) { v.side = a.faction; v.sideHome = !!sim.yard; for (const s of v.skins) (s.mat.userData.side ||= { value: new THREE.Color() }).value.set(sim.yard ? 0x000000 : SIDE_EDGE[a.faction] ?? 0x000000); }
      if (a.state === 'active' && sim.ground && a.pos[1] < 1.2) stands(a.pos, a.radius, time);
      if (a.state === 'active' && !sim.yard) floor.side(a.faction, a.pos[0], a.pos[2], a.radius * 1.15, a.faction === 'player' ? 0 : time * 0.25);
      const alive = sim.unitsAlive(a);
      const moving = Math.hypot(a.vel[0], a.vel[2]) > 0.3;
      if (v.units[0].userData.pose) follow(v.motion, a, sim, dt);
      v.units.forEach((u, i) => {
        u.visible = i < alive; if (a.form) moveWears(u, time, a.id + i);
        if (u.userData.pose) { if (u.visible) { u.position.set(u.userData.base[0], 0, u.userData.base[1]); u.userData.pose(v.motion); if (u.userData.wings?.length) flap(u.userData.wings, time + u.userData.phase); } return; }
        const [bx, bz] = u.userData.base;
        const wob = v.units.length > 1 ? 0.06 : 0;
        u.position.set(bx + Math.sin(time * 5 + u.userData.phase) * wob, moving ? Math.abs(Math.sin(time * 9 + u.userData.phase)) * 0.06 : 0, bz + Math.cos(time * 4 + u.userData.phase) * wob);
        if (u.userData.wings?.length) flap(u.userData.wings, time + u.userData.phase);
        if (u.userData.wing) u.userData.wing.rotation.z = Math.sin(time * 22 + u.userData.phase) * 0.5;
      });
      // Tint: frozen solid goes icy, stunned flickers.
      const st = activeStatuses(a.rt), wet = st.some((q) => q.id === 'wet' && !q.innate) || a.on?.wet > 0;
      const frozen = a.rt.frozenLock > 0 || a.on?.frozen > 0, struck = v.flash > 0, flash = struck || (!frozen && (a.rt.stun > 0 || a.numb) && Math.sin(time * 40) > 0);
      for (const s of v.skins) {
        s.mat.transparent = cloaked || s.transparent;
        s.mat.opacity = cloaked ? 0.3 : s.opacity;
        if (s.color) {
          s.mat.color.copy(s.color);
          if (wet) s.mat.color.lerp(DAMP, 0.4); if (frozen) s.mat.color.lerp(ICE, 0.8); else if (flash) s.mat.color.lerp(FLASH, struck ? 0.5 : 0.25);
        }
        // A model's texture can be dark enough to hide the tint, so it glows a little as well.
        if (s.emissive) {
          s.mat.emissive.copy(s.emissive);
          if (frozen) s.mat.emissive.lerp(ICE, 0.35); else if (flash) s.mat.emissive.lerp(FLASH, struck ? 0.42 : 0.14);
        }
      }
      // Statuses sit on the body. One it is born with shows quietly.
      if (a.state !== 'active' || a.burrowed) continue;
      const b = v.body, grown = v.group.scale.x, cos = Math.cos(a.yaw), sin = Math.sin(a.yaw);
      b.x = px; b.y = py; b.z = v.group.position.z; b.yaw = a.yaw; b.held = frozen; b.spots.length = 0;
      for (let i = 0; i < Math.min(alive, b.all.length); i++) { const [x, z] = b.all[i], w = b.turned[i]; w[0] = (x * cos + z * sin) * grown; w[1] = (-x * sin + z * cos) * grown; b.spots.push(w); }
      if (b.spots.length && a.on) for (const id in a.on) if (a.on[id] > 0) drawStatus(D, floor, id, id === 'frozen' ? 0.5 : a.on.frozen > 0 ? 0.2 : 0.8, b, time); // in the ice nothing else shows much
      if (b.spots.length) for (const q of st) drawStatus(D, floor, q.id, q.innate ? 0.05 : q.strength, b, time);
    }
    for (const id of [...views.keys()]) if (!seen.has(id)) dropAgent(id);
  }

  // ---- What is about to happen: moves winding up, and reactions with their fuse lit ----------
  const WARNING = { wild: '#ff4a30', player: '#5fdcff', neutral: '#f2ead6' };
  const fuses = [];
  function syncWarnings(time) {
    for (const a of sim.agents) {
      if (a.state !== 'active' || sim.yard) continue;
      const m = a.move, color = WARNING[a.faction], strength = a.faction === 'wild' ? 1 : 0.5;
      if (m?.phase === 'windup') {
        const k = 1 - Math.max(0, m.t) / m.total, { def } = m;
        if (def.kind === 'dash') floor.lane(a.pos[0], a.pos[2], Math.atan2(m.dir[0], m.dir[2]), def.distance, a.radius + def.width, k, color, strength);
        else if (def.radius) floor.circle(m.aim[0], m.aim[2], def.radius, k, color, strength);
        else if (m.target) floor.circle(m.target.pos[0], m.target.pos[2], m.target.radius + 0.35, k, color, strength);
      } else if (kindOf(m) === 'hop') floor.circle(m.aim[0], m.aim[2], m.def.radius, 1, color, strength);
      else if (a.windup && a.faction === 'wild') { const t = a.windup.target; floor.lane(a.pos[0], a.pos[2], t?.pos ? Math.atan2(t.pos[0] - a.pos[0], t.pos[2] - a.pos[2]) : a.yaw, a.radius * 2 + Math.min(4, a.card.stats.range), a.radius * 0.8, 1 - Math.max(0, a.windup.t) / a.windup.total, color, 0.6); }
    }
    for (let i = fuses.length - 1; i >= 0; i--) {
      const f = fuses[i], k = (time - f.at) / f.seconds;
      if (k >= 1 || k < 0) { fuses.splice(i, 1); continue; }
      const t = sim.byId(f.targetId) || (f.targetId === sim.player.id ? sim.player : null), pos = t?.pos ? [t.pos[0], t.pos[1] + (t.radius || 0.5), t.pos[2]] : f.pos;
      bursts.fuse(D, floor, pos, k, (t?.radius || 0.5) + 0.35, f.color, f.power);
    }
  }
  const kindOf = (m) => (m ? m.def.kind : null);

  // ---- The player's own statuses, and dust under running feet -------------------------------
  const me = { x: 0, y: 0, z: 0, r: 0.42, h: 1.35, f: 0.42, yaw: 0, seed: 2, spots: [[0, 0]], held: false };
  let run = 0, wasUp = false;
  /** Where somebody touches the land of a trip: a soft shadow, or rings on the water. */
  function stands(pos, r, time) {
    const deep = -high(pos[0], pos[2]);
    if (deep > 0.08) for (let i = 0; i < 2; i++) { const f = (time * 0.7 + pos[0] * 0.1 + i * 0.5) % 1; floor.mark('ring', pos[0], pos[2], r * 1.1 + f * 0.9, '#e6faff', { strength: 0.75 * (1 - f) }); }
    else floor.mark('shade', pos[0], pos[2], r * 1.7 + 0.1, '#000000', { strength: sim.wild?.time === 'night' ? 0.62 : 0.34 });
  }
  function syncPlayerMarks(time, dt) {
    const p = sim.player, up = !p.onGround;
    if (p.state !== 'active') return;
    if (sim.ground && !up) stands(p.pos, 0.5, time);
    [me.x, me.y, me.z] = p.pos; me.yaw = p.face ?? p.yaw; me.held = p.rt.frozenLock > 0;
    const on = sim.mode?.field?.on; for (const id in on || {}) if (on[id] > 0) drawStatus(D, floor, id, 0.9, me, time);
    for (const q of activeStatuses(p.rt)) drawStatus(D, floor, q.id, q.innate ? 0.05 : q.strength, me, time);
    run += up ? 0 : Math.hypot(p.vel[0], p.vel[2]) * dt;
    if (run > 1.6) { run = 0; bursts.dust(p.pos, 2, 0.45); }
    if (wasUp && !up && p.face == null) bursts.dust(p.pos, 7, 0.75);
    wasUp = up;
  }

  // ---- Zones and projectiles --------------------------------------------------------------
  const paths = new Map(); // where each shot was, for its tail
  function syncShots(time, dt) {
    for (const z of sim.zones) {
      drawZone(D, floor, z, z.kind === 'mist' ? '#eef5fa' : db.effects[z.statusId].color, time);
    }
    for (const p of sim.projectiles) {
      let was = paths.get(p.id);
      if (!was) paths.set(p.id, was = { from: p.pos.slice(), dir: [0, 0, 0], seen: 0 });
      if (dt > 0) for (let i = 0; i < 3; i++) { was.dir[i] = (p.pos[i] - was.from[i]) || was.dir[i]; was.from[i] = p.pos[i]; }
      was.seen = time;
      const l = Math.hypot(...was.dir) || 1, back = (d) => [p.pos[0] - (was.dir[0] / l) * d, p.pos[1] - (was.dir[1] / l) * d, p.pos[2] - (was.dir[2] / l) * d];
      D.streak('spark', back(1.1), p.pos, 0.13, p.color); D.sprite('ember', p.pos[0], p.pos[1], p.pos[2], 0.2, 0.2, p.color); D.glow(p.pos[0], p.pos[1], p.pos[2], 0.5, p.color, 0.45);
      for (let i = 0; i < 4; i++) { const f = (time * 2.4 + i / 4 + p.id * 0.3) % 1, at = back(0.2 + f * 1.1); D.sprite('ember', at[0] + Math.sin(i * 9 + p.id) * 0.1 * f, at[1] - 0.12 * f * f, at[2] + Math.cos(i * 7) * 0.1 * f, 0.04 * (1 - f), 0.04 * (1 - f), p.color); }
      D.shine(p.pos[0], p.pos[1] + 0.3, p.pos[2], p.color, 4);
    }
    for (const [id, was] of paths) if (was.seen !== time) paths.delete(id);
  }

  // ---- Effects ----------------------------------------------------------------------------
  const colorOf = (id) => { const a = sim.byId(id); return a?.card?.dominant ? FUND_COLORS[a.card.dominant] : '#f0dfb8'; };
  const onBack = () => { const p = sim.player; return [p.pos[0] - Math.sin(p.face ?? p.yaw) * 0.6, p.pos[1] + 0.9, p.pos[2] - Math.cos(p.face ?? p.yaw) * 0.6]; };
  /** Something one of the others did: drawn as if they were the player here, and without shaking the picture. */
  function theirs(e) {
    const m = sim.mode?.party?.mates.get(e.mate); if (e.type !== 'field' || !m) return; const was = jolt, there = Object.create(sim, { player: { value: Object.create(sim.player, { pos: { value: m.pos }, vel: { value: m.vel }, yaw: { value: m.yaw }, face: { value: m.yaw } }) } });
    field?.onEvent(e, there); trip?.onEvent(e, there); jolt = was;
  }
  /** Turn sim events into visual effects. */
  function onEvent(e) {
    if (e.guest) { theirs(e); return; }
    field?.onEvent(e, sim); trip?.onEvent(e, sim); if (e.type === 'field' && e.what === 'meHurt') { struck = e.slow ? 0.07 : 0.16; if (!e.slow) jolt = Math.max(jolt, 0.3 + e.share * 2.2); }
    const act = { throw: 'throw', playerAttack: 'attack', scoop: 'bend', gather: 'bend', net: 'net' }[e.type] || (e.type === 'yard' && { pickedUp: 'bend', letOut: 'throw', pet: 'bend' }[e.kind]);
    if (act) traveller.act(act);
    if (e.type === 'walk') { strides.onEvent(e, sim.player); return; }
    if (e.type === 'yard' && e.kind === 'built') { bursts.dust(e.pos, 10 + Math.round(e.size * 5), 0.8 + e.size * 0.35); bursts.hoop(e.pos, e.size + 0.6, '#ffe2a0', 0.5); }
    if (e.type === 'yard' && e.kind === 'pet' && views.has(e.id)) views.get(e.id).petted = 0;
    if (e.type === 'fuse') fuses.push({ at: sim.time, seconds: e.seconds, pos: e.pos, targetId: e.targetId, color: db.effects[e.id].color, power: e.power ?? 1 });
    else if (e.type === 'crash') { bursts.dust(e.pos, 14, 1 + e.radius); if (e.dazed) bursts.spray(12, 'chunk', [e.pos[0], 0.5, e.pos[2]], 3, 3.4, { from: 0.1, to: 0.04, life: 0.7, pull: 11, spin: 8, floor: true, color: '#8790a0' }); }
    else if (e.type === 'move') {
      if (e.phase === 'go' && e.radius) { bursts.hoop(e.pos, e.radius, e.statusId ? db.effects[e.statusId].color : '#ffffff', 0.4); if (e.kind !== 'hop') bursts.dust(e.pos, 9, e.radius * 0.5); }
      if (e.phase === 'go' && e.kind === 'dash') bursts.dust(e.pos, 10, 1);
    } else if (e.type === 'reaction') {
      const near = Math.hypot(e.pos[0] - sim.player.pos[0], e.pos[2] - sim.player.pos[2]);
      jolt = Math.max(jolt, (SHAKE[e.id] || 0) * Math.max(0, 1 - near / 14));
      const P = db.effects[e.id].params;
      if (!(sim.mode?.id === 'trip' && trip.shows.react(e.id, e.pos, P.blast ? P.blast.radius : 2))) bursts.react(e.id, e.pos, { reach: P.blast ? P.blast.radius : 2, chain: e.chain });
    } else if (e.type === 'hit') {
      if (!e.sourceId || !e.pos) return;
      const v = views.get(e.targetId), from = sim.byId(e.sourceId) || (e.sourceId === sim.player.id ? sim.player : null);
      bursts.hit(e.pos, colorOf(e.targetId), e.damage);
      if (v) { v.flash = 0.09; if (from?.pos) { const dx = e.pos[0] - from.pos[0], dz = e.pos[2] - from.pos[2], l = Math.hypot(dx, dz) || 1; v.push[0] += (dx / l) * 0.16; v.push[1] += (dz / l) * 0.16; } }
    } else if (e.type === 'status') {
      if (e.pos) bursts.status(e.id, e.pos);
      if (e.froze && e.pos) bursts.hoop(e.pos, 1.2, '#d8f6ff', 0.3);
    } else if (e.type === 'net') {
      bursts.net(e.caught ? e.pos : [sim.player.pos[0] + Math.sin(sim.player.yaw) * 1.6, 0, sim.player.pos[2] + Math.cos(sim.player.yaw) * 1.6], 0.8, e.caught);
    } else if (e.type === 'gather') bursts.twinkle(e.pos, '#ffe98a');
    else if (e.type === 'scoop') bursts.twinkle(e.pos, '#8fe8ff');
    else if (e.type === 'death') bursts.defeat([e.pos[0], e.pos[1] + 0.4, e.pos[2]], 0.6 + 0.7 * (db.species[e.speciesId]?.body.size ?? 0.5), db.species[e.speciesId] ? FUND_COLORS[dominant(db.species[e.speciesId].composition)] : '#f0dfb8');
    else if (e.type === 'land') { const a = sim.byId(e.id); bursts.dust(e.pos, 8, 0.7 + (a?.radius ?? 0.4)); }
    else if (e.type === 'attack' && e.style === 'pulse') {
      const a = sim.byId(e.id); if (!a) return;
      const color = a.card.hitStatus ? db.effects[a.card.hitStatus].color : '#ffffff';
      bursts.hoop(e.pos, a.card.stats.range, color, 0.42); bursts.hoop(e.pos, a.card.stats.range * 0.7, color, 0.34);
    } else if ((e.type === 'payoff' || e.type === 'chargedAttack') && e.pos) {
      bursts.strong(e.pos);
    } else if (e.type === 'eat' && e.pos) bursts.spray(5, 'chunk', e.pos, 1.4, 2.2, { from: 0.04, to: 0.015, life: 0.4, pull: 9, spin: 8, color: '#d8c0a0' });
    else if (e.type === 'sack' && e.kind === 'reaction' && e.id) bursts.react(e.id, onBack(), { scale: 0.4, reach: 0.9 });
    else if (e.type === 'playerDown') bursts.dust(sim.player.pos, 12, 1.4);
    else if (e.type === 'playerRespawn') bursts.twinkle(sim.player.pos, '#fff0c0');
  }

  // ---- Frame ------------------------------------------------------------------------------
  const tmp = new THREE.Vector3();

  /** Project a world position (its height counted from the ground) to screen pixels; returns null if behind the camera. */
  function project(pos) {
    tmp.set(pos[0], pos[1] + afloat(pos[0], pos[2]), pos[2]).project(camera);
    if (tmp.z > 1 || tmp.z < -1) return null;
    return { x: (tmp.x * 0.5 + 0.5) * canvas.clientWidth, y: (-tmp.y * 0.5 + 0.5) * canvas.clientHeight };
  }

  // Big reactions close by shake the view a little. It only moves the camera, never the aim.
  let jolt = 0;
  const still = matchMedia('(prefers-reduced-motion: reduce)');
  let shakeOn = readFlag('tinies.shake', !still.matches);
  function shake(dt, time) {
    jolt = Math.max(0, jolt - dt * 2.4);
    if (!shakeOn || jolt <= 0) return;
    const k = jolt * jolt * 0.16;
    camera.position.x += Math.sin(time * 61) * k; camera.position.y += Math.sin(time * 73 + 1) * k * 0.8; camera.position.z += Math.sin(time * 67 + 2) * k;
  }

  const NEAR = { height: 2.8, side: 1.3, back: 7.2 }; // high enough to see the ground a fight stands on. The test modes have their own (data/modes.json)
  let camDist = NEAR.back;
  // The free camera of trips and home swings around the player, follows a little softly, and comes over the shoulder for a throw.
  const strides = createStrides(playerView, db, { D, floor, bursts, shows: trip?.shows || { play: () => false }, traveller });
  let far_ = 0, lens = 60, zoom_ = 60; // how much further back the camera is while running, and how wide it looks
  const boom = { height: NEAR.height, side: 0, back: NEAR.back, at: [0, 0, 0], world: null };
  const thin = (s) => !s.half && s.r < 0.75, thick = (s) => !thin(s); // a trunk may pass between the camera and the player: it turns see-through there
  /** How far one can go from a point before something solid is in the way. Trunks and leaves do not count, but it does not end inside one. */
  function clearFor(from, dir, far) {
    const at = (d) => { const x = from[0] + dir[0] * d, z = from[2] + dir[2] * d; return [x, from[1] + dir[1] * d - high(x, z), z]; };
    const hits = (d) => { const [x, up, z] = at(d); return (sim.ground && up < 0.35) || inside(sim.solids, [x, Math.max(0.3, up), z], 0.3, thick); };
    const room = wayTo(hits, far); if (room < 2.6) return room;
    let d = room; for (; d > 2.4; d -= 0.2) { const [x, up, z] = at(d); if (!inside(sim.solids, [x, Math.max(0.3, up), z], 0.35, thin) && !(sim.ground && wild.squares.leaves(x, up, z))) break; }
    return d > 2.4 ? d : room;
  }
  function wayTo(hits, far) {
    for (let d = 0.2; d <= far; d += 0.2) if (hits(d)) { let a = d - 0.2, b = d; for (let i = 0; i < 6; i++) { const m = (a + b) / 2; if (hits(m)) b = m; else a = m; } return Math.max(0, a); } // to the centimetre, or the camera would hop
    return far;
  }

  /** The rules count in steps; the camera wants it even. */
  const turn_ = { of: 0, t: 0, to: false }; let turnedBy = null;
  function smoothTurn(T, dt) { if (!T) { turnedBy = null; return null; } if (turnedBy !== T) { turnedBy = T; turn_.t = T.t; } turn_.t += dt; if (Math.abs(turn_.t - T.t) > 0.05) turn_.t = T.t; turn_.to = T.to; turn_.of = T.of; return turn_; }
  let floating = 0; // how far the player hangs over the ground (combat mode, casting)
  let struck = 0; // seconds the player still flashes red
  function render(dt, { charge = null, throwing = null, fixed = null, ring = null, reach = 0 } = {}) {
    quality?.frame(dt);
    const w = canvas.clientWidth, h = canvas.clientHeight;
    if (canvas.width !== Math.floor(w * renderer.getPixelRatio()) || canvas.height !== Math.floor(h * renderer.getPixelRatio())) {
      renderer.setSize(w, h, false);
      camera.aspect = w / h; camera.updateProjectionMatrix();
    }
    const time = sim.time;
    const p = sim.player;
    playerView.visible = p.state === 'active';
    floating += ((p.drift?.up || 0) - floating) * Math.min(1, dt * 4); const me_ = afloat(p.pos[0], p.pos[2], 0.75) + p.pos[1] + (floating > 0.01 ? floating * (1 + 0.12 * Math.sin(time * 2.1)) : 0); playerView.position.set(p.pos[0], me_, p.pos[2]);
    const body = p.face ?? p.yaw; playerView.rotation.y = body;
    traveller.mat.color.set(p.rt.frozenLock > 0 ? 0x9fe6ff : 0xffffff);
    traveller.mat.emissive.set(p.rt.frozenLock > 0 ? 0x2a6a80 : p.rt.stun > 0 && Math.sin(time * 40) > 0 ? 0x666666 : struck > 0 ? 0xc02a14 : 0x000000); struck = Math.max(0, struck - dt);
    const turning = smoothTurn(sim.mode?.combat?.turning, dt);
    traveller.pose({ time, dt, vel: p.vel, up: p.onGround ? floating * 0.4 : p.pos[1] + floating * 0.4, yaw: body, charge, hurt: p.rt.sinceDamage, dash: p.dash && p.dash.kind !== 'blow' ? { k: Math.min(1, p.dash.t / p.dash.total), back: !!p.dash.keep } : null, glide: !!p.gliding, sneak: !!p.sneak, hood: hoodOf(turning, !!sim.mode?.combat?.on), gust: gustOf(turning), ...sackState(db, sim) });
    strides.sync(p, time, dt);
    const F = sim.mode?.field, item = F && !sim.mode.line ? sim.mode.item || sim.mode.def.item : null; // the line needs both hands free
    staff.hold(item);
    if (item) staff.pose({ twirl: F.twirl, since: F.sinceAttack, kind: db.modes.item[item].kind, time, glide: p.gliding, ...(turning ? { turning, type: sim.mode.combat.type } : sim.mode.combat?.on ? sim.mode.combat.way?.pose?.() : null) });

    // The camera looks exactly along the aim, so the reticle is the aim. In the test modes the body looks that way too.
    const aim = sim.aimDirection();
    const rx = -Math.cos(p.yaw), rz = Math.sin(p.yaw);
    // With a rock or a wall behind the player it comes closer at once, and drifts back out afterwards.
    const eye_ = sim.eye || NEAR; let eye = eye_, stand = [p.pos[0], me_, p.pos[2]]; const at_ = stand;
    if (p.face != null) {
      const world = sim.mode || sim.yard, snap = boom.world !== world || Math.hypot(p.pos[0] - boom.at[0], p.pos[2] - boom.at[2]) > 14, ease = snap ? 1 : 1 - Math.exp(-9 * dt); boom.world = world;
      const C = db.trip.focus, fast = p.aiming ? 0 : Math.max(0, (Math.hypot(p.vel[0], p.vel[2]) - db.tuning.player.walkSpeed) / (db.tuning.player.sprintSpeed - db.tuning.player.walkSpeed)), foe = sim.focus && !p.aiming ? Math.min(1.4, sim.focus.size / 2.2) : 0;
      far_ += (Math.min(1, fast) * (eye.run || 0) + foe * C.back - far_) * (snap ? 1 : 1 - Math.exp(-2.4 * dt));
      for (const k of ['height', 'side', 'back']) boom[k] += (eye[k] + (k === 'back' ? far_ : k === 'height' ? foe * C.height : 0) - boom[k]) * ease;
      // A jump hardly moves the camera, so the landing stays in view. Over an edge it goes down with the player.
      const hop = !p.onGround && Math.abs(at_[1] - boom.at[1]) < 1.9 ? eye.air || 3 : 9;
      for (let i = 0; i < 3; i++) boom.at[i] += (at_[i] - boom.at[i]) * (snap ? 1 : 1 - Math.exp(-(i === 1 ? hop : 16) * dt));
      eye = boom; stand = boom.at;
    } else boom.world = null;
    const shoulder = eye.side > 0.01 ? clearFor([stand[0], stand[1] + eye.height, stand[2]], [rx, 0, rz], eye.side) : 0;
    const focus = [stand[0] + rx * shoulder, stand[1] + eye.height, stand[2] + rz * shoulder];
    const back_ = [-aim[0], -aim[1], -aim[2]]; let room = clearFor(focus, back_, eye.back);
    if (p.face != null && sim.ground) { const soon = 0.4, x = focus[0] + p.vel[0] * soon, z = focus[2] + p.vel[2] * soon, next = clearFor([x, focus[1] + high(x, z) - high(focus[0], focus[2]), z], back_, eye.back); if (next < room) room += (next - room) * 0.65; } // it sees a wall coming, and starts in time
    camDist = room < camDist ? room + (camDist - room) * Math.exp(-(camDist - room > 0.05 && room > 2.2 ? 9 : 22) * dt) : camDist + (room - camDist) * (1 - Math.exp(-4 * dt));
    const dist = camDist;
    if (dist < 1.4 && !fixed) playerView.visible = false; // too close to see past
    const cx = focus[0] - aim[0] * dist, cz = focus[2] - aim[2] * dist; camera.position.set(cx, Math.max(0.3 + Math.max(0, high(cx, cz)), focus[1] - aim[1] * dist), cz);
    camera.lookAt(camera.position.x + aim[0], camera.position.y + aim[1], camera.position.z + aim[2]);
    // Getting ready for a fight: once round the player, and home again (modes/turnPose.js).
    const ride = turning && !fixed ? turnCamera(turning) : null;
    if (ride) {
      const y = p.yaw + Math.PI - ride.turn, mid = [stand[0], stand[1] + ride.look, stand[2]], up = (ride.height - ride.look) / ride.back, out = [Math.sin(y), up, Math.cos(y)], free = Math.min(ride.back, Math.max(1.3, clearFor(mid, out, ride.back) - 0.1)), at = [mid[0] + out[0] * free, mid[1] + up * free, mid[2] + out[2] * free];
      at[1] = Math.max(at[1], high(at[0], at[2]) + 0.25); playerView.visible = p.state === 'active'; tmp.set(...mid); const ahead = camera.position.clone().add(new THREE.Vector3(...aim).multiplyScalar(ride.back + 1)); tmp.lerpVectors(ahead, tmp, ride.w); camera.position.lerp(new THREE.Vector3(...at), ride.w); camera.lookAt(tmp);
    }
    // Through the drone: its own place, its own look, and a wider picture.
    const drone = sim.mode?.drone?.flying ? sim.mode.drone : null; lens += (60 + strides.wide * 7 + Math.min(1, far_) * 3 - lens) * Math.min(1, dt * 8); const wide = drone ? 72 : fixed ? 60 : ride ? (zoom_ = ride.fov) : p.face == null ? 60 : eye_.fov ? (zoom_ += (eye_.fov - zoom_) * Math.min(1, dt * 14)) : (zoom_ = lens);
    if (Math.abs(camera.fov - wide) > 0.01) { camera.fov = wide; camera.updateProjectionMatrix(); }
    if (drone) {
      const cp = Math.cos(drone.pitch); boom.world = null;
      const dy = drone.pos[1] + high(drone.pos[0], drone.pos[2]); camera.position.set(drone.pos[0], dy, drone.pos[2]); camera.lookAt(drone.pos[0] + Math.sin(drone.yaw) * cp, dy + Math.sin(drone.pitch), drone.pos[2] + Math.cos(drone.yaw) * cp);
      playerView.visible = p.state === 'active';
    } else shake(dt, time);
    if (fixed) { camera.position.set(...fixed.from); camera.lookAt(...fixed.to); }

    followLand(sim.yard ? null : sim.mode?.world ?? null, camera.position.x, camera.position.z); D.begin(); floor.begin(); D.eye.copy(camera.position);
    const throws = !sim.mode || !!sim.mode.def.aims || ring != null; if (ring != null) charge = ring;
    const land = sim.throwLanding(charge ?? sim.mode?.def.aims ?? 1);
    aimed = charge != null ? land : null; const careless = !!sim.mode?.careless; // somebody of ours stands there
    const far = Math.hypot(land[0] - camera.position.x, land[2] - camera.position.z);
    floor.landing(throws && !sim.yard && p.state === 'active', land[0], land[2], charge, time, far);
    if (throws && aimed && !sim.yard && p.state === 'active') {
      // A marker hangs over the spot, because from behind the player the ring itself is seen almost edge-on.
      const s = Math.max(0.6, far / 15), y = s * 1.7 + Math.sin(time * 7) * 0.1 * s;
      D.draw('marker', land[0], y, land[2], [s * 1.5, s * 0.95, s * 1.5], careless ? '#ff5a3a' : '#ffe24a', [Math.PI, time * 2, 0]);
      D.glow(land[0], y - s * 0.4, land[2], s * 0.9, '#ffd24a', 0.35);
      // How far the chosen creature's entrance will reach.
      if (reach || throwing?.move?.radius) floor.circle(land[0], land[2], reach || throwing.move.radius, 0, careless ? '#ff5a3a' : '#ffe24a', 0.9);
    }

    shared.time.value = time;
    shared.focus.value.set(p.pos[0], me_ + 1.1, p.pos[2]);
    if (drone) camera.getWorldDirection(shared.focus.value).add(camera.position); // nothing is hidden but what is right in front of it
    syncWorld(time, dt);
    // Shadows cover the ground ahead of the camera, where the eye is.
    camera.getWorldDirection(tmp); tmp.y = 0; if (tmp.lengthSq() > 1e-6) tmp.normalize();
    tmp.multiplyScalar(fixed ? 10 : 11).add(fixed ? camera.position : shared.focus.value); air.follow(camera, tmp.setY(Math.max(0, high(tmp.x, tmp.z))), time);
    syncAgents(time, dt);
    field?.sync(sim, time, dt); trip?.sync(sim, time, dt); mates?.sync(sim, time, dt);
    if (item) staff.draw(D, F.twirl ? F.orderOf(F.twirl.id)?.color || '#ffffff' : db.modes.item[item].color, dt, !!F.twirl || !!turning || F.sinceAttack < 0.3);
    syncPlayerMarks(time, dt);
    syncWarnings(time);
    syncShots(time, dt);
    bursts.draw(D, floor, dt);
    camera.updateMatrixWorld(); turnLight(camera);
    if (trip) jolt = Math.max(jolt, trip.shows.step(dt, camera) * 0.5);
    D.end(camera, dt); floor.end();
    renderer.render(scene, camera);
  }

  /** The creature nearest the reticle, for the target card. */
  function lookedAt(maxAngle = 0.12) {
    if (sim.mode?.drone?.flying) return null; // it has its own (drone.look)
    const aim = sim.aimDirection();
    let best = null, bestA = maxAngle;
    for (const a of sim.agents) {
      if (a.state !== 'active') continue;
      const dx = a.pos[0] - camera.position.x, dy = a.pos[1] + high(a.pos[0], a.pos[2]) + a.radius - camera.position.y, dz = a.pos[2] - camera.position.z;
      const d = Math.hypot(dx, dy, dz);
      if (d < 0.5 || d > 45) continue;
      const cos = (dx * aim[0] + dy * aim[1] + dz * aim[2]) / d;
      const ang = Math.acos(Math.min(1, cos)) - Math.atan2(a.radius, d);
      if (ang < bestA) { best = a; bestA = ang; }
    }
    return best;
  }

  const pictures = createPortraits(renderer, db, bodiesOf, materials, wearForm); pictures.foeOf = (id) => { const make = trip?.foes.face(id); return make ? pictures.foe(id, make) : null; };
  return {
    /** The plants of the big wild have come in. */
    wildReady: wild.squares.ready,
    /** For checks: squares near the player with no ground drawn. There should never be one. */
    get bareGround() { return wild.squares.bare(sim.player.pos); },
    /** For our own pictures: { hour: a name of HOURS, front: 0 clear to 1 storm }, or null to let time go by. */
    set sky(to) { held = to; skyIn = 0; shownSky = null; },
    foesReady: () => !trip || trip.foes.ready, loadFoes: () => trip?.foes.load(renderer, camera),
    pictures, staff, traveller,
    /** The hour and the weather of a trip, or null: { hour, wind, rain, storm, gale, dust, lightning, ... }. */
    get weather() { return sky; },
    get animals() { return wild.animals.living; },
    get shake() { return shakeOn; },
    set shake(on) { shakeOn = on; try { localStorage.setItem('tinies.shake', on ? '1' : '0'); } catch { /* ignore */ } },
    get simpler() { return quality?.level ?? 0; },
    render, onEvent, project, lookedAt, pinged: (pin) => trip?.pinged(pin), camera, scene, renderer, info: renderer.info,
  };
}
