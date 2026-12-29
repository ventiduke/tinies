// What foes do besides walking up and biting: attacks with a wind-up that shows where they will land, the attack
// itself, and a rest afterwards in which they are open. Small foes have one or two, big ones five or more and choose
// by distance. All numbers are in data/modes.json: a foe with `moves` is played by this file.
//
// While one goes on the foe has `act`: { def, phase: 'windup' | 'go' | 'rest', t, total, at, yaw, from, r, sign, met }.
// Big foes (`def.big`) also have `poise`, which fills up as they are hit: full, they go down for a while (`down`) and take
// more. Below half their health they get faster and use moves they kept back (`stage` 2).
//
// Kinds: circle (a blow around itself or on a spot), ring (runs outwards, jump over it), cone, lane, beam (a lane that swings
// round), dash, leap, lobs, burrow (gone below, then `then`), summon, roar.

const TAU = Math.PI * 2, d2 = (a, b) => Math.hypot(a[0] - b[0], a[2] - b[2]), turnOf = (a) => Math.atan2(Math.sin(a), Math.cos(a));

/** Is a spot inside what a move will hit? `room` is how much wider to look. The warning on the ground shows the same shape. */
export function inReach(f, a, pos, room = 0) {
  const m = a.def, o = m.kind === 'leap' || m.spot ? a.at : f.pos, dx = pos[0] - o[0], dz = pos[2] - o[2], d = Math.hypot(dx, dz);
  if (m.kind === 'circle' || m.kind === 'leap') return d <= m.radius + room;
  if (m.kind === 'ring') return d <= m.reach + room;
  if (m.kind === 'cone') return d <= m.reach + room && (d < f.radius || Math.abs(turnOf(Math.atan2(dx, dz) - a.yaw)) <= m.arc + room / Math.max(1, d));
  if (m.kind === 'beam' && a.phase === 'windup') return d <= m.reach + room && Math.abs(turnOf(Math.atan2(dx, dz) - a.yaw)) <= m.sweep + (m.half + room) / Math.max(1, d);
  if (m.kind === 'lane' || m.kind === 'dash' || m.kind === 'beam') { const from = m.kind === 'dash' ? a.from : f.pos, x = pos[0] - from[0], z = pos[2] - from[2], yaw = m.kind === 'beam' ? a.now : a.yaw, along = x * Math.sin(yaw) + z * Math.cos(yaw), off = Math.abs(x * Math.cos(yaw) - z * Math.sin(yaw)); return along >= -room && along <= m.reach + room && off <= m.half + room; }
  return false;
}
/** The way out of it for somebody standing in it: a direction [x, z], or null if there is none on foot. */
export function wayOut(f, a, pos) {
  const m = a.def, o = m.kind === 'leap' || m.spot ? a.at : f.pos; const x = pos[0] - o[0], z = pos[2] - o[2], d = Math.hypot(x, z);
  if (m.kind === 'circle' || m.kind === 'leap') return d < 0.2 ? [Math.sin(f.seed), Math.cos(f.seed)] : [x / d, z / d];
  if (m.kind === 'cone' || m.kind === 'beam' || m.kind === 'lane' || m.kind === 'dash') { const s = Math.sign(x * Math.cos(a.yaw) - z * Math.sin(a.yaw)) || 1; return m.kind === 'cone' && d < m.reach * 0.5 ? [s * Math.cos(a.yaw) - Math.sin(a.yaw) * 0.8, -s * Math.sin(a.yaw) - Math.cos(a.yaw) * 0.8] : [s * Math.cos(a.yaw), -s * Math.sin(a.yaw)]; }
  return null;
}

