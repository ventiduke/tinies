// How a scripted player leads: it calls the friend back before a heavy blow, sends it at whoever matters most while that one
// is open, and uses its special thing and the abilities of the staff when they are worth it.
// Used by tools/tripPlayer.js, tools/raids.js, tools/big.js and tools/pairs.js.

import { inReach } from '../src/core/modes/foeMoves.js';

const d2 = (a, b) => Math.hypot(a[0] - b[0], a[2] - b[2]);
/** Who to go for first. A foe that guards itself only counts while it is open. */
const RANK = { howler: 0, spitter: 1, spinner: 1.2, watcher: 1.4, wolf: 1.6, nest: 3, shard: 4 };
const stuck = (f) => f.stun > 0.15 || f.solid > 0 || f.down > 0 || (f.def.big && f.act?.phase === 'rest'), away = (f, p) => Math.cos(Math.atan2(p[0] - f.pos[0], p[2] - f.pos[2]) - f.yaw) < -0.25;

/** When the staff's abilities and the friend's special thing are worth it. */
function worthIt(sim, mode, near) {
  const F = mode.field, p = sim.player, hurt = 1 - p.rt.hp / p.rt.maxHp, weak = mode.friends.groups.some((g) => !g.out && mode.friends.health(g) < 0.5), lead = F.units.find((u) => !u.dead);
  const close = (r, at = p.pos) => near.filter((f) => d2(f.pos, at) - f.radius < r), tough = (f) => f.def.heavy || f.def.big || f.hp > 90, crowd = near.some((f) => tough(f) || close(3, f.pos).length >= 3);
  return {
    stand: () => close(4.5).length >= 4 || (hurt > 0.4 && close(5).length >= 2), bigWave: () => (hurt > 0.35 || weak) && near.length > 0, wash: () => Object.values(F.on).some((s) => s > 0) || F.units.some((u) => u.fear > 0 || Object.values(u.on || {}).some((s) => s > 0)),
    mark: () => near.some((f) => tough(f)) || (near.length > 0 && near.length < 3), thunder: () => { const l = close(15).filter(stuck); return l.length >= 2 || l.some(tough); }, behind: () => close(3).some((f) => (away(f, p.pos) || f.solid > 0 || f.down > 0) && f.hp > 15) || close(3).some(tough), wind: () => close(8).length > 0,
    fireLine: () => { const y = p.yaw, ahead = close(10).filter((f) => { const a = Math.atan2(f.pos[0] - p.pos[0], f.pos[2] - p.pos[2]) - y; return Math.cos(a) > 0.93; }); return ahead.length >= 2 || ahead.some(tough); }, stoke: () => { const l = close(14).filter((f) => f.status.burning?.k > 0.3); return l.length >= 2 || l.some(tough); },
    double: () => crowd && mode.bag.items.some((i) => i.kind === 'thing' && i.id !== 'heartstone'), bait: () => close(9).length >= 3 || hurt > 0.4, guard: () => near.length > 0 && (weak || close(6, lead?.pos || p.pos).length >= 3 || close(8).some(tough)), noFear: () => close(9).length > 0, hide: () => false, smoke: () => hurt > 0.55 && close(6).length >= 2,
    special: () => !!lead && { gush: hurt > 0.3 || close(5).length >= 5, challenge: !weak && (close(8, lead.pos).length >= 3 || close(8).some(tough)) }[mode.abilities.of(mode.friends.groups[0]).special.kind] !== false && crowd,
  };
}
/** Gives at most one order. `m` remembers. `slow` is how long it takes to notice something. */
export function lead(sim, mode, m, { slow = 0.3, reach = 14 } = {}) {
  const F = mode.field, p = sim.player.pos, say = (id) => (F.order.id === id && id !== 'attack' ? false : mode.act.command(id));
  if (F.twirl) return;
  const seen = (f) => f.act?.phase === 'windup' && f.act.total - f.act.t > slow, near = F.foes.filter((f) => !f.dead && !f.asleep && !f.under && d2(f.pos, p) < reach), tank = mode.friends.groups[0]?.species === 'pebbleback' && mode.friends.health(mode.friends.groups[0]) > 0.45;
  const blow = near.find((f) => seen(f) && (f.act.def.heavy || f.def.big) && F.units.some((u) => !u.dead && (inReach(f, f.act, u.pos, u.radius + 0.8)))); if (blow && !tank) { m.until = sim.time + blow.act.t + 0.1; say('gather'); return; }
  if (mode.abilities && sim.time > (m.useAt || 0)) { const W = worthIt(sim, mode, near); for (const o of F.orders) if ((o.staff || o.id === 'special') && !(F.cooldowns[o.id] > 0) && W[o.id]?.()) { m.useAt = sim.time + 0.7; if (mode.act.command(o.id)) return; } }
  if (sim.time < (m.until || 0)) return;
  const open = (f) => !f.def.guard || F.openTo(f) >= 1, worth = (f) => (f.def.big ? (f.down > 0 || f.act?.phase === 'rest' ? 0 : 6) : f.def.guard ? (open(f) ? 0.5 : 5) : RANK[f.kind] ?? 2.5) + d2(f.pos, p) * 0.03, top = near.slice().sort((a, b) => worth(a) - worth(b))[0];
  if (top?.def.big && !(top.down > 0 || top.act?.phase === 'rest')) { if (F.mark === top && !tank) say('gather'); return; } // it waits until a big one is open
  if (top && F.mark !== top && !(F.mark && !F.mark.dead && worth(F.mark) <= worth(top) + 0.4) && mode.act.command('attack')) m.want = top;
  if (m.want && F.order.id === 'attack' && !m.want.dead) F.mark = m.want;
}
