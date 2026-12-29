// How long it takes to earn combat mode, how long it lasts and how often Shift is used in it, with a simple scripted player:
//   node tools/spirit.js [games=3] [staff=oak,veil]
// Aim (data/combat.json, "spirit"): earned in about half a minute of fighting, and then two uses of what Shift does.

import { loadDb } from '../tests/helpers.js';
import { createSim } from '../src/core/sim.js';
import * as C from '../src/core/trip/camp.js';
import { trainingSet } from '../src/core/trip/training.js';

const opt = Object.fromEntries(process.argv.slice(2).map((a) => a.split('='))), db = loadDb(), games = Number(opt.games || 3), STEP = 1 / 60, WHO = { shard: 7, wolf: 2, spitter: 1, brute: 1 }; let land = null;

function play(staff, seed, who = WHO) {
  const sim = createSim(db, { seed }), mode = C.beginTraining(db, C.createCamp(db, 3), sim, trainingSet(db, { staff, level: 2, who, immune: true, friend: true, again: true }), land); land = mode.world;
  const F = mode.field, p = sim.player, K = mode.combat, seen = {}, flat = (f) => Math.hypot(f.pos[0] - p.pos[0], f.pos[2] - p.pos[2]); K.spirit.k = 0; let t = 0;
  const near = () => F.foes.filter((f) => !f.dead && !f.under).sort((a, b) => flat(a) - flat(b))[0], far = db.builds.staff[staff].strike.range > 6;
  const face = (f) => { p.yaw = Math.atan2(f.pos[0] - p.pos[0], f.pos[2] - p.pos[2]); p.pitch = -0.12; }, step = (more = {}) => { sim.step(STEP, { yaw: p.yaw, pitch: p.pitch, ...more }); t += STEP; for (const e of sim.drainEvents()) if (e.type === 'field') seen[e.what === 'alt' ? (e.on ? 'altOn' : 'altOff') : e.what] = (seen[e.what === 'alt' ? (e.on ? 'altOn' : 'altOff') : e.what] || 0) + 1; };
  while (!K.spirit.ready && t < 120) { const f = near(); if (f) { face(f); mode.act.attack(); for (const o of F.orders) if ((o.staff || o.id === 'special') && !(F.cooldowns[o.id] > 0) && !F.twirl) mode.act.command(o.id); } step({ forward: f && flat(f) > (far ? 9 : 1.6) ? 1 : 0 }); }
  const earned = t; mode.act.combat(); while (K.turning) step(); t = 0; let n = 0;
  while (K.on && t < 180) {
    const f = near(), M = K.way; n += 1; if (!f) { step(); continue; } const beat = n % 12 < 2, ready = M.meter?.ready; face(f);
    if (K.type === 'melee') step({ forward: flat(f) > 1.5 ? 1 : 0, strike: n % 16 < 2 });
    else if (K.type === 'movement') { if (M.chain) { p.yaw = (t * 1.35) % 6.283; step({ forward: 1 }); } else step({ forward: 1, strike: beat && !M.phase, alt: ready && n % 20 === 0 }); }
    else if (K.type === 'ranged') { const s = M.spotOf(f).at, E = K.eye, g = sim.ground, h = g ? g.heightAt(p.pos[0], p.pos[2]) : 0, d = flat(f); p.yaw += Math.atan2(E.side, d); p.pitch = Math.atan2(s[1] + Math.sin(n * 1.7) * 0.35 - h - E.height, d + E.back * 0.3); step({ forward: d > (staff === 'torch' ? 6 : 10) ? 1 : d < 4 ? -1 : 0, strafe: Math.sin(t) > 0 ? 0.5 : -0.5, strike: staff === 'torch' ? true : M.alt ? n % 36 < 2 : n % 52 < 42, alt: ready && n % 20 === 0 }); }
    else { const can = M.spells.map((s, i) => i).filter((i) => !M.lacks(M.spells[i]).length && M.spells[i].id !== M.before); if (can.length && n % 70 === 0) { M.last = can[Math.floor(n / 70) % can.length]; step({ alt: true }); } else step({ strike: n % 70 > 2 && n % 70 < 50 ? true : n % 8 < 3 && n % 70 > 52, forward: flat(f) > 9 ? 1 : flat(f) < 5 ? -1 : 0 }); }
  }
  return { earned, lasts: t, shift: K.type === 'casting' ? seen.spell || 0 : K.type === 'melee' ? null : seen.altOn || 0, felled: mode.arena.felled };
}
const mean = (l) => l.reduce((a, b) => a + b, 0) / l.length, staffs = opt.staff?.split(',') || db.combat.staffs.map((s) => s.id);
console.log('path      earned   lasts   Shift (or spells)');
for (const s of staffs) { const l = Array.from({ length: games }, (_, i) => play(s, i + 1)), one = play(s, 9, { dummy: 1 }); console.log(`${s.padEnd(8)} ${mean(l.map((x) => x.earned)).toFixed(0).padStart(5)} s ${mean(l.map((x) => x.lasts)).toFixed(0).padStart(5)} s   ${l[0].shift == null ? '-' : mean(l.map((x) => x.shift)).toFixed(1)}      one dummy: ${one.earned.toFixed(0)} s, then ${one.lasts.toFixed(0)} s, ${one.shift ?? '-'}`); }
