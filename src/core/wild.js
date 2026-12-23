// The wild area: terrain zones that carry vectors, spawn rules, and material nodes.
// Everything here is read from data/world.json; no species or terrain is named in code.

import { keepOut } from './solids.js';
import { cosine } from './vec.js';
import { statusStrength } from './combat.js';
import { noteSpecies, noteMaterial } from './journal.js';

const d2 = (a, b) => Math.hypot(a[0] - b[0], a[2] - b[2]);
const flat = (t) => [t.center[0], 0, t.center[1]];

/** The terrain a position is in (the smallest one, if they overlap), or null. */
export function terrainAt(db, pos) {
  let best = null;
  for (const t of db.world.terrains) {
    if (Math.hypot(pos[0] - t.center[0], pos[2] - t.center[1]) <= t.radius && (!best || t.radius < best.radius)) best = t;
  }
  return best;
}

const timeMatches = (rule, time) => !rule.time || rule.time === 'any' || rule.time === time;

/** Energy and attraction sources that are not creatures or status zones: terrain and light. */
export function feedSources(sim) {
  const db = sim.db, out = [];
  if (sim.wild) {
    for (const t of db.world.terrains) {
      if (t.activeAt && t.activeAt !== sim.wild.time) continue;
      out.push({ kind: 'terrain', id: t.id, pos: flat(t), radius: t.radius, composition: t.composition, strength: t.strength });
    }
  }
  if (sim.lantern) {
    const T = db.tuning.tools;
    out.push({ kind: 'light', id: 'lantern', pos: sim.lantern.pos, radius: T.lanternRadius, composition: db.effects[T.lanternEffect].anchor, strength: T.lanternStrength });
  }
  return out;
}

/** How well a source feeds a creature: cosine similarity if it is at least the threshold, else 0. */
export function sourceSimilarity(db, card, composition) {
  const s = cosine(composition, card.composition);
  return s >= db.tuning.decoder.feedSimilarity ? s : 0;
}

/** Beside a rock instead of in it. */
const clear = (sim, pos) => { for (let i = 0; i < 3 && keepOut(sim.solids, pos, 0.8); i++); return pos; };

function pointIn(sim, terrain, edge = false) {
  const W = sim.db.tuning.wild;
  const ang = sim.rng.range(0, Math.PI * 2);
  const r = terrain.radius * (edge ? sim.rng.range(W.edgeInner, 1) : Math.sqrt(sim.rng.next()) * 0.92);
  return clear(sim, [terrain.center[0] + Math.cos(ang) * r, 0, terrain.center[1] + Math.sin(ang) * r]);
}
const around = (sim, pos, min, max) => {
  const ang = sim.rng.range(0, Math.PI * 2), r = sim.rng.range(min, max);
  return clear(sim, [pos[0] + Math.cos(ang) * r, 0, pos[2] + Math.sin(ang) * r]);
};

const countOf = (sim, rule) => sim.agents.filter((a) => a.ruleId === rule.id && a.state === 'active' && !a.rt.dead).length;

function spawnBy(sim, rule, pos, home = pos) {
  const a = sim.spawn(rule.species, { faction: rule.as || 'neutral', pos, home });
  a.ruleId = rule.id;
  return a;
}

