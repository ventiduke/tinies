// How every robot of the player moves. What the state says is the same for all of them (speed, a jump, a throw, being
// hurt); how it stands on the ground is its own: a ball that rolls, two tracks, or one wheel. Joints that a robot
// does not have are left out. The shapes are in ../player.js (ball) and art/blender/nature/players.py.

import * as THREE from 'three';
import { blink } from '../creatures/motion.js';

const v = (x, y, z) => new THREE.Vector3(x, y, z), clamp = (k) => Math.max(0, Math.min(1, k)), ease = (k) => k * k * (3 - 2 * k), X_AXIS = v(1, 0, 0), UP = v(0, 1, 0), near = (a) => Math.atan2(Math.sin(a), Math.cos(a));

/** What sets them apart. `lean` and `bank`: how far it leans ahead and to the side; `sway` while standing; `spring`: how
 *  far the body goes up and down on it; `sink`: how low it gets when it ducks; `arms`: how they hang, ahead and out. */
const KINDS = {
  ball: { lean: 1, bank: 1, sway: 1, spring: 1, sink: 1, dive: 1, arms: [0, 0] },
  tracks: { lean: 0.42, bank: 0.3, sway: 0.25, spring: 0.55, sink: 0.35, dive: 0.5, arms: [-0.3, 0.13] },
  wheel: { lean: 0.95, bank: 1.15, sway: 0.9, spring: 0.35, sink: 0.25, dive: 0.95, arms: [-0.06, 0.06] },
};
const BALL = 0.152;
/** Plates that pass too quickly seem to stand still or run backwards, so what rolls is held back a little. */
const seen = (speed, most) => most * Math.tanh(speed / most);