/** `harm(o, amount, from, fling, why)` hurts one of ours. `push(f, wx, wz, dt)` moves a foe. `keepOut` as in core/solids.js. */
export function createFoeMoves(sim, F, { harm, everyone, push, keepOut }) {
  const rng = sim.rng, say = F.say, foes = sim.db.modes.foe, mid = (o) => [o.pos[0], o.pos[1] + o.size * 0.5, o.pos[2]];
  const B = sim.db.modes.big, crowd = (f) => (F.company ? F.company().filter((o) => !o.player) : F.units).reduce((n, u) => n + (!u.dead && d2(u.pos, f.pos) - u.radius - f.radius < 1.6 ? (u.firm ? 2 : 1) : 0), 0);
  const quick = (f) => (f.stage === 2 ? f.def.hurry || 0.85 : 1);

  /** The player was in the way of it and is not hurt: a dodge, a move of the staff, or a jump over it. A small foe stumbles, a big one has given itself away: it stays open longer. */
  function missed(f, a) {
    if (a.dodged) return; a.dodged = true; say('dodged', { id: f.id, pos: sim.player.pos.slice(), big: !!f.def.big });
    if (f.def.big) shake(f, f.poiseMax * 0.12); else f.stun = Math.max(f.stun, f.def.guard ? 1.8 : 0.9);
  }
  /** One hit on somebody. A dodge at the right moment is worth something: a small foe stumbles, a big one loses its balance. */
  function hit(f, a, o, from, share = 1) {
    if (a.met?.has(o.id ?? 'you')) return; a.met?.add(o.id ?? 'you');
    const m = a.def, amount = f.damage * (m.power ?? 1) * share;
    if (o.mate) { const was = F.striker; F.striker = f; F.onMate(o, o.player ? amount : amount * (m.heavy || 1), from, m.fling ?? 4, f.kind, !!f.def.big || !!m.heavy, null, true); F.striker = was; return; } // who plays them knows whether they got out of the way
    if (o.player && sim.player.safe > 0) return missed(f, a);
    harm(o, o.player ? amount : amount * (m.heavy || 1), from, m.fling ?? 4, f.kind, !!f.def.big || !!m.heavy); // a heavy blow throws friends about
  }
  const blast = (f, a, at, radius, share = 1) => { for (const o of everyone()) if (o.pos[1] < 1.4 && d2(o.pos, at) - o.radius <= radius) hit(f, a, o, at, share); };

  /** Whoever of ours has the most others close by: what a volley is meant for. */
  function bunched(f, m) { const all = everyone().filter((o) => d2(o.pos, f.pos) < m.far + 3); let best = null, most = 0; for (const o of all) { const n = all.reduce((k, q) => k + (d2(q.pos, o.pos) < m.radius ? 1 : 0), 0) + (o.player ? 0.5 : 0); if (n > most) { most = n; best = o; } } return best && (best.player ? sim.player : best); }

  /** A big foe loses its balance bit by bit. */
  function shake(f, by) {
    if (!f.def.poise || f.down > 0) return; f.poise = Math.max(0, (f.poise || 0) + by); f.shaken = 3;
    if (f.poise < f.poiseMax) return;
    f.poise = 0; f.poiseMax *= 1.3; f.down = f.def.fall; f.act = null; f.under = f.aloft = false; f.vel = [0, 0, 0]; f.pause = 0.8; for (let i = 0; i < B.spills; i++) { const a = rng.range(0, TAU), d = f.radius + rng.range(0.8, 2.2); F.addMorsel([f.pos[0] + Math.sin(a) * d, 0, f.pos[2] + Math.cos(a) * d]); } say('toppled', { id: f.id, pos: mid(f), size: f.size });
  }

  function begin(f, m, o, now = false) {
    const at = o ? (o.player ? sim.player.pos : o.pos) : f.pos, yaw = o ? Math.atan2(at[0] - f.pos[0], at[2] - f.pos[2]) : f.yaw, t = now ? 0.02 : m.windup * quick(f);
    f.act = { def: m, id: m.id, phase: 'windup', t, total: t, at: [at[0], 0, at[2]], yaw, now: yaw, from: f.pos.slice(), r: 0, sign: rng.next() < 0.5 ? -1 : 1, met: new Set(), target: o, n: 0 };
    f.cds[m.id] = m.cooldown; f.lastMove = m.id; say('windup', { id: f.id, foe: f.kind, move: m.id, pos: f.pos.slice() });
  }
  function rest(f, seconds) { const a = f.act; if (a.dodged && f.def.big) seconds += B.tempted; f.aloft = false; a.phase = 'rest'; a.t = a.total = seconds; f.pause = f.def.pause || 0.4; }
  const done = (f) => { const a = f.act; if (a.def.then && !(a.def.thenStage > (f.stage || 1))) { const m = f.def.moves.find((q) => q.id === a.def.then); begin(f, m, a.target && !a.target.dead ? a.target : null); f.act.linked = true; if (m.kind === 'circle' && m.spot) f.act.at = f.pos.slice(); } else rest(f, a.def.rest ?? 0.5); };

  function strike(f, a) {
    const m = a.def; a.phase = 'go'; a.t = a.total = m.go || 0; a.from = f.pos.slice(); f.lunge = 0.3; f.sinceMove = 0;
    say('foeMove', { move: m.id, kind: m.kind, look: m.look || null, foe: f.kind, id: f.id, pos: f.pos.slice(), at: a.at.slice(), yaw: a.yaw, radius: m.radius || m.reach || 0, reach: m.reach || 0, arc: m.arc || 0, big: !!f.def.big });
    if (m.kind === 'circle') { const at = m.spot ? a.at : f.pos; f.under = false; blast(f, a, at, m.radius); }
    else if (m.kind === 'lane' || (m.kind === 'cone' && !m.go)) { for (const o of everyone()) if (o.pos[1] < 1.4 && inReach(f, a, o.pos, o.radius)) hit(f, a, o, f.pos); }
    else if (m.kind === 'ring') a.t = a.total = m.reach / m.speed;
    else if (m.kind === 'dash') { a.t = a.total = m.reach / m.speed; if (m.high) f.aloft = false; }
    else if (m.kind === 'beam') a.now = a.yaw - a.sign * m.sweep;
    else if (m.kind === 'burrow') f.under = true;
    else if (m.kind === 'summon') { for (let i = 0; i < m.count; i++) { const b = rng.range(0, TAU); F.addFoe(m.who, [f.pos[0] + Math.sin(b) * 2.6, 0, f.pos[2] + Math.cos(b) * 2.6], { hunt: true, fresh: 0.6, damage: foes[m.who].damage * f.damage / f.def.damage, square: f.square, of: f.id }); } }
    else if (m.kind === 'roar') { for (const u of F.units) if (!u.dead && !u.firm && F.brave <= 0 && d2(u.pos, f.pos) <= m.radius) { u.fear = m.fear; u.from = f.pos; u.scare = f.kind; } if (d2(sim.player.pos, f.pos) < m.radius * 0.5) sim.knockPlayer(f.pos, 5); }
  }

  function go(f, a, dt) {
    const m = a.def, k = a.total ? 1 - Math.max(0, a.t) / a.total : 1;
    if (m.kind === 'ring') { a.r += m.speed * dt; for (const o of everyone()) if (Math.abs(d2(o.pos, a.from) - a.r) < 0.45 + o.radius * 0.5) if (o.pos[1] >= 0.45) { if (o.player && f.def.big) missed(f, a); } else hit(f, a, o, a.from, o.player ? 1 : 0.5); }
    else if (m.kind === 'cone') { a.tick = (a.tick || 0) - dt; if (a.tick <= 0) { a.tick = m.every || 9; a.met.clear(); for (const o of everyone()) if (o.pos[1] < 1.6 && inReach(f, a, o.pos, o.radius)) hit(f, a, o, f.pos); } if (m.follow && a.target) { const o = a.target.player ? sim.player : a.target, d = turnOf(Math.atan2(o.pos[0] - f.pos[0], o.pos[2] - f.pos[2]) - a.yaw); a.yaw += Math.max(-m.follow * dt, Math.min(m.follow * dt, d)); f.yaw = a.yaw; } }
    else if (m.kind === 'beam') { a.now = a.yaw + a.sign * m.sweep * (2 * k - 1); f.yaw = a.now; for (const o of everyone()) if (inReach(f, a, o.pos, o.radius * 0.7)) if (o.pos[1] >= 0.7) { if (o.player && f.def.big) missed(f, a); } else hit(f, a, o, f.pos); }
    else if (m.kind === 'dash') {
      const was = f.pos.slice(); f.pos[0] += Math.sin(a.yaw) * m.speed * dt; f.pos[2] += Math.cos(a.yaw) * m.speed * dt; keepOut(sim.solids, f.pos, f.radius * 0.8); f.vel = [Math.sin(a.yaw) * m.speed, 0, Math.cos(a.yaw) * m.speed];
      for (const o of everyone()) if (o.pos[1] < 1.6 && d2(o.pos, f.pos) - o.radius <= m.half) hit(f, a, o, was);
      if (d2(was, f.pos) < m.speed * dt * 0.35 && !m.high) { f.vel = [0, 0, 0]; say('crashed', { pos: f.pos.slice(), id: f.id, size: f.size }); if (f.def.big) shake(f, f.poiseMax * 0.4); else f.stun = 1.2; if (f.act) rest(f, m.crash || 1.4); return; } // it ran into something solid
    } else if (m.kind === 'leap') {
      f.hop = Math.sin(Math.min(1, k) * Math.PI) * (m.hop || 1.2); f.pos[0] = a.from[0] + (a.at[0] - a.from[0]) * k; f.pos[2] = a.from[2] + (a.at[2] - a.from[2]) * k;
      if (a.t <= 0) { f.hop = 0; f.pos[0] = a.at[0]; f.pos[2] = a.at[2]; keepOut(sim.solids, f.pos, f.radius); say('foeLand', { pos: f.pos.slice(), radius: m.radius, foe: f.kind, big: !!f.def.big, size: f.size }); blast(f, a, a.at, m.radius); }
    } else if (m.kind === 'lobs') {
      a.next = (a.next ?? 0) - dt;
      if (a.next <= 0 && a.n < m.count) {
        a.next = m.go / m.count; const p = m.bunch ? bunched(f, m) || sim.player : a.target?.player || rng.next() < 0.6 ? sim.player : a.target && !a.target.dead ? a.target : sim.player, s = a.n ? m.spread : m.spread * 0.2, b = rng.range(0, TAU), q = s * Math.sqrt(rng.next()), to = [p.pos[0] + p.vel[0] * 0.3 + Math.sin(b) * q, 0, p.pos[2] + p.vel[2] * 0.3 + Math.cos(b) * q]; a.n += 1;
        const met = { def: m, met: new Set() };
        F.lob([f.pos[0], f.size * (f.aloft ? 1.9 : 0.95), f.pos[2]], to, m.flight, { side: 'foe', look: m.look, color: m.color || '#c04bd8', size: m.size || 0.24, radius: m.radius, total: m.flight, land: (at) => {
          say('burst', { pos: at, radius: m.radius, look: m.look }); met.met.clear();
          if (m.web) { for (const o of everyone()) if (d2(o.pos, at) - o.radius <= m.radius) { if (o.mate) F.onMate(o, 0, null, 0, 'web', false, m.web); else if (o.player) { if (!(sim.player.safe > 0)) F.web = m.web; } else o.web = m.web; } }
          blast(f, met, at, m.radius); if (m.leaves) F.addPatch({ ...m.leaves, all: true, foe: true }, at);
        } });
      }
    } else if (m.kind === 'burrow') {
      const o = a.target && !a.target.dead ? a.target : null, to = o ? (o.player ? sim.player.pos : o.pos) : f.home, d = d2(to, f.pos); if (d > 0.4) { const s = Math.min(d, m.speed * dt); f.pos[0] += ((to[0] - f.pos[0]) / d) * s; f.pos[2] += ((to[2] - f.pos[2]) / d) * s; } else a.t = Math.min(a.t, 0.02);
      keepOut(sim.solids, f.pos, f.radius); f.yaw = Math.atan2(to[0] - f.pos[0], to[2] - f.pos[2]);
    }
  }

  return {
    shake, missed: (f) => { if (f.act) missed(f, f.act); },
    /** Plays the move that is under way. True while there is one. */
    step(f, dt) {
      f.cds ||= Object.fromEntries(f.def.moves.map((m) => [m.id, m.cooldown * rng.range(0.1, 0.5)])); f.stage ||= 1; if (f.def.poise) f.poiseMax ||= f.def.poise;
      for (const id in f.cds) f.cds[id] = Math.max(0, f.cds[id] - dt); f.pause = Math.max(0, (f.pause || 0) - dt); f.sinceMove = (f.sinceMove ?? 9) + dt;
      if (f.def.poise) { f.shaken = Math.max(0, (f.shaken || 0) - dt); if (!f.shaken) f.poise = Math.max(0, (f.poise || 0) - f.poiseMax * 0.04 * dt); if (f.down > 0) { f.down -= dt; push(f, 0, 0, dt); return true; } }
      const a = f.act; if (!a) return false; a.t -= dt; const m = a.def;
      if (a.phase === 'windup') {
        if (m.high) f.aloft = true;
        if (a.t > Math.min(m.lock ?? 0.35, a.total * 0.6) && a.target && !a.linked) { // it still follows whom it is after; then the spot is fixed
          const o = a.target.player ? sim.player : a.target, to = Math.atan2(o.pos[0] - f.pos[0], o.pos[2] - f.pos[2]); if (!a.target.dead) { a.yaw = a.now = to; let [x, z] = [o.pos[0], o.pos[2]]; const d = d2(o.pos, f.pos), far = m.far || 99; if (m.kind === 'leap' && d > far) { x = f.pos[0] + ((x - f.pos[0]) / d) * far; z = f.pos[2] + ((z - f.pos[2]) / d) * far; } a.at = [x, 0, z]; }
        }
        const face = m.behind /* the tail: it turns its back on them */ ? a.yaw + Math.PI : a.yaw; f.yaw += turnOf(face - f.yaw) * Math.min(1, dt * 9); push(f, 0, 0, dt);
        if (a.t <= 0) { strike(f, a); if (f.act === a && a.total <= 0) done(f); }
      } else if (a.phase === 'go') { go(f, a, dt); if (f.act === a && a.phase === 'go' && a.t <= 0) done(f); }
      else { push(f, 0, 0, dt); if (a.t <= 0) f.act = null; }
      return !!f.act;
    },
    /** Picks what to do about somebody `gap` metres away. True if it began something. */
    choose(f, o, gap) {
      if (f.pause > 0 || f.held > 0) return false; gap = Math.max(0, gap); // pressed against it is as close as it gets
      if (f.stage === 1 && f.def.turns && f.hp < f.max * f.def.turns) { f.stage = 2; const r = f.def.moves.find((m) => m.kind === 'roar'); say('enraged', { id: f.id, pos: mid(f), name: f.def.name }); if (r) { begin(f, r, o); return true; } }
      if (f.def.big) { // it knows who gives the orders
        const p = sim.player, d = d2(p.pos, f.pos) - f.radius - p.radius; if (!o.player && !(f.taunt?.left > 0) && p.state === 'active' && d < f.def.sees && rng.next() < B.eyes) { o = F.standing || { player: true, pos: p.pos, radius: p.radius }; gap = d; }
      }
      const near = f.def.big ? crowd(f) : 0, able = f.def.moves.filter((m) => f.cds[m.id] <= 0 && !m.only && near >= (m.crowd || 0) && gap >= (m.near || 0) && gap <= m.far && (m.stage || 1) <= f.stage), fresh = able.filter((m) => m.id !== f.lastMove), list = fresh.length ? fresh : able; if (!list.length) return false;
      if (f.def.pack) { if (F.foes.some((b) => b !== f && b.kind === f.kind && b.act && b.act.phase !== 'rest' && d2(b.pos, f.pos) < 12)) return false; for (const b of F.foes) if (b !== f && b.kind === f.kind && b.cds) for (const id in b.cds) b.cds[id] = Math.max(b.cds[id], rng.range(0.4, 1)); } // a pack takes turns
      let q = rng.next() * list.reduce((n, m) => n + (m.weight || 1), 0); begin(f, list.find((m) => (q -= m.weight || 1) < 0) || list[0], o); return true;
    },
  };
}
