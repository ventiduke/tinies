// Two ways to play with the creatures of the main game against waves of foes.
//
//   One card     one creature is drawn at a time. It warms up while it is held, which makes its
//                entrance stronger; drawing again gives the next one, cold. Only two can be out.
//   Stop and go  time stands still while the player plans. Each foe has already decided what it
//                will do and shows it. Then a few seconds play out by themselves.

import { hand, stow, pile, removeItem, itemWeight } from '../sack.js';
import { heal, createRuntime } from '../combat.js';

const d2 = (a, b) => Math.hypot(a[0] - b[0], a[2] - b[2]);
const mix = (a, b, k) => a + (b - a) * k;

/** A wave of ordinary foes, in an arc in front of the player's start. */
function sendWave(sim, mode, distance) {
  const { waves, place, foeHealth = 1 } = mode.def, list = waves[mode.wave];
  const face = Math.atan2(place.center[0] - sim.player.pos[0], place.center[1] - sim.player.pos[2]);
  list.forEach((id, i) => { const a = face + (i - (list.length - 1) / 2) * 0.65, foe = sim.spawn(id, { faction: 'wild', pos: [sim.player.pos[0] + Math.sin(a) * distance, 0, sim.player.pos[2] + Math.cos(a) * distance] }); foe.rt.maxHp *= foeHealth; foe.rt.hp = foe.rt.maxHp; });
  mode.wave += 1;
  sim.emit({ type: 'field', what: 'wave', n: mode.wave, of: waves.length });
}
const foesLeft = (sim) => sim.agents.filter((a) => a.faction === 'wild' && !a.rt.dead).length;
/** A fresh, shuffled pack: every kind that was picked, `copies` times. */
function deal(sim, mode) {
  sim.clearSack();
  const sack = sim.sack; sack.free = true; sack.fuel = 99;
  const ids = mode.picks[0].flatMap((id) => Array(mode.def.copies).fill(id));
  for (let i = ids.length - 1; i > 0; i--) { const j = sim.rng.int(0, i); [ids[i], ids[j]] = [ids[j], ids[i]]; }
  for (const id of ids) sim.pack(id);
}

export function createOneCard(sim, mode) {
  const def = mode.def; let rest = 1.5;
  mode.wave = 0; mode.redrawCd = 0;
  const own = () => sim.agents.filter((a) => a.faction === 'player' && !a.rt.dead);
  const fresh = () => { for (const a of own()) a.state = 'scooped'; deal(sim, mode); Object.assign(sim.sack, { handSize: 1, drawSeconds: def.draw }); };
  fresh();
  mode.warmth = () => { const it = hand(sim.db, sim.sack)[0]; return it ? it.heat || 0 : 0; };
  mode.act = {
    redraw() {
      const s = sim.sack;
      if (mode.redrawCd > 0 || !hand(sim.db, s)[0] || !pile(s).length) return false;
      s.hand[0].heat = 0; stow(sim.db, s, 0); s.draw = { slot: 0, left: 0.4, total: 0.4 }; mode.redrawCd = def.redraw;
      sim.emit({ type: 'field', what: 'redraw' });
      return true;
    },
    throw(charge) {
      const it = hand(sim.db, sim.sack)[0]; if (!it) return null;
      it.warm = mix(def.warmFrom, def.warmTo, it.heat || 0);
      const heat = it.heat || 0, a = sim.deployOne(0, charge);
      if (!a) return null;
      a.heat = heat; it.heat = 0;
      const out = own().filter((o) => o !== a && !o.homing);
      if (out.length >= def.out) { const first = out.reduce((x, o) => ((o.out ?? 0) > (x.out ?? 0) ? o : x)); first.homing = true; first.homeTime = 0; if (first.out == null) first.out = 0; }
      return a;
    },
    attack: () => sim.playerAttack(),
  };
  return {
    step(dt) {
      sim.stepWorld(dt);
      sim.sack.fuel = 99; mode.redrawCd = Math.max(0, mode.redrawCd - dt);
      const it = hand(sim.db, sim.sack)[0]; if (it) it.heat = Math.min(1, (it.heat || 0) + dt / def.warmSeconds);
      if (!foesLeft(sim)) {
        if (mode.wave >= def.waves.length) mode.finish(true);
        else if ((rest -= dt) <= 0) { rest = def.rest; if (mode.wave) fresh(); sendWave(sim, mode, 13); }
      }
      mode.goal = { done: mode.wave - (foesLeft(sim) ? 1 : 0), all: def.waves.length, what: 'waves' };
    },
  };
}

