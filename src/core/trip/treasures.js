// What there is to find out there: treasures, each of them once in a save, with an effect that lasts; the chests that
// hold them and other things; what the player set out to do (a lead); and stars that fall once it gets dangerous. The
// longer a trip goes on, the more all of it is worth. Names and numbers are in data/treasures.json.
//
// Where a treasure lies depends on the save's seed alone. `hiding` finds it: in each kind of country the closest
// landmarks and ruins to the first gate that nobody lives in. Three belong to the big foes and drop when one is
// beaten for the first time.

import { createRng } from '../rng.js';
import { inside } from '../solids.js';
import { mix } from './mix.js';

const d2 = (a, b) => Math.hypot(a[0] - b[0], a[2] - b[2]), gap = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
const ADDS = ['health', 'slots', 'level', 'hearts', 'keep', 'again', 'reach', 'sense', 'mend', 'friendHealth', 'friendDamage', 'learn'], TIMES = ['quiet', 'cool', 'charge', 'jump', 'flight', 'wake', 'strike', 'late', 'wide', 'speed', 'dodge'];
export const EFFECTS = [...ADDS, ...TIMES];

/** What a few treasures do together: every effect with its number, so nobody has to ask whether there is one. */
export function boonOf(db, ids = []) {
  const out = {}; for (const k of ADDS) out[k] = 0; for (const k of TIMES) out[k] = 1;
  for (const id of ids) for (const [k, n] of Object.entries(db.treasures?.treasure[id]?.gives || {})) if (ADDS.includes(k)) out[k] += n; else out[k] *= n;
  return out;
}

const nests = new Map(); // the last few worlds that were searched, by land and seed
/** Where the treasures of the land lie: [{ id, key, at, name, metres, foe }], from the first gate outwards. */
export function hiding(db, world) {
  const X = db.treasures, name = `${db.lands.version}/${X.version}/${world.seed}`; if (nests.has(name)) return nests.get(name);
  const S = world.size, G = world.regions.size, first = world.first.at, out = [], lists = new Map(), wants = new Set(X.treasures.map((t) => t.in).filter(Boolean)), reach = Math.ceil(G / S / 2);
  const cells = new Map(); // from region to region, going round, until each kind of country was met
  for (let ring = 0; ring <= 4 && [...wants].some((id) => (lists.get(id)?.length || 0) < 2); ring++) for (let a = -ring; a <= ring; a++) for (let b = -ring; b <= ring; b++) {
    if (Math.max(Math.abs(a), Math.abs(b)) !== ring) continue; const { x, z } = world.regions.site(a, b), [i, j] = world.square(x, z);
    for (let p = i - reach; p <= i + reach; p++) for (let q = j - reach; q <= j + reach; q++) {
      if (cells.has(`${p},${q}`)) continue; cells.set(`${p},${q}`, true); const u = (p + 0.5) * S, v = (q + 0.5) * S, kind = world.regions.at(u, v).top; if (!wants.has(kind)) continue;
      const c = world.plan(p, q); if (c.middle || !(c.mark && !c.mark.boss) && !(c.town && !c.town.haven && c.town.caches)) continue; if (c.biome !== kind) continue;
      if (!lists.has(kind)) lists.set(kind, []); lists.get(kind).push({ c, d: gap(c.at, first) });
    }
  }
  for (const [kind, list] of lists) {
    const mine = X.treasures.filter((t) => t.in === kind), far = list.sort((p, q) => p.d - q.d); let last = null;
    for (const t of mine) { const k = far.find((q) => !q.used && (!last || gap(q.c.at, last.c.at) > 110)) || far.find((q) => !q.used); if (!k) continue; k.used = true; last = k; out.push({ id: t.id, key: k.c.key, at: k.c.at, name: (k.c.town || k.c.mark).name, metres: k.d }); }
  }
  for (const t of X.treasures.filter((q) => q.from)) { const l = lairsAround(world).find((q) => q.def.boss === t.from); if (l) out.push({ id: t.id, key: l.key, at: l.at, name: l.def.name, metres: gap(l.at, first), foe: t.from }); }
  out.sort((p, q) => p.metres - q.metres); nests.set(name, out); if (nests.size > 6) nests.delete(nests.keys().next().value); return out;
}
/** The lairs around the first gate, the closest first. */
function lairsAround(world) { const [x, z] = world.first.at, out = new Map(), far = world.size * 8; for (const [a, b] of [[0, 0], [far, 0], [-far, 0], [0, -far], [far, -far], [-far, -far]]) for (const l of world.lairsNear(x + a, z + b)) out.set(l.key, l); return [...out.values()].sort((p, q) => gap(p.at, [x, z]) - gap(q.at, [x, z])); }

