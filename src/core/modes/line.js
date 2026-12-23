// The line: small units walk behind the player, each in the footsteps of the one before. Walk a loop
// and close it, and everyone in the loop strikes what is inside, front to back. Order is the build:
// a row of one kind hits harder, and what comes first sets up what comes after. A bite through the
// line cuts it, and those behind the cut are left standing until they are picked up again.

import { createField } from './field.js';

const d2 = (a, b) => Math.hypot(a[0] - b[0], a[2] - b[2]);

/** Is a point inside a closed ring of points? */
export function within(ring, x, z) {
  let odd = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) { const a = ring[i], b = ring[j]; if ((a[2] > z) !== (b[2] > z) && x < ((b[0] - a[0]) * (z - a[2])) / (b[2] - a[2]) + a[0]) odd = !odd; }
  return odd;
}
export const areaOf = (ring) => Math.abs(ring.reduce((s, a, i) => { const b = ring[(i + 1) % ring.length]; return s + a[0] * b[2] - b[0] * a[2]; }, 0)) / 2;
/** Neighbours of one kind form a run. */
export function runsOf(units) { const out = []; for (const u of units) { const last = out[out.length - 1]; if (last && last.kind === u.kind) { last.count += 1; last.units.push(u); } else out.push({ kind: u.kind, count: 1, units: [u] }); } return out; }