export function createRounds(sim, mode) {
  const def = mode.def, R = mode.rounds = { phase: 'rest', t: 1, round: 0, breath: def.breath, hand: [], deck: [], discard: [], plan: [], intents: [], origin: null, out: [], tired: [] };
  mode.wave = 0;
  deal(sim, mode); R.deck = sim.sack.items.slice(); sim.clearSack(); sim.sack.free = true;
  const cost = mode.cost = (item) => (itemWeight(item) >= def.heavy ? 2 : 1);
  const left = () => R.breath - R.plan.reduce((n, x) => n + cost(x.item), 0);
  mode.breathLeft = left;

  /** What each foe will do next round, decided now and shown. */
  function decide() {
    const p = sim.player.pos;
    R.intents = sim.agents.filter((a) => a.faction === 'wild' && !a.rt.dead).map((a) => {
      const move = a.card.move, d = d2(a.pos, p) - a.radius, held = a.rt.stun > 0.4 || a.rt.frozenLock > 0;
      const l = d2(a.pos, p) || 1, dir = [(p[0] - a.pos[0]) / l, (p[2] - a.pos[2]) / l];
      const reach = move.kind === 'dash' ? move.distance : move.kind === 'burst' ? move.radius : move.range;
      const what = held ? 'dazed' : d <= reach + (move.kind === 'dash' ? 0.5 : 0) ? 'move' : 'come';
      return { id: a.id, what, name: move.name, kind: move.kind, damage: Math.round(a.card.stats.damage * move.power), at: p.slice(), dir, radius: move.radius || a.radius + (move.width || 0), length: move.distance || 0 };
    });
  }
  function plan() {
    for (const a of sim.agents) if (a.faction === 'player' && !a.rt.dead) { a.state = 'scooped'; a.move = null; heal(sim.db, a.rt, a.rt.maxHp * def.mend); if (a.item) { a.item.rt = a.rt; R.discard.push(a.item); } }
    sim.agents = sim.agents.filter((a) => a.state === 'active' && !a.rt.dead);
    R.discard.push(...R.hand); R.hand = []; R.plan = [];
    // Whoever fell sits out a while and comes back with some of its health, so the pack never runs dry.
    for (const item of R.out) if (item.rt.dead) R.tired.push({ item, until: R.round + def.tired });
    R.out = [];
    for (const x of R.tired.filter((q) => q.until <= R.round)) { x.item.rt = createRuntime(sim.db, x.item.card); x.item.rt.hp = x.item.rt.maxHp * def.revive; R.discard.push(x.item); }
    R.tired = R.tired.filter((q) => q.until > R.round);
    while (R.hand.length < def.hand && R.deck.length + R.discard.length) {
      if (!R.deck.length) { R.deck = R.discard; R.discard = []; for (let i = R.deck.length - 1; i > 0; i--) { const j = sim.rng.int(0, i); [R.deck[i], R.deck[j]] = [R.deck[j], R.deck[i]]; } }
      R.hand.push(R.deck.pop());
    }
    R.phase = 'plan'; R.round += 1; R.origin = sim.player.pos.slice(); decide();
    sim.emit({ type: 'field', what: 'plan', round: R.round });
  }
  mode.act = {
    /** Put a card from the hand on the ground where the ring is. */
    place(slot, charge = 0.75) {
      const item = R.hand[slot]; if (R.phase !== 'plan' || !item || cost(item) > left()) return false;
      const at = sim.throwLanding(charge), p = sim.player.pos, l = d2(at, p); if (l > def.range) { at[0] = p[0] + ((at[0] - p[0]) / l) * def.range; at[2] = p[2] + ((at[2] - p[2]) / l) * def.range; }
      R.hand.splice(slot, 1); R.plan.push({ item, at });
      sim.emit({ type: 'field', what: 'placed', n: R.plan.length });
      return true;
    },
    undo() { const last = R.plan.pop(); if (!last || R.phase !== 'plan') return false; R.hand.push(last.item); return true; },
    go() {
      if (R.phase !== 'plan') return false;
      R.phase = 'act'; R.t = 0; R.sent = 0; R.acted = 0;
      for (const a of sim.agents) if (a.faction === 'wild') { a.moveCd = 99; a.driveTimer = 0; }
      sim.emit({ type: 'field', what: 'go', round: R.round });
      return true;
    },
  };

  return {
    /** While planning, the player may take a few steps and nothing else moves. */
    input(input) { return R.phase === 'act' ? { ...input, forward: 0, strafe: 0, jump: false } : input; },
    step(dt) {
      mode.goal = { done: mode.wave - (foesLeft(sim) ? 1 : 0), all: def.waves.length, what: 'waves' };
      const p = sim.player;
      if (R.phase === 'plan') {
        const d = d2(p.pos, R.origin); if (d > def.walk) { p.pos[0] = R.origin[0] + ((p.pos[0] - R.origin[0]) / d) * def.walk; p.pos[2] = R.origin[2] + ((p.pos[2] - R.origin[2]) / d) * def.walk; }
        for (const x of sim.pending) x.at += dt;
        return;
      }
      if (R.phase === 'rest') { sim.stepWorld(dt); if ((R.t -= dt) <= 0) { if (mode.wave >= def.waves.length) { mode.finish(true); return; } sendWave(sim, mode, 9.5); plan(); } return; }
      R.t += dt;
      while (R.sent < R.plan.length && R.t >= def.first + R.sent * def.beat) { const x = R.plan[R.sent++], a = sim.tossTo(x.item, x.at, def.air); if (a) { a.item = x.item; R.out.push(x.item); } else R.discard.push(x.item); }
      while (R.acted < R.intents.length && R.t >= def.foeAt + R.acted * def.foeGap) {
        const it = R.intents[R.acted++], a = sim.byId(it.id);
        if (a && !a.rt.dead && it.what === 'move') sim.beginMove(a, it.kind === 'latch' ? p : { pos: it.at.slice() }); // at the spot it chose, wherever the player is now
      }
      const hp = p.rt.hp; sim.stepWorld(dt);
      if (p.rt.hp < hp && p.rt.hp > 0) p.rt.hp += (hp - p.rt.hp) * def.guard; // the player stands still, so they are hurt less
      const busy = sim.pending.length || sim.agents.some((a) => a.move || a.state === 'thrown'), end = def.act + Math.max(0, R.intents.length - 2) * def.foeGap;
      if (!foesLeft(sim) && !sim.pending.length) { back(); R.phase = 'rest'; R.t = 1.6; R.plan = []; R.intents = []; if (mode.wave < def.waves.length) heal(sim.db, p.rt, p.rt.maxHp * 0.3); } else if (R.t >= end && (!busy || R.t > end + 3)) plan();
    },
  };
  function back() { for (const a of sim.agents) if (a.faction === 'player' && a.item && !a.rt.dead) { a.state = 'scooped'; a.item.rt = a.rt; R.discard.push(a.item); } sim.agents = sim.agents.filter((a) => a.state === 'active'); R.discard.push(...R.hand); R.hand = []; }
}
