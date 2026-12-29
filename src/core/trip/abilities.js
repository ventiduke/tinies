// What a creature and a staff can do together (COMBAT.md): the three abilities a creature learns as it grows, its special
// thing ("Your turn"), and the strike and the abilities of the staff. All names and numbers are in data/builds.json; each
// `kind` there is one rule here. Nothing else in the game knows who can do what.
//
// A state on a foe is worth nothing by itself: whoever makes use of it says so here.

const d2 = (a, b) => Math.hypot(a[0] - b[0], a[2] - b[2]), spot = (o) => [o.pos[0], o.size * 0.5, o.pos[2]];

export const creatureOf = (db, species) => db.builds.creature[species];
const twisted = new WeakMap();
/** What a creature can do in the shape it has: the same three abilities and the same special thing, always. `twists` are
 *  those of its evolution (mountain.js): each changes some numbers of one of them, all the way or halfway. */
export function skillsOf(db, species, twists = []) {
  const base = creatureOf(db, species); if (!twists.length) return base;
  if (twisted.has(twists)) return twisted.get(twists);
  const change = (a) => twists.filter((t) => t.on === a.kind).reduce((n, t) => { const out = { ...n, twist: t }; for (const [k, v] of Object.entries(t.set)) { const was = n[k] || 0, now = t.much === 'all' ? v : (was + v) / 2; out[k] = Number.isInteger(was) && Number.isInteger(v) && COUNTS.has(k) ? Math.round(now) : now; } return out; }, a);
  const out = { ...base, abilities: base.abilities.map(change), special: change(base.special) }; twisted.set(twists, out); return out;
}
const COUNTS = new Set(['jumps', 'most', 'count', 'food']);
/** How many abilities a creature has learned at a level. */
export const learnedAt = (db, level) => db.builds.learn.filter((l) => l <= level).length;
/** How many friends a staff can lead at a level. */
export const leadsAt = (db, staff, level) => { const n = db.builds.staff[staff].friends; return n[Math.min(n.length, Math.max(1, level)) - 1]; };
/** The four staffs. Each is one kind with two paths; the first path is also what it is before it takes one, at level 1. */
export const kindOf = (db, staff) => db.builds.kind[db.builds.staff[staff].kind];
export const baseOf = (db, staff) => kindOf(db, staff).paths[0].id;
/** What a staff is called: its kind, and from level 2 on its path. */
export const staffName = (db, staff, level = 1) => { const S = db.builds.staff[staff]; return level > 1 ? `${kindOf(db, staff).name}, ${S.path.name.toLowerCase()}` : kindOf(db, staff).name; };
/** The way a staff has gone: only at the highest level, the first one if nothing was picked. */
export const wayOf = (db, staff, level, way = null) => { const S = db.builds.staff[staff]; return S.ways && level > S.costs.length ? S.ways.find((w) => w.id === way) || S.ways[0] : null; };
/** A staff with its level and its way worked in: what it strikes with, and the abilities it has. */
export function staffAt(db, staff, level = 1, way = null) {
  const S = db.builds.staff[staff], W = wayOf(db, staff, level, way), strike = { ...db.modes.item[staff], ...S.strike, ...W?.strike };
  strike.damage *= 1 + db.builds.strength.perStaffLevel * (level - 1);
  return { id: staff, level, way: W?.id || null, strike, abilities: S.abilities.filter((a) => a.level <= level).map((a) => ({ ...a, ...W?.abilities?.[a.id] })), friends: leadsAt(db, staff, level) };
}

