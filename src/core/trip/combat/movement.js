// Movement: the way one moves is the attack. Always at a run; a click dashes right through them, a landing on somebody
// bounces off again, a roll knocks them aside. What Shift does is different for each staff:
//   chain   leaves a path of lightning; closing it into a loop strikes everybody inside
//   phase   moving into foes fills a meter; when it is full nothing touches the player for a while, every pass through
//           somebody tags them, and at the end the tags go off: their own ones, and a share for all there are

import { flat, open, stickYaw } from './combat.js';

/** Is a point inside a ring of points? */
export function within(ring, [x, , z]) { let on = false; for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) { const [ax, , az] = ring[i], [bx, , bz] = ring[j]; if (az > z !== bz > z && x < ((bx - ax) * (z - az)) / (bz - az) + ax) on = !on; } return on; }
/** How far a point is from the piece between two others. */
const beside = (a, b, q) => { const dx = b[0] - a[0], dz = b[2] - a[2], l = dx * dx + dz * dz, k = l ? Math.max(0, Math.min(1, ((q[0] - a[0]) * dx + (q[2] - a[2]) * dz) / l)) : 0; return Math.hypot(a[0] + dx * k - q[0], a[2] + dz * k - q[2]); };

export function createMovement(sim, mode, F, C) {
  const p = sim.player, S = C.def, T = C.rule, D = T.dash, X = S.alt, A = () => mode.abilities;
  const M = { dashes: D.count, wait: 0, wish: 0, met: new Set(), kind: null, chain: null, cool: 0, charge: 0, phase: null, tags: new Map(), inside: new Set(), landed: 0 };

  function strike(f, power, more = {}) {
    const it = A().staff.strike, hit = { from: p.pos, status: it.status || null, gain: (it.gain || 0) * Math.min(1, power), knock: 0, harvest: it.harvest || 1, who: it.name, ...more };
    F.hurtFoe(f, it.damage * A().mine() * power, hit); F.onStruck?.(f, it, hit); if (more.stun && !f.dead && !f.def.big) f.stun = Math.max(f.stun, more.stun);
  }
  const fill = (n) => { if (X.id !== 'phase' || M.phase || !C.path) return; const was = M.charge; M.charge = Math.min(X.needs, was + n); if (was < X.needs && M.charge >= X.needs) F.say('altReady', { pos: p.pos.slice(), item: S.id }); };
  const touching = (f, room) => open(f) && !f.far && flat(f.pos, p.pos) < f.radius + room;

  /** Running, rolling or falling into somebody. */
  function meet() {
    const kind = p.dash?.kind === 'blow' ? 'dash' : p.dash?.kind === 'dodge' ? 'roll' : null; if (kind !== M.kind) { M.kind = kind; M.met.clear(); }
    if (M.phase) return;
    if (kind) for (const f of F.foes.slice()) if (!M.met.has(f) && p.pos[1] < f.size + 0.4 && touching(f, D.reach)) { M.met.add(f); const def = T[kind]; strike(f, def.power * (S.power || 1), { stun: def.stun, knock: def.knock || 0 }); fill(X[kind] || 0); F.say('ranInto', { how: kind, id: f.id, pos: [f.pos[0], f.size * 0.5, f.pos[2]], yaw: p.dash.dir, item: S.id }); }
    if (!p.onGround && p.vel[1] < -1) { // down on somebody's head
      const f = F.foes.find((q) => touching(q, 0.35) && p.pos[1] < q.size + 0.15 && p.pos[1] > Math.min(q.size * 0.4, 0.6)); if (!f) return; const B = T.stomp;
      p.vel[1] = B.up; p.safe = Math.max(p.safe || 0, 0.25); p.dash = null; M.dashes = Math.min(D.count, M.dashes + 1); if (p.gift) p.gift.used = false;
      for (const q of F.foes.slice()) if (q === f || (open(q) && flat(q.pos, p.pos) - q.radius < B.radius)) strike(q, B.power * (q === f ? 1 : 0.5) * (S.power || 1), { stun: B.stun, smash: true }); fill(X.stomp || 0); C.spirit.gain('stomp'); F.say('stomp', { id: f.id, pos: p.pos.slice(), item: S.id, radius: B.radius });
    }
  }

  function dash(input) {
    const dir = stickYaw(p, input) ?? p.yaw; M.dashes -= 1; M.wish = 0; if (M.wait <= 0) M.wait = D.every; p.dash = { kind: 'blow', t: 0, total: D.seconds, dir, speed: D.way / D.seconds, level: true }; M.kind = null; p.safe = Math.max(p.safe || 0, D.seconds + 0.04); p.giftGlide = false;
    F.sinceAttack = 0; mode.sneak?.reveal(); F.say('dashed', { yaw: dir, pos: p.pos.slice(), item: S.id });
  }

  // ---- The rod: a path of lightning -----------------------------------------------------------------------
  const chain = {
    start() { if (M.cool > 0) { F.say('altNot', { why: 'cool' }); return; } M.chain = { points: [p.pos.slice()], left: X.seconds, long: 0, tick: 0 }; F.say('alt', { on: true, item: S.id, id: X.id, pos: p.pos.slice() }); },
    /** It ends: closed, let go of, or simply over. */
    end(how, ring = null) {
      const c = M.chain; M.chain = null; M.cool = how === 'closed' ? X.cool.closed : X.cool.open; let hits = 0;
      const list = F.foes.filter((f) => open(f) && !f.far && (ring ? within(ring, f.pos) || near(ring, f, X.edge, true) : near(c.points, f, X.edge)));
      if (how !== 'over') for (const f of list) { hits += 1; strike(f, (ring ? X.power + X.more * (list.length - 1) : X.snap) * (S.power || 1), { stun: ring ? X.stun : X.stun * 0.4, smash: false }); }
      if (ring && hits) C.spirit.gain('loop', Math.min(3, hits)); F.say('circuit', { how, ring: (ring || c.points).map((q) => q.slice()), closed: !!ring, hits, pos: middle(ring || c.points) }); F.say('alt', { on: false, item: S.id, id: X.id, quiet: true, pos: p.pos.slice() });
    },
    step(dt) {
      M.cool = Math.max(0, M.cool - dt); const c = M.chain; if (!c) return; c.left -= dt; const last = c.points[c.points.length - 1], gap = flat(last, p.pos);
      if (gap > X.gap) {
        const now = p.pos.slice(), ring = closing(c.points, last, now); c.points.push(now); c.long += gap;
        if (ring) { chain.end('closed', ring); return; }
      }
      if ((c.tick -= dt) <= 0) { c.tick = X.every; for (const f of F.foes.slice()) if (open(f) && !f.far && near(c.points, f, 0.3)) strike(f, X.touch, { stun: 0.15 }); }
      if (c.left <= 0 || c.long > X.longest) chain.end('over');
    },
  };
  const near = (pts, f, room, round = false) => { for (let i = round ? 0 : 1; i < pts.length; i++) if (beside(pts[(i + pts.length - 1) % pts.length], pts[i], f.pos) < f.radius + room) return true; return false; };
  const middle = (pts) => { const m = [0, 0, 0]; for (const q of pts) { m[0] += q[0] / pts.length; m[2] += q[2] / pts.length; } return m; };
  /** The newest piece of the path comes back to an older one: the loop it makes, or null. */
  function closing(pts, a, b) {
    let back = flat(a, b); for (let i = pts.length - 1; i > 0; i--) { back += flat(pts[i], pts[i - 1]); if (back < X.least) continue; if (beside(pts[i], pts[i - 1], b) < X.close || crossing(a, b, pts[i], pts[i - 1])) return [...pts.slice(i - 1), b.slice()]; } return null;
  }
  const crossing = (a, b, c, d) => { const s = (p1, p2, q) => (p2[0] - p1[0]) * (q[2] - p1[2]) - (p2[2] - p1[2]) * (q[0] - p1[0]); return s(a, b, c) * s(a, b, d) < 0 && s(c, d, a) * s(c, d, b) < 0; };

  // ---- The veil: through them, and back again ------------------------------------------------------------------
  const phase = {
    start() { if (M.charge < X.needs) { F.say('altNot', { left: X.needs - M.charge }); return; } M.charge = 0; M.phase = { left: X.seconds, total: 0 }; M.tags.clear(); M.inside.clear(); F.say('alt', { on: true, item: S.id, id: X.id, pos: p.pos.slice() }); },
    end(paid = true) {
      const total = M.phase.total, list = [...M.tags].filter(([f]) => !f.dead); M.phase = null; if (paid && list.length) C.spirit.gain('tags', Math.min(3, total / 3)); if (paid) list.forEach(([f, n], i) => F.after(0.1 + i * 0.06, () => { if (f.dead) return; strike(f, (n * X.own + total * X.all) * (S.power || 1), { stun: 0.6 }); F.say('tagBurst', { id: f.id, n, total, pos: [f.pos[0], f.size * 0.6, f.pos[2]] }); }));
      M.tags = new Map(); p.safe = Math.max(p.safe || 0, 0.6); F.say('alt', { on: false, item: S.id, id: X.id, total, hits: list.length, pos: p.pos.slice() });
    },
    step(dt) {
      const H = M.phase; if (!H) return; H.left -= dt; p.safe = Math.max(p.safe || 0, 0.12);
      for (const f of F.foes) { const on = touching(f, 0.15) && p.pos[1] < f.size + 0.3; if (on && !M.inside.has(f)) { M.inside.add(f); const n = Math.min(X.most, (M.tags.get(f) || 0) + 1); if (n > (M.tags.get(f) || 0)) H.total += 1; M.tags.set(f, n); if (!f.def.big) f.stun = Math.max(f.stun, 0.25); F.say('phaseTag', { id: f.id, n, total: H.total, pos: [f.pos[0], f.size * 0.6, f.pos[2]] }); } else if (!on && M.inside.has(f) && !touching(f, 0.45)) M.inside.delete(f); }
      if (H.left <= 0) phase.end();
    },
  };
  const alt = X.id === 'chain' ? chain : phase, running = () => (X.id === 'chain' ? M.chain : M.phase);

  Object.defineProperties(M, {
    pips: { get: () => ({ n: M.dashes, of: D.count }) },
    meter: { get: () => (!C.path ? null : X.id === 'chain' ? { k: M.chain ? M.chain.left / X.seconds : 1 - M.cool / X.cool.closed, runs: !!M.chain, ready: !M.chain && M.cool <= 0, name: X.name } : { k: M.phase ? M.phase.left / X.seconds : M.charge / X.needs, runs: !!M.phase, ready: !M.phase && M.charge >= X.needs, name: M.phase ? `${X.name}, ${M.phase.total} tags` : X.name }) },
  });
  return Object.assign(M, {
    busy: () => !!running(),
    leave() { if (M.phase) phase.end(false); if (M.chain) { M.chain = null; M.cool = X.cool.open; } M.wish = 0; M.kind = null; p.swift = null; p.through = false; },
    step(dt, input, now, first) {
      if (p.state !== 'active') { M.leave(); return input; }
      if (M.dashes < D.count && (M.wait -= dt) <= 0) { M.dashes += 1; M.wait = D.every; } M.wish = first.strike ? 0.2 : Math.max(0, M.wish - dt); const able = !(p.rt.stun > 0);
      if (first.alt && able) { if (!C.path) F.say('altNot', { why: 'path' }); else if (!running()) alt.start(); else if (X.id === 'chain') chain.end('snapped'); else phase.end(); }
      meet(); alt.step(dt); if (M.wish > 0 && M.dashes > 0 && able && !(p.dash?.kind === 'blow')) dash(input);
      p.swift = M.phase ? T.swift * X.swift : T.swift; p.through = !!M.phase || p.dash?.kind === 'blow' || p.dash?.kind === 'dodge';
      return { ...input, sprint: true, dodge: now.guard };
    },
    pose: () => ({ blow: p.dash?.kind === 'blow' ? { id: 'lunge', k: Math.min(0.55, (p.dash.t / D.seconds) * 0.55), falls: false, t: p.dash.t } : null }),
    harm: (n) => (M.phase ? 0 : n),
  });
}
