// The drone, and what the player knows of the wild. For a minute or so the player sees through a small
// flying eye and tags what lies ahead, while their body stands still and can be hit. Only what
// was seen on foot or tagged gets a marker, and it keeps it for the rest of the trip.
// Numbers are in data/trip.json ("drone"). Nothing here uses the game's chance, so it cannot shift a trip.

import { keepOut } from '../solids.js';
import { clearView } from './ground.js';

const d2 = (a, b) => Math.hypot(a[0] - b[0], a[2] - b[2]), clamp = (x, lo, hi) => Math.min(hi, Math.max(lo, x));

/** Is there nothing solid between two points, and no hill? */
export const inSight = (solids, from, to, ground = null) => clearView(ground, solids, from, to);

/** `mode` is the trip, with its sites and its field. */
export function createDrone(sim, mode, more = { flight: 1, charge: 1 }) {
  const T = sim.db.trip, R = T.drone, F = mode.field, ring = [T.ring.at[0], 1, T.ring.at[1]];
  const drone = { flying: false, pos: null, vel: [0, 0, 0], yaw: 0, pitch: 0, left: 0, wait: 0, waits: 1, health: 0, ringKnown: false };
  const up = (pos) => (sim.ground ? sim.ground.heightAt(pos[0], pos[2]) : 0);
  const health = () => sim.player.rt.hp + (sim.player.rt.shield || 0);

  // What a trip starts with: on the very first one the way to the nearest nest, later only what the map room marks.
  for (const s of mode.sites) s.known = !!mode.kit.first && R.first.includes(s.id); // a nest met later starts out unknown
  const near = (s) => d2(s.nest.pos, sim.player.pos); for (const s of mode.sites.slice().sort((a, b) => near(a) - near(b)).slice(0, mode.kit.marks || 0)) s.known = true;

  /** How long it flies, in seconds. */
  drone.most = () => R.seconds * (drone.longer || 1) * more.flight;
  /** Where the player sees from. */
  drone.eyes = () => (drone.flying ? drone : sim.player);
  /** How good the picture is, from 1 to 0 at the end of its reach. */
  drone.signal = () => (drone.flying ? clamp((R.range - d2(drone.pos, sim.player.pos)) / (R.range - R.fuzzy), 0, 1) : 1);
  drone.ready = () => { const p = sim.player; return !drone.flying && drone.wait <= 0 && p.state === 'active' && p.onGround && !F.twirl; };

  drone.launch = () => {
    if (!drone.ready()) return false;
    const p = sim.player;
    Object.assign(drone, { flying: true, pos: [p.pos[0], p.pos[1] + R.start, p.pos[2]], vel: [0, 0, 0], yaw: p.yaw, pitch: R.pitch, left: drone.most(), health: health(), from: up(p.pos) });
    F.say('droneUp'); return true;
  };
  /** `why`: 'called', 'empty', 'hit', or 'over' when the trip ends. A short flight charges faster. */
  drone.back = (why = 'called') => {
    if (!drone.flying) return false;
    drone.flying = false; drone.pos = null;
    drone.wait = drone.waits = R.charge * more.charge * clamp(1 - drone.left / drone.most(), R.least, 1);
    F.say('droneBack', { why }); return true;
  };

  /** Everything that can be tagged, as { what, of, at, size, tagged }. */
  function things() {
    const list = [];
    for (const s of mode.sites) if (!s.nest.dead && mode.wilds.awake(s)) list.push({ what: 'nest', of: s, at: [s.nest.pos[0], s.nest.size * 0.6, s.nest.pos[2]], size: s.nest.radius, tagged: s.known });
    for (const f of F.foes) if (!f.dead && f.kind !== 'nest' && f.size >= 1) list.push({ what: 'foe', of: f, at: [f.pos[0], f.size * 0.5, f.pos[2]], size: f.radius, tagged: !!f.tagged });
    for (const f of F.finds) if (!f.taken) list.push({ what: 'find', of: f, at: [f.pos[0], 0.4, f.pos[2]], size: 0.5, tagged: !!f.tagged });
    for (const c of mode.hunt?.chests || []) if (!c.open) list.push({ what: 'chest', of: c, at: [c.pos[0], 0.6, c.pos[2]], size: 0.8, tagged: !!c.known });
    for (const g of mode.wilds.gates) if (!g.awake) list.push({ what: 'gate', of: g, at: [g.pos[0], 1.8, g.pos[2]], size: 1.8, tagged: g.known });
    if (mode.ringOpen) list.push({ what: 'ring', of: T.ring, at: ring, size: T.ring.radius * 0.6, tagged: drone.ringKnown });
    return list;
  }
  /** What is in the middle of the picture. New things come before tagged ones, and a nest before its guards. */
  drone.look = () => {
    if (!drone.flying) return null;
    const cp = Math.cos(drone.pitch), aim = [Math.sin(drone.yaw) * cp, Math.sin(drone.pitch), Math.cos(drone.yaw) * cp]; let best = null, least = R.cone;
    for (const t of things()) {
      const v = t.at.map((a, i) => a - drone.pos[i]); v[1] += up(t.at) - up(drone.pos); const d = Math.hypot(...v); if (d > R.sees || d < 0.1) continue;
      const off = Math.acos(clamp((v[0] * aim[0] + v[1] * aim[1] + v[2] * aim[2]) / d, -1, 1)) - Math.atan2(t.size, d); if (off >= R.cone) continue;
      const score = off + (t.tagged ? R.cone : 0) - (t.what === 'nest' ? R.cone : 0);
      if (score < least && inSight(sim.solids, drone.pos, t.at, sim.ground)) { least = score; best = t; }
    }
    return best;
  };
  drone.tag = () => {
    const t = drone.look(); if (!t || t.tagged) return null;
    if (t.what === 'nest' || t.what === 'chest') t.of.known = true; else if (t.what === 'gate') t.of.known = true; else if (t.what === 'ring') drone.ringKnown = true; else t.of.tagged = true;
    F.say('tagged', { kind: t.what, pos: [t.at[0], 0, t.at[2]], radius: t.size + 0.6, species: t.what === 'nest' ? t.of.captive?.speciesId ?? null : null, foe: t.what === 'foe' ? t.of.kind : null, id: t.what === 'find' ? t.of.id : null });
    return t;
  };

  /** On foot: a nest or the woken ring that comes into view is known from then on, and one close by in any case. */
  function seeOnFoot() {
    const p = sim.player, W = R.onFoot, eye = [p.pos[0], p.pos[1] + 1.8, p.pos[2]];
    const sees = (at) => { const dx = at[0] - p.pos[0], dz = at[2] - p.pos[2], d = Math.hypot(dx, dz); return d < W.near || (d < W.far && (dx * Math.sin(p.yaw) + dz * Math.cos(p.yaw)) / d > W.ahead && inSight(sim.solids, eye, at, sim.ground)); };
    for (const s of mode.sites) if (!s.known && sees([s.nest.pos[0], s.nest.size, s.nest.pos[2]])) s.known = true;
    for (const g of mode.wilds.gates) if (!g.known && sees([g.pos[0], 2, g.pos[2]])) { g.known = true; F.say('oldGate', { pos: g.pos }); }
    if (mode.ringOpen && !drone.ringKnown && sees(ring)) drone.ringKnown = true;
  }

  /** After everything else has moved, so that a blow in this step already counts. `input` steers it. */
  drone.step = (dt, input = {}) => {
    if (!drone.flying) { drone.wait = Math.max(0, drone.wait - dt); seeOnFoot(); return; }
    if (health() < drone.health - 1e-6) { drone.back('hit'); return; }
    drone.health = health();
    if ((drone.left -= dt) <= 0) { drone.left = 0; drone.back('empty'); return; }
    if (input.yaw != null) drone.yaw = input.yaw;
    if (input.pitch != null) drone.pitch = clamp(input.pitch, R.lowest, R.highest);
    // It flies to where it looks. Jump lifts it straight up, and whoever sprints with it gets there sooner.
    const sy = Math.sin(drone.yaw), cy = Math.cos(drone.yaw), f = input.forward || 0, s = input.strafe || 0, cp = Math.cos(drone.pitch);
    const speed = R.speed * (input.sprint ? R.fast : 1), want = [sy * cp * f - cy * s, Math.sin(drone.pitch) * f + (input.jump ? 1 : 0), cy * cp * f + sy * s], l = Math.max(1, Math.hypot(...want)), k = 1 - Math.exp(-R.ease * dt), was = up(drone.pos);
    for (let i = 0; i < 3; i++) { drone.vel[i] += ((want[i] / l) * speed - drone.vel[i]) * k; drone.pos[i] += drone.vel[i] * dt; }
    // It keeps its height while the land goes up and down below it, and never flies much higher than where it started.
    const now = up(drone.pos); drone.pos[1] = Math.max(R.height[0], Math.min(drone.pos[1] + was - now, Math.max(R.height[1] + drone.from - now, R.height[0])));
    keepOut(sim.solids, drone.pos, 0.5, { vel: drone.vel });
    // The end of its reach.
    const p = sim.player.pos, d = d2(drone.pos, p);
    if (d > R.range) for (const i of [0, 2]) drone.pos[i] = p[i] + ((drone.pos[i] - p[i]) / d) * R.range;
  };
  return drone;
}
