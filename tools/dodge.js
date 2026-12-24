// How a scripted player gets out of the way: walks out of a warning while there is time, dodges at the last moment, and
// jumps or dodges what runs along the ground. Used by tools/tripPlayer.js and tools/big.js.

import { inReach, wayOut } from '../src/core/modes/foeMoves.js';

const d2 = (a, b) => Math.hypot(a[0] - b[0], a[2] - b[2]), turnOf = (a) => Math.atan2(Math.sin(a), Math.cos(a));

/** What to press to stay whole, or null if nothing is coming. `slow` is how many seconds it takes to notice something. */
export function evade(sim, F, { slow = 0.3 } = {}) {
  const p = sim.player, go = (x, z, more) => { p.yaw = Math.atan2(x, z); return { forward: 1, sprint: true, ...more }; };
  for (const f of F.foes) {
    const a = f.act; if (!a || a.phase === 'rest' || d2(f.pos, p.pos) > 24) continue; const m = a.def, d = d2(f.pos, p.pos);
    if (m.kind === 'ring') { if (a.phase === 'go' && d > a.r && d - a.r < m.speed * 0.16 + 0.5) return { jump: true }; continue; }
    if (m.kind === 'beam' && a.phase === 'go') { const gap = turnOf(Math.atan2(p.pos[0] - f.pos[0], p.pos[2] - f.pos[2]) - a.now) * a.sign, speed = (2 * m.sweep) / m.go; if (gap > 0 && gap / speed < 0.2 && d < m.reach) return { jump: true }; continue; }
    if (a.phase === 'windup' ? a.total - a.t < slow : m.kind !== 'cone' && m.kind !== 'dash') continue;
    if (!inReach(f, a, p.pos, p.radius + 0.35)) continue;
    const w = wayOut(f, a, p.pos); if (!w) continue; return go(w[0], w[1], { dodge: a.phase === 'windup' && a.t < 0.16 });
  }
  for (const s of F.shots) if (s.side === 'foe' && s.left < s.total - slow && d2(s.to, p.pos) < s.radius + p.radius + 0.3) { const x = p.pos[0] - s.to[0], z = p.pos[2] - s.to[2], l = Math.hypot(x, z) || 1; return go(l < 0.1 ? 1 : x / l, l < 0.1 ? 0 : z / l, { dodge: s.left < 0.16 }); }
  return null;
}
