// Every sound of the game, as a recipe: what it is made of, how loud it should be next to the others (`gain`) and how many
// versions there are, so that the same step never sounds twice the same. `loop` goes round for ever. SOUND.md says more.
//
//   make('level', 0)  // a list of samples, RATE a second

import { RATE, empty, dice, tone, hiss, struck, grains, pluck, voice, push, dull, thin, echo, done, round, WOOD, STONE, METAL, ICE, BELL, GLASS } from './dsp.js';

const R = {}, add = (id, gain, seconds, make, more = {}) => { R[id] = { gain, seconds, make, vary: 1, ...more }; };
/** Notes of the game: five that always sound well together, from D. */
const NOTE = (n, base = 293.66) => base * 2 ** ([0, 2, 5, 7, 9][((n % 5) + 5) % 5] / 12 + Math.floor(n / 5));
const chime = (o, from, n, amp = 0.4, fall = 0.5) => { const f = NOTE(n); struck(o, { from, freq: f, ratios: [1, 2, 3.01, 5.4], amps: [1, 0.32, 0.16, 0.08], falls: [fall, fall * 0.6, fall * 0.3, 0.06], amp }); return o; };
const thump = (o, from, freq, amp = 0.8, dur = 0.22) => tone(o, { from, dur, freq: (k) => freq * (1 + 1.6 * Math.exp(-k * 14)), amp, up: 0.002, fall: dur * 0.3 });
const whoosh = (o, { from = 0, dur = 0.3, lo = 300, hi = 1400, amp = 0.6, q = 1.4, seed = 1, color = 'pink' }) => hiss(o, { from, dur, freq: (k) => lo + (hi - lo) * Math.sin(Math.PI * Math.min(1, k * 1.15)) ** 2, q, amp, up: dur * 0.42, fall: dur * 0.2, color, seed });
const crackle = (o, from, dur, count, seed, amp = 0.5, lo = 900, hi = 4200, crowd = null) => grains(o, { from, dur, count, seed, crowd }, (b, s, r) => hiss(b, { from: s, dur: 0.012 + r() * 0.02, freq: r.range(lo, hi), q: 2.5, amp: amp * r.range(0.25, 1), up: 0.0006, fall: 0.004, seed: 1 + r() * 9999 }));
const drops = (o, from, dur, count, seed, amp = 0.4, lo = 500, hi = 1700) => grains(o, { from, dur, count, seed, crowd: (k) => k * k }, (b, s, r) => { const f = r.range(lo, hi), d = r.range(0.03, 0.09); tone(b, { from: s, dur: d, freq: [f, f * 1.12, f * r.range(1.4, 2.1)], amp: amp * r.range(0.3, 1), up: 0.002, fall: d * 0.35 }); });
const rubble = (o, from, dur, count, seed, amp = 0.4, base = 300) => grains(o, { from, dur, count, seed, crowd: (k) => k * k }, (b, s, r) => struck(b, { from: s, freq: base * r.range(0.6, 2.2), ratios: STONE, falls: r.range(0.012, 0.035), amp: amp * r.range(0.3, 1), wobble: 0.2, seed: 1 + r() * 9999 }));

// ---- The player: a robot on one ball ------------------------------------------------------------------------
add('jump', 0.34, 0.34, (o, v) => { tone(o, { dur: 0.2, freq: [170, 240 + v * 14, 420], amp: 0.4, wave: 'hollow', up: 0.006, fall: 0.07 }); whoosh(o, { from: 0.02, dur: 0.26, lo: 500, hi: 1700, amp: 0.45, seed: 3 + v }); }, { vary: 3 });
add('land', 0.42, 0.3, (o, v) => { thump(o, 0, 88 + v * 6, 0.8, 0.16); hiss(o, { dur: 0.14, freq: 620 + v * 90, q: 0.8, amp: 0.5, fall: 0.03, color: 'pink', seed: 5 + v }); struck(o, { from: 0.008, freq: 620 + v * 40, ratios: METAL, falls: 0.02, amp: 0.1 }); }, { vary: 3 });
add('landHard', 0.7, 0.6, (o, v) => { thump(o, 0, 62, 1, 0.34); hiss(o, { dur: 0.4, freq: [900, 260], q: 0.7, amp: 0.7, fall: 0.08, color: 'pink', seed: 9 + v }); struck(o, { from: 0.01, freq: 410, ratios: METAL, falls: 0.05, amp: 0.2 }); rubble(o, 0.03, 0.3, 9, 3 + v, 0.16); }, { vary: 2 });
add('dodge', 0.46, 0.36, (o, v) => { whoosh(o, { dur: 0.32, lo: 260, hi: 2300 + v * 200, amp: 0.8, q: 1.1, seed: 11 + v }); tone(o, { dur: 0.22, freq: [150, 330, 210], amp: 0.22, wave: 'hollow', up: 0.02, fall: 0.07 }); }, { vary: 3 });
add('hop', 0.26, 0.2, (o, v) => { tone(o, { dur: 0.14, freq: [210, 330 + v * 20], amp: 0.5, wave: 'hollow', fall: 0.04 }); thump(o, 0, 120, 0.4, 0.09); }, { vary: 2 });
add('dash', 0.5, 0.6, (o, v) => { whoosh(o, { dur: 0.55, lo: 220, hi: 2800, amp: 0.8, q: 0.9, seed: 21 + v }); tone(o, { dur: 0.4, freq: [120, 520, 260], amp: 0.25, wave: 'soft', up: 0.03, fall: 0.12 }); }, { vary: 2 });
add('splash', 0.5, 0.7, (o, v) => { hiss(o, { dur: 0.4, freq: [2400, 700], q: 0.7, amp: 0.7, up: 0.006, fall: 0.09, seed: 25 + v }); drops(o, 0.06, 0.5, 14, 31 + v, 0.35); thump(o, 0, 110, 0.4, 0.14); }, { vary: 3 });
add('sneak', 0.26, 0.4, (o) => { whoosh(o, { dur: 0.34, lo: 900, hi: 420, amp: 0.5, seed: 33 }); tone(o, { dur: 0.3, freq: [330, 220], amp: 0.16, up: 0.05, fall: 0.1 }); });
add('stand', 0.2, 0.3, (o) => tone(o, { dur: 0.26, freq: [220, 330], amp: 0.4, up: 0.04, fall: 0.09 }));
add('step', 0.14, 0.09, (o, v) => { hiss(o, { dur: 0.06, freq: 520 + v * 130, q: 0.8, amp: 0.6, fall: 0.014, color: 'pink', seed: 41 + v }); thump(o, 0, 110 + v * 8, 0.35, 0.06); }, { vary: 6 });
add('meHurt', 0.95, 0.42, (o, v) => { thump(o, 0, 92, 0.9, 0.2); struck(o, { freq: 330 + v * 34, ratios: METAL, falls: 0.06, amp: 0.42 }); hiss(o, { dur: 0.1, freq: 1700, q: 0.8, amp: 0.55, fall: 0.022, seed: 51 + v }); tone(o, { from: 0.05, dur: 0.3, freq: [620 - v * 30, 380, 250], amp: 0.34, wave: 'hollow', up: 0.004, fall: 0.09, vib: [34, 0.04] }); push(o, 1.6); }, { vary: 3 });
add('meHurtSlow', 0.5, 0.3, (o, v) => { tone(o, { dur: 0.22, freq: [430 - v * 30, 290], amp: 0.4, wave: 'hollow', fall: 0.07, vib: [30, 0.05] }); hiss(o, { dur: 0.16, freq: 2100, q: 1, amp: 0.25, fall: 0.04, seed: 55 + v }); }, { vary: 2 });
add('meMissed', 0.42, 0.34, (o) => { whoosh(o, { dur: 0.24, lo: 700, hi: 3400, amp: 0.7, seed: 57 }); chime(o, 0.05, 9, 0.16, 0.1); });
add('heartbeat', 0.5, 0.5, (o) => { thump(o, 0, 58, 0.9, 0.16); thump(o, 0.17, 52, 0.65, 0.18); });
add('fall', 0.8, 1.9, (o) => { [7, 5, 4, 2].forEach((n, i) => { tone(o, { from: i * 0.24, dur: 0.7, freq: NOTE(n, 146.8), amp: 0.36, wave: 'soft', up: 0.02, fall: 0.22, vib: [5, 0.01] }); }); thump(o, 0, 70, 0.7, 0.4); });