/** How many treasures may come along, and which ones do. */
export const takes = (db, camp) => db.treasures.take[(camp.treasures || []).length >= db.treasures.third ? 1 : 0];

// ---- Leads: what to set out for ---------------------------------------------------------------------------
/** The leads on offer before a trip, the best to begin with first: { id, kind, icon, name, line, at, key, treasure, foe, n, reward }. They change with every trip. */
export function leadsFor(db, camp, world) {
  const X = db.treasures, Q = X.leads, kind = Object.fromEntries(Q.kinds.map((k) => [k.id, k])), found = camp.treasures || [], out = [], r = createRng(mix(camp.wild.seed, camp.trips, 977));
  const from = camp.wild.from ? world.cell(...camp.wild.from.split(',').map(Number)).at : world.first.at, words = (s, w) => s.replace(/\{(\w+)\}/g, (_, k) => w[k] ?? '');
  const add = (k, more = {}, w = {}) => out.push({ id: `${k.id}${more.treasure || more.key || ''}`, kind: k.id, icon: k.icon, n: k.n || 1, reward: k.reward || null, name: words(k.name, w), line: words(k.line, w), ...more });
  if (camp.trips < 1) { add(kind.first); return out; }
  // Always the closest treasure that is not found yet, so there is a next one to go for.
  const left = hiding(db, world).filter((t) => !found.includes(t.id) && !t.foe).map((t) => ({ ...t, d: gap(t.at, from) })).sort((a, b) => a.d - b.d).filter((t) => t.d < Q.farthest);
  const treasure = (t) => { const T = X.treasure[t.id]; add(kind.treasure, { key: t.key, at: t.at.slice(), treasure: t.id }, { treasure: T.name, place: low(t.name), does: T.does }); };
  if (left[0]) treasure(left[0]);
  const lairs = world.lairsNear(...from).filter((l) => camp.trips > 2 && gap(l.at, from) < 420).slice(0, 2), others = [];
  if (left.length > 2) others.push(() => treasure(left[1 + r.int(0, Math.min(2, left.length - 2))]));
  if (lairs.length) others.push(() => { const l = lairs[r.int(0, lairs.length - 1)], own = X.treasures.find((t) => t.from === l.def.boss && !found.includes(t.id)); add(kind.lair, { key: l.key, at: l.at.slice(), foe: l.def.boss, treasure: own?.id || null }, { foe: db.modes.foe[l.def.boss].name, place: low(l.def.name) }); });
  for (const id of ['nests', 'stars', 'quiet', 'chests', ...(camp.trips > 3 ? ['gloom'] : [])]) others.push(() => add(kind[id]));
  while (out.length < Q.offers && others.length) others.splice(r.int(0, others.length - 1), 1)[0]();
  return out;
}
const low = (name) => name.charAt(0).toLowerCase() + name.slice(1);
/** The lead a trip goes out with: the one that was picked, or else the first. */
export const leadOf = (db, camp, world) => { const list = leadsFor(db, camp, world); return list.find((l) => l.id === camp.lead) || list[0] || null; };

