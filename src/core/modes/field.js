// The world of a trip (trip/) and of the small-unit test modes: many simple units a side instead of
// a few creatures with cards. Units think for themselves and follow orders; foes are dark shapes with one trick each.
// Numbers come from data/modes.json. The renderer reads this state and never changes it.

import { keepOut } from '../solids.js';
import { clearView, goingAt } from '../trip/ground.js';
import { createFoeMoves, inReach, wayOut } from './foeMoves.js';

const TAU = Math.PI * 2, GOLD = 2.399963;
const d2 = (a, b) => Math.hypot(a[0] - b[0], a[2] - b[2]);
const turnTo = (o, x, z, dt, rate = 10) => { let d = Math.atan2(x, z) - o.yaw; d -= TAU * Math.round(d / TAU); o.yaw += d * Math.min(1, dt * rate); };

/**
 * `reactions` and `patches` (how often and how hard areas on the ground act) may be a place's own. `matchups` says
 * what each foe can hardly stand and what it shrugs off, and `own` what a throw does to our own (both in data/trip.json).
 */
export function createField(sim, { reactions = sim.db.modes.reactions, patches = null, matchups = null, own = null } = {}) {
  const M = sim.db.modes, T = M.field, rng = sim.rng;
  const F = {
    units: [], foes: [], shots: [], morsels: [], finds: [], strays: [], later: [],
    order: { id: 'free' },        // what everyone was last told
    mark: null,                   // the foe everyone was sent at
    spot: null,                   // or the place, if there was no foe there
    sight: null,                  // the foe the player is looking at
    brave: 0, wind: 0,            // seconds left of the two calls
    cooldowns: {}, twirl: null, attackCd: 0, sinceAttack: 9,
    felled: 0, lost: 0, eaten: 0, react: 0,
    on: {},                       // what is on the player, by status: seconds left
    onMorsel: null, onFelled: null, onUnitLost: null, onStrike: null, onReact: null, heals: 0,
    // What abilities change (trip/abilities.js): how much more a blow does, what is left of one that is on its way to one of ours.
    tally: { you: 0, friend: 0, other: 0 }, // who did how much harm
    favour: null, onHarm: null, onStruck: null, striker: null, wards: [], baits: [], quick: 1, clean: 0,
    orders: M.orders,             // what can be told. On a trip others take their place, and one with a `run` does that when it takes hold
  };
  F.orderOf = (id) => F.orders.find((o) => o.id === id) || null;
  const say = (what, more = {}) => sim.emit({ type: 'field', what, ...more });
  const after = (seconds, run) => F.later.push({ t: seconds, run });
  F.say = say; F.after = after;
  /** How fast one gets on that way: 1 on flat ground (trip/ground.js). */
  const going = (pos, x, z) => { const l = Math.hypot(x, z); return sim.ground && l > 0.05 ? goingAt(sim.ground, sim.db.lands.relief.climb, pos[0], pos[2], x / l, z / l) : 1; };
  /** On a trip some foes know more than in the test modes: `trip` in data/modes.json is laid over the rest. */
  const wildDefs = new Map(), defOf = (id) => { const k = M.foe[id]; if (!own || !k.trip) return k; if (!wildDefs.has(id)) wildDefs.set(id, { ...k, ...k.trip }); return wildDefs.get(id); };
  F.defOf = defOf;
  const mid = (o) => [o.pos[0], o.pos[1] + o.size * 0.5, o.pos[2]];
  const live = (o) => o && !o.dead;

  // ---- Making things ------------------------------------------------------------------------

  F.addUnit = (kindId, pos, more = {}) => {
    const k = M.kind[kindId];
    const u = {
      id: sim.nextId++, side: 'own', kind: kindId, def: k, pos: [pos[0], pos[1] || 0, pos[2]], vel: [0, 0, 0], yaw: rng.range(0, TAU),
      hp: k.hp, max: k.hp, damage: k.damage, rate: k.rate, range: k.range, speed: k.speed, size: k.size, radius: k.size * 0.42, hover: k.hover || 0, attack: k.attack, gain: k.gain,
      air: null, cd: rng.range(0, 0.6), think: rng.range(0, 0.25), target: null, order: { id: 'free' }, anchor: null, fear: 0, from: null, seed: rng.range(0, 99),
      lunge: 0, hurt: 0, slot: 0, dead: false, steady: !!k.steady, splash: 0, ...more,
    };
    F.units.push(u);
    return u;
  };
  F.addFoe = (id, pos, more = {}) => {
    const k = defOf(id), scale = more.scale || 1;
    const f = {
      id: sim.nextId++, side: 'foe', kind: id, def: k, pos: [pos[0], 0, pos[2]], vel: [0, 0, 0], yaw: rng.range(0, TAU), home: [pos[0], 0, pos[2]],
      hp: k.hp * scale, max: k.hp * scale, damage: k.damage, speed: k.speed, size: k.size * (k.still ? 0.85 + 0.15 * scale : 1), radius: k.radius, cd: rng.range(0, 0.8), think: rng.range(0, 0.3), target: null,
      move: null, moveCd: (k.move ? k.move.cooldown : 0) * rng.range(0.3, 0.7), stun: 0, held: 0, status: {}, rest: 0, hurt: 0, seed: rng.range(0, 99), born: F.time || 0,
      hunt: false, broodCd: 2, lunge: 0, dead: false, ...more,
    };
    keepOut(sim.solids, f.pos, f.radius);
    F.foes.push(f);
    return f;
  };
  F.addMorsel = (pos, more = {}) => { const a = rng.range(0, TAU), r = rng.range(0, 0.7); F.morsels.push({ id: sim.nextId++, pos: [pos[0] + Math.sin(a) * r, 0, pos[2] + Math.cos(a) * r], left: T.morselSeconds, seed: rng.range(0, 99), pull: 0, ...more }); };

  // ---- Harm ---------------------------------------------------------------------------------

  /** How well a kind of hit (a status, or 'smash') does against a foe: 1 well, -1 badly, 0 as always. */
  F.matchOf = (kind, type) => { const m = type && matchups?.foes[kind]; return !m ? 0 : m.weak.includes(type) ? 1 : m.tough.includes(type) ? -1 : 0; };
  /** What one of ours hits with. */
  F.typeOf = (u) => statusOf(u) || (smashOf(u) ? 'smash' : null);

  /** What gets through to a foe. Those that guard themselves (`guard`) are open while they rest after a blow or stumble.
   *  To a big foe: Its hide turns most of it while it is on its guard. Open, after a blow, or down, it is another matter. */
  F.openTo = (f) => (!f.def.big ? (!f.def.guard ? 1 : f.stun > 0 || f.held > 0 || f.act?.phase === 'rest' ? T.open : f.def.guard) : f.down > 0 ? M.big.down : f.act?.phase === 'rest' ? M.big.open : M.big.hide);
  F.hurtFoe = (f, amount, { from = null, status = null, gain = 0, smash = false, knock = 0, quiet = false, harvest = 1, who = null, cloud = null, mine = false, crit = false } = {}) => {
    if (!live(f) || f.under || f.turned) return; if (f.asleep) wakeUp(f);
    const match = quiet && !cloud ? 0 : F.matchOf(f.kind, cloud || status || (smash ? 'smash' : null)), through = F.openTo(f); if (match) amount *= match > 0 ? matchups.strong : matchups.weak;
    const force = amount * (own || !f.status.frozen ? 1 : 1.1) * (F.mark === f && who !== F.staffName ? F.orderOf('attack').power : 1) * (F.favour ? F.favour(f, { status, who, quiet }) : 1), dealt = force * through; // pointed out: everyone aims for its weak spot
    const by = quiet || !who ? null : mine || who === F.staffName ? 'you' : 'friend'; F.tally[by || 'other'] += Math.min(dealt, f.hp); f.seen = F.time || 0;
    f.hp -= dealt; f.hurt = 0.12; F.onDealt?.(f, dealt + Math.min(0, f.hp), who, quiet); if (!quiet) { f.hunt = true; f.sinceHurt = 0; f.weary = 0; }
    if (f.def.poise && !quiet) Moves.shake(f, force * (smash ? 1.7 : status ? 1 : 0.8) + (knock || 0) * 2);
    if (f.act?.phase === 'windup' && f.act.def.breaks && (f.act.taken = (f.act.taken || 0) + dealt) >= f.act.def.breaks) { say('broken', { pos: mid(f), id: f.id }); f.act = null; f.aloft = false; f.stun = 1.4; }
    if (f.move && f.def.move.breaks && (f.move.taken += dealt) >= f.def.move.breaks && f.move.phase === 'windup') { say('broken', { pos: mid(f), id: f.id }); f.move = null; f.moveCd = f.def.move.cooldown; f.stun = 1.6; }
    if (!quiet) say('hit', { pos: mid(f), damage: dealt, status, foe: f.kind, id: f.id, match, glance: through < 0.7 && !crit, by, who, size: f.size, crit });
    if (knock && !f.def.heavy && from) { const l = d2(f.pos, from) || 1; f.vel[0] += ((f.pos[0] - from[0]) / l) * knock; f.vel[2] += ((f.pos[2] - from[2]) / l) * knock; f.stun = Math.max(f.stun, 0.35); }
    if (f.hp <= 0) {
      f.dead = true; F.felled += 1;
      say('felled', { pos: mid(f), foe: f.kind, size: f.size, id: f.id, who: who || (quiet && f.status.burning?.who) || null });
      for (let i = 0; i < (F.dropsOf ? F.dropsOf(f) : f.def.drops) * harvest; i++) F.addMorsel(f.pos);
      if (f.def.splits) for (let i = 0; i < f.def.splits.count; i++) { const a = f.yaw + (i / f.def.splits.count) * TAU + 1.5; F.addFoe(f.def.splits.into, [f.pos[0] + Math.sin(a) * 0.9, 0, f.pos[2] + Math.cos(a) * 0.9], { hunt: true, fresh: 0.5, scale: f.max / f.def.hp, damage: M.foe[f.def.splits.into].damage * (f.damage / f.def.damage), square: f.square, vel: [Math.sin(a) * 6, 0, Math.cos(a) * 6] }); }
      F.onFelled?.(f, who || (quiet && f.status.burning?.who) || null); // whoever set it on fire felled it
      return;
    }
    if (status || smash) F.touch(f, status, gain, smash, from, who);
  };

  /** A status reaches a foe: it reacts with what is on it already, or adds up. */
  F.touch = (f, status, gain, smash = false, from = null, who = null) => {
    if (!live(f) || f.turned) return;
    if (f.rest <= 0) for (const r of reactions) {
      const on = f.status[r.on];
      if (on && on.k >= T.ripe && (r.by === status || (smash && r.by === 'smash'))) { F.onReact?.(r, f, on.who, who); react(f, r); return; }
    }
    if (!status) return;
    const s = f.status[status] ||= { k: 0, t: 0 }, was = s.k;
    s.k = Math.min(1, s.k + gain * (f.def.heavy ? 0.45 : 1)); s.t = T.statusSeconds; s.who = who || s.who;
    if (was < T.ripe && s.k >= T.ripe) say('took', { pos: mid(f), status, id: f.id });
  };

  function react(f, r) {
    f.rest = f.def.big ? M.big.reactionRest : T.reactionRest; delete f.status[r.on]; F.react += 1; if (f.solid > 0 && r.on === 'frozen') { f.solid = 0; f.stun = 0.5; } if (f.def.big) Moves.shake(f, r.damage * M.big.shaken); // it shakes a big one more than it hurts it
    const chain = [], struck = [{ foe: f, wait: 0 }];
    if (r.reach) { // it runs from one wet foe to the next
      const seen = new Set([f]), queue = [{ foe: f, depth: 0 }];
      while (queue.length) {
        const { foe: a, depth } = queue.shift();
        for (const b of F.foes) {
          if (seen.has(b) || b.dead || !b.status[r.on] || d2(a.pos, b.pos) - b.radius > r.reach) continue;
          seen.add(b); chain.push([mid(a), mid(b), depth * 0.08]); struck.push({ foe: b, wait: (depth + 1) * 0.08 }); queue.push({ foe: b, depth: depth + 1 });
        }
      }
    } else if (r.radius) for (const b of F.foes) if (b !== f && !b.dead && d2(f.pos, b.pos) - b.radius <= r.radius) struck.push({ foe: b, wait: 0.05 });
    sim.emit({ type: 'reaction', power: 1, id: r.id, name: sim.db.effects[r.id].name, pos: mid(f), chain, targetId: f.id, field: true });
    const at = f.pos.slice();
    if (r.patch) F.addPatch(r.patch, at);
    for (const s of struck) after(s.wait, () => {
      if (s.foe.dead) return;
      if (r.reach) delete s.foe.status[r.on];
      s.foe.rest = Math.max(s.foe.rest, T.reactionRest); if (r.stun) s.foe.stun = Math.max(s.foe.stun, r.stun);
      F.hurtFoe(s.foe, r.damage, { from: at, knock: r.knock || 0 });
    });
  }

  /** An area on the ground that keeps acting on foes. Thrown onto one it reacts with, it goes off at once. */
  F.addPatch = ({ status, radius, seconds, who = null, all = false, foe = false, by = null }, pos) => { // `all`: it does not care who stands in it
    const old = sim.zones.find((z) => z.ttl > 0 && z.statusId === status && z.foe === foe && !!z.all === all && (z.by || null) === by && d2(z.pos, pos) < z.radius * 0.8); // clouds do not pile up: the old one lasts longer
    if (old && seconds > 0) { old.ttl = Math.max(old.ttl, seconds); old.radius = Math.max(old.radius, radius); return old; }
    if (seconds > 0) { const z = sim.addZone({ statusId: status, pos, radius, ttl: seconds, side: 'player', airborne: status === 'toxic' }); z.who = who; z.all = all; z.foe = foe; z.by = by; z.hitTimer = patches?.every ?? 0.5; return z; }
    return null;
  };
  F.setOff = (status, pos, radius, who = null, all = false) => {
    for (const z of sim.zones) {
      const r = z.ttl > 0 && reactions.find((q) => q.on === z.statusId && q.by === status && q.radius);
      if (!r || d2(z.pos, pos) > z.radius + radius * 0.5) continue;
      z.ttl = 0; F.react += 1; F.onReact?.(r, null, z.who, who);
      const at = z.pos.slice();
      sim.emit({ type: 'reaction', power: 1, id: r.id, name: sim.db.effects[r.id].name, pos: [at[0], 0.5, at[2]], chain: [], field: true });
      for (const f of F.foes) if (!f.dead && d2(f.pos, at) - f.radius <= Math.max(r.radius, z.radius)) { f.rest = f.def.big ? M.big.reactionRest : T.reactionRest; F.hurtFoe(f, r.damage, { from: at, knock: r.knock || 0 }); }
      if (all || z.all) F.hurtOwn(at, Math.max(r.radius, z.radius), { damage: r.damage, knock: r.knock || 0, who: r.id });
      if (r.patch) F.addPatch({ ...r.patch, all: all || z.all }, at);
      return r;
    }
    return null;
  };
  function stepPatches(dt) {
    for (const z of sim.zones) {
      z.ttl -= dt; if (z.ttl <= 0 || (z.hitTimer -= dt) > 0) continue;
      z.hitTimer = patches.every;
      if (!z.foe && !F.mirror) for (const f of F.foes) if (!f.dead && d2(f.pos, z.pos) - f.radius <= z.radius) { const hurt = patches.damage[z.statusId] || 0; if (hurt) F.hurtFoe(f, f.def.big ? hurt * M.big.cloud : hurt, { quiet: true, cloud: z.statusId }); F.touch(f, z.statusId, patches.gain, false, z.pos, z.who); }
      if (z.all && !F.company) F.hurtOwn(z.pos, z.radius, { status: z.statusId });
    }
    sim.zones = sim.zones.filter((z) => z.ttl > 0);
  }

  // ---- What the player throws hits everybody -----------------------------------------------------
  const HOT = ['burning', 'toxic', 'frozen'];
  /** One that carries something itself does not mind it. */
  F.safeFrom = (u, status) => !!status && statusOf(u) === status;
  /** Our own, and the player, in the reach of something. `me` is true for the player. */
  F.caught = (pos, radius, status = null) => { const p = sim.player; return { units: F.units.filter((u) => !u.dead && !u.air && !F.safeFrom(u, status) && d2(u.pos, pos) - u.radius <= radius), me: p.state === 'active' && p.pos[1] < 1.2 && d2(p.pos, pos) - p.radius <= radius }; };
  F.hurtOwn = (pos, radius, { status = null, damage = 0, knock = 0, who = null } = {}) => {
    if (!own) return; if (F.company) { F.onOwn?.(pos, radius, { status, damage, knock, who }); return; } const { units, me } = F.caught(pos, radius, status);
    for (const u of units) { if (damage) F.hurtUnit(u, damage * own.share, pos, knock * 0.6, status || who || 'throw'); if (status && !u.dead) touchOwn(u.on ||= {}, status, u); }
    if (me) { if (damage) hurtMe(damage * own.you, pos, status || who || 'throw'); if (knock) sim.knockPlayer(pos, knock * 0.5); if (status) touchOwn(F.on, status, null); }
  };
  /** A status lands on one of ours, or on the player (`u` null). Two that react do so here as well. */
  function touchOwn(on, status, u) {
    if (F.clean > 0) return;
    const r = reactions.find((q) => q.by === status && on[q.on] > 0), at = u ? mid(u) : [sim.player.pos[0], 0.9, sim.player.pos[2]];
    if (r) {
      delete on[r.on]; sim.emit({ type: 'reaction', power: 0.6, id: r.id, name: sim.db.effects[r.id].name, pos: at, chain: [], field: true });
      if (u) { F.hurtUnit(u, r.damage * own.share, null, 0, r.id); if (r.stun) u.stun = Math.max(u.stun || 0, r.stun); } else { hurtMe(r.damage * own.you, null, r.id); if (r.stun) sim.player.rt.stun = Math.max(sim.player.rt.stun, r.stun * 0.6); }
      return;
    }
    const was = on[status] || 0, s = own.seconds[status] || 0; if (status === 'frozen' && was < -0.01) return; // just thawed: not again at once
    if (s) on[status] = Math.max(was, s); if (was <= 0) say('ownTook', { pos: at, status, id: u?.id ?? null, me: !u });
    if (own.stun[status] && was <= 0) { if (u) u.stun = Math.max(u.stun || 0, own.stun[status]); else sim.player.rt.stun = Math.max(sim.player.rt.stun, own.stun[status] * 0.6); }
    if (!u && status === 'frozen' && was <= 0) sim.player.rt.frozenLock = Math.max(sim.player.rt.frozenLock, s * 0.6);
  }
  function stepOwn(dt) {
    if (!own) return; const p = sim.player;
    const tick = (on, hurt) => { for (const id in on) { on[id] -= dt; if (on[id] > 0) { if (own.hurt[id]) hurt(own.hurt[id] * dt, id); } else if (id !== 'frozen' || on[id] < -own.thaw) delete on[id]; } };
    tick(F.on, (n, id) => { if (p.state === 'active') hurtMe(n * own.you, null, id, true); });
    for (const u of F.units) if (u.on && !u.dead) { tick(u.on, (n, id) => F.hurtUnit(u, n, null, 0, id, true)); }
  }
  let ache = 0;
  /** The player is hurt, or got out of the way. What burns or poisons is said now and then, not all the time. */
  function hurtMe(amount, from = null, why = null, slow = false) {
    const had = sim.player.rt.hp + (sim.player.rt.shield || 0), hit = sim.hurtPlayer(amount), damage = had - sim.player.rt.hp - (sim.player.rt.shield || 0); if (!own) return;
    if (!hit) { if (!slow && amount > 1) say('meMissed', { pos: [sim.player.pos[0], 1.2, sim.player.pos[2]], why }); return; }
    if (slow) { if ((ache += damage) < 2) return; }
    const sum = slow ? ache : damage; if (slow) ache = 0; if (sum > 0.05) say('meHurt', { pos: [sim.player.pos[0], 1.2, sim.player.pos[2]], damage: sum, share: sum / sim.player.rt.maxHp, from: from ? [from[0], 0, from[2]] : null, why, slow });
  }
  /** An area one of ours would rather not stand in, or null. */
  /** Before a blow lands they see it coming and step out of it, unless they were sent at that very foe: then they stay on it.
   *  Big foes and heavy blows (`heavy`) they only watch for when they were called back or told to spread out. That call is the player's. */
  function warned(u) {
    if (!own) return null;
    for (const f of F.foes) { const a = f.act; if (!a || a.phase !== 'windup' || F.mark === f || ((f.def.big || a.def.heavy) && !['gather', 'spread'].includes(u.order.id)) || a.t > a.total * 0.7 || Math.abs(f.pos[0] - u.pos[0]) > 16 || !inReach(f, a, u.pos, u.radius + 0.25)) continue; const w = wayOut(f, a, u.pos); if (w) return [u.pos[0] + w[0] * 2.5, 0, u.pos[2] + w[1] * 2.5]; }
    return null;
  }
  function hazard(u, pos, room = 0) { if (own) for (const z of sim.zones) if (z.all && z.ttl > 0 && HOT.includes(z.statusId) && !F.safeFrom(u, z.statusId) && d2(z.pos, pos) < z.radius + room) return z; return null; }

  /** `why` is the kind of foe that did it, a status, or a reaction: the screen says so. */
  F.hurtUnit = (u, amount, from = null, fling = 0, why = null, slow = false, toss = false) => {
    if (!live(u) || u.air || u.toss || u.safe > 0) return;
    amount *= 1 - (u.armor || 0);
    u.hp -= amount; if (!slow) u.hurt = 0.14; if (why) { u.why = u.why?.what === why && F.time - u.why.at < 1.5 ? { what: why, at: F.time, sum: u.why.sum + amount } : { what: why, at: F.time, sum: amount }; } if (own && amount > 0.5) say('hurt', { pos: mid(u), id: u.id, damage: amount, why });
    const G = M.big.toss; if (toss && fling >= G.from && from && u.hp > 0) { // sent flying: heavy ones half as far
      const l = d2(u.pos, from), a = l > 0.1 ? Math.atan2(u.pos[0] - from[0], u.pos[2] - from[2]) : rng.range(0, TAU), way = fling * G.way * (u.steady ? M.big.steady : 1) * rng.range(0.85, 1.15);
      u.toss = { t: 0, total: G.seconds, x: (Math.sin(a) * way) / G.seconds, z: (Math.cos(a) * way) / G.seconds, high: 0.5 + way * 0.17 }; u.target = null; say('tossed', { pos: mid(u), id: u.id });
    } else if (fling && !u.steady && from) { const l = d2(u.pos, from) || 1; u.vel[0] += ((u.pos[0] - from[0]) / l) * fling; u.vel[2] += ((u.pos[2] - from[2]) / l) * fling; }
    if (u.hp > 0 || F.onUnitDown?.(u)) return;
    u.dead = true; F.lost += 1;
    say('lost', { pos: mid(u), kind: u.kind, id: u.id });
    F.onUnitLost?.(u);
  };

  // ---- Orders -------------------------------------------------------------------------------

  /** The foe closest to where the player looks, seen from the camera over the shoulder. */
  F.lookFor = (cone = 0.16, far = 45) => F.lookAmong(F.foes, cone, far);
  /** The same for anything else that has a place: things that lie about, for whoever fetches. */
  F.lookAmong = (list, cone = 0.16, far = 45) => {
    const p = sim.player, aim = sim.aimDirection(), { side, back, height } = sim.eye;
    const eye = [p.pos[0] - Math.cos(p.yaw) * side - aim[0] * back, p.pos[1] + height - aim[1] * back, p.pos[2] + Math.sin(p.yaw) * side - aim[2] * back];
    let best = null, bestA = cone; const G = sim.ground, h0 = G ? G.heightAt(p.pos[0], p.pos[2]) : 0;
    for (const f of list) {
      if (f.dead || f.under || f.turned || f.taken || f.far || (f.asleep && f.def.hides)) continue;
      const c = f.def ? mid(f) : [f.pos[0], 0.4, f.pos[2]]; if (G) c[1] += G.heightAt(f.pos[0], f.pos[2]) - h0; const v = [c[0] - eye[0], c[1] - eye[1], c[2] - eye[2]], d = Math.hypot(...v);
      if (d2(f.pos, p.pos) > far) continue;
      const ang = Math.acos(Math.min(1, (v[0] * aim[0] + v[1] * aim[1] + v[2] * aim[2]) / d)) - Math.atan2(Math.max(f.radius || 0.5, 0.4), d);
      if (ang < bestA) { best = f; bestA = ang; }
    }
    return best;
  };

  /** The player twirls the staff. The order takes hold a moment later. */
  F.command = (id) => {
    const o = F.orderOf(id);
    if (F.twirl && o && F.twirl.done) F.nextOrder = id; // told while the staff still turns: right after it
    if (!o || F.twirl || (F.cooldowns[id] || 0) > 0 || sim.player.state !== 'active' || (o.able && !o.able())) return false;
    F.twirl = { id, t: 0, total: o.run ? 0.5 : 0.75, at: o.run ? 0.16 : M.twirl, done: false };
    F.cooldowns[id] = o.cooldown;
    say('twirl', { order: id });
    return true;
  };
  function takeHold(id) {
    const o = F.orderOf(id), p = sim.player;
    if (o.run) { say('order', { order: id, own: true, pos: p.pos.slice(), at: null }); o.run(); return; }
    if (id === 'attack') sim.facePlayer(p.yaw);
    if (id === 'brave') { F.brave = o.seconds; for (const u of F.units) u.fear = 0; }
    else if (id === 'wind') F.wind = o.seconds;
    else {
      F.mark = null; F.spot = null;
      if (id === 'attack') {
        if (F.sendFor?.()) return; // to fetch something, not to fight
        F.mark = F.sight || F.lookFor(0.5);
        if (!F.mark) { const l = sim.throwLanding(0.9); F.spot = [l[0], 0, l[2]]; }
      }
      F.order = { id };
      for (const u of F.units) { u.order = F.order; u.anchor = null; u.think = 0; }
    }
    say('order', { order: id, pos: p.pos.slice(), at: F.mark ? F.mark.pos.slice() : F.spot });
  }

  /** An attack is over: everyone goes back to following the player. */
  F.release = () => { F.mark = null; F.spot = null; F.order = { id: 'free' }; for (const u of F.units) if (u.order.id === 'attack') u.order = F.order; };

  // ---- The player's own attack ----------------------------------------------------------------

  /** Which way a sweep goes. Seen over the shoulder it is where the player looks. With the free camera it is the foe within reach that the player faces most, or simply ahead. */
  function sweepYaw(it) {
    const p = sim.player; if (p.face == null) return p.yaw;
    let best = null, most = -Infinity;
    for (const f of F.foes) { const dx = f.pos[0] - p.pos[0], dz = f.pos[2] - p.pos[2], d = Math.hypot(dx, dz); if (f.dead || d - f.radius > it.range + 0.6) continue; const s = Math.cos(Math.atan2(dx, dz) - p.face) * 1.2 - (d - f.radius) / it.range; if (s > most) { most = s; best = Math.atan2(dx, dz); } }
    return best ?? p.face;
  }
  const inSweep = (f, it, yaw) => { if (f.dead || f.under || f.aloft) return false; const p = sim.player, dx = f.pos[0] - p.pos[0], dz = f.pos[2] - p.pos[2], d = Math.hypot(dx, dz); return d - f.radius <= it.range && !(d > 0.6 && Math.acos(Math.max(-1, Math.min(1, (dx * Math.sin(yaw) + dz * Math.cos(yaw)) / d))) > it.arc); };
  const aimedAt = (it) => (F.sight && d2(F.sight.pos, sim.player.pos) <= it.range ? F.sight : F.lookFor(0.22, it.range));
  /** Whom a strike would hit right now, for the screen: { yaw, foes, at }. `at` is where something thrown would land. */
  F.wouldHit = (it) => {
    if (it.kind === 'sweep') { const yaw = sweepYaw(it); return { yaw, foes: F.foes.filter((f) => !f.turned && inSweep(f, it, yaw)), at: null }; }
    const to = aimedAt(it); if (it.kind === 'bolt') return { yaw: sim.player.yaw, foes: to ? [to] : [], at: null };
    const at = to ? to.pos : sim.throwLanding(0.8); return { yaw: sim.player.yaw, at, foes: F.foes.filter((f) => !f.dead && !f.under && !f.turned && d2(f.pos, at) - f.radius <= it.radius) };
  };
  /** `item` is a staff of data/modes.json or, on a trip, one with numbers of its own (abilities.js). */
  F.playerAttack = (item) => {
    const it = typeof item === 'string' ? M.item[item] : item, p = sim.player;
    if (!it || F.attackCd > 0 || F.twirl || p.state !== 'active') return false;
    F.attackCd = it.every / F.quick; F.sinceAttack = 0;
    const yaw = it.kind === 'sweep' ? sweepYaw(it) : p.yaw, aim = [Math.sin(yaw), 0, Math.cos(yaw)], hit = { from: p.pos, status: it.status || null, gain: it.gain || 0, smash: !!it.smash, knock: it.knock || 0, harvest: it.harvest || 1, who: it.name };
    sim.facePlayer(yaw);
    if (it.kind === 'sweep') {
      let n = 0;
      for (const f of F.foes) {
        if (!inSweep(f, it, yaw)) continue;
        F.hurtFoe(f, it.damage, hit); n += 1; F.onStruck?.(f, it, hit);
      }
      say(it.ring ? 'ring' : it.flame ? 'flame' : 'swing', { item: it.id, pos: p.pos.slice(), yaw, range: it.range, arc: it.arc, hits: n, status: it.status || null });
    } else {
      const to = aimedAt(it);
      const land = sim.throwLanding(0.8), end = to ? mid(to) : [p.pos[0] + aim[0] * Math.min(it.range, 12), 0.6, p.pos[2] + aim[2] * Math.min(it.range, 12)];
      if (it.kind === 'bolt') {
        say('bolt', { from: [p.pos[0] - aim[2] * -0.4, 1.5, p.pos[2] + aim[0] * -0.4], to: end, color: it.color });
        if (to) { F.hurtFoe(to, it.damage, hit); F.onStruck?.(to, it, hit); }
      } else {
        const at = to ? to.pos : land;
        F.lob([p.pos[0], 1.5, p.pos[2]], at, it.flight || 0.45, { side: 'own', item: it.id, status: it.status, stone: !!it.stone, color: it.color, size: it.stone ? 0.2 : 0.3, land: (q) => {
          if (it.stone && to && !to.dead && d2(to.pos, q) < 2.5) q = [to.pos[0], 0, to.pos[2]]; // a stone does not miss by a step
          say(it.stone ? 'stone' : 'splash', { pos: q, radius: it.radius, status: it.status });
          for (const f of F.foes) if (!f.dead && d2(f.pos, q) - f.radius <= it.radius) F.hurtFoe(f, it.damage, { ...hit, from: it.stone ? p.pos : q });
          if (it.heal)
          for (const u of F.units) if (!u.dead && d2(u.pos, q) - u.radius <= it.radius) { u.hp = Math.min(u.max, u.hp + (it.heal || 0)); say('mended', { pos: mid(u) }); }
        } });
      }
    }
    return true;
  };

  // ---- Shots --------------------------------------------------------------------------------

  /** Something thrown in an arc that lands after `flight` seconds. */
  F.lob = (from, to, flight, more) => {
    const g = 14, s = { id: sim.nextId++, arc: true, pos: from.slice(), vel: [(to[0] - from[0]) / flight, (0.05 - from[1]) / flight + 0.5 * g * flight, (to[2] - from[2]) / flight], g, left: flight, to: [to[0], 0, to[2]], size: 0.2, color: '#ffffff', ...more };
    if (sim.ground) { s.lift = [sim.ground.heightAt(from[0], from[2]), sim.ground.heightAt(to[0], to[2])]; s.flight = flight; } // for the drawing: how high the land is where it starts and ends
    F.shots.push(s);
    return s;
  };
  function shoot(u, f) {
    const c = mid(u), zap = u.attack === 'zap', status = statusOf(u);
    F.shots.push({ id: sim.nextId++, arc: false, side: 'own', pos: c, target: f, speed: zap ? T.zapSpeed : T.shotSpeed, status, color: u.def.color, size: 0.1 + u.size * 0.12, zap, left: 2, unit: u, hit: { damage: powerOn(u, f), gain: u.gain, splash: u.splash } });
  }
  const statusOf = (u) => (u.status === undefined ? u.def.status : u.status), smashOf = (u) => (u.smash === undefined ? u.def.smash : u.smash);
  F.statusOf = statusOf;
  const power = (u) => u.damage * (F.brave > 0 ? M.order.brave.power : 1);
  const powerOn = (u, f) => power(u) * (f.def.big ? (u.order.id === 'spread' ? M.big.careful : 1) * (u.onBig ?? 1) : 1); // each looks out for itself first
  function strike(u, f) {
    u.lunge = 0.2;
    const status = statusOf(u), who = u.who || null;
    F.hurtFoe(f, powerOn(u, f), { from: u.pos, status, gain: u.gain, smash: smashOf(u), who });
    if (u.splash) for (const b of F.foes) if (b !== f && !b.dead && d2(f.pos, b.pos) <= u.splash + b.radius) F.hurtFoe(b, power(u) * 0.5, { from: u.pos, status, gain: u.gain * 0.5, who });
    F.onStrike?.(u, f);
  }

  // ---- Our units ----------------------------------------------------------------------------

  /** Below the ground, up in the air or asleep and not noticed: out of reach. */
  const reachable = (u) => (f) => !f.under && !f.asleep && !f.turned && !F.spares?.(f) && !(f.aloft && u.range <= 2);
  const nearest = (list, pos, far, ok = null) => { let best = null, bd = far; for (const o of list) { if (o.dead || (ok && !ok(o))) continue; const d = d2(o.pos, pos) - o.radius; if (d < bd) { bd = d; best = o; } } return best; };

  function chooseFor(u) {
    const f = choiceOf(u); if (!f || u.range > 2 || F.mark === f || !hazard(u, f.pos, 0.3)) return f;
    return nearest(F.foes, u.pos, 9, (o) => reachable(u)(o) && !hazard(u, o.pos, 0.3) && d2(o.pos, sim.player.pos) < T.leash) || f; // rather one that does not stand in the fire
  }
  function choiceOf(u) {
    const p = sim.player.pos, o = u.order.id, can = reachable(u);
    if (o === 'attack') { if (live(F.mark)) return can(F.mark) ? F.mark : null; if (F.mark) { F.mark = null; } return nearest(F.foes, u.pos, F.spot ? 4 : T.seesFree, can); }
    if (o === 'gather') return nearest(F.foes, u.pos, T.seesGather + u.range, (f) => can(f) && d2(f.pos, p) < 4 + u.range);
    const far = (o === 'spread' ? T.seesSpread : T.seesFree) + (u.range > 2 ? 1.5 : 0);
    return nearest(F.foes, u.pos, far, (f) => can(f) && d2(f.pos, p) < T.leash);
  }

  function stepUnit(u, i, dt) {
    const p = sim.player, ground = u.hover;
    u.hurt = Math.max(0, u.hurt - dt); u.lunge = Math.max(0, u.lunge - dt);
    if (u.air) { // on its way out of the sack
      u.vel[1] -= 14 * dt; for (let k = 0; k < 3; k++) u.pos[k] += u.vel[k] * dt;
      if ((u.air.left -= dt) > 0 && u.pos[1] > 0) return;
      u.air = null; u.vel = [0, 0, 0]; u.pos[1] = ground; keepOut(sim.solids, u.pos, u.radius);
      u.anchor = { pos: u.pos.slice(), left: T.stayAtLanding };
      const f = nearest(F.foes, u.pos, T.impactRadius);
      if (f) F.hurtFoe(f, u.damage * T.impactScale, { from: u.pos, status: u.def.status, gain: u.gain, smash: u.def.smash });
      say('landed', { pos: u.pos.slice(), kind: u.kind });
      return;
    }
    if (u.toss) { const q = u.toss; q.t += dt; u.pos[0] += q.x * dt; u.pos[2] += q.z * dt; keepOut(sim.solids, u.pos, u.radius); const k = Math.min(1, q.t / q.total); u.hop = q.high * 4 * k * (1 - k); if (k >= 1) { u.toss = null; u.hop = 0; u.vel = [0, 0, 0]; if (q.lands) q.lands(); else { u.stun = M.big.toss.stun; say('thud', { pos: u.pos.slice(), size: u.size }); } } return; }
    if ((u.stun = Math.max(0, (u.stun || 0) - dt)) > 0 || u.on?.frozen > 0) { u.vel[0] *= Math.max(0, 1 - dt * 6); u.vel[2] *= Math.max(0, 1 - dt * 6); u.pos[0] += u.vel[0] * dt; u.pos[2] += u.vel[2] * dt; keepOut(sim.solids, u.pos, u.radius, { vel: u.vel }); return; }
    const haste = (F.wind > 0 ? M.order.wind.haste : 1) * (u.quick || 1) * (u.on?.wet > 0 ? own.slow.wet : 1);
    let speed = u.speed * (F.wind > 0 ? M.order.wind.speed : 1) * (u.quick > 1 ? 1 + (u.quick - 1) * 0.4 : 1), goal = null, close = 0.15; if (u.on) for (const id in own.slow) if (u.on[id] > 0) speed *= own.slow[id]; if (u.web > 0) { u.web -= dt; speed *= 0.3; }
    u.cd = Math.max(0, u.cd - dt * haste);
    if (F.brave > 0) u.fear = 0;
    if (u.errand && !(u.fear > 0)) { u.target = null; u.anchor = null; goal = u.errand.pos; close = 0.3; speed *= 1.35; } // it fetches something (abilities.js)
    else if (u.fear > 0) {
      u.fear -= dt; u.target = null;
      const from = u.from || p.pos, l = d2(u.pos, from) || 1;
      goal = [u.pos[0] + ((u.pos[0] - from[0]) / l) * 3 + Math.sin(sim.time * 5 + u.seed) * 1.5, 0, u.pos[2] + ((u.pos[2] - from[2]) / l) * 3 + Math.cos(sim.time * 4 + u.seed) * 1.5];
    } else {
      if ((u.think -= dt) <= 0) { u.think = 0.22; u.target = chooseFor(u); }
      const f = live(u.target) ? u.target : null, order = u.order.id;
      if (f) {
        const gap = d2(u.pos, f.pos) - f.radius - u.radius;
        if (gap <= u.range) {
          turnTo(u, f.pos[0] - u.pos[0], f.pos[2] - u.pos[2], dt);
          if (u.cd <= 0) { u.cd = 1 / u.rate; if (u.attack === 'touch') strike(u, f); else { u.lunge = 0.2; shoot(u, f); } }
        } else if (u.range <= 2 && hazard(u, f.pos, 0.2) && !hazard(u, u.pos, 1.4)) { goal = null; } else goal = f.pos;
      }
      if (!goal && !(f && order !== 'gather')) {
        const a = i * GOLD, fx = Math.sin(p.yaw), fz = Math.cos(p.yaw);
        if (F.quietTrail && F.quietly?.() < 1 && !(order === 'attack' && F.spot)) { u.anchor = null; const r = F.quietTrail[0] + F.quietTrail[1] * i, b = (p.face ?? p.yaw) + Math.PI + (i % 2 ? 0.3 : -0.3); goal = [p.pos[0] + Math.sin(b) * r, 0, p.pos[2] + Math.cos(b) * r]; close = 0.3; } // one behind the other
        else if (order === 'gather') { const r = 1.0 + 0.34 * Math.sqrt(i); goal = [p.pos[0] + Math.sin(a) * r, 0, p.pos[2] + Math.cos(a) * r]; speed *= 1.35; }
        else if (order === 'spread') { const r = 1.4 + T.spreadGap * 0.62 * Math.sqrt(i + 1); goal = [p.pos[0] + fx * 2.5 + Math.sin(a) * r, 0, p.pos[2] + fz * 2.5 + Math.cos(a) * r]; close = 0.5; }
        else if (order === 'attack' && F.spot) { const r = 0.4 * Math.sqrt(i); goal = [F.spot[0] + Math.sin(a) * r, 0, F.spot[2] + Math.cos(a) * r]; }
        else if (u.anchor && (u.anchor.left -= dt) > 0) { goal = u.anchor.pos; close = 1.2; }
        else if (u.flank) { // beside the player and a little ahead, where they can be seen
          u.anchor = null; const b = (p.face ?? p.yaw) + (i % 2 ? 1 : -1) * (0.62 + 0.75 * ((i * 0.37) % 1)), r = T.trail * (0.62 + 0.5 * ((i * 0.618) % 1));
          goal = [p.pos[0] + Math.sin(b) * r, 0, p.pos[2] + Math.cos(b) * r]; close = 0.7; if (d2(u.pos, p.pos) > 6) speed *= 1.5;
        }
        else { u.anchor = null; const r = T.trail * (0.45 + 0.55 * ((i * 0.618) % 1)), b = p.yaw + Math.PI + (((i * 0.37) % 1) - 0.5) * 2.4; goal = [p.pos[0] + Math.sin(b) * r, 0, p.pos[2] + Math.cos(b) * r]; close = 0.7; if (d2(u.pos, p.pos) > 7) speed *= 1.35; }
      }
    }
    const bad = u.fear > 0 ? null : hazard(u, u.pos, u.radius * 0.6); if (bad) { let l = d2(u.pos, bad.pos), x = u.pos[0] - bad.pos[0], z = u.pos[2] - bad.pos[2]; if (l < 0.3) { x = p.pos[0] - bad.pos[0] || Math.sin(u.seed); z = p.pos[2] - bad.pos[2] || Math.cos(u.seed); l = Math.hypot(x, z) || 1; } goal = [bad.pos[0] + (x / l) * (bad.radius + 1.6), 0, bad.pos[2] + (z / l) * (bad.radius + 1.6)]; close = 0.15; } // out of there
    const flee = u.fear > 0 ? null : warned(u); if (flee) { goal = flee; close = 0.1; speed *= 1.3; }
    let wx = 0, wz = 0;
    if (goal && own) goal = around(u, goal, dt);
    if (goal) { const dx = goal[0] - u.pos[0], dz = goal[2] - u.pos[2], d = Math.hypot(dx, dz); if (d > close) { const s = speed * Math.min(1, d / 0.6) * going(u.pos, dx, dz); wx = (dx / d) * s; wz = (dz / d) * s; turnTo(u, dx, dz, dt); } }
    const k = Math.min(1, (T.accel / Math.max(speed, 1)) * dt);
    u.vel[0] += (wx - u.vel[0]) * k; u.vel[2] += (wz - u.vel[2]) * k;
    u.pos[0] += u.vel[0] * dt; u.pos[2] += u.vel[2] * dt; u.pos[1] += (ground - u.pos[1]) * Math.min(1, dt * 8);
    keepOut(sim.solids, u.pos, u.radius, { vel: u.vel, around: true });
  }

  // ---- Foes ---------------------------------------------------------------------------------

  // With several players (core/party/) the shared world has nobody of its own: `F.company` names everybody, `F.onMate` tells whose it is, and
  // `F.stand(f)` puts the stand-in where the player is whom this foe has to do with. `F.mirror` is the other side: foes that are played elsewhere.
  const everyone = () => { if (F.company) return F.company(); const p = sim.player; return p.state === 'active' ? [...F.units.filter((u) => !u.dead && !u.air), ...F.baits, { player: true, pos: p.pos, radius: p.radius, size: 1.7 }] : F.units.filter((u) => !u.dead && !u.air); };
  function harm(o, amount, from, fling = 0, why = null, toss = false) {
    if (o.mate && F.onMate) { F.onMate(o, amount, from, fling, why, toss); return; }
    if (o.bait) { o.left -= 0.4; return; }
    if (F.onHarm && !((amount = F.onHarm(o, amount, F.striker, from)) > 0)) return;
    if (o.player) { hurtMe(amount, from, why); if (fling) sim.knockPlayer(from, fling * 0.7); } else { F.hurtUnit(o, amount, from, fling, why, false, toss); }
  }

  const Moves = createFoeMoves(sim, F, { harm, everyone, push: (f, x, z, dt) => slide(f, x, z, dt), keepOut });
  F.shake = Moves.shake; F.missed = Moves.missed; F.harm = harm;
  function wakeUp(f) { if (!f.asleep) return; f.asleep = false; if (f.def.big && !f.sized) { const [many, level] = F.team?.() || [1, 1], k = M.big.team[Math.min(M.big.team.length, Math.max(1, many)) - 1] * (1 + M.big.grown.each * Math.max(0, level - M.big.grown.from)) * (own ? M.big.sturdy : 1); f.sized = true; f.max *= k; f.hp *= k; if (own) f.poiseMax = f.def.poise * M.big.steadier; } /* more friends, a longer fight */ f.hunt = !f.def.big; f.pause = 0.5; say('woke', { id: f.id, foe: f.kind, pos: mid(f), big: !!f.def.big, name: f.def.name }); }
  F.wake = wakeUp;

  function stepMove(f, dt, folk) {
    const m = f.move, def = f.def.move;
    m.t -= dt;
    if (m.t > 0) return;
    f.move = null; f.moveCd = def.cooldown;
    if (def.kind === 'slam') {
      say('slam', { pos: f.pos.slice(), radius: def.radius }); f.lunge = 0.3;
      for (const o of folk) if (d2(o.pos, f.pos) - o.radius <= def.radius && o.pos[1] < 1.4) harm(o, f.damage, f.pos, def.fling, f.kind);
    } else if (def.kind === 'howl') {
      say('howl', { pos: mid(f), radius: def.radius, calm: F.brave > 0 });
      if (F.brave <= 0) for (const u of F.units) if (!u.dead && !u.firm && d2(u.pos, f.pos) <= def.radius) { u.fear = def.fear * rng.range(0.8, 1.1); u.from = f.pos; u.scare = f.kind; }
    } else if (def.kind === 'lob') {
      const at = m.at; f.lunge = 0.2;
      F.lob([f.pos[0], f.size * 0.95, f.pos[2]], at, def.flight, { side: 'foe', color: '#c04bd8', size: 0.24, radius: def.radius, total: def.flight, land: (q) => {
        say('burst', { pos: q, radius: def.radius });
        for (const o of everyone()) if (d2(o.pos, q) - o.radius <= def.radius) harm(o, f.damage, q, 2.5, f.kind);
      } });
    }
  }

  /** A foe that has changed sides for a while (`turned`: { left, damage, who }): it goes for the others, and nobody harms it. */
  function turnedStep(f, dt) {
    const T2 = f.turned; T2.left -= dt; f.act = f.move = null; f.aloft = false; f.hop = 0;
    if (T2.left <= 0) { f.turned = null; f.stun = 1.2; f.think = 0; f.target = null; say('turnedBack', { id: f.id, pos: mid(f) }); return; }
    const o = nearest(F.foes, f.pos, 14, (x) => x !== f && !x.turned && !x.under && !x.aloft && !x.asleep), at = o ? o.pos : sim.player.pos, dx = at[0] - f.pos[0], dz = at[2] - f.pos[2], d = Math.hypot(dx, dz) || 1, gap = d - f.radius - (o ? o.radius : 1.6);
    turnTo(f, dx, dz, dt, 8); const go = gap > 0.35 ? f.speed * 1.15 : 0; slide(f, (dx / d) * go, (dz / d) * go, dt);
    if (o && gap <= 0.6 && f.cd <= 0) { f.cd = 0.8; f.lunge = 0.2; F.hurtFoe(o, T2.damage, { from: f.pos, who: T2.who, knock: 2 }); if (!o.dead && !o.def.big && !o.def.still) o.stun = Math.max(o.stun, 0.25); }
  }

  function stepFoe(f, dt, folk) {
    F.stand?.(f); if (f.far) return; // a long way off on a trip (trip/wilds.js): it waits
    f.hurt = Math.max(0, f.hurt - dt); f.lunge = Math.max(0, f.lunge - dt); f.rest = Math.max(0, f.rest - dt); f.held = Math.max(0, f.held - dt); f.solid = Math.max(0, (f.solid || 0) - dt);
    let burn = 0;
    for (const id in f.status) { const s = f.status[id]; s.t -= dt; if (id === 'burning') burn += T.burnPerSecond * s.k; if (id === 'toxic') burn += T.toxicPerSecond * s.k; if (s.t <= 0 && (s.k -= dt * 0.8) <= 0) delete f.status[id]; }
    if (burn && (f.burn = (f.burn || 0) + dt) > 0.5) { f.burn -= 0.5; F.hurtFoe(f, burn * 0.5, { quiet: true }); if (f.dead) return; }
    f.moveCd = Math.max(0, f.moveCd - dt); f.cd = Math.max(0, f.cd - dt);
    if (f.def.big && f.stun > 0) { Moves.shake(f, f.stun * 25); f.stun = 0; } // it is not held up, it only loses its balance
    if (f.stun > 0) { f.stun -= dt; if (f.act && !f.under) { f.act = null; f.aloft = false; f.hop = 0; } slide(f, 0, 0, dt); return; }
    if (f.turned) { turnedStep(f, dt); return; }
    if (F.still) { if (f.fresh > 0) f.fresh -= dt; slide(f, 0, 0, dt); f.act = f.move = null; f.under = f.aloft = false; f.hop = 0; return; } // told to stand still, in the training ground
    if (f.asleep) { slide(f, 0, 0, dt); for (const o of folk) if (o.player && d2(o.pos, f.pos) < f.def.wakes * (F.quietly?.() ?? 1)) wakeUp(f); return; }
    if (f.def.moves && Moves.step(f, dt)) return;
    if (f.move) { slide(f, 0, 0, dt); stepMove(f, dt, folk); return; }
    if (f.def.still && !f.def.moves) {
      const B = f.def.broods, p = sim.player.pos;
      if (B && !(f.roused === 0) && d2(p, f.pos) < f.def.sees + 6 && (f.broodCd -= dt) <= 0) { f.broodCd = B.every; if (F.foes.filter((o) => o.nest === f.id && !o.dead).length < B.near) { const a = rng.range(0, TAU); F.addFoe(B.kind, [f.pos[0] + Math.sin(a) * 1.7, 0, f.pos[2] + Math.cos(a) * 1.7], { nest: f.id, fresh: 0.6, scale: f.tough || 1 }); say('hatched', { pos: f.pos.slice(), at: a }); } }
      return;
    }
    if (f.fresh > 0) f.fresh -= dt;
    if (own && !f.def.big && !f.def.still) chase(f, dt);
    if ((f.think -= dt) <= 0) {
      f.think = 0.3; let best = null, bd = f.weary > 0 ? T.chase.close : f.hunt ? (own && !f.raider && !f.def.big ? f.def.sees * T.chase.sees : 60) : f.def.sees;
      for (const o of folk) { if (F.notice && !F.notice(f, o)) continue; if ((f.def.leash && d2(o.pos, f.home) > f.def.leash) || F.safe?.(o.pos)) continue; if (f.taunt?.left > 0 && f.taunt.by !== o && !f.taunt.by.dead && !f.weary) continue; const d = d2(o.pos, f.pos) + (o.player ? (f.after ? -4 : own ? -0.5 : 1.5) : f.def.strays && d2(o.pos, sim.player.pos) > 4.5 ? -5 : 0) - (o.lure || 0); if (d < bd) { bd = d; best = o; } }
      if (f.def.big && !!best !== !!f.engaged) { f.engaged = !!best; say(best ? 'bigFight' : 'bigLeft', { id: f.id, name: f.def.name, pos: f.pos.slice() }); } f.target = best; F.stand?.(f); if (best && !(f.weary > 0)) f.hunt = !f.def.leash && (f.hunt || bd < f.def.sees * 0.7);
    }
    const o = f.target && !f.target.dead ? f.target : null;
    const slow = (f.held > 0 ? 0 : f.riled > 0 ? T.riled.speed : 1) * (1 - T.chillSlow * (f.status.frozen ? f.status.frozen.k : 0)) * (matchups && f.status.wet ? 1 - matchups.wetSlow * f.status.wet.k : 1) * (f.drag?.left > 0 ? 1 - f.drag.k : 1);
    let gx = 0, gz = 0;
    if (o) {
      const at = o.player ? sim.player.pos : o.pos, dx = at[0] - f.pos[0], dz = at[2] - f.pos[2], d = Math.hypot(dx, dz) || 1, gap = d - f.radius - o.radius, mv = f.def.move;
      if (mv && f.moveCd <= 0 && gap <= mv.range && f.held <= 0) { f.move = { phase: 'windup', kind: mv.kind, t: mv.windup, total: mv.windup, at: [at[0], 0, at[2]], taken: 0 }; say('windup', { id: f.id, foe: f.kind, pos: f.pos.slice() }); return; }
      if (f.def.moves && Moves.choose(f, o, gap)) return;
      const keeps = f.def.keeps || 0;
      if (keeps && gap < keeps * 0.65) { gx = -dx / d; gz = -dz / d; } else if (gap > (keeps || f.def.range || (mv ? mv.radius * 0.45 : f.def.close ?? 0.5))) { gx = dx / d; gz = dz / d; }
      if (f.def.circles && gap < f.def.circles + 1.5) { const s = f.id % 2 ? 1 : -1, k = Math.max(-1, Math.min(1, (gap - f.def.circles) * 0.8)); gx = (dx / d) * k - (dz / d) * s * 0.75; gz = (dz / d) * k + (dx / d) * s * 0.75; } // round and round, until its turn comes
      turnTo(f, dx, dz, dt, f.def.turn || 7);
      if (f.def.range && gap <= f.def.range && f.cd <= 0 && slow > 0.2) { f.cd = 1 / (f.def.rate * (0.5 + 0.5 * slow)); f.lunge = 0.2; harm(o, f.damage * (f.riled > 0 ? T.riled.bite : 1), f.pos, 0, f.kind); if (!o.player && o.def.prick) F.hurtFoe(f, o.def.prick, { from: o.pos }); }
    } else { if (f.route && d2(f.home, f.pos) < 2.5) { f.step = ((f.step || 0) + 1) % f.route.length; f.home = f.route[f.step]; } const dx = f.home[0] - f.pos[0], dz = f.home[2] - f.pos[2], d = Math.hypot(dx, dz); if (d > 2) { const pace = f.weary > 0 || f.leaves || f.holds ? 1 : 0.6; gx = (dx / d) * pace; gz = (dz / d) * pace; turnTo(f, dx, dz, dt, 4); } }
    const on = going(f.pos, gx, gz); slide(f, gx * f.speed * slow * on, gz * f.speed * slow * on, dt);
  }
  /** The way to a goal behind a building: along where the player walked, as far along it as one can see. In the open the goal itself. */
  const crumbs = [];
  function around(u, goal, dt) {
    const p = sim.player.pos, last = crumbs[crumbs.length - 1]; if (!last || d2(last, p) > 1.3) { if (last && d2(last, p) > 12) crumbs.length = 0; crumbs.push([p[0], 0, p[2]]); if (crumbs.length > 60) crumbs.shift(); }
    if ((u.look = (u.look ?? (u.seed || 0) % 0.4) - dt) <= 0) {
      u.look = 0.4; u.way = null; const free = (to) => clearView(null, sim.solids, [u.pos[0], 0.45, u.pos[2]], [to[0], 0.45, to[2]]);
      if (d2(u.pos, p) > 3.5 && !free(goal)) for (let k = crumbs.length - 1, n = 0; k >= 0 && n < 14; k -= k > crumbs.length - 6 ? 1 : 4, n++) if (d2(crumbs[k], u.pos) < 30 && d2(crumbs[k], u.pos) > 1 && free(crumbs[k])) { u.way = crumbs[k]; break; }
    }
    if (u.way && d2(u.way, u.pos) < 0.9) { u.way = null; u.look = 0; } return u.way || goal;
  }
  /** Nobody follows for ever. Who lives here turns back when it is too far from home, or when it has seen nobody for a while. Those that came hunting lose the trail, and leave. */
  function chase(f, dt) {
    const C = T.chase; f.sinceHurt = (f.sinceHurt ?? 99) + dt; if (f.riled > 0) f.riled -= dt;
    if (f.weary > 0) { f.weary -= dt; f.hp = Math.min(f.max, f.hp + f.max * C.mend * dt); if (d2(f.pos, f.home) > 3) f.weary = Math.max(f.weary, 0.5); return; }
    const o = f.target && !f.target.dead ? f.target : null, d = o ? d2(o.player ? sim.player.pos : o.pos, f.pos) : 99;
    if (f.search > 0 && !f.hunt && (f.search -= dt) <= 0) { f.leaves = true; const p = sim.player.pos, l = d2(p, f.pos) || 1; f.route = null; f.home = [f.pos[0] + ((f.pos[0] - p[0]) / l) * 60, 0, f.pos[2] + ((f.pos[2] - p[2]) / l) * 60]; } // they looked, and found nobody
    if (o && f.hunt && (f.peek = (f.peek || 0) - dt) <= 0) { f.peek = 0.5; const at = o.player ? sim.player.pos : o.pos; f.blind = d > 5 && !clearView(null, sim.solids, [f.pos[0], 1.4, f.pos[2]], [at[0], 1.4, at[2]]); } // round a corner is as good as far away
    f.lost = !f.hunt || (o && !f.blind && d < (f.raider ? C.trail : f.def.sees)) || f.sinceHurt < 2 ? 0 : (f.lost || 0) + dt;
    if (!f.hunt || f.act || f.move) return; const strays = !f.raider && !f.leaves && f.sinceHurt > 3 && d2(f.pos, f.home) > C.far && d > 2.5;
    if (!strays && f.lost < C.lose) return;
    f.hunt = false; f.target = null; f.lost = 0; f.weary = C.weary; f.step = f.step || 0; say('gaveUp', { id: f.id, pos: mid(f), raider: !!f.raider });
    if (f.raider) { const p = sim.player.pos, l = d2(p, f.pos) || 1; f.leaves = true; f.home = [f.pos[0] + ((f.pos[0] - p[0]) / l) * 60, 0, f.pos[2] + ((f.pos[2] - p[2]) / l) * 60]; }
  }
  /** While whoever leads them stands, the small ones around it are quicker and bite harder. */
  function rile(dt) { if ((F.rileIn = (F.rileIn || 0) - dt) > 0) return; F.rileIn = 0.4; for (const f of F.foes) { const R = f.def.riles; if (!R || f.dead || f.far || f.asleep || f.stun > 0) continue; for (const o of F.foes) if (o !== f && !o.dead && o.def.size < 1 && !o.def.still && d2(o.pos, f.pos) < R) o.riled = 0.6; } }
  F.riled = (f) => f.riled > 0;

  function slide(f, wx, wz, dt) {
    if (f.def.still) return;
    const k = Math.min(1, 7 * dt); f.vel[0] += (wx - f.vel[0]) * k; f.vel[2] += (wz - f.vel[2]) * k;
    f.pos[0] += f.vel[0] * dt; f.pos[2] += f.vel[2] * dt;
    keepOut(sim.solids, f.pos, f.radius, { vel: f.vel, around: true });
  }

  /** A place foes are kept out of: small ones altogether, heavy ones are slowed, big ones step over it. */
  F.addWard = (pos, radius, seconds, look, more = {}) => { const w = { pos: [pos[0], 0, pos[2]], radius, left: seconds, total: seconds, look, ...more }; F.wards.push(w); return w; };
  function stepWards(dt) {
    for (const w of F.wards) { w.left -= dt; if (!F.mirror) for (const f of F.foes) {
      if (f.dead || f.def.big || f.def.still || f.under || f.aloft) continue; const dx = f.pos[0] - w.pos[0], dz = f.pos[2] - w.pos[2], d = Math.hypot(dx, dz) || 0.01, into = w.radius + f.radius - d; if (into <= 0) continue;
      const out = Math.min(into, (f.def.heavy ? 2.6 : 9) * dt), in_ = (f.vel[0] * dx + f.vel[2] * dz) / d; f.pos[0] += (dx / d) * out; f.pos[2] += (dz / d) * out; if (in_ < 0) { f.vel[0] -= (dx / d) * in_; f.vel[2] -= (dz / d) * in_; }
      if (!f.def.heavy && into > 0.4 && f.act?.phase === 'windup') { f.act = null; f.pause = 0.6; }
    } }
    F.wards = F.wards.filter((w) => w.left > 0);
  }

  /** Nobody stands inside anybody else. Spread out, our own keep much further apart. */
  function separate(dt) {
    const wide = F.order.id === 'spread', all = [...F.units.filter((u) => !u.air && !u.held), ...F.foes.filter((f) => !f.far && !f.under && !f.aloft && !(f.hop > 0))], n = all.length;
    for (let i = 0; i < n; i++) {
      const a = all[i];
      for (let j = i + 1; j < n; j++) {
        const b = all[j], own = a.side === 'own' && b.side === 'own';
        let min = (a.radius + b.radius) * (a.side === b.side ? 1.05 : 0.95); if (own && wide) min = Math.max(min, T.spreadGap);
        const dx = b.pos[0] - a.pos[0]; if (dx > min || dx < -min) continue;
        const dz = b.pos[2] - a.pos[2]; if (dz > min || dz < -min) continue;
        const d = Math.hypot(dx, dz); if (d >= min) continue;
        const nx = d > 1e-5 ? dx / d : Math.sin(i), nz = d > 1e-5 ? dz / d : Math.cos(i), push = (min - d) * T.separation * (own && wide && d > a.radius + b.radius ? Math.min(1, dt * 7) : 0.5);
        const fixed = (o) => o.def.still || (F.mirror && o.side === 'foe'), wa = fixed(a) ? 0 : a.def.heavy ? 0.1 : 1, wb = fixed(b) ? 0 : b.def.heavy ? 0.1 : 1, w = wa + wb || 1;
        a.pos[0] -= nx * push * (wa / w); a.pos[2] -= nz * push * (wa / w); b.pos[0] += nx * push * (wb / w); b.pos[2] += nz * push * (wb / w);
      }
    }
    const p = sim.player;
    if (!p.through) for (const f of F.foes) { if (f.under || f.aloft || f.hop > 0) continue; const dx = p.pos[0] - f.pos[0], dz = p.pos[2] - f.pos[2], d = Math.hypot(dx, dz), min = f.radius + p.radius; if (d < min && d > 1e-5 && f.def.heavy) { p.pos[0] += (dx / d) * (min - d); p.pos[2] += (dz / d) * (min - d); } }
  }

  function stepShots(dt) {
    for (const s of F.shots) {
      s.left -= dt;
      if (s.arc) {
        s.vel[1] -= s.g * dt; for (let i = 0; i < 3; i++) s.pos[i] += s.vel[i] * dt;
        if (s.left <= 0) { s.dead = true; s.land(s.to); }
        continue;
      }
      if (!live(s.target) || s.left <= 0) { s.dead = true; continue; }
      const c = mid(s.target), dx = c[0] - s.pos[0], dy = c[1] - s.pos[1], dz = c[2] - s.pos[2], d = Math.hypot(dx, dy, dz), step = s.speed * dt;
      s.dir = [dx / (d || 1), dy / (d || 1), dz / (d || 1)];
      if (d > step + s.target.radius) { for (let i = 0; i < 3; i++) s.pos[i] += s.dir[i] * step; continue; }
      s.dead = true; if (s.show) continue; // somebody else's: only to be seen
      const f = s.target; F.hurtFoe(f, s.hit.damage, { from: s.pos, status: s.status, gain: s.hit.gain, who: s.unit?.who });
      if (s.hit.splash) for (const b of F.foes) if (b !== f && !b.dead && d2(f.pos, b.pos) <= s.hit.splash + b.radius) F.hurtFoe(b, s.hit.damage * 0.5, { from: s.pos, status: s.status, gain: s.hit.gain * 0.5, who: s.unit?.who });
      if (s.unit) F.onStrike?.(s.unit, f);
    }
    F.shots = F.shots.filter((s) => !s.dead);
  }

  function stepMorsels(dt) {
    const p = sim.player;
    for (const m of F.morsels) {
      if (m.left !== Infinity) m.left -= dt;
      const dx = p.pos[0] - m.pos[0], dz = p.pos[2] - m.pos[2], d = Math.hypot(dx, dz);
      if (p.state !== 'active' || d > T.morselReach) { m.pull = 0; continue; }
      m.pull = Math.min(1, m.pull + dt * 4); const s = Math.min(d, (3 + 9 * m.pull) * dt); m.pos[0] += (dx / (d || 1)) * s; m.pos[2] += (dz / (d || 1)) * s;
      if (d < 0.55) { m.left = 0; m.taken = true; F.eaten += 1; say('morsel', { pos: [m.pos[0], 0.4, m.pos[2]] }); F.onMorsel?.(m); }
    }
    F.morsels = F.morsels.filter((m) => m.left > 0);
  }

  /** One step of everything. The player has already moved. */
  F.step = (dt, { units = true } = {}) => {
    F.time = (F.time || 0) + dt;
    for (const id in F.cooldowns) F.cooldowns[id] = Math.max(0, F.cooldowns[id] - dt);
    F.clean = Math.max(0, F.clean - dt); F.attackCd = Math.max(0, F.attackCd - dt); F.sinceAttack += dt; F.web = Math.max(0, (F.web || 0) - dt * (sim.player.safe > 0 ? 12 : 1)); F.brave = Math.max(0, F.brave - dt); F.wind = Math.max(0, F.wind - dt);
    if (F.twirl) { F.twirl.t += dt; if (!F.twirl.done && F.twirl.t >= F.twirl.at) { F.twirl.done = true; takeHold(F.twirl.id); } if (F.twirl.t >= F.twirl.total) { F.twirl = null; const next = F.nextOrder; F.nextOrder = null; if (next) F.command(next); } }
    F.sight = F.lookFor();
    if (F.order.id === 'attack' && !F.mark && !F.spot) F.release();
    if (F.mark && F.mark.dead) F.release();
    const due = F.later; F.later = []; for (const l of due) { l.t -= dt; if (l.t <= 0) l.run(); else F.later.push(l); }
    if (units) F.units.forEach((u, i) => { if (!u.dead) stepUnit(u, i, dt); });
    const folk = everyone(); if (own && !F.mirror) rile(dt);
    if (F.mirror) F.mirror(dt); else for (const f of F.foes.slice()) if (!f.dead) { F.striker = f; if (f.taunt) f.taunt.left -= dt; if (f.drag) f.drag.left -= dt; stepFoe(f, dt, folk); } F.striker = null; if (F.wards.length) stepWards(dt);
    if (own && !F.mirror) for (const f of F.foes) if (f.leaves && !f.hunt && (F.stand?.(f), true) && d2(f.pos, sim.player.pos) > T.chase.gone) f.dead = true; // out of sight, and gone
    stepShots(dt); if (F.company) { for (const m of F.morsels) m.left -= dt; F.morsels = F.morsels.filter((m) => m.left > 0); } else stepMorsels(dt); if (patches) stepPatches(dt); stepOwn(dt);
    if (F.baits.length) { for (const b of F.baits) b.left -= dt; F.baits = F.baits.filter((b) => b.left > 0); }
    F.units = F.units.filter((u) => !u.dead); F.foes = F.foes.filter((f) => !f.dead);
    separate(dt);
  };
  return F;
}