// ---- Staffs ------------------------------------------------------------------------------------------------
add('strikeOak', 0.5, 0.42, (o, v) => { whoosh(o, { dur: 0.34, lo: 130, hi: 780 + v * 60, amp: 1, q: 1.1, seed: 61 + v }); tone(o, { dur: 0.3, freq: [90, 150, 80], amp: 0.2, up: 0.08, fall: 0.08 }); }, { vary: 3 });
add('strikeSickle', 0.4, 0.22, (o, v) => { whoosh(o, { dur: 0.17, lo: 900, hi: 4600 + v * 300, amp: 0.9, q: 1.6, seed: 67 + v, color: 'white' }); struck(o, { from: 0.05, freq: 2900 + v * 170, ratios: METAL, falls: 0.03, amp: 0.1 }); }, { vary: 4 });
add('strikeVeil', 0.36, 0.24, (o, v) => { whoosh(o, { dur: 0.2, lo: 500, hi: 2400 + v * 200, amp: 0.8, q: 1.3, seed: 73 + v }); tone(o, { from: 0.03, dur: 0.14, freq: [500, 220], amp: 0.18, fall: 0.04 }); }, { vary: 3 });
add('strikeRod', 0.6, 0.6, (o, v) => { tone(o, { dur: 0.28, freq: (k) => 2300 * Math.exp(-k * 3.6) + 160, amp: 0.4, wave: 'saw', up: 0.001, fall: 0.07, fm: [0.51, 3, 0.05] }); crackle(o, 0, 0.32, 34, 79 + v, 0.8, 1800, 7000, (k) => k * k); thump(o, 0, 130, 0.35, 0.1); echo(o, 0.09, 0.22, 3); }, { vary: 3 });
add('strikeHorn', 0.5, 0.75, (o, v) => { voice(o, { dur: 0.42, pitch: [174, 233 + v * 9, 220], mouth: [[520, 3, 1], [1150, 5, 0.5]], amp: 0.55, breath: 0.1, up: 0.04, fall: 0.3 }); drops(o, 0.12, 0.45, 12, 83 + v, 0.3); }, { vary: 2 });
add('strikeTorch', 0.5, 0.5, (o, v) => { hiss(o, { dur: 0.46, freq: [500, 1500, 420], q: 0.7, amp: 0.9, up: 0.03, fall: 0.12, color: 'pink', seed: 89 + v, flutter: [23, 0.45] }); crackle(o, 0.05, 0.36, 12, 91 + v, 0.4, 1200, 3800); }, { vary: 3 });
add('strikeSling', 0.46, 0.3, (o, v) => { whoosh(o, { dur: 0.22, lo: 400, hi: 2500, amp: 0.7, seed: 97 + v }); struck(o, { from: 0.012, freq: 250 + v * 16, ratios: WOOD, falls: 0.03, amp: 0.45 }); pluck(o, { freq: 150, dur: 0.2, amp: 0.3, bright: 0.7, seed: 5 + v }); }, { vary: 3 });
add('strikeBell', 0.55, 1.9, (o, v) => { struck(o, { freq: 440 * (v ? 1.122 : 1), ratios: BELL, amps: [0.4, 1, 0.5, 0.32, 0.4, 0.2, 0.16, 0.1], falls: [1.0, 0.8, 0.55, 0.45, 0.35, 0.2, 0.14, 0.08], amp: 0.5 }); hiss(o, { dur: 0.03, freq: 3000, amp: 0.25, fall: 0.006, seed: 3 }); }, { vary: 2 });

// ---- Hits: yours are full and close, a friend's lighter, a poor match dull -----------------------------------
add('hitMine', 0.8, 0.26, (o, v) => { thump(o, 0, 118 + v * 9, 0.95, 0.15); hiss(o, { dur: 0.08, freq: 1500 + v * 220, q: 0.7, amp: 0.8, fall: 0.016, seed: 103 + v }); struck(o, { freq: 540 + v * 45, ratios: ICE, falls: 0.022, amp: 0.36, wobble: 0.1, seed: v + 1 }); push(o, 1.8); }, { vary: 5 });
add('hitFriend', 0.36, 0.16, (o, v) => { thump(o, 0, 190 + v * 16, 0.6, 0.08); hiss(o, { dur: 0.06, freq: 1900 + v * 200, q: 0.8, amp: 0.6, fall: 0.012, seed: 113 + v }); }, { vary: 5 });
add('hitGood', 0.42, 0.4, (o, v) => { chime(o, 0, 11 + v, 0.4, 0.13); hiss(o, { dur: 0.05, freq: 4200, amp: 0.4, fall: 0.012, seed: 121 }); }, { vary: 2 });
add('hitDull', 0.55, 0.24, (o, v) => { struck(o, { freq: 760 + v * 60, ratios: STONE, falls: 0.045, amp: 0.7, wobble: 0.1, seed: v + 3 }); thump(o, 0, 150, 0.3, 0.07); }, { vary: 3 });
add('felled', 0.5, 0.55, (o, v) => { grains(o, { dur: 0.26, count: 11, seed: 131 + v, crowd: (k) => k * k }, (b, s, r) => struck(b, { from: s, freq: r.range(900, 2600), ratios: ICE, falls: r.range(0.02, 0.06), amp: 0.4 * r.range(0.4, 1), wobble: 0.2, seed: 1 + r() * 999 })); whoosh(o, { dur: 0.4, lo: 1200, hi: 260, amp: 0.45, seed: 137 + v }); thump(o, 0, 140, 0.5, 0.12); }, { vary: 4 });
add('felledBig', 0.95, 1.7, (o, v) => { thump(o, 0, 52, 1, 0.6); thump(o, 0.16, 44, 0.7, 0.6); rubble(o, 0.02, 0.9, 40, 141 + v, 0.5, 190); hiss(o, { dur: 1.1, freq: [700, 180], q: 0.6, amp: 0.6, fall: 0.3, color: 'pink', seed: 143 }); push(o, 1.5); }, { vary: 2 });
add('nestBroken', 1, 2.4, (o) => { rubble(o, 0, 0.8, 34, 151, 0.4, 420); struck(o, { freq: 220, ratios: ICE, falls: [0.9, 0.7, 0.5, 0.3, 0.2, 0.1], amp: 0.5 }); thump(o, 0, 60, 0.9, 0.5); [5, 7, 9, 12].forEach((n, i) => chime(o, 0.34 + i * 0.11, n, 0.24, 0.6)); });