/** Begin a run in the wild: clear the world, place material nodes and the starting population. */
export function startRun(sim, { time = 'day' } = {}) {
  const db = sim.db, world = db.world;
  sim.agents.length = 0; sim.zones.length = 0; sim.projectiles.length = 0;
  sim.lantern = null;
  sim.yard = null;
  sim.solids = world.solids.filter((s) => s.top);
  sim.player.pos = world.start.slice();
  sim.player.vel = [0, 0, 0];
  sim.wild = { time, timers: {}, nodes: [], husks: [], graves: [], sightTimer: 0, leftGate: false, ended: null };
  sim.droppedSack = null;
  for (const rule of world.materials) {
    if (!timeMatches(rule, time)) continue;
    const terrain = db.terrains[rule.terrain];
    for (let i = 0; i < rule.nodes; i++) {
      sim.wild.nodes.push({ id: sim.nextId++, materialId: rule.material, terrain: terrain.id, pos: pointIn(sim, terrain, rule.edge), taken: false });
    }
  }
  for (const rule of world.spawns) {
    sim.wild.timers[rule.id] = 0;
    if (rule.condition || !timeMatches(rule, time)) continue;
    const terrain = db.terrains[rule.terrain];
    for (let i = 0; i < (rule.initial || 0); i++) spawnBy(sim, rule, pointIn(sim, terrain));
  }
  if (!sim.wildListening) {
    sim.wildListening = true;
    sim.listeners.push((e) => {
      if (e.type !== 'death' || e.faction !== 'wild' || !sim.wild || sim.mode) return;
      sim.wild.graves.push({ pos: e.pos.slice(), t: db.tuning.wild.graveDelay });
      // A defeated hostile creature lies dazed for a while: net it to keep it, or take what it drops.
      const species = db.species[e.speciesId];
      if (!species) return;
      const drop = species.drops || null;
      sim.wild.husks.push({
        id: sim.nextId++, speciesId: species.id, name: e.name, pos: [e.pos[0], 0, e.pos[2]], radius: 0.4 * (species.body.size || 1),
        materialId: drop ? drop.material : null, count: drop ? drop.count : 0, dazed: db.tuning.wild.dazedSeconds, taken: false,
      });
    });
  }
  sim.emit({ type: 'run', time });
}

function fireIn(sim, rule) {
  const terrain = rule.terrain ? sim.db.terrains[rule.terrain] : null;
  const inside = (pos) => !terrain || Math.hypot(pos[0] - terrain.center[0], pos[2] - terrain.center[1]) <= terrain.radius;
  for (const z of sim.zones) if (z.kind === 'status' && z.statusId === 'burning' && z.ttl > 0 && inside(z.pos)) return z.pos;
  for (const b of sim.bodies()) {
    if (b.speciesId !== rule.species && statusStrength(b.rt, 'burning') > 0 && inside(b.pos)) return b.pos;
  }
  return null;
}

function lightAt(sim) {
  if (sim.lantern) return sim.lantern.pos;
  if (statusStrength(sim.player.rt, 'glowing') > 0 && sim.player.state === 'active') return sim.player.pos;
  return null;
}

