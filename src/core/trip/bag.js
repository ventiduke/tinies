// The sack of a trip: a few places, and everything found takes one. A find is thrown or brought
// home, never both. Things of one kind share a place up to a limit, a rescued creature needs two.

export const createBag = (slots) => ({ slots, items: [] });
const most = (T, id) => (T.single.includes(id) ? 1 : T.sack.stack);
const places = (T, it) => (it.kind === 'creature' ? T.sack.creature : 1);
export const used = (T, bag) => bag.items.reduce((n, it) => n + places(T, it), 0);
export const free = (T, bag) => bag.slots - used(T, bag);

/** Put up to `n` pieces of a thing in. Returns how many went in. */
export function put(T, bag, id, n = 1) {
  let left = n;
  for (const it of bag.items) if (it.kind === 'thing' && it.id === id) { const go = Math.min(left, most(T, id) - it.n); it.n += go; left -= go; }
  while (left > 0 && free(T, bag) >= 1) { const go = Math.min(left, most(T, id)); bag.items.push({ kind: 'thing', id, n: go }); left -= go; }
  return n - left;
}
export function putCreature(T, bag, species) {
  if (free(T, bag) < T.sack.creature) return false;
  bag.items.push({ kind: 'creature', species });
  return true;
}
/** Take one piece out of a place. Returns the id of the thing, or null. */
export function takeOne(bag, index) {
  const it = bag.items[index];
  if (!it || it.kind !== 'thing') return null;
  // Of several piles of one thing the last is used up first, so the place it is in empties.
  const last = bag.items.findLastIndex((o) => o.kind === 'thing' && o.id === it.id);
  bag.items[last].n -= 1;
  if (bag.items[last].n <= 0) bag.items.splice(last, 1);
  return it.id;
}
/** Everything in it: { things: { id: count }, creatures: [species] }. */
export function contents(bag) {
  const out = { things: {}, creatures: [] };
  for (const it of bag.items) if (it.kind === 'creature') out.creatures.push(it.species); else out.things[it.id] = (out.things[it.id] || 0) + it.n;
  return out;
}
