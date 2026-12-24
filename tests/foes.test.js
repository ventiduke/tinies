// The foes with moves of their own (core/modes/foeMoves.js): warnings that tell the truth, ways out, and big ones that fall over.

import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { createSim } from '../src/core/sim.js';
import * as C from '../src/core/trip/camp.js';
import { inReach, wayOut } from '../src/core/modes/foeMoves.js';
import { createWorld } from '../src/core/trip/world.js';
import { fight } from '../tools/big.js';
import { skirmish } from '../tools/raids.js';
import { loadDb, ROOT } from './helpers.js';

const db = loadDb(), M = db.modes, STEP = 1 / 60, d2 = (a, b) => Math.hypot(a[0] - b[0], a[2] - b[2]), movers = M.foes.filter((f) => f.moves);
/** A flat empty place with one foe in it, `gap` metres in front of the player. */
const out = (kind, gap = 5, more = {}) => {
  const camp = C.createCamp(db), sim = createSim(db, { seed: 4 }), mode = C.beginTrip(db, camp, sim, { time: 'day' }), F = mode.field, p = sim.player; F.foes.length = 0; F.units.length = 0; F.morsels.length = 0; mode.raidIn = 1e9; sim.solids = []; sim.ground = null; mode.wilds.step = () => {}; mode.friends.step = () => {}; p.pos = [0, 0, -30]; p.yaw = 0; p.face = 0;
  const f = F.addFoe(kind, [0, 0, -30 + gap], { yaw: Math.PI, ...more }), w = { sim, mode, F, p, f, seen: [], run(s, input = {}) { for (let t = 0; t < s - 1e-9; t += STEP) { sim.step(STEP, { yaw: p.yaw, pitch: p.pitch, ...input }); w.seen.push(...sim.drainEvents().filter((e) => e.type === 'field')); } return w; } };
  return w;
};
/** Starts one move at once and nothing else. */
const only = (w, id) => { const f = w.f; f.def = { ...f.def, moves: f.def.moves.filter((m) => m.id === id || m.id === f.def.moves.find((q) => q.id === id).then).map((m) => (m.id === id ? { ...m, near: 0, far: 99, only: false, stage: 1, crowd: 0 } : m)), circles: 0, keeps: 0, range: 0, turns: 0 }; f.cds = { [id]: 0 }; f.pause = 0; f.speed = 0; return w; };
const until = (w, test, most = 6) => { let t = 0; while (!test() && t < most) { w.run(STEP); t += STEP; } return t; };

test('every foe has a body to wear, match-ups, and moves that can be read and answered', () => {
  const bodies = new Map(JSON.parse(readFileSync(`${ROOT}assets/beasts/list.json`, 'utf8')).map((b) => [b.id, b]));
  for (const f of movers) {
    assert.ok(bodies.has(f.body), f.id); const m = db.trip.matchups.foes[f.id]; assert.ok(m.weak.length && m.tough.length && !m.weak.some((x) => m.tough.includes(x)), f.id);
    assert.equal(new Set(f.moves.map((q) => q.id)).size, f.moves.length);
    for (const q of f.moves) {
      assert.ok(q.windup >= (f.big ? 0.7 : 0.45), `${f.id} ${q.id} comes too fast to see`); assert.ok(q.rest > 0.3 || q.then, `${f.id} ${q.id} leaves no opening`); if (q.then) assert.ok(f.moves.some((x) => x.id === q.then && (x.only || !x.only)), q.then);
      assert.ok(f.damage * (q.power ?? 1) < 30, `${f.id} ${q.id} hits too hard`);
    }
    if (f.big) { assert.ok(f.moves.length >= 6 && f.poise && f.leash && new Set(f.moves.map((q) => q.kind)).size >= 4, f.id); assert.ok(db.lands.lairs.some((l) => l.boss === f.id)); }
  }
});

test('whoever stands in the warning is hit, whoever stands beside it is not', () => {
  for (const def of movers) for (const m of def.moves) {
    if (['ring', 'burrow', 'roar', 'summon', 'lobs', 'beam'].includes(m.kind) || m.spot) continue;
    const w = only(out(def.id, m.behind ? 3.4 : Math.min(3, (m.reach || 6) - 0.5)), m.id); until(w, () => w.f.act); assert.equal(w.f.act?.id, m.id, `${def.id} ${m.id}`); const a = w.f.act, hp = w.p.rt.hp;
    until(w, () => a.phase === 'rest' || w.f.act !== a); w.run(0.1); assert.ok(w.p.rt.hp < hp, `${def.id} ${m.id} missed somebody who stood still`);
    const v = only(out(def.id, m.behind ? 3.4 : Math.min(3, (m.reach || 6) - 0.5)), m.id); until(v, () => v.f.act); const b = v.f.act, full = v.p.rt.hp; until(v, () => b.t < 0.1 || b.phase !== 'windup');
    for (let r = 0, k = 0; inReach(v.f, b, v.p.pos, v.p.radius + 0.1) && k < 400; k++) { const o = wayOut(v.f, b, v.p.pos); v.p.pos[0] += o[0] * 0.1; v.p.pos[2] += o[1] * 0.1; r += 0.1; }
    if (m.follow) continue; until(v, () => b.phase === 'rest' || v.f.act !== b); assert.equal(v.p.rt.hp, full, `${def.id} ${m.id} hit somebody outside its warning`);
  }
});

