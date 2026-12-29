// Plays trips with a scripted player, one after the other, spending what it brings home in between.
// It shows how long a trip takes, what comes home, how often one goes wrong, and whether throwing
// and leading well is worth it.
//
//   node tools/trip.js [games=6] [trips=5] [style=lead|lazy] [nests=2] [time=day|night|both] [from=0] [built=1] [reach=near|middle|far] [form=pure1|gem2|...] [friend=pebbleback] [combat=1]
//
// `from` is the first game, so that a long check can be split over several processes.
// `built` starts with every kind of building at home, to see how much they help.
// `form` starts with an evolution already known and packed: a pure, or the best of a floor. `friend` is who it starts with.
// `reach` is how far from the gate it goes for nests: `near` takes the nest at the first gate, and then the closest one each time. `middle`, `far` and `deep` are the tiers of data/lands.json.
// `nests` is how many it breaks before it turns for home. More is greedier.

import { loadDb } from '../tests/helpers.js';
import { createSim } from '../src/core/sim.js';
import { createJournal } from '../src/core/journal.js';
import * as C from '../src/core/trip/camp.js';
import * as M from '../src/core/trip/mountain.js';
import { haveEverything } from '../src/core/trip/homeland.js';
import { press } from './tripPlayer.js';

const STEP = 1 / 60;

export function playTrip(db, camp, { seed = 1, style = 'lead', nests = 2, time = 'day', journal = createJournal(), limit = 700, reach = 'near', combat = 0 } = {}) {
  const sim = createSim(db, { seed, journal }), mode = C.beginTrip(db, camp, sim, { time }), m = {};
  while (mode.state === 'play' && sim.time < limit) { const k = press(sim, mode, { style, nests, reach, combat }, m); sim.step(STEP, { ...k, yaw: sim.player.yaw, pitch: sim.player.pitch }); sim.drainEvents(); }
  if (mode.state === 'play') { mode.finish(false); mode.result.late = true; }
  mode.result.hp = Math.round(sim.player.rt.hp); mode.result.stage = mode.stage; mode.result.lost = mode.field.lost; mode.result.combat = m.fight?.time || 0;
  return C.endTrip(db, camp, sim);
}
/** Spends what there is, roughly as a sensible player would. */
export function spend(db, camp) {
  const news = [];
  if (C.strengthen(db, camp, camp.staff)) news.push(`${camp.staff} leads ${C.leads(db, camp)}`);
  if (C.guests(camp).length && C.buildStall(db, camp)) news.push('stall');
  for (const id of camp.party) if (C.leads(db, camp) > 1 && C.train(db, camp, id)) news.push('trained');
  if (db.trip.evolution) for (const a of camp.animals) for (const f of C.formsOf(db, a.species)) if (!Object.values(a.known).some((k) => k.pure) && C.leads(db, camp) > 1 && C.evolveTo(db, camp, a.id, f.id)) news.push(f.name);
  if (db.trip.evolution) learn(db, camp, news); // the changing stones sleep
  if (C.widenSack(db, camp)) news.push('sack');
  const l = C.leads(db, camp) > 1 && C.feedHearth(db, camp); if (l) news.push(`hearth ${l.level}`);
  const want = camp.animals.filter(C.canGo).sort((a, b) => b.start - a.start || Object.keys(b.known).length - Object.keys(a.known).length || a.trips - b.trips), team = [];
  for (const a of want) if (team.length < C.leads(db, camp) && !team.some((b) => b.species === a.species)) team.push(a);
  if (team.length) camp.party = team.map((a) => a.id);
  if (db.trip.evolution) packBest(db, camp);
  for (const id of ['marshWater', 'ash', 'stoneDust', 'shadeMoss', 'basket']) if ((camp.stores[id] || 0) > (id === 'basket' ? 0 : 3)) C.pack(db, camp, id, 1);
  return news;
}

