import test from 'node:test';
import assert from 'node:assert/strict';
import { loadDb } from './helpers.js';
import { createRng } from '../src/core/rng.js';
import { FUND_INDEX } from '../src/core/vec.js';
import { baseVariant, effectiveVector, constraintsFor, decode, typeMultiplier, affinity, BEATEN_BY } from '../src/core/decoder.js';
import {
  evolve, materialExposure, creatureExposure, harmOf, survivalChance, drawMagnitude, biasDirection, describeChanges,
} from '../src/core/evolution.js';
import { createSim } from '../src/core/sim.js';
import { createJournal } from '../src/core/journal.js';
import {
  createHome, stored, cardOf, plant, packCreature, beginRun, finishRun, serialize, deserialize,
  exposeCrop, keepStrain, discardStrain, exposureCost, maxExposure,
} from '../src/core/home.js';

const PURE = { N: [1, 0, 0, 0], L: [0, 1, 0, 0], M: [0, 0, 1, 0], S: [0, 0, 0, 1] };
const near = (a, b, eps = 1e-9) => Math.abs(a - b) <= eps;

test('10,000 seeded draws: body plans and innate traits never change, constraints always hold, shift sizes match', () => {
  const db = loadDb();
  const E = db.tuning.evolution;
  const rng = createRng(20260);
  const speciesSnapshot = JSON.stringify(db.speciesList);
  const materials = db.materialList.map((m) => materialExposure(db, m.id));
  const strains = db.speciesList.map((s) => ({ species: s, variant: baseVariant(s) }));
  const counts = { small: 0, medium: 0, large: 0 };
  let shifted = 0, lost = 0;

  for (let i = 0; i < 10000; i++) {
    const strain = strains[i % strains.length];
    const { species, variant: parent } = strain;
    const exposure = rng.chance(0.8)
      ? rng.pick(materials)
      : (() => { const o = rng.pick(strains); return creatureExposure(decode(db, o.species, o.variant), o.species.id); })();
    const intensity = rng.pick([0.5, 1, 1.5, 2]);
    const parentBefore = JSON.stringify(parent);
    const parentCard = decode(db, species, parent);
    const r = evolve(db, rng, species, parent, exposure, intensity);

    assert.equal(JSON.stringify(parent), parentBefore, 'evolving never changes the parent strain');
    assert.ok(near(r.chance, survivalChance(db, r.harm, intensity)));
    assert.equal(r.harmful, r.harm > 1);
    assert.ok(r.survivors >= 0 && r.survivors <= 10);
    if (r.survivors === 0) { lost++; assert.equal(r.child, null); assert.equal(r.shift, null); continue; }
    shifted++;

    // Shift sizes: the bucket's own range, scaled by the square root of the exposure intensity.
    const size = E.sizes.find((s) => s.id === r.shift.size);
    counts[size.id]++;
    const unscaled = r.shift.magnitude / Math.sqrt(intensity);
    assert.ok(unscaled >= size.min - 1e-9 && unscaled <= size.max + 1e-9, `${size.id} magnitude ${unscaled}`);

    // The child: same species, one generation on, at most two acquired traits, none ever lost.
    const child = r.child;
    assert.equal(child.speciesId, species.id);
    assert.equal(child.generation, parent.generation + 1);
    assert.ok(child.acquired.length <= E.maxAcquired);
    for (const a of parent.acquired) assert.ok(child.acquired.includes(a), 'acquired traits stay');
    assert.ok(child.name.endsWith(species.name) && child.name !== species.name);

    // Body plan and innate traits come from the species alone.
    const card = decode(db, species, child);
    assert.deepEqual(card.body, parentCard.body);
    assert.deepEqual(card.innateTraits, species.traits);
    assert.deepEqual(card.permanentStatuses, parentCard.permanentStatuses);
    assert.equal(card.speciesName, species.name);

    // Constraints: shares add up to one and sit inside every innate floor and ceiling.
    const { composition: c, intensity: I } = effectiveVector(db, species, child);
    const { min, max } = constraintsFor(db, species);
    assert.ok(near(c[0] + c[1] + c[2] + c[3], 1, 1e-9));
    for (let k = 0; k < 4; k++) assert.ok(c[k] >= min[k] - 1e-9 && c[k] <= max[k] + 1e-9, `${species.id} share ${k} = ${c[k]}`);
    assert.ok(I > 0 && Number.isFinite(I));
    // The stored offset is the clamped result: nothing the clamp removed lingers in it.
    const base = species.composition.map((x) => x * species.intensity);
    for (let k = 0; k < 4; k++) assert.ok(near(base[k] + child.offset[k], c[k] * I, 1e-9));

    // Breed on from the child most of the time, so later draws start far from the species base.
    strain.variant = rng.chance(0.03) ? baseVariant(species) : child;
  }

  assert.equal(JSON.stringify(db.speciesList), speciesSnapshot, 'species data is never written to');
  assert.ok(shifted > 5000 && lost > 100, `shifted ${shifted}, lost ${lost}`);
  for (const s of E.sizes) {
    const share = counts[s.id] / shifted;
    assert.ok(Math.abs(share - s.chance) < 0.015, `${s.id}: ${share.toFixed(3)} of draws, configured ${s.chance}`);
  }
});

