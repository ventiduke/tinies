// Animals of the wild that belong to nobody: a hare in the meadow, a stag between the trees, crows, birds high up,
// butterflies. They graze, look up and run from whoever comes close. Drawing only: nothing in the rules knows them, so
// they have no ring on the ground, never fight and can never be caught. Three at most are close enough to see well.
//
//   const animals = createAnimals(); scene.add(animals.group);
//   animals.scare([{ pos, radius }]); animals.follow(world, at, dt, { night, wet });

import * as THREE from 'three';
import { seeded, shared } from '../scenery/kit.js';
import { loadBeasts } from '../beasts/library.js';
import { speedOf } from '../beasts/wander.js';
import { createBirds, createButterflies } from '../nature/life.js';
import { high } from '../heights.js';
import { inside } from '../../core/solids.js';

/** Who lives where: [who, coat, size, by night too]. Foxes and bees are left out: those may be friends one day. */
const LIVE = {
  meadow: [['bunny', null, 0.8], ['stag', null, 1], ['bunny', 'sand', 0.8], ['tortoise', null, 0.7], ['mouse', null, 1, true]], forest: [['stag', null, 1, true], ['bunny', null, 0.8], ['mouse', null, 1.1, true], ['stag', null, 0.8]],
  autumn: [['stag', null, 1, true], ['crow', null, 1], ['bunny', 'rust', 0.8], ['crow', null, 1]], pine: [['stag', null, 1.05, true], ['bear', null, 1], ['ram', null, 1]], snow: [['ram', 'snow', 1.1, true], ['bunny', 'snow', 0.8, true], ['ram', null, 1.1]],
  coast: [['tortoise', null, 0.55], ['duck', null, 1], ['duck', null, 1]], marsh: [['frog', null, 0.9, true], ['duck', null, 1], ['newt', null, 1, true], ['frog', 'teal', 0.9, true]], desert: [['tortoise', 'sand', 0.8], ['newt', 'rust', 0.9, true], ['ram', 'sand', 1]], ash: [['crow', null, 1], ['newt', 'ember', 0.8, true]], city: [['crow', null, 1, true], ['stag', null, 1, true], ['crow', null, 1], ['mouse', null, 1.1, true], ['bunny', null, 0.8]],
};
const MOST = 9, FROM = 24, SEEN = 48, TO = 66, GONE = 84, HEAR = 8.5; // how many at once, how far away they come in (behind your back, or beyond SEEN), and are forgotten again, and at how many metres they run
const near = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);

