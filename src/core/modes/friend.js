// One friend: a single creature goes along. The player fights too, with the item they picked. Food
// fills a bar, and a full bar is a choice: the friend grows, or it splits in two.

import { createField } from './field.js';
import { layMap, stepRaids, gatherFind } from './map.js';

export function createFriend(sim, mode) {
  const M = sim.db.modes, def = mode.def, F = mode.field = createField(sim), map = layMap(sim, mode);
  const base = M.friend[mode.picks[0][0]], itemId = mode.picks[1][0];
  mode.item = itemId;
  const G = mode.growth = { size: 0, many: 1, food: 0, need: def.bar, steps: 0, ready: false, back: [] };

  const shape = () => { const k = 1 + def.grow.damage * G.size; return { max: base.hp * (1 + def.grow.hp * G.size), damage: base.damage * k, splash: base.splash ? base.splash * (1 + 0.2 * G.size) : 0, scale: 1 + def.grow.size * G.size, firm: G.size >= def.firmAt }; };
  function join(pos, share = 1) {
    const s = shape(), agent = sim.spawn(base.id, { faction: 'player', pos });
    const u = F.addUnit(base.like, pos, { rate: base.rate, range: base.range, speed: base.speed, gain: base.gain, attack: base.attack || M.kind[base.like].attack, hover: 0, radius: base.radius * s.scale, size: base.radius * 1.8 * s.scale, agent, species: base.id, steady: s.firm, ...s, hp: s.max * share });
    u.order = F.order;
    return u;
  }
  /** Growing changes everyone who is out. */
  function reshape() {
    const s = shape();
    for (const u of F.units) { const k = u.hp / u.max; Object.assign(u, s, { steady: s.firm, radius: base.radius * s.scale, size: base.radius * 1.8 * s.scale }); u.hp = Math.min(s.max, s.max * k + s.max * 0.35); }
  }
  const beside = () => { const p = sim.player, a = sim.rng.range(0, 6.283); return [p.pos[0] + Math.sin(a) * 1.4, 0, p.pos[2] + Math.cos(a) * 1.4]; };
  join([sim.player.pos[0] + 1.2, 0, sim.player.pos[2] + 1]);

  function feed(n) {
    if (G.steps >= def.steps) return;
    G.food += n;
    if (!G.ready && G.food >= G.need) { G.ready = true; F.say('full', {}); }
  }
  F.onMorsel = () => feed(1);
  F.onUnitLost = () => G.back.push(def.back);

  function spend() { G.food = Math.max(0, G.food - G.need); G.steps += 1; G.need = def.bar + def.barStep * G.steps; G.ready = G.steps < def.steps && G.food >= G.need; }
  mode.act = {
    grow() { if (!G.ready) return false; G.size += 1; spend(); reshape(); F.say('grew', { pos: (F.units[0] || sim.player).pos.slice() }); return true; },
    split() { if (!G.ready) return false; G.many += 1; spend(); const u = F.units[0], at = u ? [u.pos[0] + 0.6, 0, u.pos[2] + 0.4] : beside(); join(at); F.say('split', { pos: at.slice() }); return true; },
    gather() { const f = gatherFind(sim, F); if (!f) return null; feed(def.findFood); F.say('found', { id: f.id, pos: f.pos }); return f; },
    command: (id) => F.command(id),
    attack: () => F.playerAttack(itemId),
  };

  return {
    step(dt) {
      F.step(dt); stepRaids(sim, mode, map, dt);
      G.back = G.back.map((t) => t - dt).filter((t) => { if (t > 0) return true; const at = beside(); join(at, 0.6); F.say('back', { pos: at }); return false; });
      // The creatures on screen are ordinary ones. They stand where the units are.
      const out = new Set();
      for (const u of F.units) {
        const a = u.agent; out.add(a);
        if (u.hurt <= 0 && !u.target) u.hp = Math.min(u.max, u.hp + u.max * def.mend * dt);
        a.pos[0] = u.pos[0]; a.pos[2] = u.pos[2]; a.pos[1] = u.agent.card.body.locomotion === 'fly' ? 0.9 : 0; a.vel = u.vel; a.yaw = u.yaw; a.rt.scale = u.scale;
        a.rt.hp = Math.max(0.01, a.rt.maxHp * (u.hp / u.max)); if (u.lunge > 0.18) a.lastAttack = sim.time;
      }
      sim.agents = sim.agents.filter((a) => out.has(a));
      mode.goal = { done: map.nests.filter((n) => n.dead).length, all: map.nests.length, what: 'nests' };
      if (mode.goal.done === mode.goal.all) mode.finish(true);
    },
  };
}
