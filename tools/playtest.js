// Headless playtest: a scripted player goes out on runs with the starter creatures, fights
// what it meets, scoops its creatures back, gathers, and walks home. It prints the numbers a
// playtest would otherwise have to guess at. It is no substitute for a person playing, but it
// is repeatable, so a tuning change can be compared before and after.
//
//   node tools/playtest.js [campaigns] [runsPerCampaign] [pack=careful|careless] [enemies=N] [key=value ...]
//
// key=value pairs override tuning for the pass, e.g. energy.ratePerSecond=2. enemies=2 doubles
// the hostile spawns. Defaults: 12 campaigns of 6 runs, careless packing (a fed sack stays calm).

import { loadDb } from '../tests/helpers.js';
import { createSim } from '../src/core/sim.js';
import { createJournal, reactionTier } from '../src/core/journal.js';
import { typeMultiplier } from '../src/core/decoder.js';
import { createRuntime } from '../src/core/combat.js';
import { agitationCause, hand } from '../src/core/sack.js';
import { createHome, stored, cardOf, packCreature, beginRun, finishRun, syncUnlocks } from '../src/core/home.js';

const STEP = 1 / 60;
const args = process.argv.slice(2);
const numbers = args.filter((a) => !a.includes('='));
const CAMPAIGNS = Number(numbers[0]) || 12, RUNS = Number(numbers[1]) || 6;
const POLICY = (args.find((a) => a.startsWith('pack=')) || 'pack=careless').split('=')[1];
const ENEMIES = Number((args.find((a) => a.startsWith('enemies=')) || 'enemies=1').split('=')[1]);
const overrides = args.filter((a) => a.includes('=') && !a.startsWith('pack=') && !a.startsWith('enemies=')).map((a) => a.split('='));

const ROUTES = {
  day: [['sunlitClearing', 'tallGrass', 'ashField'], ['sunlitClearing', 'marsh', 'shadedRocks'], ['tallGrass', 'marsh']],
  night: [['tallGrass', 'ashField'], ['marsh', 'shadedRocks'], ['sunlitClearing', 'tallGrass', 'marsh']],
};
const dist = (a, b) => Math.hypot(a[0] - b[0], a[2] - b[2]);
const inc = (obj, key, n = 1) => { obj[key] = (obj[key] || 0) + n; };

function applyOverrides(db) {
  // enemies=2 doubles how many hostile creatures each spawn rule starts with and allows.
  if (ENEMIES !== 1) for (const r of db.world.spawns) if (r.as === 'wild') { r.initial = Math.round((r.initial || 0) * ENEMIES); r.max = Math.round(r.max * ENEMIES); }
  for (const [path, value] of overrides) {
    const keys = path.split('.');
    let o = db.tuning;
    for (const k of keys.slice(0, -1)) o = o[k];
    o[keys[keys.length - 1]] = Number(value);
  }
}

/**
 * Pack the sack, always leaving one of each strain at home to replant with.
 * 'careless': as much as fits, strains interleaved. 'careful': only strains that can sit next
 * to each other without agitation (the packing station warns about the rest), grouped together.
 */
function packSack(db, home, policy) {
  let ids = Object.keys(home.storage.creatures).filter((id) => stored(home, id) > 1);
  if (policy === 'careful') {
    const item = (id) => { const card = cardOf(db, home, id); return { card, rt: createRuntime(db, card) }; };
    const calm = (a, b) => !agitationCause(db, item(a), item(b)) && !agitationCause(db, item(b), item(a));
    // The largest group of strains that are all calm together (few strains, so try every subset).
    let best = [];
    for (let mask = 1; mask < 1 << ids.length; mask++) {
      const group = ids.filter((_, i) => mask & (1 << i));
      if (!group.every((a) => group.every((b) => a === b || calm(a, b)))) continue;
      const size = (g) => g.reduce((n, id) => n + stored(home, id) - 1, 0);
      if (size(group) > size(best)) best = group;
    }
    ids = best;
    for (const id of ids) while (stored(home, id) > 1 && packCreature(db, home, id)) { /* group by strain */ }
    return;
  }
  let packed = true;
  while (packed) {
    packed = false;
    for (const id of ids) if (stored(home, id) > 1 && packCreature(db, home, id)) packed = true;
  }
}

