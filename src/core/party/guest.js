// A player's side of a wild that is shared (shared.js plays it). The player, the friends, the sack, what the staff and the
// friends can do, the drone and the map are played here as always. The foes, what lies about, the nests and the clock are
// only mirrored: they are where the last message said, and glide on from there.
//
// What the player and the friends do to a foe is shown here at once and sent off. Most of it goes through a handful of
// functions of the field (hurtFoe, touch, addPatch ...), which are replaced here. Abilities also change foes directly, a
// `stun` here and a push there: `compare` finds that out and sends it as a nudge. PARTY.md has the messages.
//
//   const link = createGuest(db, { send, me: 'a', n: 0 });   beginTrip(db, camp, sim, { time, shared: { link, ... } });
//   link.receive(message); link.close();

import { FLAGS, flatOf, round } from './shared.js';

const TAU = Math.PI * 2, d2 = (a, b) => Math.hypot(a[0] - b[0], a[2] - b[2]), at3 = (p) => [p[0], 0, p[1]];
const turnOf = (a) => Math.atan2(Math.sin(a), Math.cos(a)), COUNT = ['stun', 'held', 'solid', 'down', 'fresh', 'roused', 'riled', 'weary'];
/** What the others get to see of what a player does. The rest is for the player alone. */
const SHOWN = new Set(['swing', 'ring', 'flame', 'bolt', 'stone', 'splash', 'ability', 'level', 'evolved', 'levelLost', 'outCold', 'awake', 'lost', 'tossed', 'bigThrow', 'iceBreaks', 'drank', 'jump', 'bigBolt', 'joined', 'chestOpen', 'starTaken', 'rescued', 'stolen',
  'turnLands', 'blowLands', 'dashed', 'loose', 'arrowHit', 'arrowStop', 'arrowBurst', 'thud', 'spell', 'spellEnds', 'lightLands', 'starLands', 'circuit', 'toll', 'stomp', 'slam', 'wheel', 'guarded', 'steps', 'combat', 'twirl']);

