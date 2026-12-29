// Ranged: the staff is a bow, seen over the shoulder. Every foe has a weak spot that counts for much more. Hits charge
// what Shift does. One staff draws slowly and hits hard (`draw`), the other shoots as long as the button is held.
// Heights: arrows fly in the world, so a hill is in the way; everything else in the rules counts from the ground below.

import { flat, open } from './combat.js';
import { inside } from '../../solids.js';

const add = (a, b, k) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k], less = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], long = (v) => Math.hypot(...v), dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

export function createRanged(sim, mode, F, C) {
  const p = sim.player, S = C.def, T = C.rule, X = S.alt, B = sim.db.combat, base = sim.db.builds.staff[S.id].strike, A = () => mode.abilities;
  const land = (x, z) => (sim.ground ? sim.ground.heightAt(x, z) : 0);
  const R = { aims: true, draw: 0, full: false, cd: 0, charge: 0, needs: X.needs, alt: null, arrows: [], since: 9, sight: null, sway: 0, spray: false };

  /** How far somebody is off the ground right now. */
  const lift = (f) => (f.hop || 0) + (B.spots[f.kind]?.lift || 0) + (f.aloft ? (f.def.big ? T.aloft[1] : T.aloft[0]) : 0);
  /** The weak spot of a foe: { at, r, back }. In the world, or with its height above the ground. */
  R.spotOf = (f, above = false) => { const s = B.spots[f.kind] || B.spots.any, d = s.out * f.radius; return { at: [f.pos[0] + Math.sin(f.yaw) * d, (above ? 0 : land(f.pos[0], f.pos[2])) + lift(f) + s.up * f.size, f.pos[2] + Math.cos(f.yaw) * d], r: Math.max(T.spot, s.r * f.size), back: s.out < -0.3 }; };

  /** Who a straight line from a to b meets first: { k: how far along, f, crit }, or null. */
  function cross(a, b, met = null) {
    const d = less(b, a), L = long(d), hl = d[0] * d[0] + d[2] * d[2]; let best = null;
    for (const f of F.foes) {
      if (!open(f) || f.far || met?.has(f)) continue; const r = f.radius + T.thick, fx = f.pos[0] - a[0], fz = f.pos[2] - a[2]; let k = hl > 1e-9 ? Math.max(0, Math.min(1, (fx * d[0] + fz * d[2]) / hl)) : 0;
      const side = Math.hypot(fx - d[0] * k, fz - d[2] * k), s = R.spotOf(f); if (side > Math.max(r, s.r + Math.abs(f.radius)) + 0.2) continue;
      const v = less(s.at, a), q = Math.max(0, Math.min(1, dot(v, d) / (L * L || 1))), near = long(less(add(a, d, q), s.at)), seen = !s.back || (d[0] * Math.sin(f.yaw) + d[2] * Math.cos(f.yaw)) / (L || 1) > 0.25;
      const crit = near < s.r && seen; let hit = crit;
      if (side < r) { const y0 = land(f.pos[0], f.pos[2]) + lift(f) - 0.1, y1 = y0 + f.size + 0.2, kin = Math.max(0, k - Math.sqrt(Math.max(0, r * r - side * side)) / Math.sqrt(hl || 1)); for (const u of [k, kin]) { const y = a[1] + d[1] * u; if (y > y0 && y < y1) { hit = true; k = u; } } }
      if (crit) k = q; if (hit && (!best || k < best.k)) best = { k, f, crit };
    }
    return best;
  }
  /** Where the camera looks: the point under the reticle, and who is there. */
  R.look = (far = T.far) => {
    const E = C.eye, dir = sim.aimDirection(), from = [p.pos[0] - Math.cos(p.yaw) * E.side, land(p.pos[0], p.pos[2]) + p.pos[1] + E.height, p.pos[2] + Math.sin(p.yaw) * E.side], who = cross(from, add(from, dir, far)); let d = who ? who.k * far : far;
    for (let t = 1; t < d; t += 0.6) { const q = add(from, dir, t), g = land(q[0], q[2]); if (q[1] < g || inside(sim.solids, [q[0], q[1] - g, q[2]])) { d = t; break; } }
    return { at: add(from, dir, d), f: who && d === who.k * far ? who.f : null, crit: !!who?.crit && d === who.k * far };
  };

  /** One arrow leaves, towards whatever is under the reticle. */
  function loose(def, power, wide = 0) {
    const to = R.look().at, x = -Math.cos(p.yaw), z = Math.sin(p.yaw), from = [p.pos[0] + x * 0.22 + Math.sin(p.yaw) * 0.45, land(p.pos[0], p.pos[2]) + p.pos[1] + T.hand, p.pos[2] + z * 0.22 + Math.cos(p.yaw) * 0.45], v = less(to, from), d = Math.max(1.2, long(v)), t = d / def.speed;
    const vel = [(v[0] / d) * def.speed, (v[1] / d) * def.speed + 0.5 * def.drop * t, (v[2] / d) * def.speed]; if (wide) { const w = sim.rng.next() * Math.PI * 2, k = Math.sqrt(sim.rng.next()) * wide * def.speed, side = Math.cos(w) * k; vel[0] += x * side; vel[1] += Math.sin(w) * k; vel[2] += z * side; } // anywhere in the ring that the screen shows
    R.arrows.push({ id: sim.nextId++, pos: from, vel, g: def.drop, left: def.reach ? def.reach / def.speed : 1.6, power, boom: def.boom || 0, pierce: def.pierce || 1, met: new Set(), look: def.look || S.id, from: from.slice() }); F.sinceAttack = 0; R.since = 0; mode.sneak?.reveal();
  }

  function strike(a, f, crit, share = 1) {
    if (crit) C.spirit.gain('crit', a.power / S.bow.power > 1 ? 1 : a.power);
    const it = A().staff.strike, status = it.stone ? A().last?.status || null : it.status || null, from = [a.from[0], 0, a.from[2]], hit = { from, status, gain: a.gain ?? (it.gain || 0) * Math.min(1, a.power * share), smash: !!it.stone && !status, knock: (it.knock || 0) * a.power * share, harvest: it.harvest || 1, who: it.name, crit };
    let much = it.damage * A().mine() * a.power * share; if (crit) much *= T.crit / Math.max(0.2, F.openTo(f)); // a weak spot has no armour
    F.hurtFoe(f, much, hit); F.onStruck?.(f, it, hit);
    if (!R.alt && C.path) { const was = R.charge; R.charge = Math.min(R.needs, was + (crit ? T.gain.crit : T.gain.hit) * share); if (was < R.needs && R.charge >= R.needs) F.say('altReady', { pos: p.pos.slice(), item: S.id }); }
  }
  const above = (q) => [q[0], Math.max(0, q[1] - land(q[0], q[2])), q[2]];
  function burst(a, at, but = null) { const r = a.boom, q = above(at); F.say('arrowBurst', { pos: q, radius: r, look: a.look }); for (const f of F.foes.slice()) if (open(f) && f !== but && flat(f.pos, at) - f.radius < r && Math.abs(q[1] - lift(f) - f.size / 2) < r + f.size) strike(a, f, false, T.splash); }

  function fly(dt) {
    for (const a of R.arrows) {
      a.left -= dt; a.vel[1] -= a.g * dt; const b = add(a.pos, a.vel, dt); let from = a.pos, who;
      while ((who = cross(from, b, a.met))) {
        const at = add(from, less(b, from), who.k); a.met.add(who.f); from = at; F.say('arrowHit', { pos: above(at), crit: who.crit, id: who.f.id, look: a.look, dir: a.vel.slice() }); strike(a, who.f, who.crit);
        const splash = a.boom || (A().staff.strike.radius > (base.radius || 0) ? A().staff.strike.radius : 0); if (splash) burst({ ...a, boom: splash }, at, who.f);
        if (a.met.size >= a.pierce) { a.dead = true; a.pos = at; break; }
      }
      if (a.dead) continue; const g = land(b[0], b[2]);
      if (b[1] < g || inside(sim.solids, [b[0], b[1] - g, b[2]])) { a.dead = true; F.say('arrowStop', { pos: above(b), look: a.look, dir: a.vel.slice() }); if (a.boom) burst(a, b); } else if (a.left <= 0) a.dead = true;
      a.pos = b;
    }
    R.arrows = R.arrows.filter((a) => !a.dead);
  }

  /** The stream of flame: everybody in a short cone ahead, unless something stands between. */
  function burn() {
    const hand = [p.pos[0], land(p.pos[0], p.pos[2]) + p.pos[1] + T.hand, p.pos[2]], to = less(R.look(X.range + C.eye.back).at, hand), n = long(to) || 1; let hits = 0;
    for (const f of F.foes.slice()) {
      if (!open(f) || f.far) continue; const v = less([f.pos[0], land(f.pos[0], f.pos[2]) + lift(f) + Math.min(f.size * 0.5, 1.2), f.pos[2]], hand), d = long(v) || 1, gap = d - f.radius; if (gap > X.range || (gap > 0.5 && Math.acos(Math.max(-1, Math.min(1, dot(v, to) / (d * n)))) > X.arc + Math.atan(f.radius / d))) continue;
      let shut = false; for (let t = 0.6; t < gap && !shut; t += 0.4) { const q = add(hand, v, t / d); shut = inside(sim.solids, [q[0], q[1] - land(q[0], q[2]), q[2]]); } if (shut) continue;
      hits += 1; strike({ from: hand, power: X.power, gain: X.gain }, f, false);
    }
    F.sinceAttack = 0; mode.sneak?.reveal(); F.say('flaming', { item: S.id, hits, pos: p.pos.slice() });
  }

  function setAlt(on) {
    if (on) { R.alt = { left: X.seconds, shots: X.shots || Infinity }; R.charge = 0; R.draw = 0; R.cd = 0.12; } else { const rest = R.alt && (X.shots ? R.alt.shots / X.shots : X.range ? Math.max(0, R.alt.left) / X.seconds : 0); if (rest) R.charge = Math.floor(R.needs * 0.5 * rest); R.spray = false; R.alt = null; R.draw = 0; R.cd = 0.25; }
    F.say('alt', { on: !!on, item: S.id, id: X.id, pos: p.pos.slice() });
  }

  Object.defineProperties(R, {
    /** What the screen shows of Shift: how full, whether it can be used, whether it goes on. */
    meter: { get: () => (!C.path ? null : { k: R.alt ? (X.shots ? R.alt.shots / X.shots : R.alt.left / X.seconds) : R.charge / R.needs, runs: !!R.alt, ready: !R.alt && R.charge >= R.needs, name: R.alt && X.shots ? `${X.name}, ${R.alt.shots} left` : X.name }) },
    /** Drawing the slow bow, the look comes closer. */
    eye: { get: () => (R.alt && X.eye) || (R.draw && S.bow.draw ? { ...T.eye, fov: T.eye.fov - T.closer * Math.min(1, R.draw / S.bow.draw) } : T.eye) },
    /** How far the slow bow is drawn, or null: for the screen. */
    drawn: { get: () => (S.bow.draw && !R.alt ? Math.min(1, R.draw / S.bow.draw) : null) },
    /** How far the bow is drawn, 0 to 1. */
    /** How far off a shot may go, as an angle: the ring round the reticle. 0 for a bow that does not mind. */
    spread: { get: () => (S.bow.sway && !R.alt ? S.bow.wide * (R.wide || 0) + S.bow.sway.wide * R.sway : 0) },
    pull: { get: () => (R.alt?.shots < Infinity ? 1 : S.bow.draw ? Math.min(1, R.draw / S.bow.draw) : R.since < 1 ? 0.65 : 0.3) },
  });
  return Object.assign(R, {
    busy: () => !!R.alt,
    leave() { if (R.alt) setAlt(false); R.draw = 0; R.sway = 0; R.spray = false; p.pace = null; p.aiming = false; },
    step(dt, input, now, first) {
      fly(dt); R.since += dt; R.cd = Math.max(0, R.cd - dt); if (p.state !== 'active') { R.leave(); return input; }
      p.aiming = true; const D = S.bow, it = A().staff.strike, pace = it.every / base.every, able = !(p.rt.stun > 0) && !(p.dash?.kind === 'dodge');
      if (first.alt) { if (!C.path) F.say('altNot', { why: 'path' }); else if (R.alt) setAlt(false); else if (R.charge >= R.needs) setAlt(true); else F.say('altNot', { left: R.needs - R.charge }); }
      const W = D.sway; if (W) { const to = p.onGround ? Math.min(1, Math.hypot(p.vel[0], p.vel[2]) / 3.5) : 1; R.sway += (to - R.sway) * Math.min(1, dt * (to > R.sway ? W.grow : W.calm)); }
      R.spray = !!R.alt && !!X.range && now.strike && able;
      if (R.alt && ((!X.range || R.spray ? (R.alt.left -= dt) : 1) <= 0 || R.alt.shots <= 0)) setAlt(false);
      if (R.alt && X.range) { if (R.spray && R.cd <= 0) { burn(); R.cd = X.every; } } else if (R.alt && able) { // what Shift did
        if (R.cd <= 0 && (X.shots ? first.strike : now.strike)) { for (let i = 0; i < (X.at_once || 1); i++) loose(X, X.power, i ? X.wide : X.wide * 0.3 || 0); R.cd = X.every; R.alt.shots -= 1; F.say('loose', { item: S.id, power: X.power, alt: true, pos: p.pos.slice() }); }
      } else if (D.draw) { // slow and strong: hold to draw, let go
        if (now.strike && able && R.cd <= 0) { if (!R.draw) F.say('drawn', { item: S.id }); R.draw += dt * F.quick / pace; if (!R.full && R.draw >= D.draw) { R.full = true; F.say('drawnFull', { item: S.id, pos: p.pos.slice() }); } } else if (R.draw > 0) {
          const k = Math.min(1, R.draw / D.draw); if (able) { const power = D.least + (D.power - D.least) * k * k; loose({ ...D, speed: D.speed * (0.55 + 0.45 * k), drop: D.drop * (2 - k), look: k >= 1 ? 'full' : null }, power); F.say('loose', { item: S.id, power, full: k >= 1, pos: p.pos.slice() }); }
          R.draw = 0; R.cd = D.every * pace;
        }
      } else if (now.strike && able && R.cd <= 0) { R.wide = Math.min(1, (R.wide || 0) + 0.12); loose({ ...D, speed: D.speed * (it.range / base.range) ** 0.5 }, D.power, R.spread); R.cd = (D.every * pace) / F.quick; F.say('loose', { item: S.id, power: D.power, pos: p.pos.slice() }); }
      if (!R.draw) R.full = false; if (!now.strike) R.wide = Math.max(0, (R.wide || 0) - dt * 2);
      R.sight = R.alt && X.range ? R.look(X.range + T.eye.back) : R.look(D.reach ? D.reach + T.eye.back : T.far); p.pace = R.alt && X.pace ? X.pace : R.alt?.shots < Infinity ? T.pace.alt : D.draw && R.draw > 0 ? T.pace.draw : T.pace.free;
      return { ...input, sprint: false, dodge: now.guard };
    },
    pose: () => (R.alt && X.range ? { draws: true } : { bow: { pull: R.pull, since: R.since, charges: R.drawn > 0, full: R.full, first: !!(R.alt && X.eye) } }),
  });
}