const good = (db, a, key) => { const e = M.evolution(db, `${a.species}/${key}`); return e.mods.hp * e.mods.damage * e.mods.rate + e.knacks.length * 0.2; };
/** Shows finds to those who come along, from the best it knows, and lifts one with spare heartstones. */
function learn(db, camp, news) {
  for (const id of camp.party) {
    const a = C.animalOf(camp, id); if (!a || a.guest || !M.kindOf(db, a.species)) continue;
    const best = () => C.library(db, a).sort((x, y) => good(db, a, y) - good(db, a, x));
    for (const find of Object.keys(camp.stores)) while ((camp.stores[find] || 0) > 3 && find !== db.mountain.lift) { const got = C.showIt(db, camp, id, best()[camp.learn.rolls % 2] || best()[0], find); if (!got) break; for (const r of got) if (r?.isNew) news.push(M.evolution(db, `${a.species}/${r.key}`).name); }
    const up = C.showCost(db, a, best()[0], db.mountain.lift)?.[db.mountain.lift]; if (up && C.leads(db, camp) > 1 && camp.stores[db.mountain.lift] >= up + 1) C.showIt(db, camp, id, best()[0], db.mountain.lift);
  }
}
/** Three each of the best two that everyone who comes along knows. */
function packBest(db, camp) {
  camp.pack = []; const team = camp.party.map((id) => C.animalOf(camp, id));
  for (let n = 0; n < 2; n++) for (const a of team) { const key = Object.keys(a.known).sort((x, y) => good(db, a, y) - good(db, a, x))[n]; if (key) for (let i = 0; i < db.mountain.pack.same; i++) C.packEvolution(db, camp, a.id, key); }
}

if (process.argv[1]?.endsWith('trip.js') && process.argv[1].includes('tools')) {
  const arg = Object.fromEntries(process.argv.slice(2).map((a) => a.split('='))), games = Number(arg.games) || 6, trips = Number(arg.trips) || 5, nests = Number(arg.nests) || 2;
  for (const style of arg.style ? [arg.style] : ['lead', 'lazy']) {
    const rows = Array.from({ length: trips }, () => []);
    for (let g = Number(arg.from) || 0, end = g + games; g < end; g++) {
      const db = loadDb(), camp = C.createCamp(db, g + 1), journal = createJournal(); if (arg.staff) { camp.staffs[arg.staff] = 1; C.takeStaff(db, camp, arg.staff); }
      if (arg.built) haveEverything(db, camp);
      if (arg.friend) camp.animals[0].species = arg.friend;
      if (arg.form) { const a = camp.animals[0], k = M.kindOf(db, a.species), n = Number(arg.form.at(-1)), key = arg.form.startsWith('gem') ? k.gems[n] : k.pures[n]; a.known[key] = { from: k.pures[0], find: 'ash' }; camp.pack = Array(db.mountain.pack.same).fill(`${a.species}/${key}`); }
      for (let t = 0; t < trips; t++) {
        const time = arg.time === 'both' ? (t % 2 ? 'night' : 'day') : arg.time || 'day', r = playTrip(db, camp, { seed: g * 100 + t + 1, reach: arg.reach, combat: Number(arg.combat || 0), style, nests: Math.min(5, nests + (arg.more ? t : 0)), time, journal });
        r.news = spend(db, camp); r.party = camp.party.length; rows[t].push(r);
        if (arg.log) console.log(`  ${style} g${g} t${t + 1} ${time} ${r.outcome}${r.late ? ' (late)' : ''} ${Math.round(r.seconds)}s ${r.levels.map((l) => l.form || 'plain').join('+')} nests ${r.nests} hp ${r.hp} stage ${r.stage} levels ${r.levels.map((l) => l.level)} lost ${r.lost} react ${r.reactions} bag ${JSON.stringify(r.bag.things)} ${r.bag.creatures} | ${r.news.join(', ')}`);
      }
    }
    const avg = (l) => Math.round((l.reduce((n, x) => n + x, 0) / Math.max(1, l.length)) * 10) / 10;
    rows.forEach((list, i) => console.log(`${style} trip ${i + 1}: home ${list.filter((r) => r.outcome === 'home').length}/${list.length}, ${avg(list.map((r) => r.seconds))}s, nests ${avg(list.map((r) => r.nests))}, health ${avg(list.map((r) => r.hp))}, level ${avg(list.flatMap((r) => r.levels.map((l) => l.level)))}, danger ${avg(list.map((r) => r.stage))}, reactions ${avg(list.map((r) => r.reactions))}, hearts ${avg(list.map((r) => r.bag.things.heartstone || 0))}, creatures ${avg(list.map((r) => r.bag.creatures.length))}, friends next ${avg(list.map((r) => r.party))}`));
  }
}