/** Pitch and charge that land a throw closest to a point. */
function aimAt(sim, target) {
  const p = sim.player;
  p.yaw = Math.atan2(target[0] - p.pos[0], target[2] - p.pos[2]);
  let best = null;
  for (let pitch = -0.5; pitch <= 0.61; pitch += 0.1) {
    for (let charge = 0.5; charge <= 1.001; charge += 0.1) {
      p.pitch = pitch;
      const d = dist(sim.throwLanding(charge), target);
      if (!best || d < best.d) best = { d, pitch, charge };
    }
  }
  p.pitch = best.pitch;
  return best;
}

function playRun(db, home, journal, sim, { time, route, maxSeconds = 300 }) {
  const m = {
    time, outcome: null, seconds: 0, throws: 0, scoops: 0, kills: 0, lost: 0, damageTaken: 0, gathered: 0, drops: 0, captured: 0,
    reactions: {}, reactionsOnPlayer: 0, payoffs: {}, payoffsOwn: 0, sack: {}, firstSackEvent: null,
    handBlocked: 0, handChoices: 0, sighted: new Set(), payoffBy: {}, shots: 0, shotDamage: 0, damageDealt: 0, noRoom: 0, fed: 0, hungry: 0, fights: 0, fightSeconds: 0, firstKill: [], tiers: 0, leftBehind: 0, packed: 0,
  };
  beginRun(db, home, sim, { time });
  m.packed = sim.sack.items.length;
  const points = route.map((id) => db.terrains[id].center).map((c) => [c[0], 0, c[1] ?? c[2]]);
  const gate = db.world.gate;
  let wp = 0, dwell = 0, throwCd = 0, scoopCd = 0, back = false, fightStart = null, fightThrown = false, quiet = 0;
  const givenUp = new Set();
  const yawTo = (t) => Math.atan2(t[0] - sim.player.pos[0], t[2] - sim.player.pos[2]);

  for (let t = 0; t < maxSeconds + 120 && !sim.wild.ended; t += STEP) {
    const p = sim.player;
    const input = { forward: 0, strafe: 0, yaw: p.yaw, pitch: 0 };
    throwCd -= STEP; scoopCd -= STEP;
    if (sim.sack.fuel < 8) { if (sim.feed()) m.fed++; else m.hungry += STEP; }
    const mine = sim.agents.filter((a) => a.faction === 'player' && a.state === 'active' && !a.rt.dead);
    const enemies = sim.agents.filter((a) => a.faction === 'wild' && a.state === 'active' && !a.rt.dead && sim.targetable(p, a) && dist(a.pos, p.pos) < 16)
      .sort((a, b) => dist(a.pos, p.pos) - dist(b.pos, p.pos));
    if (!back && (t > maxSeconds || p.rt.hp < p.rt.maxHp * 0.35 || (sim.sack.items.length + mine.length === 0))) back = true;

    // Fight only with something to fight with; otherwise keep moving.
    const armed = sim.sack.items.length > 0 || mine.some((a) => enemies.some((e) => dist(a.pos, e.pos) < 12));
    if (enemies.length && armed && !(back && p.rt.hp < p.rt.maxHp * 0.35)) {
      // ---- A fight: face the nearest enemy, keep a distance, throw from the hand.
      const e = enemies[0], d = dist(e.pos, p.pos);
      if (fightStart == null) { fightStart = t; fightThrown = false; m.fights++; }
      quiet = 0;
      for (const x of enemies) m.sighted.add(x.id);
      input.yaw = yawTo(e.pos);
      input.forward = d < 6 ? -1 : d > 11 ? 1 : 0;
      const near = mine.filter((a) => dist(a.pos, e.pos) < 10).length;
      const slots = hand(db, sim.sack), handItems = slots.filter(Boolean);
      if (handItems.length && throwCd <= 0 && sim.sack.deployCd <= 0) {
        // Would something deeper in the sack have been a better matchup than what is on top?
        const score = (it) => typeMultiplier(db, it.card.composition, e.card.composition);
        m.handChoices++;
        if (Math.max(...sim.sack.items.map(score)) > Math.max(...handItems.map(score)) + 0.1) m.handBlocked++;
        const aim = aimAt(sim, e.pos);
        input.yaw = p.yaw; input.pitch = p.pitch;
        const thrown = sim.deployOne(slots.findIndex(Boolean), aim.charge);
        if (thrown) { m.throws++; fightThrown = true; }
      } else {
        // Nothing to throw right now: shoot.
        p.yaw = input.yaw; p.pitch = Math.atan2(e.pos[1] + e.radius - 1.3, Math.max(0.5, d)); input.pitch = p.pitch;
        if (sim.playerAttack()) m.shots++;
      }
    } else {
      if (fightStart != null && (quiet += STEP) > 3) { m.fightSeconds += t - fightStart - 3; fightStart = null; }
      const drops = sim.wild.husks.filter((x) => !x.taken && x.count > 0 && !givenUp.has(x.id));
      const node = [...drops, ...sim.wild.nodes].filter((n) => !n.taken && dist(n.pos, p.pos) < 12).sort((a, b) => dist(a.pos, p.pos) - dist(b.pos, p.pos))[0];
      const stray = mine.filter((a) => !givenUp.has(a.id) && dist(a.pos, p.pos) < 40).sort((a, b) => dist(a.pos, p.pos) - dist(b.pos, p.pos))[0];
      let target;
      if (stray) {
        target = stray.pos;
        if (dist(stray.pos, p.pos) < db.tuning.player.scoopRange && scoopCd <= 0) {
          const got = sim.scoop().length;
          m.scoops += got; scoopCd = 0.3;
          if (!got) { givenUp.add(stray.id); m.noRoom++; } // no room in the sack: it stays out here
        }
      } else if (node && !back) {
        target = node.pos;
        if (dist(node.pos, p.pos) < db.tuning.tools.gatherRange) {
          // A dazed creature is netted if it fits; otherwise its drop is taken.
          const caught = node.dazed > 0 && sim.netCd <= 0 && sim.useNet();
          if (caught) m.captured++;
          else if (sim.gather()) { m.gathered++; if (node.speciesId) m.drops++; }
          else if (node.speciesId) givenUp.add(node.id); // no room: leave it
        }
      } else if (back || wp >= points.length) {
        back = true; target = gate;
      } else {
        target = points[wp];
        if (dist(target, p.pos) < 5) { dwell += STEP; if (dwell > 12) { wp++; dwell = 0; } }
      }
      input.yaw = yawTo(target);
      input.forward = dist(target, p.pos) > 0.6 ? 1 : 0;
      input.sprint = enemies.length > 0;
    }
    sim.step(STEP, input);

    for (const ev of sim.drainEvents()) {
      if (ev.type === 'reaction') { inc(m.reactions, ev.id); if (ev.targetId === 0) m.reactionsOnPlayer++; }
      else if (ev.type === 'payoff') { inc(m.payoffs, ev.id); const a = sim.byId(ev.agentId); if (a && a.faction === 'player') m.payoffsOwn++; inc(m.payoffBy, `${ev.name} (${a ? a.faction : '?'}) ${ev.id}`); }
      else if (ev.type === 'sack') { if (ev.kind !== 'full') inc(m.sack, ev.kind); if (m.firstSackEvent == null && ['reaction', 'escape', 'eaten'].includes(ev.kind)) m.firstSackEvent = t; }
      else if (ev.type === 'death') {
        if (ev.faction === 'wild') { m.kills++; if (fightStart != null && fightThrown) { m.firstKill.push(t - fightStart); fightThrown = false; } }
        else if (ev.faction === 'player' && ev.id !== 0) m.lost++;
      } else if (ev.type === 'hit' && ev.targetId === 0) m.damageTaken += ev.damage || 0;
      else if (ev.type === 'hit' && ev.targetId !== 0) { const tgt = sim.byId(ev.targetId); if (tgt && tgt.faction === 'wild') { m.damageDealt += (ev.damage || 0) + (ev.absorbed || 0); if (ev.sourceId === 0) m.shotDamage += (ev.damage || 0) + (ev.absorbed || 0); } }
      else if (ev.type === 'journal' && ev.kind === 'reaction') m.tiers++;
    }
    m.seconds = t;
  }
  m.outcome = sim.wild.ended || 'timeout';
  if (m.outcome === 'timeout' && process.env.DEBUG) console.log('timeout at', sim.player.pos.map((x) => x.toFixed(0)).join(','), 'back', back, 'wp', wp, 'mine', sim.agents.filter((a) => a.faction === 'player' && a.state === 'active').length, 'hp', sim.player.rt.hp.toFixed(0), 'leftGate', sim.wild.leftGate, 'sack', sim.sack.items.length, 'enemies16', sim.agents.filter((a) => a.faction === 'wild' && a.state === 'active' && dist(a.pos, sim.player.pos) < 16).map((a) => `${a.card.name}@${dist(a.pos, sim.player.pos).toFixed(0)}${sim.targetable(sim.player, a) ? '' : '(hidden)'}`).join(' '), 'vel', sim.player.vel.map((x) => x.toFixed(1)).join(','), 'gateDist', dist(sim.player.pos, db.world.gate).toFixed(0));
  m.leftBehind = sim.agents.filter((a) => a.faction === 'player' && a.state === 'active' && !a.rt.dead).length;
  const summary = finishRun(db, home, sim, m.outcome === 'death' ? 'death' : 'return');
  m.broughtHome = Object.values(summary.creatures).reduce((a, b) => a + b, 0);
  return m;
}

