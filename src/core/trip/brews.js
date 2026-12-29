// Recipes: three finds mixed into something stronger. There are two kinds of it, and no more: a drink works for a short
// while on you or your friend, and something big to throw works once. A recipe is known once its page is found (chests in
// ruins, golden ones and the hoards of the big foes hold them) or once somebody hit on it at the research station at home.
// A page that is found is known for good, after a fall as well. Names and numbers are in data/recipes.json.

import { put, contents, free } from './bag.js';

const d2 = (a, b) => Math.hypot(a[0] - b[0], a[2] - b[2]);
/** The finds a recipe can be made of: whatever grows or lies about out there. */
export const PARTS = ['ash', 'marshWater', 'stoneDust', 'glowResin', 'bitterroot', 'shadeMoss'];

/** How the page for the last step of a staff (one of the four kinds) is called among the recipes. */
export const staffKey = (id) => `staff/${id}`;
const same = (a, b) => PARTS.every((id) => (a[id] || 0) === (b[id] || 0));
export const countOf = (ids) => ids.reduce((out, id) => { out[id] = (out[id] || 0) + 1; return out; }, {});
/** What three finds make, or null. */
export const brewOf = (db, ids) => { const n = countOf(ids); return db.recipes.brews.find((b) => same(b.needs, n)) || null; };
/** How close three finds come to a recipe nobody knows yet: how many of them belong together. */
export function hintOf(db, known, ids) {
  const n = countOf(ids); let most = 0;
  for (const b of db.recipes.brews) if (!known.includes(b.id)) most = Math.max(most, PARTS.reduce((s, id) => s + Math.min(n[id] || 0, b.needs[id] || 0), 0));
  return most;
}