test('a wave along the ground is jumped over, and a dodge at the right moment shakes a big one', () => {
  const stay = only(out('giant', 5), 'wave'); until(stay, () => stay.f.act?.phase === 'rest'); assert.ok(stay.p.rt.hp < 100);
  const w = only(out('giant', 5), 'wave'); until(w, () => w.f.act?.phase === 'go' && 5 - w.f.act.r < 1.6); w.run(0.3, { jump: true }); until(w, () => w.f.act?.phase === 'rest'); assert.equal(w.p.rt.hp, 100);
  const d = only(out('giant', 3), 'slam'); until(d, () => d.f.act && d.f.act.t < 0.12); const poise = d.f.poise || 0; d.run(0.25, { dodge: true, strafe: 0.001 }); assert.equal(d.p.rt.hp, 100); assert.ok(d.seen.some((e) => e.what === 'dodged' && e.big) || !inReach(d.f, d.f.act, d.p.pos), 'dodged or out of it'); assert.ok((d.f.poise || 0) >= poise);
});

test('a big one goes down when it has been shaken enough, takes more then, and is wild below half its health', () => {
  const w = out('guardian', 6); w.run(0.1); const f = w.f; w.F.hurtFoe(f, 300, { smash: true }); assert.ok(f.down > 0); assert.equal(f.act, null); const hp = f.hp; w.F.hurtFoe(f, 10); assert.ok(Math.abs(hp - f.hp - 10 * M.big.down) < 1e-6);
  w.run(2); assert.equal(f.act, null, 'it lies there'); w.run(4); assert.ok(!(f.down > 0)); f.hp = f.max * 0.4; until(w, () => f.stage === 2, 8); assert.ok(w.seen.some((e) => e.what === 'enraged')); assert.equal(f.act?.id, 'roar');
  f.stun = 3; w.run(0.05); assert.equal(f.stun, 0, 'nothing holds it up for long');
});

test('the hide of a big one turns most of it away, until it rests after a blow, and a dodge leaves it open longer', () => {
  const w = only(out('guardian', 3), 'fist'), f = w.f, hurt = () => { const hp = f.hp; w.F.hurtFoe(f, 10); return hp - f.hp; };
  until(w, () => f.act?.phase === 'windup'); assert.ok(Math.abs(hurt() - 10 * M.big.hide) < 1e-6);
  until(w, () => f.act?.phase === 'windup' && f.act.t < 0.04); w.p.safe = 0.3; until(w, () => f.act?.phase === 'rest'); assert.ok(Math.abs(hurt() - 10 * M.big.open) < 1e-6);
  assert.ok(f.act.total > f.act.def.rest + 1, 'it missed whom it was after');
});

test('clouds on the same spot do not pile up, and hurt a big one that minds them little even less', () => {
  const w = out('giant', 6), at = w.f.pos.slice(); for (let i = 0; i < 5; i++) w.F.addPatch({ status: 'toxic', radius: 2.8, seconds: 7 }, at);
  assert.equal(w.sim.zones.length, 1); w.F.addPatch({ status: 'toxic', radius: 2.8, seconds: 7 }, [at[0] + 9, 0, at[2]]); assert.equal(w.sim.zones.length, 2);
  w.f.def = { ...w.f.def, moves: [] }; const hp = w.f.hp; w.run(7); assert.ok(hp - w.f.hp > 0 && hp - w.f.hp < 40, `${hp - w.f.hp}`);
});

test('friends stay at a big one until they are called back, and what it hits goes flying', () => {
  const stand = (order) => {
    const w = only(out('giant', 6), 'slam'), u = w.F.addUnit('ember', [0, 0, w.f.pos[2] - 2.2], {}); w.F.order = u.order = { id: order }; u.hp = u.max = 500; u.stun = 0; w.p.pos = [0, 0, -34];
    until(w, () => w.f.act?.phase === 'windup'); w.run(w.f.act.t + 0.02); const flew = !!u.toss, from = u.pos.slice(); w.run(M.big.toss.seconds + 0.1); return { hurt: u.hp < 500, flew, way: d2(from, u.pos) };
  };
  const stays = stand('free'); assert.ok(stays.hurt && stays.flew && stays.way > 2, JSON.stringify(stays)); assert.ok(!stand('gather').hurt, 'called back in time');
});

