// Casting: the player floats, and coloured mana floats about. Holding the main button draws in what is in front (out of a foe
// as well, a little at a time), walking through it takes it too. What was caught circles the player; a short press
// throws the one caught last, and each colour does something of its own. Holding Shift opens the wheel of spells and slows the world; letting go
// casts the one that was picked, a short press the same one again. Which spells come along is chosen before going out.
//   song   (horn) another spell soon after the last one is stronger, up to three times over
//   toll   (bell) every third spell rings twice

import { flat, turnOf, open } from './combat.js';

export const COLORS = ['blue', 'green', 'white', 'black'];
/** The spells of a staff that come along: those that were picked, or the first ones of its book. */
export function spellsOf(db, staff, level, picked = null) {
  const S = db.combat.staff[staff]; if (!S?.book) return []; const most = S.slots[Math.min(level, S.slots.length) - 1], good = [...new Set(picked || [])].filter((id) => S.book.includes(id)).slice(0, most); return good.length ? good : S.book.slice(0, most);
}

export function createCasting(sim, mode, F, C) {
  const p = sim.player, S = C.def, T = C.rule, B = sim.db.combat, A = () => mode.abilities, level = mode.kit.level || 1, list = spellsOf(sim.db, S.id, level, mode.kit.spells).map((id) => B.spell[id]);
  const M = { spells: list, hold: S.hold[Math.min(level, S.hold.length) - 1], mana: { blue: 0, green: 0, white: 0, black: 0 }, motes: [], lights: [], works: [], wheel: null, last: 0, held: 0, press: 0, throwCd: 0, ring: [], cd: 0, cast: null, drawing: false, from: null, ward: null, song: 0, since: 99, before: null, count: 0, fresh: 0, drip: 0 };
  const near = (a, b) => flat(a, b), roll = (a, b) => sim.rng.range(a, b), power = () => T.base * A().mine() * (1 + M.song * (S.song?.more || 0));
  const foes = () => F.foes.filter((f) => open(f) && !f.far);

  // ---- Mana ----------------------------------------------------------------------------------------------
  const bag = COLORS.flatMap((c) => Array.from({ length: S.likes.includes(c) ? 2 : 1 }, () => c));
  function mote(pos, color, more = {}) { M.motes.push({ id: sim.nextId++, color, pos, up: pos[1], vel: [0, 0, 0], left: roll(T.motes.seconds[0], T.motes.seconds[1]), age: 0, seed: roll(0, 9), ...more }); }
  /** A foe that falls lets go of some. */
  function spill(f, n = T.spill) { const c = B.moods[f.kind]; for (let i = 0; i < n; i++) { const a = roll(0, 6.28); mote([f.pos[0] + Math.sin(a) * 0.7, roll(0.6, 1.4), f.pos[2] + Math.cos(a) * 0.7], c && i < n - 1 ? c : bag[Math.floor(roll(0, bag.length))], { vel: [Math.sin(a) * 2, 0, Math.cos(a) * 2] }); } }
  const room = (c) => M.mana[c] < M.hold;
  function stepMotes(dt) {
    const Q = T.motes, D = T.draw; let best = null;
    const come = () => { const a = roll(0, 6.28), r = roll(Q.from, Q.to), at = [p.pos[0] + Math.sin(a) * r, roll(0.7, 1.7), p.pos[2] + Math.cos(a) * r]; mote(at, bag[Math.floor(roll(0, bag.length))]); };
    if (!M.began) { M.began = true; for (let i = 0; i < Q.first; i++) come(); } if ((M.fresh -= dt) <= 0) { M.fresh = Q.every; if (M.motes.length < Q.around) come(); }
    for (const m of M.motes) {
      m.left -= dt; m.age += dt; const dx = p.pos[0] - m.pos[0], dz = p.pos[2] - m.pos[2], d = Math.hypot(dx, dz) || 1, pull = room(m.color) && (d < D.touch || (M.drawing && d < D.range && Math.abs(turnOf(Math.atan2(-dx, -dz) - p.yaw)) < D.arc));
      m.drawn = pull; const want = pull ? D.speed : 0; for (const [i, v] of [[0, (dx / d) * want], [2, (dz / d) * want]]) m.vel[i] += (v - m.vel[i]) * Math.min(1, dt * (pull ? 7 : 2)); const up = pull ? p.pos[1] + 1.1 : m.up; m.pos[1] += (up - m.pos[1]) * Math.min(1, dt * 5); m.pos[0] += m.vel[0] * dt; m.pos[2] += m.vel[2] * dt; if (pull) m.left = Math.max(m.left, 1);
      if (d < D.take && room(m.color)) { M.mana[m.color] += 1; m.left = 0; F.say('mana', { color: m.color, pos: m.pos.slice(), now: M.mana[m.color] }); }
    }
    M.motes = M.motes.filter((m) => m.left > 0 && near(m.pos, p.pos) < Q.to + 9);
    M.from = null; if (!M.drawing) return;
    for (const f of foes()) { const d = near(f.pos, p.pos) - f.radius, off = Math.abs(turnOf(Math.atan2(f.pos[0] - p.pos[0], f.pos[2] - p.pos[2]) - p.yaw)); if (d < T.leech.range && off < T.leech.arc + f.radius / Math.max(1, d) && (!best || d < best.d)) best = { f, d }; }
    if (!best) return; M.from = best.f; F.sinceAttack = 0;
    if ((M.drip += dt) >= T.leech.every) { M.drip = 0; const f = best.f; F.hurtFoe(f, T.base * A().mine() * T.leech.power, { from: p.pos, who: A().staff.strike.name }); if (!f.dead && ++M.sips % T.leech.sips === 0) spill(f, 1); }
  }
  M.sips = 0;
  /** The step (trip.js) puts its own there after this one was made, so it is laid on top the first time it is needed. */
  const felled = (f, who) => { felled.was?.(f, who); if (C.on) spill(f); };

  // ---- Throwing what was caught ----------------------------------------------------------------------------
  /** What circles the player, in the order it was caught: always as many of each colour as there is mana. */
  function order() { const n = { ...M.mana }; M.ring = M.ring.filter((c) => n[c]-- > 0); for (const c of COLORS) for (; n[c] > 0; n[c]--) M.ring.push(c); }
  function hurl() {
    order(); const color = M.ring.pop(); if (!color) { F.say('hurlNot', {}); return; } M.mana[color] -= 1; M.throwCd = T.hurl.every; F.sinceAttack = 0; mode.sneak?.reveal();
    const to = aim(T.hurl.range, T.hurl.wide), s = T.hurl.of[color], side = M.ring.length % 2 ? 1 : -1, y = p.yaw; M.lights.push({ id: sim.nextId++, s: { ...T.hurl, ...s, name: A().staff.strike.name, orb: color }, k: 1, f: to.f, at: to.at, pos: [p.pos[0] + Math.cos(y) * 0.5 * side, p.pos[1] + 1.8, p.pos[2] - Math.sin(y) * 0.5 * side], vel: [Math.sin(y) * 9 + Math.cos(y) * 3 * side, 2, Math.cos(y) * 9 - Math.sin(y) * 3 * side], t: 0 });
    M.thrown = 0; F.say('hurled', { color, pos: p.pos.slice(), item: S.id });
  }

  // ---- Spells ---------------------------------------------------------------------------------------------------
  const lacks = (s) => COLORS.filter((c) => (s.cost[c] || 0) > M.mana[c]);
  /** Where the look meets the ground, not farther than this, or somebody close to that line. */
  function aim(range, wide = 0) {
    let best = null; for (const f of foes()) { const d = near(f.pos, p.pos), off = Math.abs(turnOf(Math.atan2(f.pos[0] - p.pos[0], f.pos[2] - p.pos[2]) - p.yaw)) * d; if (d < range + 2 && off < 1.6 + f.radius + d * wide && (d > 0.3) && Math.abs(turnOf(Math.atan2(f.pos[0] - p.pos[0], f.pos[2] - p.pos[2]) - p.yaw)) < 0.7 && (!best || off + d * 0.15 < best.k)) best = { f, k: off + d * 0.15 }; }
    if (best) return { f: best.f, at: [best.f.pos[0], 0, best.f.pos[2]] };
    const E = C.eye, down = -Math.tan(p.pitch), d = Math.max(2.5, Math.min(range, down > 0.02 ? (E.height + p.pos[1]) / down : range)); return { f: null, at: [p.pos[0] + Math.sin(p.yaw) * d, 0, p.pos[2] + Math.cos(p.yaw) * d] };
  }
  const strike = (f, s, k, more = {}) => { F.hurtFoe(f, power() * (s.power || 0) * k, { from: p.pos, status: s.status || null, gain: s.gain || 0, knock: s.knock || 0, who: s.name, mine: true, ...more }); if (s.stun && !f.dead) f.stun = Math.max(f.stun, f.def.big ? 0 : s.stun); };
  const reach = (at, r) => foes().filter((f) => near(f.pos, at) - f.radius < r);
  const DO = {
    /** Everybody around the player. */
    nova(s, k) { for (const f of reach(p.pos, s.radius)) strike(f, s, k); },
    /** Everybody in a lane ahead, the farther the later. */
    lane(s, k) { const y = p.yaw, a = p.pos.slice(); for (const f of foes()) { const dx = f.pos[0] - a[0], dz = f.pos[2] - a[2], on = dx * Math.sin(y) + dz * Math.cos(y), off = Math.abs(dx * Math.cos(y) - dz * Math.sin(y)); if (on > -0.5 && on < s.range + f.radius && off < s.wide + f.radius) F.after(Math.max(0, on) / s.speed, () => { if (open(f)) strike(f, s, k, { from: a }); }); } },
    /** One place, a moment later. */
    place(s, k, at) { F.after(s.wait || 0, () => { for (const f of reach(at, s.radius)) strike(f, s, k, { from: at }); }); },
    /** Lights that find their way. */
    lights(s, k, at, f) { const all = foes().filter((q) => near(q.pos, p.pos) < s.range + 3 && Math.abs(turnOf(Math.atan2(q.pos[0] - p.pos[0], q.pos[2] - p.pos[2]) - p.yaw)) < 1.1).sort((a, b) => near(a.pos, at) - near(b.pos, at)).slice(0, 3), to = f ? [f, ...all.filter((q) => q !== f)] : all; for (let i = 0; i < s.count; i++) { const y = p.yaw + (i - (s.count - 1) / 2) * 0.5; M.lights.push({ id: sim.nextId++, s, k, f: to[i % Math.max(1, Math.min(3, to.length))] || null, at, pos: [p.pos[0], p.pos[1] + 1.7, p.pos[2]], vel: [Math.sin(y) * 7, 3 + (i % 2) * 1.5, Math.cos(y) * 7], t: 0 }); } },
    mend(s) { if (p.rt.hp < p.rt.maxHp) p.rt.hp = Math.min(p.rt.maxHp, p.rt.hp + s.you * p.rt.maxHp); for (const u of F.units) if (!u.dead && near(u.pos, p.pos) < s.radius) { u.hp = Math.min(u.max, u.hp + u.max * s.friends); F.say('mended', { pos: [u.pos[0], u.size || 1, u.pos[2]] }); } },
    ward(s) { M.ward = { left: s.seconds, soak: s.soak * p.rt.maxHp, most: s.soak * p.rt.maxHp }; },
    cloud(s, k, at) { const z = F.addPatch({ status: s.status, radius: s.radius, seconds: s.seconds, who: s.name }, at); void z; for (const f of reach(at, s.radius)) strike(f, s, k); },
    /** It pulls them in, and bursts at the end. */
    hole(s, k, at) { M.works.push({ kind: 'hole', s, k, at, left: s.seconds }); },
    rain(s, k, at) { M.works.push({ kind: 'rain', s, k, at, left: s.seconds, next: 0, id: sim.nextId++ }); },
  };
  function begin(i) {
    const s = list[i]; if (!s) return false; M.last = i; const less = lacks(s); if (less.length) { F.say('spellNot', { id: s.id, less }); return false; }
    for (const c in s.cost) M.mana[c] -= s.cost[c]; M.cast = { s, t: 0, done: false }; M.cd = T.rest; F.sinceAttack = 0; mode.sneak?.reveal();
    if (S.song && C.path) { M.song = M.since < S.song.seconds && M.before !== s.id ? Math.min(S.song.most, M.song + 1) : 0; } if (M.before !== s.id) C.spirit.gain('spell'); M.before = s.id; M.since = 0; M.count += 1; return true;
  }
  function go(s, again = false) { const to = aim(s.range || 8), yaw = to.f ? Math.atan2(to.at[0] - p.pos[0], to.at[2] - p.pos[2]) : p.yaw; F.say('spell', { id: s.id, kind: s.kind, pos: p.pos.slice(), at: to.at.slice(), yaw, radius: s.radius || 0, range: s.range || 0, seconds: s.seconds || 0, wait: s.wait || 0, item: S.id, again, song: M.song }); DO[s.kind](s, again ? T.again : 1, to.at, to.f); }

  function stepWorks(dt) {
    for (const w of M.works) {
      w.left -= dt; const s = w.s;
      if (w.kind === 'hole') { for (const f of reach(w.at, s.radius)) if (!f.def.big) { const dx = w.at[0] - f.pos[0], dz = w.at[2] - f.pos[2], d = Math.hypot(dx, dz) || 1, v = Math.min(d / dt, s.pull * (f.def.heavy ? 0.5 : 1)); if (d > 0.35) { f.pos[0] += (dx / d) * v * dt; f.pos[2] += (dz / d) * v * dt; } f.stun = Math.max(f.stun, 0.2); } if (w.left <= 0) { F.say('spellEnds', { id: s.id, at: w.at.slice(), radius: s.burst }); for (const f of reach(w.at, s.burst)) strike(f, s, w.k, { from: w.at }); } }
      else if ((w.next -= dt) <= 0) { w.next = s.seconds / s.count; const f = reach(w.at, s.radius), on = f.length && sim.rng.next() < s.sure ? f[Math.floor(sim.rng.next() * f.length)].pos : null, a = roll(0, 6.28), r = s.radius * Math.sqrt(sim.rng.next()), at = on ? [on[0], 0, on[2]] : [w.at[0] + Math.sin(a) * r, 0, w.at[2] + Math.cos(a) * r]; F.say('starLands', { at, radius: s.each }); for (const q of reach(at, s.each)) strike(q, s, w.k, { from: at }); }
    }
    M.works = M.works.filter((w) => w.left > 0);
    for (const l of M.lights) {
      l.t += dt; if (l.f && (l.f.dead || l.f.under)) l.f = null; const to = l.f ? [l.f.pos[0], (l.f.hop || 0) + l.f.size * 0.6, l.f.pos[2]] : [l.at[0], 0.4, l.at[2]], d = [0, 1, 2].map((i) => to[i] - l.pos[i]), n = Math.hypot(...d) || 1, k = Math.min(1, dt * (2 + l.t * 12)); for (let i = 0; i < 3; i++) { l.vel[i] += ((d[i] / n) * l.s.speed - l.vel[i]) * k; l.pos[i] += l.vel[i] * dt; }
      if (n < 0.35 + (l.f?.radius || 0) || l.t > 3) { l.done = true; F.say('lightLands', { pos: l.pos.slice(), hit: !!l.f, orb: l.s.orb || null }); if (l.f) { strike(l.f, l.s, l.k); if (l.s.mends) A().mend(l.s.mends, 'orb'); } }
    }
    M.lights = M.lights.filter((l) => !l.done);
  }
  Object.defineProperties(M, { pips: { get: () => (!C.path ? null : S.song ? { n: M.since < S.song.seconds ? M.song : 0, of: S.song.most } : { n: M.count % 3, of: 3, next: M.count % 3 }) }, slow: { get: () => (M.wheel ? T.slow : 1) } });
  return Object.assign(M, {
    lacks, busy: () => !!M.wheel || !!M.cast || M.works.length > 0,
    /** Pick a spell on the open wheel by its number. */
    choose(i) { if (M.wheel && list[i]) M.wheel.pick = i; return !!M.wheel; },
    leave() { M.wheel = null; M.held = 0; M.drawing = false; M.from = null; M.cast = null; M.works = []; M.lights = []; M.motes = []; M.ward = null; M.song = 0; M.press = 0; M.began = false; p.swift = null; p.drift = null; },
    step(dt, input, now, first) {
      if (F.onFelled !== felled) { felled.was = F.onFelled; F.onFelled = felled; }
      if (p.state !== 'active') { M.leave(); return input; } const able = !(p.rt.stun > 0); M.cd = Math.max(0, M.cd - dt); M.since += dt; if (M.since > (S.song?.seconds || 0)) M.song = 0;
      // Shift: a short press casts, holding it opens the wheel.
      if (now.alt && (first.alt || M.held > 0)) { M.held += dt; if (M.held > T.open && !M.wheel) { M.wheel = { pick: -1 }; F.say('wheel', { on: true }); } if (M.wheel && input.pick) { const { x, y } = input.pick; if (Math.hypot(x, y) > 24) { let a = Math.atan2(x, -y); if (a < 0) a += Math.PI * 2; M.wheel.pick = Math.round((a / (Math.PI * 2)) * list.length) % list.length; } } }
      else if (M.held > 0) { const i = M.wheel ? M.wheel.pick : M.last; M.held = 0; if (M.wheel) { M.wheel = null; F.say('wheel', { on: false }); } if (i >= 0 && able && M.cd <= 0 && !M.cast) begin(i); }
      if (M.cast) { M.cast.t += dt; if (!M.cast.done && M.cast.t >= T.cast) { const s = M.cast.s; M.cast.done = true; go(s); if (S.toll && C.path && M.count % 3 === 0) { F.say('toll', { pos: p.pos.slice() }); F.after(S.toll.wait, () => { if (C.on && p.state === 'active') go(s, true); }); } } if (M.cast.t > T.cast + 0.25) M.cast = null; }
      // The main button: held, it draws in; a short press throws.
      M.thrown = (M.thrown ?? 9) + dt; M.throwCd = Math.max(0, M.throwCd - dt); if (now.strike && (first.strike || M.press > 0)) M.press += dt; else { if (M.press > 0 && M.press <= T.hurl.tap && able && !M.wheel && M.throwCd <= 0) hurl(); M.press = 0; }
      M.drawing = now.strike && M.press > T.hurl.tap && able && !M.wheel && !M.cast; order(); stepMotes(dt); stepWorks(dt); if (M.ward && ((M.ward.left -= dt) <= 0 || M.ward.soak <= 0)) { F.say('wardEnds', { pos: p.pos.slice() }); M.ward = null; }
      p.swift = M.drawing ? T.pace.draw : T.pace.free; p.drift = T.float; return { ...input, sprint: false, dodge: now.guard };
    },
    /** The ward takes what it can. */
    harm(n) { if (!M.ward) return n; const took = Math.min(n, M.ward.soak); M.ward.soak -= took; F.say('warded', { pos: p.pos.slice() }); return n - took; },
    pose: () => ({ cast: M.cast ? { k: Math.min(1, M.cast.t / T.cast), after: Math.max(0, M.cast.t - T.cast) } : null, draws: M.drawing, floats: true, hurls: M.thrown < 0.25 ? M.thrown / 0.25 : null }),
  });
}