// ---- On a trip -----------------------------------------------------------------------------------------------
/** `luck` is this trip's own chance. `make`: { find, siege }. */
export function createHunt(sim, mode, world, luck, make) {
  const db = sim.db, X = db.treasures, C = X.chest, St = X.stars, F = mode.field, p = sim.player, T = db.trip, found = new Set(mode.kit.found || []), lead = mode.kit.lead ? { ...mode.kit.lead, count: 0, done: false } : null, places = hiding(db, world).filter((t) => !found.has(t.id));
  const hunt = { chests: [], star: null, trove: [], lead, opening: null, opened: 0, caught: 0, next: 0 }, r = createRng(mix(world.seed, luck, 991)), wait = ([a, b]) => r.range(a, b);
  hunt.next = wait(St.from);
  /** How many heartstones more everything holds by now. */
  hunt.more = () => X.stages[mode.stage].gives + mode.boon.hearts;
  /** The treasure that lies in a square, or null if it was found. */
  hunt.at = (key) => places.find((t) => t.key === key && !t.foe && !hunt.trove.includes(t.id))?.id || null;
  /** Is there one at this place that is not found yet, and which one: for the map and the compass. */
  hunt.places = () => places.filter((t) => !hunt.trove.includes(t.id));

  /** Stands a chest somewhere. What is in it: { treasure, hearts, finds: [id], food }. */
  hunt.chest = (pos, holds, more = {}) => { const c = { id: hunt.chests.length + 1, pos, yaw: 0, holds, open: false, t: 0, kind: holds.treasure ? 'treasure' : 'plain', ...more }; hunt.chests.push(c); return c; };
  const secondsOf = (c) => (c.kind === 'star' ? C.star : c.holds.treasure ? C.treasure : C.seconds);
  hunt.near = () => { let best = null, least = C.reach; for (const c of [...hunt.chests, hunt.star]) if (c && !c.open && !(c.kind === 'star' && c.falls > 0)) { const d = d2(c.pos, p.pos); if (d < least) { least = d; best = c; } } return best; };
  /** Begin to open one. It opens by itself while the player stays with it. */
  hunt.open = (c) => { if (!c || c.open || hunt.opening === c) return null; hunt.opening = c; c.t = 0; F.say('opening', { pos: c.pos.slice(), kind: c.kind }); return c; };
  /** Everybody who hears it comes to look, unless it is done quietly. */
  function noise(at) { if (mode.sneak.quiet() && mode.sneak.unseen) return false; let n = 0; for (const f of F.foes) if (!f.dead && !f.def.still && !f.def.big && !f.asleep && !f.hunt && d2(f.pos, at) < C.loud) { f.hunt = true; f.weary = 0; f.think = 0; n += 1; } return n > 0; }
  function score(what, more = 1) {
    if (!lead || lead.done || lead.kind !== what) return; lead.count = Math.min(lead.n, lead.count + more); if (lead.count < lead.n) { F.say('leadStep', { count: lead.count, n: lead.n }); return; }
    lead.done = true; F.say('leadDone', { name: lead.name, reward: lead.reward, pos: p.pos.slice() });
  }
  hunt.score = score;
  function treasure(id, pos) { if (!id || hunt.trove.includes(id) || found.has(id)) return false; hunt.trove.push(id); F.say('treasure', { id, name: X.treasure[id].name, does: X.treasure[id].does, pos: pos.slice() }); if (lead?.treasure === id) score('treasure'); return true; }
  hunt.take = treasure;
  function spill(c) {
    const H = c.holds, star = c.kind === 'star', n = (H.hearts || 0) + (star ? 0 : hunt.more()), list = [...Array.from({ length: n }, () => 'heartstone'), ...(H.finds || [])];
    c.open = true; c.at = sim.time; mode.kit.link?.act('open', c.kind === 'star' ? 'star' : c.id); hunt.opening = null; if (star) { hunt.caught += 1; hunt.star = null; hunt.next = wait(St.every); } else hunt.opened += 1;
    F.say(star ? 'starTaken' : 'chestOpen', { pos: c.pos.slice(), hearts: n, treasure: !!H.treasure }); treasure(H.treasure, c.pos);
    if (!star) mode.brews?.found(c.pos, !!H.treasure); // a page of a recipe
    list.forEach((id, i) => { const a = c.yaw + ((i + 0.5) / list.length - 0.5) * 3.6, d = 1.5 + (i % 2) * 0.6; make.find(id, [c.pos[0] + Math.sin(a) * d, 0, c.pos[2] + Math.cos(a) * d], 1); });
    score(star ? 'stars' : 'chests');
  }
  /** Somebody else got to the star first (several players). */
  hunt.gone = () => { hunt.star = null; hunt.next = wait(St.every); };
  /** What a big foe leaves the first time one of its kind is beaten. */
  hunt.beaten = (f) => { const t = X.treasures.find((q) => q.from === f.kind); if (t) treasure(t.id, f.pos); if (lead?.foe === f.kind) score('lair'); };

  /** Somewhere not far off where one can stand. */
  function landing() {
    for (let k = 0; k < 24; k++) {
      const a = r.range(0, 6.283), d = r.range(...St.near), x = p.pos[0] + Math.sin(a) * d, z = p.pos[2] + Math.cos(a) * d; if (world.heightAt(x, z) < 0.5 || world.steepAt(x, z, 2) > 0.5 || world.haven(x, z) || inside(sim.solids, [x, 0, z], 1.6)) continue; return [x, 0, z];
    }
    return null;
  }
  function stars(dt) {
    const s = hunt.star; if (s) {
      if (s.falls > 0) { s.falls -= dt; if (s.falls <= 0) { F.say('starDown', { pos: s.pos.slice() }); const who = St.draws[mode.stage]; if (Object.keys(who).length) make.siege(who, s.pos, false); } return; }
      s.left -= dt; if (s.left <= 0) { if (hunt.opening === s) hunt.opening = null; hunt.star = null; hunt.next = wait(St.every); F.say('starGone', { pos: s.pos.slice() }); } return;
    }
    if (mode.stage < St.stage || mode.waking || mode.haven || mode.drone.flying || mode.big()) return; if ((hunt.next -= dt) > 0) return;
    const pos = landing(); if (!pos) { hunt.next = 6; return; }
    const left = hunt.places().filter((t) => !t.foe), lucky = left.length && r.next() < St.treasure[mode.stage] ? left[r.int(0, Math.min(5, left.length - 1))].id : null, ids = T.early.ids;
    hunt.star = { id: 'star', kind: 'star', pos, yaw: Math.atan2(pos[0] - p.pos[0], pos[2] - p.pos[2]) + r.range(-0.7, 0.7), open: false, t: 0, falls: St.falls, left: St.seconds, holds: { treasure: lucky, hearts: St.hearts[mode.stage] + mode.boon.hearts, finds: Array.from({ length: St.finds }, () => ids[r.int(0, ids.length - 1)]) } }; F.say('star', { pos: pos.slice(), seconds: St.falls });
  }
  let calm = 0, hp = 0, again = mode.boon.again;
  /** A fall is not always the end: true if the player got up again. */
  hunt.saved = () => { if (again < 1) return false; again -= 1; const max = p.rt.maxHp; p.state = 'active'; p.rt.dead = false; p.rt.hp = max * 0.5; p.rt.stun = 0; p.safe = 2.5; for (const id in F.on) delete F.on[id]; for (const f of F.foes) if (!f.dead && !f.def.still && !f.def.big && d2(f.pos, p.pos) < 7) { f.stun = Math.max(f.stun || 0, 2.2); f.act = null; } F.say('again', { pos: p.pos.slice() }); return true; };
  hunt.step = (dt) => {
    const c = hunt.opening; if (c) { if (d2(c.pos, p.pos) > C.stray || c.open) { hunt.opening = null; c.t = 0; } else { const was = c.t; c.t += dt / secondsOf(c); if (was < 0.35 && c.t >= 0.35 && noise(c.pos)) F.say('chestHeard', { pos: c.pos.slice() }); if (c.t >= 1) spill(c); } }
    if (!mode.kit.link) stars(dt); if (lead?.kind === 'gloom' && mode.stage >= X.stages.length - 1) score('gloom');
    calm = p.rt.hp < hp - 0.01 ? 0 : calm + dt; if (mode.boon.mend && calm > 6 && p.rt.hp < p.rt.maxHp) p.rt.hp = Math.min(p.rt.maxHp, p.rt.hp + mode.boon.mend * dt); hp = p.rt.hp;
  };
  /** The unfound treasure the ice needle points at, or null. */
  hunt.sensed = () => { if (!mode.boon.sense) return null; let best = null, least = mode.boon.sense; for (const t of hunt.places()) { const d = gap(t.at, [p.pos[0], p.pos[2]]); if (d < least) { least = d; best = t; } } return best; };
  return hunt;
}

/** What a trip brought besides the sack. Only who comes home keeps it. */
export function bringHome(db, camp, r, safe, store) {
  const out = { treasures: [], lead: null }; camp.treasures ??= []; camp.along ??= [];
  if (safe) {
    for (const id of r.trove || []) if (!camp.treasures.includes(id)) { camp.treasures.push(id); out.treasures.push(id); if (camp.along.length < takes(db, camp)) camp.along.push(id); }
    if (r.lead?.done) { out.lead = r.lead; for (const [id, n] of Object.entries(r.lead.reward || {})) store(camp, id, n); camp.leadsDone = (camp.leadsDone || 0) + 1; }
  }
  camp.lead = null; return out;
}
