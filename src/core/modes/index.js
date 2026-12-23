// The test modes: different ways to fight, each playable on its own and none of them touching the
// save. A mode replaces the ordinary step of the simulation while it runs.

import { createSwarm } from './swarm.js';
import { createFriend } from './friend.js';
import { createLine } from './line.js';
import { createOneCard, createRounds } from './cards.js';

const MAKE = { swarm: createSwarm, friend: createFriend, line: createLine, card: createOneCard, rounds: createRounds };

/** What the player may choose from, for one of a mode's picks. */
export function choices(db, pick) {
  if (pick.from === 'creatures') return db.playerSpecies.map((s) => s.id);
  const list = db.modes[pick.from].map((x) => x.id);
  return pick.only ? list.filter((id) => pick.only.includes(id)) : list;
}

/** Begin a mode. `picks` has one list of ids for each of the mode's picks; missing ones are the usual start. */
export function startMode(sim, id, { picks = [], time = 'day' } = {}) {
  const def = sim.db.modes.mode[id];
  if (!def || !MAKE[id]) throw new Error(`No mode called ${id}`);
  sim.agents.length = 0; sim.zones.length = 0; sim.projectiles.length = 0;
  sim.eye = def.eye || sim.db.modes.eye;
  sim.yard = null; sim.lantern = null;
  sim.resetPlayer();
  sim.solids = sim.db.world.solids.filter((s) => s.top);
  sim.wild = { time, timers: {}, nodes: [], husks: [], graves: [], sightTimer: 0, leftGate: false, ended: null };
  const [x, z] = def.place.start, p = sim.player;
  p.pos = [x, 0, z]; p.yaw = def.place.yaw; p.pitch = sim.eye.pitch;
  const mode = sim.mode = {
    id, def, state: 'play', time: 0, after: 0, goal: { done: 0, all: 1, what: 'waves' }, field: null, act: {},
    picks: def.picks.map((pick, i) => { const ok = choices(sim.db, pick), mine = (picks[i] || []).filter((c) => ok.includes(c)); return mine.length === pick.count ? mine : pick.start.slice(); }),
    finish(won) { if (mode.state !== 'play') return; mode.state = won ? 'won' : 'lost'; sim.emit({ type: 'mode', id, won, time: mode.time }); },
  };
  const rules = MAKE[id](sim, mode);
  mode.step = (dt, input) => {
    if (mode.state !== 'play') { mode.after += dt; sim.stepPlayer(dt, {}); if (mode.field) mode.field.step(dt, { units: id !== 'line' }); return; }
    mode.time += dt;
    sim.stepPlayer(dt, rules.input ? rules.input(input) : input);
    const c = def.place.center;
    if (c) { const dx = p.pos[0] - c[0], dz = p.pos[2] - c[1], d = Math.hypot(dx, dz); if (d > def.place.radius) { p.pos[0] = c[0] + (dx / d) * def.place.radius; p.pos[2] = c[1] + (dz / d) * def.place.radius; } }
    if (sim.player.state !== 'active') { sim.droppedSack = null; mode.finish(false); return; }
    rules.step(dt);
  };
  return mode;
}

/** Leave the mode. What comes next (home, a run) sets the world up again. */
export function endMode(sim) { sim.mode = null; sim.eye = null; sim.agents.length = 0; sim.zones.length = 0; sim.projectiles.length = 0; sim.resetPlayer(); sim.wild = null; }
