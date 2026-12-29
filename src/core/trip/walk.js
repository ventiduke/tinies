// How the player moves on a trip and at home. Speed builds up and runs out, the walk bends instead of
// snapping round, and a jump pressed a moment too early or too late still counts. Everybody can dodge.
// Each staff brings a move of its own as well: a rush, a second jump, a blink or a glide.
// Numbers are in data/trip.json, "walk" and "staffs". The test modes keep the plain walk of sim.js.
//
// On the player (`p`): `dash` { t, total, dir, speed, kind } while one is under way, `safe` seconds in which nothing
// hits, `drift` { grip, fall, jump } for whoever floats (combat mode, casting), `dodgeCd`, `gift` { id, left, wait, used } the staff's move, `gliding`, `sliding`.

import { goingAt, heldBySlope } from './ground.js';
import { floorUnder, keepOut, inside } from '../solids.js';

const turnOf = (a) => Math.atan2(Math.sin(a), Math.cos(a)), clamp = (k, a, b) => Math.max(a, Math.min(b, k));

/** Which staff's move the player has here: the one carried on a trip, or the chosen one at home. */
export const staffOf = (sim) => sim.mode?.kit?.staff || sim.yard?.camp?.staff || null;
/** The numbers of the staff's move, or null. */
export const giftOf = (sim) => sim.db.trip.staffOf[staffOf(sim)]?.move || null;

