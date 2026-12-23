// How every creature of the library moves. Nothing here belongs to one creature: a plan (quad, biped, bird, hop,
// crawl, fly, swim, float, roll, rooted, blob) moves whichever joints a body has, by their names (see
// art/blender/nature/beastkit.py). It reads the same `motion` as the creatures of the game (creatures/motion.js),
// so steps follow the ground covered and a strike lands when the rules say so. Three more, from 0 to 1, are for
// scenes outside a fight: `sleep`, `cheer` and `fly`.

import * as THREE from 'three';
import { feel, gait, DEG } from '../creatures/parts.js';

const { sin, cos, max, min, abs, asin, PI } = Math, QA = new THREE.Quaternion(), QB = new THREE.Quaternion(), QC = new THREE.Quaternion(), Y = new THREE.Vector3(0, 1, 0), Z = new THREE.Vector3(0, 0, 1);
const SIDES = [['L', 1], ['R', -1]], mix = (a, b, k) => a + (b - a) * k, smooth = (k) => k * k * (3 - 2 * k);

/** Works out once what the plans need to know about a body: which legs, tails and arms it has, and how large it is. */
export function study(kind) {
  const at = Object.fromEntries(kind.joints.map(([n, p]) => [n, p])), names = Object.keys(at), legs = [], n = (re) => names.filter((k) => re.test(k)).sort();
  for (const k of n(/^leg[LR]\d$/)) { const side = k[3] === 'L' ? 1 : -1, row = Number(k[4]); legs.push({ leg: k, shin: k.replace('leg', 'shin'), side, row, long: max(0.01, at[k][1]) }); }
  const rows = max(0, ...legs.map((l) => l.row)) + 1, threads = {};
  for (const k of n(/^t\d+_\d+$/)) { const [, i, q] = k.match(/^t(\d+)_(\d+)$/).map(Number); (threads[i] ||= [])[q] = k; }
  return { plan: kind.plan, at, legs, rows, tail: n(/^tail\d$/), stem: n(/^stem\d$/), rotors: n(/^rotor\d$/), leaves: n(/^leaf\d$/), threads: Object.values(threads), eyes: n(/^eye/), high: at.body?.[1] ?? 0.2, size: Math.max(...kind.size), ...kind.how };
}

/** Bends a leg that hangs straight down. `turn` is where it is in its step. */
function step(j, l, turn, amp, run, lift = 1) {
  const g = gait(turn), up = g.lift * run * lift; j[l.leg].rotation.x = -g.reach * amp * run - up * 0.38; if (j[l.shin]) j[l.shin].rotation.x = up * 0.95;
}
/** How far a leg swings so its foot stays where it stands. */
const swing = (B, l) => asin(min(0.85, B.stride / 2 / l.long));

/** A folded wing opens sideways. `open` 0 to 1, `flap` in radians. */
function unfold(bone, side, open, flap) { bone.quaternion.copy(QA.setFromAxisAngle(Z, side * flap)).multiply(QB.setFromAxisAngle(Y, -side * open * 1.15)).multiply(QC.setFromAxisAngle(Z, side * open * 1.35)); }
/** A wing that was made open folds back along the body. */
function foldBack(bone, side, open, flap) { bone.quaternion.copy(QA.setFromAxisAngle(Z, side * (flap + (1 - open) * 0.35))).multiply(QB.setFromAxisAngle(Y, side * (1 - open) * 1.2)); }