test('running into something solid hurts whoever charges', () => {
  const w = out('giant', 9); w.sim.solids = [{ at: [0, -26], r: 1, top: 4 }]; only(w, 'charge'); until(w, () => w.seen.some((e) => e.what === 'crashed'), 5); assert.ok(w.seen.some((e) => e.what === 'crashed')); assert.ok(w.f.poise > 100 || w.f.down > 0); assert.equal(w.p.rt.hp, 100);
});

test('pressing against a foe does not keep it from striking', () => {
  for (const [kind, move] of [['wolf', 'snap'], ['burrower', 'lash'], ['giant', 'slam']]) { const w = only(out(kind, 0.4), move); w.f.asleep = false; w.f.hunt = true; w.f.home = w.f.pos.slice(); let gap = 1; const t = until(w, () => { w.p.pos = [w.f.pos[0], 0, w.f.pos[2] - w.f.radius - w.p.radius + 0.1]; w.p.rt.hp = w.p.rt.maxHp; gap = d2(w.p.pos, w.f.pos) - w.f.radius - w.p.radius; return w.f.act; }, 8); assert.ok(gap < 0 && w.f.act, `${kind} does nothing for ${t.toFixed(1)} s`); }
});

test('an ooze falls apart into two, a burrower cannot be hit below, a chest waits until somebody is near', () => {
  const o = out('ooze', 8); o.F.hurtFoe(o.f, 999); o.run(0.05); assert.equal(o.F.foes.filter((f) => f.kind === 'oozelet').length, 2); for (const f of o.F.foes.slice()) o.F.hurtFoe(f, 999); o.run(0.05); assert.equal(o.F.foes.length, 0);
  const b = only(out('burrower', 8), 'under'); until(b, () => b.f.under); const hp = b.f.hp; b.F.hurtFoe(b.f, 50); assert.equal(b.f.hp, hp); until(b, () => b.f.act?.id === 'burst'); until(b, () => !b.f.under); assert.ok(d2(b.f.pos, b.p.pos) < 1.5, 'it came to where the player was'); b.F.hurtFoe(b.f, 50); assert.ok(b.f.hp < hp);
  const m = out('mimic', 9, { asleep: true }); m.run(1); assert.ok(m.f.asleep && !m.F.lookFor(3, 40)); m.run(1.6, { forward: 1 }); assert.ok(!m.f.asleep); m.F.hurtFoe(m.f, 999); assert.equal(m.F.finds.filter((x) => d2(x.pos, m.f.pos) < 3).length, M.foe.mimic.gives);
});

test('a web slows the player down, and a dodge tears it', () => {
  const w = only(out('spinner', 6), 'web'); until(w, () => w.F.web > 0); assert.ok(w.F.web > 0); const at = w.p.pos.slice(); w.run(0.5, { forward: -1 }); assert.ok(d2(at, w.p.pos) < 1.1); w.run(0.3, { dodge: true }); assert.equal(w.F.web, 0);
});

test('there is a lair within reach of the first gate in every land, with room around it, and its foe stays there', () => {
  for (const seed of [1, 2, 3, 4, 5, 6, 7, 8, 30, 77]) {
    const w = createWorld(db, seed), near = w.lairsNear(...w.first.at)[0], c = near && w.cell(near.i, near.j); assert.ok(near && d2([...near.at, 0].slice(0, 1).concat(0, near.at[1]), [w.first.at[0], 0, w.first.at[1]]) <= db.lands.lair.first[1], `seed ${seed}`); assert.equal(c.mark?.id, near.def.id, `seed ${seed}`);
    for (let k = 0; k < 24; k++) assert.ok(w.steepAt(c.at[0] + Math.sin(k) * 9, c.at[1] + Math.cos(k) * 9) < 0.6, 'flat enough to fight on');
  }
  for (const l of db.lands.lairs) { assert.ok(M.foe[l.boss].big); assert.ok(l.solids.every((s) => Math.hypot(...s.at) > 5), `${l.id} keeps its middle free`); } assert.ok(existsSync(`${ROOT}assets/nature/lairs.glb`));
});

