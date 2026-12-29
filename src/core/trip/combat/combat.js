// Combat mode: B turns it on, and from then on the main button, Shift and C belong to the staff. Each type of staff
// fights in a way of its own (one file each). Everything else stays: the friends and their orders, the sack, the staff's
// own move on V. Numbers are in data/combat.json. The type decides what the walk still gets to see of the keys.

import { createMelee } from './melee.js';
import { createRanged } from './ranged.js';
import { createMovement } from './movement.js';
import { createCasting } from './casting.js';

const MAKE = { melee: createMelee, ranged: createRanged, movement: createMovement, casting: createCasting };
export const KEYS = ['strike', 'alt', 'guard'];

export function createCombat(sim, mode, F) {
  const B = sim.db.combat, p = sim.player, S = B.staff[mode.kit.staff] || null, T = S && B.type[S.type], held = {};
  const C = {
    on: false, def: S, rule: T, can: !!S && !!MAKE[S.type] && (B.onTrips || !!mode.arena), way: null,
    /** The keys of this staff, for the screen. */
    get keys() { return S?.keys || T?.keys || []; },
    get type() { return S?.type || null; },
    get eye() { return C.way?.eye || T.eye; },
    /** Does the body turn along with the look? */
    get aims() { return C.on && !!C.way.aims; },
    /** Into combat mode or out of it. */
    toggle(on = !C.on) { if (!C.can || on === C.on || mode.drone.flying) return C.on; C.on = on; if (on) { p.sneak = false; for (const k of KEYS) held[k] = true; } C.way.leave(); F.say('combat', { on, type: S.type }); return C.on; },
    /** One step, before the player moves. Takes what is pressed and gives back what is left of it for the walk. */
    step(dt, input) {
      if (!C.on) return input;
      const now = {}, first = {}; for (const k of KEYS) { now[k] = !!input[k]; first[k] = now[k] && !held[k]; held[k] = now[k]; }
      return C.way.step(dt, input, now, first) || input;
    },
    /** Somebody hits the player: what gets through. */
    harm: (amount, foe, from) => (C.on && C.way.harm ? C.way.harm(amount, foe, from) : amount),
  };
  if (C.can) C.way = MAKE[S.type](sim, mode, F, C);
  return C;
}

// ---- What the types share ---------------------------------------------------------------------------
export const flat = (a, b) => Math.hypot(a[0] - b[0], a[2] - b[2]);
export const turnOf = (a) => Math.atan2(Math.sin(a), Math.cos(a));
/** Can it be hit by the player at all? Somebody asleep can. */
export const open = (f) => !f.dead && !f.under && !f.turned;
/** Where the stick points in the world, or null. */
export function stickYaw(p, input) { const f = input.forward || 0, s = input.strafe || 0; return Math.hypot(f, s) < 0.2 ? null : p.yaw + Math.atan2(-s, f); }
