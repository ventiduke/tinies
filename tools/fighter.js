// How a scripted player fights in combat mode, one way for each type of staff, about as well as somebody who has played a few
// evenings: it aims a little beside, walks out of warnings and uses Shift when it is worth it.
// Used by tools/raids.js, tools/big.js, tools/trip.js and tools/pairs.js with `combat=1`.

import { inReach } from '../src/core/modes/foeMoves.js';
import { evade } from './dodge.js';

const d2 = (a, b) => Math.hypot(a[0] - b[0], a[2] - b[2]), to = (a, b) => Math.atan2(b[0] - a[0], b[2] - a[2]);
const awake = (F) => F.foes.filter((f) => !f.dead && !f.asleep && !f.under && !f.turned && f.hp > 0);

/** Is this a fight to spend it on? Not for two stragglers. */
const worth = (F, p) => { const l = awake(F).filter((f) => d2(f.pos, p.pos) < 16); return l.some((f) => f.def.big || f.def.heavy || f.kind === 'nest') || l.length >= 4; };

/** What to press this step, or null while it fights the plain way. `m` remembers. */
export function fighter(sim, mode, m, { slow = 0.35 } = {}) {
  const C = mode.combat, F = mode.field, p = sim.player; if (!C?.can || p.state !== 'active') return null;
  if (!C.on && !C.turning) { if (!C.spirit.ready || !worth(F, p)) return null; mode.act.combat(); m.entered = (m.entered || 0) + 1; }
  if (C.turning) return {}; if (!C.on) return null;
  m.time = (m.time || 0) + 1 / 60; const n = m.n = (m.n || 0) + 1, M = C.way, list = awake(F).filter((f) => d2(f.pos, p.pos) < 22).sort((a, b) => d2(a.pos, p.pos) - a.radius - d2(b.pos, p.pos) + b.radius), f = list[0], ready = M.meter?.ready;
  if (C.type === 'melee' && !M.blow?.heavy && M.guard.broken <= 0 && M.guard.left > 15) { // it guards what comes from one side; `slow` is how late it starts
    const it = list.find((q) => q.act && q.act.def.kind !== 'ring' && (q.act.phase === 'windup' ? q.act.total - q.act.t > slow && q.act.t < 0.3 : q.act.phase === 'go') && inReach(q, q.act, p.pos, p.radius + 0.35)); if (it) { p.yaw = to(p.pos, it.pos); return { guard: true }; }
  }
  if (!M.phase) { const out = evade(sim, F, { slow }); if (out) return { ...out, guard: C.type !== 'melee' && !!out.dodge }; }
  if (!f) { m.idle = (m.idle || 0) + 1; if (m.idle > 150) { m.idle = 0; mode.act.combat(); } return null; } m.idle = 0; // nobody left: what remains is kept for later
  const d = d2(f.pos, p.pos) - f.radius; p.pitch = C.eye.pitch; p.yaw = to(p.pos, f.pos);
  if (C.type === 'melee' && C.def.id === 'oak' && p.rt.hp < p.rt.maxHp * 0.85 && (M.count >= 2 || M.blow?.falls) && !M.blow) return p.onGround ? { forward: 1, jump: d < 2.6 } : { forward: 1, strike: p.vel[1] < 1 && n % 4 < 2 }; // the dive that mends
  if (C.type === 'melee') return { forward: d > 1.3 ? 1 : 0, strike: n % 14 < 2, alt: M.count >= 2 && C.def.id === 'sickle' };
  if (C.type === 'movement') {
    if (M.chain) { const l = list.filter((q) => d2(q.pos, f.pos) < 7), c = l.reduce((s, q) => [s[0] + q.pos[0] / l.length, 0, s[2] + q.pos[2] / l.length], [0, 0, 0]), r = d2(c, p.pos); p.yaw = to(c, p.pos) + Math.PI / 2 - Math.max(-0.7, Math.min(0.7, (3.6 - r) * 0.5)); return { forward: 1 }; }
    if (M.phase) { const q = list.filter((x) => !M.inside.has(x)).sort((a, b) => (M.tags.get(a) || 0) * 2 + d2(a.pos, p.pos) - (M.tags.get(b) || 0) * 2 - d2(b.pos, p.pos))[0]; if (q) m.go = to(p.pos, q.pos); p.yaw = m.go ?? p.yaw; return { forward: 1 }; }
    return { forward: 1, strike: n % 22 < 2 && d < 5, alt: ready && n % 20 === 0 && (list.filter((q) => d2(q.pos, p.pos) < 8).length >= 3 || f.def.heavy || f.def.big) };
  }
  if (C.type === 'ranged') {
    const s = M.spotOf(f).at, E = C.eye, g = sim.ground ? sim.ground.heightAt(p.pos[0], p.pos[2]) : 0, torch = C.def.id === 'torch', off = 0.3; p.yaw = Math.atan2(s[0] - p.pos[0], s[2] - p.pos[2]) + Math.atan2(E.side, d2(s, p.pos)) + (Math.sin(n * 0.9) * off) / Math.max(3, d); p.pitch = Math.atan2(s[1] + Math.sin(n * 1.7) * off - g - p.pos[1] - E.height, d2(s, p.pos));
    return { forward: d > (torch ? 6 : 14) ? 1 : d < (torch ? 3 : 7) ? -1 : 0, strafe: torch ? 0 : Math.sin(m.time * 0.8) > 0 ? 0.5 : -0.5, strike: torch || (M.alt ? n % 36 < 2 : n % 52 < 42), alt: ready && n % 20 === 0 };
  }
  const full = M.spells.map((q, i) => i).filter((i) => !M.lacks(M.spells[i]).length && M.spells[i].id !== M.before && (M.spells[i].kind !== 'mend' || p.rt.hp < p.rt.maxHp * 0.7) && (M.spells[i].kind !== 'nova' || d < 4)), beat = n % 75;
  if (beat === 0 && full.length) { M.last = full[Math.floor(n / 75) % full.length]; return { alt: true }; }
  return { strike: beat > 3 && (beat < 52 || (beat > 55 && beat % 9 < 4)), forward: d > 9 ? 1 : d < 5.5 ? -1 : 0, strafe: Math.sin(m.time * 0.7) > 0 ? 0.4 : -0.4 };
}