test('a brute guards itself until it has struck, and its blow throws friends about unless they were called back', () => {
  const D = out('brute', 6).F.defOf('brute'); assert.ok(D.guard < 0.5 && !D.move && D.moves.every((m) => m.heavy && m.windup >= 1 && m.rest > 1), 'time to see it, and time to use it');
  const w = only(out('brute', 3), 'slam'), hurt = () => { const hp = w.f.hp; w.F.hurtFoe(w.f, 10); return hp - w.f.hp; };
  until(w, () => w.f.act?.phase === 'windup'); assert.ok(Math.abs(hurt() - 10 * D.guard) < 1e-6); until(w, () => w.f.act?.phase === 'rest'); assert.ok(hurt() > 10);
  const stand = (order) => { const v = only(out('brute', 7), 'slam'), u = v.F.addUnit('ember', [0, 0, v.f.pos[2] - 2], {}); v.F.order = u.order = { id: order }; u.hp = u.max = 500; v.p.pos = [0, 0, -36]; until(v, () => v.f.act?.phase === 'rest'); return [u.hp < 500, !!u.toss]; };
  assert.deepEqual(stand('free'), [true, true]); assert.deepEqual(stand('gather'), [false, false]);
  const d = only(out('brute', 3), 'slam'); until(d, () => d.f.act?.phase === 'windup' && d.f.act.t < 0.04); d.p.safe = 0.3; d.run(0.1); assert.ok(d.f.stun > 1.4 && d.F.openTo(d.f) > 1, 'a dodge opens it for longer');
});

test('nobody follows for ever: those who live here go home and mend, those who came hunting lose the trail', () => {
  const C_ = M.field.chase, w = out('spinner', 6); w.run(0.5); assert.ok(w.f.hunt); w.f.hp *= 0.5; const hp = w.f.hp, home = w.f.home.slice();
  w.p.pos = [0, 0, -30 - C_.far * 2]; w.run(C_.lose + 1); assert.ok(!w.f.hunt && w.seen.some((e) => e.what === 'gaveUp')); w.run(8); assert.ok(d2(w.f.pos, home) < 4 && w.f.hp > hp);
  const r = out('shard', 8, { hunt: true, raider: true }); r.run(1); assert.ok(r.f.hunt); r.p.pos = [0, 0, -30 - C_.trail - 15]; r.run(C_.lose + 0.6); assert.ok(r.f.leaves); r.run(9); assert.equal(r.F.foes.length, 0, 'gone');
  const near = out('shard', 8, { hunt: true, raider: true }); near.f.speed = 0; near.run(6); assert.ok(near.f.hunt, 'close by it stays on them');
});

test('a howler makes the small ones around it bold, and wolves go for whoever is alone', () => {
  const w = out('howler', 9), s = w.F.addFoe('shard', [2, 0, w.f.pos[2]]), far = w.F.addFoe('shard', [30, 0, w.f.pos[2]]); w.f.speed = 0; w.run(0.5); assert.ok(w.F.riled(s) && !w.F.riled(far)); w.F.hurtFoe(w.f, 9999); w.run(1); assert.ok(!w.F.riled(s));
  const v = out('wolf', 9), a = v.F.addUnit('stone', [0.8, 0, -29], {}), b = v.F.addUnit('stone', [7, 0, -28], {}); a.stun = b.stun = 9; v.run(0.4); assert.equal(v.f.target, b);
});

test('raids: standing still does not do, and leading beats only fighting', () => {
  const many = (style, stage) => { const st = db.trip.danger.stages[stage]; return [1, 2, 3, 4, 5, 6].map((seed) => skirmish(db, { who: st.raid, tough: st.tough, bite: st.bite, seed, style })).filter((x) => x.won).length; };
  assert.equal(many('idle', 0), 6, 'the first ones are easy'); assert.ok(many('idle', 2) <= 2); const s = many('silent', 2), c = many('careful', 2); assert.ok(c >= 4 && c > s + 2, `${c} against ${s}`);
});

test('friends do not beat a big one by themselves', () => {
  for (const l of db.lands.lairs) for (const seed of [1, 2]) { const x = fight(l.boss, { seed, friends: 2, species: ['emberMite', 'gnasherGrub'], style: 'idle' }); assert.ok(!x.won && x.left > 0.4, `${l.boss} ${seed}: ${Math.round(x.left * 100)}% left`); }
});

test('a careful player can beat each of the big ones', () => {
  for (const l of db.lands.lairs) { const all = [1, 2, 3, 4].map((seed) => fight(l.boss, { seed, level: 3 })); assert.ok(all.some((x) => x.won), `${l.boss}: ${all.map((x) => `${Math.round(x.left * 100)}% left after ${Math.round(x.seconds)} s`).join(', ')}`); }
});
