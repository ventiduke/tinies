// A trip into the wild: out with a few friends and a staff, and home with what you found. The sack
// is small, everything in it can also be thrown, and all of it is lost if you fall. Nests hold
// creatures and heartstones. The longer you stay, the more comes after you.
// Numbers are in data/trip.json. What is at home between trips is in camp.js.

import { createField } from '../modes/field.js';
import { keepOut } from '../solids.js';
import { witnessReaction, noteSpecies, noteMaterial } from '../journal.js';
import { createBag, put, putCreature, takeOne, contents } from './bag.js';
import { createFriends } from './friends.js';
import { createAbilities } from './abilities.js';
import { createDrone } from './drone.js';
import { createSneak } from './sneak.js';
import { createWorld } from './world.js';
import { createWilds } from './wilds.js';
import { createMap } from './map.js';
import { boonOf, createHunt } from './treasures.js';
import { createBrews } from './brews.js';
import { createCombat } from './combat/combat.js';
import { createTraining } from './training.js';

const d2 = (a, b) => Math.hypot(a[0] - b[0], a[2] - b[2]), flat = (at) => [at[0], 0, at[1]];

/** The standing stones of the old ring, as solid things. The gap towards the gate is the widest. */
export const ringStones = (T) => Array.from({ length: T.ring.stones }, (_, i) => { const a = Math.PI + ((i + 1) / (T.ring.stones + 1)) * Math.PI * 2, r = T.ring.radius + 0.5; return { what: 'old stone', at: [T.ring.at[0] + Math.sin(a) * r, T.ring.at[1] + Math.cos(a) * r], r: 0.42, top: 1.9 + 0.35 * ((i * 5) % 3) }; });

/**
 * `seed` is the land's, `gates` the keys of old gates that are awake, `starts` those with a start built at them, `from` the one to start at.
 * `kit`: { seed, gates, from, time, party: [{ id, species, form, start, love }], staff, level: the staff's, way: the one it has gone, slots, things: { id: n }, hearth: level, known: [species], pack: [evolutions], first: is it the first trip, marks: how many nests are marked, rest: { damage, seconds } or null, seen: squares on the map, pins: what the player put on it, treasures: those that come along, found: all that were found, lead: what this trip is for (treasures.js) }
 */
