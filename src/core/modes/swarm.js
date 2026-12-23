// Swarm: the sack is a workshop. Each pocket keeps making one kind of small unit. The player throws
// them out in groups and leads them with the staff. Two things found in the wild can fit together
// and open a pocket for a new kind.

import { createField } from './field.js';
import { layMap, stepRaids, gatherFind } from './map.js';

export function createSwarm(sim, mode) {
  const M = sim.db.modes, def = mode.def, F = mode.field = createField(sim), map = layMap(sim, mode);
  const S = mode.sack = { pockets: mode.picks[0].map((kind) => ({ kind, ready: def.startReady, work: 0 })), chosen: 0, favour: 0, bag: [], throwCd: 0 };
  const count = () => F.units.length + S.pockets.reduce((n, p) => n + p.ready, 0);
  mode.supply = () => ({ now: count(), most: def.supply });

  /** Work in a pocket, in seconds. Food puts some in all at once. */
  function work(pocket, seconds) {
    const k = M.kind[pocket.kind];
    if (pocket.ready >= def.readyMax || count() >= def.supply) { pocket.work = Math.min(pocket.work, k.seconds * 0.99); return; }
    pocket.work += seconds;
    if (pocket.work >= k.seconds) { pocket.work -= k.seconds; pocket.ready += 1; F.say('made', { kind: pocket.kind }); }
  }
  F.onMorsel = () => work(S.pockets[S.favour], def.morselWork);

  mode.act = {
    /** Throw a group of the chosen kind along the aim. */
    throw(charge) {
      const p = sim.player, pocket = S.pockets[S.chosen];
      if (S.throwCd > 0 || p.state !== 'active') return 0;
      const k = M.kind[pocket.kind], n = Math.min(k.group, pocket.ready);
      if (!n) return 0;
      S.throwCd = def.throwEvery; pocket.ready -= n;
      const to = sim.throwLanding(charge), from = [p.pos[0] + Math.sin(p.yaw) * 0.5, p.pos[1] + 1.4, p.pos[2] + Math.cos(p.yaw) * 0.5];
      const t = 0.5 + 0.022 * Math.hypot(to[0] - from[0], to[2] - from[2]);
      for (let i = 0; i < n; i++) {
        const a = i * 2.4 + sim.rng.next(), r = 0.3 + 0.35 * Math.sqrt(i), u = F.addUnit(pocket.kind, from), late = t + i * 0.03;
        u.air = { left: late }; u.vel = [(to[0] + Math.sin(a) * r - from[0]) / late, (0.05 - from[1]) / late + 7 * late, (to[2] + Math.cos(a) * r - from[2]) / late];
      }
      sim.emit({ type: 'throw', id: 0, speciesId: pocket.kind });
      return n;
    },
    choose(i) { S.chosen = ((i % S.pockets.length) + S.pockets.length) % S.pockets.length; },
    turn(by) { this.choose(S.chosen + by); },
    /** The sack works mostly for the chosen kind. */
    favour() { S.favour = S.chosen; F.say('favour', { kind: S.pockets[S.favour].kind }); },
    gather() {
      const f = gatherFind(sim, F); if (!f) return null;
      S.bag.push(f.id);
      const known = (id) => S.pockets.some((p) => p.kind === id);
      const fits = def.recipes.find((r) => !known(r.kind) && S.pockets.length < def.pockets && r.needs.every((n) => S.bag.includes(n)));
      F.say('found', { id: f.id, pos: f.pos, fits: !!fits });
      if (fits) {
        for (const n of fits.needs) S.bag.splice(S.bag.indexOf(n), 1);
        S.pockets.push({ kind: fits.kind, ready: 3, work: 0 });
        F.say('newKind', { kind: fits.kind });
      }
      return f;
    },
    command: (id) => F.command(id),
    attack: () => F.playerAttack(def.item),
  };

  return {
    step(dt) {
      S.throwCd = Math.max(0, S.throwCd - dt);
      S.pockets.forEach((p, i) => work(p, dt * (i === S.favour ? def.favour : def.others)));
      F.step(dt); stepRaids(sim, mode, map, dt);
      mode.goal = { done: map.nests.filter((n) => n.dead).length, all: map.nests.length, what: 'nests' };
      if (mode.goal.done === mode.goal.all) mode.finish(true);
    },
  };
}
