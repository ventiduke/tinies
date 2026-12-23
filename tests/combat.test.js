import test from 'node:test';
import assert from 'node:assert/strict';
import { loadDb } from './helpers.js';
import { createRng } from '../src/core/rng.js';
import { decode, playerCard } from '../src/core/decoder.js';
import {
  createRuntime, makeHit, statusHit, resolveHit, reactionCheck, applyStatus, activeStatuses,
  statusStrength, tickRuntime, speedMultiplier, dealDamage, removeStatus,
} from '../src/core/combat.js';

const db = loadDb();
const card = (id) => decode(db, db.species[id]);
const rt = (id) => createRuntime(db, card(id));
const never = { chance: () => false }; // an rng that never evades
const close = (a, b, eps = 1e-9) => Math.abs(a - b) <= eps;

/** Reaction that fires for a set of statuses on the target plus one hit, or null. */
function fires(statuses, hit) {
  const check = reactionCheck(db, statuses, hit);
  return check && check.reaction ? check.reaction.id : null;
}
const S = (id, strength = 1) => ({ id, strength });

// ---- Hits ---------------------------------------------------------------------------------

test('a hit carries damage, aspect and strength from the attacker card', () => {
  const moth = makeHit(db, card('sparkMoth'));
  assert.deepEqual(moth.aspect, db.effects.charged.anchor, 'aspect is the hit-status anchor');
  assert.ok(close(moth.strength, 0.6), 'strength = 0.6 x intensity');
  const pebble = makeHit(db, card('pebbleback'), { kind: 'impact', damageScale: 0.5 });
  assert.deepEqual(pebble.aspect, card('pebbleback').composition, 'no status: aspect is the composition');
  assert.ok(close(pebble.strength, 0.6 * 1.8));
  assert.ok(close(pebble.damage, card('pebbleback').stats.damage * 0.5), 'thrown impact scales with charge');
  const big = makeHit(db, { ...card('pebbleback'), intensity: 4 });
  assert.equal(big.strength, 1.5, 'hit strength is capped');
});

test('type multiplier and shield-then-health', () => {
  const target = rt('pebbleback');
  const startShield = target.shield, startHp = target.hp;
  assert.ok(startShield > 0, 'Shell gives a shield');
  const hit = makeHit(db, card('gnasherGrub'));
  const res = resolveHit(db, target, hit, never);
  assert.ok(res.mult > 1.1, `Soul-heavy grubs hit stone harder (x${res.mult.toFixed(2)})`);
  assert.ok(res.absorbed > 0 && target.shield < startShield);
  assert.equal(target.hp, startHp, 'shield absorbed it all');
  dealDamage(target, 1000);
  assert.ok(target.dead && target.hp === 0);
});

test('Stone body takes 30% less from melee, not from ranged', () => {
  const base = { ...makeHit(db, card('gloomwisp')), statusIds: [], damage: 10, attackerComp: null };
  const a = rt('pebbleback'), b = rt('pebbleback');
  a.shield = b.shield = 0;
  resolveHit(db, a, { ...base, kind: 'melee' }, never);
  resolveHit(db, b, { ...base, kind: 'ranged' }, never);
  assert.ok(close(a.maxHp - a.hp, 7));
  assert.ok(close(b.maxHp - b.hp, 10));
});

test('evasion uses the target Null share, and held targets cannot dodge', () => {
  const rng = createRng(5);
  let dodged = 0;
  const n = 4000;
  for (let i = 0; i < n; i++) {
    const t = rt('gloomwisp'); // Null .50 -> 20% evasion
    if (resolveHit(db, t, makeHit(db, card('emberMite')), rng).evaded) dodged++;
  }
  assert.ok(Math.abs(dodged / n - 0.2) < 0.03, `evasion rate ${dodged / n}`);
  const stunned = rt('gloomwisp');
  stunned.stun = 1;
  assert.equal(resolveHit(db, stunned, makeHit(db, card('emberMite')), { chance: () => true }).evaded, false);
});

// ---- Statuses -----------------------------------------------------------------------------

test('status gain is +0.4 x (1 - resistance), capped at 1, and refreshes duration', () => {
  const t = rt('bristleback'); // Null .10 -> 5% resistance
  const hit = makeHit(db, card('puddleSlug'));
  resolveHit(db, t, hit, never);
  assert.ok(close(statusStrength(t, 'wet'), 0.4 * 0.95));
  tickRuntime(db, t, 3);
  assert.ok(close(t.statuses.wet.time, 3));
  resolveHit(db, t, hit, never);
  assert.ok(close(statusStrength(t, 'wet'), 0.8 * 0.95));
  assert.ok(close(t.statuses.wet.time, 6), 'duration refreshed');
  resolveHit(db, t, hit, never);
  resolveHit(db, t, hit, never);
  assert.equal(statusStrength(t, 'wet'), 1);
  tickRuntime(db, t, 6.01);
  assert.equal(statusStrength(t, 'wet'), 0, 'expired');
});

