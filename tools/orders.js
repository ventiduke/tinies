// How a scripted player leads: it calls friends back before a heavy blow, spreads them before a volley, and sends them
// at whoever matters most while that one is open. Used by tools/tripPlayer.js and tools/raids.js.

import { inReach } from '../src/core/modes/foeMoves.js';

const d2 = (a, b) => Math.hypot(a[0] - b[0], a[2] - b[2]);
/** Who to go for first. A foe that guards itself only counts while it is open. */
const RANK = { howler: 0, spitter: 1, spinner: 1.2, watcher: 1.4, wolf: 1.6, nest: 3, shard: 4 };

/** Gives at most one order. `m` remembers. `slow` is how long it takes to notice something. */
export function lead(sim, mode, m, { slow = 0.3, reach = 14 } = {}) {
  const F = mode.field, p = sim.player.pos, say = (id) => (F.order.id === id && id !== 'attack' ? false : mode.act.command(id));
  if (F.twirl) return;
  const seen = (f) => f.act?.phase === 'windup' && f.act.total - f.act.t > slow, near = F.foes.filter((f) => !f.dead && !f.asleep && !f.under && d2(f.pos, p) < reach);
  const blow = near.find((f) => seen(f) && (f.act.def.heavy || f.def.big) && F.units.some((u) => !u.dead && (inReach(f, f.act, u.pos, u.radius + 0.8)))); if (blow) { m.until = sim.time + blow.act.t + 0.1; say(inReach(blow, blow.act, p, 1.6) ? 'spread' : 'gather'); return; }
  if (near.some((f) => seen(f) && f.act.def.bunch) && F.units.length > 1 && F.order.id === 'gather') { say('spread'); return; }
  if (near.some((f) => f.move?.kind === 'howl')) { if (say('brave')) return; }
  if (sim.time < (m.until || 0)) return;
  const open = (f) => !f.def.guard || F.openTo(f) >= 1, worth = (f) => (f.def.guard ? (open(f) ? 0.5 : 5) : RANK[f.kind] ?? 2.5) + d2(f.pos, p) * 0.03, top = near.slice().sort((a, b) => worth(a) - worth(b))[0];
  if (top && F.mark !== top && !(F.mark && !F.mark.dead && worth(F.mark) <= worth(top) + 0.4)) { if (mode.act.command('attack')) m.want = top; } else if (top) mode.act.command('wind');
  if (m.want && F.order.id === 'attack' && !m.want.dead) F.mark = m.want;
}
