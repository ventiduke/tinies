// Scripted fights against the raids of a trip (data/trip.json, `danger`), to see whether leading matters:
//   node tools/raids.js [games=12] [style=idle,silent,careful] [team=emberMite,gnasherGrub] [level=2] [staff=oak] [staffLevel=1] [stage=0,1,2,3] [time=day] [form=plain,pure1,pure2,gem0,gem2,gem4,gem6] [combat=1]
// `combat=1` uses combat mode once it is earned, `combat=2` begins with it earned.
// `idle` stands still and says nothing, `silent` keeps out of the way and strikes but gives no orders, `careful` leads as well.
// `form` sends them out with an evolution: one of the two pures, or the best of a floor. It has to have the level for it (2 or more).
// Quiet raids should be easy for everybody. When they hunt you, `careful` should mostly win, `silent` clearly less often, `idle` hardly ever.

import { loadDb } from '../tests/helpers.js';
import { createSim } from '../src/core/sim.js';
import * as C from '../src/core/trip/camp.js';
import { kindOf } from '../src/core/trip/mountain.js';
import { evade } from './dodge.js';
import { fighter } from './fighter.js';
import { lead } from './orders.js';

const STEP = 1 / 60, d2 = (a, b) => Math.hypot(a[0] - b[0], a[2] - b[2]), nearest = (list, pos) => list.reduce((b, o) => (!b || d2(o.pos, pos) < d2(b.pos, pos) ? o : b), null);

/** One raid on open ground: { won, fell, health, out: friends out cold, seconds }. */
export function skirmish(db, { who, team = ['emberMite'], level = 2, seed = 1, style = 'careful', tough = 1, bite = 1, most = 100, time = 'day', staff = null, staffLevel = 1, way = null, tally = null, form = 'plain', combat = 0, watch = null }) {
  const camp = C.createCamp(db); camp.staff = staff || 'oak'; camp.staffs[camp.staff] = Math.max(staffLevel, team.length); if (way) camp.ways[camp.staff] = way;
  camp.party = team.map((s, i) => { let a = camp.animals.find((x) => x.species === s); if (!a) camp.animals.push(a = { ...camp.animals[0], id: 900 + i, species: s }); return a.id; });
  const named = (s) => { const k = kindOf(db, s), n = Number(form.at(-1)); return `${s}/${form.startsWith('gem') ? k.gems[n] : k.pures[n]}`; }; camp.pack = form === 'plain' ? [] : team.flatMap((s) => Array(3).fill(named(s)));
  const sim = createSim(db, { seed }), mode = C.beginTrip(db, camp, sim, { time }), F = mode.field, p = sim.player, m = {}; if (mode.friends.groups.length !== team.length) throw new Error('the staff cannot lead that many');
  for (const g of mode.friends.groups) while (g.level < level) mode.friends.feed(1);
  mode.friends.step(0); for (const g of mode.friends.groups) while (g.hand) mode.act.choose(g, g.hand.findIndex(Boolean));
  if (tally) F.onDealt = (f, n, who, quiet) => { const k = who === mode.abilities.staff.strike.name ? 'you' : mode.friends.groups.some((g) => g.def.name === who) ? 'friend' : 'mix'; tally[k] = (tally[k] || 0) + n; };
  if (combat > 1) mode.combat.spirit.k = 1; watch?.(mode); F.foes = []; F.morsels = []; mode.raidIn = 1e9; mode.wilds.step = () => {}; let i = 0; const a = seed * 1.7;
  for (const [kind, n] of Object.entries(who)) for (let j = 0; j < n; j++, i++) { const b = a + (i % 5 === 4 || db.modes.foe[kind].size > 1 ? 1.9 : 0) + (i % 7) * 0.09; F.addFoe(kind, [p.pos[0] + Math.sin(b) * 15, 0, p.pos[2] + Math.cos(b) * 15], { hunt: true, raider: true, after: i % 2 === 0, scale: tough, damage: db.modes.foe[kind].damage * bite }); }
  const mine = F.foes.slice(), far = mode.abilities.staff.strike.kind !== 'sweep', reach = mode.abilities.staff.strike.range; let t = 0;
  while (t < most && mode.state === 'play' && mine.some((f) => !f.dead)) {
    let k = {}; mode.raidIn = 1e9; mode.clock = 0;
    if (style !== 'idle') {
      const near = nearest(F.foes.filter((f) => !f.under), p.pos), d = near ? d2(near.pos, p.pos) - near.radius : 99; p.pitch = sim.eye.pitch;
      if (style === 'careful') lead(sim, mode, m);
      const own = combat ? fighter(sim, mode, m) : null; k = own || evade(sim, F, { slow: 0.35 }) || {};
      if (!own && !Object.keys(k).length && near) {
        const food = nearest(F.morsels, p.pos); if (food && d2(food.pos, p.pos) < 10 && d > 3 && mode.friends.groups.some((g) => g.out || mode.friends.health(g) < 0.8)) { p.yaw = Math.atan2(food.pos[0] - p.pos[0], food.pos[2] - p.pos[2]); k = { forward: 1 }; }
        else { p.yaw = Math.atan2(near.pos[0] - p.pos[0], near.pos[2] - p.pos[2]); if (d < (far ? 14 : reach)) mode.act.attack(); const guarded = near.def.guard && F.openTo(near) < 1; k = { forward: far ? (d < 5.5 ? -1 : d > 11 ? 1 : 0) : guarded ? (d < 3.8 ? -1 : 0) : d < 1 ? -1 : d > reach - 0.5 && style === 'careful' ? 1 : 0 }; }
      }
    }
    sim.step(STEP, { yaw: p.yaw, pitch: p.pitch, ...k }); sim.drainEvents(); t += STEP;
  }
  const left = mine.filter((f) => f.hp > 0).length; // one that gave up and left is not beaten
  return { won: mode.state === 'play' && !left, fell: mode.state !== 'play', health: Math.max(0, p.rt.hp), out: mode.friends.groups.filter((g) => g.out).length, seconds: t, left, entered: m.entered || 0, within: m.time || 0, levels: mode.friends.groups.reduce((n, g) => n + (g.out ? 0 : g.level), 0) };
}