test('innate statuses are permanent at strength 1 and cannot be applied again', () => {
  const mite = rt('emberMite');
  assert.deepEqual(activeStatuses(mite), [{ id: 'burning', strength: 1, innate: true }]);
  assert.equal(applyStatus(db, mite, 'burning', 0.4), null, 'immune to catching fire');
  const hpBefore = mite.hp;
  tickRuntime(db, mite, 10);
  assert.equal(mite.hp, hpBefore, 'its own nature does not hurt it');
  assert.equal(statusStrength(mite, 'burning'), 1, 'never expires');
  removeStatus(db, mite, 'burning');
  assert.equal(statusStrength(mite, 'burning'), 0, 'doused for a while');
  tickRuntime(db, mite, db.tuning.combat.innateSuppressSeconds + 0.1);
  assert.equal(statusStrength(mite, 'burning'), 1, 'and it comes back');
});

test('Burning and Toxic deal damage over time; Wet slows; Flammable fur burns twice as long', () => {
  const t = rt('bristleback');
  applyStatus(db, t, 'burning', 1, { full: true });
  assert.ok(close(t.statuses.burning.time, 12), 'flammable fur doubles Burning duration');
  const hp = t.hp;
  tickRuntime(db, t, 1);
  assert.ok(close(hp - t.hp, db.effects.burning.params.dps));
  applyStatus(db, t, 'wet', 1, { full: true });
  assert.ok(close(speedMultiplier(db, t), 0.85));
  const slug = rt('puddleSlug');
  assert.equal(speedMultiplier(db, slug), 1, 'innately wet creatures are not slowed by it');
});

test('Frozen builds up, holds the target for 2 s at full strength, then thaws to half', () => {
  const t = rt('bristleback');
  const hit = makeHit(db, card('frostSnail'));
  let froze = false;
  for (let i = 0; i < 3 && !froze; i++) froze = resolveHit(db, t, hit, never).froze;
  assert.ok(froze, 'three hits freeze it solid');
  assert.equal(speedMultiplier(db, t), 0);
  tickRuntime(db, t, 2.01);
  assert.ok(speedMultiplier(db, t) > 0);
  assert.equal(statusStrength(t, 'frozen'), 0.5);
});

test('Oiled things catch fire easily', () => {
  const dry = rt('bristleback'), oiled = rt('bristleback');
  applyStatus(db, oiled, 'oiled', 1, { full: true });
  const a = applyStatus(db, dry, 'burning', 0.2), b = applyStatus(db, oiled, 'burning', 0.2);
  assert.ok(close(b.strength, a.strength * 2));
});

// ---- Reactions ----------------------------------------------------------------------------

test('the five listed combos fire from the math alone', () => {
  const hit = (id, opts) => makeHit(db, card(id), opts);
  assert.equal(fires([S('wet')], hit('sparkMoth')), 'shockChain', 'Charged hit on Wet');
  assert.equal(fires([S('wet')], hit('emberMite')), 'steam', 'Burning hit on Wet');
  assert.equal(fires([S('oiled')], hit('emberMite')), 'explosion', 'Burning hit on Oiled');
  assert.equal(fires([S('frozen')], hit('pebbleback', { kind: 'impact' })), 'shatter', 'heavy hit on Frozen');
  assert.equal(fires([S('toxic')], hit('emberMite')), 'toxicCloud', 'Burning hit on Toxic');
});

test('the combos hold across realistic unequal strengths', () => {
  const cases = [
    ['shockChain', 'wet', 'sparkMoth', [0.8, 0.9, 1.0]],
    ['steam', 'wet', 'emberMite', [0.5, 0.6, 0.8, 1.0]],
    ['explosion', 'oiled', 'emberMite', [0.8, 0.9, 1.0]],
    ['shatter', 'frozen', 'pebbleback', [0.8, 0.9, 1.0]],
    ['toxicCloud', 'toxic', 'emberMite', [0.7, 0.8, 1.0]],
  ];
  for (const [reaction, status, attacker, strengths] of cases) {
    for (const s of strengths) {
      for (const charge of [0.5, 1.0]) { // a thrown impact changes damage, not hit strength
        const h = makeHit(db, card(attacker), { damageScale: charge });
        assert.equal(fires([S(status, s)], h), reaction, `${attacker} on ${status} ${s}`);
      }
    }
  }
});

