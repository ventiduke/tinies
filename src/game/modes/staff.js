// The staff (or whatever the player carries) in the player's hand, and how it moves: a twirl of its
// own for each command, a sweep for an attack, and a trail of light behind its tip.

import * as THREE from 'three';
import { matt } from '../scenery/kit.js';
import { surface } from '../heights.js';
import { turnPose } from './turnPose.js';
import { BOW, bowShape, itemShape, REACH } from './shapes.js';

const TAU = Math.PI * 2, clamp = (k) => Math.max(0, Math.min(1, k)), ease = (k) => k * k * (3 - 2 * k), bump = (k) => Math.sin(clamp(k) * Math.PI);

/** How each blow of combat mode moves the arm and the body, `k` from 0 to 1. Fast into the blow, slow out of it. */
const quick = (k, to) => ease(clamp(k / to)), back = (k, from) => ease(clamp((k - from) / (1 - from)));
const BLOWS = {
  left(k, b) { const go = quick(k, 0.5), h = back(k, 0.6); b.y += (1 - 2 * go) * 0.95 * (1 - h); b.x += 0.12 * bump(k); return { up: -1.5 + 0.85 * h, out: -1.25 + 2.2 * go - 1.1 * h, flat: 1.4 * (1 - h), tilt: 0.1 }; },
  right(k, b) { const go = quick(k, 0.5), h = back(k, 0.6); b.y += (2 * go - 1) * 0.95 * (1 - h); b.x += 0.12 * bump(k); return { up: -1.35 + 0.7 * h, out: 0.95 - 2.2 * go + 1.1 * h, flat: 1.4 * (1 - h), tilt: 0.1 }; },
  spin(k, b) { const wind = clamp(k / 0.2), go = ease(clamp((k - 0.16) / 0.5)), h = back(k, 0.75); b.y += -0.9 * wind * (1 - go) + go * TAU; b.x += 0.16 * bump(k); return { up: -1.5 + 0.9 * h, out: -1 + 0.8 * h, flat: 1.45 * (1 - h) }; },
  slam(k, b, m) { if (m.falls) { b.x -= 0.25; return { up: -2.9, out: -0.05, tilt: 0.5 }; } const h = back(k, 0.4); b.x += 0.62 * (1 - h); return { up: -1.0 + 0.4 * h, out: -0.1, tilt: 1.35 * (1 - h) }; },
  wheel(k, b, m) { const go = m.falls ? m.t * 13 : 0.6 * (1 - k); b.y += go; b.x += 0.2; return { up: -1.6, out: -0.9, flat: 1.4 }; },
  lunge(k, b) { const h = back(k, 0.6); b.x += 0.42 * (1 - h); b.y += 0.5 * (1 - h); return { up: -1.5 + 0.85 * h, out: 0.05, tilt: 1.5 * (1 - h) }; },
  cuts(k, b) { const s = Math.sin(k * Math.PI * 5.2) * (1 - back(k, 0.85)); b.y += s * 0.6; b.x += 0.14; return { up: -1.4 + 0.25 * Math.cos(k * 21), out: -0.1 - s, flat: 1.25, tilt: 0.2 }; },
};

/** Where the tip of the staff in hand was last drawn, for what comes out of it. Its height counts from the ground. */
export const TIP = { pos: null };
/** Where the head of the arrow is while the staff is a bow, the same way. */
export const HEAD = { pos: null };

