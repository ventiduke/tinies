// The friends that come along on a trip. Each starts at the level it was trained to at home, and the level
// is also its health: one that grows shrinks a level when it is beaten down, one that splits loses a
// body. Nothing comes back by itself. Food is shared out, heals first, and what is left over counts
// towards the next level. With no level left to lose a friend is out cold until it has eaten enough.
// Everyone goes out plain. At levels 1, 3 and 5 it learns an ability (abilities.js), at 2, 4 and 6 it is offered cards from the pack: evolutions
// (mountain.js), which can take the other path and have knacks, or plain ones, which only heal it.

import { evolution, idOf, twistsOf } from './mountain.js';

const PLAIN = [];
const d2 = (a, b) => Math.hypot(a[0] - b[0], a[2] - b[2]);

/** A friend's numbers with those of its evolution worked in. `form` is an evolution, a form of data/trip.json, or null.
 *  `cards` is how many it has grown on: each after the first makes it stronger. */
export function friendDef(db, species, form = null, cards = 1) {
  const base = db.trip.friend[species], id = idOf(db, species, form), E = id && evolution(db, id), m = E?.mods || {}, more = E ? db.mountain.pack.again ** (cards - 1) : 1;
  return {
    ...base, name: E?.name || db.species[species].name, form: id, path: E?.path || base.path, per: E?.per || 1, knacks: E?.knacks || [], twists: E?.twists || PLAIN, does: E ? E.line || '' : base.does, floor: E?.floor || 0,
    hp: base.hp * (m.hp || 1) * more, damage: base.damage * (m.damage || 1) * more, rate: base.rate * (m.rate || 1), speed: base.speed * (m.speed || 1), scale: (m.size || 1) * (1 + 0.05 * (cards - 1)),
    status: base.status !== undefined ? base.status : db.modes.kind[base.like].status, smash: base.smash !== undefined ? base.smash : !!db.modes.kind[base.like].smash,
  };
}
/** What one body of a friend is worth at a level. */
export function bodyAt(db, def, level) {
  const L = db.trip.levels, n = level - 1, k = L[def.path], grow = def.path === 'grow';
  return { max: def.hp * L.sturdy * (1 + k.hp * n), damage: def.damage * (1 + k.damage * n), scale: def.scale * (grow ? 1 + k.size * n : 1), count: grow ? 1 : 1 + def.per * n, firm: grow && level >= L.firmAt };
}
/** The level a number of bodies stands for. */
export const levelOf = (def, bodies) => 1 + Math.ceil((bodies - 1) / def.per);
/** What a level brings: 'ability' (data/builds.json), 'card' (a choice from the pack), or null. */
export const gainAt = (db, level) => { const P = db.mountain?.pack; return db.builds.learn.includes(level) ? 'ability' : P && level >= P.from && (level - P.from) % P.every === 0 ? 'card' : null; };
export const foodFor = (db, level) => db.trip.levels.first + db.trip.levels.step * (level - 1);

