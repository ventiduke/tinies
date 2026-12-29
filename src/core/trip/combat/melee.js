// Melee: three blows in a row. The third is a heavy one, and it is a different one on the ground, out of a jump and
// with Shift. C guards what comes from the front; at the last moment it stuns whoever struck, and the next blow is
// the heavy one at once.

import { flat, turnOf, open, stickYaw } from './combat.js';

export function createMelee(sim, mode, F, C) {
  const p = sim.player, S = C.def, T = C.rule, G = T.guard, A = () => mode.abilities;
  /** A way that lets the staff reach farther counts here as well. */
  const far = () => A().staff.strike.range / sim.db.builds.staff[S.id].strike.range;
  const M = { blow: null, count: 0, left: 0, wish: 0, open: 0, guard: { up: false, t: 0, left: G.most, calm: 0, broken: 0, yaw: 0 } };

  /** Which way a blow goes: where the stick points or the camera looks, and there at whoever is close. */
  function aim(def, input) {
    const to = stickYaw(p, input) ?? (sim.focus && !sim.focus.dead ? Math.atan2(sim.focus.pos[0] - p.pos[0], sim.focus.pos[2] - p.pos[2]) : p.yaw), reach = def.range * far() + def.step + T.reachOut; let best = null, least = Infinity;
    for (const f of F.foes) { if (!open(f)) continue; const gap = flat(f.pos, p.pos) - f.radius, yaw = Math.atan2(f.pos[0] - p.pos[0], f.pos[2] - p.pos[2]), off = Math.abs(turnOf(yaw - to)); if (gap > reach || (off > T.turn && gap > 0.6)) continue; const k = gap + off * 2.2; if (k < least) { least = k; best = { f, yaw, gap }; } }
    return best || { f: null, yaw: to, gap: Infinity };
  }

  function begin(input, alt) {
    const heavy = M.count >= 2 || M.open > 0, how = !heavy ? null : !p.onGround ? 'air' : alt || p.dash?.kind === 'dodge' ? 'rush' : 'ground', def = heavy ? S.thirds[how] : S.blows[M.count], at = aim(def, input);
    M.blow = { def, how, heavy, n: heavy ? 2 : M.count, t: 0, next: 0, yaw: at.yaw, hits: 0, met: new Set(), falls: how === 'air', total: def.time };
    M.wish = 0; M.open = 0; M.count = heavy ? 0 : M.count + 1; p.giftGlide = false; F.sinceAttack = 0; mode.sneak?.reveal();
    const step = Math.max(0, Math.min(def.step, how === 'rush' ? def.step : at.gap - 0.7));
    if (how === 'air') { const fall = Math.max(0.12, (p.pos[1] + 0.3) / def.fall), v = Math.min(def.step, Math.max(0, at.gap - 0.5)) / fall; p.dash = null; p.vel = [Math.sin(at.yaw) * v, -def.fall, Math.cos(at.yaw) * v]; p.safe = Math.max(p.safe || 0, fall); }
    else { const over = def.over || Math.min(0.14, def.time * 0.5); p.dash = step > 0.05 ? { kind: 'blow', t: 0, total: over, dir: at.yaw, speed: step / over } : null; if (def.through) p.safe = Math.max(p.safe || 0, over); if (!p.onGround) p.vel[1] = Math.max(p.vel[1], T.hover); }
    F.say('blow', { id: def.id, how, heavy, n: M.blow.n, yaw: at.yaw, item: S.id, range: def.range * far(), pos: p.pos.slice(), seconds: def.time });
  }

  /** Everybody a blow reaches from where the player stands now. */
  function land(b) {
    const def = b.def, it = A().staff.strike, much = it.damage * A().mine() * def.power, reach = def.range * far(); let n = 0;
    for (const f of F.foes.slice()) {
      if (!open(f) || (f.aloft && p.pos[1] < 0.5 && !b.falls) || (def.through && b.met.has(f))) continue; const d = flat(f.pos, p.pos), gap = d - f.radius; if (gap > reach) continue;
      if (d > 0.7 && gap > 0.15 && Math.abs(turnOf(Math.atan2(f.pos[0] - p.pos[0], f.pos[2] - p.pos[2]) - b.yaw)) > def.arc) continue;
      const hit = { from: p.pos, status: it.status || null, gain: (it.gain || 0) * Math.min(1, def.power), smash: !!def.smash, knock: def.knock || 0, harvest: it.harvest || 1, who: it.name };
      b.met.add(f); n += 1; F.hurtFoe(f, much, hit); F.onStruck?.(f, it, hit); if (def.stun && !f.def.big && !f.dead) f.stun = Math.max(f.stun, def.stun);
    }
    b.hits += n; if (n && b.heavy && !b.paid) { b.paid = true; C.spirit.gain('heavy', Math.min(3, n)); }
    if (n || !def.through) F.say('blowLands', { id: def.id, how: b.how, heavy: b.heavy, hits: n, yaw: b.yaw, item: S.id, range: reach, arc: def.arc, pos: p.pos.slice() });
    if (def.heal && n && !b.healed) { b.healed = true; A().mend(p.rt.maxHp * def.heal * Math.min(3, n), 'blow'); for (const u of F.units) if (!u.dead) { u.hp = Math.min(u.max, u.hp + u.max * def.friends); F.say('mended', { pos: [u.pos[0], u.size, u.pos[2]] }); } }
    return n;
  }

  function stepBlow(dt) {
    const b = M.blow, def = b.def; F.sinceAttack = 0; sim.facePlayer(b.yaw, 0.12);
    if (b.falls) { b.t += dt; if (!p.onGround && b.t < 1.5) return; b.falls = false; b.t = 0; b.total = def.time; p.vel[0] = p.vel[2] = 0; } else b.t += dt * F.quick;
    if (def.through && p.dash?.kind === 'blow') land(b);
    while (b.next < def.at.length && b.t >= def.at[b.next]) { b.next += 1; land(b); }
    if (b.t >= b.total) { M.blow = null; M.left = T.keep; if (b.heavy) M.count = 0; }
  }

  function stepGuard(dt, now, first) {
    const g = M.guard; g.broken = Math.max(0, g.broken - dt); g.calm += dt;
    if (first.guard && M.blow && !M.blow.falls && M.blow.next >= M.blow.def.at.length) { M.blow = null; M.left = T.keep; } // once the blow has landed, a guard may cut it short
    const up = now.guard && !M.blow && g.broken <= 0 && p.onGround && !(p.dash && p.dash.kind === 'dodge') && !(p.rt.stun > 0);
    if (up) { if (!g.up) { g.t = 0; F.say('guardUp', { pos: p.pos.slice() }); } else g.t += dt; g.yaw = sim.focus ? Math.atan2(sim.focus.pos[0] - p.pos[0], sim.focus.pos[2] - p.pos[2]) : p.yaw; sim.facePlayer(g.yaw, 0.12); p.safe = Math.max(0, p.safe || 0); } else if (g.calm > G.after) g.left = Math.min(G.most, g.left + G.regen * dt);
    g.up = up;
  }

  Object.defineProperties(M, { pips: { get: () => ({ n: M.blow ? M.blow.n + 1 : M.count, of: 3, next: M.open > 0 ? 2 : M.blow ? M.blow.n + 1 : M.count, big: true }) } });
  return Object.assign(M, {
    busy: () => !!M.blow,
    leave() { M.blow = null; M.count = 0; M.left = M.wish = M.open = 0; M.guard.up = false; p.through = false; },
    step(dt, input, now, first) {
      if (p.state !== 'active') { M.leave(); return input; }
      M.wish = first.strike ? T.buffer : Math.max(0, M.wish - dt); M.open = Math.max(0, M.open - dt);
      if (!M.blow && M.count && (M.left -= dt) <= 0) M.count = 0;
      stepGuard(dt, now, first);
      if (M.blow) stepBlow(dt);
      p.through = !!M.blow?.def.through && p.dash?.kind === 'blow'; // a run goes through them, the biggest too
      if (!M.blow && M.wish > 0 && !(p.rt.stun > 0) && !F.twirl) { M.guard.up = false; begin(input, now.alt); }
      const k = M.guard.up ? G.walk : M.blow ? T.swinging : 1;
      return k === 1 ? input : { ...input, forward: (input.forward || 0) * k, strafe: (input.strafe || 0) * k, sprint: false, dodge: input.dodge, jump: M.guard.up || M.blow?.heavy ? false : input.jump };
    },
    /** For the drawing: how far the blow is, and whether the guard is up. */
    pose: () => ({ blow: M.blow ? { id: M.blow.def.id, k: M.blow.falls ? 0 : Math.min(1, M.blow.t / M.blow.total), falls: M.blow.falls, t: M.blow.t } : null, guard: M.guard.up }),
    harm(amount, foe, from) {
      const g = M.guard; if (!g.up || !from || p.safe > 0) return amount;
      if (Math.abs(turnOf(Math.atan2(from[0] - p.pos[0], from[2] - p.pos[2]) - g.yaw)) > G.arc) return amount;
      p.safe = Math.max(p.safe || 0, 0.05); g.calm = 0;
      if (g.t <= G.perfect) { g.left = Math.min(G.most, g.left + G.back); M.open = G.open; if (foe && !foe.dead) { if (foe.def.big) F.shake(foe, G.shake); else if (!foe.def.still) { foe.stun = Math.max(foe.stun, G.stun); } } C.spirit.gain('perfect'); F.say('guarded', { perfect: true, pos: p.pos.slice(), yaw: g.yaw, id: foe?.id }); return 0; }
      g.left -= amount; if (g.left > 0) { F.say('guarded', { perfect: false, pos: p.pos.slice(), yaw: g.yaw }); return 0; }
      const rest = Math.min(amount, -g.left); g.left = 0; g.up = false; g.broken = G.broken; p.safe = 0; p.rt.stun = Math.max(p.rt.stun, G.daze); F.say('guardBroken', { pos: p.pos.slice() }); return rest;
    },
  });
}