export function startTrip(sim, kit) {
  const db = sim.db, T = db.trip, W = db.world, L = db.lands, night = kit.time === 'night';
  sim.agents.length = 0; sim.zones.length = 0; sim.projectiles.length = 0;
  sim.yard = null; sim.lantern = null; sim.eye = T.eye; sim.focus = null;
  sim.resetPlayer();
  const world = kit.land || createWorld(db, kit.seed ?? 1), luck = sim.rng.getState(); sim.ground = world; sim.solids = world.solids(ringStones(T));
  sim.wild = { time: kit.time, timers: {}, nodes: [], husks: [], graves: [], sightTimer: 0, leftGate: false, ended: null };
  const p = sim.player, perks = T.hearth.filter((l) => l.level <= kit.hearth), perk = (key, otherwise) => perks.reduce((v, l) => l[key] ?? v, otherwise);
  const from = kit.from && (kit.starts || kit.gates || []).includes(kit.from) ? world.cell(...kit.from.split(',').map(Number)).at : null;
  p.pos = from ? [from[0], 0, from[1] + L.gates.start] : flat(T.place.start); p.yaw = T.place.yaw; p.pitch = sim.eye.pitch;
  if (kit.arena) p.pos = flat(db.combat.training.start);
  const boon = boonOf(db, kit.treasures); p.boon = boon; // what the treasures do that came along
  p.rt.maxHp += perk('health', 0) + boon.health; p.rt.hp = p.rt.maxHp;

  // With several players: `shared` is the one world all of them are in, without a player of its own (party/shared.js); `link` is a player's side of it (party/guest.js).
  const link = kit.link || null, filled = !kit.arena && !link;
  const F = createField(sim, { reactions: T.reactions, patches: { every: T.throwing.patchEvery, gain: T.throwing.patchGain, damage: T.throwing.patchDamage }, matchups: T.matchups, own: T.throwing.own });
  const mode = sim.mode = {
    id: 'trip', free: true, world, def: { name: 'A trip', place: T.place }, kit, state: 'play', time: 0, after: 0, field: F, item: kit.staff, act: {},
    bag: createBag(kit.slots), throwCd: 0, clock: night ? T.danger.nightStart : 0, stage: 0, raidIn: T.danger.stages[0].raidEvery,
    sites: [], goal: { done: 0, all: 0, what: 'nests' }, ringOpen: !!perk('ring', false), waking: null, open: [], boon, picked: {}, freed: [], woke: [], beaten: [], farthest: 0,
  };
  for (const [id, n] of Object.entries(kit.things || {})) put(T, mode.bag, id, n);

  // ---- The land: nests with their guards and whoever they hold, things to find, food ------------
  /** A nest like one of data/trip.json: in the middle where it stands there, elsewhere where a land of its kind lies. */
  function addSite(s, at, rng, square, tier = L.tiers[0]) {
    const tough = s.tough * tier.tough, nest = F.addFoe('nest', flat(at), { scale: s.scale * tier.tough, tough, square }), all = s[kit.time] || [], unmet = all.filter((id) => !kit.known?.includes(id)), folk = unmet.length ? unmet : all; // nests hold kinds the player does not have yet, where they can
    for (const [kind, count] of Object.entries(s.guards)) for (let i = 0; i < count; i++) { const a = nest.id * 2.4 + T.sneak.gap + (rng.range(0, 6.283) / 6.283) * (6.283 - 2 * T.sneak.gap), r = rng.range(2.4, 6.5); /* one side stays open, for whoever looks for it */ guard(kind, [at[0] + Math.sin(a) * r, 0, at[1] + Math.cos(a) * r], s.tough, tier, square, kind === 'shard' ? { nest: nest.id } : {}); }
    let captive = null;
    if (folk.length) { captive = sim.spawn(folk[Math.floor(rng.next() * folk.length)], { faction: 'neutral', pos: [nest.pos[0], nest.size + 0.25, nest.pos[2]] }); captive.captive = 'held'; captive.yaw = rng.range(0, 6.283); }
    const site = { id: square === 'middle' ? s.id : `${s.id} ${square}`, land: s.id, square, nest, captive, hearts: s.hearts + tier.hearts + (night && folk.length ? T.nightHearts : 0), known: false };
    mode.sites.push(site); return site;
  }
  function guard(kind, pos, tough, tier, square, more = {}) { return F.addFoe(kind, pos, { scale: tough * tier.tough * (1 + T.danger.wake * mode.stage), damage: db.modes.foe[kind].damage * tier.bite, square, ...more }); } // the later it is, the tougher is whoever you come across
  // Around the first gate there is little: a nest, two sorts of finds, a few berries. Until the player has a second friend, that nest holds one.
  const O = T.opening, alone = (kit.known?.length || 0) < 2; if (filled) for (const id of O.nests) { const s = T.sites.find((q) => q.id === id); addSite({ ...s, [kit.time]: alone ? O.first : s[kit.time] }, s.at, sim.rng, 'middle'); }
  let finds = 0;
  const find = (id, pos, n = T.findCount) => { keepOut(sim.solids, pos, 0.8); F.finds.push({ id, n, pos, taken: false, seed: finds++ }); };
  const food = (pos) => { keepOut(sim.solids, pos, 0.5); F.addMorsel(pos, { left: Infinity }); };
  if (filled) O.at.forEach((at, i) => find(O.finds[i % O.finds.length], flat(at)));
  if (filled) for (const at of O.food) food(flat(at)); if (filled) for (const at of O.berries) find('berries', flat(at), 1);
  const hunt = mode.hunt = createHunt(sim, mode, world, luck, { find, siege: (...x) => siege(...x) }); // treasures, chests, stars and what the trip is for
  mode.getUp = hunt.saved;
  const wilds = mode.wilds = createWilds(sim, mode, world, luck, { find, food, chest: hunt.chest, treasure: hunt.at, guard: (kind, pos, tough, tier, square) => guard(kind, pos, tough, tier, square), site: (s, c, rng, tier) => addSite(s, c.at, rng, c.key, tier) }); if (link) link.wilds(wilds); else if (!kit.arena && !kit.shared) wilds.look();
  const map = mode.map = createMap(db, world, kit.seen, kit.pins); map.look(p.pos); let glance = 0; { const near = world.lairsNear(...world.first.at)[0]; if (near && !near.middle) map.seen.add(near.key); } // everybody has heard of the first lair

  F.dropsOf = (f) => (f.fresh !== undefined && f.nest ? (sim.rng.chance(T.levels.brood) ? f.def.drops : 0) : f.def.drops); // what a nest keeps hatching is no meal
  const drone = mode.drone = createDrone(sim, mode, { flight: boon.flight, charge: boon.charge });
  const friends = mode.friends = createFriends(sim, F, kit.party.map((a) => ({ ...a, start: Math.min(T.levels.most, (a.start || 1) + boon.level), love: { ...a.love, health: (a.love?.health || 0) + boon.friendHealth, learn: (a.love?.learn || 0) + boon.learn, damage: boon.friendDamage } })), kit.rest, kit.pack);
  const sneak = mode.sneak = createSneak(sim, mode); // being quiet, and taking things from nests that sleep
  F.quietly = () => (sneak.quiet() ? T.sneak.sees : 1) * boon.quiet;
  /** How much a bush of berries mends the player: more with a staff that knows how to harvest. */
  mode.eating = () => T.berryMends + (abilities.staff.strike.berries || 0);
  /** Take up something that lies about. Berries are eaten on the spot, everything else goes into the sack. Null if there is no room. */
  function pick(f) {
    const eat = T.forage[f.id]; if (eat) { f.taken = true; friends.feed(eat * f.n); abilities.mend(mode.eating() * f.n, 'berries'); F.say('foraged', { id: f.id, food: eat * f.n, pos: f.pos }); return f; }
    const got = put(T, mode.bag, f.id, f.n); if (!got) { F.say('noRoom', { needs: 1, name: db.materials[f.id].name }); return null; }
    f.n -= got; f.taken = f.n <= 0; mode.picked[f.id] = (mode.picked[f.id] || 0) + got;
    if (sim.journal) { const t = sim.terrainAt(f.pos); noteMaterial(sim.journal, f.id, { terrain: t?.id || null, time: 'any', condition: null }); }
    F.say('found', { id: f.id, count: got, pos: f.pos }); return f;
  }
  const abilities = mode.abilities = createAbilities(sim, F, friends, { ...kit, boon, pick, find: (pos, id = null) => find(id || T.early.ids[Math.floor(sim.rng.next() * T.early.ids.length)], [pos[0] + sim.rng.range(-0.8, 0.8), 0, pos[2] + sim.rng.range(-0.8, 0.8)], 1) }); // what the creature and the staff can do
  const brews = mode.brews = createBrews(sim, mode, kit.recipes || db.recipes.start); // recipes: pages, mixing, drinks and big things to throw
  mode.leave = (id, pos, n) => find(id, [pos[0] + sim.rng.range(-1.2, 1.2), 0, pos[2] + sim.rng.range(-1.2, 1.2)], n);
  { const favour = F.favour, harm = F.onHarm; F.favour = (f, how) => favour(f, how) * brews.power(how.who); F.onHarm = (o, n, foe, from) => (o.player && n > 0 && !(p.safe > 0) && brews.bounces() ? 0 : harm(o, n, foe, from)); }
  const arena = mode.arena = kit.arena ? createTraining(sim, mode, F) : null; if (arena) mode.getUp = arena.up; // the training ground: a trip without danger, finds or a way home
  const combat = mode.combat = createCombat(sim, mode, F); if (link) link.tie(sim, mode, F);
  { const harm = F.onHarm; F.onHarm = (o, n, foe, from) => { if (o.player) { if (arena?.set.immune) return 0; if (!((n = combat.harm(n, foe, from)) > 0)) return 0; } return harm(o, n, foe, from); }; }
  F.team = () => [friends.groups.length, Math.max(1, ...friends.groups.map((g) => g.level))]; // how many friends, and how grown the best of them is
  F.onMorsel = () => friends.feed(1);
  F.onReact = (r, f, on, by) => {
    if (!sim.journal || kit.arena) return;
    const res = witnessReaction(db, sim.journal, r.id, on, by);
    if (res.changed) sim.emit({ type: 'journal', kind: 'reaction', id: r.id, tier: res.tier });
  };
  F.onFelled = (f, who) => {
    abilities.felled(f, who); combat.spirit.felled(f); if (arena) { arena.fell(f); return; }
    if (f.def.big) { // its hoard is worth the fight
      mode.beaten.push(f.kind); mode.raidIn = Math.max(mode.raidIn, 20); F.say('bigFelled', { id: f.id, foe: f.kind, name: f.def.name, pos: f.pos.slice() }); hunt.beaten(f); brews.beaten(f);
      for (let i = 0; i < f.hearts; i++) { const a = (i / f.hearts) * 6.283; find('heartstone', [f.pos[0] + Math.sin(a) * 2.6, 0, f.pos[2] + Math.cos(a) * 2.6], 1); }
      return;
    }
    if (f.def.gives) { for (let i = 0; i < f.def.gives; i++) find(T.early.ids[Math.floor(sim.rng.next() * T.early.ids.length)], [f.pos[0] + sim.rng.range(-1.2, 1.2), 0, f.pos[2] + sim.rng.range(-1.2, 1.2)]); return; }
    const site = mode.sites.find((s) => s.nest === f);
    if (!site) { if (f.def.size > 1 && sim.rng.chance(T.loot)) { const t = sim.terrainAt(f.pos), rules = W.materials.filter((q) => (!t || q.terrain === t.id) && (!q.time || q.time === 'any' || q.time === kit.time)); if (rules.length) find(rules[Math.floor(sim.rng.next() * rules.length)].material, [f.pos[0], 0, f.pos[2]], 1); } return; }
    mode.goal.done += 1; mode.clock += T.danger.nest; const more = emptied(site);
    for (let i = 0; i < site.hearts + more; i++) { const a = sim.rng.range(0, 6.283); find('heartstone', [f.pos[0] + Math.sin(a) * 1.9, 0, f.pos[2] + Math.cos(a) * 1.9], 1); }
    if (site.captive?.captive === 'held') { site.captive.captive = 'free'; F.say('freed', { species: site.captive.speciesId, name: site.captive.card.name, pos: site.captive.pos.slice() }); }
  };

  /** A nest gave something up for the first time: that may be what the trip is for, and late on a trip there is more in it. Returns how many heartstones more. */
  function emptied(site) { if (site.paid) return 0; site.paid = true; hunt.score('nests'); hunt.score('first'); return hunt.more(); }

  /** The last of those that came after the player has given up. */
  let chased = false; const trail = () => { const on = F.foes.some((f) => f.raider && f.hunt && !f.dead && d2(f.pos, p.pos) < 45); if (chased && !on && F.foes.some((f) => f.leaves)) F.say('shaken'); chased = on; };

  /** Safe towns: nobody who hunts comes in, the fire mends everybody, and out there time goes more slowly. */
  mode.haven = null; F.safe = (pos) => !!world.haven(pos[0], pos[2]);
  function rest(dt) {
    const h = world.haven(p.pos[0], p.pos[2]); if (h && h !== mode.haven && !mode.welcome?.has(h.key)) { (mode.welcome ||= new Set()).add(h.key); F.say('haven', { name: h.town.name, pos: p.pos.slice() }); } mode.haven = h; if (!h) return;
    p.rt.hp = Math.min(p.rt.maxHp, p.rt.hp + L.town.you * dt); for (const u of F.units) if (!u.dead && F.safe(u.pos)) u.hp = Math.min(u.max, u.hp + u.max * L.town.mend * dt);
  }

  // ---- What the player can do ---------------------------------------------------------------------
  mode.tierHere = () => world.tierAt(p.pos[0], p.pos[2]);
  const tierHere = () => world.tierAt(p.pos[0], p.pos[2]);
  const nearest = (list, reach) => { let best = null, bd = reach; for (const o of list) { const d = d2(o.pos, p.pos); if (d <= bd) { bd = d; best = o; } } return best; };
  const loose = () => mode.sites.filter((s) => s.captive?.captive === 'free').map((s) => s.captive);
  /** What is within reach of E: { find }, { creature }, { chest }, { gate } (one that sleeps) or { ring }, or null. */
  mode.pick = pick;
  mode.near = () => {
    const creature = nearest(loose(), 2.4); if (creature) return { creature };
    const chest = hunt.near(); if (chest && chest !== hunt.opening) return { chest };
    const f = nearest(F.finds.filter((x) => !x.taken), 2.2); if (f) return { find: f };
    const nest = sneak.within(); if (nest) return { nest };
    const gate = nearest(wilds.gates.filter((g) => !g.awake), L.gates.reach); if (gate) return { gate };
    return d2(p.pos, flat(T.ring.at)) <= T.ring.radius ? { ring: true } : null;
  };
  mode.act = {
    /** Aim a throw: the camera comes over the shoulder and the body turns along. */
    aim(on) { p.aiming = on || combat.aims; sim.eye = on ? T.aimEye : combat.on ? combat.eye : T.eye; },
    /** Keep one foe in view, or stop doing so: the big one if there is one, or else whoever is closest to the middle of the look. */
    focus() { sim.focus = sim.focus ? null : bigNear() || F.lookFor(T.focus.cone, T.focus.reach); return sim.focus; },
    canFocus: () => !!sim.focus || !!bigNear() || !!F.sight,
    /** Whom a throw from a touch screen is meant for: the closest foe ahead, but not one right at the player's feet if there is another. */
    aimHelp() { let best = null, least = 15; for (const f of F.foes) { const d = d2(f.pos, p.pos), off = Math.abs(Math.atan2(Math.sin(Math.atan2(f.pos[0] - p.pos[0], f.pos[2] - p.pos[2]) - p.yaw), Math.cos(Math.atan2(f.pos[0] - p.pos[0], f.pos[2] - p.pos[2]) - p.yaw))), score = d + off * 4 + (d < 3 ? 6 : 0) - f.size; if (!f.dead && d < 16 && off < 1.5 && score < least) { least = score; best = f; } } return best; },
    command: (id) => F.command(id),
    /** Go quietly, or stop doing so. */
    sneak: () => p.state === 'active' && p.onGround && !drone.flying && sneak.toggle(),
    attack: () => !combat.on && !combat.turning && abilities.attack(),
    /** Into combat mode or out of it. */
    combat: () => combat.ask(),
    gather() {
      const near = mode.near(); if (!near) return null;
      if (near.creature) {
        const c = near.creature; if (!putCreature(T, mode.bag, c.speciesId)) { F.say('noRoom', { needs: T.sack.creature, name: c.card.name }); return null; }
        c.captive = 'taken'; link?.act('taken', link.siteOf(c)); mode.freed.push(c.speciesId);
        if (sim.journal && noteSpecies(sim.journal, c.speciesId, { terrain: mode.sites.find((s) => s.captive === c).land, time: kit.time, condition: null })) sim.emit({ type: 'journal', kind: 'species', id: c.speciesId, name: c.card.speciesName });
        F.say('rescued', { name: c.card.name, species: c.speciesId, pos: c.pos.slice() }); return near;
      }
      if (near.chest) return hunt.open(near.chest) ? near : null;
      if (near.nest) { const s = near.nest, got = sneak.take(s); if (got) { hunt.score('quiet'); for (let k = emptied(s); k > 0; k--) find('heartstone', [p.pos[0] + sim.rng.range(-1.4, 1.4), 0, p.pos[2] + sim.rng.range(-1.4, 1.4)], 1); } if (got === 'heartstone' && !put(T, mode.bag, 'heartstone', 1)) find('heartstone', [p.pos[0], 0, p.pos[2]], 1); else if (got === 'heartstone') mode.picked.heartstone = (mode.picked.heartstone || 0) + 1; if (got) friends.feed(T.sneak.food); return near; } // a nest is full of food, and nobody has to fall for it
      if (near.find) return pick(near.find) ? near : null;
      if (near.ring && !mode.ringOpen) { F.say('coldRing'); return null; }
      if (near.ring) drone.ringKnown = true;
      if (link) link.act('wake', near.gate?.key || null); else wake(near.gate || null);
      return near;
    },
    /** Leave what is in a place of the sack behind, to make room. */
    drop(index) {
      const it = mode.bag.items[index]; if (!it) return false;
      mode.bag.items.splice(index, 1);
      if (it.kind === 'creature') { // it is out again, and can be picked up again
        const c = mode.sites.map((s) => s.captive).find((o) => o?.captive === 'taken' && o.speciesId === it.species);
        mode.freed.splice(mode.freed.indexOf(it.species), 1);
        link?.act('putBack', c && link.siteOf(c), p.pos.slice()); if (c) { c.captive = 'free'; c.pos = [p.pos[0] - Math.sin(p.face ?? p.yaw) * 1.6, 0, p.pos[2] - Math.cos(p.face ?? p.yaw) * 1.6]; if (!sim.agents.includes(c)) sim.agents.push(c); }
        return true;
      }
      find(it.id, [p.pos[0] - Math.sin(p.face ?? p.yaw) * 1.6, 0, p.pos[2] - Math.cos(p.face ?? p.yaw) * 1.6], it.n); return true;
    },
    /** Throw one piece out of a place in the sack, to the spot under the reticle. */
    toss(index) {
      const it = mode.bag.items[index], def = it?.kind === 'thing' ? T.throwOf[it.id] : null;
      if (!def || mode.throwCd > 0 || F.twirl || combat.turning || p.state !== 'active') return false;
      if (def.drink) { takeOne(mode.bag, index); mode.throwCd = T.throwing.every; brews.drink(db.recipes.brew[def.id]); return true; }
      const twice = abilities.toss(def); // the sling: { power, wider } if this one counts twice
      takeOne(mode.bag, index); mode.throwCd = T.throwing.every; sim.facePlayer(p.yaw);
      const name = db.materials[def.id].name;
      sim.emit({ type: 'throw', thing: def.id }); const reach = def.radius * twice.wider * boon.wide, hurt = def.damage * twice.power;
      F.lob([p.pos[0], 1.6, p.pos[2]], sim.throwLanding(1), T.throwing.flight, { side: 'own', thing: def.id, brew: !!def.big, status: def.status, color: def.color, size: 0.24, land: (q) => {
        if (def.big) { brews.land(db.recipes.brew[def.id], q, twice); return; }
        F.say('tossed', { id: def.id, pos: q, radius: reach, status: def.status, smash: !!def.smash });
        if (def.food) { friends.feed(def.food * twice.power); return; } // everyone eats, wherever they are
        if (def.status && F.setOff(def.status, q, reach, name, true)) return; // it met an area it reacts with
        for (const f of F.foes) if (!f.dead && d2(f.pos, q) - f.radius <= reach) F.hurtFoe(f, hurt, { from: q, status: def.status, gain: def.gain * twice.power, smash: def.smash, knock: (def.knock || 0) * twice.power, who: name });
        F.hurtOwn(q, reach, { status: def.status, damage: def.damage, knock: def.knock || 0 }); // and whoever of ours stands there
        if (def.status) F.addPatch({ status: def.status, radius: reach, seconds: def.seconds * twice.power, who: name, all: true }, q);
      } });
      return true;
    },
  };

  /** The big foe that is fighting right now, or null. */
  mode.big = () => F.foes.find((f) => f.def.big && !f.asleep && !f.dead && f.engaged) || null;
  const bigNear = () => F.foes.find((f) => f.def.big && !f.dead && !f.asleep && d2(f.pos, p.pos) < T.focus.reach) || null;

  /** Who of ours a throw out of a place in the sack would hit, landing there: { units, me }, or null for nobody. */
  mode.caught = (index, land) => { const it = mode.bag.items[index], def = it?.kind === 'thing' ? T.throwOf[it.id] : null; if (!def || def.food || def.drink || (def.big && !def.all)) return null; const c = F.caught(land, def.radius, def.status); return c.me || c.units.length ? c : null; };

  // Whoever flies the drone does nothing else.
  mode.act.choose = (g, i) => friends.take(g, i);
  mode.act.mix = (id) => brews.mix(id);
  for (const what of ['command', 'attack', 'gather', 'drop', 'toss', 'mix']) { const run = mode.act[what]; mode.act[what] = (...x) => (drone.flying ? false : run(...x)); }
  Object.assign(mode.act, { launch: () => { const up = drone.launch(); if (up) mode.act.aim(false); return up; }, recall: () => drone.back(), tag: () => drone.tag() });

  // ---- What comes after the player ------------------------------------------------------------------
  function raid(who) {
    const lost = sneak.quiet() && sneak.unseen; // they come, but they do not know where to look
    const a = ashore(p.pos, sim.rng.range(0, 6.283)), flank = mode.stage ? sim.rng.pick([-1.9, 1.9]) : 0 /* from two sides */, at = T.danger.stages[mode.stage], out = tierHere(), M = db.modes; let n = 0;
    for (const [kind, count] of Object.entries(who)) for (let i = 0; i < Math.round(count * out.raid); i++) { const b = n % 5 === 4 || M.foe[kind].size > 1 ? a + flank : a; F.addFoe(kind, [p.pos[0] + Math.sin(b) * T.danger.from + sim.rng.range(-2.5, 2.5), 0, p.pos[2] + Math.cos(b) * T.danger.from + sim.rng.range(-2.5, 2.5)], { hunt: !lost, raider: true, after: n % 2 === 0, ...(lost ? { search: T.sneak.search, route: [p.pos.slice(), [p.pos[0] - Math.sin(b) * 16, 0, p.pos[2] - Math.cos(b) * 16]] } : {}), scale: at.tough * out.tough, damage: M.foe[kind].damage * at.bite * out.bite }); n += 1; }
    F.say('raid', { count: n, yaw: a, lost });
  }
  /** They come for a way home that wakes, not for the player: they go and stand on it. */
  /** Nobody comes out of the sea: the closest direction to `a` with land in it. */
  const ashore = (at, a) => { for (let k = 0; k < 9; k++) { const b = a + (k % 2 ? 1 : -1) * Math.ceil(k / 2) * 0.7; if (world.heightAt(at[0] + Math.sin(b) * T.danger.from, at[2] + Math.cos(b) * T.danger.from) > -0.9) return b; } return a; };
  function siege(who, to, tell = true) {
    const a = ashore(to, sim.rng.range(0, 6.283)), at = T.danger.stages[mode.stage], out = tierHere(), M = db.modes; let n = 0;
    for (const [kind, count] of Object.entries(who)) for (let i = 0; i < Math.round(M.foe[kind].size > 1 ? count : count * out.raid); i++) { const b = a + (n % 3 === 2 ? 2.2 : 0), f = F.addFoe(kind, [to[0] + Math.sin(b) * T.danger.from + sim.rng.range(-2.5, 2.5), 0, to[2] + Math.cos(b) * T.danger.from + sim.rng.range(-2.5, 2.5)], { holds: true, scale: at.tough * out.tough, damage: M.foe[kind].damage * at.bite * out.bite }); const c = sim.rng.range(0, 6.283); f.home = [to[0] + Math.sin(c) * 2, 0, to[2] + Math.cos(c) * 2]; n += 1; }
    if (tell) F.say('raid', { count: n, yaw: a, siege: true });
  }
  const pace = perk('slow', 1) * boon.late;
  function danger(dt) {
    const hurry = mode.hurry = tierHere().hurry; const calm = (drone.flying ? T.drone.danger : 1) * (mode.haven ? 0.25 : world.regions.calm(p.pos[0], p.pos[2]) > 0.5 ? L.quiet.clock : 1) * (mode.unnoticed = sneak.quiet() && sneak.unseen ? T.sneak.clock : 1); mode.clock += dt * pace * hurry * calm; mode.raidIn -= dt * hurry * calm; // deeper in, everything notices sooner
    const list = T.danger.stages; let at = 0; while (at + 1 < list.length && mode.clock >= list[at + 1].from) at += 1;
    if (at !== mode.stage) { const later = at > mode.stage; mode.stage = at; mode.raidIn = Math.min(mode.raidIn, 8); if (later) F.say('stage', { id: list[at].id, name: list[at].name, stage: at, line: db.treasures.stages[at].say }); }
    if (mode.big() || mode.waking || mode.haven) mode.raidIn = Math.max(mode.raidIn, 6); // nobody else comes while a big one fights, or while a way home wakes: that brings its own
    if (mode.raidIn <= 0) { mode.raidIn = list[at].raidEvery; raid((night && list[at].night) || list[at].raid); }
  }
  /** How far the light is gone, 0 to 1. */
  mode.gloom = () => Math.min(1, mode.clock / T.danger.full);

  function end(outcome, way = null) {
    if (mode.state !== 'play') return; brews.stop();
    drone.back('over'); mode.state = outcome; sim.wild.ended = outcome === 'home' ? 'return' : 'death';
    mode.result = { outcome, way, seconds: mode.time, nests: mode.goal.done, felled: F.felled, reactions: F.react, harm: { ...F.tally }, seen: mode.visited.size, bag: contents(mode.bag), trove: [...hunt.trove], pages: [...brews.pages], mixed: brews.made, lead: hunt.lead, chests: hunt.opened, stars: hunt.caught, kept: outcome === 'home' ? null : contents({ items: mode.bag.items.slice(0, boon.keep) }), levels: friends.groups.map((g) => ({ animal: g.animal, level: g.level, best: g.best, out: g.out, form: g.def.form })), time: kit.time, woke: mode.woke, beaten: mode.beaten, places: map.fresh, farthest: Math.round(mode.farthest) };
    sim.emit({ type: 'tripEnd', outcome });
  }
  /** A way home begins to wake: an old gate, or the ring. */
  function wake(gate) { if (mode.waking) return; mode.waking = { t: 0, wave: 0, rate: 1, foes: 0, by: null, at: gate ? gate.pos : flat(T.ring.at), reach: gate ? L.gates.reach : T.ring.radius, gate }; F.say('waking', { pos: mode.waking.at, gate: !!gate }); }
  mode.finish = (won, way = null) => end(won ? 'home' : 'fell', way);

  const began = p.pos.slice(); began[2] -= L.gates.start;
  function wayHome(dt) {
    if (!kit.shared) for (const o of mode.open) if (d2(p.pos, o.at) <= o.reach) { end('home', o.gate ? 'oldGate' : 'ring'); return; }
    if (kit.shared) { /* nobody of its own to bring home */ } else if (!sim.wild.leftGate && d2(p.pos, began) > T.leave) sim.wild.leftGate = true; else if (sim.wild.leftGate && d2(p.pos, wilds.home()) <= db.tuning.wild.gateRadius) { end('home', 'gate'); return; }
    // Once touched, a way home wakes by itself, as long as the player stays about. It goes faster beside it. But they
    // come to stop it: every small one that gets there slows it down, and a tough one holds it until it is gone.
    const w = mode.waking, R = T.ring; if (!w || link) return;
    w.away = d2(p.pos, w.at) > R.stray; if (w.away) { w.rate = -0.5; w.t -= dt * 0.5; if (w.t <= 0) { mode.waking = null; F.say('wakingLost'); } return; }
    const there = F.foes.filter((f) => !f.dead && !f.asleep && !f.def.still && !f.leaves && d2(f.pos, w.at) - f.radius < w.reach + 1); w.foes = there.length; w.by = there.find((f) => f.def.size >= R.holds) || null;
    w.rate = w.by ? 0 : Math.max(R.least, 1 - R.each * w.foes) * (d2(p.pos, w.at) <= w.reach ? R.inside : 1) * boon.wake; w.t += dt * w.rate;
    while (w.wave < R.waves.length && w.t >= R.waves[w.wave].from * R.seconds) { const q = R.waves[w.wave]; w.wave += 1; siege((night && q.night) || q.who, w.at); }
    if (w.t < R.seconds) return;
    mode.waking = null; mode.open.push(w); if (w.gate) { w.gate.awake = true; mode.woke.push(w.gate.key); } F.say('wayOpen', { pos: w.at, gate: !!w.gate });
  }

  /** A place seen for the first time on a trip: everybody learns from it, so looking around makes friends grow as well. */
  mode.visited = new Set();
  function newPlace() {
    const c = world.cell(...world.square(p.pos[0], p.pos[2])), what = c.town || c.mark || c.look || c.gate; if (!what || mode.visited.has(c.key) || d2(p.pos, flat(c.at)) > c.radius + 2) return;
    mode.visited.add(c.key); friends.feed(T.discover); if (!c.look && !c.gate && !c.town?.haven) F.say('place', { name: what.name, pos: p.pos.slice() });
  }

  /** Farther out than ever on this trip: whoever goes there should know that it is another country now. */
  let deepest = L.tiers.indexOf(tierHere()); const deeper = () => { const t = tierHere(), n = L.tiers.indexOf(t); if (n > deepest) { deepest = n; F.say('deeper', { name: t.name, tier: t.id }); } };

  /** On top of a lookout one sees far: the map fills in, and every nest in sight is known. Once a trip for each. */
  mode.looks = new Set();
  function lookOut() {
    const c = world.cell(...world.square(p.pos[0], p.pos[2])); if (!c.look || mode.looks.has(c.key) || d2(p.pos, flat(c.at)) > L.look.top || !p.onGround) return;
    mode.looks.add(c.key); const before = map.fresh; map.look(p.pos, 'far'); wilds.scout(L.look.sees); let n = 0;
    for (const s of mode.sites) if (!s.known && !s.nest.dead && d2(s.nest.pos, p.pos) < L.look.sees) { s.known = true; n += 1; }
    for (const g of wilds.gates) if (d2(g.pos, p.pos) < L.look.sees) g.known = true;
    F.say('lookout', { pos: p.pos.slice(), nests: n, places: map.fresh - before });
  }

  /** Whoever a nest held: in its bubble above it, or free and coming to the player. */
  function captive(s, c, dt) {
    if (c.captive === 'held') { c.pos[1] = s.nest.size + 0.3 + 0.08 * Math.sin(sim.time * 1.7 + c.id); c.yaw += dt * 0.4; return; }
    if (c.pos[1] > 0) { c.pos[1] = Math.max(0, c.pos[1] - dt * 5); c.pos[2] -= dt * 1.2; } else { c.yaw = Math.atan2(p.pos[0] - c.pos[0], p.pos[2] - c.pos[2]); const d = d2(c.pos, p.pos); c.vel = d > 2.2 && d < 14 ? [Math.sin(c.yaw) * 2.6, 0, Math.cos(c.yaw) * 2.6] : [0, 0, 0]; c.pos[0] += c.vel[0] * dt; c.pos[2] += c.vel[2] * dt; keepOut(sim.solids, c.pos, 0.4); }
  }

  mode.step = (dt, input) => {
    if (mode.state !== 'play') { mode.after += dt; sim.stepPlayer(dt, {}); return; }
    if (kit.shared) { mode.time += dt; kit.shared.step(dt, { wilds, danger, sneak, hunt, wayHome, captive, wake }); return; }
    mode.time += dt; mode.throwCd = Math.max(0, mode.throwCd - dt);
    if (drone.flying && combat.on) combat.toggle(false);
    sim.stepPlayer(dt, drone.flying ? {} : combat.step(dt, input));
    if (p.state !== 'active') { end('fell'); return; }
    if (arena) { if (sim.focus && (sim.focus.dead || d2(sim.focus.pos, p.pos) > T.focus.lose)) sim.focus = null; arena.step(dt); F.step(dt); friends.step(dt); abilities.step(dt); brews.step(dt); if (F.order.id === 'attack' && !F.mark && !F.spot) F.release(); sim.agents = [...friends.show()]; return; }
    if ((glance -= dt) <= 0) { glance = 0.4; map.look(p.pos); if (drone.flying) map.look(drone.pos, true); }
    if (sim.focus && (sim.focus.dead || drone.flying || d2(sim.focus.pos, p.pos) > T.focus.lose)) sim.focus = null;
    if (!link) wilds.step(dt); lookOut(); newPlace(); deeper(); trail(); rest(dt); mode.farthest = Math.max(mode.farthest, d2(p.pos, began)); if (link) { mode.hurry = tierHere().hurry; mode.unnoticed = sneak.quiet() && sneak.unseen; } else danger(dt); F.step(dt); friends.step(dt); sneak.step(dt); abilities.step(dt); brews.step(dt); hunt.step(dt); drone.step(dt, input);
    // Sent somewhere or after somebody, they come back when it is quiet there, or when the player walks on without them.
    if (F.order.id === 'attack') { const at = F.mark?.pos || F.spot; mode.idle = !at ? 9 : F.mark || F.foes.some((f) => !f.dead && d2(f.pos, at) < 7) ? 0 : (mode.idle || 0) + dt; if (mode.idle > 3 || !at || d2(at, p.pos) > T.callBack) { mode.idle = 0; F.release(); } }
    const out = friends.show(); if (link) for (const a of link.agents()) out.add(a);
    for (const s of mode.sites) {
      const c = s.captive; if (!c || c.captive === 'taken' || !wilds.awake(s)) continue;
      out.add(c);
      if (!link) captive(s, c, dt);
    }
    sim.agents = sim.agents.filter((a) => out.has(a)); for (const c of out) if (!sim.agents.includes(c)) sim.agents.push(c);
    wayHome(dt);
  };
  if (arena) arena.fresh();
  sim.emit({ type: 'run', time: kit.time });
  return mode;
}
