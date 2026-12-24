// The day that goes by during a trip, and the weather that drifts over it. Plain data and sums, without Three.js, so the
// tests can check it. Drawing only: the rules know day and night, and nothing of what is here.
//
//   const { a, b, k } = hourAt(seed, seconds, 'day');           // between two of HOURS, k of the way
//   const w = weatherAt(seed, seconds, regions.at(x, z).list);  // how much of everything is in the air
//
// Everything follows from the seed and the time, so the same trip always has the same sky.

import { speck } from '../random.js';

/**
 * The sky at each hour, in the colours seen on screen. `from` is where the light comes from, `far` how far one sees, `disc` the
 * sun itself, `stars`, `aurora` and `cover` (clouds) are amounts. `land` and `shade` are the two sides of the mountains on the horizon,
 * `veil` how much haze lies on them. `own` is how much a country may change the haze: at dawn and dusk the sky wins.
 */
export const HOURS = {
  dawn: { top: '#7C9FD8', middle: '#F2C6C4', haze: '#FFD9B8', hill: '#9AA2C8', glow: '#FFF0C8', glowSize: 0.8, cloud: '#FFE6DE', cloudShade: '#A99CC4', from: [44, 21, 6], sun: '#FFD2AC', sunPower: 4.3, up: '#C4CCF0', down: '#6E6A60', fill: 1.32, near: 44, far: 140, stars: 0.1, disc: 0.9, shade: 0.3, rim: ['#ffd0c0', 0.12], aurora: 0, cover: 0.62, land: '#FFE2D4', dark: '#8890BC', veil: 0.35, own: 0.35 },
  morning: { top: '#79B6F0', middle: '#C4DFF2', haze: '#FBEBCB', hill: '#93B6D8', glow: '#FFF6DC', glowSize: 0.55, cloud: '#FFF8EE', cloudShade: '#A9BBDC', from: [30, 34, -14], sun: '#FFE4BC', sunPower: 3.5, up: '#CBDCF8', down: '#6E7A54', fill: 1.4, near: 50, far: 150, stars: 0, disc: 0.85, shade: 0.45, rim: ['#fff0dc', 0.08], aurora: 0, cover: 0.6, land: '#FFF6EA', dark: '#8099C6', veil: 0.27, own: 0.85 },
  day: { top: '#6FBDF8', middle: '#A9DBFB', haze: '#F4F3DF', hill: '#8FBEDD', glow: '#FFFFFF', glowSize: 0.35, cloud: '#FFFFFF', cloudShade: '#A9C6E2', from: [-10, 46, -30], sun: '#FFF0D2', sunPower: 3.2, up: '#CFE6FF', down: '#6E7F4C', fill: 1.5, near: 54, far: 156, stars: 0, disc: 0.8, shade: 0.5, rim: ['#ffffff', 0.06], aurora: 0, cover: 0.6, land: '#FFFFFF', dark: '#7F9CC8', veil: 0.22, own: 1 },
  afternoon: { top: '#74B4EE', middle: '#CDDDE6', haze: '#FBE6BE', hill: '#8FB0C6', glow: '#FFEFC4', glowSize: 0.6, cloud: '#FFF6E4', cloudShade: '#B2B4CC', from: [-36, 32, -10], sun: '#FFDCA4', sunPower: 3.7, up: '#C8DAF6', down: '#6E7550', fill: 1.32, near: 50, far: 150, stars: 0, disc: 0.88, shade: 0.42, rim: ['#ffe4b8', 0.09], aurora: 0, cover: 0.62, land: '#FFEFCF', dark: '#7D92B8', veil: 0.27, own: 0.75 },
  sunset: { top: '#7FB0E6', middle: '#F0D2B2', haze: '#FFC088', hill: '#77A2A5', glow: '#FFDDA0', glowSize: 0.9, cloud: '#FFF0DC', cloudShade: '#BC98A6', from: [-42, 20, 12], sun: '#FFC58A', sunPower: 5, up: '#C4D4F4', down: '#76735A', fill: 1.35, near: 42, far: 140, stars: 0, disc: 0.95, shade: 0.3, rim: ['#ffc98a', 0.1], aurora: 0, cover: 0.68, land: '#FFD2A4', dark: '#7C7898', veil: 0.32, own: 0.3 },
  dusk: { top: '#34397C', middle: '#94649A', haze: '#F2A07C', hill: '#6A5E92', glow: '#FFC890', glowSize: 0.75, cloud: '#E09AA2', cloudShade: '#5C4E86', from: [-44, 19, 24], sun: '#FFB494', sunPower: 3.5, up: '#B4B2E8', down: '#6C6478', fill: 1.95, near: 40, far: 136, stars: 0.5, disc: 0.55, shade: 0.2, rim: ['#ffb0a0', 0.24], aurora: 0, cover: 0.55, land: '#E0A0A6', dark: '#58528A', veil: 0.3, own: 0.2 },
  nightfall: { top: '#262C6C', middle: '#5C4F8C', haze: '#B4789A', hill: '#4A4E86', glow: '#F0B0A8', glowSize: 0.6, cloud: '#8C74A8', cloudShade: '#3E3A72', from: [30, 26, 46], sun: '#D8C4F0', sunPower: 2.6, up: '#A6ACE0', down: '#50586C', fill: 1.75, near: 38, far: 134, stars: 0.6, disc: 0, shade: 0.24, rim: ['#c4b0ff', 0.36], aurora: 0, cover: 0.45, land: '#A894C4', dark: '#3C4078', veil: 0.3, own: 0.3 },
  night: { top: '#18235E', middle: '#22497F', haze: '#2F7F95', hill: '#2C6A88', glow: '#BFE6FF', glowSize: 0.55, cloud: '#4B74A6', cloudShade: '#294A7C', from: [26, 40, 44], sun: '#D0DEFF', sunPower: 2.9, up: '#A0B6E4', down: '#4A6272', fill: 1.8, near: 38, far: 134, stars: 1, disc: 0, shade: 0.24, rim: ['#9fc4ff', 0.42], aurora: 0.25, cover: 0.4, land: '#A8C8EC', dark: '#33507E', veil: 0.28, own: 1 },
  deep: { top: '#101A4C', middle: '#1B3F78', haze: '#2A7490', hill: '#245C80', glow: '#CDEBFF', glowSize: 0.6, cloud: '#41689C', cloudShade: '#223F70', from: [6, 46, 40], sun: '#C8DCFF', sunPower: 2.9, up: '#9CB4E8', down: '#446070', fill: 1.8, near: 38, far: 134, stars: 1, disc: 0, shade: 0.2, rim: ['#9fc4ff', 0.44], aurora: 1, cover: 0.3, land: '#9EC4EE', dark: '#2A4878', veil: 0.26, own: 1 },
  early: { top: '#33448C', middle: '#8A7FB4', haze: '#E0A8A8', hill: '#5C6A9C', glow: '#FFD8B8', glowSize: 0.6, cloud: '#B79CC0', cloudShade: '#565A94', from: [-22, 34, 40], sun: '#D8D4FF', sunPower: 2.8, up: '#ACB4E4', down: '#5A6272', fill: 1.75, near: 40, far: 136, stars: 0.4, disc: 0, shade: 0.22, rim: ['#c4c4ff', 0.34], aurora: 0, cover: 0.45, land: '#C8B4CC', dark: '#4C5488', veil: 0.3, own: 0.3 },
};