test('shift magnitudes are heavy-tailed and scale with the square root of intensity', () => {
  const db = loadDb();
  const rng = createRng(5);
  const counts = { small: 0, medium: 0, large: 0 };
  let total = 0;
  for (let i = 0; i < 10000; i++) {
    const { size, magnitude } = drawMagnitude(db, rng, 1);
    counts[size]++; total += magnitude;
    assert.ok(magnitude >= 0.03 && magnitude <= 0.40);
  }
  assert.ok(Math.abs(counts.small / 10000 - 0.80) < 0.015);
  assert.ok(Math.abs(counts.medium / 10000 - 0.17) < 0.015);
  assert.ok(Math.abs(counts.large / 10000 - 0.03) < 0.006);
  // Expected mean: .8 x .055 + .17 x .14 + .03 x .30 = .0768
  assert.ok(Math.abs(total / 10000 - 0.0768) < 0.003);
  const a = drawMagnitude(db, createRng(9), 1), b = drawMagnitude(db, createRng(9), 2);
  assert.ok(near(b.magnitude, a.magnitude * Math.SQRT2, 1e-12));
});

test('survival follows clamp(1.1 - 0.5 x harm x intensity, 0.02, 0.95)', () => {
  const db = loadDb();
  assert.ok(near(survivalChance(db, 1, 1), 0.6));
  assert.ok(near(survivalChance(db, 0.5, 0.5), 0.95)); // 0.975, clamped
  assert.ok(near(survivalChance(db, 2, 2), 0.02)); // -0.9, clamped
  assert.ok(near(survivalChance(db, 1.2, 1.5), 0.2));

  // Individuals survive at that rate.
  const species = db.species.sparkMoth, parent = baseVariant(species), dust = materialExposure(db, 'stoneDust');
  const rng = createRng(77);
  let survivors = 0, crops = 2000, chance = 0;
  for (let i = 0; i < crops; i++) { const r = evolve(db, rng, species, parent, dust, 1); survivors += r.survivors; chance = r.chance; }
  assert.ok(Math.abs(survivors / (crops * 10) - chance) < 0.02, `${survivors / (crops * 10)} vs ${chance}`);

  // A strong harmful exposure usually kills the whole crop, and then there is no new strain.
  let lost = 0;
  for (let i = 0; i < 200; i++) { const r = evolve(db, rng, species, parent, dust, 2); if (!r.child) { lost++; assert.equal(r.survivors, 0); } }
  assert.ok(lost > 120, `${lost} of 200 crops lost at double strength`);
});

test('harm is the exposure\'s type multiplier against the strain, with innate modifiers', () => {
  const db = loadDb();
  const moth = db.species.sparkMoth, dust = materialExposure(db, 'stoneDust');
  const comp = effectiveVector(db, moth, baseVariant(moth)).composition;
  assert.ok(near(harmOf(db, moth, baseVariant(moth), dust), typeMultiplier(db, dust.composition, comp)));
  assert.ok(harmOf(db, moth, baseVariant(moth), dust) > 1, 'Matter harms a Light creature');

  // A creature that is always burning is at home in ash.
  const mite = db.species.emberMite, ash = materialExposure(db, 'ash');
  const mcomp = effectiveVector(db, mite, baseVariant(mite)).composition;
  assert.ok(near(harmOf(db, mite, baseVariant(mite), ash), typeMultiplier(db, ash.composition, mcomp) * db.tuning.evolution.innateLikeHarmMult));

  // A trait can make one kind of exposure worse (flammable fur and anything burning-like).
  const furry = db.speciesList.find((s) => s.traits.includes('flammableFur'));
  const fcomp = effectiveVector(db, furry, baseVariant(furry)).composition;
  assert.ok(near(harmOf(db, furry, baseVariant(furry), ash), typeMultiplier(db, ash.composition, fcomp) * db.traits.flammableFur.harmFrom.burning));
  assert.ok(near(harmOf(db, furry, baseVariant(furry), dust), typeMultiplier(db, dust.composition, fcomp)));
});

