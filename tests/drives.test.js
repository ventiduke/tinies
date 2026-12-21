import test from 'node:test';
import assert from 'node:assert/strict';
import { loadDb } from './helpers.js';
import { decode } from '../src/core/decoder.js';
import { leash, scoreDrives, chooseDrive } from '../src/core/drives.js';

const db = loadDb();
const D = db.tuning.drives;
const close = (a, b, eps = 1e-9) => Math.abs(a - b) <= eps;
const weights = (id) => decode(db, db.species[id]).drives;
const empty = { hostiles: [], anchorDistance: 0, attractors: [], threats: [] };

test('leash is 0 within 4 m, 1.5 at 15 m, 3.0 beyond 20 m', () => {
  assert.equal(leash(D, 0), 0);
  assert.equal(leash(D, 4), 0);
  assert.ok(close(leash(D, 9.5), 0.75));
  assert.ok(close(leash(D, 15), 1.5));
  assert.ok(close(leash(D, 17.5), 2.25));
  assert.equal(leash(D, 20), 3);
  assert.equal(leash(D, 80), 3);
});

test('drive scores follow the brief', () => {
  const w = weights('emberMite');
  const s = scoreDrives(db, w, {
    hostiles: [{ ref: 'far', d: 9 }, { ref: 'near', d: 3 }],
    anchorDistance: 9.5,
    attractors: [{ ref: 'fire', d: 5, strength: 1 }],
    threats: [{ ref: 'brute', d: 2, strength: 1.3 }],
  });
  assert.ok(close(s.attack.score, w.aggression * (1 - 3 / 12)));
  assert.equal(s.attack.target, 'near');
  assert.ok(close(s.anchor.score, w.loyalty * 0.75));
  assert.ok(close(s.attract.score, w.pull * 1 * (1 - 5 / 10)));
  assert.ok(close(s.repel.score, w.fear * 1.3 * (1 - 2 / 8)));
});

test('with default weights Attack and Follow usually win over Attract and Repel', () => {
  for (const sp of db.playerSpecies) {
    const w = decode(db, sp).drives;
    const s = scoreDrives(db, w, {
      hostiles: [{ ref: 'h', d: 3 }], anchorDistance: 2,
      attractors: [{ ref: 'a', d: 3, strength: 1 }], threats: [{ ref: 't', d: 3, strength: 1.3 }],
    });
    assert.equal(chooseDrive(db, 'idle', s), 'attack', sp.name);
    const far = scoreDrives(db, w, { ...empty, anchorDistance: 18, attractors: [{ ref: 'a', d: 3, strength: 1 }] });
    assert.equal(chooseDrive(db, 'idle', far), 'anchor', sp.name);
  }
});

test('hysteresis: a new drive must beat the current one by 15%', () => {
  const mk = (attack, anchor) => ({
    attack: { score: attack, target: 'x' }, anchor: { score: anchor, target: null },
    attract: { score: 0, target: null }, repel: { score: 0, target: null },
  });
  assert.equal(chooseDrive(db, 'attack', mk(1.0, 1.10)), 'attack', '10% better is not enough');
  assert.equal(chooseDrive(db, 'attack', mk(1.0, 1.16)), 'anchor', '16% better switches');
  assert.equal(chooseDrive(db, 'attack', mk(0, 0.5)), 'anchor', 'a dead drive is dropped at once');
  assert.equal(chooseDrive(db, 'attack', mk(0, 0)), 'idle');
});

test('Soul-heavy creatures are the most easily pulled around', () => {
  const wisp = weights('gloomwisp'), pebble = weights('pebbleback');
  assert.ok(wisp.pull > pebble.pull && wisp.fear > pebble.fear);
  // A boosted Lure source two metres away beats a full attack score for a Gloomwisp.
  const s = scoreDrives(db, wisp, {
    hostiles: [{ ref: 'h', d: 0 }], anchorDistance: 0,
    attractors: [{ ref: 'lure', d: 2, strength: D.controlBoost, range: D.controlRange }], threats: [],
  });
  assert.equal(chooseDrive(db, 'attack', s), 'attract');
});
