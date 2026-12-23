// Home as a place: a fenced yard the player walks around. The layout is data (data/home.json,
// `yard`). Creatures from storage roam the meadow, each planted plot shows a few of its crop,
// and stations (cottage, packing bench, evolution station, gate) are places to walk up to.
// Nothing fights here: the yard steps the player and lets creatures amble, and that is all.

import { keepOut } from './solids.js';
import { variantOf, cardOf, stored, packCreature, unpackCreature, fillSack } from './home.js';

const d2 = (a, b) => Math.hypot(a[0] - b[0], a[2] - b[2]);
const flat = (xz) => [xz[0], 0, xz[1]];

export const plotPos = (db, index) => flat(db.home.yard.plots[index]);
export const stationPos = (station) => flat(station.pos);

/** Who should be out in the yard: a few of each crop on its plot, and some of what is in storage. */
function residents(db, home) {
  const Y = db.home.yard, out = [];
  home.plots.forEach((plot, i) => {
    if (!plot.variantId || i >= Y.plots.length) return;
    for (let n = 0; n < Y.cropShown; n++) out.push({ key: `crop:${i}:${plot.variantId}`, kind: 'crop', plot: i, variantId: plot.variantId, spot: plotPos(db, i), range: Y.plotRadius * 0.6 });
  });
  const ids = Object.keys(home.storage.creatures).filter((id) => stored(home, id) > 0);
  let room = Y.roamersMax;
  for (let round = 0; round < Y.roamersPerStrain && room > 0; round++) {
    for (const id of ids) {
      if (room <= 0 || stored(home, id) <= round) continue;
      out.push({ key: `stored:${id}`, kind: 'stored', variantId: id, spot: flat(Y.meadow.center), range: Y.meadow.radius });
      room -= 1;
    }
  }
  return out;
}

function pointNear(sim, spot, range) {
  const ang = sim.rng.range(0, Math.PI * 2), r = Math.sqrt(sim.rng.next()) * range;
  return [spot[0] + Math.cos(ang) * r, 0, spot[2] + Math.sin(ang) * r];
}

function addResident(db, home, sim, want, pos = null) {
  const variant = variantOf(db, home, want.variantId);
  const at = pos || pointNear(sim, want.spot, want.range);
  const a = sim.spawn(variant.speciesId, { faction: 'neutral', pos: at, variantId: want.variantId });
  a.yard = { key: want.key, kind: want.kind, plot: want.plot ?? null, spot: want.spot, range: want.range, target: pos ? pointNear(sim, want.spot, want.range) : at.slice(), rest: null, follow: 0, hop: 0 };
  return a;
}

/**
 * Bring the yard in line with home after any change: who is out, what each plot shows, and the
 * sack the player carries (a mirror of the packed loadout). Creatures already out stay put.
 */
export function refreshYard(db, home, sim) {
  if (!sim.yard) return;
  const want = residents(db, home), need = new Map();
  for (const w of want) need.set(w.key, (need.get(w.key) || 0) + 1);
  // Keep the newest first, so a creature just let out is not the one that wanders off.
  const keep = new Set();
  for (let i = sim.agents.length - 1; i >= 0; i--) {
    const a = sim.agents[i];
    if (!a.yard) continue;
    const n = need.get(a.yard.key) || 0;
    if (n > 0) { need.set(a.yard.key, n - 1); keep.add(a); }
  }
  sim.agents = sim.agents.filter((a) => !a.yard || keep.has(a));
  for (const w of want) {
    const n = need.get(w.key) || 0;
    if (n <= 0) continue;
    need.set(w.key, n - 1);
    addResident(db, home, sim, w);
  }
  sim.yard.plots = home.plots.map((plot) => ({ type: plot.type, variantId: plot.variantId, dominant: plot.variantId ? cardOf(db, home, plot.variantId).dominant : null }));
  sim.yard.version += 1;
  fillSack(db, home, sim);
}

/** Arrive home: an empty, peaceful world with the yard's residents in it. */
/** Everything solid at home. A garden bed is only there once the player has the plot. */
export const yardSolids = (db, home) => { const Y = db.home.yard; return [...Y.solids, ...home.plots.slice(0, Y.plots.length).map((_, i) => ({ at: Y.plots[i], half: [Y.bed.half, Y.bed.half], top: Y.bed.top, bed: true }))]; };

export function enterYard(db, home, sim) {
  const Y = db.home.yard;
  sim.agents.length = 0; sim.zones.length = 0; sim.projectiles.length = 0;
  sim.wild = null; sim.lantern = null;
  sim.solids = yardSolids(db, home);
  sim.resetPlayer();
  sim.player.pos = Y.start.slice();
  sim.player.yaw = Y.startYaw; sim.player.pitch = 0;
  sim.yard = { plots: [], version: 0 };
  refreshYard(db, home, sim);
  sim.emit({ type: 'yard', kind: 'arrive' });
}