// ---- What throws and reactions do ---------------------------------------------------------------------------
add('fireBurst', 0.75, 1.1, (o, v) => { hiss(o, { dur: 1, freq: [300, 1300, 340], q: 0.55, amp: 1, up: 0.03, fall: 0.24, color: 'pink', seed: 161 + v, flutter: [17, 0.35] }); thump(o, 0, 74, 0.7, 0.3); crackle(o, 0.05, 0.9, 26, 163 + v, 0.35, 900, 3600); }, { vary: 2 });
add('waterBurst', 0.65, 0.95, (o, v) => { hiss(o, { dur: 0.6, freq: [2600, 520], q: 0.6, amp: 0.9, up: 0.008, fall: 0.14, seed: 167 + v }); drops(o, 0.05, 0.8, 26, 169 + v, 0.34); thump(o, 0, 95, 0.5, 0.2); }, { vary: 2 });
add('sparkBurst', 0.65, 0.7, (o, v) => { crackle(o, 0, 0.5, 60, 173 + v, 0.9, 1500, 7600, (k) => k * k); tone(o, { dur: 0.24, freq: [1700, 240], amp: 0.36, wave: 'saw', up: 0.001, fall: 0.06, fm: [1.37, 4, 0.08] }); hiss(o, { dur: 0.36, freq: 110, q: 4, amp: 0.7, fall: 0.1, seed: 3 }); }, { vary: 2 });
add('poisonBurst', 0.55, 1, (o, v) => { drops(o, 0, 0.8, 20, 179 + v, 0.5, 170, 520); hiss(o, { dur: 0.9, freq: [900, 420], q: 0.9, amp: 0.4, up: 0.04, fall: 0.26, color: 'pink', seed: 181 + v }); }, { vary: 2 });
add('iceBurst', 0.6, 1.1, (o, v) => { grains(o, { dur: 0.5, count: 18, seed: 187 + v, crowd: (k) => k * k }, (b, s, r) => struck(b, { from: s, freq: r.range(1500, 4200), ratios: ICE, falls: r.range(0.04, 0.16), amp: 0.3 * r.range(0.4, 1), wobble: 0.1, seed: 1 + r() * 999 })); hiss(o, { dur: 0.7, freq: [5200, 2600], q: 0.9, amp: 0.3, up: 0.02, fall: 0.18, seed: 191 }); }, { vary: 2 });
add('stoneBurst', 0.85, 0.95, (o, v) => { thump(o, 0, 66, 1, 0.34); rubble(o, 0.01, 0.6, 26, 193 + v, 0.5, 260); hiss(o, { dur: 0.3, freq: [900, 260], q: 0.6, amp: 0.6, fall: 0.07, color: 'pink', seed: 197 }); push(o, 1.5); }, { vary: 2 });
add('foodDrop', 0.45, 0.5, (o) => { thump(o, 0, 150, 0.4, 0.1); struck(o, { freq: 330, ratios: WOOD, falls: 0.04, amp: 0.4 }); chime(o, 0.08, 7, 0.22, 0.2); });
add('explosion', 1, 1.9, (o, v) => { thump(o, 0, 46, 1, 0.8); hiss(o, { dur: 1.6, freq: (k) => 1800 * Math.exp(-k * 5) + 110, q: 0.5, amp: 1, up: 0.003, fall: 0.3, color: 'pink', seed: 211 + v }); crackle(o, 0.1, 1.1, 30, 213 + v, 0.24, 500, 2400); push(o, 2.2); }, { vary: 2 });
add('steam', 0.75, 1.7, (o) => { hiss(o, { dur: 1.6, freq: [3400, 5200, 2600], q: 0.5, amp: 0.9, up: 0.03, fall: 0.42, seed: 223 }); thump(o, 0, 100, 0.4, 0.2); drops(o, 0, 0.4, 8, 227, 0.2); });
add('shockChain', 0.85, 1.1, (o, v) => { for (let i = 0; i < 4; i++) { tone(o, { from: i * 0.09, dur: 0.2, freq: [2600 - i * 300, 190], amp: 0.34, wave: 'saw', up: 0.001, fall: 0.045, fm: [0.73, 5, 0.06] }); crackle(o, i * 0.09, 0.2, 20, 229 + i + v * 7, 0.7, 1700, 7800, (k) => k * k); } thump(o, 0, 80, 0.6, 0.3); }, { vary: 2 });
add('shatter', 0.95, 1.4, (o, v) => { thump(o, 0, 120, 0.7, 0.14); hiss(o, { dur: 0.09, freq: 4800, q: 0.5, amp: 0.9, fall: 0.02, seed: 233 }); grains(o, { dur: 0.8, count: 38, seed: 239 + v, crowd: (k) => k * k * k }, (b, s, r) => struck(b, { from: s, freq: r.range(1300, 5200), ratios: GLASS, falls: r.range(0.03, 0.14), amp: 0.32 * r.range(0.3, 1), seed: 1 + r() * 999 })); }, { vary: 2 });
add('toxicCloud', 0.7, 1.7, (o) => { thump(o, 0, 72, 0.6, 0.4); hiss(o, { dur: 1.6, freq: [1100, 420, 700], q: 0.8, amp: 0.7, up: 0.06, fall: 0.5, color: 'pink', seed: 241, flutter: [9, 0.3] }); drops(o, 0.05, 1.3, 22, 243, 0.32, 140, 460); });
add('reaction', 0.7, 0.9, (o) => { thump(o, 0, 80, 0.8, 0.3); whoosh(o, { dur: 0.7, lo: 300, hi: 1900, amp: 0.7, seed: 247 }); chime(o, 0.04, 6, 0.2, 0.3); });
add('fuse', 0.4, 0.5, (o) => tone(o, { dur: 0.46, freq: [420, 900], amp: 0.4, wave: 'tri', up: 0.12, fall: 0.14, trem: [26, 0.6] }));
add('throw', 0.4, 0.36, (o, v) => whoosh(o, { dur: 0.32, lo: 260, hi: 1500 + v * 120, amp: 0.8, seed: 251 + v }), { vary: 3 });