const PLANS = {
  quad(j, B, f, m, s) {
    const long = B.legs[0]?.long || 0.2, sway = B.sway || 0;
    for (const l of B.legs) step(j, l, f.step + ((l.side > 0) === (l.row % 2 === 0) ? 0 : PI), swing(B, l), f.run);
    const low = f.back * 0.16 + f.hurt * 0.14 + s * 0.6 - f.hop * 0.35;
    j.body.position.y += long * (abs(sin(f.step)) * 0.09 * f.run - low + f.breath * 0.012 * f.calm); j.body.position.z += long * (f.fore * 0.55 - f.back * 0.35);
    j.body.rotation.set((f.back * 7 - f.fore * 9 + sin(f.step * 2) * 1.6 * f.run - f.hop * 14) * DEG, sin(f.step) * (2 + sway * 9) * f.run * DEG, sin(f.step) * 2.4 * f.run * DEG + s * 0.06);
    if (sway) for (const [k, n] of B.tail.entries()) j[n].rotation.y -= sin(f.step - 0.7 - k * 0.6) * sway * 0.3 * f.run;
    // Feet stay down while the body leans back or lies down.
    if (low > 0.001) for (const l of B.legs) { const k = min(1, low * 1.35), a = Math.acos(max(0.08, 1 - k * 0.92)); j[l.leg].rotation.x -= a; if (j[l.shin]) j[l.shin].rotation.x += a * 1.05; }
  },
  biped(j, B, f, m, s) {
    const long = B.legs[0]?.long || 0.4, heavy = B.heavy || 0;
    for (const l of B.legs) { step(j, l, f.step + (l.side > 0 ? 0 : PI), swing(B, l), f.run, B.lift ?? 1.1); }
    const low = f.back * 0.07 + f.fore * 0.12 + f.hurt * 0.12 + s * 0.55 - f.hop * 0.2;
    j.body.position.y += long * (abs(sin(f.step)) * (0.07 + heavy * 0.05) * f.run - low + f.breath * 0.012); j.body.position.z += long * (f.fore * 0.32 - f.back * 0.16);
    j.body.rotation.set((f.fore * 16 - f.back * 12 + 4 * f.run + s * 14) * DEG, (sin(f.step) * 7 * f.run + f.glance * 4 * f.calm) * DEG, sin(f.step) * (2 + heavy * 4) * f.run * DEG);
    if (low > 0.001) for (const l of B.legs) { const a = Math.acos(max(0.1, 1 - min(1, low * 1.2))); j[l.leg].rotation.x -= a; if (j[l.shin]) j[l.shin].rotation.x += a * 1.7; }
    for (const [n, side] of SIDES) {
      const arm = j[`arm${n}`], fore = j[`fore${n}`]; if (!arm) continue;
      const both = B.fists ? 1 : side < 0 ? 1 : 0.25, wave = f.cheer * (2.5 + sin(f.t * 9 + side) * 0.35);
      arm.rotation.set(sin(f.step + (side > 0 ? PI : 0)) * -0.5 * f.run - f.back * 2.5 * both - f.fore * 1.05 * both - s * 0.3 - wave, 0, side * (0.05 + f.breath * 0.025 + f.back * 0.25 + f.hurt * 0.4));
      if (fore) fore.rotation.x = -0.25 - 0.3 * f.run - f.back * 0.8 * both + f.fore * 0.2 - s * 0.6;
    }
    if (B.spread && f.fly) { j.body.rotation.x += f.fly * 0.75; if (j.neck) j.neck.rotation.x -= f.fly * 0.35; if (j.head) j.head.rotation.x -= f.fly * 0.35; if (j.tail0) j.tail0.rotation.x -= f.fly * 0.62; j.body.position.y += f.fly * long * (0.55 + sin(f.t * B.flap * 1.6 - 1) * 0.08); for (const l of B.legs) { j[l.leg].rotation.x += f.fly * 0.7; if (j[l.shin]) j[l.shin].rotation.x += f.fly * 0.5; } }
    wings(j, B, f, m, s);
  },
  bird(j, B, f, m, s) {
    const long = B.legs[0]?.long || 0.1, air = f.fly;
    for (const l of B.legs) { const g = gait(f.step + (l.side > 0 ? 0 : PI)); j[l.leg].rotation.x = mix(-g.reach * swing(B, l) * f.run, 1.2, air); j[l.leg].position.y += g.lift * long * 0.35 * f.run * (1 - air); }
    const peck = f.fore, duck = B.swims && m.swim ? B.swims : 0;
    j.body.position.y += long * (abs(sin(f.step)) * 0.1 * f.run - s * 0.75 - f.back * 0.12) + air * (0.05 + sin(f.t * B.flap * 2) * 0.02) - duck + (duck ? sin(f.t * 1.7) * 0.008 : 0) + max(0, sin(f.t * 8)) * f.cheer * long * 0.6;
    j.body.rotation.set((peck * 26 - f.back * 14 + air * 22 - s * 6) * DEG, 0, (duck ? sin(f.t * 1.3) * 3 : sin(f.step) * 7 * f.run * (1 - air)) * DEG);
    // The head holds still while the body goes on, then catches up.
    if (j.head && !B.still) { j.head.position.z += sin(f.step * 2) * long * 0.22 * f.run * (1 - air); j.head.position.y -= s * long * 0.3; }
    wings(j, B, f, m, s);
  },
  hop(j, B, f, m, s) {
    const k = (((m.walked / B.stride) % 1) + 1) % 1, jump = max(k < 0.6 ? sin((k / 0.6) * PI) : 0, 0) * f.run, rise = k < 0.6 ? cos((k / 0.6) * PI) * f.run : 0, land = k >= 0.6 ? sin(((k - 0.6) / 0.4) * PI) * f.run : 0, joy = f.cheer * abs(sin(f.t * 7));
    j.body.position.y += B.high * (jump * (B.leap || 1) - land * 0.16 - f.back * 0.2 - s * 0.32 + joy * 0.9 + f.breath * 0.012) + f.fore * B.high * 0.35; j.body.position.z += B.high * (f.fore * 0.9 - f.back * 0.3);
    j.body.rotation.x = (-rise * 24 + f.back * 8 - f.fore * 12 + land * 5) * DEG; const wide = 1 + land * 0.1 + f.hurt * 0.14 + f.back * 0.07 + s * 0.05; j.body.scale.set(wide, 2 - wide + jump * 0.05, wide);
    for (const l of B.legs) { const out = jump + joy; j[l.leg].rotation.x = l.row ? out * 1.15 - land * 0.2 : -out * 0.75; if (j[l.shin]) j[l.shin].rotation.x = -out * 1.0; }
    if (B.puff && j.jaw) { const p = max(0, sin(f.t * 0.9)) ** 6 * max(0, sin(f.t * 11) * 0.5 + 0.5) * f.calm * (1 - s); j.jaw.scale.set(1 + p * 0.12, 1 + p * 0.65, 1 + p * 0.1); }
  },
  crawl(j, B, f, m, s) {
    for (const l of B.legs) {
      const g = gait(f.step + (l.row % 2 ? PI : 0) + (l.side > 0 ? 0 : PI)), out = max(0.05, abs(B.at[l.shin]?.[0] ?? B.at[l.leg][0]) + 0.02), amp = asin(min(0.6, B.stride / 2 / (out * 1.7))), idle = sin(f.t * 1.7 + l.row * 2 + l.side) * 0.02 * f.calm, rear = l.row === 0 ? f.back * (B.rear ?? 0.9) : 0;
      j[l.leg].rotation.set(0, l.side * -(g.reach * amp * f.run + rear * 0.2), l.side * (g.lift * 0.42 * f.run + idle + rear + s * 0.45 + f.cheer * max(0, sin(f.t * 10 + l.row * 2 + l.side)) * 0.35));
      if (j[l.shin]) j[l.shin].rotation.z = l.side * (g.lift * 0.25 * f.run - rear * 0.5 - s * 0.75);
    }
    j.body.position.y += B.high * (sin(f.step * 2) * 0.03 * f.run + f.back * 0.12 - f.hurt * 0.25 - s * 0.35 + f.breath * 0.02 * f.calm - f.hop * -0.3); j.body.position.z += B.high * (f.fore * 0.9 - f.back * 0.35);
    j.body.rotation.set((f.fore * 9 - f.back * 14) * DEG, sin(f.step) * 2 * f.run * DEG, 0);
    for (const [n, side] of SIDES) {
      const arm = j[`arm${n}`], fore = j[`fore${n}`]; if (!arm) continue;
      arm.rotation.set(-f.back * 0.7 - f.cheer * (0.7 + sin(f.t * 9 + side) * 0.3), side * (f.back * 0.5 - f.fore * 0.6 + sin(f.t * 1.3 + side) * 0.08 * f.calm - s * 0.4), side * (f.breath * 0.03 + f.run * 0.12)); if (fore) fore.rotation.set(-f.back * 0.5 + f.fore * 0.3, side * (-f.back * 0.4 + f.fore * 0.4 + sin(f.t * 2.1 + side) * 0.07), 0);
    }
  },
  fly(j, B, f, m, s) {
    const high = B.hover * (1 - s), bob = sin(f.t * 2.4) * 0.06 * B.hover;
    j.body.position.y += high + bob * (1 - s) - f.back * -0.12 * B.hover - f.hurt * 0.2 * B.hover + f.cheer * abs(sin(f.t * 6)) * 0.3 * B.hover; j.body.position.z += (f.fore * 0.5 - f.back * 0.25) * B.size * 0.6;
    j.body.rotation.set((f.run * 14 + f.fore * 22 - f.back * 20 + sin(f.t * 2.4) * 3) * DEG * (1 - s), 0, (-m.turning * 24 + sin(f.t * 1.3) * 3 * f.calm) * DEG * (1 - s));
    for (const l of B.legs) j[l.leg].rotation.x = 0.35 * f.run + sin(f.t * 3 + l.row) * 0.06;
    for (const n of B.rotors) j[n].rotation.y = f.t * 34 * (1 - s);
    const beat = sin(f.t * B.flap);
    for (const [n, side] of SIDES) for (const [w, lag] of [['wing', 0], ['wing2', 0.8]]) { const b = j[w + n]; if (!b) continue; if (w === 'wing') foldBack(b, side, 1 - s * 0.95, beat * 0.62 * (1 - s) + 0.12); else b.rotation.z = side * (sin(f.t * B.flap - lag) * 0.42 * (1 - s)); }
  },
  swim(j, B, f, m, s) {
    const go = f.t * (3 + 5 * f.run), w = 0.16 + 0.16 * f.run;
    j.body.position.y += B.hover + sin(f.t * 1.2) * 0.02 * B.size; j.body.position.z += (f.fore * 0.6 - f.back * 0.25) * B.size * 0.5; j.body.rotation.set(0, sin(go) * w * 0.5, -m.turning * 0.3); if (j.head) j.head.rotation.y = -sin(go + 0.5) * w * 0.4;
    B.tail.forEach((n, i) => { j[n].rotation.y = sin(go - 0.9 - i * 0.8) * w * (1.4 + i * 0.6); });
    for (const [n, side] of SIDES) if (j[`wing${n}`]) j[`wing${n}`].rotation.set(sin(f.t * 2.6 + side) * 0.2, side * 0.3 * f.run, side * sin(f.t * 2.6) * 0.25);
  },
  float(j, B, f, m, s) {
    const pulse = sin(f.t * 2.2), beat = max(0, pulse) ** 2;
    j.body.position.y += B.hover * (1 - s * 0.7) + sin(f.t * 2.2 - 0.9) * 0.05 * B.size + (f.back * 0.12 - f.fore * 0.1) * B.size; j.body.position.z += (f.fore * 0.45 - f.back * 0.2) * B.size; j.body.rotation.set((f.run * 16 + f.fore * 24 - f.back * 16) * DEG, sin(f.t * 0.6) * 0.12, (sin(f.t * 1.1) * 4 - m.turning * 14) * DEG);
    if (B.pulse) { const k = beat * 0.1 * B.pulse; j.bell?.scale.set(1 + k, 1 - k * 1.1, 1 + k); }
    B.threads.forEach((line, i) => { const a = (i / B.threads.length) * PI * 2; line.forEach((n, k) => { const w = sin(f.t * 2.2 - k * 0.9 - 0.8 + i * 0.25) * 0.13; j[n].rotation.set(w * cos(a) + f.run * 0.2 - f.fore * 0.5 * (k + 1) * 0.6 + f.back * 0.2, 0, -w * sin(a) + sin(f.t * 1.3 + i * 2 + k) * 0.06); }); });
    for (const [n, side] of SIDES) { const arm = j[`arm${n}`]; if (arm) arm.rotation.set(-0.15 - f.back * 1.9 - f.fore * 1.2 + sin(f.t * 1.8 + side) * 0.1 - f.cheer * 2.2, 0, side * (0.18 + sin(f.t * 1.5 + side) * 0.08)); }
  },
  roll(j, B, f, m, s) {
    j.ball.rotation.x = m.walked / B.radius; j.body.position.y += abs(sin(f.t * 7)) * f.cheer * B.radius * 0.7 - f.hurt * 0.05 * B.radius; j.body.position.z += (f.fore * 0.6 - f.back * 0.4) * B.radius; j.body.rotation.set((f.run * 5 - f.back * 16 + f.fore * 12) * DEG, sin(f.t * 0.8) * 0.12 * f.calm, (-m.turning * 12 + sin(f.t * 1.4) * 2.4 * f.calm) * DEG);
  },
  rooted(j, B, f, m, s) {
    const n = B.stem.length;
    B.stem.forEach((k, i) => { const w = (i + 1) / n; j[k].rotation.set((-f.back * 34 * (B.rears ?? 1) * (i ? 1 : 0.5) + f.fore * (i < n - 1 ? 40 : 14) + sin(f.t * 1.2 - i * 0.7) * 3.4 + s * 22 + f.hurt * -16 * w) * DEG, i ? 0 : f.glance * 0.5 * f.calm * (B.turns ?? 1), (sin(f.t * 0.9 - i * 0.6) * 5 + sin(f.t * 8 + i) * f.cheer * 9) * DEG); });
    B.leaves.forEach((k, i) => { j[k].rotation.x = sin(f.t * 1.1 + i * 1.8) * 0.05; j[k].rotation.z = cos(f.t * 0.9 + i * 1.8) * 0.05; });
  },
  blob(j, B, f, m, s) {
    const k = (((m.walked / B.stride) % 1) + 1) % 1, air = k < 0.5 ? sin(k * 2 * PI) * f.run : 0, flat = k >= 0.5 ? sin((k - 0.5) * 2 * PI) * f.run : 0, joy = f.cheer * abs(sin(f.t * 6)), jig = sin(f.t * 3.1) * 0.025 * f.calm;
    j.body.position.y += B.high * (air * 0.5 + joy * 0.6 + f.fore * 0.2); j.body.position.z += B.high * (f.fore * 1.0 - f.back * 0.35); const w = 1 + flat * 0.16 - air * 0.08 + f.back * 0.18 - f.fore * 0.1 + f.hurt * 0.22 + s * 0.22 + jig - joy * 0.08; j.body.scale.set(w, 1 / (w * w) ** 0.75, w); j.body.rotation.x = (f.fore * 14 - f.back * 6 - air * 6) * DEG;
    for (const l of B.legs) step(j, l, f.step + (l.side > 0 ? 0 : PI) + l.row * PI, 0.4, f.run);
  },
};

