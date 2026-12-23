// The player: a small traveller in a cream hooded poncho with a big patched sack, modelled and
// animated in code. Metres, standing on the floor, facing +Z, about 1.7 m tall.

import * as THREE from 'three';
import { createKit, matt, shade, speck } from './scenery/kit.js';
import { blink } from './creatures/motion.js';
import { totalWeight, capacity } from '../core/sack.js';

const CREAM = '#f0dfb8', TEAL = '#1f7a78', BOOT = '#7a4527', TROUSER = '#4a3d55', SKIN = '#dfa274', HAIR = '#5a3423', CANVAS = '#96643f', ROLL = '#b08250', ROPE = '#d8bd86', DARK = '#17151d';
const DEG = Math.PI / 180, STEP = 0.8; // metres covered by one step
const v = (x, y, z) => new THREE.Vector3(x, y, z);

const K = createKit(900);
const root = K.joint('root'), hips = K.joint('hips', [0, 0.46, 0], root), body = K.joint('body', [0, 0.5, 0], root), head = K.joint('head', [0, 1.1, 0.02], body);
const legs = [1, -1].map((s) => K.joint(s > 0 ? 'legL' : 'legR', [s * 0.13, 0.46, 0], hips));
const arms = [1, -1].map((s) => K.joint(s > 0 ? 'armL' : 'armR', [s * 0.24, 0.97, 0.02], body));
const eyes = [1, -1].map((s) => K.joint(s > 0 ? 'eyeL' : 'eyeR', [s * 0.095, 1.27, 0.27], head));
const tail = K.joint('tail', [-0.16, 1.04, 0.14], body), sack = K.joint('sack', [0, 1.02, -0.2], body), net = K.joint('net', [-0.36, 0.62, 0.1], arms[1]);
const lumps = [0, 1, 2].map((i) => K.joint(`lump${i}`, [[0.26, 0.66, -0.55], [-0.24, 0.55, -0.62], [0.03, 0.85, -0.74]][i], sack));

/** A ring of points around the Y axis: `wide` and `deep` half-widths. */
const ring = (y, wide, deep, sides, { z = 0, wave = 0, id = 0 } = {}) => Array.from({ length: sides }, (_, i) => {
  const a = ((i + 0.5) / sides) * Math.PI * 2, q = 1 + (speck(id, i, 3) - 0.5) * 0.06;
  return v(Math.sin(a) * wide * q, y + (i % 2 ? wave : -wave), z + Math.cos(a) * deep * q);
});
const tone = (color, id, k = 0.12) => (r, i) => shade(color, (speck(id, r, i) - 0.5) * k);

// ---- Legs and boots ------------------------------------------------------------------------------
legs.forEach((bone, n) => {
  const x = n ? -0.13 : 0.13;
  K.tube([[x, 0.5, 0], [x, 0.24, 0]], [0.095, 0.085], tone(TROUSER, 1 + n), { bone, sides: 6 });
  K.skinRows([[v(x, 0.3, 0)], ring(0.3, 0.112, 0.112, 7).map((p) => p.add(v(x, 0, 0))), ring(0.23, 0.118, 0.118, 7).map((p) => p.add(v(x, 0, 0))), ring(0.13, 0.1, 0.12, 7, { z: 0.02 }).map((p) => p.add(v(x, 0, 0))), ring(0.075, 0.118, 0.18, 7, { z: 0.055 }).map((p) => p.add(v(x, 0, 0))), ring(0, 0.122, 0.185, 7, { z: 0.055 }).map((p) => p.add(v(x, 0, 0))), [v(x, 0, 0.05)]],
    (r, i) => shade(r < 2 ? '#a2663c' : r > 3 ? '#4d2c1c' : BOOT, (speck(n, r, i) - 0.5) * 0.14), { bone });
});