if (process.argv[1]?.endsWith('raids.js')) {
  const opt = Object.fromEntries(process.argv.slice(2).map((a) => a.split('='))), db = loadDb(), games = Number(opt.games || 12), D = db.trip.danger, mean = (l, f) => l.reduce((n, x) => n + f(x), 0) / l.length;
  const teams = opt.team ? [opt.team.split(',')] : [['emberMite'], ['pebbleback'], ['puddleSlug']];
  for (const team of teams) for (const s of (opt.stage || '0,1,2,3').split(',').map(Number)) { const st = D.stages[s], who = (opt.time === 'night' && st.night) || st.raid; console.log(`${team.join('+')}, level ${opt.level || 2}, ${st.name}: ${Object.entries(who).map(([k, n]) => `${n} ${k}`).join(', ')}`);
    for (const form of (opt.form || 'plain').split(',')) for (const style of (opt.style || 'idle,silent,careful').split(',')) { const l = Array.from({ length: games }, (_, i) => skirmish(db, { who, team, staff: opt.staff || 'oak', staffLevel: Number(opt.staffLevel || 1), way: opt.way || null, form, level: Number(opt.level || 2), seed: i + 1, style, tough: st.tough, bite: st.bite, combat: Number(opt.combat || 0) })); console.log(`   ${opt.form ? form.padEnd(7) : ''}${style.padEnd(8)} won ${String(l.filter((x) => x.won).length).padStart(2)}/${games}, fell ${l.filter((x) => x.fell).length}, health ${mean(l, (x) => x.health).toFixed(0)}, out ${mean(l, (x) => x.out).toFixed(1)}, levels ${mean(l, (x) => x.levels).toFixed(1)}, ${mean(l, (x) => x.seconds).toFixed(0)} s${opt.combat ? `, combat mode ${mean(l, (x) => x.entered).toFixed(1)} times, ${mean(l, (x) => x.within).toFixed(0)} s` : ''}`); } }
}
