// The day and the weather of a trip (src/game/wild/hours.js): they follow from the seed, go on slowly, and never jump.
import test from 'node:test';
import assert from 'node:assert/strict';
import { HOURS, LATEST, hourAt, frontAt, weatherAt } from '../src/game/wild/hours.js';

const light = ({ a, b, k }, key = 'sunPower') => HOURS[a][key] + (HOURS[b][key] - HOURS[a][key]) * k;
const COUNTRIES = ['meadow', 'forest', 'autumn', 'pine', 'snow', 'coast', 'desert', 'marsh', 'ash', 'city'];

test('the same trip has the same sky, another one starts at another hour', () => {
  assert.deepEqual(hourAt(5, 120, 'day'), hourAt(5, 120, 'day')); assert.deepEqual(weatherAt(5, 120, [['meadow', 1]]), weatherAt(5, 120, [['meadow', 1]]));
  assert.ok(new Set(Array.from({ length: 30 }, (_, i) => hourAt(i, 0, 'day').a)).size >= 3);
});

test('a day goes from light to dark, a night stays a night, and neither jumps', () => {
  for (const time of ['day', 'night']) for (let seed = 1; seed < 12; seed++) for (let t = 0; t < 1300; t += 2) {
    const now = hourAt(seed, t, time), next = hourAt(seed, t + 2, time); assert.ok(HOURS[now.a] && HOURS[now.b] && now.k >= 0 && now.k <= 1);
    assert.ok(Math.abs(light(now) - light(next)) < 0.12, `${time} ${seed} at ${t} s`); assert.equal(HOURS[now.a].disc === 0, time === 'night');
  }
  assert.equal(hourAt(3, 2000, 'day').a, 'dusk'); assert.ok(LATEST.day < 540); // there is always some daylight at the start
});

test('weather drifts: in two hours every country has clear skies and its own bad ones', () => {
  const bad = { meadow: 'rain', forest: 'rain', autumn: 'rain', pine: 'rain', snow: 'flakes', coast: 'rain', desert: 'dust', marsh: 'rain', ash: 'ash', city: 'rain' };
  for (const id of COUNTRIES) {
    let clear = 0, wild = 0; for (let t = 0; t < 7200; t += 10) {
      const w = weatherAt(9, t, [[id, 1]]); for (const [key, v] of Object.entries(w)) if (key !== 'lightning') assert.ok(v >= 0 && v <= (key === 'wind' ? 3.1 : 1.0001), `${id} ${key} ${v}`);
      if (w.cloud < 0.3) clear += 1; if (w[bad[id]] > 0.5) wild += 1; const n = weatherAt(9, t + 1, [[id, 1]]); assert.ok(Math.abs(n[bad[id]] - w[bad[id]]) < 0.12 && Math.abs(n.cloud - w.cloud) < 0.12, `${id} jumps at ${t}`);
    }
    assert.ok(clear > 720 * 0.25, `${id} is clear ${clear}`); assert.ok(wild > 720 * 0.04 && wild < 720 * 0.45, `${id} is wild ${wild}`);
  }
  assert.equal(weatherAt(1, 0, [['desert', 1]], { front: 1 }).rain, 0); assert.ok(weatherAt(1, 0, [['forest', 1]], { front: 1 }).lightning); assert.ok(frontAt(4, 50) >= 0);
});

test('between two countries there is a bit of both', () => {
  const w = weatherAt(1, 0, [['snow', 0.5], ['forest', 0.5]], { front: 0.9 }); assert.ok(w.rain > 0.2 && w.flakes > 0.2 && w.rain < 0.7);
});