/** Which hour it is after so many seconds. The last one stays. */
const DAYS = {
  day: [[0, 'dawn'], [100, 'morning'], [250, 'day'], [400, 'afternoon'], [540, 'sunset'], [660, 'sunset'], [800, 'dusk']],
  night: [[0, 'nightfall'], [110, 'night'], [300, 'deep'], [520, 'deep'], [680, 'night'], [840, 'early']],
};
/** The latest a trip can begin: some start at first light, some in the middle of the day. */
export const LATEST = { day: 380, night: 300 };

export function hourAt(seed, seconds, time) {
  const plan = DAYS[time], t = seconds + speck(seed, time === 'night' ? 7 : 3) * LATEST[time]; let i = 0; while (i < plan.length - 1 && plan[i + 1][0] <= t) i++;
  if (i === plan.length - 1) return { a: plan[i][1], b: plan[i][1], k: 0 };
  const k = (t - plan[i][0]) / (plan[i + 1][0] - plan[i][0]); return { a: plan[i][1], b: plan[i + 1][1], k: k * k * (3 - 2 * k) };
}

/** What each country makes of a front: how likely one is (`more`), and what falls. `always` hangs in the air in any weather. */
const CLIMATE = {
  meadow: { more: 0, rain: 1, mist: 0.12, always: { pollen: 0.8 } }, forest: { more: 0.03, rain: 1, mist: 0.3, always: { pollen: 0.8 } }, autumn: { more: 0.02, rain: 0.8, mist: 0.25, always: { leaves: 0.7 } },
  pine: { more: 0.03, rain: 0.8, mist: 0.35, always: {} }, snow: { more: 0.08, flakes: 1, gale: 1, mist: 0.3, always: { flakes: 0.16 } }, coast: { more: 0, rain: 1, mist: 0.15, always: {} },
  desert: { more: -0.05, dust: 1, mist: 0.1, always: { dust: 0.22 } }, marsh: { more: 0.08, rain: 1, mist: 0.65, always: {} }, ash: { more: 0.04, ash: 1, mist: 0.25, always: { ash: 0.45 } }, city: { more: 0.03, rain: 1, mist: 0.45, always: { pollen: 0.6 } },
};
const FRONT = 85; // seconds from one weather to the next
const soft = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
/** 0 is a clear sky, 1 a storm. It never jumps. */
export function frontAt(seed, seconds) { const t = seconds / FRONT + 0.35, n = Math.floor(t), at = (i) => speck(seed, i, 41), k = t - n; return at(n) + (at(n + 1) - at(n)) * (k * k * (3 - 2 * k)); }