// ---- Run the campaigns ------------------------------------------------------------------------

const runs = [], campaigns = [];
for (let c = 0; c < CAMPAIGNS; c++) {
  const db = loadDb();
  applyOverrides(db);
  const journal = createJournal(), home = createHome(db);
  const sim = createSim(db, { seed: 1000 + c * 17, journal, variants: home.variants });
  const storageOverTime = [];
  for (let r = 0; r < RUNS; r++) {
    const time = r % 2 === 0 ? 'day' : 'night';
    const route = ROUTES[time][(c + Math.floor(r / 2)) % ROUTES[time].length];
    syncUnlocks(db, home, journal);
    packSack(db, home, POLICY);
    const m = playRun(db, home, journal, sim, { time, route });
    runs.push(m);
    storageOverTime.push(Object.values(home.storage.creatures).reduce((a, b) => a + b, 0));
  }
  const tiers = { glimpse: 0, observed: 0, understood: 0 };
  for (const e of db.effectList) if (e.kind === 'reaction') { const t = reactionTier(db, journal, e.id); if (tiers[t] != null) tiers[t]++; }
  campaigns.push({ storageOverTime, tiers, strains: Object.keys(home.storage.creatures).filter((id) => stored(home, id) > 0).map((id) => `${cardOf(db, home, id).name} ×${stored(home, id)}`) });
}

