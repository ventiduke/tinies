// Scripted fights against the big foes (data/modes.json, `big`): node tools/big.js [games=20] [who=giant] [level=3] [style=careful,careless] [friends=1] [team=emberMite] [staff=oak] [staffLevel=1] [combat=1]
// `careful` gets out of the way and strikes when it is open, `careless` stands and strikes,
// `idle` keeps away and gives no orders at all, `silent` fights like careful but
// gives no orders. A careful player with a level 3
// friend should mostly win in one to two minutes, a careless one mostly lose.

import { createDb, DATA_FILES } from '../src/core/data.js';
import { readFileSync } from 'node:fs';
import { createSim } from '../src/core/sim.js';
import * as C from '../src/core/trip/camp.js';
import { evade } from './dodge.js';
import { fighter } from './fighter.js';
import { lead } from './orders.js';

const opt = Object.fromEntries(process.argv.slice(2).map((a) => a.split('='))), STEP = 1 / 60, d2 = (a, b) => Math.hypot(a[0] - b[0], a[2] - b[2]);
const db = createDb(Object.fromEntries(DATA_FILES.map((n) => [n, JSON.parse(readFileSync(new URL(`../data/${n}.json`, import.meta.url), 'utf8'))])));

export function fight(who, { seed = 1, level = 3, style = 'careful', friends = 1, species = null, most = 240, staff = 'oak', staffLevel = 1, way = null, combat = 0 } = {}) {
  const camp = C.createCamp(db), sim = createSim(db, { seed }); camp.wild.seed = seed; const kinds = species || ['emberMite', 'puddleSlug', 'sparkMoth', 'frostSnail']; const party = [];
  for (let i = 0; i < friends; i++) { const s = kinds[(seed + i) % kinds.length], a = camp.animals.find((x) => x.species === s) || (camp.animals.push({ ...camp.animals[0], id: 900 + i, species: s }), camp.animals.at(-1)); party.push(a.id); } camp.party = party; camp.staff = staff; camp.staffs[staff] = Math.max(friends, staffLevel); if (way) camp.ways[staff] = way; if (C.leads(db, camp) < friends) throw new Error('the staff cannot lead that many');
  const mode = C.beginTrip(db, camp, sim, { time: 'day' }), F = mode.field, p = sim.player; let lair = null; for (let r = 0; r < 12 && !lair; r++) lair = mode.world.lairsNear(r * 300, 0).find((l) => l.def.boss === who);
  for (const g of mode.friends.groups) while (g.level < level) mode.friends.feed(1);
  F.foes = F.foes.filter((f) => f.def.big); mode.raidIn = 1e9; p.pos = [lair.at[0], 0, lair.at[1] - 13]; for (const u of F.units) u.pos = [p.pos[0] + 1, 0, p.pos[2] - 1]; mode.wilds.look(); const boss = F.foes.find((f) => f.kind === who && f.square === lair.key); if (!boss) throw new Error(`no ${who} in ${lair.key}`);
  F.foes = [boss]; F.wake(boss); mode.wilds.step = () => {}; // nobody else, to measure only this
  const by = {}, hurtFoe = F.hurtFoe; F.hurtFoe = (f, n, o = {}) => { const hp = f.hp; hurtFoe(f, n, o); const k = o.quiet ? (o.cloud ? 'cloud' : 'burning') : !o.status && !o.smash && !o.who ? 'reaction' : o.who === mode.abilities.staff.strike.name ? 'player' : o.who || 'friends'; if (f === boss) by[k] = (by[k] || 0) + hp - Math.max(0, f.hp); };
  const tally = {}, met = {}, m = {}, far = mode.abilities.staff.strike.kind !== 'sweep'; let t = 0, falls = 0, last = p.rt.hp, busy = false;
  while (t < most && !boss.dead && mode.state === 'play') {
    p.yaw = Math.atan2(boss.pos[0] - p.pos[0], boss.pos[2] - p.pos[2]); p.pitch = sim.eye.pitch; const dodges = style === 'careful' || style === 'silent'; const own = combat ? fighter(sim, mode, m, { slow: 0.3 }) : null; let input = own || (dodges ? evade(sim, F) : null); const gap = d2(boss.pos, p.pos) - boss.radius, reach = far ? 8 : 1.6;
    if (style === 'careful') lead(sim, mode, m, { reach: 24 });
    if (dodges && !input && F.morsels.length && (boss.down > 0 || boss.act?.phase === 'rest' || !boss.act)) { const q = F.morsels.reduce((b, x) => (d2(x.pos, p.pos) < d2(b.pos, p.pos) ? x : b)); if (d2(q.pos, p.pos) > 1.5 && d2(q.pos, p.pos) < 9 && mode.friends.groups.some((g) => g.out || mode.friends.health(g) < 0.8)) { p.yaw = Math.atan2(q.pos[0] - p.pos[0], q.pos[2] - p.pos[2]); input = { forward: 1 }; } }
    if (style === 'idle') { const d = d2(boss.pos, p.pos); input ||= d < 9 ? { forward: -1 } : d > 12 ? { forward: 1 } : {}; }
    if (!input) { if (gap < reach + (far ? 8 : 0.4)) mode.act.attack(); input = { forward: far ? (gap < 6 ? -1 : gap > 10 ? 1 : 0) : dodges && boss.act?.phase === 'windup' ? 0 : dodges && boss.down <= 0 && boss.act?.phase !== 'rest' ? (gap > 5 ? 1 : gap < 4 ? -1 : 0) : gap > reach ? 1 : 0, sprint: gap > 5 }; }
    sim.step(STEP, { yaw: p.yaw, pitch: p.pitch, ...input }); t += STEP; mode.clock = 0;
    for (const e of sim.drainEvents()) if (e.type === 'field') { if (e.what === 'toppled') falls += 1; if (e.what === 'foeMove') { tally[e.move] = (tally[e.move] || 0) + 1; busy = e.move; } if (e.what === 'dodged') met.dodged = (met.dodged || 0) + 1; }
    if (p.rt.hp < last - 3) met[busy] = (met[busy] || 0) + Math.round(last - p.rt.hp); last = p.rt.hp;
  }
  return { won: boss.dead, fell: mode.state !== 'play', seconds: t, health: Math.max(0, p.rt.hp), left: Math.max(0, boss.hp / boss.max), falls, tally, met, by, levels: mode.friends.groups.map((g) => (g.out ? 0 : g.level)), at: d2([lair.at[0], 0, lair.at[1]], [mode.world.first.at[0], 0, mode.world.first.at[1]]) };
}