/** Wings of something that walks: folded at rest, open in the air, half open before a strike. */
function wings(j, B, f, m, s) {
  const open = min(1, f.fly + f.back * 0.7 + f.cheer * 0.8 + f.hurt * 0.3), beat = f.fly > 0.02 || f.cheer > 0.02 ? sin(f.t * (B.flap || 8) * 1.6) * 0.75 * max(f.fly, f.cheer * 0.8) : f.breath * 0.02;
  for (const [n, side] of SIDES) { const b = j[`wing${n}`]; if (b) (B.spread ? foldBack : unfold)(b, side, open, beat); const tip = j[`tip${n}`]; if (tip) tip.quaternion.copy(QA.setFromAxisAngle(Z, side * beat * 0.6)).multiply(QB.setFromAxisAngle(Y, side * (1 - open) * 0.9)); }
}

/** Puts every joint where it belongs at this moment. `B` comes from study(). */
export function poseBeast(j, B, plan, m) {
  for (const b of Object.values(j)) { b.position.copy(b.userData.rest); b.rotation.set(0, 0, 0); b.scale.set(1, 1, 1); }
  const s = smooth(min(1, max(0, m.sleep || 0))), f = feel(m, B.stride || 0.3, 3.4 + B.size % 1); if (!j.body) return;
  // In the air on its own strength, or thrown: legs tuck in.
  Object.assign(f, { cheer: m.cheer || 0, fly: max(m.fly || 0, 0), hop: min(1, max(0, m.rising) * 0.25) }); if (s) { f.breath = sin(f.t * 1.1) * 1.8; f.glance *= 1 - s; f.back *= 1 - s; f.fore *= 1 - s; }
  B.tail.forEach((n, i) => { j[n].rotation.set((sin(f.t * 1.1 + i * 0.5) * 3 * f.calm - f.back * 9 + f.run * (B.tailUp ?? 5)) * DEG, sin(f.t * (2 + f.run * 4 + f.cheer * 9) - i * 0.7) * (0.12 + 0.1 * f.run + 0.3 * f.cheer) * (1 - s) + s * 0.75, 0); });
  PLANS[plan]?.(j, B, f, m, s);
  if (j.neck) j.neck.rotation.x += (f.back * -16 + f.fore * 20 + f.breath * 1.2 + sin(f.step * 2) * 3 * f.run + s * 34) * DEG;
  if (j.head) { j.head.rotation.x += (-f.back * 13 + f.fore * 10 + f.breath * 1.6 * f.calm + s * 24 - f.cheer * 10) * DEG; j.head.rotation.y += (f.glance * 26 * f.calm + m.turning * 14) * DEG; j.head.rotation.z += (f.glance * 7 * f.calm + sin(f.t * 7) * f.cheer * 7) * DEG; }
  if (j.jaw) j.jaw.rotation.x += (f.back * (B.bite || 30) - f.fore * 4 + 2 + max(0, sin(f.t * 0.7 + 2)) ** 14 * 16 * f.calm * (1 - s) + f.cheer * 12) * DEG;
  if (j.jawTop) j.jawTop.rotation.x -= (f.back * (B.bite || 30) + f.breath * 2) * DEG;
  for (const [n, side] of SIDES) if (j[`ear${n}`]) j[`ear${n}`].rotation.set((f.back * 26 + f.hurt * 30 + f.run * (B.plan === 'hop' ? 40 : 12) + s * 20) * DEG, 0, side * (max(0, sin(f.t * 1.9 + side * 1.3)) ** 18 * -0.4 + f.breath * -0.02));
  for (const n of B.eyes) j[n].scale.y = max(0.07, f.lid * (1 - s));
}
