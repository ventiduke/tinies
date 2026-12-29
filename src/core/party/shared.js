// Several players in one wild. The world they share is a trip without a player of its own: it plays the foes, what lies
// about, nests, chests, gates and the clock, and tells everybody what they need to see. It does not know who runs it: the
// browser of whoever invites (net/world.js), a test, or a server one day. Each player's side of it is guest.js.
//
// The rules of a trip ask `sim.player` a lot. Here that is a stand-in: before a foe thinks, it stands where the player is
// whom this foe has to do with (`F.stand`), and in between where the one stands whom the danger is after for a while.
//
//   const world = createShared(db, kit, { seed, send });   kit from camp.js, sharedKit()
//   world.join('a', { name, look }); world.receive('a', message); world.leave('a'); world.step(1 / 60);
//
// What is sent to a player is { t: 'snap', ... }: lists of what changed since the last one (`lists` below), the clock, the
// others, what happened (`ev`), and what hits them (`harm`). PARTY.md has all of it.

import { createSim } from '../sim.js';
import { startTrip } from '../trip/trip.js';
import { keepOut } from '../solids.js';

const d2 = (a, b) => Math.hypot(a[0] - b[0], a[2] - b[2]);
export const round = (n, k = 100) => (Number.isFinite(n) ? Math.round(n * k) / k : 0);
export const flatOf = (p) => [round(p[0]), round(p[2])];
/** What a foe is doing, one bit each. */
export const FLAGS = ['asleep', 'hunt', 'under', 'aloft', 'engaged', 'raider', 'leaves', 'far', 'after', 'spent', 'awakened'];
const TIMERS = ['stun', 'held', 'solid', 'down', 'fresh', 'roused', 'riled', 'weary'];
/** What only whoever did it needs to hear, or what each player says for themselves. */
const PRIVATE = new Set(['page', 'treasure', 'stolen', 'found', 'leadDone', 'leadStep', 'meHurt', 'meMissed', 'revealed', 'order', 'chestHeard']);