// ---- What friends and staffs can do (`ability`) --------------------------------------------------------------
add('gust', 0.65, 1.1, (o) => { whoosh(o, { dur: 1, lo: 240, hi: 1500, amp: 1, q: 0.8, seed: 257 }); whoosh(o, { from: 0.1, dur: 0.7, lo: 900, hi: 3000, amp: 0.3, seed: 259 }); });
add('wave', 0.7, 1.5, (o) => { hiss(o, { dur: 1.4, freq: [260, 1500, 500], q: 0.6, amp: 1, up: 0.3, fall: 0.3, color: 'pink', seed: 263 }); drops(o, 0.35, 1, 28, 267, 0.26); });
add('mend', 0.42, 1.1, (o, v) => { [2, 4, 6].forEach((n, i) => chime(o, i * 0.07, n + 5 + v, 0.26, 0.4)); tone(o, { dur: 0.9, freq: NOTE(5), amp: 0.14, up: 0.2, fall: 0.25, vib: [5, 0.01] }); }, { vary: 2 });
add('ward', 0.55, 1.2, (o) => { tone(o, { dur: 1, freq: [NOTE(0), NOTE(2)], amp: 0.34, wave: 'soft', up: 0.08, fall: 0.3 }); tone(o, { dur: 1, freq: [NOTE(3), NOTE(5)], amp: 0.22, wave: 'soft', up: 0.12, fall: 0.3 }); whoosh(o, { dur: 0.5, lo: 400, hi: 1300, amp: 0.3, seed: 269 }); });
add('mark', 0.45, 0.6, (o) => { tone(o, { dur: 0.16, freq: 880, amp: 0.3, wave: 'tri', fall: 0.05 }); tone(o, { from: 0.1, dur: 0.4, freq: 1318, amp: 0.34, wave: 'tri', fall: 0.12 }); });
add('thunder', 1, 2.8, (o, v) => { crackle(o, 0, 0.16, 50, 271 + v, 1, 1200, 7000); hiss(o, { dur: 2.7, freq: (k) => 1400 * Math.exp(-k * 9) + 90, q: 0.5, amp: (k) => 0.55 + 0.45 * Math.sin(k * 26) ** 2, up: 0.004, fall: 0.8, color: 'brown', seed: 277 + v }); thump(o, 0, 50, 0.8, 0.7); push(o, 1.6); }, { vary: 2 });
add('smoke', 0.6, 1.1, (o) => { thump(o, 0, 100, 0.6, 0.14); hiss(o, { dur: 1, freq: [1500, 420], q: 0.6, amp: 0.8, up: 0.012, fall: 0.26, color: 'pink', seed: 281 }); });
add('dig', 0.4, 0.34, (o, v) => { for (let i = 0; i < 2; i++) hiss(o, { from: i * 0.13, dur: 0.13, freq: [620, 1300 + v * 90], q: 0.9, amp: 0.8, up: 0.03, fall: 0.03, color: 'pink', seed: 283 + v * 3 + i }); }, { vary: 3 });
add('dugUp', 0.5, 0.6, (o) => { thump(o, 0, 130, 0.5, 0.1); rubble(o, 0, 0.2, 8, 287, 0.24); chime(o, 0.08, 7, 0.24, 0.24); chime(o, 0.16, 9, 0.24, 0.3); });
add('buzz', 0.45, 0.9, (o) => { for (const [f, a] of [[196, 0.4], [207, 0.3], [233, 0.25]]) tone(o, { dur: 0.86, freq: [f * 0.9, f * 1.2, f], amp: a, wave: 'saw', up: 0.08, fall: 0.4, vib: [19, 0.04] }); dull(o, 1900); });
add('slick', 0.5, 0.8, (o) => { drops(o, 0, 0.6, 15, 293, 0.6, 120, 330); hiss(o, { dur: 0.5, freq: [700, 260], q: 1.2, amp: 0.4, up: 0.05, fall: 0.14, color: 'pink', seed: 295 }); });
add('stinger', 0.45, 0.4, (o) => { whoosh(o, { dur: 0.2, lo: 700, hi: 2900, amp: 0.7, seed: 299 }); struck(o, { from: 0.08, freq: 900, ratios: STONE, falls: 0.03, amp: 0.3 }); });
add('jumpSpark', 0.26, 0.2, (o, v) => { crackle(o, 0, 0.12, 14, 301 + v, 0.8, 1800, 6400); tone(o, { dur: 0.12, freq: [1500, 420], amp: 0.2, wave: 'tri', fall: 0.03 }); }, { vary: 3 });

// ---- Friends: how they are doing -----------------------------------------------------------------------------
add('ate', 0.3, 0.26, (o, v) => { for (let i = 0; i < 2; i++) hiss(o, { from: i * 0.07, dur: 0.05, freq: 1200 + v * 180, q: 1.4, amp: 0.6, fall: 0.011, seed: 307 + v + i }); chime(o, 0.06, 8 + v, 0.2, 0.09); }, { vary: 4 });
add('level', 0.62, 1.5, (o) => { [5, 7, 9, 10].forEach((n, i) => chime(o, i * 0.085, n, 0.36, 0.5)); tone(o, { from: 0.2, dur: 1.1, freq: NOTE(5), amp: 0.14, wave: 'soft', up: 0.1, fall: 0.35 }); });
add('levelLost', 0.55, 0.9, (o) => { [6, 4, 2].forEach((n, i) => tone(o, { from: i * 0.13, dur: 0.4, freq: NOTE(n, 220), amp: 0.34, wave: 'hollow', up: 0.01, fall: 0.11 })); });
add('outCold', 0.75, 1.5, (o) => { voice(o, { dur: 0.7, pitch: [520, 430, 210], mouth: [[700, 3, 1], [1500, 5, 0.4]], amp: 0.5, up: 0.02, fall: 0.5 }); [4, 2, 0].forEach((n, i) => tone(o, { from: 0.4 + i * 0.2, dur: 0.5, freq: NOTE(n, 146.8), amp: 0.26, wave: 'soft', fall: 0.18 })); });
add('freed', 0.7, 2, (o) => { [0, 2, 3, 5, 7].forEach((n, i) => pluck(o, { from: i * 0.1, freq: NOTE(n), dur: 1.2, amp: 0.34, bright: 0.45, seed: 7 + i })); chime(o, 0.55, 10, 0.24, 0.8); });
add('learned', 0.6, 1.6, (o) => { [2, 5, 9].forEach((n, i) => { chime(o, i * 0.12, n + 2, 0.3, 0.6); pluck(o, { from: i * 0.12, freq: NOTE(n), dur: 1, amp: 0.2, seed: 3 + i }); }); });
add('order', 0.26, 0.2, (o, v) => { tone(o, { dur: 0.07, freq: 660 + v * 110, amp: 0.4, wave: 'tri', fall: 0.03 }); tone(o, { from: 0.06, dur: 0.11, freq: 880 + v * 110, amp: 0.4, wave: 'tri', fall: 0.04 }); }, { vary: 3 });

