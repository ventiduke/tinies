// What the player's own moves look like: a dodge, the four moves of the staffs, jumps and landings, and the leaf
// they sail under. It reads the state and the `walk` events (core/trip/walk.js) and never changes them.

import * as THREE from 'three';
import { matt } from './scenery/kit.js';

/** A big leaf, held overhead by its stalk: folded along the middle, with a tip. Front is +Z. */
function leafShape() {
  const at = [], col = [], c = new THREE.Color(), rows = 7, half = (k) => 0.86 * Math.sin(Math.min(1, 0.12 + k * 0.95) * Math.PI) ** 0.75, P = (k, s) => [s * half(k) * 1.15, 0.12 - Math.abs(s) * 0.16 - (k - 0.45) ** 2 * 0.5 + (Math.round(k * 7) % 2) * 0.05 * Math.abs(s), 1.25 - k * 2.6];
  const tri = (a, b, d, shade) => { for (const p of [a, b, d]) { at.push(...p); col.push(...c.set(shade > 2 ? '#dff0a8' : '#6fb23c').multiplyScalar(shade > 2 ? 1 : shade).toArray()); } };
  for (let i = 0; i < rows; i++) for (const s of [-1, 1]) for (const [p, q] of [[0, 0.55], [0.55, 1]]) { const a = i / rows, b = (i + 1) / rows, w = 0.82 + 0.3 * ((i * 7 + (s > 0 ? 3 : 0) + (p ? 5 : 0)) % 4) / 4, A = P(a, s * p), B = P(b, s * p), C = P(b, s * q), D = P(a, s * q); if (s > 0) { tri(A, D, C, w); tri(A, C, B, w * 0.95); } else { tri(A, C, D, w); tri(A, B, C, w * 0.95); } }
  for (let i = 0; i < rows; i++) { const a = P(i / rows, 0), b = P((i + 1) / rows, 0), w = 0.05 * (1.2 - i / rows); for (const y of [0.025, -0.025]) { tri([a[0] - w, a[1] + y, a[2]], [a[0] + w, a[1] + y, a[2]], [b[0] + w, b[1] + y, b[2]], 3); tri([a[0] - w, a[1] + y, a[2]], [b[0] + w, b[1] + y, b[2]], [b[0] - w, b[1] + y, b[2]], 3); } } // the rib
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(at, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.computeVertexNormals(); return g;
}

export function createStrides(playerView, db, { D, floor, bursts, shows, traveller = null }) {
  const leaf = new THREE.Mesh(leafShape(), matt({ rim: true })); leaf.material.side = THREE.DoubleSide; leaf.castShadow = true; leaf.position.set(0, 2.02, 0); leaf.visible = false; playerView.add(leaf);
  let open = 0, wide = 0, gone = 0; const ghosts = [];
  const air = (a, b, color, n = 7, up = 0.75) => { const dx = b[0] - a[0], dz = b[2] - a[2], l = Math.hypot(dx, dz) || 1; for (let i = 0; i < n; i++) { const s = (i / (n - 1) - 0.5) * 0.9, y = 0.25 + ((i * 5) % n) / n * 1.1 * up; bursts.fly('spark', { x: a[0] - (dz / l) * s, y: a[1] + y, z: a[2] + (dx / l) * s, vx: (dx / l) * 13, vz: (dz / l) * 13, from: 0.03, to: 0.008, life: 0.26, wait: i * 0.012, drag: 3, tail: 0.12, color, fade: 0.8 }); } };
  /** The canister of the robot on tracks: it jumps with a burst of air from its back. */
  const burst = (at, p) => { const y = p.face ?? p.yaw, x = at[0] - Math.sin(y) * 0.34, z = at[2] - Math.cos(y) * 0.34; bursts.spray(9, 'wisp', [x, at[1] + 0.42, z], 0.9, -1.6, () => ({ from: 0.07, to: 0.34, life: 0.42, drag: 3, color: '#eef6ff', fade: 0.6 }), 0.05); bursts.spray(8, 'spark', [x, at[1] + 0.4, z], 0.8, -5, () => ({ from: 0.02, to: 0.006, life: 0.22, drag: 2, tail: 0.05, color: '#ffffff' }), 0.04); };
  return {
    /** How much wider the view is and how much further back the camera stands, 0 to 1, for a rush or a blink. */
    get wide() { return wide; },
    sync(p, time, dt) {
      open += ((p.gliding ? 1 : 0) - open) * Math.min(1, dt * 12); leaf.visible = open > 0.03; leaf.scale.setScalar(Math.max(0.01, open)); leaf.rotation.set(-0.12 + Math.sin(time * 2.3) * 0.05, 0, Math.sin(time * 1.7) * 0.07);
      wide += ((p.dash?.kind === 'rush' ? 1 : p.dash ? 0.3 : 0) - wide) * Math.min(1, dt * (p.dash ? 14 : 5));
      if (p.dash && (gone -= dt) <= 0) { gone = 0.045; ghosts.push({ at: p.pos.slice(), t: 0, rush: p.dash.kind === 'rush' }); }
      for (let i = ghosts.length - 1; i >= 0; i--) { const g = ghosts[i]; g.t += dt; const k = g.t / 0.28; if (k >= 1) { ghosts.splice(i, 1); continue; } D.glow(g.at[0], g.at[1] + 0.8, g.at[2], 0.75 - 0.3 * k, g.rush ? '#ffc45e' : '#bfeaff', (g.rush ? 0.42 : 0.26) * (1 - k)); }
      if (p.gliding && Math.sin(time * 30) > 0.6) for (const s of [-1, 1]) { const y = p.face; bursts.fly('spark', { x: p.pos[0] + Math.cos(y) * 0.8 * s, y: p.pos[1] + 2, z: p.pos[2] - Math.sin(y) * 0.8 * s, vx: 0, vz: 0, from: 0.02, to: 0.006, life: 0.35, tail: 0.02, color: '#eafff0', fade: 0.5 }); }
      if (!p.onGround && p.pos[1] > 0.5) floor.mark('shade', p.pos[0], p.pos[2], Math.max(0.35, 0.9 - p.pos[1] * 0.06), '#000000', { strength: 0.42 }); // where the feet will come down
    },
    onEvent(e, p) {
      const at = e.pos;
      if (e.what === 'jump') { bursts.dust(at, 4, 0.5); if (traveller?.kind === 'tracks') burst(at, p); }
      else if (e.what === 'land') { if (e.hard > 0.25) { bursts.dust(at, 6 + Math.round(8 * e.hard), 0.7 + 0.5 * e.hard); bursts.hoop([at[0], 0, at[2]], 0.7 + e.hard, '#f0e2c4', 0.25); } }
      else if (e.what === 'dodge') { const y = e.yaw; bursts.dust(at, 5, 0.6); air([at[0], at[1], at[2]], [at[0] + Math.sin(y), 0, at[2] + Math.cos(y)], '#dff4ff'); }
      else if (e.what === 'gift') {
        const y = e.yaw, to = [e.to[0] + Math.sin(y), 0, e.to[2] + Math.cos(y)];
        if (e.id === 'rush') { bursts.dust(at, 9, 0.9); air(at, to, '#ffd98a', 12); }
        else if (e.id === 'spout') { if (!shows.play('splash', at, { size: 0.8, up: at[1] })) bursts.spray(16, 'jet', [at[0], at[1] + 0.1, at[2]], 2.4, 3.6, () => ({ from: 0.035, to: 0.01, life: 0.5, pull: 12, color: '#8fd0ff', tail: 0.05 }), 0.2); for (let i = 0; i < 9; i++) bursts.fly('drop', { x: at[0], y: at[1] + 0.2, z: at[2], vx: Math.sin(i * 0.7) * 1.4, vy: 1 + (i % 3), vz: Math.cos(i * 0.7) * 1.4, from: 0.06, to: 0.02, life: 0.55, pull: 9, color: '#6fbdf5' }); }
        else if (e.id === 'blink') { for (const [q, k] of [[e.from, 0], [e.to, 1]]) { bursts.hoop(q, k ? 1.1 : 0.8, '#ffe27a', 0.28); bursts.spray(12, 'spark', [q[0], q[1] + 0.9, q[2]], 2.4, 2.4, () => ({ from: 0.022, to: 0.006, life: 0.34, drag: 2.5, color: k ? '#fff2b8' : '#ffd84a' })); } bursts.bolt([e.from[0], e.from[1] + 0.9, e.from[2]], [e.to[0], e.to[1] + 0.9, e.to[2]], '#ffe27a', 0.9); }
        else if (e.id === 'glide') { bursts.hoop(at, 1, '#d8ffc8', 0.3); bursts.spray(9, 'wisp', [at[0], at[1] + 0.2, at[2]], 1.6, 0.8, { from: 0.12, to: 0.3, life: 0.5, drag: 2, color: '#d8ffd0', fade: 0.5 }); }
      }
      void p;
    },
  };
}