/**
 * The weather at a place: `list` is [country, share] as regions.js gives it, `hour` one of HOURS (mist hangs in the morning).
 * Amounts from 0 to 1: `cloud` how grey the sky is, `rain`, `flakes`, `gale`, `dust`, `ash`, `leaves`, `pollen`, `mist`; `wind` from 0.7 to 3; `storm` how dark it gets; `lightning` or not.
 */
export function weatherAt(seed, seconds, list, { hour = 'day', front = frontAt(seed, seconds) } = {}) {
  const out = { cloud: 0, rain: 0, flakes: 0, gale: 0, dust: 0, ash: 0, leaves: 0, pollen: 0, mist: 0, wind: 0, storm: 0, lightning: false }, still = ['dawn', 'early'].includes(hour) ? 1 : ['night', 'deep', 'nightfall'].includes(hour) ? 0.5 : 0.15; let storm = 0;
  for (const [id, w] of list) {
    const C = CLIMATE[id]; if (!C) continue; const f = front + C.more, wet = soft(0.6, 0.86, f), hard = soft(0.84, 0.97, f); storm += hard * w * (C.rain || 0);
    out.cloud += soft(0.38, 0.78, f) * w; for (const kind of ['rain', 'flakes', 'dust', 'ash']) if (C[kind]) out[kind] += C[kind] * w * wet * (0.55 + 0.45 * hard); if (C.gale) out.gale += w * hard;
    for (const [kind, k] of Object.entries(C.always)) out[kind] = Math.max(out[kind], k * w * (kind === 'pollen' ? (1 - wet) * (still > 0.4 ? 0 : 1) : 1));
    out.mist += w * C.mist * Math.max(still, 0.75 * wet, id === 'marsh' ? 0.6 : 0); out.wind += w * (0.7 + 0.8 * soft(0.3, 0.7, f) + 1.5 * hard);
  }
  if (out.leaves > 0) out.leaves = Math.min(1, out.leaves * (0.5 + 0.35 * out.wind)); out.storm = Math.min(1, storm); out.lightning = storm > 0.45; return out;
}