/** `ids`: the recipes that were known when the trip began. */
export function createBrews(sim, mode, ids = []) {
  const db = sim.db, R = db.recipes, T = db.trip, F = mode.field, p = sim.player, bag = mode.bag, say = F.say;
  const known = new Set(ids), B = { known, pages: [], drunk: null, left: 0, blows: 0, clouds: [], made: 0 };
  const out = (f) => f.dead || f.under || f.asleep || f.turned, around = (pos, r) => F.foes.filter((f) => !out(f) && d2(f.pos, pos) - f.radius <= r), spot = (f) => [f.pos[0], f.size * 0.5, f.pos[2]];

  // ---- Pages -----------------------------------------------------------------------------------------
  /** A page of a recipe that is not known yet and lies this far out, or null if there is none left. */
  B.pageFor = (tier) => { const list = R.brews.filter((b) => b.from <= tier && !known.has(b.id)); return list.length ? sim.rng.pick(list) : null; };
  /** What a staff needs for its last step stands on a page of its own. The one of the staff in the player's hands comes first. */
  const mine = db.builds.staff[mode.kit.staff]?.kind, staffPage = () => { const list = Object.keys(R.staffs).filter((id) => !known.has(staffKey(id))); if (!list.length) return null; const id = list.includes(mine) ? mine : sim.rng.pick(list), it = db.builds.kind[id]; return { id: staffKey(id), name: `The last step of the ${it.name.toLowerCase()}`, does: '', staff: id }; };
  B.learn = (b, pos) => { if (!b || known.has(b.id)) return false; known.add(b.id); B.pages.push(b.id); say('page', { id: b.id, name: b.name, does: b.does, staff: b.staff || null, pos: pos.slice() }); return true; };
  /** A chest was opened, or a big foe beaten. `sure`: there is a page in it. The first one of all always has one. */
  B.found = (pos, sure = false, big = false) => { const tier = db.lands.tiers.indexOf(mode.tierHere()), first = known.size <= R.start.length; 
    if (tier >= R.rare.far && !sure && sim.rng.chance(R.rare.chest)) mode.leave(sim.rng.pick(db.materialList.filter((m) => m.rare)).id, pos, 1);
    if (!sure && !first && !sim.rng.chance(R.pages.chest)) return false; if (sure && !first && (tier > 0 || big) && !known.has(staffKey(mine))) return B.learn(staffPage(), pos);
    return B.learn(B.pageFor(tier + (sure ? 1 : 0)) || (sure ? staffPage() : null), pos);
  };
  /** A big foe is beaten: what only it has, and a page. */
  B.beaten = (f) => { const id = R.rare[f.kind]; if (id) mode.leave(id, f.pos, R.rare.leaves); B.found(f.pos, true, true); };

  // ---- Mixing ------------------------------------------------------------------------------------------
  /** Nobody mixes with somebody at their throat. */
  B.calm = () => p.state === 'active' && !mode.drone.flying && !mode.big() && !F.foes.some((f) => f.hunt && !out(f) && d2(f.pos, p.pos) < R.pages.calm);
  /** Why something cannot be mixed now: 'page', 'needs', 'hunted', 'room', or null. */
  B.whyNot = (id) => {
    const b = db.recipes.brew[id], have = contents(bag).things; if (!b || !known.has(id)) return 'page';
    if (Object.entries(b.needs).some(([k, n]) => (have[k] || 0) < n)) return 'needs';
    if (!B.calm()) return 'hunted';
    const frees = Object.entries(b.needs).some(([k, n]) => { const piles = bag.items.filter((it) => it.id === k), rest = have[k] - n; return Math.ceil(rest / T.sack.stack) < piles.length; });
    return frees || free(T, bag) > 0 || bag.items.some((it) => it.id === id && it.n < T.sack.stack) ? null : 'room';
  };
  B.mix = (id) => {
    if (B.whyNot(id)) return false; const b = db.recipes.brew[id];
    for (const [k, n] of Object.entries(b.needs)) { const all = contents(bag).things[k] - n; bag.items = bag.items.filter((it) => it.id !== k); put(T, bag, k, all); }
    put(T, bag, id, 1); B.made += 1; say('mixed', { id, name: b.name, pos: p.pos.slice() }); return true;
  };

  // ---- Drinks: one at a time, and only for a moment --------------------------------------------------------
  /** One drink at a time: a new one takes the place of the old. */
  B.drink = (b) => {
    stop(); B.drunk = b; B.left = b.seconds; B.blows = b.blows || 0; say('drank', { id: b.id, name: b.name, pos: p.pos.slice(), color: b.color });
    if (b.heals) mode.abilities.mend(b.heals, 'drink');
    if (b.mends) for (const u of F.units) if (!u.dead) { u.hp = Math.min(u.max, u.hp + u.max * b.mends); say('mended', { pos: spot(u) }); }
  };
  let speed = 1; const stop = () => { if (!B.drunk) return; p.boon.speed /= speed; speed = 1; B.drunk = null; B.left = 0; B.blows = 0; };
  /** How much quicker the player strikes. */
  B.quick = () => B.drunk?.quick || 1;
  /** A blow is on its way to the player: true if it bounces off. */
  B.bounces = () => { if (!(B.blows > 0)) return false; B.blows -= 1; say('bounced', { pos: p.pos.slice(), left: B.blows }); if (!B.blows) stop(); return true; };
  /** How much harder somebody hits: the friends, while the honey lasts. */
  B.power = (who) => (B.drunk?.friend && who !== F.staffName && mode.friends.groups.some((g) => g.def.name === who) ? B.drunk.friend : 1);
  let arcing = false; const dealt = F.onDealt;
  F.onDealt = (f, n, who, quiet) => {
    dealt?.(f, n, who, quiet); const A = B.drunk?.arc; if (!A || arcing || quiet || who !== F.staffName || !(n > 0)) return; arcing = true;
    let from = f; const seen = new Set([f]); for (let i = 0; i < A.jumps; i++) { const b = F.foes.filter((o) => !seen.has(o) && !out(o) && d2(o.pos, from.pos) - o.radius < A.reach).sort((x, y) => d2(x.pos, from.pos) - d2(y.pos, from.pos))[0]; if (!b) break; seen.add(b); say('jump', { from: spot(from), to: spot(b), color: B.drunk.color }); F.hurtFoe(b, n * A.damage, { from: from.pos, status: 'charged', gain: A.gain, who: B.drunk.name, mine: true }); from = b; }
    arcing = false;
  };

  // ---- Big things to throw -------------------------------------------------------------------------------------
  /** One of them comes down at `q`. `k`: how much it counts, from the sling. */
  B.land = (b, q, { power = 1, wider = 1 } = {}) => {
    const r = b.radius * wider * p.boon.wide, name = b.name; say('bigThrow', { id: b.id, pos: q.slice(), radius: r, seconds: b.seconds || b.holds || 0 });
    if (b.turns) { for (const f of around(q, r)) { if (f.def.big || f.def.still) continue; f.turned = { left: b.seconds, damage: b.turns * power, who: name }; f.stun = 0; f.act = f.move = f.taunt = null; if (F.mark === f) F.release(); } return; }
    if (b.holds) {
      const held = around(q, r); for (const f of held) F.freeze(f, b.holds + 0.3, name);
      F.after(b.holds, () => { say('iceBreaks', { pos: q.slice(), radius: r }); for (const f of held) if (!out(f)) F.hurtFoe(f, b.damage * power, { from: q, who: name, mine: true, knock: 3, smash: true }); }); return;
    }
    if (b.pulls || b.bolts) { B.clouds.push({ b, pos: q.slice(), radius: r, left: b.seconds, total: b.seconds, next: 0.25, power }); return; }
    for (const f of around(q, r)) F.hurtFoe(f, b.damage * power, { from: q, status: b.status, gain: b.gain, knock: b.knock || 0, who: name, mine: true });
    if (b.all) F.hurtOwn(q, r, { damage: b.damage, knock: b.knock || 0 });
  };
  function clouds(dt) {
    for (const c of B.clouds) {
      c.left -= dt; const { b, pos } = c;
      if (b.pulls) for (const f of around(pos, c.radius)) { if (f.def.big || f.def.still) continue; const d = d2(f.pos, pos) || 1, v = (f.def.heavy ? 3 : 7) * Math.min(1, d / 1.5), s = d > 0.9 ? 0.55 : 0; f.vel[0] = ((pos[0] - f.pos[0]) * v - (pos[2] - f.pos[2]) * v * s) / d; f.vel[2] = ((pos[2] - f.pos[2]) * v + (pos[0] - f.pos[0]) * v * s) / d; f.stun = Math.max(f.stun, 0.12); }
      if ((c.next -= dt) > 0) continue; c.next = b.bolts ? b.seconds / b.bolts : 0.6; const list = around(pos, c.radius);
      if (b.bolts) { const f = list.length ? sim.rng.pick(list) : null, a = sim.rng.range(0, 6.283), k = sim.rng.range(0, c.radius), at = f ? f.pos : [pos[0] + Math.sin(a) * k, 0, pos[2] + Math.cos(a) * k]; say('bigBolt', { pos: [at[0], 0.5, at[2]], size: 0.8 }); for (const o of list) if (o !== f) F.touch(o, 'wet', 0.5, false, null, b.name); if (f) { F.hurtFoe(f, b.damage * c.power, { from: pos, status: 'charged', gain: 1, who: b.name, mine: true }); if (!f.dead && !f.def.big) f.stun = Math.max(f.stun, 0.4); } } else for (const f of list) F.hurtFoe(f, b.damage * c.power, { from: pos, status: b.status, gain: b.gain, who: b.name, mine: true });
    }
    if (B.clouds.length) B.clouds = B.clouds.filter((c) => c.left > 0);
  }

  let trail = null;
  B.step = (dt) => {
    clouds(dt); const b = B.drunk; if (!b) return;
    if ((B.left -= dt) <= 0) { stop(); say('wornOff', { name: b.name, pos: p.pos.slice() }); return; }
    if (b.speed && speed === 1) { speed = b.speed; p.boon.speed *= speed; }
    if (b.trail && p.onGround && (!trail || d2(trail, p.pos) > b.trail.every)) { trail = p.pos.slice(); F.addPatch({ status: b.trail.status, radius: b.trail.radius, seconds: b.trail.seconds, who: b.name, by: `tea${B.step.n = (B.step.n || 0) + 1}` }, trail); }
    if (b.chill) for (const f of around(p.pos, b.chill.radius)) if (!(f.thaw > 0)) F.freeze(f, b.chill.seconds, b.name);
    if (b.special) F.cooldowns.special = Math.max(0, (F.cooldowns.special || 0) - dt * (b.special - 1));
  };
  B.stop = stop;
  return B;
}