// ---- Foes ----------------------------------------------------------------------------------------------------
add('growl', 0.45, 0.6, (o, v) => voice(o, { dur: 0.55, pitch: [90 + v * 9, 120, 78], mouth: [[380, 2, 1], [900, 4, 0.5]], amp: 0.8, breath: 0.3, rough: [31, 0.7], up: 0.05, fall: 0.4, seed: 311 + v }), { vary: 3 });
add('screech', 0.42, 0.5, (o, v) => voice(o, { dur: 0.42, pitch: [900, 1500 + v * 90, 800], mouth: [[1900, 3, 1], [3300, 5, 0.6]], amp: 0.7, breath: 0.25, rough: [70, 0.5], up: 0.02, fall: 0.3, buzz: 6, seed: 317 + v }), { vary: 3 });
add('hissFoe', 0.42, 0.6, (o, v) => hiss(o, { dur: 0.55, freq: [2600, 4200, 2200], q: 0.9, amp: 0.8, up: 0.08, fall: 0.16, seed: 331 + v, flutter: [28, 0.4] }), { vary: 2 });
add('bubbleFoe', 0.42, 0.6, (o, v) => drops(o, 0, 0.45, 12, 337 + v, 0.6, 130, 420), { vary: 2 });
add('clank', 0.55, 0.7, (o, v) => { struck(o, { freq: 230 + v * 18, ratios: METAL, falls: 0.14, amp: 0.6 }); tone(o, { from: 0.05, dur: 0.5, freq: [110, 260], amp: 0.2, wave: 'saw', up: 0.1, fall: 0.2, trem: [22, 0.5] }); dull(o, 3000); }, { vary: 2 });
add('roar', 1, 1.8, (o, v) => { voice(o, { dur: 1.6, pitch: [62, 118 + v * 8, 104, 54], mouth: [[300, 1.6, 1], [[620, 900, 560], 2.4, 0.8], [2100, 3, 0.25]], amp: 1, breath: 0.5, rough: [26, 0.65], up: 0.12, fall: 1, buzz: 16, seed: 347 + v }); thump(o, 0.06, 48, 0.4, 0.8); push(o, 2); echo(o, 0.17, 0.2, 2); }, { vary: 2 });
add('howl', 0.8, 2.2, (o) => { voice(o, { dur: 2, pitch: [240, 430, 450, 440, 300], mouth: [[620, 4, 1], [1250, 6, 0.4]], amp: 0.7, breath: 0.06, up: 0.2, fall: 1.4, seed: 353 }); echo(o, 0.23, 0.3, 2); });
add('slam', 0.95, 1.1, (o, v) => { thump(o, 0, 50, 1, 0.6); hiss(o, { dur: 0.7, freq: [700, 130], q: 0.6, amp: 0.8, fall: 0.14, color: 'pink', seed: 359 + v }); rubble(o, 0.02, 0.6, 20, 367 + v, 0.4, 170); push(o, 1.8); }, { vary: 2 });
add('stomp', 0.55, 0.5, (o, v) => { thump(o, 0, 54 + v * 4, 1, 0.34); hiss(o, { dur: 0.2, freq: 260, q: 0.7, amp: 0.4, fall: 0.05, color: 'pink', seed: 373 + v }); }, { vary: 3 });
add('raid', 0.8, 2.2, (o) => { voice(o, { dur: 1.3, pitch: [110, 147, 147, 139], mouth: [[420, 2.4, 1], [980, 4, 0.5]], amp: 0.8, breath: 0.1, up: 0.1, fall: 1, buzz: 14, seed: 379 }); for (let i = 0; i < 3; i++) thump(o, 0.1 + i * 0.42, 64, 0.6, 0.34); push(o, 1.5); echo(o, 0.29, 0.26, 2); });
add('raidLost', 0.5, 1.7, (o) => { voice(o, { dur: 1.1, pitch: [100, 124, 98], mouth: [[380, 2.4, 1]], amp: 0.6, breath: 0.1, up: 0.2, fall: 0.8, seed: 383 }); dull(o, 700); echo(o, 0.31, 0.3, 2); });
add('stage', 0.8, 3.4, (o) => { struck(o, { freq: 98, ratios: BELL, amps: [0.7, 1, 0.5, 0.4, 0.3, 0.2, 0.1, 0.05], falls: [1.4, 1.1, 0.8, 0.6, 0.4, 0.3, 0.2, 0.1], amp: 0.6 }); hiss(o, { dur: 3, freq: [160, 420, 140], q: 1.2, amp: 0.4, up: 0.8, fall: 0.8, color: 'pink', seed: 389 }); });
add('hatch', 0.22, 0.3, (o, v) => { struck(o, { freq: 700 + v * 90, ratios: ICE, falls: 0.03, amp: 0.4 }); drops(o, 0.02, 0.2, 4, 397 + v, 0.4, 260, 700); }, { vary: 3 });
add('stirred', 0.75, 1.3, (o) => { voice(o, { dur: 0.9, pitch: [70, 160, 210], mouth: [[420, 2, 1], [1300, 4, 0.5]], amp: 0.8, breath: 0.2, rough: [24, 0.5], up: 0.2, fall: 0.6, seed: 401 }); push(o, 1.6); });

