// Chests, treasures and fallen stars on a trip (src/core/trip/treasures.js): their bodies, how a lid opens, what
// floats out of it, and the light by which they are found. It reads the state and never changes it.

import * as THREE from 'three';
import { matt } from '../scenery/kit.js';
import { high } from '../heights.js';
import { chestShape, starShape, treasureShape } from './treasureShapes.js';

const SEEN = 95, GOLD = '#ffcf5a', STAR = '#a8d0ff', ease = (k) => 1 - (1 - Math.min(1, Math.max(0, k))) ** 3;

export function createHuntView(scene, db, { D, floor, bursts, jolt, shows }) {
  const X = db.treasures, group = new THREE.Group(), mat = matt(), made = new Map(), floats = []; group.visible = false; scene.add(group);
  const star = new THREE.Mesh(starShape(), mat); star.castShadow = false; star.visible = false; group.add(star);
  /** The two parts of a chest, made when the player first comes near it. */
  function bodyOf(c) {
    let b = made.get(c); if (b) return b; const rich = c.kind === 'treasure', root = new THREE.Group(), body = new THREE.Mesh(chestShape('body', rich), mat), lid = new THREE.Mesh(chestShape('lid', rich), mat);
    lid.position.set(0, 0.5, -0.36); for (const m of [body, lid]) { m.castShadow = m.receiveShadow = true; root.add(m); } root.position.set(c.pos[0], high(c.pos[0], c.pos[2]), c.pos[2]); root.rotation.y = c.yaw; const s = rich ? 1.22 : 1; root.scale.set(s, s, s); group.add(root); b = { root, lid }; made.set(c, b); return b;
  }
  /** A light that stands up into the sky, wider the farther off it is, so it can be made out over trees. */
  function pillar([x, , z], me, color, tall, k, t) { const d = Math.hypot(x - me[0], z - me[2]), w = 0.12 + d * 0.006, beat = 0.86 + 0.14 * Math.sin(t * 2.1 + x); D.streak('spark', [x, 0.4, z], [x, tall, z], w * 3, color, 0.7 * k * beat); D.streak('spark', [x, 0.4, z], [x, tall * 0.8, z], w * 0.8, '#ffffff', 0.45 * k); }

  let was = null;
  return {
    sync(sim, t) {
      const mode = sim.mode?.id === 'trip' ? sim.mode : null, H = mode?.hunt; group.visible = !!H; if (H !== was) { was = H; for (const b of made.values()) group.remove(b.root); made.clear(); for (const f of floats) group.remove(f.mesh); floats.length = 0; star.visible = false; } if (!H) return;
      const me = mode.drone.eyes().pos, p = sim.player.pos;
      for (const c of H.chests) {
        const d = Math.hypot(c.pos[0] - me[0], c.pos[2] - me[2]), b = made.get(c) || (d < SEEN ? bodyOf(c) : null); if (!b) continue; b.root.visible = d < SEEN; if (d >= SEEN) continue; const rich = c.kind === 'treasure';
        const k = c.open ? ease((sim.time - c.at) / 0.45) : H.opening === c ? 0.07 * c.t + 0.025 * Math.sin(t * 34) * c.t : 0; b.lid.rotation.x = -2.0 * k;
        if (c.open) { if (sim.time - c.at < 6 && d < 40) D.glow(c.pos[0], 0.7, c.pos[2], 1, GOLD, 0.3 * (1 - (sim.time - c.at) / 6)); continue; }
        if (H.opening === c) { floor.mark('ring', c.pos[0], c.pos[2], 1.25, GOLD, { strength: 0.4 + 0.6 * c.t }); D.glow(c.pos[0], 0.6, c.pos[2], 0.8 + c.t, GOLD, 0.6 * c.t); }
        if (rich && d < X.chest.glint) { pillar(c.pos, me, GOLD, 7 + d * 0.13, Math.min(1, d / 9), t); if (d < 40) shows.keep(`chest${c.id}`, 'loot', c.pos, { tint: GOLD, size: 1.6 }); }
        else if (d < 34) { const g = Math.max(0, Math.sin(t * 1.3 + c.id * 2.1)) ** 14; if (g > 0.02) D.glow(c.pos[0] + 0.1, 0.8, c.pos[2] + 0.1, 0.5, '#fff0b8', 0.7 * g); }
      }
      // A star: a streak across the sky, and then a light that thins out until it is gone.
      const s = H.star; star.visible = !!s && !(s.falls > 0); if (s) {
        const [x, , z] = s.pos; if (s.falls > 0) {
          const k = 1 - s.falls / X.stars.falls, from = [x + Math.sin(s.yaw) * 90, 120, z + Math.cos(s.yaw) * 90], at = (q) => [x + (from[0] - x) * (1 - q), 120 * (1 - q) + 0.5, z + (from[2] - z) * (1 - q)], head = at(k), tail = at(Math.max(0, k - 0.24)), d = Math.hypot(head[0] - me[0], head[2] - me[2]), w = 0.5 + d * 0.011;
          D.streak('spark', tail, head, w * 1.6, STAR, 0.9); D.streak('spark', at(Math.max(0, k - 0.1)), head, w * 0.8, '#ffffff', 1); D.glow(...head, w * 4, '#e8f2ff', 0.9); floor.mark('ring', x, z, 3 * k, STAR, { strength: 0.6 * k });
        } else {
          const fade = Math.min(1, s.left / 14), d = Math.hypot(x - me[0], z - me[2]), beat = 1 + 0.05 * Math.sin(t * 3); star.position.set(x, high(x, z), z); star.scale.setScalar((0.8 + 0.2 * fade) * beat); star.rotation.y = s.yaw + (H.opening === s ? 0.06 * Math.sin(t * 40) * s.t : 0);
          pillar(s.pos, me, STAR, 16 + d * 0.24, fade, t); D.glow(x, 0.6, z, 2.2 * beat, STAR, 0.55 * fade); D.shine(x, 1.4, z, STAR, 26 * fade); floor.mark('ring', x, z, 1.7 + 0.15 * Math.sin(t * 2.4), STAR, { strength: 0.7 * fade }); if (H.opening === s) floor.mark('ring', x, z, 0.9, '#ffffff', { strength: s.t });
          for (let i = 0; i < 9; i++) { const f = (t * 0.35 + i / 9) % 1, a = i * 2.4 + t * 0.4; D.sprite('ember', x + Math.sin(a) * (0.5 + f * 0.6), 0.3 + f * 3, z + Math.cos(a) * (0.5 + f * 0.6), 0.06, 0.06, '#e8f4ff', { fade: Math.sin(f * 3.14) * fade }); }
        }
      }
      // What came out of a chest: it rises, turns once so it can be looked at, and goes to the player.
      for (let i = floats.length - 1; i >= 0; i--) {
        const f = floats[i], u = sim.time - f.from; if (u > 3.2 || u < 0) { group.remove(f.mesh); floats.splice(i, 1); continue; }
        const up = ease(u / 0.7) * 1.25 + 0.06 * Math.sin(u * 3), go = ease((u - 2.5) / 0.7) ** 2, x = f.pos[0] + (p[0] - f.pos[0]) * go, z = f.pos[2] + (p[2] - f.pos[2]) * go, y = 0.65 + up * (1 - go) + 0.6 * go; f.mesh.position.set(x, high(x, z) + y, z); f.mesh.rotation.y = f.yaw + u * 2.4; f.mesh.scale.setScalar(Math.max(0.01, 0.95 * ease(u / 0.35) * (1 - go)));
        D.glow(x, y + 0.4, z, 1.5, f.color, 0.4 * (1 - go)); D.shine(x, y + 0.4, z, f.color, 22 * (1 - go));
      }
    },
    onEvent(e, sim) {
      const p = e.pos, me = sim.player.pos, close = p ? Math.max(0, 1 - Math.hypot(p[0] - me[0], p[2] - me[2]) / 40) : 0;
      if (e.what === 'chestOpen') { if (!shows.play('chest', p, { size: e.treasure ? 1.25 : 0.95 })) bursts.twinkle(p, '#fff0b0'); jolt(e.treasure ? 0.35 : 0.15); }
      else if (e.what === 'treasure') { const T = X.treasure[e.id], mesh = new THREE.Mesh(treasureShape(e.id), mat); group.add(mesh); floats.push({ mesh, pos: p, from: sim.time, yaw: sim.player.yaw + Math.PI, color: T.color }); shows.play('sunbeam', p, { size: 0.62, tint: T.color }); bursts.hoop(p, 3.2, T.color, 0.7); }
      else if (e.what === 'starDown') { if (!shows.play('crystals', p, { size: 1.7, tint: STAR, second: '#ffffff' })) bursts.strong([p[0], 0.7, p[2]]); bursts.hoop(p, 5, STAR, 0.7); bursts.hoop(p, 2.4, '#ffffff', 0.4); bursts.dust(p, 16, 1.6); jolt(0.7 * close); }
      else if (e.what === 'starTaken') { if (!shows.play('starfall', p, { size: 0.8 })) bursts.twinkle(p, STAR); bursts.hoop(p, 2.6, STAR, 0.5); jolt(0.3); }
      else if (e.what === 'starGone') bursts.twinkle(p, STAR);
      else if (e.what === 'leadDone' && e.reward) { if (!shows.play('confetti', me)) bursts.twinkle(me, '#fff0b0'); bursts.hoop(me, 2.4, GOLD, 0.6); }
      else if (e.what === 'again') { if (!shows.play('blessing', me, { size: 1.2, tint: '#8ad8ff' })) shows.play('heal', me); bursts.hoop(me, 7, '#8ad8ff', 0.6); jolt(0.6); }
    },
  };
}
