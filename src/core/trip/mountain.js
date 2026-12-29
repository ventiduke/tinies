// How creatures evolve. Every kind has three pures: how it is found, and its two forms (data/trip.json).
// They stand on three corners of the four fundamentals, and everything in between is a field to discover.
// The fourth corner has no pure. The way there goes up, floor by floor: each is harder to reach and stronger.
//
// A field is six parts, in the order Null, Light, Matter, Soul: '1320' is one part Null, three Light, two
// Matter. An evolution is called by its kind and field, 'kind/1320'. What lies on a field, and how good
// it is, is the same for every player, so a recipe can be passed on. What a try leads to is chance.

import { FUNDS } from '../vec.js';
import { mix } from './world.js';

const parse = (key) => [...key].map(Number), join = (n) => n.join(''), clean = (id) => (id.includes('/') ? id.slice(id.indexOf('/') + 1) : id);
/** A number from 0 to 1 out of a few words, the same everywhere. */
const chanceOf = (text) => { let h = 7; for (const c of text) h = Math.imul(h, 31) + c.charCodeAt(0) | 0; return mix(h, 5077) / 4294967296; };

const kept = new WeakMap(), maps = new WeakMap();
/** What does not change about a kind: its corners as numbers, the way up, and its fields floor by floor. */
export function kindOf(db, species) {
  if (!maps.has(db)) maps.set(db, {});
  const all = maps.get(db); if (all[species]) return all[species];
  const M = db.mountain, k = M.kind[species]; if (!k) return null;
  const at = k.at.map((f) => FUNDS.indexOf(f)), up = [0, 1, 2, 3].find((i) => !at.includes(i)), N = M.parts, floors = M.floors.map(() => []);
  for (let a = 0; a <= N; a++) for (let b = 0; a + b <= N; b++) for (let c = 0; a + b + c <= N; c++) { const n = [a, b, c, N - a - b - c]; floors[n[up]].push(join(n)); }
  const pures = at.map((i) => join([0, 1, 2, 3].map((j) => (j === i ? N : 0)))), out = all[species] = { id: species, at, up, pures, forms: [null, ...k.forms], floors, gems: [] };
  // On every floor one field holds the best of all three. Low down it has a part of each, and not too much of any.
  out.gems = floors.map((list, f) => { if (f === N) return list[0]; const most = Math.ceil((N - f) / 2), fits = list.filter((key) => at.every((i) => parse(key)[i] <= most && parse(key)[i] >= (N - f >= 3 ? 1 : 0))); return fits[Math.floor(chanceOf(`${species} gem ${f}`) * fits.length)]; });
  return out;
}
/** The full name of an evolution, from that, a form of data/trip.json, or null for a plain one. */
export function idOf(db, species, form) {
  if (!form) return null;
  if (form.includes('/')) return form;
  const k = kindOf(db, species), i = k ? k.forms.indexOf(form) : -1; return i > 0 ? `${species}/${k.pures[i]}` : null;
}
export const floorOf = (db, species, key) => Number(clean(key)[kindOf(db, species).up]);
export const isBase = (db, species, key) => clean(key) === kindOf(db, species).pures[0];
/** Which of the pures a field is: 0 is the creature as it is found, 1 and 2 its forms, -1 none of them. */
export const pureAt = (db, species, key) => kindOf(db, species).pures.indexOf(clean(key));
export const near = (a, b) => parse(a).reduce((n, v, i) => n + Math.abs(v - b[i]), 0) === 2;

/** The field a place belongs to: whole parts that add up. */
export function fieldAt(db, p) {
  const N = db.mountain.parts, n = p.map((v) => Math.floor(v * N + 1e-9)), rest = p.map((v, i) => [v * N - n[i], i]).sort((a, b) => b[0] - a[0] || a[1] - b[1]);
  for (let i = 0, left = N - n.reduce((a, b) => a + b); i < left; i++) n[rest[i][1]] += 1;
  return join(n);
}
/** What lifting a creature one floor takes from here: { stones, learn, hard }, or null at the top. */
export const climbFrom = (db, species, key) => db.mountain.floors[floorOf(db, species, key) + 1] || null;

/** One try to learn from a find. Returns the field it leads to, or null if nothing came of it. */
export function attempt(db, species, from, find, rng) {
  const M = db.mountain, S = M.show, k = kindOf(db, species), N = M.parts, p = parse(clean(from)).map((v) => v / N), wobble = (by) => (rng.next() + rng.next() + rng.next() - 1.5) * by;
  let q;
  if (find === M.lift) { // straight up, a part at a time
    const next = climbFrom(db, species, from), C = M.climb; if (!next || !rng.chance(next.learn)) return null;
    const left = 1 - p[k.up], t = Math.min(1, rng.range(C.from, C.to) / N / left);
    q = p.map((v, i) => (i === k.up ? v + left * t : Math.max(0, v * (1 - t) + wobble(C.noise))));
  } else { // some of the way to what the find is made of. Hardly ever up
    if (!rng.chance(S.learn)) return null;
    const m = db.materials[find].composition, r = rng.next(); let s = S.steps[S.steps.length - 1], sum = 0;
    for (const step of S.steps) if (r < (sum += step[0])) { s = step; break; }
    const t = rng.range(s[1], s[2]);
    q = p.map((v, i) => { let d = t * (m[i] - v) + wobble(S.noise); if (i === k.up && d > 0) d *= S.up[FUNDS[i]] ?? 0.5; return Math.max(0, v + d); });
  }
  const sum = q.reduce((a, b) => a + b, 0); return fieldAt(db, q.map((v) => v / sum));
}

