// The staff (or whatever the player carries) in the player's hand, and how it moves: a twirl of its
// own for each command, a sweep for an attack, and a trail of light behind its tip.

import * as THREE from 'three';
import { matt } from '../scenery/kit.js';
import { itemShape, REACH } from './shapes.js';

const TAU = Math.PI * 2, clamp = (k) => Math.max(0, Math.min(1, k)), ease = (k) => k * k * (3 - 2 * k), bump = (k) => Math.sin(clamp(k) * Math.PI);

export function createStaff(traveller) {
  const mat = matt({ rim: true }), grip = new THREE.Group(), meshes = {}, { joints: j } = traveller;
  grip.position.set(-0.13, -0.36, 0.075); // the right hand, seen from the shoulder
  j.armR.add(grip); grip.visible = false;
  const tip = new THREE.Vector3(), trail = [];
  let shown = null;

  return {
    /** Put an item in the hand, or null for none. */
    hold(id) {
      if (id === shown) return;
      shown = id; grip.visible = !!id; trail.length = 0;
      for (const k in meshes) meshes[k].visible = false;
      if (!id) return;
      if (!meshes[id]) { const m = meshes[id] = new THREE.Mesh(itemShape(id), mat); m.castShadow = true; m.renderOrder = 1; grip.add(m); }
      meshes[id].visible = true;
    },
    /** After the body has its pose: bend the arm to what is being done. `kind` is how the item is used. */
    pose({ twirl, since, kind, time, glide = false }) {
      if (!shown) return;
      // The staff leans outwards a little and the hand holds it upright, whatever the arm does.
      const arm = j.armR.rotation, body = j.body.rotation;
      let up = -0.62, out = -0.16, turn = 0, tilt = 0.1, spin = 0, flat = 0;
      const swing = kind === 'sweep' ? 0.3 : 0.26, w = since < swing ? since / swing : null;
      if (twirl) {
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
      grip.quaternion.multiply(round).multiply(lay).multiply(q);
    },
    /** The light behind the tip while it moves fast. */
    draw(D, color, dt, busy) {
      if (!shown) return;
      grip.updateWorldMatrix(true, false); tip.set(0, REACH[shown] || 1, 0).applyMatrix4(grip.matrixWorld);
      trail.unshift({ x: tip.x, y: tip.y, z: tip.z, age: 0 });
      for (const q of trail) q.age += dt;
      while (trail.length > 1 && trail[trail.length - 1].age > 0.2) trail.pop();
      if (!busy) return;
      for (let i = 1; i < trail.length; i++) { const a = trail[i], b = trail[i - 1]; D.streak('spark', [a.x, a.y, a.z], [b.x, b.y, b.z], 0.1 * (1 - a.age / 0.24), color, 1 - a.age / 0.2); }
      D.sprite('ember', tip.x, tip.y, tip.z, 0.16, 0.16, color); D.shine(tip.x, tip.y, tip.z, color, 5);
    },
  };
}