/** One step. `slow` is what statuses leave of the speed, `slides`: on oil. */
export function stepWalk(sim, p, dt, input, { slow = 1, slides = false } = {}) {
  const db = sim.db, P = db.tuning.player, W = db.trip.walk, land = sim.ground, C = land && db.lands.relief, say = (what, more = {}) => sim.emit({ type: 'walk', what, pos: p.pos.slice(), ...more });
  p.face ??= p.yaw; p.hold = Math.max(0, (p.hold || 0) - dt); p.safe = Math.max(0, (p.safe || 0) - dt); p.dodgeCd = Math.max(0, (p.dodgeCd || 0) - dt);
  const able = slow > 0;

  // ---- Where the player wants to go, seen from the camera --------------------------------------------
  const fx = Math.sin(p.yaw), fz = Math.cos(p.yaw); let mx = fx * (input.forward || 0) - fz * (input.strafe || 0), mz = fz * (input.forward || 0) + fx * (input.strafe || 0), ml = Math.hypot(mx, mz);
  if (ml > 0.001) { mx /= ml; mz /= ml; } ml = Math.min(1, ml); if (ml < 0.08) ml = 0;
  const want = ml ? Math.atan2(mx, mz) : null;

  // ---- Presses: each counts once, and a jump is remembered for a moment ------------------------------
  const down = (key) => { const on = !!input[key], first = on && !p.keys?.[key]; (p.keys ||= {})[key] = on; return first; };
  const jumped = down('jump'), dodged = down('dodge'), gifted = down('gift');
  p.early = jumped ? W.jump.early : Math.max(0, (p.early || 0) - dt); p.late = p.onGround ? W.jump.late : Math.max(0, (p.late || 0) - dt);

  // ---- The staff's move ------------------------------------------------------------------------------
  const G = giftOf(sim); if (p.gift?.id !== (G?.id ?? null)) p.gift = { id: G?.id ?? null, left: G?.times || 0, wait: 0, used: false };
  const g = p.gift; if (G) { if (p.onGround && !p.dash) g.used = false; if (g.left < G.times && (g.wait -= dt) <= 0) { g.left += 1; g.wait = G.every; } }
  const inAir = !p.onGround && p.late <= 0;
  if (G && able && !p.sliding && (gifted || (jumped && inAir)) && !(p.dash && p.dash.kind !== 'dodge') && g.left > 0 && !(G.oncePerJump && g.used)) {
    const dir = want ?? (p.aiming ? p.yaw : p.face);
    if (use(sim, p, G, dir, input)) { g.left -= 1; if (g.left === G.times - 1) g.wait = G.every; g.used = true; p.early = 0; say('gift', { id: G.id, to: p.pos.slice(), from: p.was || p.pos.slice(), yaw: dir }); p.was = null; } else say('noGift', { id: G.id });
  }

  // ---- A dodge: short, quick, and for a moment nothing hits ------------------------------------------
  if (dodged && able && !p.dash && p.dodgeCd <= 0 && (p.onGround || p.late > 0)) {
    const back = want == null && sim.focus, dir = want ?? (back ? p.yaw + Math.PI : p.face), D = W.dodge;
    p.dash = { kind: 'dodge', t: 0, total: D.seconds, dir, speed: D.way / D.seconds, keep: back }; p.safe = Math.max(p.safe, D.safe); p.dodgeCd = D.every * (p.boon?.dodge ?? 1); say('dodge', { yaw: dir });
  }

  // ---- Speed -----------------------------------------------------------------------------------------
  if (p.sneak && ((input.sprint && ml > 0) || p.dash || !p.onGround)) p.sneak = false; // nobody runs quietly
  const top = (input.sprint && !p.aiming ? P.sprintSpeed : P.walkSpeed) * (p.boon?.speed ?? 1) * (p.swift ?? 1) * slow * (p.aiming ? p.pace ?? W.aiming : p.sneak ? db.trip.sneak.speed : 1), along = land && ml ? goingAt(land, C.climb, p.pos[0], p.pos[2], mx, mz) : 1;
  let speed = Math.hypot(p.vel[0], p.vel[2]), head = speed > 0.05 ? Math.atan2(p.vel[0], p.vel[2]) : want ?? p.face;
  const grip = slides ? W.oiled : p.drift ? p.drift.grip : 1;
  if (p.dash) {
    const d = p.dash, k = (d.t += dt) / d.total;
    if (k >= 1 || !able) { p.dash = null; const after = Math.min(speed, top * Math.max(ml, 0.35)); p.vel[0] = Math.sin(d.dir) * after; p.vel[2] = Math.cos(d.dir) * after; } else { const v = d.speed * (1.35 - 0.7 * k); p.vel[0] = Math.sin(d.dir) * v; p.vel[2] = Math.cos(d.dir) * v; if (d.level) p.vel[1] = Math.max(p.vel[1], 0); }
  } else if (p.onGround) {
    const goal = top * ml * along, off = want == null ? 0 : turnOf(want - head);
    if (want != null && speed < W.free) head = want; // from standing it starts off any way at once
    else if (Math.abs(off) > W.back) { speed = Math.max(0, speed - (P.walkSpeed / W.turnBack) * grip * dt); if (speed < W.free) head = want; } // straight back: brake, then go
    else if (want != null) { const quick = W.bend[0] + (W.bend[1] - W.bend[0]) * clamp(speed / P.sprintSpeed, 0, 1); head += clamp(off, -quick * grip * dt, quick * grip * dt); }
    if (Math.abs(off) <= W.back || speed < W.free) { const bent = goal * (1 - 0.3 * Math.min(1, Math.abs(turnOf((want ?? head) - head)) / 1.6)), rate = (P.walkSpeed / (bent > speed ? W.start : W.stop)) * grip; speed += clamp(bent - speed, -rate * dt, rate * dt); }
    p.vel[0] = Math.sin(head) * speed; p.vel[2] = Math.cos(head) * speed;
  } else {
    const goal = (p.gliding && G?.speed ? Math.max(top, G.speed) : Math.max(top, Math.min(speed, P.sprintSpeed))) * ml, pull = (P.walkSpeed / W.start) * W.air * dt, dx = (want == null ? p.vel[0] * (1 - W.drag) : mx * goal) - p.vel[0], dz = (want == null ? p.vel[2] * (1 - W.drag) : mz * goal) - p.vel[2], l = Math.hypot(dx, dz);
    if (l > 1e-4) { const k = Math.min(1, pull / l); p.vel[0] += dx * k; p.vel[2] += dz * k; }
  }

  // ---- Which way the body faces ----------------------------------------------------------------------
  {
    const to = p.aiming ? p.yaw : p.hold > 0 ? p.holdYaw : p.dash ? (p.dash.keep ? p.dash.dir + Math.PI : p.dash.dir) : ml ? (p.onGround && Math.hypot(p.vel[0], p.vel[2]) > W.free ? Math.atan2(p.vel[0], p.vel[2]) : want) : p.face;
    p.face += turnOf(to - p.face) * (1 - Math.exp(-W.face * dt));
  }

  // ---- Up and down -----------------------------------------------------------------------------------
  if (p.early > 0 && p.late > 0 && able && !p.sliding && !(p.dash && p.dash.kind !== 'dodge')) { p.vel[1] = P.jumpSpeed * (p.boon?.jump ?? 1) * (p.drift?.jump ?? 1); p.onGround = false; p.early = p.late = 0; p.rising = true; if (p.dash) { p.dash = null; const s = P.sprintSpeed, l = Math.hypot(p.vel[0], p.vel[2]); if (l > s) { p.vel[0] *= s / l; p.vel[2] *= s / l; } } say('jump'); }
  p.gliding = !!(G?.fall && p.giftGlide && !p.onGround && input.jumpHeld !== false && (input.jump || input.gift));
  if (p.onGround) p.giftGlide = false;
  const falling = p.vel[1] <= 0, pull = P.gravity * (falling ? W.jump.fall : p.rising && !input.jump ? W.jump.cut : 1);
  if (p.gliding && falling) p.vel[1] += (-G.fall - p.vel[1]) * Math.min(1, 7 * dt); else if (!p.dash?.level) p.vel[1] -= pull * dt;
  if (p.drift && falling && input.jump) p.vel[1] = Math.max(p.vel[1], -p.drift.fall); // held, it hangs in the air

  // ---- The land: too steep to climb, or to stand on ----------------------------------------------------
  p.sliding = false;
  if (land && p.onGround) {
    const steep = land.steepAt(p.pos[0], p.pos[2], 0.7);
    if (steep > C.steep * W.slide.from) { const d = 0.7, nx = land.heightAt(p.pos[0] - d, p.pos[2]) - land.heightAt(p.pos[0] + d, p.pos[2]), nz = land.heightAt(p.pos[0], p.pos[2] - d) - land.heightAt(p.pos[0], p.pos[2] + d), l = Math.hypot(nx, nz) || 1; p.sliding = true; p.vel[0] += ((nx / l) * W.slide.speed - p.vel[0]) * Math.min(1, 8 * dt); p.vel[2] += ((nz / l) * W.slide.speed - p.vel[2]) * Math.min(1, 8 * dt); }
    else heldBySlope(land, C.steep, p.pos[0], p.pos[2], p.vel);
  } else if (land && p.pos[1] < W.over) heldBySlope(land, C.steep, p.pos[0], p.pos[2], p.vel); // high enough up, one gets over it

  const stood = land ? land.heightAt(p.pos[0], p.pos[2]) : 0, x0 = p.pos[0], z0 = p.pos[2], from = p.pos[1], fast = -p.vel[1];
  for (let i = 0; i < 3; i++) p.pos[i] += p.vel[i] * dt;
  if (land) { const fell = stood - land.heightAt(p.pos[0], p.pos[2]), way = Math.hypot(p.pos[0] - x0, p.pos[2] - z0); if (!p.onGround || fell > way * C.steep * 1.15 + 0.002) p.pos[1] += fell; } // heights count from the ground: over an edge, or in the air, it falls away
  const floor = floorUnder(sim.solids, p.pos, from), wasUp = !p.onGround;
  if (p.pos[1] <= floor) { p.pos[1] = floor; p.vel[1] = 0; p.onGround = true; p.rising = false; if (wasUp) say('land', { hard: clamp((fast - 5) / 9, 0, 1) }); } else if (p.pos[1] > floor + 0.1) p.onGround = false;
  const hit = keepOut(sim.solids, p.pos, p.radius, { vel: p.vel, bed: true });
  // Something low in the way: after a moment of walking into it, up it goes.
  const up = hit ? hit.solid.top - p.pos[1] : 0, into = hit && ml ? -(mx * hit.nx + mz * hit.nz) : 0;
  p.push = land && p.onGround && !p.dash && up > 0.05 && up <= W.hop.high && into > 0.6 ? (p.push || 0) + dt : 0;
  if (p.push > W.hop.after) { p.push = 0; p.vel[1] = Math.sqrt(2 * P.gravity * (up + 0.18)); p.onGround = false; p.late = 0; p.rising = false; const v = Math.max(3, Math.hypot(p.vel[0], p.vel[2])); p.vel[0] = mx * v; p.vel[2] = mz * v; say('hop'); }
}