// ---- Finding things --------------------------------------------------------------------------------------------
add('found', 0.44, 0.6, (o, v) => { pluck(o, { freq: NOTE(5 + v), dur: 0.5, amp: 0.4, bright: 0.6, seed: 9 + v }); chime(o, 0.06, 10 + v, 0.24, 0.2); }, { vary: 3 });
add('heartstone', 0.62, 1.9, (o) => { [7, 9, 12].forEach((n, i) => struck(o, { from: i * 0.09, freq: NOTE(n), ratios: GLASS, amps: [1, 0.4, 0.16, 0.06], falls: [0.8, 0.4, 0.2, 0.08], amp: 0.34 })); tone(o, { dur: 1.6, freq: NOTE(2), amp: 0.12, up: 0.3, fall: 0.5, vib: [4.5, 0.012] }); });
add('foraged', 0.42, 0.5, (o, v) => { crackle(o, 0, 0.18, 16, 409 + v, 0.5, 1500, 5200); drops(o, 0.08, 0.16, 3, 419 + v, 0.5, 600, 1100); chime(o, 0.18, 8, 0.2, 0.14); }, { vary: 2 });
add('stolen', 0.5, 0.9, (o) => { whoosh(o, { dur: 0.3, lo: 600, hi: 1800, amp: 0.4, seed: 421 }); [4, 6, 8].forEach((n, i) => pluck(o, { from: 0.08 + i * 0.06, freq: NOTE(n), dur: 0.5, amp: 0.3, bright: 0.3, seed: 11 + i })); });
add('emptied', 0.55, 1.6, (o) => { hiss(o, { dur: 1.4, freq: [900, 180], q: 0.8, amp: 0.6, up: 0.04, fall: 0.4, color: 'pink', seed: 431 }); [3, 5, 7].forEach((n, i) => chime(o, 0.2 + i * 0.14, n, 0.2, 0.6)); });
add('noRoom', 0.4, 0.3, (o) => { tone(o, { dur: 0.1, freq: 196, amp: 0.5, wave: 'hollow', fall: 0.05 }); tone(o, { from: 0.11, dur: 0.16, freq: 155, amp: 0.5, wave: 'hollow', fall: 0.06 }); });
add('place', 0.6, 3, (o) => { [0, 3, 5, 9].forEach((n, i) => { pluck(o, { from: i * 0.17, freq: NOTE(n, 220), dur: 1.8, amp: 0.32, bright: 0.35, seed: 13 + i }); chime(o, i * 0.17, n + 5, 0.1, 0.7); }); tone(o, { from: 0.3, dur: 2.4, freq: NOTE(0, 220), amp: 0.1, wave: 'soft', up: 0.5, fall: 0.7 }); echo(o, 0.3, 0.22, 2); });
add('treasure', 0.85, 3.6, (o) => { [0, 2, 3, 5, 7, 9, 10].forEach((n, i) => { chime(o, i * 0.1, n + 3, 0.26, 0.9); pluck(o, { from: i * 0.1, freq: NOTE(n, 220), dur: 1.6, amp: 0.2, seed: 17 + i }); }); for (const n of [0, 3, 5]) tone(o, { from: 0.6, dur: 2.8, freq: NOTE(n, 220), amp: 0.12, wave: 'soft', up: 0.4, fall: 0.9, vib: [4.6, 0.008] }); });
add('chest', 0.6, 0.8, (o) => { voice(o, { dur: 0.5, pitch: [60, 84, 72], mouth: [[900, 5, 1], [2100, 7, 0.5]], amp: 0.5, breath: 0.05, up: 0.06, fall: 0.4, jitter: 0.08, seed: 433 }); struck(o, { from: 0.46, freq: 190, ratios: WOOD, falls: 0.06, amp: 0.7 }); });
add('starFall', 0.9, 3, (o) => { tone(o, { dur: 1.5, freq: [2600, 420], amp: 0.2, wave: 'tri', up: 0.5, fall: 0.6, vib: [9, 0.03] }); whoosh(o, { dur: 1.6, lo: 3200, hi: 700, amp: 0.5, seed: 439 }); thump(o, 1.45, 48, 0.9, 0.9); [7, 9, 12, 14].forEach((n, i) => chime(o, 1.55 + i * 0.08, n, 0.22, 0.6)); });
add('tagged', 0.36, 0.3, (o) => { for (let i = 0; i < 2; i++) tone(o, { from: i * 0.09, dur: 0.09, freq: 1200 + i * 420, amp: 0.4, wave: 'tri', fall: 0.03 }); });
add('droneUp', 0.45, 0.9, (o) => { tone(o, { dur: 0.8, freq: [140, 460, 520], amp: 0.3, wave: 'saw', up: 0.1, fall: 0.35, vib: [30, 0.02] }); whoosh(o, { dur: 0.7, lo: 300, hi: 1500, amp: 0.4, seed: 443 }); dull(o, 2600); });
add('droneBack', 0.4, 0.8, (o) => { tone(o, { dur: 0.6, freq: [500, 330, 130], amp: 0.3, wave: 'saw', up: 0.04, fall: 0.3, vib: [30, 0.02] }); dull(o, 2400); struck(o, { from: 0.6, freq: 520, ratios: METAL, falls: 0.03, amp: 0.3 }); });
add('gateWaking', 0.8, 2.6, (o) => { for (const n of [0, 3, 5]) tone(o, { dur: 2.5, freq: [NOTE(n, 73.4), NOTE(n, 110)], amp: 0.26, wave: 'soft', up: 1, fall: 0.7 }); hiss(o, { dur: 2.5, freq: [200, 1700], q: 1.4, amp: 0.3, up: 1.4, fall: 0.5, color: 'pink', seed: 449 }); });
add('gateOpen', 0.8, 2.6, (o) => { [0, 3, 5, 8, 10].forEach((n, i) => chime(o, i * 0.05, n + 2, 0.24, 1)); thump(o, 0, 58, 0.8, 0.6); whoosh(o, { dur: 1.4, lo: 300, hi: 2600, amp: 0.4, seed: 457 }); });
add('homeSafe', 0.75, 3.4, (o) => { const line = [[0, 0], [0.18, 3], [0.36, 5], [0.62, 7], [0.98, 5], [1.2, 10]]; for (const [s, n] of line) { pluck(o, { from: s, freq: NOTE(n, 220), dur: 1.8, amp: 0.34, bright: 0.4, seed: 19 + n }); chime(o, s, n + 5, 0.08, 0.5); } for (const n of [0, 3, 5]) tone(o, { from: 1.2, dur: 2, freq: NOTE(n, 146.8), amp: 0.12, wave: 'soft', up: 0.2, fall: 0.7 }); });
add('outside', 0.6, 2.4, (o) => { [0, 5, 3].forEach((n, i) => pluck(o, { from: i * 0.26, freq: NOTE(n, 146.8), dur: 1.8, amp: 0.4, bright: 0.35, seed: 23 + i })); });

// ---- Menus and home ---------------------------------------------------------------------------------------------
add('click', 0.15, 0.07, (o) => { struck(o, { freq: 880, ratios: WOOD, falls: 0.012, amp: 0.6 }); });
add('open', 0.24, 0.24, (o) => { struck(o, { freq: 440, ratios: WOOD, falls: 0.022, amp: 0.4 }); whoosh(o, { dur: 0.2, lo: 900, hi: 2200, amp: 0.26, seed: 461 }); });
add('close', 0.2, 0.2, (o) => { struck(o, { freq: 330, ratios: WOOD, falls: 0.022, amp: 0.4 }); });
add('no', 0.3, 0.2, (o) => tone(o, { dur: 0.17, freq: [220, 175], amp: 0.5, wave: 'hollow', fall: 0.06 }));
add('built', 0.6, 0.9, (o) => { for (const [i, s] of [0, 0.17, 0.32].entries()) { struck(o, { from: s, freq: 250 + i * 34, ratios: WOOD, falls: 0.045, amp: 0.7 }); thump(o, s, 110, 0.4, 0.09); } chime(o, 0.45, 9, 0.24, 0.3); });
add('love', 0.4, 0.8, (o) => { chime(o, 0, 7, 0.3, 0.25); chime(o, 0.1, 10, 0.3, 0.4); });