/** `own`: it is the player's, so what comes out of its tip starts there. */
export function createStaff(traveller, own = true) {
  const mat = matt({ rim: true }), grip = new THREE.Group(), meshes = {}, { joints: j } = traveller;
  grip.position.set(-0.13, -0.36, 0.075); // the right hand, seen from the shoulder
  grip.visible = false; traveller.hang(() => j.armR.add(grip), () => grip.removeFromParent()); // the player can change its body
  const tip = new THREE.Vector3(), trail = [];
  let shown = null, bow = null; const a_ = new THREE.Vector3(), b_ = new THREE.Vector3(), c_ = new THREE.Vector3();
  const mesh = (id, bent) => { const key = bent ? `${id} bow` : id; if (!meshes[key]) { const m = meshes[key] = new THREE.Mesh(bent ? bowShape(id) : itemShape(id), mat); m.castShadow = true; m.renderOrder = 1; grip.add(m); } return meshes[key]; };

  return {
    /** Put an item in the hand, or null for none. */
    hold(id) {
      if (id === shown) return;
      shown = id; bow = null; grip.visible = !!id; trail.length = 0;
      for (const k in meshes) meshes[k].visible = false;
      if (!id) return;
      mesh(id).visible = true;
    },
    /** After the body has its pose: bend the arm to what is being done. `kind` is how the item is used. */
    pose({ twirl, since, kind, time, glide = false, blow = null, guard = false, bow: bent = null, cast = null, draws = false, hurls = null, turning = null, type = null }) {
      if (!shown) return; const show = turning ? turnPose(turning, type, j) : null; if (turning) { bent = show.bow || null; blow = cast = null; guard = draws = false; twirl = null; since = 9; } if (!!bent !== !!bow) { mesh(shown, !!bow).visible = false; mesh(shown, !!bent).visible = true; } bow = bent;
      // The staff leans outwards a little and the hand holds it upright, whatever the arm does.
      const arm = j.armR.rotation, body = j.body.rotation;
      let up = -0.62, out = -0.16, turn = 0, tilt = 0.1, spin = 0, flat = 0;
      const swing = kind === 'sweep' ? 0.3 : 0.26, w = since < swing ? since / swing : null;
      let cross = 0;
      if (blow) ({ up = up, out = out, flat = flat, tilt = tilt, cross = cross } = BLOWS[blow.id]?.(blow.k, body, blow) || {});
      else if (bow) { up = -1.5; out = 0.1; tilt = 0; cross = -0.16; body.y += 0.55; const k = bow.pull; if (bow.charges) { body.x -= 0.1 * k; j.body.position.y -= 0.06 * k; if (bow.full) { up += 0.02 * Math.sin(time * 47); out += 0.02 * Math.sin(time * 39); } }  j.armL.rotation.set(-1.45 + 0.1 * k, 0, 0.75 - 0.35 * k); j.elbowL?.rotation.set(-0.5 - 1.25 * k, 0, 0); }
      else if (show) ({ up = up, out = out, tilt = tilt, flat = flat, spin = spin, cross = cross } = show);
      else if (hurls != null) { const go = ease(clamp(hurls * 1.6)); up = -2.5 + 1.5 * go; out = -0.2 + 0.3 * go; tilt = 1.3 * go; body.y += 0.5 - 0.9 * go; body.x += 0.16 * go; j.armL.rotation.set(-0.9, 0, 0.7); }
      else if (cast) { const go = ease(cast.k), h = clamp(cast.after / 0.25); up = -2.75 * go + 1.3 * h; tilt = 1.1 * h; body.x += -0.12 * go + 0.3 * h; j.armL.rotation.set(-1.9 * go + 0.8 * h, 0, 0.5); }
      else if (draws) { up = -1.42 + 0.05 * Math.sin(time * 9); out = 0.05; tilt = 0.95; body.y += 0.22; j.armL.rotation.set(-1.15, 0, -0.25 + 0.1 * Math.sin(time * 7)); }
      else if (guard) { up = -1.32; out = 0.42; tilt = 0.2; cross = 1.25; body.y += 0.25; j.body.position.y -= 0.03; j.armL.rotation.set(-1.3, 0, -0.35); j.elbowL?.rotation.set(-0.25, 0, 0); }
      else if (twirl) {
        const k = clamp(twirl.t / twirl.total), rise = Math.min(1, k * 5) * (1 - ease(clamp((k - 0.78) / 0.22))), go = ease(clamp(k / 0.85));
        if (twirl.id === 'gather') { up = -0.62 - 2.1 * rise; flat = 1.45 * rise; spin = -go * TAU * 2; }
        else if (twirl.id === 'spread') { up = -0.62 - 0.95 * rise; out = -0.16 - 0.9 * rise; flat = 1.5 * rise; spin = go * TAU * 1.5; body.y += Math.sin(go * TAU) * 0.8 * rise; }
        else if (twirl.id === 'attack') { const point = ease(clamp((k - 0.4) / 0.2)) * rise; up = -0.62 - 0.95 * rise; tilt = -go * TAU * (1 - point) + 1.5 * point; body.y += 0.35 * point; }
        else if (twirl.id === 'brave') { const slam = clamp((k - 0.3) / 0.14); up = -0.62 - 2.0 * rise * (1 - ease(slam)); tilt = 0.1; body.x += 0.22 * bump((k - 0.3) / 0.5); j.body.position.y -= 0.1 * bump((k - 0.36) / 0.4); }
        else { up = -0.62 - 2.2 * rise; flat = 1.5 * rise; spin = -go * TAU * 4; j.armL.rotation.x = -2.3 * rise; body.y += Math.sin(go * TAU * 2) * 0.25 * rise; }
      } else if (w != null) {
        const go = ease(w);
        if (kind === 'sweep') { up = -1.45; out = -1.1 + 1.9 * go; flat = 1.35; body.y += 0.75 - 1.5 * go; } else { up = -1.35 - 0.3 * bump(w); tilt = 0.75 * bump(w * 0.8 + 0.2); body.x += 0.12 * bump(w); }
      } else if (glide) { up = -2.85; out = -0.16; tilt = 0; } else { up += Math.sin(time * 2.2) * 0.02; }
      arm.set(up, 0, out);
      j.elbowR?.rotation.set(0, 0, 0); // the staff is held by the whole arm
      grip.rotation.set(0, 0, 0);
      // Undo the arm, then turn the staff in the player's own directions.
      grip.quaternion.setFromEuler(arm).invert();
      const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(tilt, 0, 0)), lay = new THREE.Quaternion().setFromEuler(new THREE.Euler(flat, 0, 0)), round = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), spin + turn);
      grip.quaternion.multiply(round); if (cross) grip.quaternion.multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(0, 0, cross))); grip.quaternion.multiply(lay).multiply(q);
    },
    /** The light behind the tip while it moves fast. */
    draw(D, color, dt, busy) {
      if (!shown) return;
      grip.updateWorldMatrix(true, false);
      if (bow) { // a string of light, and what lies on it
        const at = (v, y, z) => { v.set(0, y, z).applyMatrix4(grip.matrixWorld); return [v.x, v.y - surface(v.x, v.z), v.z]; }, k = bow.since < 0.09 ? 0 : bow.pull, top = at(a_, BOW.reach * 0.97, -BOW.bend), low = at(b_, -BOW.reach * 0.97, -BOW.bend), nock = at(c_, 0, -BOW.bend - 0.36 * k);
        for (const end of [top, low]) D.streak('spark', nock, end, 0.03, '#ffffff', 0.75); if (k > 0.12 || bow.pull > 0.12) { const head = at(a_, 0, 0.3 - 0.3 * k); if (own) HEAD.pos = head; D.streak('spark', nock, head, 0.05 + 0.03 * k, color, 0.4 + 0.6 * k); D.glow(...head, 0.14 + 0.16 * k * k, color, 0.3 + 0.5 * k); if (k >= 1) D.sprite('flash', ...head, 0.16, 0.16, '#ffffff'); }
        trail.length = 0; return;
      }
      tip.set(0, REACH[shown] || 1, 0).applyMatrix4(grip.matrixWorld);
      tip.y -= surface(tip.x, tip.z); // effects count from the ground
      if (own) TIP.pos = [tip.x, tip.y, tip.z]; trail.unshift({ x: tip.x, y: tip.y, z: tip.z, age: 0 });
      for (const q of trail) q.age += dt;
      while (trail.length > 1 && trail[trail.length - 1].age > 0.2) trail.pop();
      if (!busy) return;
      for (let i = 1; i < trail.length; i++) { const a = trail[i], b = trail[i - 1]; D.streak('spark', [a.x, a.y, a.z], [b.x, b.y, b.z], 0.1 * (1 - a.age / 0.24), color, 1 - a.age / 0.2); }
      D.sprite('ember', tip.x, tip.y, tip.z, 0.16, 0.16, color); D.shine(tip.x, tip.y, tip.z, color, 5);
    },
  };
}