// ---- Poncho: wide at the hem, with a sage stripe ---------------------------------------------------
K.skinRows([[v(0, 1.12, 0)], ring(1.08, 0.13, 0.12, 12), ring(0.98, 0.27, 0.2, 12), ring(0.76, 0.35, 0.265, 12), ring(0.56, 0.405, 0.32, 12, { wave: 0.012 }), ring(0.5, 0.42, 0.335, 12, { wave: 0.014 }), ring(0.42, 0.435, 0.35, 12, { wave: 0.035 }), ring(0.44, 0.34, 0.27, 12, { wave: 0.03 }), [v(0, 0.62, 0)]],
  (r, i) => (r === 4 ? shade('#8fa07a', speck(r, i) * 0.12) : r > 5 ? '#8d7d61' : shade(CREAM, (speck(5, r, i) - 0.5) * 0.1 - r * 0.012)), { bone: body });
// Straps of the sack across the chest.
for (const s of [1, -1]) K.tube([[s * 0.17, 1.03, -0.12], [s * 0.175, 1.065, 0.02], [s * 0.19, 0.97, 0.15], [s * 0.215, 0.8, 0.215], [s * 0.3, 0.64, 0.2], [s * 0.385, 0.6, 0.02]], [0.03, 0.03, 0.03, 0.03, 0.03, 0.03], tone(BOOT, 9), { sides: 4, bone: body });
// Scarf, with a loose end that trails.
K.skinRows([ring(1.15, 0.15, 0.145, 10), ring(1.12, 0.215, 0.2, 10), ring(1.03, 0.225, 0.215, 10), ring(0.99, 0.16, 0.15, 10)], tone(TEAL, 10, 0.2), { bone: body });
K.tube([[-0.15, 1.06, 0.16], [-0.2, 0.93, 0.225], [-0.23, 0.78, 0.26]], [0.05, 0.062, 0.07], tone(TEAL, 11, 0.2), { sides: 4, bone: tail });

// ---- Head and hood ---------------------------------------------------------------------------------
const HEAD = [0.235, 0.225, 0.22], HC = v(0, 1.29, 0.04);
K.lit(0.22, () => K.ball(HEAD, SKIN, { bone: head, at: HC.toArray(), sides: 12, rows: 8, vary: 0.07 })); // the hood shades it
K.ball([0.262, 0.255, 0.235], tone(HAIR, 12, 0.2), { bone: head, at: [HC.x, HC.y + 0.01, HC.z - 0.05], sides: 12, rows: 8 });
const onHead = (x, y, lift = 0) => v(HC.x + x, HC.y + y, HC.z + HEAD[2] * Math.sqrt(Math.max(0, 1 - (x / HEAD[0]) ** 2 - (y / HEAD[1]) ** 2)) + lift);
[1, -1].forEach((s, n) => {
  const at = onHead(s * 0.09, -0.015, -0.008), q = new THREE.Quaternion().setFromUnitVectors(v(0, 1, 0), v(s * 0.42, 0, 1).normalize());
  const m = new THREE.Matrix4().compose(at, q, v(1, 1, 1));
  K.skinRows([[v(0, 0.022, 0)], ...[[0.013, 0.7], [-0.004, 1]].map(([y, k]) => Array.from({ length: 8 }, (_, i) => v(Math.sin((i / 8) * 6.283) * 0.038 * k, y, Math.cos((i / 8) * 6.283) * 0.05 * k)))], () => DARK, { bone: eyes[n], place: m });
  K.ball([0.012, 0.007, 0.014], '#ffffff', { bone: eyes[n], sides: 5, rows: 3, at: at.clone().add(v(0.012, 0.02, 0.022)).toArray() });
  K.ball([0.032, 0.012, 0.012], '#d98a68', { bone: head, sides: 6, rows: 3, at: onHead(s * 0.145, -0.075, -0.004).toArray() });
});
const smile = [-0.035, 0, 0.035].map((x) => onHead(x, -0.085 + x * x * 9, 0.001));
K.tube(smile, smile.map(() => 0.007), '#8a4a35', { sides: 4, bone: head });
// A fringe under the hood.
for (let i = 0; i < 5; i++) { const x = -0.13 + i * 0.065; K.tube([onHead(x * 0.9, 0.15, 0.02).toArray(), onHead(x, 0.09 - Math.abs(i - 2) * 0.012, 0.022).toArray(), onHead(x * 1.08, 0.045 - (i % 2) * 0.02, 0.008).toArray()], [0.045, 0.04, 0.01], tone(HAIR, 13 + i, 0.25), { sides: 4, bone: head }); }
// The hood goes around the back of the head, from a rim at the front to a soft point behind.
const hood = [[52, 1.06, 0.02], [56, 1.3, 0.035], [82, 1.36, 0], [112, 1.36, 0], [140, 1.34, -0.01]].map(([deg, k, fore], r) => Array.from({ length: 12 }, (_, i) => {
  const a = -((i + 0.5) / 12) * Math.PI * 2, t = deg * DEG, s = Math.sin(t) * k;
  return v(HC.x + Math.sin(a) * s * 0.245, HC.y + 0.01 + Math.cos(a) * s * 0.25 + (r > 2 ? (r - 2) * 0.014 : 0), HC.z + Math.cos(t) * k * 0.235 + fore);
}));
K.skinRows([...hood, [v(0, HC.y + 0.09, HC.z - 0.375)]], (r, i) => (r === 0 ? '#c8b58c' : shade(CREAM, (speck(20, r, i) - 0.5) * 0.12 - (r === 1 ? 0 : 0.02))), { bone: head });