export function createShared(db, kit, { seed = 1, send = () => {} } = {}) {
  const P = db.party, sim = createSim(db, { seed }), mates = new Map(), credit = new Map(), known = [];
  sim.nextId = 1000000; // its numbers never meet those a player's own sim gives out
  let folk = [], acting = null, standing = null, leader = null, change = 0, tick = 0, net = 1, stars = 0, starOf = null;
  const active = () => [...mates.values()].filter((m) => m.active);
  const closest = (pos) => { let best = null, least = Infinity; for (const m of mates.values()) if (m.active) { const d = d2(m.me.pos, pos); if (d < least) { least = d; best = m; } } return best; };

  /** The stand-in goes where a player is, and is as loud or as quiet as they are. */
  function be(m) {
    const p = sim.player; standing = m || null; F.standing = m ? m.me : null; if (!m) { p.state = 'away'; return; }
    for (let i = 0; i < 3; i++) { p.pos[i] = m.me.pos[i]; p.vel[i] = m.me.vel[i]; } p.yaw = m.yaw; p.face = m.face; p.state = 'active'; p.sneak = m.sneak; F.sinceAttack = m.since; mode.sneak.hidden = m.hidden; mode.haven = world.haven(p.pos[0], p.pos[2]);
  }
  const shared = {
    eyes: () => { const out = []; for (const m of mates.values()) if (m.active) { out.push(m.me.pos); if (m.eye) out.push(m.eye); } return out.length ? out : [sim.player.pos]; },
    /** `at` is a foe or a place. */
    stand(at) {
      const f = at.pos ? at : null, whom = f && ((f.act?.target?.player && f.act.target.mate) || (f.target?.player && f.target.mate)), m = whom && mates.get(whom); be(m?.active ? m : closest(f ? f.pos : at));
    },
    step(dt, rules) {
      shared.rules = rules; if ((change -= dt) <= 0 || !leader?.active) { change = P.leader; const all = active(); leader = all.length ? all[Math.floor(sim.rng.next() * all.length)] : null; } // the danger is after somebody else now and then
      be(leader); if (!leader) return;
      rules.wilds.step(dt); rules.danger(dt); F.step(dt); be(leader); rules.sneak.step(dt); be(leader); rules.hunt.step(dt);
      for (const s of mode.sites) { const c = s.captive; if (!c || c.captive === 'taken' || !rules.wilds.awake(s)) continue; shared.stand(c.pos); rules.captive(s, c, dt); }
      if (mode.waking) shared.stand(mode.waking.at); rules.wayHome(dt); be(leader); sim.agents.length = 0;
    },
  };
  const staff = Object.keys(db.builds.staff)[0], mode = startTrip(sim, { ...kit, shared, party: [], staff, level: 1, way: null, slots: 1, things: {} }), F = mode.field, world = mode.world;
  F.company = () => folk; F.stand = shared.stand; F.favour = F.onDealt = F.onHarm = null;
  { const notice = F.notice; F.notice = (f, o) => { if (o.bait || !o.mate) return true; const was = standing; be(mates.get(o.mate)); const sees = notice(f, o); be(was); return sees; }; }
  F.team = () => { let n = 0, level = 1; for (const m of mates.values()) if (m.active) { n += Math.max(1, m.friends); level = Math.max(level, m.level); } return [Math.max(1, n), level]; };
  F.onMate = (o, amount, from, fling, why, toss, web = null, move = false) => { if (o.bait) return; mates.get(o.mate)?.harm.push([o.unit || 0, round(amount), from && [round(from[0]), 0, round(from[2])], fling || 0, why, toss ? 1 : 0, web, move ? 1 : 0, F.striker?.id || 0]); };
  F.onOwn = (pos, radius, how) => { for (const m of mates.values()) if (d2(m.me.pos, pos) < P.hears) m.own.push([flatOf(pos), radius, how]); };
  F.onReact = (r, f, on, by) => { const m = mates.get(acting || (f && credit.get(f.id))); if (m) m.ev.push({ type: 'react', id: r.id, on, by }); };
  { const lob = F.lob; F.lob = (from, to, flight, more) => { const { land, ...seen } = more; void land; cast({ type: 'lob', from: from.map((n) => round(n)), to: to.map((n) => round(n)), flight, more: seen }, from); return lob(from, to, flight, more); }; }
  sim.drainEvents();

  // ---- What everybody hears --------------------------------------------------------------------------------
  /** To all who are close enough, or to all of them if it has no place. */
  function cast(e, pos = null, but = null) { for (const m of mates.values()) if (m.id !== but && (!pos || d2(m.me.pos, pos) < P.hears || (m.eye && d2(m.eye, pos) < P.hears))) m.ev.push(e); }
  /** Hands out what the rules said since the last time. `by` did it, and showed their own blow already. */
  function hear(by = null) {
    for (const e of sim.drainEvents()) {
      if (e.type === 'reaction') { cast(e, e.pos); continue; }
      if (e.type !== 'field' || PRIVATE.has(e.what)) continue;
      if (e.what === 'hit') { e.by = 'mate'; cast(e, e.pos, by); continue; }
      if (e.what === 'felled') e.mate = credit.get(e.id) || null; if (e.what === 'raid') { cast(e, leader?.me.pos); continue; }
      if (e.what === 'dodged' && standing) { standing.ev.push(e); continue; }
      cast(e, ['star', 'waking', 'wayOpen', 'wakingLost', 'stage'].includes(e.what) ? null : e.pos || null);
    }
  }

  // ---- What players do ---------------------------------------------------------------------------------------
  const foeOf = (id) => F.foes.find((f) => f.id === id && !f.dead) || mode.sites.find((s) => s.nest.id === id && !s.nest.dead)?.nest || null, siteOf = (id) => mode.sites.find((s) => s.id === id) || null, own = (m, uid) => (uid ? m.units.get(uid) : m.me) || null;
  const find = (net_) => F.finds.find((x) => x.net === net_ && !x.taken);
  const DO = {
    hurt(m, id, amount, how) { const f = foeOf(id); if (!f) return; if (!how.quiet) credit.set(id, m.id); F.hurtFoe(f, amount, { ...how, from: how.from && [how.from[0], 0, how.from[1]] }); },
    touch(m, id, status, gain, smash, from, who) { const f = foeOf(id); if (!f) return; credit.set(id, m.id); F.touch(f, status, gain, smash, from && [from[0], 0, from[1]], who); },
    shake(m, id, by) { const f = foeOf(id); if (f) F.shake(f, by); },
    missed(m, id) { const f = foeOf(id); if (f) { be(m); F.missed(f); } },
    setOff(m, status, at, radius, who, all) { F.setOff(status, [at[0], 0, at[1]], radius, who, all); },
    patch(m, how, at) { F.addPatch(how, [at[0], 0, at[1]]); },
    ward(m, at, radius, seconds, look, more) { F.addWard([at[0], 0, at[1]], radius, seconds, look, more); },
    /** Something else that a player's ability did to a foe, straight away. */
    nudge(m, id, n) {
      const f = foeOf(id); if (!f) return; credit.set(id, m.id); if (n.stun) f.stun = Math.max(f.stun || 0, n.stun); if (n.solid) f.solid = Math.max(f.solid || 0, n.solid); if (n.act) { f.act = null; f.aloft = false; f.hop = 0; } if (n.move) f.move = null;
      if (n.clear) f.status = {}; if (n.status) for (const id2 in n.status) f.status[id2] = { t: 1, ...n.status[id2] };
      if (n.vel) { f.vel[0] += n.vel[0]; f.vel[2] += n.vel[1]; } if (n.pos) { const l = Math.min(1, 3 / (Math.hypot(...n.pos) || 1)); f.pos[0] += n.pos[0] * l; f.pos[2] += n.pos[1] * l; keepOut(sim.solids, f.pos, f.radius); }
      if (n.taunt) { const by = own(m, n.taunt[0]); if (by) { f.taunt = { by, left: n.taunt[1] }; f.target = by; f.think = 0.3; } } if (n.calm) { f.taunt = null; f.target = null; }
      if (n.turned) { f.turned = n.turned; f.act = f.move = f.taunt = null; f.stun = 0; } if (n.drag) f.drag = n.drag; if (n.weary != null) f.weary = n.weary; if (n.leaves) f.leaves = true; if (n.hunt != null) f.hunt = n.hunt; if (n.think != null) f.think = n.think;
    },
    find(m, id, n, at) { if (db.materials[id]) F.finds.push({ id, n, pos: [at[0], 0, at[1]], taken: false, seed: Math.floor(sim.rng.next() * 997) }); },
    take(m, k, left) { const f = find(k); if (!f) return; if (left > 0) f.n = left; else f.taken = true; },
    food(m, at, left) { F.addMorsel([at[0], 0, at[1]], left == null ? { left: Infinity } : { left }); },
    ate(m, k) { const o = F.morsels.find((x) => x.net === k); if (o) o.left = 0; },
    open(m, id) { if (id === 'star') { if (mode.hunt.star) mode.hunt.gone(); return; } const c = mode.hunt.chests.find((x) => x.id === id); if (c) { c.open = true; c.at = sim.time; } },
    steal(m, id, quiet) { const s = siteOf(id); if (!s) return; mode.sneak.take(s, quiet ? m : null); s.paid = true; },
    taken(m, id) { const s = siteOf(id); if (s?.captive) s.captive.captive = 'taken'; },
    putBack(m, id, at) { const s = siteOf(id); if (s?.captive) { s.captive.captive = 'free'; s.captive.pos = [at[0], 0, at[1]]; } },
    wake(m, key) { shared.rules?.wake(key ? mode.wilds.gates.find((g) => g.key === key) || null : null); },
    scout(m, reach) { be(m); mode.wilds.scout(reach); known.push([m.id, mode.sites.filter((s) => !s.nest.dead && d2(s.nest.pos, m.me.pos) < reach).map((s) => s.id), mode.wilds.gates.filter((g) => d2(g.pos, m.me.pos) < reach).map((g) => g.key)]); },
    nests(m, n) { be(m); known.push([m.id, mode.wilds.nests(n).map((s) => s.id), []]); },
  };

  /** Where a player and their friends are now. */
  function here(m, s) {
    const me = m.me; me.pos = [s.p[0], s.p[1], s.p[2]]; me.vel = [s.v[0], 0, s.v[1]]; m.yaw = s.l; m.face = s.r; m.silent = 0; m.active = s.st === 'active'; me.dead = !m.active; m.sneak = !!s.sn; m.hidden = s.hi || 0; m.since = s.sa ?? 9; m.eye = s.e ? [s.e[0], 0, s.e[1]] : null; m.level = s.lv || 1; m.friends = s.fr || 0; m.s = s;
    const seen = new Set();
    for (const [uid, , , x, y, z, vx, vz, , radius, size, , , , , lure, firm, like] of s.u) { // friends.js on the other side, guest.js packs them
      seen.add(uid); let u = m.units.get(uid); if (!u) { u = { id: `${m.id}:${uid}`, unit: uid, mate: m.id, def: db.modes.kind[like] || {}, dead: false }; m.units.set(uid, u); }
      u.pos = [x, y, z]; u.vel = [vx, 0, vz]; u.radius = radius; u.size = size; u.lure = lure || 0; u.firm = !!firm;
    }
    for (const [uid, u] of m.units) if (!seen.has(uid)) { u.dead = true; m.units.delete(uid); }
    m.baits = (s.b || []).map(([x, z, radius, lure, left]) => ({ bait: true, mate: m.id, id: `${m.id}:bait`, pos: [x, 0, z], vel: [0, 0, 0], radius, size: 0.6, lure, left, def: {} }));
    gather();
  }
  function gather() { folk = []; for (const m of mates.values()) if (m.active) folk.push(m.me, ...m.units.values(), ...m.baits); }

  // ---- What everybody sees ----------------------------------------------------------------------------------
  const still = (f) => ({ k: f.kind, r: round(f.radius), z: round(f.size), sd: round(f.seed), dm: round(f.damage), ln: f.lair || null, ns: f.nest || null, old: f.old ? 1 : 0, sq: f.square ?? null, hm: flatOf(f.home) });
  function moving(f) {
    let flags = 0; FLAGS.forEach((k, i) => { if (f[k]) flags |= 1 << i; }); const o = { p: flatOf(f.pos), y: round(f.yaw), h: round(f.hp, 10), m: round(f.max, 10), f: flags };
    for (const k of TIMERS) if (f[k] > 0) o[k] = round(f[k], 20); if (f.hop > 0) o.hop = round(f.hop); if (f.lunge > 0) o.lunge = round(f.lunge); if (f.stage > 1) o.stage = f.stage; if (f.poise > 0) o.poise = [round(f.poise, 1), round(f.poiseMax, 1)]; if (f.target) o.on = f.target.mate || 1; if (f.turned) o.turned = { left: round(f.turned.left, 10), damage: f.turned.damage, who: f.turned.who };
    let some = null; for (const id in f.status) (some ||= {})[id] = [round(f.status[id].k, 20), f.status[id].who || null]; if (some) o.s = some;
    const a = f.act; if (a) o.a = [a.id, a.phase, round(a.t), round(a.total), round(a.yaw), round(a.now), flatOf(a.at), flatOf(a.from), round(a.r), a.sign]; const v = f.move; if (v) o.v = [v.kind, v.phase, round(v.t), round(v.total), flatOf(v.at)];
    return o;
  }
  const site = (s) => { const n = s.nest, c = s.captive; return { id: s.id, land: s.land, sq: s.square, n: n.id, st: still(n), at: flatOf(n.pos), y: round(n.yaw), h: round(n.hp, 1), m: round(n.max, 1), dead: n.dead ? 1 : 0, hearts: s.hearts, robbed: s.robbed ? 1 : 0, paid: s.paid ? 1 : 0, c: c ? [c.speciesId, c.captive, round(c.pos[0], 20), round(c.captive === 'held' ? n.size + 0.3 : c.pos[1], 20), round(c.pos[2], 20), c.captive === 'held' ? 0 : round(c.yaw, 10)] : null }; };
  const named = (o) => (o.net ??= net++);
  /** Every list that is kept the same on both sides: what is in it for a player, its key, what is sent of it, and what may change without being sent again. */
  const lists = {
    foes: { of: (m) => F.foes.filter((f) => !f.dead && sees(m, f.pos)), key: (f) => f.id, rec: moving, first: still },
    finds: { of: (m) => F.finds.filter((f) => !f.taken && sees(m, f.pos)), key: named, rec: (f) => [f.id, f.n, flatOf(f.pos), f.seed] },
    food: { of: (m) => F.morsels.filter((f) => f.left > 0 && sees(m, f.pos)), key: named, rec: (f) => [flatOf(f.pos), round(f.seed)], first: (f) => (f.left === Infinity ? null : round(f.left)) },
    zones: { of: () => sim.zones.filter((z) => z.ttl > 0), key: (z) => z.id, rec: (z) => [z.statusId, flatOf(z.pos), round(z.radius), z.airborne ? 1 : 0, z.who || null, z.all ? 1 : 0, z.foe ? 1 : 0, z.by || null, round(sim.time + z.ttl, 5)] },
    sites: { of: () => mode.sites, key: (s) => s.id, rec: site },
    gates: { of: () => mode.wilds.gates, key: (g) => g.key, rec: (g) => [g.at, flatOf(g.pos), g.awake ? 1 : 0, g.start ? 1 : 0] },
    chests: { of: () => mode.hunt.chests, key: (c) => c.id, rec: (c) => ({ pos: c.pos.map((n) => round(n)), yaw: round(c.yaw), holds: c.holds, open: c.open, kind: c.kind, key: c.key }) },
  };
  const sees = (m, pos) => d2(m.me.pos, pos) < P.reach || !!(m.eye && d2(m.eye, pos) < P.reach);
  /** What changed in a list since a player was last told: { set: [[key, record, first]], gone: [key] }, or null. */
  function news(m, name) {
    const L = lists[name], was = (m.told[name] ||= new Map()), now = new Set(), set = []; for (const o of L.of(m)) { const k = L.key(o), rec = L.rec(o), text = JSON.stringify(rec); now.add(k); if (was.get(k) === text) continue; set.push(was.has(k) || !L.first ? [k, rec] : [k, rec, L.first(o)]); was.set(k, text); }
    const gone = []; for (const k of was.keys()) if (!now.has(k)) { gone.push(k); was.delete(k); } return set.length || gone.length ? { set, gone } : null;
  }
  function tell(m) {
    const w = mode.waking, star = mode.hunt.star; if (star && star !== starOf) stars += 1; starOf = star;
    const out = { t: 'snap', now: round(sim.time), clock: round(mode.clock), stage: mode.stage, raid: round(mode.raidIn, 10), done: mode.goal.done, w: w && { t: round(w.t), rate: round(w.rate), foes: w.foes, by: w.by ? w.by.id : 0, away: w.away ? 1 : 0, at: flatOf(w.at), reach: w.reach, gate: w.gate?.key || null }, o: mode.open.map((o) => [flatOf(o.at), o.reach, o.gate?.key || null]) };
    if (star) out.star = { n: stars, pos: star.pos.map((n) => round(n)), yaw: round(star.yaw), falls: round(star.falls), left: round(star.left), holds: star.holds };
    for (const name in lists) { const n = news(m, name); if (n) out[name] = n; }
    out.mates = []; for (const o of mates.values()) if (o !== m) { const told = m.met.has(o.id); m.met.add(o.id); const s = o.s && (sees(m, o.me.pos) ? o.s : { ...o.s, u: [], b: [] }); out.mates.push(told ? [o.id, s] : [o.id, s, { name: o.name, look: o.look, n: o.n, staff: o.staff }]); }
    for (const id of m.met) if (!mates.has(id)) m.met.delete(id);
    if (m.ev.length) { out.ev = m.ev; m.ev = []; } if (m.harm.length) { out.harm = m.harm; m.harm = []; } if (m.own.length) { out.own = m.own; m.own = []; }
    send(m.id, out);
  }

  return {
    sim, mode, mates, get empty() { return !mates.size; },
    /** Somebody comes along, at the start or while the others are out already. */
    join(id, { name = 'Somebody', look = null, staff: item = null, n = 0 } = {}) {
      if (mates.has(id)) this.leave(id); while ([...mates.values()].some((m) => m.n === n)) n += 1; const at = sim.player.pos.slice();
      const m = { id, n, name, look, staff: item, silent: 0, me: { mate: id, player: true, id: `p${id}`, pos: at, vel: [0, 0, 0], radius: sim.player.radius, size: 1.7, dead: true }, units: new Map(), baits: [], active: false, yaw: 0, face: 0, since: 9, hidden: 0, sneak: false, eye: null, level: 1, friends: 0, s: null, told: {}, met: new Set(), ev: [], harm: [], own: [] };
      mates.set(id, m); mode.wilds.timer = 0; return m;
    },
    leave(id) { const m = mates.get(id); if (!m) return; m.active = false; m.me.dead = true; for (const u of m.units.values()) u.dead = true; mates.delete(id); if (leader === m) leader = null; if (standing === m) standing = null; gather(); },
    receive(id, msg) {
      const m = mates.get(id); if (!m) return; if (msg.bye) { this.leave(id); return; }
      if (msg.s) here(m, msg.s);
      if (msg.do) { acting = id; for (const [what, ...x] of msg.do) if (DO[what]) { DO[what](m, ...x); hear(id); } acting = null; }
      if (msg.ev) for (const e of msg.ev) cast({ ...e, mate: id }, e.pos || e.from || null, id);
    },
    step(dt) {
      if (!mates.size) return; for (const m of mates.values()) if (m.active && (m.silent += dt) > P.silent) { m.active = false; m.me.dead = true; gather(); } // whoever says nothing is left alone until they do
      sim.step(dt, {}); hear();
      if ((tick -= dt) <= 0) {
        tick = 1 / P.rate; for (const [id, sites, gates] of known.splice(0)) mates.get(id)?.ev.push({ type: 'known', sites, gates });
        for (const m of mates.values()) tell(m);
      }
    },
  };
}