/** How good a field is: a place in `worth` of data/mountain.json. */
export function worthOf(db, species, key) {
  const k = kindOf(db, species), W = db.mountain.worth, f = clean(key), floor = floorOf(db, species, f), top = W.length - 1;
  if (k.pures.includes(f)) return 1;
  if (k.gems[floor] === f) return top;
  let r = chanceOf(`${species}/${f}`);
  for (let i = 0; i < top - 1; i++) { r -= Math.max(0, W[i].share + W[i].floor * floor); if (r < 0) return i; }
  return top - 1;
}
/** Is the best of its floor right beside this field? Only told for fields the player has. */
export const glimmers = (db, species, key) => { const f = clean(key), gem = kindOf(db, species).gems[floorOf(db, species, f)]; return near(f, gem); };

function nameOf(db, species, key) {
  const k = kindOf(db, species), n = parse(key), W = db.mountain.words, floor = n[k.up], s = k.at.map((i) => n[i]), top = s.indexOf(Math.max(...s)), what = floor === db.mountain.parts || !top ? db.species[species].name : db.trip.form[k.forms[top]].name;
  const rest = k.at.filter((i, j) => j !== top && n[i]).sort((a, b) => a - b), up = floor ? W.up[FUNDS[k.up]][floor - 1] : null; let mixed = null;
  if (floor < db.mountain.parts && rest.length === 1) mixed = W.one[FUNDS[rest[0]]][n[rest[0]] - 1];
  else if (floor < db.mountain.parts && rest.length === 2) mixed = W.two[FUNDS[rest[0]] + FUNDS[rest[1]]][(Math.min(2, n[rest[0]]) - 1) * 2 + Math.min(2, n[rest[1]]) - 1];
  return [up, mixed, what].filter(Boolean).join(' ');
}

/** Everything about an evolution. Its numbers lie between those of the pures, by how much of each is in it. */
export function evolution(db, id) {
  if (!kept.has(db)) kept.set(db, new Map());
  const all = kept.get(db); if (all.has(id)) return all.get(id);
  const [species, key] = id.split('/'), M = db.mountain, T = db.trip, k = kindOf(db, species), n = parse(key), base = T.friend[species], floor = n[k.up], worth = worthOf(db, species, key), W = M.worth[worth], pure = pureAt(db, species, key), gem = worth === M.worth.length - 1;
  const F = [null, T.form[k.forms[1]], T.form[k.forms[2]]], parts = k.at.map((i) => n[i]), sum = parts[0] + parts[1] + parts[2], share = sum ? parts.map((v) => v / sum) : [1 / 3, 1 / 3, 1 / 3], top = share.indexOf(Math.max(...share));
  const mods = {}; for (const m of ['hp', 'damage', 'rate', 'speed', 'size']) { const v = F.map((f) => f?.mods[m] || 1); mods[m] = gem && m !== 'size' ? Math.max(...v) : v.reduce((a, x, i) => a * x ** share[i], 1); }
  const strong = pure === 0 ? 1 : M.floors[floor].strength * W.gain; mods.hp *= strong; mods.damage *= strong;
  const path = F[top]?.path || base.path, per = F[top]?.per || 1, status = base.status !== undefined ? base.status : db.modes.kind[base.like].status, tricks = [];
  const add = (kind, much, own = null) => { if (!tricks.some((t) => t.kind === kind)) tricks.push({ kind, much, from: own?.id || null, ...(much === 'all' && own ? own.knack : M.tricks[kind][much]) }); };
  F.forEach((f, i) => { if (f?.knack) { if (gem || share[i] >= M.trick.all) add(f.knack.kind, 'all', f); else if (share[i] >= M.trick.some) add(f.knack.kind, 'some', f); } });
  // High up there is something nothing below has: the trick of another kind.
  if (floor >= M.trick.lendSome) { const own = F.map((f) => f?.knack?.kind), fits = Object.keys(M.tricks).filter((t) => !own.includes(t) && !(t === 'trail' && !status) && !(t === 'last' && path === 'grow')); add(fits[Math.floor(chanceOf(`${id} trick`) * fits.length)], floor >= M.trick.lendAll ? 'all' : 'some'); tricks[tricks.length - 1].lent = true; }
  // And what the creature does itself is done in the way of its forms. From a third the change is halfway there.
  const twists = F.flatMap((f, i) => (f?.twist && (gem || share[i] >= M.trick.twist) ? [{ ...f.twist, from: f.id, much: gem || share[i] >= M.trick.all ? 'all' : 'some' }] : []));
  const out = { id, of: species, key, name: nameOf(db, species, key), floor, worth, pure, gem, share, top, mods, path, per, knacks: tricks, twists, line: pure > 0 ? F[pure].line : pure === 0 ? base.does : tricks.length ? null : base.does, base: pure === 0 };
  all.set(id, out); return out;
}
/** Its tricks in words: [{ text, weak, lent }]. */
export const tricksOf = (db, e) => e.knacks.map((t) => ({ text: db.mountain.tricks[t.kind].does, weak: t.much === 'some', lent: !!t.lent }));

/** What it does in a way of its own, in words: [{ on, icon, name, text, weak, level }]. `level` is when it learns that, null for its special thing. */
export const twistsOf = (db, e) => e.twists.map((t) => { const c = db.builds.creature[e.of], i = c.abilities.findIndex((a) => a.kind === t.on), a = i < 0 ? c.special : c.abilities[i]; return { on: t.on, icon: a.icon, name: a.name, text: t.line, weak: t.much === 'some', level: i < 0 ? null : db.builds.learn[i] }; });

/** What can be shown to a creature: the finds with something in them that pulls. */
export const canShow = (db, id) => id === db.mountain.lift || (!!db.materials[id]?.composition && !db.materials[id].rare && !db.trip.throwOf[id]?.food);
