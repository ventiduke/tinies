// Combat mode: B turns it on, and from then on the main button, Shift and C belong to the staff. Each type of staff
// fights in a way of its own (one file each). Everything else stays: the friends and their orders, the sack, the staff's
// own move on V. It has to be earned, and it runs out (spirit.js). Numbers are in data/combat.json. The type decides what the walk still gets to see of the keys.

import { createMelee } from './melee.js';
import { createRanged } from './ranged.js';
import { createMovement } from './movement.js';
import { createCasting } from './casting.js';
import { createSpirit } from './spirit.js';

const MAKE = { melee: createMelee, ranged: createRanged, movement: createMovement, casting: createCasting };
export const KEYS = ['strike', 'alt', 'guard'];

/** What the keys do: with a staff that has no path yet, Shift does nothing where it belongs to the path. */
export const keysOf = (S, T, level) => { const all = S?.keys || T?.keys || []; return level > 1 || !S?.alt ? all : all.filter(([k]) => k !== 'Shift'); };

export function createCombat(sim, mode, F) {
  const B = sim.db.combat, p = sim.player, S = B.staff[mode.kit.staff] || null, T = S && B.type[S.type], held = {};
  const C = {
    on: false, turning: null, def: S, rule: T, can: !!S && !!MAKE[S.type] && (B.onTrips || !!mode.arena), way: null, spirit: null,
    /** The keys of this staff, for the screen. */
    get keys() { return keysOf(S, T, mode.kit.level || 1); },
    /** Has the staff gone a path? It gives Shift what it does, and spells their song. */
    get path() { return (mode.kit.level || 1) > 1; },
    get type() { return S?.type || null; },
    get eye() { return C.way?.eye || T.eye; },
    /** Does the body turn along with the look? */
    get aims() { return C.turning ? C.on : C.on && !!C.way.aims; },
    /** The player asks for it (B): only with a full spirit. Out of it at any time. */
    ask() { if (C.can && !C.on && !C.turning && !C.spirit.ready) { F.say('combatNot', { k: C.spirit.k }); return false; } return C.toggle(); },
    /** Into combat mode or out of it. It takes a moment (`turning`: { to, t, of }), unless `now`. `spent`: the spirit ran out, which is quicker. */
    toggle(on = !C.on, now = false, spent = false) {
      if (!C.can || on === C.on || mode.drone.flying || (C.turning && !now)) return C.on;
      C.on = on; if (on) { p.sneak = false; for (const k of KEYS) held[k] = true; } C.way.leave(); if (on) C.spirit.begin(); else C.spirit.stop(); C.turning = now ? null : { to: on, t: 0, of: on ? B.turn.in : spent ? B.turn.spent : B.turn.out }; if (C.turning) { p.dash = null; p.aiming = false; }
      F.say('combat', { on, way: S.type, item: S.id, now, spent }); return C.on;
    },
    /** While the player gets ready: nobody can hurt them, and near the end a wave of air pushes the small ones away. */
    turn(dt) {
      const T = C.turning, W = B.turn; T.t += dt; if (p.state !== 'active') { C.turning = null; return; } if (T.to) p.safe = Math.max(p.safe || 0, 0.1);
      if (T.to && !T.landed && T.t >= W.lands * T.of) { T.landed = true; for (const f of F.foes) { const d = flat(f.pos, p.pos) - f.radius; if (!open(f) || d > W.radius) continue; if (f.def.big) continue; f.stun = Math.max(f.stun || 0, W.stun); if (f.def.heavy || f.def.still) continue; const l = flat(f.pos, p.pos) || 1; for (const i of [0, 2]) f.vel[i] += ((f.pos[i] - p.pos[i]) / l) * W.push; } F.say('turnLands', { pos: p.pos.slice(), radius: W.radius, way: S.type, item: S.id }); }
      if (T.t >= T.of) { C.turning = null; F.say('turned', { on: T.to }); }
    },
    /** One step, before the player moves. Takes what is pressed and gives back what is left of it for the walk. */
    step(dt, input) {
      C.spirit.step(dt);
      if (C.turning) { C.turn(dt); for (const k of KEYS) held[k] = !!input[k]; return { yaw: input.yaw, pitch: input.pitch }; } if (!C.on) return input;
      const now = {}, first = {}; for (const k of KEYS) { now[k] = !!input[k]; first[k] = now[k] && !held[k]; held[k] = now[k]; }
      return C.way.step(dt, input, now, first) || input;
    },
    /** Somebody hits the player: what gets through. Who fights in the middle of them bears more (`bears` in the data). */
    harm: (amount, foe, from) => { if (!C.on) return amount; return (C.way.harm ? C.way.harm(amount, foe, from) : amount) * (T.bears ?? 1); },
  };
  if (C.can) C.way = MAKE[S.type](sim, mode, F, C); C.spirit = createSpirit(sim, mode, F, C);
  return C;
}

// ---- What the types share ---------------------------------------------------------------------------
export const flat = (a, b) => Math.hypot(a[0] - b[0], a[2] - b[2]);
export const turnOf = (a) => Math.atan2(Math.sin(a), Math.cos(a));
/** Can it be hit by the player at all? Somebody asleep can. */
export const open = (f) => !f.dead && !f.under && !f.turned;
/** Where the stick points in the world, or null. */
export function stickYaw(p, input) { const f = input.forward || 0, s = input.strafe || 0; return Math.hypot(f, s) < 0.2 ? null : p.yaw + Math.atan2(-s, f); }
