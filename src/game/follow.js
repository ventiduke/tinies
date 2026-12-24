// The free camera's own mind. Running to a side, it drifts round after the player from the first step, the faster the
// more sideways the run: a wide bend, as in the big adventure games. Running towards it, it waits a moment
// and then swings behind, and the run stays straight while it does. It tilts a little with the hills. With somebody
// to face it keeps them in view. A look around by the player always comes first, and aiming holds it still.
// No page and no Three.js, so it can be tested.

const turn = (a) => Math.atan2(Math.sin(a), Math.cos(a)), clamp = (v, a, b) => Math.max(a, Math.min(b, v)), soft = (k) => { k = clamp(k, 0, 1); return k * k * (3 - 2 * k); };
/** Where a walk goes seen from the camera: 0 ahead, positive to the left. */
const angleOf = (f, s) => Math.atan2(-s, f);

/** @param rule "follow" in data/trip.json */
export function createFollow(rule) {
  let rest = 9, back = 0, speed = 0, tilt = 0, side = 1; // seconds since the player looked around; how long it has run towards the camera; how fast it turns
  let held = null; // while it swings behind: { stick: where the stick was, lean: where that run goes now, seen from the camera }
  const calm = (dt) => { speed += (0 - speed) * Math.min(1, dt * 10); if (Math.abs(speed) < 0.01) speed = 0; back = 0; };

  return {
    get swinging() { return !!held && Math.abs(held.lean) > 0.02; },
    reset() { held = null; speed = tilt = back = 0; },
    /**
     * `ctl` is what input.read() gave. `looked`: the player moved the camera. `busy`: aiming. `fight`: just struck something.
     * `run`: speed as a share of a sprint. `slope`: how steeply the land goes up ahead. `pitch`, `level`: how the camera looks, and how it does at rest.
     * `target`: { yaw, pitch } towards somebody to keep in view, seen from the camera.
     * Returns { forward, strafe, turn, tilt }: the walk as seen from the camera after it has turned.
     */
    step(dt, ctl, { looked = false, busy = false, fight = false, run = 0.65, slope = 0, pitch = 0, level = 0, target = null } = {}) {
      const f = ctl.forward || 0, s = ctl.strafe || 0, l = Math.min(1, Math.hypot(f, s)), out = (a, by, up = 0) => ({ forward: Math.cos(a) * l, strafe: -Math.sin(a) * l, turn: by, tilt: up });
      rest = looked ? 0 : rest + dt;
      const stick = angleOf(f, s); if (held && (l < 0.1 || Math.abs(turn(stick - held.stick)) > 0.5)) held = null;
      if (target && !busy) { // whoever is faced stays in the middle, softly, and the walk circles them
        held = null; back = 0; const T = rule.target, off = turn(target.yaw - 0), k = soft((rest - T.wait) / 0.5), want = clamp(off * T.pull, -T.most, T.most) * k; speed += (want - speed) * Math.min(1, dt * 12);
        tilt += (clamp((target.pitch - pitch) * 3, -1.2, 1.2) * k - tilt) * Math.min(1, dt * 8);
        return l < 0.1 ? { forward: 0, strafe: 0, turn: speed * dt, tilt: tilt * dt } : out(stick, speed * dt, tilt * dt);
      }
      // Up a hill it looks up a little, down a hill down, and comes back to rest on the flat.
      const wantTilt = l > 0.1 && !busy && !fight && rest > rule.tilt.wait ? clamp((level + slope * rule.tilt.slope - pitch) * rule.tilt.pull, -0.5, 0.5) : 0; tilt += (wantTilt - tilt) * Math.min(1, dt * 3); const up = Math.abs(tilt) < 0.002 ? 0 : tilt * dt;
      if (l < 0.1) { calm(dt); return { forward: 0, strafe: 0, turn: speed * dt, tilt: up }; }
      if (looked || busy) { speed = 0; back = 0; return out(held ? held.lean : stick, 0, 0); }

      if (held) { // on its way behind: the run keeps its direction in the world
        const B = rule.behind; if (Math.abs(held.lean) < 0.004 || fight) { speed = 0; return out(held.lean, 0, up); }
        const left = Math.abs(held.lean) > 2.8 ? side * Math.abs(held.lean) : held.lean, want = clamp(left / B.ease, -B.most, B.most); speed += (want - speed) * Math.min(1, (dt / B.ease) * 2.5);
        const by = Math.sign(speed) === Math.sign(left) ? Math.sign(left) * Math.min(Math.abs(left), Math.abs(speed * dt)) : speed * dt; held.lean = turn(held.lean - by); return out(held.lean, by, up);
      }
      const off = Math.abs(stick), toward = off > rule.behind.from; back = toward && !fight ? back + dt : 0;
      if (back > rule.behind.wait && rest > rule.behind.wait) { held = { stick, lean: stick }; side = Math.sign(stick) || 1; speed = 0; return out(stick, 0, up); }
      // Sideways: a steady drift. It fades in after a look, and fades out for a run towards the camera.
      const D = rule.drift, k = soft((rest - D.wait) / D.ease) * (fight ? 0.35 : 1) * (toward ? 0 : 1 - soft((off - 1.75) / (rule.behind.from - 1.75))), want = Math.sin(stick) * D.most * run * l * k;
      speed += (want - speed) * Math.min(1, dt * 5); return out(stick, speed * dt, up);
    },
  };
}