if (process.argv[1]?.endsWith('big.js')) {
  const games = Number(opt.games || 20), mean = (l, f) => l.reduce((n, x) => n + f(x), 0) / l.length, sum = (l, k) => { const o = {}; for (const x of l) for (const id in x[k]) o[id] = (o[id] || 0) + x[k][id]; for (const id in o) o[id] = +(o[id] / l.length).toFixed(1); return JSON.stringify(o); };
  for (const who of opt.who ? opt.who.split(',') : db.modes.foes.filter((f) => f.big).map((f) => f.id)) for (const style of (opt.style || 'careful,careless').split(',')) {
    const l = Array.from({ length: games }, (_, i) => fight(who, { seed: i + 1, level: Number(opt.level || 3), friends: Number(opt.friends || (opt.team ? opt.team.split(',').length : 1)), species: opt.team?.split(',') || null, style, staff: opt.staff || 'oak', staffLevel: Number(opt.staffLevel || 1), way: opt.way || null, combat: Number(opt.combat || 0) })), won = l.filter((x) => x.won);
    console.log(`${who} ${style}: won ${won.length}/${games}, fell ${l.filter((x) => x.fell).length}, ${mean(l, (x) => x.seconds).toFixed(0)} s, health ${mean(l, (x) => x.health).toFixed(0)}, foe left ${(mean(l, (x) => x.left) * 100).toFixed(0)}%, toppled ${mean(l, (x) => x.falls).toFixed(1)}, friend's level after ${mean(l, (x) => x.levels[0]).toFixed(1)}\n   moves ${sum(l, 'tally')}\n   harm by ${sum(l, 'met')}\n   its health went to ${sum(l, 'by')}`);
  }
}