const n = runs.length;
const avg = (f) => runs.reduce((a, r) => a + f(r), 0) / n;
const share = (f) => `${Math.round((100 * runs.filter(f).length) / n)}%`;
const sumObj = (key) => { const out = {}; for (const r of runs) for (const [k, v] of Object.entries(r[key])) inc(out, k, v); return out; };
const perRun = (obj) => Object.entries(obj).sort((a, b) => b[1] - a[1]).map(([k, v]) => `${k} ${(v / n).toFixed(2)}`).join(', ') || 'none';
const kills = runs.flatMap((r) => r.firstKill).sort((a, b) => a - b);
const median = (list) => (list.length ? list[Math.floor(list.length / 2)] : NaN);

console.log(`Headless playtest: ${CAMPAIGNS} campaigns of ${RUNS} runs (${n} runs), ${POLICY} packing${ENEMIES !== 1 ? `, enemies x${ENEMIES}` : ''}${overrides.length ? `, with ${overrides.map((o) => o.join('=')).join(' ')}` : ''}`);
console.log(`\nRuns`);
console.log(`  came home ${share((r) => r.outcome === 'return')}, fell ${share((r) => r.outcome === 'death')}, ran out of time ${share((r) => r.outcome === 'timeout')}`);
console.log(`  length ${avg((r) => r.seconds).toFixed(0)} s, of which fighting ${avg((r) => r.fightSeconds).toFixed(0)} s in ${avg((r) => r.fights).toFixed(1)} fights`);
console.log(`  damage taken ${avg((r) => r.damageTaken).toFixed(0)} of 100 health`);
console.log(`\nCreatures`);
console.log(`  packed ${avg((r) => r.packed).toFixed(1)}, thrown ${avg((r) => r.throws).toFixed(1)}, scooped back ${avg((r) => r.scoops).toFixed(1)}, died ${avg((r) => r.lost).toFixed(1)}, left behind ${avg((r) => r.leftBehind).toFixed(1)}, brought home ${avg((r) => r.broughtHome).toFixed(1)}`);
console.log(`  portions fed to the sack ${avg((r) => r.fed).toFixed(1)}, seconds without fuel ${avg((r) => r.hungry).toFixed(0)}; the player's own shots ${avg((r) => r.shots).toFixed(0)}, doing ${Math.round((100 * runs.reduce((x, r) => x + r.shotDamage, 0)) / Math.max(1, runs.reduce((x, r) => x + r.damageDealt, 0)))}% of the damage to enemies`);
console.log(`  enemies sighted ${avg((r) => r.sighted.size).toFixed(1)}, killed ${avg((r) => r.kills).toFixed(1)}; could not scoop for lack of room ${avg((r) => r.noRoom).toFixed(1)}; seconds from sighting to a kill: median ${median(kills).toFixed(1)}, 90th percentile ${(kills[Math.floor(kills.length * 0.9)] ?? NaN).toFixed(1)}`);
console.log(`  materials gathered ${avg((r) => r.gathered).toFixed(1)} (${avg((r) => r.drops).toFixed(1)} of them drops), defeated creatures netted ${avg((r) => r.captured).toFixed(1)}`);
console.log(`\nReactions and payoffs (per run)`);
console.log(`  in the world: ${perRun(sumObj('reactions'))}`);
console.log(`  runs with at least one reaction ${share((r) => Object.keys(r.reactions).length > 0)}; reactions that hit the player ${avg((r) => r.reactionsOnPlayer).toFixed(2)}`);
console.log(`  payoffs: ${perRun(sumObj('payoffs'))} (by the player's own creatures in the field ${avg((r) => r.payoffsOwn).toFixed(2)})`);
console.log(`  who: ${perRun(sumObj('payoffBy'))}`);
console.log(`  journal tier changes ${avg((r) => r.tiers).toFixed(2)}`);
console.log(`\nThe sack (per run)`);
console.log(`  events: ${perRun(sumObj('sack'))}`);
const first = runs.map((r) => r.firstSackEvent).filter((x) => x != null).sort((a, b) => a - b);
console.log(`  runs with a sack reaction, escape or eating ${share((r) => r.firstSackEvent != null)}; first one at a median of ${median(first).toFixed(0)} s`);
console.log(`  throws where a better matchup was buried below the hand ${Math.round((100 * runs.reduce((a, r) => a + r.handBlocked, 0)) / Math.max(1, runs.reduce((a, r) => a + r.handChoices, 0)))}%`);
console.log(`\nHome economy`);
const byRun = Array.from({ length: RUNS }, (_, i) => (campaigns.reduce((a, c) => a + c.storageOverTime[i], 0) / CAMPAIGNS).toFixed(1));
console.log(`  creatures owned after each run (start 9): ${byRun.join(' → ')}`);
console.log(`  campaigns that ended with nothing to pack ${campaigns.filter((c) => c.storageOverTime[RUNS - 1] === 0).length} of ${CAMPAIGNS}`);
const t = campaigns.reduce((a, c) => ({ glimpse: a.glimpse + c.tiers.glimpse, observed: a.observed + c.tiers.observed, understood: a.understood + c.tiers.understood }), { glimpse: 0, observed: 0, understood: 0 });
console.log(`  journal after ${RUNS} runs: ${(t.glimpse / CAMPAIGNS).toFixed(1)} glimpsed, ${(t.observed / CAMPAIGNS).toFixed(1)} observed, ${(t.understood / CAMPAIGNS).toFixed(1)} understood (of 5 reactions)`);
console.log(`  one campaign's storage at the end: ${campaigns[0].strains.join(', ') || 'empty'}`);