// ---- Arms ------------------------------------------------------------------------------------------
arms.forEach((bone, n) => {
  const s = n ? -1 : 1;
  K.tube([[s * 0.22, 0.99, 0.02], [s * 0.32, 0.84, 0.03], [s * 0.36, 0.69, 0.07]], [0.085, 0.088, 0.075], tone(shade(CREAM, -0.1), 30 + n), { sides: 6, bone });
  K.tube([[s * 0.35, 0.72, 0.062], [s * 0.362, 0.665, 0.078]], [0.086, 0.084], tone(TEAL, 32 + n), { sides: 6, bone });
  K.ball([0.075, 0.085, 0.08], BOOT, { bone, at: [s * 0.37, 0.61, 0.095], sides: 6, rows: 5, vary: 0.16 });
});
// The net, only out while it is swung.
K.tube([[-0.36, 0.62, 0.06], [-0.36, 0.72, 1.05]], [0.02, 0.018], WOODEN(), { sides: 5, bone: net });
const hoop = Array.from({ length: 10 }, (_, i) => { const a = (i / 9) * 6.283; return v(-0.36 + Math.sin(a) * 0.3, 0.74 + Math.cos(a) * 0.03, 1.33 + Math.cos(a) * -0.3); });
K.tube(hoop, hoop.map(() => 0.016), ROPE, { sides: 4, bone: net });
const web = (k, y) => Array.from({ length: 10 }, (_, i) => { const a = (i / 10) * 6.283; return v(-0.36 + Math.sin(a) * 0.29 * k, 0.74 - y, 1.33 - Math.cos(a) * 0.29 * k); });
K.skinRows([web(1, 0), web(0.8, 0.2), web(0.3, 0.42), [v(-0.36, 0.26, 1.33)]], (r, i) => ((r + i) % 2 ? null : shade('#efe6cf', -0.05 * r)), { bone: net });
function WOODEN() { return tone('#a9743f', 40, 0.2); }

// ---- The sack: patched canvas, tied at the top, with a bedroll ---------------------------------------
const SC = v(0, 0, -0.39), sackRing = (y, r, id, sides = 11) => ring(y, r, r * 0.92, sides, { z: SC.z, id });
K.skinRows([[v(0, 1.1, SC.z)], sackRing(1.09, 0.13, 50), sackRing(1.02, 0.085, 51), sackRing(0.94, 0.19, 52), sackRing(0.8, 0.325, 53), sackRing(0.62, 0.39, 54), sackRing(0.45, 0.375, 55), sackRing(0.32, 0.27, 56), [v(0, 0.29, SC.z)]],
  (r, i) => shade(CANVAS, (speck(57, r, i) - 0.5) * 0.18 - (r > 5 ? 0.12 : 0)), { bone: sack });