export function stepWild(sim, dt) {
  const db = sim.db, W = db.tuning.wild, wild = sim.wild, p = sim.player;

  let stale = false;
  for (const h of wild.husks) {
    h.dazed = Math.max(0, h.dazed - dt);
    if (h.taken || (h.dazed <= 0 && h.count <= 0)) stale = true;
  }
  if (stale) wild.husks = wild.husks.filter((h) => !h.taken && (h.dazed > 0 || h.count > 0));

  for (const g of wild.graves) g.t -= dt;
  const ripe = wild.graves.filter((g) => g.t <= 0);
  wild.graves = wild.graves.filter((g) => g.t > 0);

  for (const rule of db.world.spawns) {
    if (!timeMatches(rule, wild.time)) continue;
    const room = countOf(sim, rule) < rule.max;
    if (rule.condition === 'enemyDied') {
      for (const g of ripe) {
        if (!g.used && countOf(sim, rule) < rule.max && sim.rng.chance(rule.chance ?? 1)) { g.used = true; spawnBy(sim, rule, g.pos); }
      }
      continue;
    }
    if (rule.condition === 'nearFire' || rule.condition === 'light') {
      const at = rule.condition === 'nearFire' ? fireIn(sim, rule) : lightAt(sim);
      if (!at || !room) { wild.timers[rule.id] = 0; continue; }
      wild.timers[rule.id] += dt;
      if (wild.timers[rule.id] < rule.every) continue;
      wild.timers[rule.id] = 0;
      const [min, max] = rule.condition === 'nearFire' ? [W.fireSpawnMin, W.fireSpawnMax] : [W.lightSpawnMin, W.lightSpawnMax];
      spawnBy(sim, rule, around(sim, at, min, max), at);
      continue;
    }
    // Plain terrain rule: top the population back up, out of the player's sight.
    if (!room) { wild.timers[rule.id] = 0; continue; }
    wild.timers[rule.id] += dt;
    if (wild.timers[rule.id] < rule.every) continue;
    const pos = pointIn(sim, db.terrains[rule.terrain]);
    if (d2(pos, p.pos) < W.spawnClearance) continue; // try again next step
    wild.timers[rule.id] = 0;
    spawnBy(sim, rule, pos);
  }

  // The gate: once the player has been out, walking back through it ends the run.
  if (!wild.ended && p.state === 'active') {
    const dGate = d2(p.pos, db.world.gate);
    if (!wild.leftGate && dGate > W.gateLeaveDistance) wild.leftGate = true;
    else if (wild.leftGate && dGate <= W.gateRadius) { wild.ended = 'return'; sim.gatherIn(W.gateGather); sim.emit({ type: 'runEnd', outcome: 'return' }); }
  }

  // Field notes: what the player has seen, where, and under what conditions.
  wild.sightTimer -= dt;
  if (wild.sightTimer <= 0 && sim.journal) {
    wild.sightTimer = W.sightInterval;
    const rules = Object.fromEntries(db.world.spawns.map((r) => [r.id, r]));
    for (const a of sim.agents) {
      if (!a.ruleId || a.state !== 'active' || d2(a.pos, p.pos) > W.sightRange) continue;
      const rule = rules[a.ruleId];
      const note = { terrain: rule.terrain || null, time: rule.time === 'any' || !rule.time ? 'any' : rule.time, condition: rule.condition || null };
      if (noteSpecies(sim.journal, a.speciesId, note)) sim.emit({ type: 'journal', kind: 'species', id: a.speciesId, name: a.card.speciesName });
    }
  }
}

/**
 * Pick up the nearest material in reach: a node, or what a defeated creature left behind.
 * Taking a creature's drop uses up the body, so it can no longer be netted. Returns what was
 * gathered from, or null.
 */
export function gather(sim) {
  const db = sim.db, wild = sim.wild, p = sim.player;
  if (!wild || p.state !== 'active') return null;
  let best = null, bestD = db.tuning.tools.gatherRange, husk = false;
  for (const n of wild.nodes) {
    const d = d2(n.pos, p.pos);
    if (!n.taken && d <= bestD) { best = n; bestD = d; }
  }
  for (const h of wild.husks) {
    const d = d2(h.pos, p.pos);
    if (!h.taken && h.count > 0 && d <= bestD) { best = h; bestD = d; husk = true; }
  }
  if (!best) return null;
  const mat = db.materials[best.materialId];
  let got = 0;
  if (husk) {
    while (best.count > 0 && sim.addMaterial(best.materialId)) { best.count -= 1; got += 1; }
    if (got && best.count <= 0) best.taken = true;
  } else if (sim.addMaterial(best.materialId)) { best.taken = true; got = 1; }
  if (!got) { sim.emit({ type: 'sack', kind: 'full', name: mat.name }); return null; }
  const rule = husk ? null : db.world.materials.find((r) => r.material === best.materialId && r.terrain === best.terrain);
  const note = husk
    ? { terrain: null, time: 'any', condition: 'dropped' }
    : { terrain: best.terrain, time: rule && rule.time !== 'any' ? rule.time : 'any', condition: rule && rule.edge ? 'edge' : null };
  const isNew = sim.journal ? noteMaterial(sim.journal, best.materialId, note) : false;
  sim.emit({ type: 'gather', materialId: best.materialId, name: mat.name, count: got, pos: best.pos.slice(), isNew });
  return best;
}
