// What a friend is gathering strength for: the thin bar under its health. One piece for each thing it has learned that has
// to recharge, and a last one for its special thing, which waits for the player. It only reads the timers (sums only, tested).

const BLINK = 2; // what is back sooner than this many seconds would only flicker

/** [{ id, k, call }]: `k` is how full it is, 1 is ready. `call`: the player has to ask for it. */
export function energyOf(mode, g) {
  const A = mode.abilities, S = A.of(g), { cds } = A.own.get(g), F = mode.field, order = F.orders.find((o) => o.id === 'special');
  const full = (left, all) => (left > 0 && all > 0 ? Math.max(0, Math.min(1, 1 - left / all)) : 1);
  const own = S.abilities.slice(0, S.learned).filter((a) => a.every >= BLINK).map((a) => ({ id: a.id, call: false, k: g.out ? 0 : full(cds[a.id], a.every * (a.kind === 'bubble' ? 1 : mode.boon.cool)) }));
  return order ? [...own, { id: 'special', call: true, k: g.out ? 0 : full(F.cooldowns.special, order.cooldown) }] : own;
}