/** One step of the yard: fence and walls for the player, ambling for the creatures. */
export function stepYard(sim, dt) {
  const db = sim.db, Y = db.home.yard, T = db.tuning, p = sim.player;
  sim.yard.wander?.(dt);
  const r = Math.hypot(p.pos[0], p.pos[2]), max = Y.radius - 0.7;
  if (sim.yard.fence) sim.yard.fence(p.pos); else if (r > max) { p.pos[0] *= max / r; p.pos[2] *= max / r; }
  for (const a of sim.agents) {
    const y = a.yard;
    if (!y || a.state !== 'active') continue;
    y.follow = Math.max(0, y.follow - dt);
    const following = y.follow > 0;
    const spot = following ? p.pos : y.spot, range = following ? 2 : y.range;
    if (d2(y.target, spot) > range + 0.3) { y.target = pointNear(sim, spot, range); y.rest = null; }
    const dx = y.target[0] - a.pos[0], dz = y.target[2] - a.pos[2], d = Math.hypot(dx, dz);
    let wx = 0, wz = 0;
    if (d <= 0.25) {
      // Arrived: rest a while, then pick somewhere else to be.
      if (y.rest == null) y.rest = sim.rng.range(Y.restMin, Y.restMax);
      y.rest -= dt;
      if (y.rest <= 0) { y.rest = null; y.target = pointNear(sim, spot, range); }
    } else {
      const speed = Math.min(a.card.stats.speed, Y.ambleSpeed * (following ? 2.5 : 1));
      const to = sim.yard.way?.(a.pos, y.target) || y.target, tx = to[0] - a.pos[0], tz = to[2] - a.pos[2], l = Math.hypot(tx, tz) || 1;
      wx = (tx / l) * speed; wz = (tz / l) * speed;
    }
    const k = Math.min(1, T.world.agentAccel * dt);
    a.vel[0] += (wx - a.vel[0]) * k; a.vel[2] += (wz - a.vel[2]) * k;
    a.pos[0] += a.vel[0] * dt; a.pos[2] += a.vel[2] * dt;
    const up = sim.yard.perch?.(a) ?? null; // on something it climbs or swims in (trip/yard.js)
    keepOut(y.on ? sim.yard.unclimbed : sim.solids, a.pos, a.radius, { vel: a.vel, around: true }); sim.yard.fence?.(a.pos);
    y.hop = Math.max(0, y.hop - dt);
    const base = a.card.body.locomotion === 'fly' ? T.world.flyHeight * 0.6 + Math.max(0, up || 0) : up || 0;
    a.pos[1] += (base + Math.sin((y.hop / 0.45) * Math.PI) * 0.55 - a.pos[1]) * Math.min(1, 10 * dt);
    if (Math.hypot(a.vel[0], a.vel[2]) > 0.3) a.yaw = Math.atan2(a.vel[0], a.vel[2]);
    else if (d2(a.pos, p.pos) <= Y.noticeRange) a.yaw = Math.atan2(p.pos[0] - a.pos[0], p.pos[2] - a.pos[2]); // it looks at you
  }
}

/**
 * What the player is standing next to, nearest first: a creature that can be picked up, a
 * station, or a plot. Returns { kind: 'creature', agent } | { kind: 'station', station } |
 * { kind: 'plot', index } | null.
 */
export function nearby(db, home, sim) {
  if (!sim.yard) return null;
  const Y = db.home.yard, p = sim.player.pos;
  let best = null, bestD = Infinity;
  for (const a of sim.agents) {
    if (!a.yard || a.yard.kind !== 'stored' || a.state !== 'active') continue;
    const d = d2(a.pos, p) - a.radius;
    if (d <= Y.pickUpRange && d < bestD) { best = { kind: 'creature', agent: a }; bestD = d; }
  }
  if (best) return best;
  for (const s of Y.stations) {
    const d = d2(stationPos(s), p) - s.radius;
    if (d <= Y.interactRange && d < bestD) { best = { kind: 'station', station: s }; bestD = d; }
  }
  for (let i = 0; i < Math.min(home.plots.length, Y.plots.length); i++) {
    const d = d2(plotPos(db, i), p) - Y.plotRadius;
    if (d <= Y.interactRange && d < bestD) { best = { kind: 'plot', index: i }; bestD = d; }
  }
  return best;
}

/** The creature close enough to pet, if any. */
export function pettable(db, sim) {
  if (!sim.yard) return null;
  let best = null, bestD = db.home.yard.petRange;
  for (const a of sim.agents) {
    if (!a.yard || a.state !== 'active') continue;
    const d = d2(a.pos, sim.player.pos) - a.radius;
    if (d <= bestD) { best = a; bestD = d; }
  }
  return best;
}

/** Pick a roaming creature up into the sack: the same as packing one from storage. */
export function pickUp(db, home, sim, agent) {
  if (!sim.yard || !agent || !agent.yard || agent.yard.kind !== 'stored') return false;
  if (!packCreature(db, home, agent.variantId)) { sim.emit({ type: 'sack', kind: 'full', name: agent.card.name }); return false; }
  sim.agents = sim.agents.filter((a) => a !== agent);
  refreshYard(db, home, sim);
  sim.emit({ type: 'yard', kind: 'pickedUp', name: agent.card.name, pos: agent.pos.slice() });
  return true;
}

/** Let the top creature of the sack out into the yard: the same as unpacking it. */
export function letOut(db, home, sim) {
  if (!sim.yard || !home.loadout.length) return null;
  const variantId = home.loadout[0];
  unpackCreature(home, 0);
  const Y = db.home.yard, p = sim.player;
  const pos = [p.pos[0] + Math.sin(p.yaw) * 1.4, 0, p.pos[2] + Math.cos(p.yaw) * 1.4];
  const a = addResident(db, home, sim, { key: `stored:${variantId}`, kind: 'stored', variantId, spot: flat(Y.meadow.center), range: Y.meadow.radius }, pos);
  a.yard.follow = 2; a.yard.hop = 0.45;
  refreshYard(db, home, sim);
  sim.emit({ type: 'yard', kind: 'letOut', name: a.card.name, pos: pos.slice() });
  return a;
}

/** Pet the nearest creature: it hops, and keeps you company for a while. */
export function pet(db, sim) {
  const a = pettable(db, sim);
  if (!a) return null;
  a.yard.follow = db.home.yard.followSeconds;
  a.yard.hop = 0.45;
  sim.emit({ type: 'yard', kind: 'pet', id: a.id, name: a.card.name, pos: [a.pos[0], a.pos[1] + a.radius, a.pos[2]] });
  return a;
}