/** `kit`: { staff, level, way }. Sets the orders of the field and hooks into it. */
export function createAbilities(sim, F, friends, kit) {
  const db = sim.db, B = db.builds, p = sim.player, say = F.say, staff = staffAt(db, kit.staff, kit.level || 1, kit.way), boon = kit.boon || { strike: 1, reach: 0, cool: 1 }; staff.strike.damage *= boon.strike; staff.strike.range += boon.reach;
  const own = new Map(friends.groups.map((g) => [g, { get def() { return skillsOf(db, g.species, g.def.twists); }, learned: learnedAt(db, g.best), cds: {}, heat: 0, heatLeft: 0, calm: 0, bubble: true }]));
  const A = { staff, own, marked: null, bubble: false, hives: [], twice: 0, last: null };

  // ---- Pieces ---------------------------------------------------------------------------------------
  /** An ability of a creature by its rule, if it has learned it. */
  const has = (g, kind) => { const S = own.get(g), i = S.def.abilities.findIndex((a) => a.kind === kind); return i >= 0 && i < S.learned ? S.def.abilities[i] : null; };
  const ready = (S, a) => !(S.cds[a.id] > 0), used = (S, a) => { S.cds[a.id] = a.every * boon.cool; };
  const ours = () => friends.groups.filter((g) => !g.out && friends.bodies(g).length), lead = (g) => friends.bodies(g)[0];
  const out = (f) => f.dead || f.under || f.asleep || f.turned, around = (pos, r) => F.foes.filter((f) => !out(f) && d2(f.pos, pos) - f.radius <= r);
  const closest = (list, pos, far = 99) => { let best = null, bd = far; for (const f of list) { const d = d2(f.pos, pos) - f.radius; if (d < bd) { bd = d; best = f; } } return best; };
  /** The staff grows with the friend, so that who does not strike hard itself still makes a difference. */
  const mine = () => 1 + B.strength.perFriendLevel * (Math.max(1, ...ours().map((g) => g.level)) - 1);
  /** How hard a friend's special things hit: several small ones count for more than one. */
  const might = (g) => { const l = friends.bodies(g); return l.length ? l[0].damage * Math.sqrt(l.length) : 0; };
  const heal = (n, why = null) => { if (p.state !== 'active' || p.rt.hp >= p.rt.maxHp || n <= 0) return false; const was = p.rt.hp; p.rt.hp = Math.min(p.rt.maxHp, was + n); say('mended', { pos: [p.pos[0], 1, p.pos[2]], me: true, much: p.rt.hp - was, why }); return true; };
  A.mend = heal; A.mine = mine;
  const show = (id, pos, more = {}) => say('ability', { id, pos: [pos[0], 0, pos[2]], ...more });
  const jump = (from, to, status, color = null) => say('jump', { from: spot(from), to: spot(to), color: color || db.effects[status]?.color || '#f4ead0' });

  /** Solid ice: it cannot move, and it cannot be done again at once. Big ones only lose their balance. */
  F.freeze = (f, seconds, who) => {
    if (out(f) || f.thaw > 0) return false; F.touch(f, 'frozen', 1, false, null, who); if (f.def.big) { F.shake(f, 45); f.thaw = 6; return true; } if (f.def.still) return false;
    const s = seconds * (f.def.heavy ? 0.65 : 1); f.solid = s; f.stun = Math.max(f.stun, s); f.thaw = s + 3; f.act = null; f.status.frozen = { k: 1, t: s, who }; say('solid', { id: f.id, pos: spot(f), size: f.size }); return true;
  };
  /** Pulls foes to a place. */
  function pull(pos, r, seconds = 0.5) { for (const f of around(pos, r)) { if (f.def.big || f.def.still) continue; const d = d2(f.pos, pos), v = Math.min(38, Math.max(0, d - 0.9) * 6.8) * (f.def.heavy ? 0.4 : 1); if (d > 0.1) f.vel = [((pos[0] - f.pos[0]) / d) * v, 0, ((pos[2] - f.pos[2]) / d) * v]; f.stun = Math.max(f.stun, seconds); } }
  /** Whom a special thing is meant for: who was pointed out, or whoever is closest. */
  const goal = (u, far) => (F.mark && !out(F.mark) && d2(F.mark.pos, u.pos) < far + 3 ? F.mark : F.sight && !out(F.sight) && d2(F.sight.pos, u.pos) < far ? F.sight : closest(F.foes.filter((f) => !out(f)), u.pos, far));

  // ---- "Your turn": what a creature does when it is told to ------------------------------------------------
  /** Each gets the group, the body that does it and its numbers. False if there was nobody to do it to. */
  const SPECIAL = {
    fireRush(g, u, s) {
      const f = goal(u, s.far); if (!f) return false; const at = f.pos.slice(), d = d2(u.pos, at), total = 0.3 + d * 0.025; u.safe = total + 0.5;
      u.toss = { t: 0, total, x: (at[0] - u.pos[0]) / total, z: (at[2] - u.pos[2]) / total, high: 1.1 + d * 0.1, lands: () => { show('fireRush', u.pos, { radius: s.radius }); for (const o of around(u.pos, s.radius)) F.hurtFoe(o, might(g) * s.damage, { from: u.pos, status: 'burning', gain: 1, knock: s.knock, who: g.def.name }); if (s.ground) F.addPatch({ status: 'burning', radius: s.radius * 0.7, seconds: s.ground, who: g.def.name, by: 'rush' }, u.pos); } };
      return true;
    },
    storm(g, u, s) {
      const list = around(u.pos, s.radius).sort((a, b) => d2(a.pos, u.pos) - d2(b.pos, u.pos)).slice(0, s.most); if (!list.length) return false; show('storm', u.pos, { radius: s.radius });
      list.forEach((f, i) => F.after(i * 0.07, () => { if (out(f)) return; say('bigBolt', { pos: spot(f), size: 0.7 }); F.hurtFoe(f, might(g) * s.damage, { from: u.pos, status: 'charged', gain: 1, who: g.def.name }); f.stun = Math.max(f.stun, f.def.big ? 0 : s.stun); })); return true;
    },
    spit(g, u, s) {
      const f = goal(u, s.far); if (!f) return false;
      F.lob([u.pos[0], 0.5, u.pos[2]], f.pos.slice(), 0.5, { side: 'own', status: 'toxic', color: db.effects.toxic.color, size: 0.3, land: (q) => { show('spit', q, { radius: s.radius }); for (const o of around(q, s.radius)) F.hurtFoe(o, might(g) * s.damage, { from: q, status: 'toxic', gain: 1, who: g.def.name }); F.addPatch({ status: 'toxic', radius: s.radius, seconds: s.seconds, who: g.def.name }, q); } }); return true;
    },
    challenge(g, u, s) {
      const list = around(u.pos, s.radius); show('challenge', u.pos, { radius: s.radius }); own.get(g).tough = s.seconds;
      for (const f of list) { F.hurtFoe(f, u.damage, { from: u.pos, smash: true, who: g.def.name }); if (f.dead) continue; f.taunt = { by: u, left: s.seconds }; f.target = u; f.think = 0.3; f.hunt = !f.def.leash; if (!f.def.big) f.stun = Math.max(f.stun, s.stun); }
      return true;
    },
    coldBreath(g, u, s) { const f = goal(u, s.far); if (!f) return false; const at = f.pos.slice(); show('coldBreath', at, { radius: s.radius, from: spot(u) }); for (const o of around(at, s.radius)) { F.hurtFoe(o, u.damage * s.damage, { from: at, status: 'frozen', gain: 1, who: g.def.name }); if (!o.dead) F.freeze(o, s.seconds, g.def.name); } return true; },
    spill(g, u, s) { const f = goal(u, s.far); if (!f) return false; const at = f.pos.slice(); show('spill', at, { radius: s.radius }); F.addPatch({ status: 'oiled', radius: s.radius, seconds: s.seconds, who: g.def.name, by: 'slick' }, at); pull(at, s.reach); return true; },
    gush(g, u, s) { const k = 1 + 0.12 * (g.level - 1); show('gush', p.pos, { radius: s.radius }); heal(s.you * k); u.hp = Math.min(u.max, u.hp + u.max * s.own); for (const f of around(p.pos, s.radius)) F.hurtFoe(f, u.damage * s.damage, { from: p.pos, status: 'wet', gain: 1, knock: s.knock, who: g.def.name }); return true; },
  };
  /** A small one (`swarm` of a caller). It belongs to its group, but is no body of it: nothing is lost when it falls. */
  const swarmOf = (g) => F.units.filter((u) => u.minion === g && !u.dead);
  function sendOut(g, pos, { left = Infinity, prey = null } = {}) {
    const S = own.get(g).def.swarm, k = 1 + S.perLevel * (g.level - 1), a = sim.rng.range(0, 6.283), L = lead(g), hp = S.hp * k; if (!L) return null;
    const u = F.addUnit(g.def.like, [pos[0] + Math.sin(a) * 0.7, 0.3, pos[2] + Math.cos(a) * 0.7], { kind: g.species, minion: g, who: g.def.name, hp, max: hp, damage: L.damage * S.share, rate: S.rate, range: S.range, speed: S.speed, size: S.size, radius: S.size * 0.42, hover: S.hover, attack: 'touch', status: null, smash: false, gain: 0, left, onBig: S.onBig, flank: true });
    u.order = F.order; if (prey) { u.target = prey; u.think = 1; } say('joined', { pos: spot(u) }); return u;
  }
  /** What is taken off a foe lies at the player's feet. Each has something once. */
  SPECIAL.snatch = (g, u, s) => {
    const f = goal(u, s.far); if (!f) { const S = own.get(g); if (S.load || S.dig > 0) return false; if (S.goal) S.goal.fetched = false; S.goal = null; return digUp(g, s.dig); } const at = f.pos.slice(), d = d2(u.pos, at), total = 0.22 + d * 0.02; u.safe = total + 0.5;
    u.toss = { t: 0, total, x: (at[0] - u.pos[0]) / total, z: (at[2] - u.pos[2]) / total, high: 0.7, lands: () => {
      if (out(f)) return; show('snatch', f.pos, { radius: f.radius + 0.5, up: f.size * 0.6 }); F.hurtFoe(f, might(g) * s.damage, { from: u.pos, who: g.def.name }); if (!f.dead && !f.def.big) f.stun = Math.max(f.stun, s.stun); if (f.def.big) F.shake(f, 30);
      if (f.robbed) return; f.robbed = true; for (let i = 0; i < s.food; i++) F.addMorsel(f.pos); if (f.def.size >= 1 || sim.rng.chance(0.35)) kit.find?.(f.pos);
    } }; return true;
  };
  SPECIAL.swarm = (g, u, s) => { const f = goal(u, s.far); if (!f) return false; show('swarm', f.pos, { radius: f.radius + 1.4, from: spot(u) }); if (!f.def.big) f.stun = Math.max(f.stun, s.stun); for (let i = 0; i < s.count; i++) sendOut(g, i % 2 ? f.pos : u.pos, { left: s.seconds, prey: f }); for (const o of swarmOf(g)) { o.target = f; o.think = 1.2; } return true; };
  /** Stung often enough, a foe changes sides. Big ones and nests never do. */
  function sting(u, f) {
    const g = u.minion || u.group, a = g && has(g, 'charm'); if (!a || out(f) || f.def.big || f.def.still || f.immune > 0) return; f.stings = (f.stings || 0) + 1;
    if (f.stings < a.stings * (f.def.size >= 1 ? a.heavy : 1) || F.foes.filter((o) => o.turned).length > 1 || !F.foes.some((o) => o !== f && !out(o) && !o.def.big && d2(o.pos, f.pos) < 14)) return;
    f.stings = 0; f.turned = { left: a.seconds, damage: lead(g).damage * a.damage * (f.def.size >= 1 ? 1.8 : 1), who: g.def.name }; f.immune = a.seconds + 10; f.stun = 0; f.act = f.move = f.taunt = null; f.status = {}; if (F.mark === f) F.release(); show('charm', f.pos, { radius: f.radius + 0.5, up: f.size });
  }
  function special() { let any = false; for (const g of ours()) { const s = own.get(g).def.special; if (SPECIAL[s.kind](g, lead(g), s)) any = true; } if (!any) { F.cooldowns.special = 0.8; say('nobody'); } }

  // ---- What the staff can do -----------------------------------------------------------------------------------
  const stuck = (f) => f.stun > 0 || f.held > 0 || f.solid > 0 || f.down > 0 || (f.def.big && f.act?.phase === 'rest');
  const looksAway = (f) => f.solid > 0 || f.down > 0 || Math.abs(Math.atan2(Math.sin(Math.atan2(p.pos[0] - f.pos[0], p.pos[2] - f.pos[2]) - f.yaw), Math.cos(Math.atan2(p.pos[0] - f.pos[0], p.pos[2] - f.pos[2]) - f.yaw))) > 1.75;
  /** Slowed, held, frozen, or it has not noticed anybody: prey. */
  const preyed = (f) => stuck(f) || f.drag?.left > 0 || f.status.frozen?.k > 0.3 || (!f.hunt && !f.def.still && !f.def.big);
  const nothing = (id) => { F.cooldowns[id] = 0.8; say('nobody'); };
  const STAFF = {
    stand: (a) => { F.addWard(p.pos, a.radius, a.seconds, 'stand'); show('stand', p.pos, { radius: a.radius }); },
    bigWave(a) { show('bigWave', p.pos, { radius: a.radius }); heal(a.you); for (const u of F.units) if (!u.dead) { u.hp = Math.min(u.max, u.hp + u.max * a.friend); say('mended', { pos: spot(u) }); } for (const f of around(p.pos, a.radius)) F.hurtFoe(f, a.damage * mine(), { from: p.pos, status: 'wet', gain: 1, knock: a.knock, who: staff.strike.name }); },
    wash(a) { show('wash', p.pos, { radius: 2.4 }); F.on = {}; F.web = 0; F.clean = a.seconds; p.rt.stun = p.rt.frozenLock = 0; heal(a.you); for (const u of F.units) if (!u.dead) { u.on = {}; u.web = u.fear = u.stun = 0; u.hp = Math.min(u.max, u.hp + u.max * a.friend); show('wash', u.pos, { radius: 1 }); } },
    mark(a) { const f = (sim.focus && !out(sim.focus) && sim.focus) || F.sight || F.lookFor(0.5, 24) || closest(F.foes.filter((x) => !out(x)), p.pos, 14); if (!f) { nothing(a.id); return; } A.marked = { f, left: a.seconds, power: a.power }; show('mark', f.pos, { radius: f.radius + 0.6 }); },
    thunder(a) { const list = around(p.pos, a.radius).filter(stuck); if (!list.length) { nothing(a.id); return; } show('thunder', p.pos, { radius: 2 }); list.forEach((f, i) => F.after(0.05 + i * 0.05, () => { if (out(f)) return; say('bigBolt', { pos: spot(f), size: 1 }); F.hurtFoe(f, a.damage * mine(), { from: p.pos, status: 'charged', gain: 1, who: staff.strike.name }); })); },
    behind(a) {
      const f = (sim.focus && !out(sim.focus) && d2(sim.focus.pos, p.pos) - sim.focus.radius < a.range && sim.focus) || closest(F.foes.filter((x) => !out(x) && !x.aloft), p.pos, a.range); if (!f) { nothing(a.id); return; }
      const yaw = Math.atan2(f.pos[0] - p.pos[0], f.pos[2] - p.pos[2]); sim.facePlayer(yaw);
      for (let i = 0; i < a.cuts; i++) F.after(i * 0.13, () => { if (out(f) || d2(f.pos, p.pos) - f.radius > a.range + 1.5) return; const back = looksAway(f); F.sinceAttack = 0; say('swing', { item: staff.id, pos: p.pos.slice(), yaw: Math.atan2(f.pos[0] - p.pos[0], f.pos[2] - p.pos[2]), range: a.range, arc: 0.7, hits: 1 }); show('behind', f.pos, { deep: back, radius: f.radius, up: f.size * 0.5 }); F.hurtFoe(f, a.damage * mine() * (back ? a.back : 1), { from: p.pos, who: staff.strike.name }); if (f.dead && a.again) F.cooldowns[a.id] = 0; });
    },
    fireLine(a) {
      const yaw = p.yaw, x = Math.sin(yaw), z = Math.cos(yaw);
      for (let i = 0; i < a.count; i++) { const at = [p.pos[0] + x * (1.8 + i * a.gap), 0, p.pos[2] + z * (1.8 + i * a.gap)]; F.after(i * 0.07, () => { show('fireLine', at, { radius: a.radius }); for (const f of around(at, a.radius)) if (!(f.scorched > F.time)) { f.scorched = F.time + 1; F.hurtFoe(f, a.damage * mine(), { from: p.pos, status: 'burning', gain: 1, who: staff.strike.name }); } F.addPatch({ status: 'burning', radius: a.radius, seconds: a.seconds, who: staff.strike.name, by: `line${i}` }, at); }); }
    },
    stoke(a) { const list = around(p.pos, a.radius).filter((f) => f.status.burning?.k > 0.12); if (!list.length) { nothing(a.id); return; } for (const f of list) { const k = f.status.burning.k; f.status.burning = { ...f.status.burning, k: 1, t: a.seconds }; show('stoke', f.pos, { radius: f.radius + 0.4, up: f.size * 0.5 }); F.hurtFoe(f, a.damage * k * mine(), { from: p.pos, who: staff.strike.name }); } },
    double(a) { A.twice = a.seconds; A.twiceBy = a; show('double', p.pos, { radius: 1.2 }); },
    bait(a) { const l = sim.throwLanding(1), d = d2(l, p.pos), k = Math.min(1, a.far / (d || 1)), at = [p.pos[0] + (l[0] - p.pos[0]) * k, 0, p.pos[2] + (l[2] - p.pos[2]) * k]; F.lob([p.pos[0], 1.5, p.pos[2]], at, 0.45, { side: 'own', bait: true, color: a.color, size: 0.24, land: (q) => { F.baits = [{ bait: true, pos: q, radius: 0.35, size: 0.6, vel: [0, 0, 0], def: {}, lure: a.lure, left: a.seconds, total: a.seconds }]; show('bait', q, { radius: 1.6 }); for (const f of around(q, a.far)) f.think = Math.min(f.think, 0.1); } }); },
    guard(a) { for (const g of ours()) for (const u of friends.bodies(g)) { u.ward = { hp: u.max * a.share, left: a.seconds }; u.on = {}; u.web = u.fear = u.stun = 0; show('guard', u.pos, { radius: u.radius + 0.4 }); } },
    noFear(a) { F.brave = a.seconds; for (const u of F.units) u.fear = 0; show('noFear', p.pos, { radius: 3 }); },
    hide(a) { sim.mode.sneak.hide(a.seconds); F.release(); show('hide', p.pos, { radius: 2 }); for (const u of F.units) { u.target = null; u.think = 0.3; show('hide', u.pos, { radius: u.radius + 0.4 }); } },
    smoke(a) { show('smoke', p.pos, { radius: a.radius, seconds: a.seconds }); F.release(); F.order = { id: 'gather' }; for (const u of F.units) { u.order = F.order; u.target = null; u.think = 0.4; } for (const f of around(p.pos, a.radius)) { if (f.def.big || f.def.still) continue; f.stun = Math.max(f.stun, a.stun); f.hunt = false; f.target = f.taunt = null; f.act = f.move = null; f.weary = Math.max(f.weary || 0, a.seconds); if (f.raider) { f.raider = false; f.leaves = true; } } },
    wind(a) { F.wind = a.seconds; A.breeze = a; show('wind', p.pos, { radius: 4 }); },
  };

  F.staffName = staff.strike.name; // 'Get it' is for the friends
  F.orders = [...B.orders.map((o) => (o.id === 'special' ? { ...o, cooldown: Math.max(1, ...friends.groups.map((g) => own.get(g).def.special.cooldown)), ...(friends.groups.length === 1 ? { icon: own.get(friends.groups[0]).def.special.icon, does: own.get(friends.groups[0]).def.special } : {}), able: () => ours().length > 0, run: special } : o)),
    ...staff.abilities.filter((a) => a.kind).map((a, i) => ({ id: a.id, key: B.keys[i], name: a.name, icon: a.icon, color: a.color, cooldown: a.cooldown, staff: true, run: () => STAFF[a.kind](a) }))].map((o) => (o.cooldown ? { ...o, cooldown: o.cooldown * boon.cool } : o));

  // ---- What goes on by itself ----------------------------------------------------------------------------------------
  const wasStrike = F.onStrike;
  F.onStrike = (u, f) => {
    wasStrike?.(u, f); sim.mode.sneak?.reveal(); sting(u, f); const g = u.group; if (!g || f.dead && !f.status) return; const S = own.get(g), who = g.def.name; let a;
    if ((a = has(g, 'jumpFire')) && ready(S, a) && f.status.burning?.k >= 0.5) { const seen = new Set([f]); for (let i = 0; i < a.jumps; i++) { const b = closest(F.foes.filter((o) => !seen.has(o) && !out(o)), f.pos, a.reach); if (!b) break; seen.add(b); used(S, a); jump(f, b, 'burning'); F.hurtFoe(b, u.damage * a.damage, { from: f.pos, status: 'burning', gain: a.gain, who }); } }
    if ((a = has(g, 'forked'))) { let from = f; const seen = new Set([f]); for (let i = 0; i < a.jumps; i++) { const b = closest(F.foes.filter((o) => !seen.has(o) && !out(o) && o.status.charged?.k > 0.12), from.pos, a.reach); if (!b) break; seen.add(b); jump(from, b, 'charged'); F.hurtFoe(b, u.damage * a.damage, { from: from.pos, status: 'charged', gain: u.gain * 0.5, who }); from = b; } }
    if ((a = has(g, 'slick')) && ready(S, a)) { used(S, a); F.addPatch({ status: 'oiled', radius: a.radius, seconds: a.seconds, who, by: 'slick' }, f.pos); }
    if ((a = has(g, 'ram')) && ready(S, a) && !f.dead && !f.def.still) { used(S, a); show('ram', f.pos, { from: spot(u), up: f.size * 0.5 }); F.hurtFoe(f, u.damage * a.damage, { from: u.pos, status: 'oiled', gain: 0.6, knock: a.knock, who }); if (!f.def.big) f.stun = Math.max(f.stun, f.def.heavy ? a.stun * 0.5 : a.stun); }
  };
  /** A foe has fallen (trip.js), and `who` felled it. With some staffs that mends the player: not for what a nest keeps hatching, or one could stand there for ever. */
  A.felled = (f, who = null) => {
    const M = staff.strike.mends; if (M && who === staff.strike.name && !(f.fresh !== undefined && f.nest)) heal(f.def.size >= 1 ? M.large : M.small, 'felled');
    for (const g of ours()) {
      const S = own.get(g); let a;
      if ((a = has(g, 'frenzy')) && d2(f.pos, lead(g).pos) < a.reach) { S.heat = Math.min(a.most, S.heat + 1); S.heatLeft = a.seconds; }
      if ((a = has(g, 'passOn')) && f.status.toxic?.k > 0.2) { const list = F.foes.filter((o) => o !== f && !out(o) && d2(o.pos, f.pos) - o.radius < a.reach).sort((x, y) => d2(x.pos, f.pos) - d2(y.pos, f.pos)).slice(0, a.most), n = lead(g).damage * a.damage; for (const o of list) F.after(0.08, () => { if (out(o)) return; jump(f, o, 'toxic'); F.hurtFoe(o, n, { from: f.pos, status: 'toxic', gain: a.gain, who: g.def.name }); }); }
    }
  };
  F.onStruck = (f, it, hit) => {
    if (it.passes) for (const id in f.status) { const k = f.status[id].k; if (k < 0.25) continue; for (const o of F.foes) if (o !== f && !out(o) && d2(o.pos, f.pos) - o.radius <= it.reach && !(o.status[id]?.k > k)) F.touch(o, id, it.passes * k, false, f.pos, it.name); }
    if (it.jumps) { let from = f; const seen = new Set([f]); for (let i = 0; i < it.jumps; i++) { const b = closest(F.foes.filter((o) => !seen.has(o) && !out(o)), from.pos, it.reach); if (!b) break; seen.add(b); jump(from, b, 'charged'); F.hurtFoe(b, it.damage * 0.6, { ...hit, from: from.pos, gain: hit.gain * 0.6 }); from = b; } }
  };
  F.favour = (f, { who }) => { let k = A.marked?.f === f ? A.marked.power : 1; if (who === staff.strike.name && staff.strike.preys && A.stab?.has(f)) k *= A.stab.get(f); for (const g of friends.groups) if (who === g.def.name) { const a = has(g, 'feast'); if (a) k *= 1 + a.power * (f.status.toxic?.k || 0); } return k; };
  F.onHarm = (o, amount, foe) => {
    if (o.player) { if (sim.player.safe > 0) return amount; for (const g of ours()) { const a = has(g, 'bubble'), S = own.get(g); if (a && S.bubble && amount >= a.from) { S.bubble = false; S.cds.bubble = a.every; A.bubble = false; show('bubble', p.pos, { radius: 1.2 }); return 0; } } return amount; }
    if (o.ward?.left > 0) { const hit = Math.min(o.ward.hp, amount); o.ward.hp -= hit; amount -= hit; o.safe = Math.max(o.safe || 0, amount > 0 ? 0 : 0.05); if (o.ward.hp <= 0) { o.ward = null; show('guard', o.pos, { radius: o.radius + 0.4, back: true }); } if (amount <= 0) return 0; }
    const a = o.group && has(o.group, 'thorns'); if (a && foe && !foe.dead && d2(foe.pos, o.pos) - foe.radius < 4.5) F.after(0.02, () => { if (!out(foe)) { show('thorns', foe.pos, { up: foe.size * 0.5, radius: foe.radius }); F.hurtFoe(foe, amount * a.back, { from: o.pos, who: o.group.def.name }); } });
    return amount;
  };

  /** Whom a strike would hit right now: { yaw, foes, at }, for the screen. */
  A.reach = () => F.wouldHit(staff.strike);
  /** Strike with the staff. */
  A.attack = () => {
    const it = { ...staff.strike, damage: staff.strike.damage * mine() }, L = ours()[0] && lead(ours()[0]);
    if (it.stone) { it.status = A.last?.status || null; it.smash = !it.status; } // it carries what was thrown last
    if (it.echoes && L) { it.status = F.statusOf(L); it.smash = !it.status && !!L.smash; }
    if (it.preys) A.stab = new Map(F.foes.filter((f) => !out(f) && preyed(f)).map((f) => [f, (sim.mode.sneak.hidden > 0 && it.first) || it.preys])); // seen as they are now: the blow itself wakes them
    const hit = F.playerAttack(it); if (hit) sim.mode.sneak?.reveal(); if (hit && it.hurry && around(p.pos, it.range).length) F.cooldowns.special = Math.max(0, (F.cooldowns.special || 0) - it.hurry); return hit;
  };
  /** Something is thrown: how much it counts. The sling remembers it. */
  A.toss = (def) => { sim.mode.sneak?.reveal(); if (!def.food) A.last = def; const a = A.twice > 0 && A.twiceBy; A.twice = 0; return a ? { power: a.power, wider: a.wider } : { power: 1, wider: 1 }; };

  // ---- Whoever finds things: it runs and brings them, digs, and takes from nests that sleep -------------------------------
  const fetcher = () => ours().find((g) => has(g, 'fetch')) || null;
  const loose = (f) => !f.taken && !f.far && !f.fetched && !(f.refused > F.time);
  /** What it would be sent for right now: whatever the player looks at, if that is not a foe. */
  A.pointed = () => { const g = fetcher(), a = g && has(g, 'fetch'); if (!a || F.sight) return null; const calm = !F.foes.some((f) => f.hunt && !out(f) && d2(f.pos, p.pos) < 14); return F.lookAmong(F.finds.filter(loose), calm ? 0.4 : 0.1, a.far); };
  const send = (g, f) => { const S = own.get(g); S.goal = f; S.dig = 0; f.fetched = true; f.tagged = true; };
  F.sendFor = () => { const g = fetcher(), f = g && A.pointed(); if (!f) return false; const S = own.get(g); if (S.goal) S.goal.fetched = false; F.order = { id: 'free' }; for (const u of F.units) u.order = F.order; send(g, f); say('sent', { pos: f.pos.slice(), id: f.id, species: g.species, name: g.def.name }); return true; };
  /** It digs where it stands. What comes up is mostly food. */
  function digUp(g, a) { const S = own.get(g); S.dig = a.takes; S.digs = a; return true; }
  function fetching(g, dt) {
    const a = has(g, 'fetch'), S = own.get(g), u = lead(g); if (!a) return; sim.mode.drone.longer = a.drone; const now = tick === 0.2;
    if (now) for (const f of F.finds) if (!f.tagged && !f.taken && d2(f.pos, p.pos) < a.nose) f.tagged = true;
    const hunted = F.foes.some((f) => f.hunt && !out(f) && d2(f.pos, u.pos) < 7), D = has(g, 'dig');
    if (S.dig > 0) { u.errand = { pos: u.pos.slice() }; if (hunted) { S.dig = 0; u.errand = null; return; } if (Math.floor(S.dig * 3) !== Math.floor((S.dig - dt) * 3)) show('dig', u.pos, { radius: 0.8 }); if ((S.dig -= dt) <= 0) { S.dig = 0; u.errand = null; const q = S.digs; for (let i = 0; i < q.food; i++) F.addMorsel(u.pos, { left: Infinity }); if (sim.rng.chance(q.luck)) kit.find?.(u.pos); show('dugUp', u.pos, { radius: 0.8 }); } return; }
    if (S.goal && (S.goal.taken || S.goal.far || !F.finds.includes(S.goal))) S.goal = null; // somebody else was quicker
    if (S.goal && hunted) { S.goal.fetched = false; S.goal = null; }
    if (S.goal) { const f = S.goal; u.errand = { pos: f.pos }; if (d2(u.pos, f.pos) < 1) { S.goal = null; f.taken = true; S.load = { ...f, taken: false, pos: u.pos }; show('fetched', f.pos, { radius: 0.6 }); } return; }
    if (S.load) { // back to the player with it
      u.errand = { pos: [p.pos[0], 0, p.pos[2]] }; if (d2(u.pos, p.pos) > 1.7) return; const f = { ...S.load, pos: u.pos.slice() }; S.load = null; u.errand = null; if (!db.trip.single.includes(f.id) && !db.trip.forage[f.id]) f.n += a.more;
      kit.pick(f); if (!f.taken) { f.refused = F.time + 40; f.fetched = false; F.finds.push(f); } return; // no room: it lays it down
    }
    u.errand = null; if (hunted || F.order.id !== 'free' || !now) return;
    if (ready(S, a)) { const room = sim.mode.bag, f = closest(F.finds.filter((x) => loose(x) && d2(x.pos, p.pos) < a.reach && !F.foes.some((o) => !out(o) && !o.def.still && d2(o.pos, x.pos) < 3.5)).map((x) => ({ x, pos: x.pos, radius: 0 })), u.pos); if (f && room) { used(S, a); send(g, f.x); return; } }
    if (D && ready(S, D) && Q().unseen && Math.hypot(p.vel[0], p.vel[2]) < 9) { used(S, D); digUp(g, D); }
  }
  const Q = () => sim.mode.sneak;
  /** What it is doing, for the screen: { what: 'fetch' | 'bring' | 'dig', id }, or null. */
  A.errand = (g) => { const S = own.get(g); return S.dig > 0 ? { what: 'dig' } : S.goal ? { what: 'fetch', id: S.goal.id } : S.load ? { what: 'bring', id: S.load.id } : null; };
  /** What a creature has learned: { abilities, learned, special }. */
  A.of = (g) => { const S = own.get(g); return { abilities: S.def.abilities, learned: S.learned, special: S.def.special, heat: S.heat }; };

  let tick = 0;
  A.step = (dt) => {
    let quick = 1; tick -= dt; const now = tick <= 0; if (now) tick = 0.2;
    if (A.marked && ((A.marked.left -= dt) <= 0 || A.marked.f.dead)) A.marked = null;
    if (F.wind > 0 && A.breeze) quick *= A.breeze.quick;
    for (const f of F.foes) { if (f.thaw > 0) f.thaw -= dt; if (f.immune > 0) f.immune -= dt; }
    A.twice = Math.max(0, A.twice - dt); for (const u of F.units) if (u.ward && (u.ward.left -= dt) <= 0) u.ward = null; else if (u.ward) u.stun = u.fear = 0;
    A.bubble = false;
    for (const g of friends.groups) {
      const S = own.get(g), n = learnedAt(db, g.best); for (const id in S.cds) S.cds[id] = Math.max(0, S.cds[id] - dt);
      while (S.learned < n) { const a = S.def.abilities[S.learned]; S.learned += 1; say('learned', { name: g.def.name, species: g.species, ability: a.name, line: a.line, icon: a.icon, pos: (lead(g) || p).pos.slice() }); }
      const list = friends.bodies(g); if (g.out || !list.length) { if (S.goal) S.goal.fetched = false; if (S.load) { S.load.fetched = false; S.load.pos = p.pos.slice(); F.finds.push(S.load); } S.goal = S.load = null; S.dig = 0; continue; } const u = list[0]; let a;
      S.heatLeft -= dt; if (S.heatLeft <= 0) S.heat = 0; S.tough = Math.max(0, (S.tough || 0) - dt); a = has(g, 'frenzy'); for (const o of list) { o.quick = a ? 1 + a.each * S.heat : 1; }
      const guard = g.def.knacks.find((k) => k.kind === 'guard'), lure = has(g, 'lure')?.lure || guard?.lure || 0, armor = 1 - (1 - (has(g, 'thorns')?.armor || 0)) * (1 - (guard?.armor || 0)); for (const o of list) { o.lure = lure; o.armor = 1 - (1 - armor) * (S.tough > 0 ? 1 - S.def.special.armor : 1); }
      S.calm = list.some((o) => o.hurt > 0) ? 0 : S.calm + dt;
      if ((a = has(g, 'bigBolt')) && S.calm > a.calm && ready(S, a) && u.target && !out(u.target) && d2(u.target.pos, u.pos) < u.range + 3) { used(S, a); const f = u.target; say('bigBolt', { pos: spot(f), size: 1.4 }); F.hurtFoe(f, might(g) * a.damage, { from: u.pos, status: 'charged', gain: 1, who: g.def.name }); }
      if ((a = has(g, 'chill')) && now) for (const f of around(u.pos, a.radius)) f.drag = { k: f.def.big ? a.slow * 0.4 : a.slow, left: 0.4 };
      if ((a = has(g, 'freezeOne')) && ready(S, a)) { const f = closest(F.foes.filter((x) => !out(x) && !x.def.still && !(x.thaw > 0) && !(x.stun > 0.5) && x.hunt), u.pos, 5); if (f && F.freeze(f, a.seconds, g.def.name)) used(S, a); }
      if ((a = has(g, 'iceRing')) && ready(S, a) && now && d2(u.pos, p.pos) < 12 && around(p.pos, a.near).length >= a.crowd) { used(S, a); F.addWard(p.pos, a.radius, a.seconds, 'ice'); show('iceRing', p.pos, { radius: a.radius }); }
      if ((a = has(g, 'inTheMiddle')) && u.hp < u.max) { const k = Math.min(a.most, around(u.pos, a.radius).length); if (k) { u.hp = Math.min(u.max, u.hp + u.max * a.each * k * dt); if ((S.glint = (S.glint || 0) - dt) <= 0) { S.glint = 1.2; say('mended', { pos: spot(u) }); } } }
      if ((a = has(g, 'drag')) && ready(S, a) && now && around(u.pos, a.radius).filter((f) => !f.def.big && !f.def.still).length >= a.crowd) { const z = sim.zones.find((q) => q.by === 'slick' && q.ttl > 1 && d2(q.pos, u.pos) < a.radius); if (z) { used(S, a); show('drag', z.pos, { radius: a.radius }); pull(z.pos, a.radius); } }
      if ((a = has(g, 'mend')) && ready(S, a)) { const k = 1 + 0.15 * (g.level - 1), you = d2(u.pos, p.pos) < a.radius && heal(a.you * k); if (you || u.hp < u.max * 0.98) { used(S, a); if (you) show('mend', p.pos, { from: spot(u) }); u.hp = Math.min(u.max, u.hp + u.max * a.own); } }
      if ((a = has(g, 'water'))) { if (ready(S, a) && F.sinceAttack < 2 && d2(u.pos, p.pos) < 14) { used(S, a); show('water', p.pos, { radius: a.radius }); F.addPatch({ status: 'wet', radius: a.radius, seconds: a.seconds, who: g.def.name, by: 'water' }, p.pos); } if (sim.zones.some((z) => z.by === 'water' && z.ttl > 0 && d2(z.pos, p.pos) < z.radius)) quick *= a.quick; }
      fetching(g, dt);
      if ((a = has(g, 'thief')) && ready(S, a)) {
        const Q = sim.mode.sneak, s = Q.unseen && sim.mode.sites.find((q) => Q.sleeping(q) && (q.hearts > 0 || q.captive?.captive === 'held') && d2(q.nest.pos, p.pos) < a.reach);
        if (s) { used(S, a); const id = Q.take(s, g), from = spot(s.nest); show('thief', p.pos, { from }); for (let i = 0; i < a.food; i++) F.addMorsel(p.pos); if (id === 'heartstone') F.after(0.5, () => kit.find?.(p.pos, id)); }
      }
      if ((a = has(g, 'escort'))) {
        const small = swarmOf(g), stay = small.filter((o) => o.left === Infinity); for (const o of small) { if (o.left !== Infinity && (o.left -= dt) <= 0) { o.dead = true; say('back', { pos: spot(o) }); } if (u.stun > 0) o.stun = Math.max(o.stun || 0, 0.15); }
        if (stay.length >= a.count) S.cds.escort = a.back; else if (!(S.cds.escort > 0) && !(u.stun > 0)) { S.cds.escort = S.begun ? a.back : 0.15; sendOut(g, u.pos); if (stay.length + 1 >= a.count) S.begun = true; }
      }
      if ((a = has(g, 'hive')) && now && ready(S, a) && around(u.pos, a.near).some((f) => f.hunt || f.def.big)) { used(S, a); A.hives.push({ pos: [u.pos[0], 0, u.pos[2]], left: a.seconds, total: a.seconds, next: 0.8, a, g }); show('hive', u.pos, { radius: 1.2 }); }
      if ((a = has(g, 'bubble'))) { if (!S.bubble && ready(S, a)) { S.bubble = true; show('bubble', p.pos, { radius: 1.2, back: true }); } A.bubble ||= S.bubble; }
    }
    // Foes on a slick slide about. Heavy ones less, big ones not at all.
    for (const g of friends.groups) { const L = has(g, 'slick')?.slide; if (L) for (const z of sim.zones) if (z.by === 'slick' && z.who === g.def.name && z.ttl > 0) for (const f of around(z.pos, z.radius)) {
      if (f.def.big || f.def.still || f.aloft) continue; f.drag = { k: L.slow, left: 0.2 }; if ((f.slideIn = (f.slideIn ?? sim.rng.range(0.2, L.every)) - dt) > 0) continue; f.slideIn = L.every * sim.rng.range(0.8, 1.3); if (sim.rng.next() < L.chance * (f.def.heavy ? 0.5 : 1)) { f.stun = Math.max(f.stun, L.stun); say('slipped', { id: f.id, pos: spot(f) }); }
    } }
    for (const h of A.hives) { h.left -= dt; if ((h.next -= dt) <= 0 && h.left > 1 && swarmOf(h.g).filter((o) => o.hived).length < h.a.most) { h.next = h.a.each; const b = sendOut(h.g, h.pos, { left: 9 }); if (b) b.hived = true; } } A.hives = A.hives.filter((h) => h.left > 0);
    F.quick = quick * (sim.mode.brews?.quick() || 1);
  };
  return A;
}