test('a harmful exposure pushes toward what beats it; a benign one pulls toward itself', () => {
  const db = loadDb();
  db.tuning.evolution.randomWeight = 0; // bias only
  db.tuning.evolution.survivalMin = 1; db.tuning.evolution.survivalMax = 1; // everyone lives
  const moth = db.species.sparkMoth, parent = baseVariant(moth);
  const before = effectiveVector(db, moth, parent).composition;

  const dust = materialExposure(db, 'stoneDust');
  assert.equal(BEATEN_BY.M, 'S');
  assert.equal(biasDirection(before, dust, true).toward, 'S');
  const harmed = evolve(db, createRng(1), moth, parent, dust, 1);
  const hc = effectiveVector(db, moth, harmed.child).composition;
  assert.ok(hc[FUND_INDEX.S] > before[FUND_INDEX.S], 'more Soul, which beats Matter');
  assert.equal(harmed.gained, 'S');
  assert.equal(harmed.child.name, 'Wild Spark Moth');
  // With no random part and no clamping, the composition moves exactly the drawn magnitude.
  const moved = Math.hypot(...hc.map((x, i) => x - before[i]));
  assert.ok(near(moved, harmed.shift.magnitude, 1e-9));

  const moss = materialExposure(db, 'shadeMoss');
  assert.ok(harmOf(db, moth, parent, moss) <= 1);
  const calm = evolve(db, createRng(1), moth, parent, moss, 1);
  const cc = effectiveVector(db, moth, calm.child).composition;
  const distBefore = Math.hypot(...before.map((x, i) => x - moss.composition[i]));
  const distAfter = Math.hypot(...cc.map((x, i) => x - moss.composition[i]));
  assert.ok(distAfter < distBefore, 'closer to the moss');
  assert.equal(calm.gained, 'N');
  assert.equal(calm.child.name, 'Hollow Spark Moth');
  assert.equal(calm.shift.toward, null);
});

test('intensity drifts by 5 percent, or 15 percent on a large draw', () => {
  const db = loadDb();
  db.tuning.evolution.survivalMin = 1; db.tuning.evolution.survivalMax = 1;
  const slug = db.species.puddleSlug, parent = baseVariant(slug), resin = materialExposure(db, 'glowResin');
  const rng = createRng(31);
  let sawLarge = 0, widest = 0;
  for (let i = 0; i < 3000; i++) {
    const r = evolve(db, rng, slug, parent, resin, 1);
    const drift = effectiveVector(db, slug, r.child).intensity / slug.intensity - 1;
    if (r.shift.size === 'large') { sawLarge++; assert.ok(Math.abs(drift) <= 0.15 + 1e-9); widest = Math.max(widest, Math.abs(drift)); }
    else assert.ok(Math.abs(drift) <= 0.05 + 1e-9, `${r.shift.size} drift ${drift}`);
  }
  assert.ok(sawLarge > 40 && widest > 0.05, 'large draws move intensity further');
});