// ---- The land: one-shots now and then -----------------------------------------------------------------------------
const bird = (o, notes, more = {}) => { for (const [s, d, a, b, c = b] of notes) tone(o, { from: s, dur: d, freq: [a, b, c], amp: more.amp || 0.5, up: 0.008, fall: d * 0.5, vib: more.vib || null, fm: more.fm || null }); return o; };
add('birdA', 0.15, 1.3, (o, v) => { const r = dice(503 + v), base = 3100 + v * 180; for (let i = 0, s = 0; i < 5; i++, s += r.range(0.12, 0.24)) bird(o, [[s, r.range(0.06, 0.13), base * r.range(0.9, 1.1), base * r.range(1.05, 1.35), base * r.range(0.85, 1.1)]]); }, { vary: 5 });
add('birdB', 0.15, 1.1, (o, v) => { const f = 4300 + v * 150; for (let i = 0; i < 9; i++) bird(o, [[i * 0.085, 0.05, f, f * 1.18, f * 0.92]], { amp: 0.35 + 0.02 * i }); }, { vary: 3 });
add('birdC', 0.22, 1.5, (o, v) => { const f = 2100 + v * 120; bird(o, [[0, 0.34, f * 1.25, f * 1.22, f * 1.2], [0.42, 0.5, f, f * 1.01, f * 0.97]], { vib: [22, 0.006] }); }, { vary: 3 });
add('birdD', 0.15, 1.6, (o, v) => { const r = dice(521 + v); let f = 2700 + v * 130; for (let i = 0, s = 0; i < 9; i++, s += 0.15) { const g = f * r.pick([0.8, 0.9, 1.12, 1.25]); bird(o, [[s, 0.13, f, (f + g) / 2, g]], { amp: 0.4 }); f = Math.max(2000, Math.min(4200, g)); } }, { vary: 5 });
add('cuckoo', 0.2, 1.1, (o) => { tone(o, { dur: 0.24, freq: [700, 690], amp: 0.5, up: 0.03, fall: 0.14 }); tone(o, { from: 0.4, dur: 0.36, freq: [560, 550], amp: 0.5, up: 0.03, fall: 0.18 }); });
add('dove', 0.18, 1.9, (o) => { for (const [s, d] of [[0, 0.24], [0.34, 0.56], [1.06, 0.3], [1.45, 0.3]]) tone(o, { from: s, dur: d, freq: [430, 500, 450], amp: 0.45, up: 0.06, fall: d * 0.6, vib: [17, 0.012] }); });
add('knock', 0.2, 0.9, (o, v) => { for (let i = 0; i < 13; i++) struck(o, { from: i * 0.052, freq: 880 + v * 90, ratios: WOOD, falls: 0.016, amp: 0.6 * (1 - i / 20) }); }, { vary: 2 });
add('gull', 0.24, 1.5, (o, v) => { for (let i = 0; i < 3; i++) voice(o, { from: i * 0.42, dur: 0.36, pitch: [880, 1350 + v * 60, 980], mouth: [[1700, 3, 1], [2900, 5, 0.5]], amp: 0.6 - i * 0.12, breath: 0.08, rough: [58, 0.25], fall: 0.25, buzz: 6, seed: 541 + v + i }); }, { vary: 2 });
add('crow', 0.26, 1.3, (o, v) => { for (let i = 0; i < 3; i++) voice(o, { from: i * 0.38, dur: 0.28, pitch: [440, 520 + v * 24, 400], mouth: [[1150, 3, 1], [1900, 4, 0.7]], amp: 0.6, breath: 0.35, rough: [74, 0.6], fall: 0.2, seed: 547 + v + i }); }, { vary: 2 });
add('owl', 0.3, 2.3, (o) => { for (const [s, d, f] of [[0, 0.3, 370], [0.52, 0.16, 365], [0.76, 0.16, 365], [1.05, 0.6, 372]]) tone(o, { from: s, dur: d, freq: [f * 0.94, f, f * 0.95], amp: 0.5, wave: 'soft', up: 0.05, fall: d * 0.7 }); hiss(o, { dur: 1.7, freq: 420, q: 5, amp: 0.05, up: 0.1, fall: 1, seed: 551 }); });
add('frog', 0.24, 0.9, (o, v) => { for (let i = 0; i < 2 + (v % 2); i++) voice(o, { from: i * 0.27, dur: 0.2, pitch: [118 + v * 14, 152 + v * 14], mouth: [[560, 4, 1], [1300, 6, 0.6]], amp: 0.7, rough: [44, 0.8], fall: 0.14, seed: 557 + v + i }); }, { vary: 4 });
add('farHowl', 0.3, 3.2, (o) => { voice(o, { dur: 2.6, pitch: [230, 370, 395, 380, 250], mouth: [[560, 5, 1]], amp: 0.6, breath: 0.03, up: 0.4, fall: 2, seed: 563 }); dull(o, 900); echo(o, 0.36, 0.4, 2); });
add('farThunder', 0.7, 4.6, (o, v) => { hiss(o, { dur: 4.4, freq: [130, 210, 70], q: 0.6, amp: (k) => 0.5 + 0.5 * Math.sin(k * 17 + v * 2) ** 2, up: 0.25, fall: 1.6, color: 'brown', seed: 569 + v }); }, { vary: 2 });
add('creak', 0.16, 1.2, (o, v) => voice(o, { dur: 1, pitch: [38, 52 + v * 6, 44], mouth: [[720, 7, 1], [1700, 8, 0.5]], amp: 0.6, breath: 0.02, jitter: 0.12, up: 0.2, fall: 0.8, seed: 571 + v }), { vary: 2 });
add('dropCave', 0.18, 0.9, (o, v) => { drops(o, 0, 0.05, 1, 577 + v, 0.8, 900, 1500); echo(o, 0.2, 0.34, 3); }, { vary: 3 });
add('farStone', 0.24, 1.6, (o, v) => { rubble(o, 0, 0.7, 9, 587 + v, 0.5, 240); dull(o, 1500); echo(o, 0.26, 0.3, 3); }, { vary: 3 });