/** Does the staff's move. False if it cannot be done here. */
function use(sim, p, G, dir, input) {
  if (G.id === 'rush') { p.dash = { kind: 'rush', t: 0, total: G.seconds, dir, speed: G.way / G.seconds, level: true }; p.vel[1] = 0; p.safe = Math.max(p.safe, G.safe); return true; }
  if (G.id === 'spout') { p.dash = null; p.vel[1] = p.onGround ? G.up * 1.12 : G.up; p.onGround = false; p.late = 0; p.rising = false; return true; }
  if (G.id === 'glide') { p.dash = null; p.vel[1] = Math.max(p.vel[1], G.up); p.onGround = false; p.late = 0; p.rising = false; p.giftGlide = true; return true; }
  if (G.id === 'blink') { const to = blinkTo(sim, p, G, dir); if (!to) return false; p.was = p.pos.slice(); p.dash = null; const v = Math.min(Math.hypot(p.vel[0], p.vel[2]), sim.db.tuning.player.sprintSpeed); p.pos = to; p.vel = [Math.sin(dir) * v, Math.max(0, p.vel[1]), Math.cos(dir) * v]; p.onGround = to[1] <= 0.01 && p.onGround; p.face = dir; p.safe = Math.max(p.safe, G.safe); return true; }
  return false;
}
/** The farthest free spot that way, or null: not inside anything, and not up or down a cliff. */
export function blinkTo(sim, p, G, dir) {
  const land = sim.ground, h0 = land ? land.heightAt(p.pos[0], p.pos[2]) + p.pos[1] : 0, high = land ? 0 : p.pos[1];
  for (let d = G.way; d >= G.least; d -= 0.25) {
    const q = [p.pos[0] + Math.sin(dir) * d, high, p.pos[2] + Math.cos(dir) * d]; if (inside(sim.solids, q, p.radius + 0.05)) continue;
    if (land) { const h = land.heightAt(q[0], q[2]); if (h - h0 > G.rise || land.steepAt(q[0], q[2], 0.7) > sim.db.lands.relief.steep) continue; q[1] = Math.max(0, h0 - h); }
    const at = q.slice(); sim.yard?.fence?.(at); if (Math.hypot(at[0] - q[0], at[2] - q[2]) > 0.05) continue; // not over the fence of home
    return q;
  }
  return null;
}