/** `made`: { kind, joints, how, cape }. Returns { act(name), pose(s) }. */
export function createPlayerMotion({ kind, joints: j, how = {}, cape = null }) {
  const N = KINDS[kind], list = (name) => { const out = []; for (let i = 0; j[`${name}${i}`]; i++) out.push(j[`${name}${i}`]); return out; };
  const eyes = list('eye'), lenses = list('lens'), gears = list('gear'), needles = (how.needles || []).map(([name, axis]) => ({ bone: j[name], axis: v(...axis) })), plates = { L: list('plateL'), R: list('plateR') }, cogs = { L: list('cogL'), R: list('cogR') };
  const did = { throw: 9, attack: 9, bend: 9, net: 9, land: 9 }; // seconds since each was last done
  let dive = 0, hang = 0, low = 0, pace = 0, air = 0, wasUp = false, load = 0, yaw = null, aim = 0, far = 0, turnedBy = 0;
  // Springs: the lean (ahead and to the side), the way up and down, and what hangs on it.
  const spring = () => ({ at: 0, v: 0 }), leanX = spring(), leanZ = spring(), rod = spring(), swingX = spring(), swingZ = spring(), before = { x: 0, z: 0 }, q = new THREE.Quaternion(), axis = v(0, 0, 0), way = { L: 0, R: 0 };
  const pull = (s, to, stiff, damp, dt, most) => { s.v += ((to - s.at) * stiff - s.v * damp) * dt; s.at = Math.max(-most, Math.min(most, s.at + s.v * dt)); return s.at; };

  /** The ball rolls with the ground. */
  function rollBall(m) {
    const roll = Math.hypot(m.ahead, m.side) / BALL, turn = 17 * Math.tanh(roll / 17) * m.dt * (1 - air * 0.5);
    if (turn > 1e-5) { axis.set(m.ahead, 0, -m.side).normalize(); j.ball.quaternion.premultiply(q.setFromAxisAngle(axis, turn)); }
    if (m.turned) j.ball.quaternion.premultiply(q.setFromAxisAngle(UP, -m.turned));
    if (m.calm > 0.01 && m.dt) j.ball.quaternion.premultiply(q.setFromAxisAngle(X_AXIS, Math.cos(m.t * 1.35) * 0.09 * m.calm * m.dt));
    j.ball.position.y = BALL - Math.max(0, rod.at) * 0.5;
  }
  /** Tracks and wheels only run ahead and back, so they turn under the body to where it goes. Returns how far they ran. */
  function steer(m) {
    const speed = Math.hypot(m.ahead, m.side); let to = 0, back = 1;
    if (speed > 0.4) { to = Math.atan2(m.side, m.ahead); if (Math.abs(to) > Math.PI / 2 + (Math.abs(aim) > 1.2 ? 0.2 : 0)) { to = near(to + Math.PI); back = -1; } }
    const was = aim; aim += near(to - aim) * Math.min(1, m.dt * (speed > 0.4 ? 11 : 5)); aim = near(aim); j.base.rotation.y = aim;
    turnedBy = near(aim - was) + m.turned; return back * Math.cos(near(to - aim)) * seen(speed, 2.3) * m.dt * (1 - air * 0.45);
  }
  function runTracks(m) {
    const gone = steer(m), P = how.path, n = P.length, long = how.round;
    for (const s of ['L', 'R']) {
      way[s] += gone - (s === 'L' ? 1 : -1) * Math.max(-0.035, Math.min(0.035, turnedBy * how.reach)); // turning on the spot, one goes ahead and one back
      const pitch = long / plates[s].length, off = ((way[s] % pitch) + pitch) % pitch / long * n;
      plates[s].forEach((bone, i) => { // all plates are alike, so each only goes as far as the next one was
        const at = i * 4 + off, k = Math.floor(at), f = at - k, a = P[k % n], b = P[(k + 1) % n], R = bone.userData.rest, o = P[i * 4];
        bone.position.set(R.x, R.y + a[0] + (b[0] - a[0]) * f - o[0], R.z + a[1] + (b[1] - a[1]) * f - o[1]); bone.rotation.x = near(a[2] - o[2]) + near(b[2] - a[2]) * f;
      });
      cogs[s].forEach((bone, i) => { bone.rotation.x = way[s] / (i < 3 ? 0.085 : 0.05); });
    }
    // Setting off lifts its nose a little, braking dips it.
    j.base.rotation.x = Math.max(-0.07, Math.min(0.07, -leanX.v * 0.018)) + Math.sin(m.t * 27) * 0.0025 * pace * (1 - air);
  }
  function runWheel(m) {
    way.L += steer(m) + Math.cos(m.t * 1.35) * 0.02 * m.calm * m.dt; j.wheel.rotation.x = way.L / how.radius;
    j.carriage.rotation.x = j.tilt.rotation.x * Math.cos(aim); // what holds the body slides along the rim as it leans
    for (const s of ['L', 'R']) cogs[s].forEach((bone) => { bone.rotation.x = way.L / 0.034; });
    // The gyroscope stays level, whatever the body does, and its heart spins faster the faster it goes.
    j.gimbal.rotation.set(-(j.tilt.rotation.x + j.body.rotation.x) * 0.9 + Math.sin(m.t * 0.9) * 0.05, 0, -(j.root.rotation.z + j.body.rotation.z) * 0.9 + Math.cos(m.t * 0.7) * 0.05);
    far += (0.9 + Math.min(9, m.speed * 1.6)) * m.dt; j.core.rotation.set(far, far * 0.31, 0);
    gears.forEach((bone, i) => { const [ax, k] = how.gears[i]; bone.rotation[ax] = (way.L * 9 + far * 0.35) * k; });
  }

  return {
    act(name) { if (name in did) did[name] = 0; },
    /** `s`: { time, dt, vel, up (metres off the ground), yaw, charge (0 to 1 or null), load (0 to 1), upset (0 to 1), hurt (seconds since), dash, glide, sneak, hood (0 on to 1 thrown back), gust (wind from ahead) } */
    pose(s) {
      const dt = Math.min(0.05, s.dt), t = s.time, bare = s.hood || 0, speed = Math.hypot(s.vel[0], s.vel[2]);
      for (const k in did) did[k] += dt;
      pace += ((speed > 0.4 ? clamp(speed / 6) : 0) - pace) * Math.min(1, dt * 9);
      // Its speed as it sees it: +X to its left, +Z ahead.
      const side = s.vel[0] * Math.cos(s.yaw) - s.vel[2] * Math.sin(s.yaw), ahead = s.vel[0] * Math.sin(s.yaw) + s.vel[2] * Math.cos(s.yaw);
      const turned = yaw == null ? 0 : near(s.yaw - yaw); yaw = s.yaw;
      const up = s.up > 0.08; if (wasUp && !up) did.land = 0;
      wasUp = up; air += ((up ? 1 : 0) - air) * Math.min(1, dt * 14);
      const calm = (1 - pace) * (1 - air), hurt = Math.max(0, 1 - s.hurt / 0.3), dip = did.bend < 0.42 ? Math.sin((did.bend / 0.42) * Math.PI) : 0;

      // It keeps its balance: it leans towards where it wants to go, too far at first, and back to brake.
      const pushZ = ahead - before.z, pushX = side - before.x; before.z = ahead; before.x = side;
      leanX.v += pushZ * 0.42; leanZ.v -= pushX * 0.42;
      const steps = Math.max(1, Math.ceil(dt / 0.017)), h = dt / steps;
      for (let i = 0; i < steps; i++) { pull(leanX, (ahead / 6) * 0.15 * (1 - air * 0.6), 75, 9, h, 0.42); pull(leanZ, (-side / 6) * 0.14 * (1 - air * 0.6), 75, 9, h, 0.36); pull(rod, air * 0.05, 230, 13, h, 0.09); }
      if (did.land < dt * 1.5) rod.v = -1.9;
      const swayX = (Math.sin(t * 1.35) * 0.022 + Math.sin(t * 2.9) * 0.008) * calm * N.sway, swayZ = Math.sin(t * 0.95 + 1) * 0.024 * calm * N.sway, LX = leanX.at * N.lean, LZ = leanZ.at * N.bank;
      // A dodge: down low and up again. Under the leaf the body hangs from both hands.
      const duck = s.dash ? Math.sin(Math.min(1, s.dash.k * 1.15) * Math.PI) * (s.dash.back ? -1 : 1) : 0; dive += (duck - dive) * Math.min(1, dt * 26); hang += ((s.glide ? 1 : 0) - hang) * Math.min(1, dt * 10); low += ((s.sneak ? 1 : 0) - low) * Math.min(1, dt * 9); // low: going quietly, close to the ground
      j.tilt.rotation.x = LX + swayX - hurt * 0.16 + (dive * 0.62 - hang * 0.18 + low * 0.3) * N.dive;
      if (kind === 'wheel') j.root.rotation.z = LZ + swayZ; else j.tilt.rotation.z = LZ + swayZ; // on one wheel all of it leans into a turn

      const breath = Math.sin(t * 2.2);
      const wind = s.charge != null ? 0.35 + 0.65 * s.charge : 0, fling = did.throw < 0.4 ? 1 - ease(clamp(did.throw / 0.4)) : 0, flick = did.attack < 0.22 ? 1 - did.attack / 0.22 : 0;
      const sweep = did.net < 0.36 ? ease(did.net / 0.36) : null, hum = Math.sin(t * 23) * 0.0016 * pace * (1 - air);
      j.hips.position.y = j.hips.userData.rest.y + rod.at * N.spring + breath * 0.004 * calm + hum - (dip * 0.07 + Math.abs(dive) * 0.09 + low * 0.1) * N.sink; // down on the spring to pick something up
      j.body.position.y = j.body.userData.rest.y;
      j.body.rotation.set(dip * 0.6 + fling * 0.3 - wind * 0.1 - hurt * 0.1 - LX * 0.35, -wind * 0.45 + fling * 0.5 + LZ * -0.5 + (sweep != null ? 0.7 - sweep * 1.4 : 0) + Math.sin(t * 0.7) * 0.03 * calm, -LZ * 0.45 - swayZ * 0.8);
      const glance = Math.sin(t * 0.5) * Math.sin(t * 0.21 + 1);
      j.head.rotation.set(-LX * 0.5 - dip * 0.35 - low * 0.26 * N.dive + breath * 0.012 - fling * 0.12, glance * 0.4 * calm - j.body.rotation.y * 0.6, -LZ * 0.4 + Math.sin(t * 0.33) * 0.05 * calm);

      if (kind === 'ball') rollBall({ ahead, side, turned, calm, dt, t });
      else if (kind === 'tracks') runTracks({ ahead, side, turned, calm, dt, t });
      else runWheel({ ahead, side, turned, calm, dt, t, speed });

      // Faces. A smile with two eyes, one eye under a peak, or six that look where they like.
      const open = hurt > 0.2 ? 0.25 : Math.max(0.06, blink(t, 4.1));
      if (j.eyeL) j.eyeL.scale.y = j.eyeR.scale.y = open;
      if (j.visor) {
        const shut = 1 - blink(t, 4.1), squint = Math.max(hurt, low * 0.4, wind * 0.3);
        j.visor.rotation.x = Math.max(shut * 0.85, squint * 0.55) - air * 0.22 + Math.sin(t * 0.8) * 0.02; lenses[0].scale.y = 1 - shut * 0.25;
        // The hood is loose: it stays behind when the head turns, and the wind of driving pushes it back.
        j.hood.rotation.set(-j.head.rotation.x * 0.5 - pace * 0.05 + swingX.at * 0.3 + Math.sin(t * 5.3) * 0.008 * pace - bare * 1.75, -j.head.rotation.y * 0.45, -j.head.rotation.z * 0.5 + swingZ.at * 0.2); j.hood.scale.set(1 - bare * 0.06, 1 - bare * 0.3, 1 - bare * 0.5);
      } else if (j.hood) { // the hood of the one on the ball: thrown back it lies in folds on the bedroll
        j.hood.rotation.set(-bare * 1.72 + swingX.at * 0.25 * bare, 0, 0); j.hood.scale.set(1 - bare * 0.08, 1 - bare * 0.3, 1 - bare * 0.52);
      }
      if (j.lid) {
        eyes.forEach((bone, i) => {
          const idle = calm * (wind ? 0 : 1), a = Math.sin(t * (0.5 + i * 0.07) + i * 2.3), b = Math.sin(t * (0.37 + i * 0.05) + i * 1.1);
          bone.rotation.set(b * 0.16 * idle + low * 0.1, Math.sign(a) * Math.abs(a) ** 0.4 * 0.38 * idle - how.eyes[i] * 0.35 * wind, 0);
          lenses[i].scale.y = hurt > 0.2 ? 0.25 : Math.max(0.06, blink(t + i * 0.09 + (i > 1 ? i * 0.8 : 0), 4.1));
        });
        // The upper tyre is the lid of it all: it jumps with a fright and flaps on landing.
        j.lid.rotation.x = -hurt * 0.3 - air * 0.16 + Math.max(-0.14, Math.min(0.06, rod.v * 0.05)) + breath * 0.008 + low * 0.03 - bare * 0.62; j.lid.rotation.z = swingZ.at * 0.12;
      }

      // The arms trail behind when it is fast, swing forward when it brakes, and go up in the air.
      const [hangX, hangZ] = N.arms, trail = Math.max(-0.5, Math.min(0.75, (ahead / 6) * 0.42 - leanX.v * 0.05)) + hangX, loose = Math.sin(t * 1.6) * 0.035 * calm, throwing = Math.max(wind, fling);
      j.armL.rotation.set(trail - air * 0.8 - dip * 0.7 + loose, 0, 0.1 + hangZ + pace * 0.1 + air * 0.8 + wind * 0.25);
      j.elbowL.rotation.set(-0.12 - pace * 0.35 - air * 0.4 + dip * 0.2 - wind * 0.3, 0, 0);
      j.armR.rotation.set((trail - air * 0.8) * (1 - throwing) - dip * 0.7 - loose - wind * (1 - fling) * 2.75 - fling * 1.5 * (1 - did.throw * 1.5) - flick * 1.5, 0, -0.1 - hangZ - pace * 0.1 - air * 0.8 * (1 - throwing) - wind * 0.15);
      j.elbowR.rotation.set((-0.12 - pace * 0.35 - air * 0.4) * (1 - throwing) - wind * (1 - fling) * 0.5, 0, 0);
      if (hang > 0.01) { j.armL.rotation.x += (-2.85 - j.armL.rotation.x) * hang; j.armL.rotation.z += (0.16 - j.armL.rotation.z) * hang; j.elbowL.rotation.x *= 1 - hang; }
      j.net.scale.setScalar(sweep != null ? 1 : 0.0001);
      if (sweep != null) { j.armR.rotation.set(-1.0, 0, -0.15); j.armL.rotation.set(-1.0, 0, 0.1); j.elbowR.rotation.x = 0; }

      // What hangs on it swings when it speeds up, turns and lands.
      load += (s.load - load) * Math.min(1, dt * 5);
      swingX.v += pushZ * 0.24 - (did.land < dt * 1.5 ? 2 : 0); swingZ.v += pushX * 0.22;
      for (let i = 0; i < steps; i++) { pull(swingX, 0, 90, 8, h, 0.4); pull(swingZ, 0, 90, 8, h, 0.4); }
      if (j.sack) {
        const size = 0.92 + load * 0.22, shiver = s.upset * Math.sin(t * 31) * 0.03;
        j.sack.scale.set(size * (1 + shiver), size * (1 - shiver), size * (1 + shiver));
        j.sack.rotation.set(Math.max(-0.1, swingX.at), 0, swingZ.at + s.upset * Math.sin(t * 9) * 0.05);
        for (let i = 0; i < 3; i++) { // something inside pushes now and then, more when it is upset
          const beat = Math.max(0, Math.sin(t * (1.1 + s.upset * 5) + i * 2.1)) ** (8 - s.upset * 5), out = s.load > 0 ? beat * (0.35 + s.upset * 0.75) : 0;
          const lump = j[`lump${i}`]; lump.scale.setScalar(0.55 + out * 0.75); lump.position.z = lump.userData.rest.z - out * 0.06;
        }
      }
      // Without a sack to look at, the gauges show how full it is, and tremble when somebody in it is upset.
      needles.forEach(({ bone, axis: d }, i) => bone.quaternion.setFromAxisAngle(d, -(-2.2 + 4.4 * load + Math.sin(t * 31 + i) * 0.22 * s.upset + Math.sin(t * 3.1 + i) * 0.03 + rod.v * 0.1)));
      if (j.tank) j.tank.rotation.set(Math.max(-0.02, swingX.at * 0.3), 0, swingZ.at * 0.25 + s.upset * Math.sin(t * 27) * 0.012);
      if (j.tail) j.tail.rotation.set(Math.min(0.03, -swingX.at * 0.8 - pace * 0.02 + Math.sin(t * 1.9) * 0.012), 0, swingZ.at * 0.5 + Math.sin(t * 1.3) * 0.015);
      for (const [name, s_] of [['antL', 1], ['antR', -1]]) j[name]?.rotation.set(-swingX.at * (kind === 'wheel' ? 0.9 : 0.25) - pace * 0.05, 0, swingZ.at * (kind === 'wheel' ? 0.9 : 0.25) + s_ * Math.sin(t * 2.7) * 0.015);
      if (cape) { j.tilt.updateMatrix(); j.hips.updateMatrix(); j.body.updateMatrix(); cape.pose(dt, t, [side, ahead + (s.gust || 0)], turned, [j.tilt, j.hips]); }
    },
  };
}