// ---- What goes on all the time -------------------------------------------------------------------------------------
const loop = (id, gain, seconds, make, cross = 1) => add(id, gain, seconds + cross, make, { loop: true, cross });
loop('wind', 0.5, 11, (o) => { hiss(o, { dur: 12, freq: (k) => 330 + 150 * Math.sin(k * 6.283 * 2) + 70 * Math.sin(k * 6.283 * 5 + 1), q: 0.8, amp: (k) => 0.6 + 0.25 * Math.sin(k * 6.283 * 3) + 0.12 * Math.sin(k * 6.283 * 7), up: 0.01, fall: 1e9, color: 'pink', seed: 601 }); });
loop('gale', 0.5, 9, (o) => { hiss(o, { dur: 10, freq: (k) => 520 + 280 * Math.sin(k * 6.283 * 3) + 130 * Math.sin(k * 6.283 * 8), q: 1.6, amp: (k) => 0.6 + 0.35 * Math.sin(k * 6.283 * 4), up: 0.01, fall: 1e9, color: 'pink', seed: 607 }); hiss(o, { dur: 10, freq: (k) => 1100 + 300 * Math.sin(k * 6.283 * 2), q: 6, amp: 0.1, up: 0.01, fall: 1e9, seed: 611 }); });
loop('leaves', 0.55, 8, (o) => { hiss(o, { dur: 9, freq: (k) => 3300 + 900 * Math.sin(k * 6.283 * 2), q: 0.5, amp: (k) => (0.35 + 0.3 * Math.sin(k * 6.283 * 3) + 0.2 * Math.sin(k * 6.283 * 7 + 2)) ** 2 + 0.05, up: 0.01, fall: 1e9, seed: 613 }); crackle(o, 0, 9, 240, 617, 0.1, 2600, 6400); });
loop('rain', 0.42, 7, (o) => { hiss(o, { dur: 8, freq: 5200, q: 0.4, amp: 0.36, up: 0.01, fall: 1e9, seed: 619 }); hiss(o, { dur: 8, freq: 700, q: 0.6, amp: 0.2, up: 0.01, fall: 1e9, color: 'pink', seed: 631 }); grains(o, { dur: 7.9, count: 900, seed: 641 }, (b, s, r) => { const f = r.range(900, 3600); tone(b, { from: s, dur: 0.03, freq: [f, f * 1.3], amp: 0.12 * r(), up: 0.001, fall: 0.008 }); }); });
loop('river', 0.55, 7, (o) => { hiss(o, { dur: 8, freq: (k) => 620 + 90 * Math.sin(k * 6.283 * 5), q: 0.6, amp: 0.4, up: 0.01, fall: 1e9, color: 'pink', seed: 643 }); grains(o, { dur: 7.8, count: 520, seed: 647 }, (b, s, r) => { const f = r.range(300, 1500), d = r.range(0.03, 0.11); tone(b, { from: s, dur: d, freq: [f, f * 1.1, f * r.range(1.2, 1.8)], amp: 0.15 * r(), up: 0.004, fall: d * 0.4 }); }); });
loop('sea', 0.6, 13, (o) => { for (const [s, d, a, seed] of [[0, 6.4, 0.8, 653], [6.6, 6.8, 1, 659], [3.4, 5, 0.4, 661], [9.4, 4.6, 0.4, 663]]) hiss(o, { from: s, dur: d, freq: [300, 900, 2200, 700], q: 0.45, amp: (k) => a * Math.sin(Math.PI * Math.min(1, k)) ** 1.6, up: 0.01, fall: 1e9, color: 'pink', seed }); hiss(o, { dur: 14, freq: 180, q: 0.6, amp: 0.24, up: 0.01, fall: 1e9, color: 'pink', seed: 673 }); });
loop('crickets', 0.2, 6, (o) => { for (const [f, every, len, off, a] of [[4200, 0.52, 3, 0, 0.5], [4750, 0.7, 4, 0.21, 0.34], [3850, 1.17, 5, 0.4, 0.26]]) for (let s = off; s < 6.8; s += every) for (let i = 0; i < len; i++) tone(o, { from: s + i * 0.034, dur: 0.026, freq: f, amp: a, up: 0.005, fall: 0.012 }); });
loop('cicadas', 0.09, 6, (o) => { tone(o, { dur: 7, freq: 5100, amp: (k) => 0.4 + 0.25 * Math.sin(k * 6.283 * 2), up: 0.01, fall: 1e9, wave: 'tri', trem: [64, 0.9] }); hiss(o, { dur: 7, freq: 6200, q: 5, amp: 0.4, up: 0.01, fall: 1e9, seed: 677, flutter: [47, 0.7] }); });
loop('fire', 0.4, 5, (o) => { hiss(o, { dur: 6, freq: (k) => 380 + 110 * Math.sin(k * 6.283 * 7), q: 0.6, amp: 0.4, up: 0.01, fall: 1e9, color: 'pink', seed: 683, flutter: [7, 0.4] }); crackle(o, 0, 5.9, 120, 691, 0.7, 800, 4200); });
loop('gloom', 0.42, 10, (o) => { for (const [f, a, w] of [[55, 0.5, 0.13], [58.3, 0.36, 0.17], [82.4, 0.2, 0.1], [110.6, 0.12, 0.21]]) tone(o, { dur: 11, freq: f, amp: (k) => a * (0.7 + 0.3 * Math.sin(k * 11 * w * 6.283)), wave: 'soft', up: 0.01, fall: 1e9 }); hiss(o, { dur: 11, freq: (k) => 260 + 120 * Math.sin(k * 6.283 * 2), q: 3, amp: 0.16, up: 0.01, fall: 1e9, color: 'pink', seed: 701 }); });
loop('roll', 0.3, 3, (o) => { hiss(o, { dur: 3.5, freq: 240, q: 0.7, amp: 0.6, up: 0.01, fall: 1e9, color: 'pink', seed: 709 }); grains(o, { dur: 3.45, count: 90, seed: 719 }, (b, s, r) => hiss(b, { from: s, dur: 0.02, freq: r.range(500, 1700), q: 1.6, amp: 0.4 * r(), up: 0.001, fall: 0.006, seed: 1 + r() * 9999 })); }, 0.5);
loop('motor', 0.1, 3, (o) => { for (const [f, a] of [[110, 0.5], [220, 0.3], [331, 0.16], [552, 0.08]]) tone(o, { dur: 3.5, freq: f, amp: a, up: 0.01, fall: 1e9, trem: [11, 0.16] }); }, 0.5);
loop('grass', 0.26, 3, (o) => { grains(o, { dur: 3.4, count: 170, seed: 727 }, (b, s, r) => hiss(b, { from: s, dur: 0.05, freq: r.range(2200, 5600), q: 0.9, amp: 0.5 * r(), up: 0.012, fall: 0.012, seed: 1 + r() * 9999 })); }, 0.5);
loop('wade', 0.4, 3, (o) => { hiss(o, { dur: 3.5, freq: (k) => 760 + 260 * Math.sin(k * 6.283 * 6), q: 0.7, amp: (k) => 0.4 + 0.3 * Math.sin(k * 6.283 * 6), up: 0.01, fall: 1e9, color: 'pink', seed: 733 }); drops(o, 0, 3.4, 40, 739, 0.3, 400, 1300); }, 0.5);
loop('drone', 0.24, 2, (o) => { for (const [f, a] of [[196, 0.5], [198.5, 0.4], [392, 0.2], [590, 0.1]]) tone(o, { dur: 2.5, freq: f, amp: a, wave: 'soft', up: 0.01, fall: 1e9, vib: [6, 0.004] }); hiss(o, { dur: 2.5, freq: 1600, q: 0.7, amp: 0.12, up: 0.01, fall: 1e9, seed: 743 }); }, 0.5);

// ---- Voices of friends: the same words, each in its own voice ---------------------------------------------------------
/** `hz` how high, `mouth` the shape of it, `rough` how hoarse, `len` how slowly it speaks. */
const WHO = {
  emberMite: { hz: 620, len: 0.8, mouth: [[1500, 3, 1], [2700, 5, 0.5]], rough: [62, 0.4], breath: 0.2 }, sparkMoth: { hz: 980, len: 0.75, mouth: [[2300, 4, 1], [3600, 5, 0.6]], rough: [90, 0.5], breath: 0.1 },
  gnasherGrub: { hz: 210, len: 0.9, mouth: [[520, 2.5, 1], [1300, 4, 0.6]], rough: [36, 0.6], breath: 0.25 }, pebbleback: { hz: 108, len: 1.35, mouth: [[330, 2, 1], [860, 4, 0.5]], rough: [21, 0.5], breath: 0.15 },
  frostSnail: { hz: 470, len: 1.3, mouth: [[1000, 6, 1], [2600, 9, 0.7]], breath: 0.04 }, slickBeetle: { hz: 260, len: 0.8, mouth: [[900, 4, 1], [1800, 6, 0.5]], rough: [48, 0.7], breath: 0.1 },
  puddleSlug: { hz: 330, len: 1.1, mouth: [[600, 4, 1], [1200, 6, 0.5]], breath: 0.05 }, bee: { hz: 250, len: 0.9, mouth: [[1100, 3, 1], [2200, 5, 0.5]], rough: [25, 0.3], breath: 0.03 }, fox: { hz: 560, len: 0.8, mouth: [[1150, 3, 1], [2500, 5, 0.6]], breath: 0.18 }, any: { hz: 440, len: 1, mouth: [[950, 3, 1], [2100, 5, 0.5]], breath: 0.1 },
};
const SAYS = { yes: [0.26, [1, 1.28, 1.16]], happy: [0.42, [1, 1.45, 1.2, 1.6]], ouch: [0.24, [1.5, 1.25, 0.85]], call: [0.36, [0.9, 1.35, 1.3]], sleepy: [0.6, [1.05, 0.95, 0.74]] };
for (const [who, W] of Object.entries(WHO)) for (const [word, [len, line]] of Object.entries(SAYS)) add(`${who}.${word}`, word === 'ouch' ? 0.34 : 0.42, len * W.len * 1.9 + 0.1, (o, v) => {
  const r = dice(751 + v * 7 + W.hz), d = len * W.len, n = word === 'happy' || word === 'call' ? 2 : 1; for (let i = 0; i < n; i++) voice(o, { from: i * d * 0.8, dur: d * (n > 1 ? 0.75 : 1), pitch: line.map((k) => W.hz * k * r.range(0.95, 1.05) * (1 + i * 0.12)), mouth: W.mouth, rough: W.rough || null, breath: W.breath, amp: 0.8, up: 0.018, fall: d * 0.8, seed: 757 + v + i });
}, { vary: word === 'happy' ? 2 : 3, who });

export const RECIPES = R;
export const VOICES = Object.keys(WHO);
/** One version of a sound, ready to play: { data, rate }. */
export function make(id, v = 0) { const q = R[id], out = empty(q.seconds); q.make(out, v); return q.loop ? round(out, q.cross, 0.7) : done(out, 0.8); }
export { RATE };