/** `pack` is the evolutions that were packed. Plain cards fill it up. */
export function createFriends(sim, F, party, rest = null, pack = []) {
  const db = sim.db, T = db.trip, L = T.levels, M = db.modes;
  const groups = party.map((a) => ({ animal: a.id, species: a.species, def: friendDef(db, a.species, a.form), cards: a.form ? 1 : 0, owed: 0, hand: null, level: a.start || 1, best: a.start || 1, love: { health: 0, learn: 0, ...a.love }, xp: 0, out: false, wake: 0 }));
  let rested = rest?.seconds || 0; // they hit harder until it has worn off
  const mine = (g) => F.units.filter((u) => u.group === g && !u.dead);
  const beside = () => { const p = sim.player, a = (p.face ?? p.yaw) + sim.rng.range(0.5, 1.2) * (sim.rng.next() < 0.5 ? -1 : 1); return [p.pos[0] + Math.sin(a) * 2.6, 0, p.pos[2] + Math.cos(a) * 2.6]; };

  function numbers(g) {
    const d = g.def, b = bodyAt(db, d, g.level), k = d.knacks.find((q) => q.kind === 'guard');
    return { max: b.max * (1 + g.love.health), damage: b.damage * (1 + (g.love.damage || 0)) * (rested > 0 ? 1 + rest.damage : 1), scale: b.scale, firm: b.firm, steady: b.firm || d.smash, radius: d.radius * b.scale, size: d.radius * 1.8 * b.scale, splash: d.splash ? d.splash * (0.7 + 0.3 * b.scale) : 0, lure: k?.lure || 0, armor: k?.armor || 0 };
  }
  function join(g, pos, share = 1) {
    const d = g.def, agent = sim.spawn(g.species, { faction: 'player', pos }), s = numbers(g);
    agent.form = d.form; agent.card = { ...agent.card, name: d.name };
    const u = F.addUnit(d.like, pos, { rate: d.rate, range: d.range, speed: d.speed, gain: d.gain, status: d.status, smash: d.smash, who: d.name, attack: d.attack || M.kind[d.like].attack, hover: 0, agent, group: g, flank: true, blows: 0, knackIn: 0, ...s, hp: s.max * share });
    u.order = F.order;
    return u;
  }
  for (const g of groups) for (let i = 0; i < bodyAt(db, g.def, g.level).count; i++) join(g, beside());

  // ---- The pack -------------------------------------------------------------------------------
  const P = db.mountain.pack, luck = pack.length ? sim.rng.fork() : null, deck = luck ? [...pack, ...Array(Math.max(0, P.cards - pack.length)).fill(null)] : [];
  const mix = () => { for (let i = deck.length - 1; i > 0; i--) { const j = luck.int(0, i); [deck[i], deck[j]] = [deck[j], deck[i]]; } };
  const fits = (g, id) => !id || id.startsWith(`${g.species}/`), any = (g) => deck.some((id) => id && fits(g, id));
  /** Another evolution, in the middle of it all. It keeps its level and how healthy it was. */
  function become(g, form) {
    const same = g.def.form === form, old = mine(g), health = old.length ? old.reduce((n, u) => n + u.hp / u.max, 0) / old.length : 1, at = old[0]?.pos || beside();
    g.cards += 1; g.def = friendDef(db, g.species, form, g.cards);
    const d = g.def, s = numbers(g), want = bodyAt(db, d, g.level).count;
    old.slice(want).forEach((u) => { u.dead = true; });
    for (const u of old.slice(0, want)) { Object.assign(u, { rate: d.rate, speed: d.speed, who: d.name, blows: 0, knackIn: 0, ...s, hp: s.max * health }); u.agent.form = d.form; u.agent.card = { ...u.agent.card, name: d.name }; }
    if (old.length) for (let i = old.length; i < want; i++) join(g, [at[0] + sim.rng.range(-0.7, 0.7), 0, at[2] + sim.rng.range(-0.7, 0.7)], health);
    F.say('evolved', { pos: at.slice(), name: d.name, species: g.species, form: d.form, floor: d.floor, cards: g.cards, same, twist: (!same && twistsOf(db, evolution(db, form)).find((t) => (t.level || 1) <= g.best)) || null, status: d.status, radius: L.nova.radius });
  }
  /** What a friend can choose from, the same until it has chosen: a few cards, null for a plain one. Null if it has no choice to make. */
  function offer(g) {
    if (!g.owed || !any(g)) { g.owed = 0; return (g.hand = null); }
    if (!g.hand) { mix(); const all = deck.filter((id) => fits(g, id)), one = all.find((id) => id); g.hand = [one, ...all.filter((id, i) => i !== all.indexOf(one)).slice(0, P.shown - 1)]; } // there is always one that changes something
    return g.hand;
  }
  /** Take the card at a place of the hand. It leaves the pack. */
  function take(g, i) {
    const hand = offer(g); if (!hand || i < 0 || i >= hand.length) return false;
    const id = hand[i]; deck.splice(deck.indexOf(id), 1); g.hand = null; g.owed -= 1;
    if (id) become(g, id); else { for (const u of mine(g)) { u.hp = u.max; F.say('mended', { pos: [u.pos[0], u.size, u.pos[2]] }); } } // a plain card: it stays as it is, and catches its breath
    return true;
  }
  /** Who has a choice to make. Drawing nothing but plain cards is no choice: it passes by itself. */
  const choosing = () => groups.filter((g) => { const had = !!g.hand; while (offer(g) && g.hand.every((id) => !id)) { take(g, 0); F.say('plainCards', { name: g.def.name }); } if (g.hand && !had) F.say('choose', { name: g.def.name, species: g.species }); return !!g.hand; });
  const turns = (level) => Math.floor((level - (P.from - P.every)) / P.every); // how many choices came with the levels up to this one
  if (luck) for (const g of groups) g.owed = Math.max(0, turns(g.level)); // the levels it was trained to count
  if (rested > 0) F.say('rested', { seconds: rest.seconds });

  function levelUp(g) {
    g.level += 1; if (luck && g.level > g.best && turns(g.level) > turns(g.level - 1)) g.owed += 1;
    g.best = Math.max(g.best, g.level);
    const s = numbers(g), list = mine(g), lead = list[0];
    for (const u of list) { const k = u.hp / u.max; Object.assign(u, s); u.hp = s.max * k; }
    const want = bodyAt(db, g.def, g.level).count, at = lead ? lead.pos : beside();
    for (let i = list.length; i < want; i++) join(g, [at[0] + sim.rng.range(-0.7, 0.7), 0, at[2] + sim.rng.range(-0.7, 0.7)]);
    // Growing up is a moment: it throws back whoever is close, and leaves its mark on them.
    const N = L.nova; for (const f of F.foes) if (!f.dead && d2(f.pos, at) - f.radius <= N.radius) F.hurtFoe(f, N.damage, { from: at, knock: N.knock, status: g.def.status, gain: 1, who: g.def.name });
    F.say('level', { pos: at.slice(), level: g.level, name: g.def.name, path: g.def.path, species: g.species, radius: N.radius, status: g.def.status });
  }
  /** One level less: smaller and weaker, or a body fewer. What it had eaten towards the next is mostly gone. */
  function levelDown(g, at, level) {
    g.level = level; g.xp = Math.min(g.xp * L.keepFood, foodFor(db, level) * L.keepFood);
    const s = numbers(g); for (const u of mine(g)) { const k = u.hp / u.max; Object.assign(u, s); u.hp = s.max * k; }
    F.say('levelLost', { pos: at.slice(), level, name: g.def.name, species: g.species });
  }
  /** How much of its health a friend has at this level, 0 to 1. */
  const health = (g) => { const list = mine(g); return list.length ? list.reduce((n, u) => n + u.hp / u.max, 0) / list.length : 0; };
  /** Food for everyone, shared. Wounds take it first. */
  function feed(n) {
    const each = n * L.share[Math.min(groups.length, L.share.length) - 1];
    for (const g of groups) {
      let food = each;
      if (g.out) { // out cold: it eats until it can stand again
        if ((g.wake += food) < L.wake) continue;
        food = g.wake - L.wake; g.out = false; g.wake = 0; g.level = 1; g.xp = 0;
        const at = beside(); for (let i = 0; i < bodyAt(db, g.def, 1).count; i++) join(g, at, L.wakeShare); F.say('awake', { pos: at, name: g.def.name });
      }
      // The whole of its health costs as much as a part of a level (`healCost`).
      const list = mine(g), full = foodFor(db, g.level) * L.healCost, need = (1 - health(g)) * full;
      if (need > 0.001) { const k = Math.min(1, food / need); for (const u of list) { u.hp += (u.max - u.hp) * k; } F.say('ate', { pos: list[0].pos.slice(), size: list[0].size }); food -= need; }
      if (food <= 0 || g.level >= L.most) { if (g.level >= L.most) g.xp = 0; continue; }
      g.xp += food * (1 + g.love.learn); while (g.level < L.most && g.xp >= foodFor(db, g.level)) { g.xp -= foodFor(db, g.level); levelUp(g); }
    }
  }

  // ---- Knacks ---------------------------------------------------------------------------------
  const around = (pos, radius, run) => { for (const f of F.foes) if (!f.dead && d2(f.pos, pos) - f.radius <= radius) run(f); };
  function onStrike(u, f) {
    if (!u.group) return;
    u.blows += 1; for (const k of u.group.def.knacks) knackOf(u, f, k);
  }
  function knackOf(u, f, k) {
    const { status, name } = u.group.def;
    if (k.kind === 'burst' && u.blows % k.every === 0) {
      const at = f.pos.slice(); F.say('knack', { kind: 'burst', pos: at, radius: k.radius, status });
      around(at, k.radius, (o) => F.hurtFoe(o, u.damage * k.damage, { from: u.pos, status, gain: 1, smash: k.smash, knock: k.knock || 0, who: name }));
    } else if (k.kind === 'chain') {
      let from = f; const seen = new Set([f]);
      for (let i = 0; i < k.jumps; i++) {
        let best = null, bd = k.reach; for (const o of F.foes) { if (o.dead || seen.has(o)) continue; const d = d2(o.pos, from.pos) - o.radius; if (d < bd) { bd = d; best = o; } }
        if (!best) break;
        seen.add(best); F.say('jump', { from: [from.pos[0], from.size * 0.5, from.pos[2]], to: [best.pos[0], best.size * 0.5, best.pos[2]], color: db.effects[status]?.color || '#f4ead0' });
        F.hurtFoe(best, u.damage * k.damage, { from: from.pos, status, gain: u.gain, who: name }); from = best;
      }
    } else if (k.kind === 'trail' && u.knackIn <= 0) { u.knackIn = k.every; F.addPatch({ status, radius: k.radius, seconds: k.seconds, who: name }, f.pos); }
  }
  /** One that grows is beaten down a level instead of falling, as long as it has one to lose. */
  function onDown(u) {
    const g = u.group; if (!g || g.def.path !== 'grow' || g.level < 2) return false;
    u.hp = u.max * L.keepHealth; u.safe = L.safe; levelDown(g, u.pos, g.level - 1);
    return true;
  }
  function onLost(u) {
    const g = u.group; if (!g) return;
    const left = mine(g).length;
    if (!left) { g.out = true; g.wake = 0; g.level = 1; g.xp = 0; F.say('outCold', { pos: u.pos.slice(), name: g.def.name, species: g.species }); } else if (levelOf(g.def, left) < g.level) levelDown(g, u.pos, levelOf(g.def, left));
    for (const k of g.def.knacks) if (k.kind === 'last') {
      F.say('knack', { kind: 'last', pos: u.pos.slice(), radius: k.radius, status: g.def.status });
      around(u.pos, k.radius, (f) => F.hurtFoe(f, k.damage * (1 + 0.35 * (g.level - 1)), { from: u.pos, status: g.def.status, gain: 1, knock: 4, who: g.def.name }));
      if (k.patch) F.addPatch({ status: g.def.status, radius: k.radius, seconds: k.patch, who: g.def.name }, u.pos);
    }
  }
  F.onStrike = onStrike; F.onUnitLost = onLost; F.onUnitDown = onDown;

  return {
    groups, feed, bodies: mine, health, offer,
    /** As above, and if there is another choice to make it is dealt at once. */
    take(g, i) { const ok = take(g, i); if (ok && luck) choosing(); return ok; },
    step(dt) {
      if (luck) choosing();
      if (rested > 0 && (rested -= dt) <= 0) { for (const g of groups) { const { damage } = numbers(g); for (const u of mine(g)) u.damage = damage; } F.say('restOver'); }
      for (const g of groups) {
        const k = g.def.knacks.find((q) => q.kind === 'mend'), all = mine(g), part = 1 / all.length; // several small ones mend no more than one
        for (const u of all) {
          u.knackIn = Math.max(0, (u.knackIn || 0) - dt);
          u.safe = Math.max(0, (u.safe || 0) - dt);
          if (k && (u.mendIn = Math.max(0, (u.mendIn || 0) - dt)) <= 0) {
            const near = F.units.filter((o) => !o.dead && o.hp < o.max && d2(o.pos, u.pos) <= k.radius), p = sim.player, me = p.rt.hp < p.rt.maxHp && d2(p.pos, u.pos) <= k.radius;
            if (!near.length && !me) continue;
            u.mendIn = k.every; for (const o of near) { o.hp = Math.min(o.max, o.hp + o.max * k.heal * part * (1 + 0.15 * (g.level - 1))); F.say('mended', { pos: [o.pos[0], o.size, o.pos[2]] }); }
            if (me) { p.rt.hp = Math.min(p.rt.maxHp, p.rt.hp + k.you * part); F.say('mended', { pos: [p.pos[0], 1, p.pos[2]] }); }
          }
        }
      }
    },
    /** The creatures on screen are ordinary ones. They stand where the units are. Returns them. */
    show() {
      const out = new Set();
      for (const u of F.units) {
        const a = u.agent; if (!a) continue; out.add(a);
        a.pos[0] = u.pos[0]; a.pos[2] = u.pos[2]; a.pos[1] = (a.card.body.locomotion === 'fly' ? 0.9 : 0) + (u.hop || 0); a.vel = u.vel; a.yaw = u.yaw; a.rt.scale = u.scale; a.on = u.on || null; a.numb = u.stun > 0; a.scared = u.fear > 0;
        a.rt.hp = Math.max(0.01, a.rt.maxHp * (u.hp / u.max)); if (u.lunge > 0.18) a.lastAttack = sim.time;
      }
      return out;
    },
  };
}