export function createLine(sim, mode) {
  const M = sim.db.modes, def = mode.def, F = mode.field = createField(sim), p = sim.player;
  const L = mode.line = { rest: 0, lungeCd: 0, wave: 0, pause: 2.5, loops: 0, best: 0, hint: null };
  const back = (d) => [p.pos[0] - Math.sin(p.yaw) * d, 0, p.pos[2] - Math.cos(p.yaw) * d];
  const path = Array.from({ length: 260 }, (_, i) => back(i * 0.08));
  const add = (kind, pos, more = {}) => F.addUnit(kind, pos, { held: true, ...more });
  for (const kind of mode.picks[0]) for (let i = 0; i < def.copies; i++) add(kind, back((F.units.length + 1) * def.gap));

  F.onUnitLost = (u) => {
    const at = F.units.indexOf(u), cut = at >= 0 ? F.units.slice(at + 1).filter((o) => !o.sortie && !o.dead) : [];
    if (!cut.length) return;
    for (const o of cut) F.strays.push({ id: sim.nextId++, kind: o.kind, hp: o.hp, pos: o.pos.slice(), left: def.stray, seed: o.seed, yaw: o.yaw });
    F.units = F.units.filter((o) => !cut.includes(o));
    F.say('cut', { pos: u.pos.slice(), count: cut.length });
  };

  function close(j) {
    const section = F.units.slice(0, j + 1).filter((u) => !u.sortie), ring = [p.pos.slice(), ...section.map((u) => u.pos.slice())];
    if (areaOf(ring) < def.minArea) return;
    const inside = F.foes.filter((f) => !f.dead && (within(ring, f.pos[0], f.pos[2]) || section.some((u) => d2(u.pos, f.pos) < f.radius * 0.6)));
    L.rest = def.rest; L.loops += 1; L.best = Math.max(L.best, inside.length);
    F.say('loop', { ring, count: inside.length, units: section.length });
    if (!inside.length) return;
    for (const f of inside) f.held = Math.max(f.held, def.hold);
    runsOf(section).forEach((run, i) => F.after(0.05 + i * def.beat, () => {
      const k = M.kind[run.kind], power = k.damage * def.strike * run.count * (1 + def.run * (run.count - 1)) / Math.sqrt(inside.length);
      for (const u of run.units) u.lunge = 0.25;
      F.say('strike', { kind: run.kind, count: run.count, from: run.units.map((u) => u.pos.slice()), to: inside.filter((f) => !f.dead).map((f) => [f.pos[0], f.size * 0.5, f.pos[2]]) });
      for (const f of inside) F.hurtFoe(f, power, { from: f.pos, status: k.status, gain: Math.min(1, 0.32 * run.count), smash: k.smash });
    }));
  }

  function stepSortie(u, dt) {
    const s = u.sortie, f = s.target;
    u.lunge = 0.2;
    if (f.dead || (s.t += dt) > 1.6) { u.sortie = null; return; }
    const dx = f.pos[0] - u.pos[0], dz = f.pos[2] - u.pos[2], d = Math.hypot(dx, dz), step = 22 * dt;
    u.yaw = Math.atan2(dx, dz); u.pos[1] = 0.5 + Math.sin(Math.min(1, s.t * 3) * Math.PI) * 0.5;
    if (d > step + f.radius) { u.pos[0] += (dx / d) * step; u.pos[2] += (dz / d) * step; return; }
    F.hurtFoe(f, u.damage * def.lungeScale, { from: u.pos, status: u.def.status, gain: 0.7, smash: u.def.smash, knock: 3 });
    u.sortie = null; u.pos[1] = 0;
  }

  mode.act = {
    /** The first in line leaps at a foe and comes back as the last. */
    lunge() {
      const u = F.units.find((o) => !o.sortie);
      if (!u || L.lungeCd > 0) return false;
      const f = F.sight && d2(F.sight.pos, p.pos) <= def.lungeRange + 3 ? F.sight : F.foes.filter((o) => d2(o.pos, p.pos) <= def.lungeRange).sort((a, b) => d2(a.pos, p.pos) - d2(b.pos, p.pos))[0];
      if (!f) return false;
      L.lungeCd = def.lunge; u.sortie = { target: f, t: 0 };
      F.units = [...F.units.filter((o) => o !== u), u];
      F.say('lunge', { kind: u.kind, pos: u.pos.slice() });
      return true;
    },
    flip() { F.units.reverse(); F.say('flip', {}); return true; },
  };

  function wave() {
    const list = def.waves[L.wave];
    const [cx, cz] = def.place.center;
    for (const [kind, n] of Object.entries(list)) { const side = sim.rng.range(0, 6.283); for (let i = 0; i < n; i++) { const a = side + (i / n) * (kind === 'shard' ? 6.283 : 2), r = def.place.radius - sim.rng.range(1, 4); F.addFoe(kind, [cx + Math.sin(a) * r, 0, cz + Math.cos(a) * r], { hunt: true }); } }
    L.wave += 1; F.say('wave', { n: L.wave, of: def.waves.length });
  }
  function dropStrays() { for (let i = 0; i < def.strays; i++) { const a = sim.rng.range(0, 6.283), r = sim.rng.range(3, 8); F.strays.push({ id: sim.nextId++, kind: sim.rng.pick(M.kinds).id, hp: null, pos: [def.place.center[0] + Math.sin(a) * r, 0, def.place.center[1] + Math.cos(a) * r], left: Infinity, seed: i * 7.1, yaw: a }); } }

  return {
    step(dt) {
      L.rest = Math.max(0, L.rest - dt); L.lungeCd = Math.max(0, L.lungeCd - dt);
      if (d2(p.pos, path[0]) >= 0.08) { const a = path[0], n = Math.min(12, Math.floor(d2(p.pos, a) / 0.08)); for (let i = 1; i <= n; i++) path.unshift([a[0] + ((p.pos[0] - a[0]) * i) / n, 0, a[2] + ((p.pos[2] - a[2]) * i) / n]); path.length = Math.min(path.length, 420); }
      F.units.forEach((u, i) => {
        u.hurt = Math.max(0, u.hurt - dt); u.lunge = Math.max(0, u.lunge - dt);
        if (u.sortie) { stepSortie(u, dt); return; }
        const at = path[Math.min(path.length - 1, Math.round(((i + 1) * def.gap + 0.25) / 0.08))], k = 1 - Math.exp(-16 * dt), dx = at[0] - u.pos[0], dz = at[2] - u.pos[2];
        u.vel = [(dx * k) / dt, 0, (dz * k) / dt]; u.pos[0] += dx * k; u.pos[2] += dz * k; u.pos[1] += (u.hover * 0.5 - u.pos[1]) * k;
        if (Math.hypot(dx, dz) > 0.02) u.yaw = Math.atan2(dx, dz);
      });
      F.step(dt, { units: false });
      // The loop closes where the player comes back to the line.
      L.hint = null;
      if (L.rest <= 0) for (let j = F.units.length - 1; j >= 5; j--) { const u = F.units[j]; if (!u.sortie && d2(u.pos, p.pos) < def.close) { close(j); break; } }
      for (const s of F.strays) {
        s.left -= dt;
        if (F.units.length < def.most && d2(s.pos, p.pos) < 1.15) { s.left = 0; const u = add(s.kind, s.pos); if (s.hp) u.hp = Math.max(s.hp, u.max * 0.5); F.say('joined', { kind: s.kind, pos: s.pos.slice() }); }
      }
      F.strays = F.strays.filter((s) => s.left > 0);
      if (!F.foes.length) {
        if (L.wave >= def.waves.length) mode.finish(true);
        else if ((L.pause -= dt) <= 0) { L.pause = def.pause; wave(); } else if (L.wave > 0 && L.dealt !== L.wave) { L.dealt = L.wave; dropStrays(); }
      }
      mode.goal = { done: L.wave - (F.foes.length ? 1 : 0), all: def.waves.length, what: 'waves' };
    },
  };
}