test('pockets: crossing into an effect\'s region gives an acquired trait, kept for good, two at most', () => {
  const db = loadDb();
  const E = db.tuning.evolution;
  E.survivalMin = 1; E.survivalMax = 1; E.randomWeight = 0; E.intensityJitter = 0; E.intensityJitterLarge = 0;
  E.sizes = [{ id: 'large', chance: 1, min: 0.3, max: 0.3 }];
  const thr = db.tuning.decoder.affinityThreshold;

  // Find a strain and an effect it has little affinity for, then expose it to something at that effect's anchor.
  let found = null;
  for (const species of db.speciesList) {
    for (const e of db.effectList) {
      if (found || !['status', 'control', 'self'].includes(e.kind) || !e.anchor) continue;
      let v = baseVariant(species);
      const start = effectiveVector(db, species, v);
      if (affinity(db, e, start.composition, start.intensity) >= thr) continue;
      const exposure = { kind: 'material', id: 'test', name: 'Test', composition: e.anchor, like: null };
      if (harmOf(db, species, v, exposure) > 1) continue; // benign, so the pull is straight at the anchor
      const rng = createRng(3);
      for (let g = 0; g < 6 && !found; g++) {
        const r = evolve(db, rng, species, v, exposure, 1);
        v = r.child;
        if (r.newTraits.includes(e.id)) found = { species, effect: e, variant: v, result: r };
      }
    }
  }
  assert.ok(found, 'some strain can be bred into some pocket');
  const { species, effect, variant } = found;
  const now = effectiveVector(db, species, variant);
  assert.ok(affinity(db, effect, now.composition, now.intensity) >= E.pocketAffinity);
  assert.ok(variant.acquired.includes(effect.id));
  const card = decode(db, species, variant);
  assert.ok(card.acquiredTraits.includes(effect.id));
  if (effect.kind === 'self') assert.ok(card.eatEffect); else assert.ok(card.hitStatuses.includes(effect.id), 'a second hit status');
  assert.deepEqual(card.innateTraits, species.traits);

  // Breeding away again keeps the acquired trait.
  const away = { kind: 'material', id: 'away', name: 'Away', composition: species.composition, like: null };
  let v = variant;
  const rng = createRng(4);
  for (let g = 0; g < 5; g++) { const r = evolve(db, rng, species, v, away, 1); v = r.child; }
  assert.ok(v.acquired.includes(effect.id), 'kept after moving away');

  // A strain that already has two acquires no more.
  const other = db.effectList.filter((e) => ['status', 'control', 'self'].includes(e.kind) && e.id !== effect.id).slice(0, 2).map((e) => e.id);
  const full = { ...baseVariant(species), acquired: other };
  const exposure = { kind: 'material', id: 'test', name: 'Test', composition: effect.anchor, like: null };
  let f = full;
  for (let g = 0; g < 6; g++) { const r = evolve(db, createRng(3 + g), species, f, exposure, 1); assert.deepEqual(r.newTraits, []); f = r.child; }
  assert.deepEqual(f.acquired, other);
});

test('Spark Moths exposed to stone dust: less weak to Matter, Light never below 0.40', () => {
  const db = loadDb();
  const moth = db.species.sparkMoth, dust = materialExposure(db, 'stoneDust');
  const base = decode(db, moth, baseVariant(moth));
  assert.ok(base.weakAgainst.includes('M'));
  const weakness = (v) => typeMultiplier(db, PURE.M, effectiveVector(db, moth, v).composition);
  let strains = 0, noLongerWeak = 0;
  for (let seed = 1; seed <= 300; seed++) {
    const rng = createRng(seed);
    let v = baseVariant(moth);
    for (let g = 0; g < 8; g++) {
      const r = evolve(db, rng, moth, v, dust, 1);
      if (!r.child) continue; // crop lost; plant again
      const first = v.generation === 0;
      v = r.child;
      strains++;
      const c = effectiveVector(db, moth, v).composition;
      assert.ok(c[FUND_INDEX.L] >= 0.40 - 1e-9, `seed ${seed}: Light ${c[FUND_INDEX.L]}`);
      // The very first step always helps; later ones wander a little once Light is pinned at its floor.
      if (first) assert.ok(weakness(v) < weakness(baseVariant(moth)), `seed ${seed}: first strain is less weak to Matter`);
    }
    if (v.generation >= 4) {
      assert.ok(weakness(v) < weakness(baseVariant(moth)) - 0.05, `seed ${seed}: generation ${v.generation} takes ${weakness(v)} from Matter`);
      if (!decode(db, moth, v).weakAgainst.includes('M')) noLongerWeak++;
    }
    // It is still a Spark Moth.
    const card = decode(db, moth, v);
    assert.deepEqual(card.body, base.body);
    assert.ok(card.permanentStatuses.includes('charged'));
  }
  assert.ok(strains > 1000);
  assert.ok(noLongerWeak > 0, 'the weakness can be bred down');
});

