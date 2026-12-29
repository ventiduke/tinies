// Draws the small-unit world of the test modes: hundreds of small bodies in a few draw calls, and the
// effects of what happens to them. It reads the state and never changes it.

import * as THREE from 'three';
import { matt, seeded } from '../scenery/kit.js';
import { drawStatus } from '../effects/statuses.js';
import { afloat, surface } from '../heights.js';
import { OWN, FOES, shapeOf } from './shapes.js';

const CAP = 96, TAU = Math.PI * 2;
const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(0, 0, 0, 'YXZ'), P = new THREE.Vector3(), S = new THREE.Vector3(), C = new THREE.Color(), WHITE = new THREE.Color('#ffffff');
const clamp = (k) => Math.max(0, Math.min(1, k)), ease = (k) => k * k * (3 - 2 * k);

export function createFieldView(scene, db, { D, floor, bursts, materials, jolt, elsewhere = null }) {
  const defs = db.modes, group = new THREE.Group(), sets = new Map(), rand = seeded(777);
  group.visible = false; scene.add(group);
  const ownMat = matt({ rim: true }), foeMat = matt({ rim: true }), plain = matt();
  ownMat.userData.side = { value: new THREE.Color('#2fb4e0') }; foeMat.userData.side = { value: new THREE.Color('#ff3a22') };

  /** All bodies of one shape. Made the first time one is needed. */
  function setOf(id) {
    let s = sets.get(id);
    if (!s) {
      const mesh = new THREE.InstancedMesh(shapeOf(id), id === 'morsel' ? plain : FOES[id] ? foeMat : ownMat, CAP);
      mesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(CAP * 3).fill(1), 3);
      mesh.castShadow = id !== 'morsel'; mesh.receiveShadow = true; mesh.frustumCulled = false; mesh.renderOrder = 1; group.add(mesh);
      sets.set(id, s = { mesh, n: 0 });
    }
    return s;
  }
  const STONES = { wet: '#6fbdf5', burning: '#ff9a3c', frozen: '#c4ecff', toxic: '#c2d63c', charged: '#ffe27a', oiled: '#3a2c20' };
  const put = (id, x, y, z, yaw, lean, roll, sx, sy, color = WHITE) => {
    const s = setOf(id); if (s.n >= CAP) return;
    s.mesh.setMatrixAt(s.n, M.compose(P.set(x, y + afloat(x, z, sy * 0.45), z), Q.setFromEuler(E.set(lean, yaw, roll)), S.set(sx, sy, sx))); s.mesh.setColorAt(s.n, color); s.n += 1;
  };

  // Pieces that live for a moment: things flying from our units to a foe, arcs of a swing, a closed loop.
  const flying = [], swings = [], loops = [], finds = new Map();
  let shown = null, hits = 0;

  /** One of ours: hops when it walks, stretches when it leaps, shakes when it is scared. */
  function own(u, t, dt, brave, wind) {
    const speed = Math.hypot(u.vel[0], u.vel[2]), run = clamp(speed / 3), beat = t * (wind ? 17 : 12) + u.seed, float = u.def.hover > 0;
    let hop = float ? 0.07 * Math.sin(t * 2.6 + u.seed) : Math.abs(Math.sin(beat)) * 0.34 * run * u.size, fall = float || u.air ? 0 : Math.max(0, 1 - Math.abs(Math.sin(beat)) * 3) * run;
    let sy = 1 + 0.035 * Math.sin(t * 2.4 + u.seed) - fall * 0.16, sx = 1 + fall * 0.09, lean = run * (float ? 0.28 : 0.14), roll = Math.sin(beat) * 0.11 * run, forward = 0;
    if (u.air) { lean = t * 13 + u.seed; sy = 1.12; sx = 0.94; }
    if (u.lunge > 0) { const k = Math.sin(clamp(1 - u.lunge / 0.2) * Math.PI); forward = k * (u.attack === 'touch' ? 0.3 : -0.1); lean += k * (u.attack === 'touch' ? 0.75 : -0.35); sy += k * 0.16; hop += k * 0.1; }
    if (u.fear > 0) { roll += Math.sin(t * 46 + u.seed) * 0.16; sy *= 0.86; }
    C.copy(WHITE);
    if (u.hurt > 0) C.setRGB(2.4, 1.6, 1.5); else if (brave) C.setRGB(1.25, 1.16, 1.05); else if (u.fear > 0) C.setRGB(0.72, 0.68, 0.95);
    const x = u.pos[0] + Math.sin(u.yaw) * forward, z = u.pos[2] + Math.cos(u.yaw) * forward;
    put(u.kind, x, u.pos[1] + hop, z, u.yaw, lean, roll, u.size * sx, u.size * sy, C);
    if (u.air || (wind && speed > 2)) { const l = u.air ? 0.055 : 0.13; D.streak('spark', [x - u.vel[0] * l, u.pos[1] + u.size * 0.5 - u.vel[1] * l, z - u.vel[2] * l], [x, u.pos[1] + u.size * 0.5, z], u.size * 0.2, u.air ? u.def.color : '#d8fbe6', u.air ? 0.55 : 0.38); }
    if (brave && Math.floor(u.seed) % 2 === 0) { const f = (t * 0.9 + u.seed) % 1; D.sprite('ember', u.pos[0] + Math.sin(u.seed + t) * 0.18, u.pos[1] + 0.15 + f * 0.6, u.pos[2] + Math.cos(u.seed + t) * 0.18, 0.05 * (1 - f), 0.05 * (1 - f), '#ffd27a'); }
    if (u.fear > 0) { const f = (t * 1.3 + u.seed) % 1; D.sprite('drop', u.pos[0] + Math.sin(u.seed) * 0.2, u.pos[1] + u.size + 0.1 + f * 0.15, u.pos[2] + Math.cos(u.seed) * 0.2, 0.03, 0.05, '#cfe6ff', { fade: 1 - f }); }
  }

  const body = { x: 0, y: 0, z: 0, r: 0.5, h: 1, f: 0.4, yaw: 0, seed: 0, spots: [[0, 0]], held: false };
  let sim_ = null;
  function foe(f, t) {
    if (f.def.body && (sim_.mode?.id === 'trip')) { if (!elsewhere?.has(f) && !f.under) { C.copy(WHITE); if (f.hurt > 0) C.setRGB(3.4, 3, 3); put(f.def.like, f.pos[0], (f.hop || 0) + (f.aloft ? 1.6 : 0), f.pos[2], f.yaw, 0, 0, f.size, f.size, C); } return; } // foesView.js draws it, warnings and all
    const def = f.def, speed = Math.hypot(f.vel[0], f.vel[2]), run = clamp(speed / 2.4), beat = t * (def.heavy ? 6 : 11) + f.seed, s = f.size;
    let hop = Math.abs(Math.sin(beat)) * (def.heavy ? 0.05 : 0.16) * run * s, sy = 1 + 0.025 * Math.sin(t * 2 + f.seed), sx = 1, lean = run * 0.12, roll = Math.sin(beat) * 0.1 * run, y = 0, shake = 0;
    if (f.fresh > 0) { const k = 1 - f.fresh / 0.6; sy *= k; sx *= k; }
    const a = f.act, move = f.move || (a?.phase === 'windup' ? { t: a.t, total: a.total, kind: a.def.kind === 'lobs' ? 'lob' : 'slam' } : null);
    if (a?.phase === 'rest' && def.guard) { lean += 0.26; sy *= 0.9; hop = 0; y += 0.02 * Math.sin(t * 9); } // out of breath: this is the moment
    if (a?.phase === 'go' && a.def.kind === 'dash') { lean += 0.55; y += 0.1; }
    if (move) {
      const k = clamp(1 - move.t / move.total), kind = move.kind;
      if (kind === 'slam') { lean -= 0.42 * ease(k); y += 0.3 * ease(k); sy += 0.1 * k; shake = k * 0.03; }
      else if (kind === 'howl') { sy += 0.14 * ease(k); sx += 0.12 * ease(k); lean -= 0.25 * k; shake = 0.02 + k * 0.05; }
      else { lean -= 0.4 * ease(k); sy -= 0.1 * k; }
    }
    if (f.lunge > 0) { const k = Math.sin(clamp(1 - f.lunge / 0.3) * Math.PI); lean += k * 0.6; if (f.kind === 'brute') { sy -= 0.25 * k; sx += 0.12 * k; } }
    if (f.stun > 0 || f.held > 0) { roll += Math.sin(t * 9 + f.seed) * 0.12; for (let i = 0; i < 3; i++) { const a = t * 4 + i * 2.1; D.sprite('flash', f.pos[0] + Math.sin(a) * f.radius, s * 1.05, f.pos[2] + Math.cos(a) * f.radius, 0.1, 0.1, '#ffe45c', { fade: 0.9 }); } }
    if (f.riled > 0) { const q = (t * 1.6 + f.seed) % 1; D.sprite('ember', f.pos[0] + Math.sin(f.seed + t * 3) * 0.16, s * 0.6 + q * 0.7, f.pos[2] + Math.cos(f.seed + t * 3) * 0.16, 0.09 * (1 - q), 0.09 * (1 - q), '#c58aff', { fade: 1 - q * q }); }
    if (def.riles && !f.stun) floor.circle(f.pos[0], f.pos[2], def.riles, 0, '#b07aff', 0.5); // whoever stands in it is bolder
    const st = f.status, cold = st.frozen?.k || 0;
    C.copy(WHITE); if (cold) C.setRGB(1 + cold * 1.2, 1 + cold * 2.2, 1 + cold * 3); if (st.wet) C.multiplyScalar(0.82); if (f.hurt > 0) C.setRGB(3.4, 3, 3);
    put(f.kind, f.pos[0] + Math.sin(t * 60) * shake, y + hop, f.pos[2], f.yaw, lean, roll, s * sx, s * sy, C);
    if (f.kind === 'nest') { const beat2 = 0.5 + 0.5 * Math.sin(t * 2.4 + f.seed); D.glow(f.pos[0], 0.5, f.pos[2], 1.9, '#ff5a3a', 0.24 + 0.16 * beat2); D.shine(f.pos[0], 0.8, f.pos[2], '#ff6a42', 5 + 3 * beat2); floor.mark('ring', f.pos[0], f.pos[2], 1.9 + 0.1 * beat2, '#ff4a30', { strength: 0.35 }); }
    if (f.turned) ally(f, t); else if (sim_.ground && !def.still) { // whose side it is on, on the ground: points for the big ones, a small red ring in a crowd
      if (f.size >= 0.8) floor.side('wild', f.pos[0], f.pos[2], f.radius * 0.95, t * 0.25); else floor.mark('ring', f.pos[0], f.pos[2], f.radius + 0.14, '#ff3b2c', { strength: 0.75 });
    }
    if (def.heavy || f.size > 1) {
      Object.assign(body, { x: f.pos[0], z: f.pos[2], r: f.radius * 0.9, h: s * 0.9, f: Math.min(0.5, 0.18 + s * 0.16), yaw: f.yaw, seed: f.seed });
      for (const id in st) if (st[id].k > 0.12) drawStatus(D, floor, id, st[id].k, body, t);
    } else for (const id in st) small(f, id, st[id].k, t);
  }
  /** One that has changed sides: our own ring, and hearts over it. */
  function ally(f, t) { floor.side('player', f.pos[0], f.pos[2], f.radius * 1.15, 0); for (let i = 0; i < 2; i++) { const q = (t * 0.7 + i / 2 + f.seed) % 1; D.sprite('ember', f.pos[0] + Math.sin(t * 2 + i * 3) * 0.3, f.size + 0.2 + q * 0.5, f.pos[2] + Math.cos(t * 2 + i * 3) * 0.3, 0.1 * (1 - q), 0.1 * (1 - q), '#ffd95c', { fade: 1 - q }); } }
  /** A status on a small foe: one or two pieces of it, because there are many of them. */
  function small(f, id, k, t) {
    const [x, , z] = f.pos, h = f.size;
    if (k < 0.15) return;
    if (id === 'burning') { D.sprite('flame', x, h * 0.35, z, 0.15 * k + 0.07, 0.3 * k + 0.14, '#ffffff', { seed: f.seed, pull: 0.15 }); }
    else if (id === 'wet') { for (let i = 0; i < 2; i++) { const q = (t * 1.3 + f.seed + i * 0.5) % 1; D.sprite('drop', x + Math.sin(f.seed + i * 3) * 0.16, h * 0.8 * (1 - q * q), z + Math.cos(f.seed + i * 3) * 0.16, 0.025, 0.045, '#6fbdf5', { pull: 0.12 }); } floor.mark('wet', x, z, 0.3, '#3aa0ff', { seed: f.seed, strength: 0.6 * k }); }
    else if (id === 'toxic') { const q = (t * 1.1 + f.seed) % 1; D.sprite('bubble', x + Math.sin(f.seed + t) * 0.12, h * 0.5 + q * 0.4, z + Math.cos(f.seed + t) * 0.12, 0.06 * (1 - q * 0.4), 0.06 * (1 - q * 0.4), '#c2d63c', { fade: 1 - q }); D.glow(x, h * 0.5, z, 0.34, '#a9d030', 0.3 * k); }
    else if (id === 'frozen') { for (let i = 0; i < 2; i++) D.draw('crystal', x + Math.sin(f.seed + i * 3) * 0.13, 0.06, z + Math.cos(f.seed + i * 3) * 0.13, [0.16 * k, 0.3 * k, 0.16 * k], '#c4ecff', [0.3, f.seed + i, 0.35 - i * 0.7], 0.9); }
  }

  function shots(F, t) {
    for (const real of F.shots) {
      // Between two heights a shot flies straight, whatever the land does below it.
      const over = real.lift ? real.lift[0] + (real.lift[1] - real.lift[0]) * clamp(1 - real.left / real.flight) - surface(real.pos[0], real.pos[2]) : 0, s = over ? { ...real, pos: [real.pos[0], Math.max(0.05, real.pos[1] + over), real.pos[2]] } : real;
      const v = s.arc ? s.vel : s.dir ? [s.dir[0] * s.speed, s.dir[1] * s.speed, s.dir[2] * s.speed] : [0, 0, 0], back = s.arc ? 0.06 : 0.035, tail = [s.pos[0] - v[0] * back, s.pos[1] - v[1] * back, s.pos[2] - v[2] * back];
      if (s.brew) { D.draw('chunk', s.pos[0], s.pos[1], s.pos[2], [0.42, 0.46, 0.42], s.color, [t * 9, s.id, t * 6]); D.streak('spark', tail, s.pos, 0.34, s.color, 0.8); D.glow(s.pos[0], s.pos[1], s.pos[2], 1.1, s.color, 0.6); continue; } // something mixed
      if (s.side === 'foe' && s.look) {
        const [x, y, z] = s.pos; if (s.look === 'rock') D.draw('chunk', x, y, z, [s.size * 2, s.size * 1.8, s.size * 2], s.color, [t * 5, s.id, t * 4]); else if (s.look === 'fire') { D.sprite('flame', x, y, z, s.size * 1.2, s.size * 1.9, '#ffffff', { seed: s.id }); D.streak('spark', tail, s.pos, s.size, '#ff9a3c', 0.8); D.glow(x, y, z, 1.1, '#ff7a2a', 0.6); }
        else if (s.look === 'web') { for (let i = 0; i < 3; i++) { const a = t * 7 + i * 1.047, r = s.size * 1.6; D.streak('spark', [x - Math.sin(a) * r, y - Math.cos(a) * r, z], [x + Math.sin(a) * r, y + Math.cos(a) * r, z], 0.05, '#ffffff', 0.95); } D.sprite('bubble', x, y, z, s.size, s.size, '#f0ecff', { seed: s.id }); } else { D.sprite('ember', x, y, z, s.size, s.size, '#ffffff'); D.glow(x, y, z, 0.9, s.color, 0.8); D.streak('spark', tail, s.pos, s.size * 0.7, s.color, 0.9); }
        floor.circle(s.to[0], s.to[2], s.radius, clamp(1 - s.left / s.total), '#ff4a30', 1);
      } else if (s.side === 'foe') {
        D.sprite('bubble', s.pos[0], s.pos[1], s.pos[2], 0.26, 0.26, '#d45bf0', { seed: s.id }); D.glow(s.pos[0], s.pos[1], s.pos[2], 0.6, '#c04bd8', 0.5); D.streak('jet', tail, s.pos, 0.12, '#d88af0', 0.8);
        floor.circle(s.to[0], s.to[2], s.radius, clamp(1 - s.left / s.total), '#ff4a30', 1);
      } else if (s.stone && s.status) { const c = STONES[s.status] || '#a89b88'; D.draw('chunk', s.pos[0], s.pos[1], s.pos[2], [s.size * 1.7, s.size * 1.5, s.size * 1.7], c, [t * 11, s.id, t * 7]); D.streak('spark', tail, s.pos, s.size * 0.9, c, 0.7); D.glow(s.pos[0], s.pos[1], s.pos[2], 0.6, c, 0.5); }
      else if (s.status === 'wet') { D.sprite('drop', s.pos[0], s.pos[1], s.pos[2], s.size, s.size * 1.2, '#6fbdf5', { pull: 0.1 }); D.streak('jet', tail, s.pos, s.size * 0.6, '#8fd0ff', 0.7); }
      else if (s.status === 'frozen') { D.draw('crystal', s.pos[0], s.pos[1] - s.size, s.pos[2], [s.size * 1.3, s.size * 2.2, s.size * 1.3], '#c4ecff', [t * 9, s.id, 0.5], 1); D.streak('spark', tail, s.pos, s.size * 0.5, '#dff6ff', 0.5); }
      else if (s.status === 'burning') { D.sprite('flame', s.pos[0], s.pos[1], s.pos[2], s.size, s.size * 1.7, '#ffffff', { seed: s.id }); D.streak('spark', tail, s.pos, s.size * 0.8, '#ffa040', 0.8); D.glow(s.pos[0], s.pos[1], s.pos[2], 0.7, '#ff8a2e', 0.5); }
      else if (s.status === 'toxic') { D.sprite('bubble', s.pos[0], s.pos[1], s.pos[2], s.size * 1.2, s.size * 1.2, '#c2d63c', { seed: s.id }); D.streak('jet', tail, s.pos, s.size * 0.6, '#c2d63c', 0.6); }
      else if (s.stone || s.bait) { D.draw('chunk', s.pos[0], s.pos[1], s.pos[2], [s.size * 1.7, s.size * 1.5, s.size * 1.7], s.bait ? '#ffcf6a' : '#a89b88', [t * 11, s.id, t * 7]); D.streak('spark', tail, s.pos, s.size * 0.5, s.bait ? '#ffe9a8' : '#ffffff', 0.4); }
      else if (s.thing && !s.status) { D.draw('chunk', s.pos[0], s.pos[1], s.pos[2], [s.size * 1.6, s.size * 1.4, s.size * 1.6], '#a89b88', [t * 8, s.id, t * 5]); }
      else { D.streak('bolt', [s.pos[0] - v[0] * 0.03, s.pos[1] + Math.sin(s.id * 3 + t * 60) * 0.07, s.pos[2] - v[2] * 0.03], s.pos, 0.07, s.color, 1); D.sprite('ember', s.pos[0], s.pos[1], s.pos[2], 0.09, 0.09, s.color); }
    }
  }

  function moments(dt) {
    for (let i = flying.length - 1; i >= 0; i--) {
      const q = flying[i]; q.t += dt; const k = q.t / q.life; if (k >= 1) { flying.splice(i, 1); continue; } if (k < 0) continue;
      const at = (f) => [q.a[0] + (q.b[0] - q.a[0]) * f, q.a[1] + (q.b[1] - q.a[1]) * f + Math.sin(f * Math.PI) * q.up, q.a[2] + (q.b[2] - q.a[2]) * f], e = k * k, now = at(e);
      D.streak('spark', at(Math.max(0, e - 0.22)), now, 0.13, q.color, 0.95); D.sprite('ember', now[0], now[1], now[2], 0.15, 0.15, q.color);
    }
    for (let i = swings.length - 1; i >= 0; i--) {
      const w = swings[i]; w.t += dt; const k = w.t / 0.2; if (k >= 1) { swings.splice(i, 1); continue; }
      const head = -w.arc + 2 * w.arc * ease(clamp(k * 1.25)), n = 9;
      for (let j = 0; j < n; j++) { const a = w.yaw - w.side * (head - j * 0.13), b = w.yaw - w.side * (head - (j + 1) * 0.13); if (head - (j + 1) * 0.13 < -w.arc) break; for (const r of [0.95, 0.72]) D.streak('spark', [w.at[0] + Math.sin(b) * w.range * r, w.at[1], w.at[2] + Math.cos(b) * w.range * r], [w.at[0] + Math.sin(a) * w.range * r, w.at[1], w.at[2] + Math.cos(a) * w.range * r], 0.13 * r, w.color, (1 - j / n) * (1 - k * k)); }
    }
    for (let i = loops.length - 1; i >= 0; i--) {
      const l = loops[i]; l.t += dt; const k = l.t / 0.55; if (k >= 1) { loops.splice(i, 1); continue; }
      const n = l.ring.length, fade = 1 - k * k;
      for (let j = 0; j < n; j++) { const a = l.ring[j], b = l.ring[(j + 1) % n], y = 0.25 + 0.5 * k; D.streak(l.full ? 'bolt' : 'spark', [a[0], y, a[2]], [b[0], y, b[2]], l.full ? 0.11 : 0.06, l.full ? '#ffd84a' : '#d8f4ff', fade); }
    }
  }

  /** Stop and go: what every foe has decided to do, the ground the player may walk, and the plan so far. */
  function rounds(sim, t) {
    const R = sim.mode?.rounds; if (!R) return;
    if (R.phase === 'plan') {
      floor.mark('ring', R.origin[0], R.origin[2], sim.mode.def.walk + 0.4, '#d8f4ff', { strength: 0.4 });
      for (const it of R.intents) {
        const a = sim.byId(it.id); if (!a || it.what !== 'move') continue;
        const pulse = 0.35 + 0.15 * Math.sin(t * 3);
        if (it.kind === 'dash') floor.lane(a.pos[0], a.pos[2], Math.atan2(it.dir[0], it.dir[1]), it.length, it.radius, pulse, '#ff4a30', 1);
        else if (it.kind === 'burst') floor.circle(a.pos[0], a.pos[2], it.radius, pulse, '#ff4a30', 1); else floor.circle(it.at[0], it.at[2], 0.8, pulse, '#ff4a30', 1);
      }
    }
    R.plan.forEach((x, i) => { if (R.phase === 'act' && i < R.sent) return; const r = x.item.card.move?.radius || 0.8; floor.circle(x.at[0], x.at[2], r, 0.1, '#5fdcff', 0.9); floor.mark('ring', x.at[0], x.at[2], 0.5, '#ffffff', { strength: 0.8 }); });
  }

  return {
    group,
    /** Where tall grass has to give way: around our own small ones, and around the big foes. */
    crowd(sim) {
      const F = sim.mode?.field; if (!F) return [];
      const on = F.units.filter((u) => !u.agent && !u.air), mid = on.length ? [on.reduce((n, u) => n + u.pos[0], 0) / on.length, 0, on.reduce((n, u) => n + u.pos[2], 0) / on.length] : null;
      return [...(mid ? [{ pos: mid, radius: Math.min(3.2, 0.8 + Math.sqrt(on.length) * 0.4) }] : []), ...F.foes.filter((f) => f.size > 1), ...F.foes.filter((f) => f.size <= 1).slice(0, 3)];
    },
    /** Bodies of all kinds in one draw call each, effects through the shared pieces. */
    sync(sim, t, dt) { sim_ = sim;
      rounds(sim, t);
      const F = sim.mode?.field; group.visible = !!F;
      if (shown !== F) { shown = F; for (const v of finds.values()) group.remove(v); finds.clear(); flying.length = swings.length = loops.length = 0; }
      if (!F) return;
      hits = 0;
      for (const s of sets.values()) s.n = 0;
      const brave = F.brave > 0, wind = F.wind > 0;
      for (const u of F.units) if (!u.agent) own(u, t, dt, brave, wind); else if (wind || brave) { const f = (t * 1.2 + u.seed) % 1; D.sprite(wind ? 'wisp' : 'ember', u.pos[0] + Math.sin(t * 3 + u.seed) * u.radius, 0.2 + f, u.pos[2] + Math.cos(t * 3 + u.seed) * u.radius, 0.09, 0.09, wind ? '#c8ffe0' : '#ffd27a', { fade: 1 - f }); }
      for (const f of F.foes) foe(f, t);
      for (const q of F.strays) { const blink = q.left < 4 && Math.sin(t * 12) > 0.3 ? 0.4 : 1; C.setRGB(0.62 * blink, 0.68 * blink, 0.74 * blink); put(q.kind, q.pos[0], (defs.kind[q.kind].hover || 0) * 0.5 + Math.abs(Math.sin(t * 3 + q.seed)) * 0.09, q.pos[2], q.yaw + Math.sin(t + q.seed) * 0.6, 0, 0, defs.kind[q.kind].size, defs.kind[q.kind].size, C); floor.mark('ring', q.pos[0], q.pos[2], 0.46 + 0.05 * Math.sin(t * 4 + q.seed), defs.kind[q.kind].color, { strength: 0.75 * blink }); }
      for (const m of F.morsels) { const b = Math.sin(t * 3 + m.seed), blink = m.left < 4 && Math.sin(t * 14) > 0.4 ? 0.3 : 1; put('morsel', m.pos[0], 0.12 + 0.05 * b, m.pos[2], t * 1.6 + m.seed, 0, 0, 0.2, 0.26 * blink + 0.01); D.glow(m.pos[0], 0.24, m.pos[2], 0.26, '#ffcf5a', 0.34 * blink); }
      for (const [f, v] of finds) if (!F.finds.includes(f)) { group.remove(v); finds.delete(f); } // its square of the wild sleeps
      for (const f of F.finds) {
        if (f.far) { const v = finds.get(f); if (v) v.visible = false; continue; }
        let v = finds.get(f); const dear = f.id === 'heartstone';
        if (!v && !f.taken) { v = materials.make(f.id); v.scale.setScalar(1.7); finds.set(f, v); group.add(v); }
        if (!v) continue;
        v.visible = !f.taken; if (f.taken) continue;
        if (f.id === 'berries') { v.position.set(f.pos[0], surface(f.pos[0], f.pos[2]) - 0.04, f.pos[2]); v.rotation.y = f.seed * 2.4; floor.mark('ring', f.pos[0], f.pos[2], 0.8, '#ff9aa8', { strength: 0.4 }); D.glow(f.pos[0], 0.4, f.pos[2], 0.6, '#ff8a9a', 0.16); continue; } // it grows there
        v.position.set(f.pos[0], 0.12 + 0.07 * Math.sin(t * 1.8 + f.seed) + surface(f.pos[0], f.pos[2]), f.pos[2]); v.rotation.y = t * 0.5 + f.seed;
        D.glow(f.pos[0], 0.6, f.pos[2], 0.95, dear ? '#ff7aa0' : '#fff0b8', dear ? 0.55 : 0.3); floor.mark('ring', f.pos[0], f.pos[2], 0.85 + 0.08 * Math.sin(t * 2.4), '#ffe9a8', { strength: 0.6 });
        for (let i = 0; i < 3; i++) { const q = (t * 0.35 + i / 3 + f.seed * 0.3) % 1; D.sprite('ember', f.pos[0] + Math.sin(i * 2.1 + t * 0.4) * 0.42, 0.2 + q * 1.8, f.pos[2] + Math.cos(i * 2.1 + t * 0.4) * 0.42, 0.045, 0.045, '#ffe9a8', { fade: Math.sin(q * 3.14) }); }
      }
      shots(F, t); moments(dt);
      // What is about to hit, and who has been picked out.
      for (const f of F.foes) if (f.move) { const k = clamp(1 - f.move.t / f.move.total), mv = f.def.move; if (mv.kind === 'slam') floor.circle(f.pos[0], f.pos[2], mv.radius, k, '#ff4a30', 1); else if (mv.kind === 'howl') floor.circle(f.pos[0], f.pos[2], mv.radius, k, '#b07aff', 0.8); }
      const aim = F.mark || F.sight;
      if (aim) { if (F.mark || sim.mode.id !== 'trip') floor.circle(aim.pos[0], aim.pos[2], aim.radius + 0.4, 0, F.mark ? '#ff8a4a' : '#ffe9b0', F.mark ? 1 : 0.7); // on a trip whoever is in reach has a ring of its own (trip/buildsView.js)
        if (F.mark) D.draw('marker', aim.pos[0], aim.size + 0.75 + Math.sin(t * 6) * 0.1, aim.pos[2], [0.5, 0.36, 0.5], '#ff7a3a', [Math.PI, t * 2, 0]); }
      else if (F.spot) floor.mark('ring', F.spot[0], F.spot[2], 0.9 + 0.1 * Math.sin(t * 6), '#ff8a4a', { strength: 0.8 });
      if (F.order.id === 'gather') floor.mark('ring', sim.player.pos[0], sim.player.pos[2], 2.3, '#ffe28a', { strength: 0.3 });
      for (const s of sets.values()) { s.mesh.count = s.n; s.mesh.visible = s.n > 0; if (s.n) s.mesh.instanceMatrix.needsUpdate = s.mesh.instanceColor.needsUpdate = true; }
    },

    onEvent(e, sim) {
      if (e.type !== 'field') return;
      const color = (id) => defs.kind[id]?.color || '#ffd77a', p = sim.player.pos;
      switch (e.what) {
        case 'hit': if (hits++ < 7) { if (e.damage > 9) bursts.hit(e.pos, '#6a5a80', e.damage * 0.6); else bursts.spray(2, 'chunk', e.pos, 1.8, 1.9, { from: 0.045, to: 0.012, life: 0.36, pull: 10, spin: 9, color: '#4b3d60' }); bursts.spray(2, 'spark', e.pos, 2.4, 1.6, { from: 0.016, to: 0.006, life: 0.2, pull: 6, color: e.status ? db.effects[e.status].color : '#ffe9c0', tail: 0.04 }); } break;
        case 'felled': {
          const k = Math.min(1.8, 0.45 + e.size * 0.6); bursts.spray(Math.round(7 * k + 3), 'chunk', e.pos, 2.4 * k, 3 * k, () => ({ from: 0.05 + rand() * 0.1 * k, to: 0.03, life: 0.6 + rand() * 0.6, pull: 13, spin: 9, floor: true, color: rand() > 0.5 ? '#4b3d60' : '#2c2238' }));
          bursts.spray(6, 'smoke', e.pos, 1.2 * k, 0.8 * k, { from: 0.12 * k, to: 0.42 * k, life: 0.6, drag: 3, color: '#584a68', fade: 0.5 }); bursts.spray(5, 'ember', e.pos, 1.4 * k, 2.4, { from: 0.05, to: 0.01, life: 0.6, drag: 1, color: '#ff6a42' });
          if (e.foe === 'nest') { bursts.react('explosion', [e.pos[0], 0.8, e.pos[2]], { reach: 3.4 }); jolt(1); } else if (e.size > 1.8) jolt(0.45); break; }
        case 'lost': bursts.spray(5, 'smoke', e.pos, 0.9, 0.9, { from: 0.08, to: 0.26, life: 0.45, drag: 3, color: color(e.kind), fade: 0.7 }); bursts.spray(4, 'ember', e.pos, 1.1, 1.8, { from: 0.045, to: 0.01, life: 0.5, drag: 1, color: color(e.kind) }); break;
        case 'landed': bursts.dust(e.pos, 2, 0.45); break;
        case 'took': bursts.status(e.status, e.pos); break;
        case 'slam': bursts.dust(e.pos, 20, 1.5); bursts.hoop(e.pos, e.radius, '#ffb08a', 0.35); bursts.spray(14, 'chunk', [e.pos[0], 0.1, e.pos[2]], 4.2, 5, () => ({ from: 0.05 + rand() * 0.09, to: 0.03, life: 0.8, pull: 14, spin: 9, floor: true, color: '#7d6a52' }), 0.8); jolt(0.6 * Math.max(0, 1 - Math.hypot(e.pos[0] - p[0], e.pos[2] - p[2]) / 16)); break;
        case 'howl': for (let i = 0; i < 3; i++) bursts.spray(1, 'smoke', e.pos, 0, 0, { from: 0.1, to: 0.1, life: 0.01 }), bursts.hoop(e.pos, e.radius * (0.6 + i * 0.2), e.calm ? '#ffe2a0' : '#a06bff', 0.45 + i * 0.12); bursts.spray(16, 'wisp', e.pos, 6, 0.6, { from: 0.25, to: 0.7, life: 0.8, drag: 1.4, color: '#7a52d8', fade: e.calm ? 0.35 : 0.9 }); break;
        case 'broken': bursts.strong(e.pos); break;
        case 'burst': if (e.look) break; bursts.hoop(e.pos, e.radius, '#e08af5', 0.3); bursts.spray(12, 'jet', [e.pos[0], 0.1, e.pos[2]], 2.6, 3, () => ({ from: 0.03, to: 0.012, life: 0.42, pull: 10, color: '#d88af0', tail: 0.05 }), 0.2); bursts.spray(7, 'bubble', [e.pos[0], 0.15, e.pos[2]], 1.6, 1.6, () => ({ from: 0.05, to: 0.13, life: 0.5, drag: 1.5, color: '#d45bf0' }), 0.3); break;
        case 'splash': bursts.hoop(e.pos, e.radius, '#a8dcff', 0.35); bursts.spray(22, 'jet', [e.pos[0], 0.1, e.pos[2]], 3, 4.4, () => ({ from: 0.02 + rand() * 0.025, to: 0.01, life: 0.4 + rand() * 0.25, pull: 12, color: '#8fd0ff', tail: 0.05 }), 0.4); bursts.spray(8, 'drop', [e.pos[0], 0.2, e.pos[2]], 2, 3.6, () => ({ from: 0.05, to: 0.02, life: 0.5, pull: 12, color: '#6fbdf5' }), 0.3); break;
        case 'swing': swings.push({ at: [e.pos[0], 0.85, e.pos[2]], yaw: e.yaw, range: e.range, arc: e.arc, side: swings.side = -(swings.side || 1), color: defs.item[e.item].color, t: 0 }); if (e.hits) jolt(0.12); break;
        case 'bolt': bursts.bolt(e.from, e.to, e.color, 1.3); bursts.hit(e.to, '#6a5a80', 9); break;
        case 'mended': bursts.twinkle(e.pos, '#9cf0c0'); break;
        case 'order': {
          if (e.own) { bursts.hoop([e.pos[0], 0.05, e.pos[2]], 1.6, sim.mode.field.orderOf(e.order)?.color || '#ffffff', 0.3); break; } // an ability shows itself (trip/buildsView.js)
          const o = defs.order[e.order], at = [e.pos[0], 0.05, e.pos[2]];
          if (e.order === 'gather') for (let i = 0; i < 22; i++) { const a = (i / 22) * TAU, r = 3.4; bursts.fly('ember', { x: at[0] + Math.sin(a) * r, y: 0.3, z: at[2] + Math.cos(a) * r, vx: -Math.sin(a) * 7, vz: -Math.cos(a) * 7, from: 0.09, to: 0.03, life: 0.4, color: o.color, drag: 0 }); }
          else if (e.order === 'spread') { bursts.hoop(at, 5.5, o.color, 0.55); bursts.hoop(at, 3.4, o.color, 0.4); }
          else if (e.order === 'attack' && e.at) { bursts.hoop(e.at, 2, o.color, 0.4); for (let i = 0; i < 7; i++) flying.push({ a: [at[0], 1.7, at[2]], b: [e.at[0], 0.6, e.at[2]], t: -i * 0.03, life: 0.34, up: 1.2 + (i % 3) * 0.3, color: o.color }); }
          else if (e.order === 'brave') { bursts.hoop(at, 7, o.color, 0.6); bursts.hoop(at, 4, '#ffe2a0', 0.45); bursts.spray(26, 'ember', [at[0], 0.4, at[2]], 4.5, 3.4, () => ({ from: 0.05 + rand() * 0.06, to: 0.02, life: 0.7 + rand() * 0.4, drag: 1.6, color: rand() > 0.5 ? '#ffd27a' : o.color }), 0.6); jolt(0.25); }
          else if (e.order === 'wind') { for (let i = 0; i < 46; i++) { const a = (i / 46) * TAU * 3, r = 0.8 + i * 0.1; bursts.fly('spark', { x: at[0] + Math.sin(a) * r, y: 0.25 + (i % 5) * 0.22, z: at[2] + Math.cos(a) * r, vx: Math.cos(a) * 9 + Math.sin(a) * 4, vz: -Math.sin(a) * 9 + Math.cos(a) * 4, vy: 0.5, from: 0.045, to: 0.01, life: 0.55, wait: i * 0.006, drag: 1.4, tail: 0.09, color: '#d8fbe6', fade: 0.85 }); } bursts.dust(at, 10, 1.3, '#dfeede'); }
          break; }
        case 'loop': loops.push({ ring: e.ring, full: e.count > 0, t: 0 }); if (e.count) jolt(0.2); break;
        case 'strike': for (const to of e.to.slice(0, 6)) e.from.slice(0, 6).forEach((a, i) => flying.push({ a: [a[0], 0.4, a[2]], b: to, t: -i * 0.02, life: 0.2, up: 0.6, color: color(e.kind) })); break;
        case 'cut': bursts.hoop(e.pos, 1.4, '#ff7a5c', 0.35); break;
        case 'joined': case 'back': case 'split': bursts.twinkle(e.pos, e.kind ? color(e.kind) : '#ffe28a'); break;
        case 'grew': bursts.strong([e.pos[0], 0.7, e.pos[2]]); break;
        case 'morsel': bursts.spray(4, 'ember', e.pos, 0.6, 1.6, { from: 0.05, to: 0.01, life: 0.4, drag: 1, color: '#ffd76a' }); break;
        case 'found': bursts.twinkle(e.pos, '#ffe9a8'); break;
        case 'hatched': bursts.spray(6, 'ember', [e.pos[0], 0.5, e.pos[2]], 1.6, 2.2, { from: 0.06, to: 0.02, life: 0.5, color: '#ff6a42' }); break;
        case 'newKind': bursts.strong([p[0], 1.2, p[2]]); break;
        default:
      }
    },
  };
}
export const ALL_KINDS = Object.keys(OWN);