K.skinRows([sackRing(1.045, 0.09, 58, 8), sackRing(1.035, 0.112, 59, 8), sackRing(1.0, 0.112, 60, 8), sackRing(0.99, 0.09, 61, 8)], tone(ROPE, 58, 0.2), { bone: sack });
for (const s of [1, -1]) K.tube([[s * 0.03, 1.02, SC.z - 0.09], [s * 0.09, 0.95, SC.z - 0.2], [s * 0.075, 0.87, SC.z - 0.29]], [0.017, 0.016, 0.014], ROPE, { sides: 4, bone: sack });
/** A patch sewn on the outside, facing `a` degrees round from the back. */
function patch(a, y, r, size, color, id, tilt = 0) {
  const m = K.place([Math.sin(a * DEG) * -r, y, SC.z - Math.cos(a * DEG) * r * 0.93], [0, (180 + a) * DEG, 0]).multiply(K.place([0, 0, 0.012], [-tilt * DEG, 0, (speck(id) - 0.5) * 0.5]));
  const c = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([x, yy], i) => v(x * size * (0.9 + 0.25 * speck(id, i)), yy * size * (0.85 + 0.25 * speck(id, i, 2)), 0));
  K.facet(c, color, sack, m); K.facet([v(0, 0, 0.006), c[1].clone().multiplyScalar(0.98), c[2].clone().multiplyScalar(0.98)], shade(color, 0.08), sack, m);
  for (let e = 0; e < 4; e++) for (const t of [0.25, 0.7]) { const p = c[e].clone().lerp(c[(e + 1) % 4], t), out = p.clone().normalize().multiplyScalar(0.013); K.tube([p.clone().sub(out).setZ(0.008), p.clone().add(out).setZ(0.004)], [0.0065, 0.0065], '#4d2f1f', { sides: 3, bone: sack, place: m }); }
}
patch(-42, 0.64, 0.385, 0.075, '#c9b186', 1); patch(18, 0.52, 0.392, 0.088, '#8fa07a', 2); patch(66, 0.6, 0.36, 0.066, '#d2a05e', 3); patch(-6, 0.79, 0.322, 0.055, '#c08d58', 4, 32);
lumps.forEach((bone, i) => { const at = [[0.26, 0.66, -0.55], [-0.24, 0.55, -0.62], [0.03, 0.85, -0.74]][i]; K.ball([0.13, 0.12, 0.13], shade(CANVAS, 0.06), { bone, at, sides: 7, rows: 5 }); });
// Bedroll across the top.
const roll = [-0.4, -0.385, 0.385, 0.4].map((x) => v(x, 1.2, SC.z + 0.05));
K.tube(roll, [0.115, 0.135, 0.135, 0.115], (r, i) => (r === 0 || r === 4 ? shade('#8a5f38', (i % 2) * 0.12) : shade(ROLL, (speck(70, r, i) - 0.5) * 0.14)), { sides: 9, bone: sack });
for (const s of [-1, 1]) { K.tube([v(s * 0.395, 1.2, SC.z + 0.05), v(s * 0.425, 1.2, SC.z + 0.05)], [0.055, 0.045], '#d8a96a', { sides: 7, bone: sack }); K.tube([v(s * 0.2 - 0.03, 1.2, SC.z + 0.05), v(s * 0.2 + 0.03, 1.2, SC.z + 0.05)], [0.146, 0.146], tone(ROPE, 71, 0.2), { sides: 9, bone: sack }); }

const clamp = (k) => Math.max(0, Math.min(1, k)), ease = (k) => k * k * (3 - 2 * k);