export function createAnimals() {
  const group = new THREE.Group(), living = [], rand = seeded(5150); const queue = [], able = new Set(); let beasts = null, asked = false, wait = 0, fears = [], turn = 0;
  const birds = createBirds({ at: [0, 0, 0], reach: 34, count: 12 }), flutter = [0, 1].map((i) => createButterflies({ count: 9, reach: 7, seed: 8 + i })); let nest = null;
  birds.visible = false; group.add(birds, ...flutter); for (const f of flutter) f.visible = false;
  const start = () => { asked = true; loadBeasts(['gentle']).then((lib) => { queue.push(...new Map(Object.values(LIVE).flat().map(([id, coat]) => [`${id} ${coat}`, [id, coat]])).values()); beasts = lib; }).catch(() => {}); };
  const drop = (a) => { a.beast.dispose(); living.splice(living.indexOf(a), 1); };

  /** Is a spot open to stand on? */
  const open = (world, solids, x, z) => high(x, z) > 0.25 && world.steepAt(x, z) < 0.55 && !(solids && inside(solids, [x, 0.2, z], 0.7)) && !world.haven(x, z);
  function settle(world, solids, at, night, first, look) {
    const a = rand() * 6.283, r = first ? 14 + rand() * 40 : FROM + rand() * (TO - FROM), x = at[0] + Math.sin(a) * r, z = at[2] + Math.cos(a) * r; if (!first && r < SEEN && look && Math.sin(a) * look.x + Math.cos(a) * look.z > 0) return; if (!open(world, solids, x, z)) return;
    const list = LIVE[world.regions.at(x, z).top]?.filter((l) => (!night || l[3]) && able.has(`${l[0]} ${l[1]}`)); if (!list?.length) return;
    const [id, coat, size] = list[Math.floor(rand() * list.length)]; if (!beasts.has(id) || living.filter((l) => l.beast.id === id).length > 2) return;
    const beast = beasts.make(id, { coat, size: size * (0.9 + rand() * 0.2), offset: rand() * 40 }), info = beast.info; beast.mesh.receiveShadow = false; group.add(beast.group);
    living.push({ beast, x, z, home: [x, z], yaw: rand() * 6.283, goal: null, wait: rand() * 5, run: 0, speed: speedOf(info) * beast.size, flies: info.plan === 'bird', up: 0 });
  }
  function live(a, dt, world, solids) {
    const m = a.beast.motion, was = a.yaw, h = HEAR * (a.beast.size > 0.9 && a.beast.info.size[1] > 1 ? 1.5 : 1); m.time = shared.time.value;
    const fear = fears.reduce((best, f) => { const d = near(f, [a.x, a.z]) - f[2]; return d < h && (!best || d < best.d) ? { f, d } : best; }, null);
    if (fear) { // away from it, and around what stands in the way
      const base = Math.atan2(a.x - fear.f[0], a.z - fear.f[1]); a.run = 2.6; a.goal = null; a.home = [a.x, a.z];
      for (const off of [0, 0.5, -0.5, 1, -1, 1.5, -1.5]) { const w = base + off, gx = a.x + Math.sin(w) * 5, gz = a.z + Math.cos(w) * 5; if (a.up > 1 || (open(world, solids, gx, gz) && open(world, solids, (a.x + gx) / 2, (a.z + gz) / 2))) { a.goal = [a.x + Math.sin(w) * 9, a.z + Math.cos(w) * 9]; break; } }
    } else a.run = Math.max(0, a.run - dt);
    const goal = a.goal, pace = a.run > 0 ? 3.1 : 1, speed = Math.max(a.speed, a.run > 0 ? 1.6 : 0) * pace;
    if (goal) {
      const dx = goal[0] - a.x, dz = goal[1] - a.z, far = Math.hypot(dx, dz); let t = Math.atan2(dx, dz) - a.yaw; t -= Math.round(t / 6.28318) * 6.28318;
      a.yaw += Math.max(-1, Math.min(1, t * 1.6)) * (a.run > 0 ? 6 : 2.4) * dt; const step = Math.min(far, speed * dt * (Math.abs(t) < 1.1 ? 1 : 0.35)), nx = a.x + Math.sin(a.yaw) * step, nz = a.z + Math.cos(a.yaw) * step;
      if (a.up > 1 || open(world, solids, nx, nz)) { a.x = nx; a.z = nz; m.walked += step / a.beast.size; } else a.goal = null;
      m.pace += (1 - m.pace) * Math.min(1, dt * 6); if (far < 0.4) { a.goal = null; a.wait = 1.5 + rand() * 6; }
    } else {
      m.pace += (0 - m.pace) * Math.min(1, dt * 6);
      if ((a.wait -= dt) <= 0) { const w = rand() * 6.283, r = 2 + rand() * 5, g = [a.home[0] + Math.sin(w) * r, a.home[1] + Math.cos(w) * r]; if (open(world, solids, ...g) && open(world, solids, (g[0] + a.x) / 2, (g[1] + a.z) / 2)) a.goal = g; else a.wait = 0.5; }
    }
    if (a.flies) { const to = a.run > 0 ? 7 : 0; a.up += Math.max(-1.6 * dt, Math.min(4.5 * dt, to - a.up)); m.rising = a.run > 0 ? 3 : 0; }
    m.turning += (Math.max(-1, Math.min(1, dt ? (a.yaw - was) / dt / 5 : 0)) - m.turning) * Math.min(1, dt * 8);
    a.beast.group.position.set(a.x, high(a.x, a.z) + a.up, a.z); a.beast.group.rotation.y = a.yaw; a.beast.pose();
  }

  return {
    group, get living() { return living.map((a) => ({ id: a.beast.id, at: [a.x, a.z], runs: a.run > 0 })); },
    /** Whoever they run from: [x, z, how much farther than others]. */
    scare(list) { fears = list; },
    /** `at` is where the player or the drone is. `solids` as the rules have them. */
    follow(world, at, dt, { night = false, wet = false, first = false, solids = null, look = null } = {}) {
      if (!asked) start(); if (first) { while (living.length) drop(living[0]); nest = null; }
      const { top } = world.regions.at(at[0], at[2]), warm = ['meadow', 'forest', 'autumn', 'coast', 'marsh', 'city'].includes(top);
      birds.visible = !night && !wet && top !== 'ash'; if (!nest || Math.hypot(nest[0] - at[0], nest[1] - at[2]) > 90) nest = [at[0] + (rand() - 0.5) * 60, at[2] - 40 * rand()]; birds.position.set(nest[0], Math.max(0, high(nest[0], nest[1])) + 30, nest[1]);
      flutter.forEach((f, i) => { // each on its own flowers, until they are far behind
        const [x, z] = [f.position.x - at[0], f.position.z - at[2]]; if (Math.hypot(x, z) > 34 || !f.userData.set) { const a = rand() * 6.283, r = f.userData.set ? 27 : 10; f.position.set(at[0] + Math.sin(a) * r, 0, at[2] + Math.cos(a) * r); f.position.y = Math.max(0.2, high(f.position.x, f.position.z)) + 0.2; f.userData.set = true; } f.visible = warm && !night && !wet && high(f.position.x, f.position.z) > 0.3 && i < (top === 'meadow' ? 2 : 1); });
      if (!beasts) return;
      if (queue.length) { const [id, coat] = queue.shift(); if (beasts.has(id)) { beasts.shape(id, coat); able.add(`${id} ${coat}`); } return; } // their shapes are unpacked one at a time
      if (!living.length && (first || !turn)) { turn = 1; for (let i = 0; i < 24 && living.length < MOST; i++) settle(world, solids, at, night, true); }
      if ((wait -= dt) <= 0) { wait = 0.4; for (const a of [...living]) if (Math.hypot(a.x - at[0], a.z - at[2]) > GONE) drop(a); if (living.length < MOST) settle(world, solids, at, night, false, look); }
      for (const a of living) { live(a, dt, world, solids); a.beast.mesh.castShadow = Math.hypot(a.x - at[0], a.z - at[2]) < 24; }
    },
  };
}
