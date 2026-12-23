// The free camera's own mind. After a while of walking to a side or towards the camera it swings
// round behind the player, unless the player looks around, aims or fights. While it swings, the keys
// that are held keep their meaning: whoever runs left goes on running the same way, although "left"
// on the screen has turned. No page and no Three.js, so it can be tested.

const turn = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const angleOf = (f, s) => Math.atan2(-s, f); // of a walk, seen from the camera: 0 ahead, positive to the left

/** @param rule { wait: seconds off-centre before it starts, off: how far off counts, ease, most: rad/s, fight: seconds after a blow } */
export function createFollow(rule) {
  let base = null, lean = 0; // the keys a walk began with, and where that walk goes as seen from the camera
  let since = 0, speed = 0, side = 1;
  const holds = (f, s) => base && (!base.f || Math.sign(f) === base.f) && (!base.s || Math.sign(s) === base.s);
  const calm = () => { since = 0; speed = 0; };

  return {
    get swinging() { return speed !== 0; },
    reset() { base = null; calm(); },
    /**
     * `ctl` is what input.read() gave. `looked`: the player moved the camera. `busy`: aiming, or in a fight.
     * Returns { forward, strafe, turn }: where to walk as seen from the camera after it has turned by `turn`.
     */
    step(dt, ctl, { looked = false, busy = false } = {}) {
      const f = Math.sign(ctl.forward || 0), s = Math.sign(ctl.strafe || 0);
      if (!f && !s) { base = null; calm(); return { forward: 0, strafe: 0, turn: 0 }; }
      const bent = base && Math.abs(turn(lean - angleOf(base.f, base.s))) > 0.05;
      if (!holds(f, s) || (!bent && (base.f !== f || base.s !== s))) { base = { f, s }; lean = angleOf(f, s); }
      // The walk itself, plus any key pressed on top of it, which counts from the camera as it is now.
      let ahead = Math.cos(lean) + (f - base.f), right = -Math.sin(lean) + (s - base.s); const l = Math.hypot(ahead, right);
      if (l > 1) { ahead /= l; right /= l; }
      if (looked || busy || l < 0.1) { calm(); return { forward: ahead, strafe: right, turn: 0 }; }

      const off = angleOf(ahead, right);
      if (Math.abs(off) < 0.004) { calm(); return { forward: ahead, strafe: right, turn: 0 }; }
      since = Math.abs(off) > rule.off || speed ? since + dt : 0;
      if (since < rule.wait) return { forward: ahead, strafe: right, turn: 0 };
      if (!speed) side = Math.sign(off); // straight back could go either way: it keeps to one
      const left = Math.abs(off) > 2.8 ? side * Math.abs(off) : off, want = Math.max(-rule.most, Math.min(rule.most, left / rule.ease));
      speed += (want - speed) * Math.min(1, (dt / rule.ease) * 2.5);
      const by = Math.sign(speed) === Math.sign(left) ? Math.sign(left) * Math.min(Math.abs(left), Math.abs(speed * dt)) : speed * dt;
      lean -= by;
      return { forward: Math.cos(off - by) * Math.min(1, l), strafe: -Math.sin(off - by) * Math.min(1, l), turn: by };
    },
  };
}