test('the side-by-side view lists what changed without numbers', () => {
  const db = loadDb();
  const moth = db.species.sparkMoth, dust = materialExposure(db, 'stoneDust');
  let v = baseVariant(moth);
  const rng = createRng(7);
  for (let g = 0; g < 5; g++) { const r = evolve(db, rng, moth, v, dust, 1); if (r.child) v = r.child; }
  const changes = describeChanges(db, decode(db, moth, baseVariant(moth)), decode(db, moth, v));
  assert.ok(changes.length > 0);
  assert.ok(changes.some((c) => c.text === 'Less hurt by Matter'));
  for (const c of changes) assert.ok(!/\d/.test(c.text), c.text);
  assert.deepEqual(describeChanges(db, decode(db, moth, v), decode(db, moth, v)), []);
});

// ---- At home --------------------------------------------------------------------------------

/** Strains made at the evolution station (base strains are added to the list as they are met). */
const bred = (home) => Object.keys(home.variants).filter((k) => home.variants[k].generation > 0);
function setup() {
  const db = loadDb();
  const journal = createJournal();
  const home = createHome(db);
  return { db, journal, home };
}

test('the evolution station spends the material and the crop, and holds the new strain until kept', () => {
  const { db, journal, home } = setup();
  home.storage.materials.stoneDust = 5;
  assert.equal(home.plots[0].variantId, 'emberMite');
  assert.equal(exposureCost(db, 0.5), 1);
  assert.equal(exposureCost(db, 1), 2);
  assert.equal(exposureCost(db, 2), 4);
  assert.equal(maxExposure(db, home), 1, 'stronger exposures are locked at first');

  assert.ok(exposeCrop(db, home, createRng(1), 2, { kind: 'material', id: 'stoneDust' }, 1).error, 'an empty plot has no crop');
  assert.ok(exposeCrop(db, home, createRng(1), 0, { kind: 'material', id: 'stoneDust' }, 1.5).error, 'too strong');
  assert.ok(exposeCrop(db, home, createRng(1), 0, { kind: 'material', id: 'ash' }, 1).error, 'no ash in storage');
  assert.ok(exposeCrop(db, home, createRng(1), 0, { kind: 'creature', id: 'puddleSlug' }, 1).error, 'creature exposures are locked');
  assert.equal(home.storage.materials.stoneDust, 5);
  assert.equal(home.plots[0].variantId, 'emberMite');

  const before = stored(home, 'emberMite');
  const r = exposeCrop(db, home, createRng(11), 0, { kind: 'material', id: 'stoneDust' }, 1);
  assert.ok(r.child && r.survivors > 0);
  assert.equal(home.storage.materials.stoneDust, 3);
  assert.equal(home.plots[0].variantId, null, 'the crop is used up');
  assert.equal(stored(home, 'emberMite'), before, 'storage is untouched: the crop grew in the plot');
  assert.equal(home.pendingStrain.survivors, r.survivors);
  assert.equal(bred(home).length, 0, 'not a strain yet');

  // The waiting strain survives a save and a reload.
  const loaded = deserialize(serialize(home, journal));
  assert.deepEqual(loaded.home.pendingStrain, home.pendingStrain);

  // One decision at a time.
  plant(db, home, 0, 'puddleSlug');
  assert.ok(exposeCrop(db, home, createRng(2), 0, { kind: 'material', id: 'stoneDust' }, 1).error);

  const id = keepStrain(db, home, journal, '  Dusty Mite  ');
  assert.ok(id && id !== 'emberMite');
  assert.equal(home.variants[id].name, 'Dusty Mite');
  assert.equal(home.variants[id].generation, 1);
  assert.equal(home.variants[id].speciesId, 'emberMite');
  assert.equal(stored(home, id), r.survivors, 'the survivors are its first members');
  assert.equal(home.pendingStrain, null);
  assert.equal(cardOf(db, home, id).name, 'Dusty Mite');
  assert.equal(keepStrain(db, home, journal), null);
});