export function createPlayer() {
  const mat = matt({ rim: true }), { mesh, joints: j } = K.body(K.geometry(), mat), view = new THREE.Group();
  mesh.castShadow = mesh.receiveShadow = true;
  view.add(mesh);
  const did = { throw: 9, attack: 9, bend: 9, net: 9, land: 9 }; // seconds since each was last done
  let last = null, walked = 0, pace = 0, heading = 0, back = 1, air = 0, wasUp = false, lean = 0, load = 0;
  const swing = { x: 0, vx: 0, z: 0, vz: 0 }, before = { vx: 0, vz: 0 };

  return {
    view, mat, joints: j,
    act(name) { if (name in did) did[name] = 0; },
    /** `s`: { time, dt, vel, up (metres off the ground), yaw, charge (0 to 1 or null), load (0 to 1), upset (0 to 1), hurt (seconds since) } */
    pose(s) {
      const dt = Math.min(0.05, s.dt), t = s.time, speed = Math.hypot(s.vel[0], s.vel[2]), going = speed > 0.4;
      for (const k in did) did[k] += dt;
      walked += speed * dt;
      pace += ((going ? clamp(speed / 6) : 0) - pace) * Math.min(1, dt * 11);
      // Which way it is going, compared with the way it faces: +Z is ahead.
      const side = (s.vel[0] * Math.cos(s.yaw) - s.vel[2] * Math.sin(s.yaw)), ahead = (s.vel[0] * Math.sin(s.yaw) + s.vel[2] * Math.cos(s.yaw));
      if (going) { back = ahead < -0.3 * speed ? -1 : 1; const want = Math.atan2(side * back, Math.abs(ahead)); heading += (want - heading) * Math.min(1, dt * 10); } else heading *= 1 - Math.min(1, dt * 6);
      const up = s.up > 0.08;
      if (wasUp && !up) did.land = 0;
      wasUp = up; air += ((up ? 1 : 0) - air) * Math.min(1, dt * 14);
      const step = (walked / STEP) * Math.PI * back, run = pace * (1 - air), calm = 1 - pace;
      const land = Math.max(0, 1 - did.land / 0.24), hurt = Math.max(0, 1 - s.hurt / 0.3), dip = did.bend < 0.42 ? Math.sin((did.bend / 0.42) * Math.PI) : 0;

      j.root.scale.set(1 + land * 0.09, 1 - land * 0.15 - hurt * 0.08, 1 + land * 0.09);
      j.hips.rotation.y = heading;
      j.legL.rotation.x = Math.sin(step) * 0.85 * run + air * 0.7; j.legR.rotation.x = -Math.sin(step) * 0.85 * run - air * 0.35;
      j.legL.position.y = Math.max(0, Math.cos(step)) * 0.075 * run; j.legR.position.y = Math.max(0, -Math.cos(step)) * 0.075 * run;

      lean += ((ahead / 6) * 0.17 - lean) * Math.min(1, dt * 9);
      const breath = Math.sin(t * 2.2), bob = Math.abs(Math.cos(step)) * 0.06 * run;
      const wind = s.charge != null ? 0.35 + 0.65 * s.charge : 0, fling = did.throw < 0.4 ? 1 - ease(clamp(did.throw / 0.4)) : 0, flick = did.attack < 0.22 ? 1 - did.attack / 0.22 : 0;
      const sweep = did.net < 0.36 ? ease(did.net / 0.36) : null;
      j.body.position.y = 0.5 + bob + breath * 0.008 * calm - land * 0.05 - dip * 0.12;
      j.body.rotation.set(lean + dip * 0.55 + fling * 0.3 - wind * 0.1 - hurt * 0.2, Math.sin(step) * 0.13 * run + heading * 0.3 - wind * 0.45 + fling * 0.5 + (sweep != null ? 0.7 - sweep * 1.4 : 0), -side * 0.012 + Math.sin(step) * 0.035 * run);
      const glance = Math.sin(t * 0.5) * Math.sin(t * 0.21 + 1);
      j.head.rotation.set(-lean * 0.7 - dip * 0.3 + breath * 0.012 - fling * 0.12, glance * 0.35 * calm - j.body.rotation.y * 0.6, -Math.sin(step) * 0.03 * run);
      j.eyeL.scale.y = j.eyeR.scale.y = hurt > 0.2 ? 0.2 : Math.max(0.08, blink(t, 4.1));

      j.armL.rotation.set(-Math.sin(step) * 0.75 * run - air * 0.9 + dip * -0.7 + breath * 0.03 * calm, 0, 0.1 + air * 0.75 + wind * 0.25);
      const throwing = Math.max(wind, fling);
      j.armR.rotation.set(Math.sin(step) * 0.75 * run * (1 - throwing) - air * 0.9 * (1 - throwing) + dip * -0.7 + breath * 0.03 * calm - wind * (1 - fling) * 2.75 - fling * 1.5 * (1 - did.throw * 1.5) - flick * 1.5, 0, -0.1 - air * 0.75 * (1 - throwing) - wind * 0.15);
      j.net.scale.setScalar(sweep != null ? 1 : 0.0001);
      if (sweep != null) { j.armR.rotation.set(-1.0, 0, -0.15); j.armL.rotation.set(-1.0, 0, 0.1); }
      j.tail.rotation.set(-pace * 0.9 - air * 0.6 + Math.sin(t * 7) * 0.1 * pace + Math.sin(t * 1.7) * 0.04, 0, Math.sin(t * 5) * 0.12 * pace);

      // The sack hangs from the shoulders on a loose spring: speeding up, turning and landing all swing it.
      load += (s.load - load) * Math.min(1, dt * 5);
      const pushZ = ((s.vel[0] - before.vx) * Math.sin(s.yaw) + (s.vel[2] - before.vz) * Math.cos(s.yaw)), pushX = ((s.vel[0] - before.vx) * Math.cos(s.yaw) - (s.vel[2] - before.vz) * Math.sin(s.yaw));
      before.vx = s.vel[0]; before.vz = s.vel[2];
      swing.vx += pushZ * 0.28 + Math.cos(step * 2) * run * dt * 7 - (did.land < dt * 1.5 ? 2.2 : 0); swing.vz += pushX * 0.25 + Math.sin(step) * run * dt * 9;
      for (const [a, b] of [['x', 'vx'], ['z', 'vz']]) { swing[b] += (-swing[a] * 90 - swing[b] * 8) * dt; swing[a] = Math.max(-0.5, Math.min(0.5, swing[a] + swing[b] * dt)); }
      const size = 0.84 + load * 0.3, shiver = s.upset * Math.sin(t * 31) * 0.03;
      j.sack.scale.set(size * (1 + shiver), size * (1 - shiver + breath * 0.006), size * (1 + shiver));
      j.sack.rotation.set(Math.max(-0.12, swing.x) - lean * 0.4, 0, swing.z + s.upset * Math.sin(t * 9) * 0.05);
      j.sack.position.z = -0.17;
      for (let i = 0; i < 3; i++) { // something inside pushes now and then, more when it is upset
        const beat = Math.max(0, Math.sin(t * (1.1 + s.upset * 5) + i * 2.1)) ** (8 - s.upset * 5), out = s.load > 0 ? beat * (0.35 + s.upset * 0.75) : 0;
        j[`lump${i}`].scale.setScalar(0.55 + out * 0.6);
      }
    },
  };
}

/** How full the sack is, and how upset what is in it, both 0 to 1. */
export function sackState(db, sim) {
  const items = sim.sack.items, worst = items.reduce((k, it) => Math.max(k, it.agitation || 0), 0);
  return { load: clamp(totalWeight(sim.sack) / capacity(db, sim.sack)), upset: clamp(worst) };
}
