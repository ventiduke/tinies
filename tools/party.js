// Plays shared trips: a few scripted players in one wild, each with their own side of it, with a delay in between like
// over the net. It says how each of them came home, what was sent, and whether both sides agree about what is there.
//
//   node tools/party.js [games=3] [players=2] [nests=2] [delay=0.08] [style=lead|lazy] [time=day] [limit=400] [staff=oak]

import { fileURLToPath } from 'node:url';
import { loadDb } from '../tests/helpers.js';
import { createSim } from '../src/core/sim.js';
import { createJournal } from '../src/core/journal.js';
import * as C from '../src/core/trip/camp.js';
import { createShared } from '../src/core/party/shared.js';
import { createGuest } from '../src/core/party/guest.js';
import { press } from './tripPlayer.js';

const STEP = 1 / 60;

/** A shared wild with nobody in it yet. `join` adds a player with a camp of their own; `step` moves everything one step on, with `delay` seconds each way. */
export function createParty(db, { seed = 1, time = 'day', delay = 0.08, camp = C.createCamp(db) } = {}) {
  const mail = [], party = { sent: 0, now: 0, players: [], camp };
  const post = (to, msg) => { const text = JSON.stringify(msg); party.sent += text.length; mail.push([party.now + delay, to, text]); };
  const world = party.world = createShared(db, C.sharedKit(db, camp, time), { seed, send: (id, msg) => { const w = party.players.find((q) => q.id === id); if (w) post((m) => w.link.receive(m), msg); } });
  party.join = (id, own = party.players.length ? C.createCamp(db) : camp) => {
    const link = createGuest(db, { me: id, n: party.players.length, send: (msg) => post((m) => world.receive(id, m), msg) }), sim = createSim(db, { seed: seed * 31 + party.players.length, journal: createJournal() }), kit = C.sharedKit(db, camp, time), w = { id, link, sim, camp: own, m: {} };
    party.players.push(w); world.join(id, { name: id, look: null, staff: own.staff }); w.mode = C.beginTrip(db, own, sim, { time, shared: { link, away: own !== camp, seed: kit.seed, from: kit.from, gates: kit.gates } }); w.F = w.mode.field; return w;
  };
  party.step = (play = () => ({})) => {
    party.now += STEP; while (mail.length && mail[0][0] <= party.now) { const [, to, text] = mail.shift(); to(JSON.parse(text)); }
    world.step(STEP); for (const w of party.players) { if (w.gone) continue; const keys = play(w); w.sim.step(STEP, { yaw: w.sim.player.yaw, pitch: w.sim.player.pitch, ...keys }); w.heard = w.sim.drainEvents(); if (w.mode.state !== 'play') { w.gone = true; w.link.close(); } }
  };
  party.run = (seconds, play) => { for (let t = 0; t < seconds; t += STEP) party.step(play); };
  return party;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const arg = Object.fromEntries(process.argv.slice(2).map((a) => a.split('='))), num = (k, d) => (arg[k] == null ? d : Number(arg[k])), db = loadDb();
  for (let g = 0; g < num('games', 3); g++) {
    const party = createParty(db, { seed: g + 1, time: arg.time || 'day', delay: num('delay', 0.08) }), what = {};
    for (let i = 0; i < num('players', 2); i++) { const camp = i ? C.createCamp(db) : party.camp; if (arg.staff) camp.staff = arg.staff; party.join(`p${i + 1}`, camp); }
    while (party.now < num('limit', 400) && party.players.some((w) => !w.gone)) party.step((w) => { for (const e of w.heard || []) if (e.type === 'field') what[e.what] = (what[e.what] || 0) + 1; return press(w.sim, w.mode, { style: arg.style || 'lead', nests: num('nests', 2), combat: num('combat', 0), reach: arg.reach || 'near' }, w.m); });
    console.log(`game ${g + 1}: ${Math.round(party.now)} s, ${(party.sent / party.now / 1024).toFixed(1)} KB a second in all, nests ${party.world.mode.goal.done}, felled ${party.world.mode.field.felled}`);
    for (const w of party.players) { const r = w.mode.result; console.log(`  ${w.id}: ${w.mode.state}${r ? ` (${r.way || 'fell'}) after ${Math.round(r.seconds)} s` : ''}, felled ${w.F.felled}, sack ${JSON.stringify(r?.bag.things || {})} ${r?.bag.creatures || ''}, levels ${w.mode.friends.groups.map((q) => q.level)}`); }
    if (arg.what) console.log(what);
  }
}