test('listed non-combos do not fire', () => {
  const hit = (id) => makeHit(db, card(id));
  // Any single status alone, at any strength, hit by its own kind or by a zone of itself.
  for (const e of db.statusEffects) {
    for (const s of [0.2, 0.4, 0.7, 1.0]) {
      for (const hs of [0.2, 0.6, 1.0, 1.5]) {
        assert.equal(fires([S(e.id, s)], statusHit(db, e.id, hs)), null, `${e.id} alone (${s}, ${hs})`);
      }
    }
  }
  for (const s of [0.4, 0.7, 1.0]) {
    assert.equal(fires([S('wet', s)], hit('pebbleback')), null, `Wet ${s} + heavy hit`);
    assert.equal(fires([S('frozen', s)], hit('puddleSlug')), null, `Frozen ${s} + Wet hit`);
    assert.equal(fires([S('frozen', s)], hit('sparkMoth')), null, `Frozen ${s} + Charged hit`);
  }
  assert.equal(reactionCheck(db, [], hit('emberMite')), null, 'a target with no statuses never reacts');
});

test('weak statuses do not react: reactions need enough total intensity', () => {
  assert.equal(fires([S('wet', 0.4)], makeHit(db, card('sparkMoth'))), null, 'one slug spit is not enough to chain');
  assert.equal(fires([S('frozen', 0.4)], makeHit(db, card('pebbleback'))), null, 'lightly chilled does not shatter');
});

test('resolveHit: a Spark Moth zapping a Puddler fires Shock chain, with cooldown', () => {
  const puddler = rt('puddler');
  const res = resolveHit(db, puddler, makeHit(db, card('sparkMoth')), never);
  assert.equal(res.reaction?.id, 'shockChain');
  assert.ok(res.reactionPoint.intensity >= 1.2);
  assert.equal(statusStrength(puddler, 'wet'), 0, 'the jolt uses up the Wet');
  const again = resolveHit(db, puddler, makeHit(db, card('sparkMoth')), never);
  assert.equal(again.reaction, null, 'reaction cooldown');
  tickRuntime(db, puddler, db.tuning.combat.innateSuppressSeconds + 0.01);
  assert.equal(resolveHit(db, puddler, makeHit(db, card('sparkMoth')), never).reaction?.id, 'shockChain', 'a Puddler is soon wet again');
});

test('resolveHit: Steam removes Burning and Wet; an innate Wet is suppressed, then returns', () => {
  const puddler = rt('puddler');
  const res = resolveHit(db, puddler, makeHit(db, card('emberMite')), never);
  assert.equal(res.reaction?.id, 'steam');
  assert.equal(statusStrength(puddler, 'wet'), 0);
  assert.equal(statusStrength(puddler, 'burning'), 0, 'the hit\'s own Burning is consumed');
  tickRuntime(db, puddler, db.tuning.combat.innateSuppressSeconds + 0.1);
  assert.equal(statusStrength(puddler, 'wet'), 1);
});

test('resolveHit: Explosion on an Oiled target, Shatter on a frozen-solid one', () => {
  const beetle = rt('slickBeetle');
  assert.equal(resolveHit(db, beetle, makeHit(db, card('emberMite')), never).reaction?.id, 'explosion');
  assert.equal(statusStrength(beetle, 'oiled'), 0);

  const brute = rt('bristleback');
  const snail = makeHit(db, card('frostSnail'));
  for (let i = 0; i < 3; i++) resolveHit(db, brute, snail, never);
  assert.equal(statusStrength(brute, 'frozen'), 1);
  const res = resolveHit(db, brute, makeHit(db, card('pebbleback'), { kind: 'impact', damageScale: 1 }), never);
  assert.equal(res.reaction?.id, 'shatter');
  assert.equal(statusStrength(brute, 'frozen'), 0);
  assert.ok(brute.frozenLock === 0, 'shattering frees it');
});

test('a burning creature stepping in a puddle makes Steam (zones are hits too)', () => {
  const mite = rt('emberMite');
  const res = resolveHit(db, mite, statusHit(db, 'wet', 1), never);
  assert.equal(res.reaction?.id, 'steam');
  assert.equal(statusStrength(mite, 'burning'), 0, 'doused');
});

test('the player takes statuses and joins reactions like any creature', () => {
  const you = createRuntime(db, playerCard(db));
  assert.equal(you.hp, 100);
  applyStatus(db, you, 'wet', 1, { full: true });
  const res = resolveHit(db, you, makeHit(db, card('sparkMoth')), never);
  assert.equal(res.reaction?.id, 'shockChain');
});
