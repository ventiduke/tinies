// Signature moves: the big, slow, readable thing each creature does when it lands, and again every
// few seconds while it fights. A species names one of five shapes in its data; what it does to a
// target (damage, status, type) always comes from its card. No species is named here.
//
//   burst  a ring around itself, which can leave a patch of its status on the ground
//   dash   a straight run through whatever is in the way, which can leave a trail
//   hop    a leap that lands hard
//   flit   darts from one target to the next
//   latch  jumps on one target and keeps biting
//
// Every move has a wind-up. It aims when the wind-up starts, so there is time to step aside.

import { makeHit, canAct } from './combat.js';
import { empowerHit } from './energy.js';

const d2 = (a, b) => Math.hypot(a[0] - b[0], a[2] - b[2]);

/** `api` is what the simulation lends to moves: { emit, hostile, targetable, alive, center, applyHit, unitsFraction, knock }. */
export function createMoves(sim, api) {
  const { emit, hostile, targetable, alive, center, applyHit, unitsFraction, knock } = api;
  const foes = (a) => sim.bodies().filter((b) => hostile(a, b) && targetable(a, b));
  const gap = (a, b) => d2(a.pos, b.pos) - a.radius - b.radius;
  const nearest = (a, list) => list.reduce((best, b) => (!best || gap(a, b) < gap(a, best) ? b : best), null);

  /** Damage and status of one touch of a move. Each target gets a hit of its own. */
  function strike(a, b, def, kind) {
    const hit = makeHit(sim.db, a.card, { kind, damageScale: def.power * unitsFraction(a) * (a.warm || 1), sourceId: a.id, full: !!def.full });
    hit.label = def.name;
    hit.statusGain = sim.db.tuning.combat.moveStatusGain * (a.warm || 1);
    if (a.move.charged === undefined) { empowerHit(sim.db, a.rt, hit); a.move.charged = !!hit.charged; } // a full bar goes into the first touch
    const res = applyHit(b, hit, a);
    if (!res || res.evaded) return;
    if (def.stun) b.rt.stun = Math.max(b.rt.stun, def.stun);
    if (def.knockback) knock(b, a.pos, def.knockback);
  }
  const patch = (a, pos, def) => {
    const statusId = a.card.hitStatus;
    if (def.patch && statusId) sim.addZone({ statusId, pos, radius: def.patch.radius, ttl: def.patch.seconds, strength: 1, ownerSpecies: a.speciesId, side: a.faction });
  };
  function blast(a, def, kind) {
    a.lastAttack = sim.time;
    emit({ type: 'move', phase: 'go', id: a.id, kind: def.kind, name: def.name, pos: a.pos.slice(), radius: def.radius, statusId: a.card.hitStatus || null });
    for (const b of foes(a)) if (d2(a.pos, b.pos) - b.radius <= def.radius) strike(a, b, def, kind);
    patch(a, a.pos, def);
  }
  function end(a) {
    a.moveCd = a.card.move.cooldown;
    a.move = null; a.vel = [0, 0, 0]; a.driveTimer = 0; a.warm = 1; // only the entrance is warm
    a.attackCd = Math.max(a.attackCd, 0.35);
  }

  /** Start the wind-up. Without a target only a burst goes off: that is how you lay a patch on purpose. */
  function begin(a, target = null) {
    const def = a.card.move;
    if (!def || a.move || (!target && def.kind !== 'burst')) return false;
    let aim = target ? [target.pos[0], 0, target.pos[2]] : a.pos.slice();
    const dx = aim[0] - a.pos[0], dz = aim[2] - a.pos[2], l = Math.hypot(dx, dz);
    const dir = l > 1e-6 ? [dx / l, 0, dz / l] : [Math.sin(a.yaw), 0, Math.cos(a.yaw)];
    if (def.kind === 'dash') aim = [a.pos[0] + dir[0] * def.distance, 0, a.pos[2] + dir[2] * def.distance];
    a.move = { def, phase: 'windup', t: def.windup, total: def.windup, target, aim, dir, hit: new Set(), left: def.hits || 0 };
    a.windup = null; a.burrowed = false; a.vel = [0, 0, 0];
    if (l > 1e-6) a.yaw = Math.atan2(dx, dz);
    emit({ type: 'move', phase: 'windup', id: a.id, kind: def.kind, name: def.name, pos: a.pos.slice(), aim: aim.slice(), seconds: def.windup, radius: def.radius || a.radius + (def.width || 0), statusId: a.card.hitStatus || null });
    return true;
  }

  /** Is there something in range to use it on? */
  function wants(a) {
    const def = a.card.move;
    if (!def || a.move || a.windup || a.moveCd > 0 || !canAct(a.rt)) return null;
    const b = a.drive === 'attack' ? a.driveTarget : null;
    return b && alive(b) && gap(a, b) <= def.range ? b : null;
  }

  const travel = (a, to, k) => { for (const i of [0, 2]) a.pos[i] += (to[i] - a.pos[i]) * k; };

  /** Advance a move. While one runs it alone controls the creature. */
  function step(a, dt) {
    const m = a.move, def = m.def;
    const airborne = def.kind === 'hop' && m.phase === 'go';
    if (!canAct(a.rt) && !airborne) { emit({ type: 'move', phase: 'broken', id: a.id, kind: def.kind, name: def.name, pos: a.pos.slice() }); end(a); return; }
    m.t -= dt;
    if (m.phase === 'windup') {
      if (m.t > 0) return;
      m.phase = 'go'; m.time = 0; a.lastAttack = sim.time;
      if (def.kind === 'burst') { blast(a, def, 'pulse'); end(a); return; }
      emit({ type: 'move', phase: 'go', id: a.id, kind: def.kind, name: def.name, pos: a.pos.slice(), aim: m.aim.slice(), radius: def.radius || 0, statusId: a.card.hitStatus || null });
      if (def.kind === 'dash') { m.t = def.distance / def.speed; m.trail = 0; }
      if (def.kind === 'hop') { m.t = m.total = def.air; m.from = a.pos.slice(); }
      if (def.kind === 'flit') m.t = 0;
      if (def.kind === 'latch') {
        if (!alive(m.target) || gap(a, m.target) > def.range) { end(a); return; } // it got away
        m.t = def.seconds; m.bite = 0;
      }
      return;
    }
    if (def.kind === 'dash') {
      a.vel = [m.dir[0] * def.speed, 0, m.dir[2] * def.speed];
      a.pos[0] += a.vel[0] * dt; a.pos[2] += a.vel[2] * dt;
      a.yaw = Math.atan2(m.dir[0], m.dir[2]);
      for (const b of foes(a)) if (!m.hit.has(b) && gap(a, b) <= def.width) { m.hit.add(b); strike(a, b, def, 'melee'); }
      m.trail += def.speed * dt;
      if (def.patch && m.trail >= def.patch.radius * 1.3) { m.trail = 0; patch(a, a.pos, def); }
      if (m.t <= 0) end(a);
    } else if (def.kind === 'hop') {
      const k = Math.min(1, 1 - m.t / m.total);
      a.pos[0] = m.from[0] + (m.aim[0] - m.from[0]) * k; a.pos[2] = m.from[2] + (m.aim[2] - m.from[2]) * k;
      a.pos[1] = Math.sin(k * Math.PI) * def.height;
      if (k < 1) return;
      a.pos[1] = 0;
      blast(a, def, 'impact'); end(a);
    } else if (def.kind === 'flit') {
      if (m.t <= 0) {
        if (m.next) { if (alive(m.next) && gap(a, m.next) < 1) { m.hit.add(m.next); a.lastAttack = sim.time; strike(a, m.next, def, 'melee'); } m.next = null; }
        if (m.left <= 0) { end(a); return; }
        const near = foes(a).filter((b) => gap(a, b) <= def.range);
        m.next = nearest(a, near.filter((b) => !m.hit.has(b))) || nearest(a, near); // a new one if there is one
        if (!m.next) { end(a); return; }
        m.left -= 1; m.t = m.total = def.every;
      }
      if (!m.next) return;
      const to = center(m.next), k = Math.min(1, dt / Math.max(dt, m.t));
      a.yaw = Math.atan2(to[0] - a.pos[0], to[2] - a.pos[2]);
      travel(a, to, k); a.pos[1] += (Math.max(0.2, to[1] - a.radius) - a.pos[1]) * k;
    } else if (def.kind === 'latch') {
      const b = m.target;
      if (!alive(b) || m.t <= 0) { end(a); return; }
      const away = [a.pos[0] - b.pos[0], 0, a.pos[2] - b.pos[2]], l = Math.hypot(away[0], away[2]) || 1, r = b.radius + a.radius * 0.4;
      travel(a, [b.pos[0] + (away[0] / l) * r, 0, b.pos[2] + (away[2] / l) * r], Math.min(1, 14 * dt));
      a.yaw = Math.atan2(b.pos[0] - a.pos[0], b.pos[2] - a.pos[2]);
      m.bite -= dt;
      if (m.bite <= 0) { m.bite = def.every; a.lastAttack = sim.time; strike(a, b, def, 'melee'); }
    }
  }
  /** Something stood in the way of a dash. A heavy charge leaves the creature dazed (`crash` seconds). */
  function crash(a) {
    const { crash: seconds = 0, name } = a.move.def;
    if (seconds) a.rt.stun = Math.max(a.rt.stun, seconds);
    emit({ type: 'crash', id: a.id, name, dazed: seconds > 0, pos: a.pos.slice(), radius: a.radius });
    end(a);
  }
  return { begin, step, wants, crash };
}
