// Every creature with every staff, alone against a raid: does each creature have good partners, and does everybody do their part?
//   node tools/pairs.js [games=6] [level=3] [staffLevel=2] [stage=2] [creature=...] [staff=...] [style=careful] [workers=...]
// Shown for each pair: fights won, the player's share of the harm (what reacts, burns and poisons counts for both: `mix`), how whole
// the player is at the end, and the time. Aim: at least two good staffs for every creature. With a protector, a holder or a
// helper the player does well over half of what the two do. No pair best at everything. A fight only counts if the foes were beaten.

import { spawn } from 'node:child_process';
import { availableParallelism } from 'node:os';
import { fileURLToPath } from 'node:url';
import { loadDb } from '../tests/helpers.js';
import { skirmish } from './raids.js';

const opt = Object.fromEntries(process.argv.slice(2).map((a) => a.split('='))), db = loadDb(), games = Number(opt.games || 6), stage = Number(opt.stage ?? 2), st = db.trip.danger.stages[stage];
const creatures = opt.creature?.split(',') || db.trip.friends.map((f) => f.id), staffs = opt.staff?.split(',') || db.trip.staffs.map((s) => s.id);

if (opt.one) { // one pair, for the program that asks for all of them
  const [species, staff] = opt.one.split('+'), tally = {}, l = Array.from({ length: games }, (_, i) => skirmish(db, { who: st.raid, team: [species], staff, staffLevel: Number(opt.staffLevel || 2), way: opt.way || null, level: Number(opt.level || 3), seed: i + 1, tough: st.tough, bite: st.bite, combat: Number(opt.combat || 0), style: opt.style || 'careful', most: 80, tally }));
  const mean = (f) => l.reduce((n, x) => n + f(x), 0) / l.length; console.log(JSON.stringify({ species, staff, won: l.filter((x) => x.won).length, health: mean((x) => x.health), seconds: mean((x) => x.seconds), you: tally.you || 0, friend: tally.friend || 0, mix: tally.mix || 0 }));
} else {
  const jobs = creatures.flatMap((c) => staffs.map((s) => [c, s])), out = {}, rest = process.argv.slice(2), began = Date.now(), run = (one) => new Promise((done) => { const q = spawn(process.execPath, [fileURLToPath(import.meta.url), ...rest, `one=${one}`], { stdio: ['ignore', 'pipe', 'inherit'] }); let t = ''; q.stdout.on('data', (d) => { t += d; }); q.on('close', () => done(t.trim() ? JSON.parse(t) : null)); });
  await Promise.all(Array.from({ length: Number(opt.workers) || Math.max(1, Math.min(8, availableParallelism() - 1)) }, async () => { while (jobs.length) { const [c, s] = jobs.shift(); out[`${c}+${s}`] = await run(`${c}+${s}`); } }));
  const role = (c) => db.builds.creature[c].role, cell = (r) => (r ? `${r.won}/${games} ${String(Math.round((r.you / (r.you + r.friend || 1)) * 100)).padStart(2)}% ${String(Math.round((r.mix / (r.you + r.friend + r.mix || 1)) * 100)).padStart(2)}m ${String(Math.round(r.health)).padStart(3)}h ${String(Math.round(r.seconds)).padStart(2)}s` : 'failed').padEnd(24);
  console.log(`${st.name}: ${Object.entries(st.raid).map(([k, n]) => `${n} ${k}`).join(', ')}. Friend at level ${opt.level || 3}, staff at ${opt.staffLevel || 2}. Won, your share, m: from mixing, h: health left`);
  console.log(' '.repeat(22) + staffs.map((s) => s.padEnd(24)).join('')); for (const c of creatures) console.log(`${c.padEnd(12)}${role(c).padEnd(9)} ${staffs.map((s) => cell(out[`${c}+${s}`])).join('')}`);
  console.log(`${Math.round((Date.now() - began) / 1000)} s`);
}
