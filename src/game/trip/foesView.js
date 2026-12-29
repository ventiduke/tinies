// Foes with bodies from the creature library (CREATURES.md) and moves of their own (core/modes/foeMoves.js): how they
// stand, strike and fall, the warnings on the ground, and what their attacks look like. It reads the state and never
// changes it. The bodies load after the first picture; until then, and if that fails, the plain shapes stand in.

import * as THREE from 'three';
import { matt } from '../scenery/kit.js';
import { createMotion } from '../creatures/motion.js';
import { drawStatus } from '../effects/statuses.js';
import { high, surface } from '../heights.js';

const SEEN = 62, MOST = 16, RED = '#ff4a30', clamp = (k) => Math.max(0, Math.min(1, k)), ease = (k) => k * k * (3 - 2 * k), EDGE = new THREE.Color('#c8301e'), WHITE = new THREE.Color('#ffffff'), SOFT = new THREE.Color('#8f2f30');
/** What fire, stone and the rest leave behind where they land. */
const LANDS = { fire: ['firering', 2.9], rock: ['groundslam', 2.4], web: ['snowburst', 2.4], ray: ['plasma', 2.2] };

export function createFoesView(scene, db, { D, floor, bursts, jolt, shows }) {
  const group = new THREE.Group(), bodies = new Map(), spare = new Map(); scene.add(group); let lib = null, asked = false;
  const kinds = db.modes.foes.filter((f) => f.body);

  function body(from, def, offset = 0) {
    const made = from.make(def.body, { coat: def.coat || null, size: def.scaleBody || 1, cast: true, own: true, offset }); made.mesh.material.userData.side = { value: def.big ? EDGE : SOFT }; made.mesh.renderOrder = 1; return { made, mat: made.mesh.material, size: def.scaleBody || 1 };
  }
  function take(f) {
    const list = spare.get(f.kind) || [], b = list.pop() || body(lib, f.def, f.id % 7);
    b.motion = Object.assign(b.made.motion, createMotion(f.id % 7)); b.at = f.pos.slice(); b.sleep = f.asleep ? 1 : 0; b.fly = b.sink = b.lie = 0; b.hp = f.hp; b.made.group.visible = true; group.add(b.made.group); return b;
  }
  const give = (kind, b) => { b.made.group.removeFromParent(); if (!spare.has(kind)) spare.set(kind, []); spare.get(kind).push(b); };

  /** One body: where it is, and how it holds itself. */
  function pose(f, b, t, dt) {
    const m = b.motion, a = f.act, big = f.def.big, moved = Math.hypot(f.pos[0] - b.at[0], f.pos[2] - b.at[2]), G = b.made.group; b.at = f.pos.slice(); const near = (k, to, rate) => { b[k] += (to - b[k]) * Math.min(1, dt * rate); };
    m.time = t; if (moved < 1 && !(f.hop > 0)) m.walked += moved / b.size; m.pace += ((moved / Math.max(dt, 0.001) > 0.35 && !f.under && !(f.hop > 0) ? 1 : 0) - m.pace) * Math.min(1, dt * 10);
    m.untilHit = a?.phase === 'windup' ? a.t : a?.phase === 'go' && (a.def.go || a.def.kind === 'dash') ? 0.1 : null; m.lead = a?.total || 0.4; m.sinceHit = f.sinceMove ?? 9; m.sinceHurt = f.hurt > 0 ? 0.12 - f.hurt : 9; if (f.def.moves == null) m.sinceHit = 9;
    near('sleep', f.asleep ? 1 : f.down > 0 ? 0.85 : 0, f.asleep || f.down > 0 ? 7 : 4); near('lie', f.down > 0 ? 1 : 0, 6); near('fly', f.aloft || (a?.def.high && a.phase === 'go') ? 1 : 0, a?.phase === 'go' ? 9 : 4.5); near('sink', f.under ? 1 : 0, f.under ? 9 : 22);
    m.sleep = b.sleep; m.fly = b.fly; m.rising = f.hop > 0 ? 3 : 0; m.cheer = a?.def.kind === 'roar' && a.phase !== 'rest' ? Math.sin(clamp(1 - a.t / a.total) * 3.14) * 0.6 : 0;
    const tired = a?.phase === 'rest' ? 0.12 : 0, grow = f.fresh > 0 ? 1 - f.fresh / 0.6 : 1, dive = a?.def.high && a.phase === 'go' && a.def.kind === 'dash' ? 0.35 : 1, up = b.up = (f.hop || 0) + b.fly * (big ? 3.4 : 0.5) * dive - b.sink * f.size * 1.15, shake = a?.phase === 'windup' && a.t < (a.def.lock ?? 0.3) ? 0.03 : 0;
    G.position.set(f.pos[0] + Math.sin(t * 61) * shake, high(f.pos[0], f.pos[2]) + up, f.pos[2]); G.rotation.set(tired - (f.stun > 0 ? Math.sin(t * 9) * 0.05 : 0), f.yaw, b.lie * 0.22 + (f.stun > 0 ? Math.sin(t * 8 + f.seed) * 0.12 : 0)); G.scale.setScalar(b.size * grow * (f.stage === 2 ? 1.04 : 1)); G.visible = b.sink < 0.97; b.made.pose();
    // Struck: a pale flash. About to strike: it glows hotter, so one sees it without looking at the ground. Cold, wet: like the others.
    const c = b.mat.color.set(f.def.tint || '#ffffff'), hot = a?.phase === 'windup' ? ease(clamp(1 - a.t / a.total)) : 0, cold = f.status.frozen?.k || 0; if (f.stage === 2) c.multiply(new THREE.Color(1.25, 0.98, 0.95)); if (hot) c.multiply(new THREE.Color(1 + hot * (big ? 0.35 : 0.2), 1 + hot * 0.08, 1)); if (cold) c.multiply(new THREE.Color(1 + cold * 0.4, 1 + cold * 0.9, 1 + cold * 1.4)); if (f.status.wet) c.multiplyScalar(0.84); if (f.hurt > 0.04) c.multiplyScalar(big ? 1.45 : 2.1);
    b.mat.userData.glow.value = f.asleep || f.down > 0 ? 0.15 : 1 + hot * 1.6 + (f.stage === 2 ? 0.5 : 0);
  }

  const shape = { x: 0, y: 0, z: 0, r: 0.5, h: 1, f: 0.4, yaw: 0, seed: 0, spots: [[0, 0]], held: false };
  /** Where a move is about to land, and what is going on while it does. */
  function warn(f, t) {
    const a = f.act; if (!a || a.phase === 'rest') return; const m = a.def, k = clamp(1 - a.t / Math.max(0.01, a.total)), [x, , z] = f.pos, wind = a.phase === 'windup';
    if (wind) {
      if (m.kind === 'circle') floor.circle(m.spot ? a.at[0] : x, m.spot ? a.at[2] : z, m.radius, k, RED, 1); else if (m.kind === 'leap') floor.circle(a.at[0], a.at[2], m.radius, k, RED, 1);
      else if (m.kind === 'cone') floor.cone(x, z, a.yaw, m.reach, m.arc, k, RED, 1); else if (m.kind === 'lane' || m.kind === 'dash') floor.lane(x, z, a.yaw, m.reach, m.half, k, RED, 1);
      else if (m.kind === 'beam') { floor.cone(x, z, a.yaw, m.reach, m.sweep + m.half / 6, k, RED, 0.7); floor.lane(x, z, a.yaw - a.sign * m.sweep, m.reach, m.half, 1, '#ffd0a0', 1); } else if (m.kind === 'ring') { floor.band(x, z, m.reach, clamp(0.12 + k * 0.25), '#ffb03a', 1); floor.circle(x, z, m.reach, 0, '#ffb03a', 0.55); } else if (m.kind === 'roar') floor.circle(x, z, m.radius, k, '#b07aff', 0.7);
      if (m.look === 'fire') { const h = f.size * 0.72, n = 5; for (let i = 0; i < n; i++) { const q = (t * 2 + i / n) % 1, w = i * 1.3 + t * 2; D.sprite('ember', x + Math.sin(a.yaw) * f.radius + Math.sin(w) * (1 - q) * 0.9, h + Math.cos(w * 1.3) * (1 - q) * 0.6, z + Math.cos(a.yaw) * f.radius + Math.cos(w) * (1 - q) * 0.9, 0.12, 0.12, '#ffb04a', { fade: q }); } D.glow(x + Math.sin(a.yaw) * f.radius, h, z + Math.cos(a.yaw) * f.radius, 0.6 + k * 1.3, '#ff7a2a', 0.3 + k * 0.5); }
      if (m.look === 'ray') { const h = eyeOf(f); D.glow(h[0], h[1], h[2], 0.3 + k * 1.1, '#ff5a4a', 0.4 + k * 0.5); if (m.reach) D.streak('spark', h, [x + Math.sin(a.yaw) * m.reach, 0.2, z + Math.cos(a.yaw) * m.reach], 0.02 + k * 0.03, '#ff6a5a', 0.35 + 0.4 * k); }
      return;
    }
    if (m.kind === 'ring') { floor.band(a.from[0], a.from[2], m.reach, a.r / m.reach, '#ff7a30', 1); const n = Math.round(6 + a.r * 2.4); for (let i = 0; i < n; i++) { const w = (i / n) * 6.283 + i * 0.7, hgt = 0.25 + 0.35 * ((i * 7) % 5) / 5; D.sprite('ember', a.from[0] + Math.sin(w) * a.r, hgt * 0.6, a.from[2] + Math.cos(w) * a.r, 0.16, 0.16, '#ffc08a', { fade: 0.85 }); if (i % 2 === 0) D.draw('chunk', a.from[0] + Math.sin(w) * a.r, hgt * 0.5, a.from[2] + Math.cos(w) * a.r, [0.24, 0.3, 0.24], '#7d6a5a', [i, t * 6, 0]); } }
    else if (m.kind === 'cone' && m.look === 'fire') {
      floor.cone(x, z, a.yaw, m.reach, m.arc, 1, RED, 0.7); const h = f.size * 0.7; for (let i = 0; i < 26; i++) { const q = (t * 1.9 + i / 26) % 1, w = a.yaw + Math.sin(i * 12.9) * m.arc * 0.85 * (0.4 + 0.6 * q), d = f.radius + q * (m.reach - f.radius); D.sprite('flame', x + Math.sin(w) * d, h * (1 - q) + 0.15 + 0.25 * q, z + Math.cos(w) * d, 0.22 + 0.75 * q, 0.3 + 0.95 * q, '#ffffff', { seed: i * 3.1, fade: 1 - q * q * 0.8 }); } D.shine(x + Math.sin(a.yaw) * 3, 1.2, z + Math.cos(a.yaw) * 3, '#ff8a3a', 40);
    } else if (m.kind === 'beam') {
      const h = eyeOf(f), end = [x + Math.sin(a.now) * m.reach, 0.25, z + Math.cos(a.now) * m.reach]; floor.lane(x, z, a.now, m.reach, m.half, 1, RED, 0.9); D.streak('spark', h, end, 0.62, '#ff5a3a', 0.8); D.streak('spark', h, end, 0.26, '#fff0e0', 1); D.streak('bolt', h, end, 0.3, '#ff9a7a', 0.7); D.glow(h[0], h[1], h[2], 1.5, '#ff6a4a', 0.9); D.shine(x + Math.sin(a.now) * 5, 1, z + Math.cos(a.now) * 5, '#ff6a4a', 45);
      for (let i = 0; i < 9; i++) { const d = 2 + ((i * 1.7 + t * 9) % (m.reach - 2)); D.sprite('ember', x + Math.sin(a.now) * d + Math.sin(i * 9 + t * 20) * 0.3, 0.2 + (i % 3) * 0.22, z + Math.cos(a.now) * d, 0.09, 0.09, '#ffd0a0'); }
    } else if (m.kind === 'dash') { floor.lane(a.from[0], a.from[2], a.yaw, m.reach, m.half, 1, RED, 0.6); if (Math.floor(t * 60) % 2 && !m.high) bursts.dust(f.pos, 2, f.radius * 0.7); if (f.def.big || m.high) for (const s of [-1, 1]) { const w = a.yaw + 1.571 * s, h = f.size * 0.5; D.streak('spark', [x + Math.sin(w) * m.half - Math.sin(a.yaw) * 2.4, h, z + Math.cos(w) * m.half - Math.cos(a.yaw) * 2.4], [x + Math.sin(w) * m.half * 0.7, h, z + Math.cos(w) * m.half * 0.7], 0.07, '#ffd8c0', 0.7); } }
    else if (m.kind === 'leap') floor.circle(a.at[0], a.at[2], m.radius, 1, RED, 1);
    else if (m.kind === 'burrow') { floor.mark('ring', x, z, f.radius + 0.35, RED, { strength: 0.9 }); if (Math.floor(t * 60) % 2) bursts.dust(f.pos, 3, 0.7); for (let i = 0; i < 5; i++) D.draw('chunk', x + Math.sin(i * 1.26 + t * 3) * 0.45, 0.05 + 0.12 * Math.abs(Math.sin(t * 13 + i)), z + Math.cos(i * 1.26 + t * 3) * 0.45, [0.3, 0.26, 0.3], '#8a6a4c', [t * 5, i, 0]); }
  }
  const eyeOf = (f) => [f.pos[0] + Math.sin(f.yaw) * f.radius * 0.7, f.size * 0.84, f.pos[2] + Math.cos(f.yaw) * f.radius * 0.7];

  return {
    /** Is the body of this one drawn here? */
    has: (f) => bodies.has(f),
    /** Foes that are drawn here at all, for whoever wants to know what the plain shapes still have to do. */
    async load(renderer, camera) {
      if (asked) return; asked = true;
      try { const { loadBeasts } = await import('../beasts/library.js'), made = await loadBeasts(['monsters', 'machines']); if (renderer.extensions.has('KHR_parallel_shader_compile')) { const all = kinds.map((def) => body(made, def)), box = new THREE.Group(); box.add(...all.map((b) => b.made.group)); await renderer.compileAsync(box, camera, scene); all.forEach((b, i) => give(kinds[i].id, b)); } lib = made; } catch (e) { console.warn('The bodies of the foes did not load. Plain shapes stand in.', e); }
    },
    get ready() { return !!lib; },
    /** A body of its own for a picture, or null as long as none are loaded. */
    face: (kind) => lib && (() => body(lib, db.modes.foe[kind]).made.group),
    clear() { for (const [f, b] of bodies) give(f.kind, b); bodies.clear(); },
    sync(sim, t, dt) {
      const F = sim.mode?.id === 'trip' ? sim.mode.field : null; if (!F) { if (bodies.size) this.clear(); return; }
      const eye = D.eye, far = (f) => Math.hypot(f.pos[0] - eye.x, f.pos[2] - eye.z), list = F.foes.filter((f) => f.def.body && !f.dead && far(f) < SEEN).sort((a, b) => (b.def.big ? 1e3 : 0) - (a.def.big ? 1e3 : 0) + far(a) - far(b)), show = new Set(lib ? list.slice(0, MOST) : []);
      for (const [f, b] of bodies) if (!show.has(f)) { bodies.delete(f); give(f.kind, b); }
      for (const f of show) { let b = bodies.get(f); if (!b) bodies.set(f, b = take(f)); pose(f, b, t, dt); }
      for (const f of F.foes) if (!f.def.body && f.act && !f.dead && far(f) < SEEN) warn(f, t);
      for (const f of list) {
        warn(f, t); if (f.asleep) { if (f.def.big) { const q = (t * 0.35) % 1; D.sprite('smoke', f.pos[0] + 0.4 * q, f.size * 0.7 + q * 1.4, f.pos[2], 0.25 + q * 0.5, 0.25 + q * 0.5, '#cfc6dc', { fade: 0.5 * (1 - q) }); } continue; } if (f.under) continue;
        if (!f.aloft) { if (f.turned) floor.side('player', f.pos[0], f.pos[2], f.radius * 1.15, 0); else if (f.size >= 0.8) floor.side('wild', f.pos[0], f.pos[2], f.radius * 0.95, t * 0.25); else floor.mark('ring', f.pos[0], f.pos[2], f.radius + 0.14, '#ff3b2c', { strength: 0.75 }); } else { floor.mark('shade', f.pos[0], f.pos[2], f.radius * 1.4, '#000000', { strength: 0.5 }); floor.side('wild', f.pos[0], f.pos[2], Math.max(0.5, f.radius * 0.8), t * 0.25); }
        if (f.stun > 0 || f.down > 0) for (let i = 0; i < 4; i++) { const a = t * 3.4 + i * 1.571, r = f.radius * 0.9; D.sprite('flash', f.pos[0] + Math.sin(a) * r, f.size * (f.down > 0 ? 0.72 : 1.05), f.pos[2] + Math.cos(a) * r, 0.1 + f.radius * 0.1, 0.1 + f.radius * 0.1, '#ffe45c', { fade: 0.9 }); }
        Object.assign(shape, { x: f.pos[0], z: f.pos[2], y: Math.max(0, bodies.get(f)?.up || 0), r: f.radius * 0.9, h: f.size * 0.9, f: Math.min(0.5, 0.18 + f.size * 0.16), yaw: f.yaw, seed: f.seed }); for (const id in f.status) if (f.status[id].k > 0.12) drawStatus(D, floor, id, f.status[id].k, shape, t);
      }
      if (F.web > 0) web(sim.player.pos, 0.55, t); for (const u of F.units) if (u.web > 0 && !u.dead) web(u.pos, u.radius, t);
    },
    onEvent(e, sim) {
      if (e.type !== 'field' || sim.mode?.id !== 'trip') return; const p = e.pos, me = sim.player.pos, close = p ? Math.max(0, 1 - Math.hypot(p[0] - me[0], p[2] - me[2]) / 20) : 0, big = e.big;
      if (e.what === 'foeMove') {
        const f = [p[0] + Math.sin(e.yaw) * (e.reach || 2), 0, p[2] + Math.cos(e.yaw) * (e.reach || 2)];
        if (e.kind === 'circle') { const at = e.look === 'burst' ? e.at : p; shows.area('smash', at, e.radius); bursts.dust(at, 18, e.radius * 0.5); bursts.hoop(at, e.radius, '#ffb08a', 0.35); jolt((big ? 0.8 : 0.4) * close); }
        else if (e.kind === 'ring') { shows.play('groundslam', p, { size: 1.1 }); bursts.dust(p, 16, 1.6); jolt(0.7 * close); }
        else if (e.kind === 'cone' && e.look !== 'fire') { for (let i = 0; i < 16; i++) { const k = i / 15, a = e.yaw + (k * 2 - 1) * e.arc, r = e.reach * 0.92; bursts.fly('spark', { x: p[0] + Math.sin(a) * r * 0.75, y: big ? 1.1 : 0.5, z: p[2] + Math.cos(a) * r * 0.75, vx: Math.cos(a) * 9, vz: -Math.sin(a) * 9, from: big ? 0.13 : 0.06, to: 0.01, life: 0.26, wait: k * 0.08, drag: 2, tail: 0.1, color: '#ffd8c0', fade: 0.9 }); } if (big) { bursts.dust([p[0] + Math.sin(e.yaw) * 2.4, 0, p[2] + Math.cos(e.yaw) * 2.4], 14, 1.6); jolt(0.4 * close); } }
        else if (e.kind === 'lane') { if (e.look === 'ray') { shows.play('laser', p, { up: 1.3, to: [f[0], surface(f[0], f[2]) + 0.4, f[2]], tint: '#ff5a4a' }); for (let i = 0; i < 3; i++) bursts.bolt([p[0], 1.4, p[2]], [f[0], 0.4, f[2]], '#ff7a5a', 1.2, i * 0.05); } else for (let d = 1; d < e.reach; d += 0.9) { bursts.dust([p[0] + Math.sin(e.yaw) * d, 0, p[2] + Math.cos(e.yaw) * d], big ? 5 : 2, big ? 0.9 : 0.4); if (big) bursts.spray(3, 'chunk', [p[0] + Math.sin(e.yaw) * d, 0.1, p[2] + Math.cos(e.yaw) * d], 1.6, 4, { from: 0.14, to: 0.04, life: 0.7, pull: 14, spin: 9, floor: true, color: '#8a7a66' }); } if (big) jolt(0.55 * close); }
        else if (e.kind === 'roar') { shows.play('dread', p, { size: e.radius / 3.2 }); for (let i = 0; i < 3; i++) bursts.hoop(p, e.radius * (0.5 + i * 0.25), '#ff8a6a', 0.4 + i * 0.12); jolt(0.8 * close); }
        else if (e.kind === 'burrow') { bursts.dust(p, 16, 1.2); bursts.spray(12, 'chunk', [p[0], 0.1, p[2]], 2.4, 4, { from: 0.12, to: 0.04, life: 0.7, pull: 13, spin: 8, floor: true, color: '#8a6a4c' }); }
      } else if (e.what === 'foeLand') { bursts.dust(p, big ? 20 : 9, e.radius * 0.5); bursts.hoop(p, e.radius, '#ffb08a', 0.28); if (e.foe.startsWith('ooze')) shows.play('honeysplash', p, { size: e.radius / 2, tint: '#a04bd0' }); jolt((big ? 0.7 : 0.18) * close); }
      else if (e.what === 'burst' && e.look) { const [id, span] = LANDS[e.look]; shows.play(id, p, { size: e.radius / span, ...(e.look === 'web' ? { tint: '#f0ecff' } : {}) }); if (e.look === 'rock') { bursts.spray(12, 'chunk', [p[0], 0.2, p[2]], 3, 4.5, { from: 0.2, to: 0.05, life: 0.8, pull: 14, spin: 9, floor: true, color: '#8b8794' }); bursts.dust(p, 12, 1.1); jolt(0.35 * close); } }
      else if (e.what === 'thud') { bursts.dust([p[0], 0, p[2]], 8, 0.5); jolt(0.12 * close); } else if (e.what === 'tossed') bursts.spray(6, 'spark', p, 3, 2.4, { from: 0.03, to: 0.006, life: 0.3, drag: 2, color: '#ffe0b0' });
      else if (e.what === 'crashed') { bursts.dust(p, 26, 1.8); bursts.spray(20, 'chunk', [p[0], 1, p[2]], 3.4, 4.5, { from: 0.2, to: 0.05, life: 0.9, pull: 13, spin: 9, floor: true, color: '#8f8b86' }); jolt(close); }
      else if (e.what === 'toppled') { shows.play('finisher', p, { size: 1.6 }); bursts.dust([p[0], 0, p[2]], 30, 2); bursts.hoop([p[0], 0, p[2]], 4, '#ffe28a', 0.5); jolt(0.9 * Math.max(0.3, close)); }
      else if (e.what === 'dodged') { bursts.hoop(p, 1.5, '#8fe8ff', 0.28); bursts.spray(12, 'spark', [p[0], 0.9, p[2]], 3.4, 2, { from: 0.03, to: 0.006, life: 0.35, drag: 2, color: '#d8f8ff' }); }
      else if (e.what === 'enraged') { shows.play('eruption', [p[0], 0, p[2]], { size: 1.1, tint: '#ff6a3a' }); jolt(0.6); }
      else if (e.what === 'woke') { bursts.strong([p[0], p[1], p[2]]); if (big) jolt(0.5); else shows.play('chest', [p[0], 0, p[2]], { tint: '#ff6a4a' }); }
      else if (e.what === 'bigFelled') { shows.play('starfall', p, { size: 1.6 }); shows.play('sunbeam', p, { size: 1.8, tint: '#ffe28a' }); bursts.hoop(p, 6, '#fff0b0', 0.8); jolt(1); }
    },
  };
  /** Threads that hold somebody to the ground. */
  function web([x, , z], r, t) { for (let i = 0; i < 6; i++) { const a = i * 1.047 + 0.3; D.streak('spark', [x + Math.sin(a) * (r + 0.55), 0.03, z + Math.cos(a) * (r + 0.55)], [x + Math.sin(a) * r * 0.4, 0.55 + 0.05 * Math.sin(t * 9 + i), z + Math.cos(a) * r * 0.4], 0.035, '#f4f0ff', 0.95); } floor.mark('ring', x, z, r + 0.4, '#f0ecff', { strength: 0.7 }); }
}