test('discarding a strain, losing a crop, and names that do not repeat', () => {
  const { db, journal, home } = setup();
  home.storage.materials.stoneDust = 20;
  home.unlocked.push('strongExposure');
  assert.equal(maxExposure(db, home), 2);

  // Discard: nothing is added.
  const r = exposeCrop(db, home, createRng(11), 0, { kind: 'material', id: 'stoneDust' }, 1);
  assert.ok(r.child);
  assert.equal(discardStrain(home), true);
  assert.equal(home.pendingStrain, null);
  assert.equal(bred(home).length, 0);
  assert.equal(discardStrain(home), false);

  // A crop that dies out: the material and the crop are gone and there is nothing to decide.
  let lost = null;
  for (let seed = 1; seed < 40 && !lost; seed++) {
    plant(db, home, 0, 'sparkMoth');
    const dust = home.storage.materials.stoneDust;
    const out = exposeCrop(db, home, createRng(seed), 0, { kind: 'material', id: 'stoneDust' }, 2);
    assert.equal(home.storage.materials.stoneDust, dust - 4);
    assert.equal(home.plots[0].variantId, null);
    if (!out.child) lost = out; else discardStrain(home);
    home.storage.materials.stoneDust = 20;
    home.storage.creatures.sparkMoth = 5;
  }
  assert.ok(lost && lost.survivors === 0);
  assert.equal(home.pendingStrain, null);

  // Two strains bred the same way do not share a name.
  const names = [];
  for (let i = 0; i < 3; i++) {
    home.storage.creatures.puddleSlug = 5;
    plant(db, home, 1, 'puddleSlug');
    db.tuning.evolution.survivalMin = 1;
    const out = exposeCrop(db, home, createRng(50), 1, { kind: 'material', id: 'stoneDust' }, 1);
    names.push(out.child.name);
    keepStrain(db, home, journal);
  }
  assert.equal(new Set(names).size, 3, names.join(', '));
  assert.ok(names[1].startsWith(names[0]));
});

test('a living creature can be the exposure once that is unlocked, and it uses one up', () => {
  const { db, journal, home } = setup();
  home.unlocked.push('creatureExposure');
  db.tuning.evolution.survivalMin = 1;
  const slugs = stored(home, 'puddleSlug');
  const r = exposeCrop(db, home, createRng(8), 0, { kind: 'creature', id: 'puddleSlug' }, 1);
  assert.ok(r.child);
  assert.equal(r.exposure.kind, 'creature');
  assert.deepEqual(r.exposure.composition, cardOf(db, home, 'puddleSlug').composition);
  assert.equal(stored(home, 'puddleSlug'), slugs - 1);
  // A Wet creature harms an always-burning one? Either way the result is a strain of the crop's species.
  assert.equal(r.child.speciesId, 'emberMite');
  const id = keepStrain(db, home, journal);
  // A kept strain can be planted, packed and taken out like any other.
  assert.ok(plant(db, home, 0, id));
  assert.ok(packCreature(db, home, id));
});

test('nothing in the field changes a strain: offsets are the same after a run', () => {
  const { db, journal, home } = setup();
  home.storage.materials.stoneDust = 4;
  db.tuning.evolution.survivalMin = 1;
  exposeCrop(db, home, createRng(3), 0, { kind: 'material', id: 'stoneDust' }, 1);
  const id = keepStrain(db, home, journal);
  while (packCreature(db, home, id)) { /* pack them all */ }
  packCreature(db, home, 'sparkMoth'); packCreature(db, home, 'puddleSlug');
  const snapshot = JSON.stringify(home.variants), known = Object.keys(home.variants);
  const same = () => JSON.stringify(Object.fromEntries(known.map((k) => [k, home.variants[k]])));

  const sim = createSim(db, { seed: 12, journal, variants: home.variants });
  beginRun(db, home, sim, { time: 'day' });
  const STEP = 1 / 60;
  let t = 0;
  for (; t < 90 && !sim.wild.ended; t += STEP) {
    const second = Math.floor(t);
    const input = { forward: 1, yaw: 0, pitch: 0, sprint: second % 7 === 3, jump: second % 11 === 5 && t - second < STEP };
    if (t - second < STEP && second % 4 === 1 && sim.sack.items.length) { sim.pick(0); sim.throwHeld(0.6); }
    if (t - second < STEP && second % 9 === 8) sim.scoop();
    sim.step(STEP, input);
  }
  assert.ok(t > 20, 'the run went on for a while');
  assert.equal(same(), snapshot, 'strains are unchanged by anything out there');
  finishRun(db, home, sim, sim.wild.ended || 'return');
  assert.equal(same(), snapshot);
  // Wild species met out there are listed as plain base strains, nothing more.
  assert.deepEqual(bred(home), [id]);
  for (const k of Object.keys(home.variants)) if (k !== id) assert.deepEqual(home.variants[k].offset, [0, 0, 0, 0]);
});
