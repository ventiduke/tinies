// The balance check: the usual scripted trips, several at the same time, judged against what the
// game is meant to be. Run it after any change to the numbers or the rules of a trip.
//
//   node tools/balance.js [games=4] [workers=...] [combat=1] [staff=...]
//
// "?" is a question for whoever changed something, not a failure: these are few games, so a line can
// move by a trip or two on its own. Compare with the same command on main before you conclude anything.

import { spawn } from 'node:child_process';
import { availableParallelism } from 'node:os';
import { fileURLToPath } from 'node:url';

const arg = Object.fromEntries(process.argv.slice(2).map((a) => a.split('='))), games = Number(arg.games) || 4;
const workers = Number(arg.workers) || Math.max(1, Math.min(8, availableParallelism() - 1)), trip = fileURLToPath(new URL('./trip.js', import.meta.url));
// What each plan is meant to be: the share of trips that come home. The first nest is the one by the gate, each one after that is farther out.
const PLANS = [
  { name: 'two nests, by day', args: 'nests=2 style=lead', want: [0.95, 1], says: 'safe' },
  { name: 'three, careless', args: 'nests=3 style=lazy', want: [0, 0.9], says: 'brings home less than careful' },
  { name: 'three, careful', args: 'nests=3 style=lead', want: [0.45, 0.95], says: 'exciting' },
  { name: 'three, by night', args: 'nests=3 style=lead time=night', want: [0.2, 0.75], says: 'harder than by day' },
  { name: 'four, by day', args: 'nests=4 style=lead', want: [0.2, 0.65], says: 'a gamble: the fourth is far off' },
  { name: 'two, farther out', args: 'nests=2 style=lead reach=middle', want: [0.6, 1], says: 'harder, and pays more' },
  { name: 'two, in the far wild', args: 'nests=2 style=lead reach=far', want: [0.2, 0.85], says: 'a gamble, and pays the most' },
];

const run = (args) => new Promise((done, fail) => { const p = spawn(process.execPath, [trip, ...args], { stdio: ['ignore', 'pipe', 'inherit'] }); let text = ''; p.stdout.on('data', (d) => { text += d; }); p.on('error', fail); p.on('close', (code) => (code ? fail(new Error(`trip.js ${args.join(' ')} stopped with ${code}`)) : done(text))); });

const jobs = PLANS.flatMap((plan) => Array.from({ length: games }, (_, g) => ({ plan, g }))), began = Date.now();
await Promise.all(Array.from({ length: workers }, async () => {
  while (jobs.length) { // one game for each process, so that slow plans do not wait for each other
    const { plan, g } = jobs.shift(), text = await run([...plan.args.split(' '), 'trips=3', 'games=1', `from=${g}`, ...['combat', 'staff', 'built'].filter((k) => arg[k]).map((k) => `${k}=${arg[k]}`)]); plan.sum ||= { home: 0, all: 0, nests: 0, health: 0, level: 0, reactions: 0, hearts: 0, lines: 0 };
    for (const line of text.trim().split('\n')) { const s = plan.sum, of = (k) => Number(line.match(new RegExp(`${k} ([\\d.]+)`))?.[1] || 0), [, home, all] = line.match(/home (\d+)\/(\d+)/); s.home += +home; s.all += +all; s.lines += 1; for (const k of ['nests', 'health', 'level', 'reactions', 'hearts']) s[k] += of(k); }
  }
}));

const pad = (x, n) => String(x).padEnd(n), share = (p) => p.sum.home / p.sum.all;
console.log(`  ${pad('plan', 20)}${pad('home', 8)}${pad('nests', 7)}${pad('health', 8)}${pad('level', 7)}${pad('reactions', 11)}${pad('hearts', 8)}meant to be`);
for (const p of PLANS) { const s = p.sum, avg = (k) => (s[k] / s.lines).toFixed(1), ok = share(p) >= p.want[0] && share(p) <= p.want[1]; console.log(`${ok ? ' ' : '?'} ${pad(p.name, 20)}${pad(`${s.home}/${s.all}`, 8)}${pad(avg('nests'), 7)}${pad(avg('health'), 8)}${pad(avg('level'), 7)}${pad(avg('reactions'), 11)}${pad(avg('hearts'), 8)}${p.says}`); }
if (PLANS[1].sum.hearts >= PLANS[2].sum.hearts) console.log('? Careless play finds as many heartstones as careful play.');
console.log(`${games} games of 3 trips each, ${workers} at a time, ${Math.round((Date.now() - began) / 1000)} s`);
