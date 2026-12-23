// Plays trips with a scripted player, one after the other, spending what it brings home in between.
// It shows how long a trip takes, what comes home, how often one goes wrong, and whether throwing
// and leading well is worth it.
//
//   node tools/trip.js [games=6] [trips=5] [style=lead|lazy] [nests=2] [time=day|night|both] [from=0] [built=1]
//
// `from` is the first game, so that a long check can be split over several processes.
// `built` starts with every kind of building at home, to see how much they help.
// `nests` is how many it breaks before it turns for home. More is greedier.

import { loadDb } from '../tests/helpers.js';
import { createSim } from '../src/core/sim.js';
import { createJournal } from '../src/core/journal.js';
import * as C from '../src/core/trip/camp.js';
import { press } from './tripPlayer.js';

const STEP = 1 / 60;

export function playTrip(db, camp, { seed = 1, style = 'lead', nests = 2, time = 'day', journal = createJournal(), limit = 700 } = {}) {
  const sim = createSim(db, { seed, journal }), mode = C.beginTrip(db, camp, sim, { time }), m = {};
  while (mode.state === 'play' && sim.time < limit) { const k = press(sim, mode, { style, nests }, m); sim.step(STEP, { ...k, yaw: sim.player.yaw, pitch: sim.player.pitch }); sim.drainEvents(); }
  if (mode.state === 'play') { mode.finish(false); mode.result.late = true; }
  mode.result.hp = Math.round(sim.player.rt.hp); mode.result.stage = mode.stage; mode.result.lost = mode.field.lost;
  return C.endTrip(db, camp, sim);
}
/** Every building there is, for nothing. */
export function buildAll(db, camp) {
  camp.lands = db.buildings.lands.map((l) => l.id); let lot = 0;
  for (const b of db.buildings.buildings) camp.buildings.push({ id: camp.nextId++, kind: b.id, ...(b.free ? { at: [3 + camp.nextId % 3, 9], turn: 0 } : { lot: `${camp.lands[lot % 5]}/${Math.floor(lot++ / 5)}` }) });
}
/** Spends what there is, roughly as a sensible player would. */
export function spend(db, camp) {
  const news = [];
  if (C.strengthen(db, camp, camp.staff)) news.push(`${camp.staff} leads ${C.power(camp)}`);
  if (C.guests(camp).length && C.buildStall(db, camp)) news.push('stall');
  for (const id of camp.party) if (C.power(camp) > 1 && C.train(db, camp, id)) news.push('trained');
  for (const a of camp.animals) for (const f of C.formsOf(db, a.species)) if (!a.forms.length && C.power(camp) > 1 && C.evolveTo(db, camp, a.id, f.id)) news.push(f.name);
  if (C.widenSack(db, camp)) news.push('sack');
  const l = C.power(camp) > 1 && C.feedHearth(db, camp); if (l) news.push(`hearth ${l.level}`);
  const want = camp.animals.filter(C.canGo).sort((a, b) => b.start - a.start || (b.form ? 1 : 0) - (a.form ? 1 : 0) || a.trips - b.trips), team = [];
  for (const a of want) if (team.length < C.power(camp) && !team.some((b) => b.species === a.species)) team.push(a);
  if (team.length) camp.party = team.map((a) => a.id);
  for (const id of ['marshWater', 'ash', 'stoneDust', 'shadeMoss', 'basket']) if ((camp.stores[id] || 0) > (id === 'basket' ? 0 : 3)) C.pack(db, camp, id, 1);
  return news;
}

if (process.argv[1]?.endsWith('trip.js') && process.argv[1].includes('tools')) {
  const arg = Object.fromEntries(process.argv.slice(2).map((a) => a.split('='))), games = Number(arg.games) || 6, trips = Number(arg.trips) || 5, nests = Number(arg.nests) || 2;
  for (const style of arg.style ? [arg.style] : ['lead', 'lazy']) {
    const rows = Array.from({ length: trips }, () => []);
    for (let g = Number(arg.from) || 0, end = g + games; g < end; g++) {
      const db = loadDb(), camp = C.createCamp(db), journal = createJournal(); if (arg.staff) { camp.staffs[arg.staff] = 1; C.takeStaff(camp, arg.staff); }
      if (arg.built) buildAll(db, camp);
      for (let t = 0; t < trips; t++) {
        const time = arg.time === 'both' ? (t % 2 ? 'night' : 'day') : arg.time || 'day', r = playTrip(db, camp, { seed: g * 100 + t + 1, style, nests: Math.min(5, nests + (arg.more ? t : 0)), time, journal });
        r.news = spend(db, camp); r.party = camp.party.length; rows[t].push(r);
        if (arg.log) console.log(`  ${style} g${g} t${t + 1} ${time} ${r.outcome}${r.late ? ' (late)' : ''} ${Math.round(r.seconds)}s nests ${r.nests} hp ${r.hp} stage ${r.stage} levels ${r.levels.map((l) => l.level)} lost ${r.lost} react ${r.reactions} bag ${JSON.stringify(r.bag.things)} ${r.bag.creatures} | ${r.news.join(', ')}`);
      }
    }
    const avg = (l) => Math.round((l.reduce((n, x) => n + x, 0) / Math.max(1, l.length)) * 10) / 10;
    rows.forEach((list, i) => console.log(`${style} trip ${i + 1}: home ${list.filter((r) => r.outcome === 'home').length}/${list.length}, ${avg(list.map((r) => r.seconds))}s, nests ${avg(list.map((r) => r.nests))}, health ${avg(list.map((r) => r.hp))}, level ${avg(list.flatMap((r) => r.levels.map((l) => l.level)))}, danger ${avg(list.map((r) => r.stage))}, reactions ${avg(list.map((r) => r.reactions))}, hearts ${avg(list.map((r) => r.bag.things.heartstone || 0))}, creatures ${avg(list.map((r) => r.bag.creatures.length))}, friends next ${avg(list.map((r) => r.party))}`));
  }
}