export function createGuest(db, { send, me: own = 'me', n: place = 0 }) {
  const P = db.party, link = { mates: new Map(), known: [], over: false, heard: 0, now: 0, me: own };
  let sim = null, mode = null, F = null, p = null, emit = null, out = [], shown = [], wait = 0, looks = 0, wilds = null, starGone = 0, lob = null, early = [];
  const foes = new Map(), finds = new Map(), food = new Map(), zones = new Map(), sites = new Map();
  const act = link.act = (...what) => { if (!link.over) out.push(what); };
  link.siteOf = (c, s = null) => (s || mode.sites.find((q) => q.captive === c))?.id ?? null;

  // ---- What a trip asks of it while it is set up (trip.js) ----------------------------------------------------
  /** Nothing fills a square on this side: it only remembers where the player has been. Whoever sees far asks for it. */
  link.wilds = (w) => {
    wilds = w; w.step = () => {}; w.look = () => { for (const c of mode.world.around(p.pos[0], p.pos[2], db.lands.awake)) if (!w.squares.has(c.key)) w.squares.set(c.key, { cell: c, awake: true, foes: [], finds: [], food: [] }); }; w.awake = (s) => F.foes.includes(s.nest) || !!s.near;
    w.scout = (reach) => act('scout', reach); w.nests = (n) => { if (n) act('nests', n); return []; };
  };
  link.tie = (sim_, mode_, F_) => {
    sim = sim_; mode = mode_; F = F_; p = sim.player; mode.party = link; p.pos[0] += Math.ceil(place / 2) * (place % 2 ? 1 : -1) * P.beside; emit = sim.emit; lob = F.lob;
    sim.emit = (e) => { if (e.type === 'field' && SHOWN.has(e.what)) shown.push(plain(e)); emit(e); };
    F.mirror = mirror; F.hurtFoe = hurtFoe;
    F.touch = (f, status, gain, smash = false, from = null, who = null) => { if (f && !f.dead && !f.turned) act('touch', f.id, status, gain, smash, from && flatOf(from), who); };
    F.shake = (f, by) => { if (by > 0) act('shake', f.id, round(by)); };
    F.addPatch = (how, pos) => { if (how.seconds > 0) act('patch', how, flatOf(pos)); return null; };
    { const ward = F.addWard; F.addWard = (pos, radius, seconds, look, more = {}) => { act('ward', flatOf(pos), radius, seconds, look, plain(more)); return ward(pos, radius, seconds, look, more); }; }
    F.setOff = (status, pos, radius, who = null, all = false) => {
      for (const z of sim.zones) { const r = z.ttl > 0 && db.trip.reactions.find((q) => q.on === z.statusId && q.by === status && q.radius); if (!r || d2(z.pos, pos) > z.radius + radius * 0.5) continue; z.ttl = 0; act('setOff', status, flatOf(pos), radius, who, all); return r; }
      return null;
    };
    F.addMorsel = (pos, more = {}) => { const a = sim.rng.range(0, TAU), r = sim.rng.range(0, 0.7); act('food', [round(pos[0] + Math.sin(a) * r), round(pos[2] + Math.cos(a) * r)], more.left === Infinity || more.left == null ? null : more.left); };
    F.lob = (from, to, flight, more) => { const { land, ...seen } = more; void land; if (more.side === 'own') shown.push({ type: 'lob', from: from.map((n) => round(n)), to: to.map((n) => round(n)), flight, more: plain({ ...seen, side: 'mate' }) }); return lob(from, to, flight, more); };
    for (const m of early.splice(0)) link.receive(m);
  };
  /** Only what can be sent: no functions, no creatures. */
  const plain = (e) => { const o = {}; for (const k in e) { const v = e[k]; if (v == null || typeof v === 'number' || typeof v === 'string' || typeof v === 'boolean') o[k] = typeof v === 'number' ? round(v, 1000) : v; else if (Array.isArray(v) && v.every((n) => typeof n === 'number')) o[k] = v.map((n) => round(n)); } return o; };

  // ---- What the player and the friends do to a foe ------------------------------------------------------------
  /** As `hurtFoe` of the field, up to the point where it gets through: from there on it is played over there. */
  function hurtFoe(f, amount, { from = null, status = null, gain = 0, smash = false, knock = 0, quiet = false, harvest = 1, who = null, cloud = null, mine = false, crit = false } = {}) {
    if (!f || f.dead || f.under || f.turned || link.over) return; const T = db.trip.matchups, match = quiet && !cloud ? 0 : F.matchOf(f.kind, cloud || status || (smash ? 'smash' : null)), through = F.openTo(f);
    const force = amount * (F.mark === f && who !== F.staffName ? F.orderOf('attack').power : 1) * (F.favour ? F.favour(f, { status, who, quiet }) : 1), dealt = force * (match ? (match > 0 ? T.strong : T.weak) : 1) * through;
    const by = quiet || !who ? null : mine || who === F.staffName ? 'you' : 'friend'; F.tally[by || 'other'] += Math.min(dealt, f.hp); f.seen = F.time || 0; f.hurt = 0.12;
    const left = Math.min(dealt, f.hp); f.hp = Math.max(0.5, f.hp - dealt); F.onDealt?.(f, left, who, quiet); if (!quiet) { f.hunt = f.was.hunt = true; f.sinceHurt = 0; }
    if (!quiet) F.say('hit', { pos: [f.pos[0], f.pos[1] + f.size * 0.5, f.pos[2]], damage: dealt, status, foe: f.kind, id: f.id, match, glance: through < 0.7 && !crit, by, who, size: f.size, crit });
    act('hurt', f.id, round(force), { from: from && flatOf(from), status, gain, smash, knock, quiet, harvest, who, cloud, crit });
  }

  /** Did something else change a foe since it was last looked at? Then the shared world has to know. */
  function compare() {
    for (const f of foes.values()) {
      const w = f.was; if (!w || f.dead) continue; let n = null; const tell = (k, v) => { (n ||= {})[k] = v; };
      if (f.stun > w.stun + 0.02) tell('stun', round(f.stun)); if ((f.solid || 0) > w.solid + 0.02) tell('solid', round(f.solid)); if (w.act && !f.act) tell('act', 1); if (w.move && !f.move) tell('move', 1);
      if (f.status !== w.status) { tell('clear', 1); } for (const id in f.status) if (f.status[id] !== w.on[id]) { const s = f.status[id], one = { k: s.k, t: s.t, who: s.who || null }; if (n?.status) n.status[id] = one; else tell('status', { [id]: one }); }
      if (f.vel[0] || f.vel[2]) tell('vel', [round(f.vel[0]), round(f.vel[2])]); if (Math.abs(f.pos[0] - w.x) + Math.abs(f.pos[2] - w.z) > 0.003) tell('pos', [round(f.pos[0] - w.x, 1000), round(f.pos[2] - w.z, 1000)]);
      if (f.taunt && f.taunt !== w.taunt) tell('taunt', [f.taunt.by === p ? 0 : f.taunt.by?.id || 0, f.taunt.left]); if ((w.taunt && !f.taunt) || (w.target && !f.target)) tell('calm', 1); if (f.turned && f.turned !== w.turned) tell('turned', { ...f.turned }); if (f.drag && f.drag !== w.drag) tell('drag', { k: f.drag.k, left: f.drag.left });
      if ((f.weary || 0) !== w.weary) tell('weary', f.weary || 0); if (f.leaves && !w.leaves) tell('leaves', 1); if (!!f.hunt !== w.hunt) tell('hunt', !!f.hunt); if (f.think !== w.think) tell('think', f.think);
      if (n) act('nudge', f.id, n);
    }
  }
  /** How it stands now, for the next comparison. */
  function keep(f) {
    f.vel[0] = f.vel[2] = 0; const w = (f.was ||= {}); w.stun = f.stun || 0; w.solid = f.solid || 0; w.act = f.act; w.move = f.move; w.status = f.status; w.on = { ...f.status }; w.x = f.pos[0]; w.z = f.pos[2]; w.taunt = f.taunt || null; w.target = f.target; w.turned = f.turned || null; w.drag = f.drag || null;
    w.weary = f.weary || 0; w.leaves = !!f.leaves; w.hunt = !!f.hunt; w.think = f.think;
  }

  // ---- Every step -----------------------------------------------------------------------------------------------
  function mirror(dt) {
    compare();
    for (const f of foes.values()) {
      for (const k of COUNT) if (f[k] > 0) f[k] = Math.max(0, f[k] - dt); f.hurt = Math.max(0, f.hurt - dt); f.lunge = Math.max(0, f.lunge - dt); f.sinceMove = (f.sinceMove ?? 9) + dt; if (f.drag) f.drag.left -= dt; if (f.taunt && (f.taunt.left -= dt) <= 0) f.taunt = null;
      const a = f.act; if (a) { a.t -= dt; const m = a.def, k = a.total ? 1 - Math.max(0, a.t) / a.total : 1; if (a.phase === 'go') { if (m.kind === 'ring') a.r += m.speed * dt; else if (m.kind === 'beam') a.now = a.yaw + a.sign * m.sweep * (2 * k - 1); else if (m.kind === 'leap') f.hop = Math.sin(Math.min(1, k) * Math.PI) * (m.hop || 1.2); } } if (f.move) f.move.t -= dt;
      glide(f, dt); keep(f);
    }
    for (const m of link.mates.values()) step(m, dt);
    for (const s of sites.values()) if (s.captive && s.goal) for (let i = 0; i < 3; i++) s.captive.pos[i] += (s.goal[i] - s.captive.pos[i]) * Math.min(1, dt * P.smooth);
    if (mode.waking && !mode.waking.away) mode.waking.t += dt * mode.waking.rate; const star = mode.hunt.star; if (star) { if (star.falls > 0) star.falls -= dt; else star.left -= dt; }
    // What was picked up, eaten or laid down.
    for (const [k, f] of finds) if (f.taken) { act('take', k, 0); finds.delete(k); } else if (f.n !== f.told) { act('take', k, f.n); f.told = f.n; }
    F.finds = F.finds.filter((f) => { if (f.taken) return false; if (finds.get(f.net) === f) return true; act('find', f.id, f.n, flatOf(f.pos)); return false; });
    for (const [k, m] of food) if (m.taken) { act('ate', k); food.delete(k); } else if (!(m.left > 0)) food.delete(k);
    flush(dt);
  }
  /** It moves on the way it was going, and is pulled to where it ought to be by now. */
  function glide(o, dt) {
    const g = o.goal; if (!g) return; g[0] += g[2] * dt; g[1] += g[3] * dt; g[4] = (g[4] || 0) + dt; if (g[4] > 0.4) g[2] = g[3] = 0; const x = g[0] - o.pos[0], z = g[1] - o.pos[2], k = Math.hypot(x, z) > P.jump ? 1 : Math.min(1, dt * P.smooth);
    o.pos[0] += x * k; o.pos[2] += z * k; if (o.turnTo != null) o.yaw += turnOf(o.turnTo - o.yaw) * Math.min(1, dt * P.smooth);
  }
  /** A new place for something that glides. The way it goes comes from the last two. */
  function aim(o, x, z, vel = null) { const g = o.goal; if (!g) { o.pos[0] = x; o.pos[2] = z; o.goal = [x, z, 0, 0, 0, x, z]; return; } const t = Math.max(1 / P.rate, g[4] || 0.05), v = vel || [(x - g[5]) / t, (z - g[6]) / t]; o.goal = [x, z, v[0], v[1], 0, x, z]; }

  // ---- Off with it -------------------------------------------------------------------------------------------------
  function flush(dt) {
    const m = {}; if ((wait -= dt) <= 0) { wait = 1 / P.rate; m.s = me(); } if ((looks -= dt) <= 0) { looks = 0.5; wilds.look(); } if (out.length) { m.do = out; out = []; }
    for (const s of F.shots) if (!s.arc && !s.told && s.side === 'own') { s.told = true; if (s.target) shown.push({ type: 'shot', from: s.pos.map((n) => round(n)), to: s.target.id, speed: s.speed, color: s.color, size: s.size, zap: !!s.zap, status: s.status || null }); }
    if (shown.length) { m.ev = shown; shown = []; } if (m.s || m.do || m.ev) send(m);
  }
  /** Where the player and the friends are, and what they look like doing it. */
  function me() {
    const C = mode.combat, D = mode.drone, S = mode.sneak, list = [], T = C.turning;
    for (const u of F.units) if (!u.dead && !u.air) list.push([u.id, u.agent?.speciesId || null, u.agent?.form || null, round(u.pos[0]), round(u.pos[1] + (u.hop || 0)), round(u.pos[2]), round(u.vel[0]), round(u.vel[2]), round(u.yaw), round(u.radius), round(u.size), round(u.scale || 1), round(Math.max(0, u.hp / u.max)), u.lunge > 0.18 ? 1 : 0, u.on ? Object.keys(u.on).filter((id) => u.on[id] > 0) : 0, round(u.lure || 0), u.firm ? 1 : 0, u.kind]);
    return {
      p: p.pos.map((n) => round(n)), v: [round(p.vel[0]), round(p.vel[2])], r: round(p.face ?? p.yaw), l: round(p.yaw), pi: round(p.pitch), st: p.state === 'active' && mode.state === 'play' ? 'active' : 'down', h: [round(p.rt.hp, 10), round(p.rt.maxHp, 10)], g: p.onGround ? 1 : 0, gl: p.gliding ? 1 : 0, sn: p.sneak ? 1 : 0, hi: round(S.hidden), sa: round(Math.min(9, F.sinceAttack)),
      da: p.dash && p.dash.kind !== 'blow' ? [round(p.dash.t), p.dash.total, p.dash.keep ? 1 : 0] : null, tw: F.twirl ? [F.twirl.id, round(F.twirl.t), F.twirl.total] : null, co: C.on ? 1 : 0, tu: T ? [T.to ? 1 : 0, round(T.t), T.of] : null, po: C.on && !T ? C.way.pose?.() || null : null, ty: C.type,
      lv: Math.max(1, ...mode.friends.groups.map((g) => g.level)), fr: mode.friends.groups.length, e: D.flying ? flatOf(D.pos) : null, b: F.baits.map((b) => [round(b.pos[0]), round(b.pos[2]), b.radius, b.lure, round(b.left)]), u: list,
    };
  }

  // ---- What comes in ------------------------------------------------------------------------------------------------
  const moveOf = (f, id) => f.def.moves?.find((m) => m.id === id) || null;
  function create(id, s, x, z, max, more = {}) {
    const f = F.addFoe(s.k, [x, 0, z], { id, radius: s.r, size: s.z, max, hp: max, seed: s.sd, damage: s.dm, lair: s.ln, square: s.sq, home: at3(s.hm), target: null, cds: {}, sinceMove: 9, ...(s.ns ? { nest: s.ns } : null), ...(s.old ? { old: true } : null), ...more }); f.pos = [x, 0, z]; F.foes.splice(F.foes.indexOf(f), 1); keep(f); return f;
  }
  const MARK = { away: true }; // whoever a foe is after over there: it only matters that there is somebody
  function setFoe(id, r, first) {
    let f = foes.get(id); if (!f) { f = [...sites.values()].find((s) => s.nest.id === id)?.nest || create(id, first, r.p[0], r.p[1], r.m); f.dead = false; foes.set(id, f); if (!F.foes.includes(f)) F.foes.push(f); f.pos[0] = r.p[0]; f.pos[2] = r.p[1]; f.yaw = r.y; f.goal = null; }
    aim(f, r.p[0], r.p[1]); f.turnTo = r.y; f.hp = r.h; f.max = r.m; FLAGS.forEach((k, i) => { f[k] = !!(r.f & (1 << i)); }); for (const k of COUNT) f[k] = r[k] || 0; if (!r.fresh && !(first && f.nest)) f.fresh = f.nest ? 0 : undefined;
    f.hop = r.hop || 0; if (r.lunge) f.lunge = r.lunge; f.stage = r.stage || 1; if (r.poise) [f.poise, f.poiseMax] = r.poise; else f.poise = 0; f.target = r.on ? (r.on === link.me ? p : MARK) : null; f.turned = r.turned || null;
    const on = {}; for (const q in r.s || {}) on[q] = Object.assign(f.status[q] || { t: 1 }, { k: r.s[q][0], who: r.s[q][1] }); f.status = on;
    if (r.a) { const [move, phase, t, total, yaw, turned, at, from, radius, sign] = r.a, def = moveOf(f, move); if (def) { const a = f.act?.id === move && f.act.phase === phase ? f.act : { met: new Set() }; if (phase === 'go' && f.act?.phase !== 'go') f.sinceMove = 0; f.act = Object.assign(a, { def, id: move, phase, t, total, yaw, now: turned, at: at3(at), from: at3(from), r: Math.max(radius, a.phase === phase ? a.r || 0 : 0), sign, target: f.target }); } } else f.act = null;
    if (r.v) f.move = Object.assign(f.move || { taken: 0 }, { kind: r.v[0], phase: r.v[1], t: r.v[2], total: r.v[3], at: at3(r.v[4]) }); else f.move = null; keep(f);
  }
  function loseFoe(id) { const f = foes.get(id); foes.delete(id); if (!f) return; F.foes = F.foes.filter((o) => o !== f); if (![...sites.values()].some((s) => s.nest === f)) f.dead = true; if (F.mark === f) F.release(); if (sim.focus === f) sim.focus = null; }
  function setSite(id, r) {
    let s = sites.get(id); if (!s) {
      const nest = foes.get(r.n) || create(r.n, r.st, r.at[0], r.at[1], r.m); s = { id, land: r.land, square: r.sq, nest, captive: null, hearts: r.hearts, known: (!!mode.kit.first && db.trip.drone.first.includes(id)) || asked.has(id) }; asked.delete(id); nest.yaw = r.y;
      if (r.c) { const c = s.captive = sim.spawn(r.c[0], { faction: 'neutral', pos: r.c.slice(2, 5) }); sim.agents.splice(sim.agents.indexOf(c), 1); c.captive = r.c[1]; } sites.set(id, s); mode.sites.push(s);
    }
    s.hearts = r.hearts; s.robbed = !!r.robbed; s.paid = !!r.paid || !!s.paid; if (r.dead) s.nest.dead = true; s.nest.hp = r.h; if (s.captive && r.c && !(s.captive.captive === 'taken' && r.c[1] === 'free' && sim.time - (s.mine || -9) < 1)) { s.captive.captive = r.c[1]; s.goal = r.c.slice(2, 5); s.captive.yaw = r.c[5]; }
    s.near = !!r.dead && s.captive?.captive === 'free';
  }
  const asked = new Set(), SET = {
    foes: [setFoe, loseFoe], sites: [setSite, () => {}],
    finds: [(k, [id, n, at, seed]) => { let f = finds.get(k); if (!f) { f = { net: k, id, n, pos: at3(at), taken: false, seed }; finds.set(k, f); F.finds.push(f); } f.n = f.told = n; }, (k) => { const f = finds.get(k); finds.delete(k); if (f) { f.taken = true; F.finds = F.finds.filter((o) => o !== f); } }],
    food: [(k, [at, seed], left) => { if (food.has(k)) return; const m = { net: k, id: k, pos: at3(at), left: left ?? Infinity, seed, pull: 0 }; food.set(k, m); F.morsels.push(m); }, (k) => { const m = food.get(k); food.delete(k); if (m) m.left = 0; }],
    zones: [(k, [status, at, radius, airborne, who, all, foe, by, ends]) => { let z = zones.get(k); const ttl = Math.max(0.05, ends - link.now); if (!z || !sim.zones.includes(z)) { z = sim.addZone({ statusId: status, pos: at3(at), radius, ttl, side: 'player', airborne: !!airborne }); zones.set(k, z); z.hitTimer = db.trip.throwing.patchEvery; } Object.assign(z, { radius, ttl, life: Math.max(z.life, ttl), who, all: !!all, foe: !!foe, by }); }, (k) => { const z = zones.get(k); zones.delete(k); if (z) z.ttl = 0; }],
    gates: [(k, [at, pos, awake, start]) => { let g = wilds.gates.find((o) => o.key === k); if (!g) { g = { key: k, at, pos: at3(pos), known: !!awake || asked.has(k), start: !!start, tier: mode.world.tierAt(pos[0], pos[1]) }; wilds.gates.push(g); } else if (awake && !g.awake) mode.woke.push(k); g.awake = !!awake; if (awake) g.known = true; }, () => {}],
    chests: [(k, r) => { let c = mode.hunt.chests.find((o) => o.id === k); if (!c) mode.hunt.chests.push(c = { id: k, t: 0 }); const open = c.open; Object.assign(c, r, { pos: c.pos || r.pos, open: open || r.open }); if (c.open && !open) c.at = sim.time; }, () => {}],
  };

  link.receive = (msg) => {
    if (link.over || msg.t !== 'snap') return; if (!F) { early.push(msg); return; } if (mode.state !== 'play' || sim.mode !== mode) return;
    compare(); link.now = msg.now; link.heard += 1; mode.clock = msg.clock; mode.stage = msg.stage; mode.raidIn = msg.raid; mode.goal.done = msg.done;
    for (const m of msg.mates) mate(...m); { const ids = new Set(msg.mates.map((m) => m[0])); for (const [id, m] of link.mates) if (!ids.has(id)) { link.mates.delete(id); emit({ type: 'field', what: 'mateLeft', name: m.name, mate: id }); } }
    for (const e of msg.ev || []) if (e.what === 'felled') felled(e); // before it is taken off the list
    for (const name in SET) { const n = msg[name]; if (!n) continue; for (const k of n.gone) SET[name][1](k); for (const x of n.set) SET[name][0](...x); }
    if (msg.w) { const w = msg.w, old = mode.waking; mode.waking = { ...w, by: w.by ? foes.get(w.by) || { def: { name: '' } } : null, away: !!w.away, at: at3(w.at), gate: wilds.gates.find((g) => g.key === w.gate) || null, t: old && Math.abs(old.t - w.t) < 0.6 ? old.t : w.t }; } else mode.waking = null;
    if (msg.o.length !== mode.open.length) mode.open = msg.o.map(([at, reach, gate]) => ({ at: at3(at), reach, gate: wilds.gates.find((g) => g.key === gate) || null }));
    const H = mode.hunt, s = msg.star; if (!s) H.star = null; else if (H.star?.n !== s.n) { if (s.n > starGone) H.star = { id: 'star', kind: 'star', open: false, t: 0, ...s, holds: { ...s.holds, hearts: (s.holds.hearts || 0) + mode.boon.hearts } }; } else { H.star.falls = s.falls; H.star.left = s.left; }
    for (const e of msg.ev || []) event(e); for (const h of msg.harm || []) struck(...h); for (const [at, radius, how] of msg.own || []) F.hurtOwn(at3(at), radius, how);
  };
  link.act = (what, ...x) => { if (what === 'open' && x[0] === 'star') starGone = mode.hunt.star?.n || starGone; if (what === 'taken') { const s = sites.get(x[0]); if (s) s.mine = sim.time; } act(what, ...x); };

  /** One of the others: where they are, their friends, and what they are doing. */
  function mate(id, s, who = null) {
    let m = link.mates.get(id); if (!m) { if (!who) return; m = { id, ...who, color: P.colors[who.n % P.colors.length], pos: s ? s.p.slice() : [0, 0, 0], yaw: 0, vel: [0, 0, 0], units: new Map(), s: null, goal: null }; link.mates.set(id, m); emit({ type: 'field', what: 'mateJoined', name: m.name, mate: id }); }
    if (!s || s === m.s) return; m.s = s; m.active = s.st === 'active'; aim(m, s.p[0], s.p[2], s.v); m.up = s.p[1]; m.vel[0] = s.v[0]; m.vel[2] = s.v[1]; m.turnTo = s.r; m.hp = s.h[0]; m.max = s.h[1]; m.since = s.sa; m.twirl = s.tw && { id: s.tw[0], t: s.tw[1], total: s.tw[2] }; m.turning = s.tu && { to: !!s.tu[0], t: s.tu[1], of: s.tu[2] }; m.dash = s.da && { t: s.da[0], total: s.da[1], keep: !!s.da[2] }; m.hurt = m.last != null && m.hp < m.last - 0.05 ? 0 : m.hurt ?? 9; m.last = m.hp;
    const seen = new Set(); for (const [uid, species, form, x, y, z, vx, vz, yaw, , , scale, hp, lunge, on] of s.u) { // `me` on the other side packs them
      if (!db.species[species]) continue; seen.add(uid); let u = m.units.get(uid); if (!u) { const a = sim.spawn(species, { faction: 'player', pos: [x, 0, z] }); sim.agents.splice(sim.agents.indexOf(a), 1); a.form = form; a.mate = id; u = { agent: a, pos: a.pos, goal: null }; m.units.set(uid, u); }
      const a = u.agent; if (a.form !== form) a.form = form; aim(u, x, z, [vx, vz]); u.up = y; u.turnTo = yaw; u.yaw = a.yaw; a.vel = [vx, 0, vz]; a.rt.scale = scale; a.rt.hp = Math.max(0.01, a.rt.maxHp * hp); a.on = on ? Object.fromEntries(on.map((q) => [q, 1])) : null; if (lunge) a.lastAttack = sim.time;
    }
    for (const uid of m.units.keys()) if (!seen.has(uid)) m.units.delete(uid);
  }
  function step(m, dt) {
    glide(m, dt); m.pos[1] += (m.up - m.pos[1]) * Math.min(1, dt * P.smooth); m.since += dt; m.hurt += dt; if (m.twirl) m.twirl.t = Math.min(m.twirl.total, m.twirl.t + dt); if (m.turning) m.turning.t = Math.min(m.turning.of, m.turning.t + dt); if (m.dash) m.dash.t = Math.min(m.dash.total, m.dash.t + dt);
    for (const u of m.units.values()) { u.yaw = u.agent.yaw; glide(u, dt); u.agent.yaw = u.yaw; u.agent.pos[1] = (u.agent.card.body.locomotion === 'fly' ? 0.9 : 0) + u.up; }
  }
  /** The friends of the others, for the drawing. */
  link.agents = () => { const list = []; for (const m of link.mates.values()) for (const u of m.units.values()) list.push(u.agent); return list; };

  /** Something happened over there. */
  function event(e) {
    if (e.type === 'known') { for (const id of e.sites) { const s = sites.get(id); if (s) s.known = true; else asked.add(id); } for (const k of e.gates) { const g = wilds.gates.find((o) => o.key === k); if (g) g.known = true; else asked.add(k); } return; }
    if (e.type === 'react') { const r = db.trip.reactions.find((q) => q.id === e.id); if (r) F.onReact?.(r, null, e.on, e.by); return; }
    if (e.type === 'lob') { lob(e.from, e.to, e.flight, { ...e.more, land: () => {} }); return; }
    if (e.type === 'shot') { const t = foes.get(e.to); if (t) F.shots.push({ id: sim.nextId++, arc: false, side: 'mate', pos: e.from.slice(), target: t, speed: e.speed, status: e.status, color: e.color, size: e.size, zap: e.zap, left: 2, unit: null, hit: { damage: 0, gain: 0, splash: 0 }, show: true }); return; }
    if (e.what === 'howl' && F.brave <= 0) { const f = howler(e.pos); if (f) scare(e.pos, f.def.move.radius, f.def.move.fear, f); } else if (e.what === 'foeMove' && e.kind === 'roar') { const f = foes.get(e.id), m = f && moveOf(f, e.move); if (m) { if (F.brave <= 0) scare(e.pos, m.radius, m.fear, f); if (d2(p.pos, e.pos) < m.radius * 0.5) sim.knockPlayer(e.pos, 5); } }
    if (e.what === 'combat' || e.what === 'twirl') { emit({ ...e, guest: true }); return; }
    emit({ ...e, guest: e.mate && e.mate !== link.me ? true : undefined });
  }
  const howler = (pos) => { let best = null, least = 3; for (const f of foes.values()) if (f.def.move?.kind === 'howl') { const d = d2(f.pos, pos); if (d < least) { least = d; best = f; } } return best; };
  function scare(pos, radius, fear, f) { for (const u of F.units) if (!u.dead && !u.firm && d2(u.pos, pos) <= radius) { u.fear = fear * sim.rng.range(0.8, 1.1); u.from = pos; u.scare = f.kind; } }
  /** A foe fell. Whoever felled it has something of it, and what a big one or a nest is worth everybody who was there. */
  function felled(e) {
    const f = foes.get(e.id) || [...sites.values()].find((s) => s.nest.id === e.id)?.nest; if (!f) return; const site = [...sites.values()].find((s) => s.nest === f), with_ = d2(f.pos, p.pos) < P.together; f.dead = true; f.hp = 0;
    if (e.mate === link.me) { F.felled += 1; mode.abilities.felled(f, e.who); mode.combat.spirit.felled(f); }
    if (f.def.big && with_) { mode.beaten.push(f.kind); mode.hunt.beaten(f); mode.brews.found(f.pos, true, true); } if (site && with_ && !site.scored) { site.scored = true; mode.hunt.score('nests'); mode.hunt.score('first'); }
  }
  /** Something over there hit the player or a friend. Whether it gets through is decided here: a dodge counts when it was made here. */
  function struck(uid, amount, from, fling, why, toss, web, move, id) {
    if (p.state !== 'active') return; const f = foes.get(id) || null;
    if (!uid) { if (web) { if (!(p.safe > 0)) F.web = web; return; } if (move && p.safe > 0) { if (f) act('missed', f.id); return; } F.striker = f; F.harm({ player: true, pos: p.pos, radius: p.radius, size: 1.7 }, amount, from, fling, why, !!toss); F.striker = null; return; }
    const u = F.units.find((o) => o.id === uid && !o.dead); if (!u) return; if (web) { u.web = web; return; } F.striker = f; F.harm(u, amount, from, fling, why, !!toss); F.striker = null;
  }

  /** The trip is over for this player: everything on this side goes back to how it was. */
  link.close = () => { if (link.over) return; link.over = true; send({ bye: true }); if (sim && sim.emit !== emit) sim.emit = emit; };
  return link;
}
