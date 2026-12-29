// What a creature and a staff do together (core/trip/abilities.js), made visible: what goes on around them all the time,
// and a picture for each ability at the moment it happens. It reads the state and never changes it.

import * as THREE from 'three';
import { surface } from '../heights.js';
import { matt } from '../scenery/kit.js';
import { hiveShape } from '../modes/shapes.js';

const TAU = Math.PI * 2, clamp = (k) => Math.max(0, Math.min(1, k)), FAR = 60;
const ICE = '#c8efff', GOLD = '#ffd98a', WATER = '#8fd0ff', MARK = '#ffd83a';

export function createBuildsView(db, { scene, D, floor, bursts, jolt, shows, rand }) {
  const group = new THREE.Group(); scene.add(group);
  const hives = [], hive = () => { const m = new THREE.Mesh(hiveShape(), matt({ rim: true })); m.castShadow = true; group.add(m); return m; };
  const R = (a, b) => a + rand() * (b - a), at = (p, up = 0.4) => [p[0], up, p[2]];
  const near = (p, me, r) => clamp(1 - Math.hypot(p[0] - me[0], p[2] - me[2]) / r);
  /** Pieces that fly out from, or in to, the middle. */
  const ringOf = (p, r, n, kind, color, { inwards = false, up = 0.3, speed = 6, from = 0.09, life = 0.5 } = {}) => { for (let i = 0; i < n; i++) { const a = (i / n) * TAU, s = inwards ? -speed : speed, q = inwards ? r : r * 0.35; bursts.fly(kind, { x: p[0] + Math.sin(a) * q, y: up, z: p[2] + Math.cos(a) * q, vx: Math.sin(a) * s, vz: Math.cos(a) * s, from, to: 0.02, life, drag: 1.2, tail: 0.07, color }); } };
  const crystals = (p, r, n = 20) => bursts.spray(n, 'crystal', at(p, 0.2), r * 1.3, 3, () => ({ from: R(0.14, 0.3), to: 0.06, life: R(0.5, 0.9), pull: 11, spin: 9, floor: true, color: '#d4f2ff' }));

  const SHOW = {
    fireRush(e, k) { shows.area('burning', e.pos, e.radius); bursts.hoop(e.pos, e.radius, '#ffb04a', 0.4); bursts.spray(22, 'spark', at(e.pos), e.radius * 2.2, 5, () => ({ from: 0.035, to: 0.008, life: R(0.4, 0.8), pull: 9, floor: true, color: '#ffa63a' })); jolt(0.5 * k); },
    storm(e, k) { shows.play('thunderclap', e.pos, { size: 1.1, tint: '#ffe27a' }); bursts.hoop(e.pos, e.radius, '#ffe27a', 0.45); jolt(0.35 * k); },
    spit(e) { shows.area('toxic', e.pos, e.radius); bursts.hoop(e.pos, e.radius, '#c2d63c', 0.4); },
    challenge(e, k) { shows.play('groundslam', e.pos, { size: 1.2 }); for (let i = 0; i < 3; i++) bursts.hoop(e.pos, e.radius * (0.45 + i * 0.27), '#ff9a4a', 0.35 + i * 0.1); bursts.dust(e.pos, 22, 1.7); jolt(0.6 * k); },
    coldBreath(e, k) { shows.area('frozen', e.pos, e.radius); bursts.hoop(e.pos, e.radius, ICE, 0.45); if (e.from) for (let i = 0; i < 16; i++) { const q = i / 16, d = [e.pos[0] - e.from[0], e.pos[2] - e.from[2]]; bursts.fly('smoke', { x: e.from[0] + d[0] * q * 0.3, y: 0.5, z: e.from[2] + d[1] * q * 0.3, vx: d[0] * R(1, 2.2), vz: d[1] * R(1, 2.2), from: 0.12, to: 0.6, life: 0.5, wait: q * 0.12, drag: 2, color: '#e2f5ff', fade: 0.5 }); } jolt(0.2 * k); },
    spill(e, k) { shows.area('oiled', e.pos, e.radius); ringOf(e.pos, e.radius * 1.7, 26, 'drip', '#17120e', { inwards: true, speed: 9 }); bursts.hoop(e.pos, e.radius, '#6a5438', 0.45); jolt(0.2 * k); },
    drag(e) { ringOf(e.pos, e.radius, 30, 'drip', '#17120e', { inwards: true, speed: 11 }); bursts.hoop(e.pos, e.radius * 0.8, '#6a5438', 0.35); },
    gush(e, k) { shows.play('splash', e.pos, { size: 2.6 }); shows.play('heal', e.pos, { size: 1.1, tint: '#9cf0e0' }); bursts.hoop(e.pos, e.radius, WATER, 0.45); ringOf(e.pos, e.radius, 30, 'jet', WATER, { speed: 9, up: 0.25 }); jolt(0.25 * k); },
    bigWave(e, k) { shows.play('splash', e.pos, { size: 3 }); shows.play('heal', e.pos, { size: 1.2, tint: '#9cf0e0' }); for (const q of [1, 0.65]) bursts.hoop(e.pos, e.radius * q, WATER, 0.4 + q * 0.12); ringOf(e.pos, e.radius, 40, 'jet', WATER, { speed: 11, up: 0.3 }); ringOf(e.pos, e.radius, 24, 'drop', '#6fbdf5', { speed: 8, up: 0.6 }); jolt(0.35 * k); },
    wash(e) { bursts.hoop(e.pos, e.radius, '#d8f8ff', 0.5); bursts.spray(18, 'drop', at(e.pos, 1.8), 0.8, 0.4, () => ({ from: 0.05, to: 0.02, life: 0.6, pull: 9, color: '#a8ecff' }), 0.5); bursts.twinkle(at(e.pos, 1), '#d8f8ff'); },
    stand(e) { bursts.hoop(e.pos, e.radius, GOLD, 0.4); bursts.dust(e.pos, 16, 1.4); },
    iceRing(e, k) { bursts.hoop(e.pos, e.radius, ICE, 0.45); for (let i = 0; i < 18; i++) { const a = (i / 18) * TAU; crystals([e.pos[0] + Math.sin(a) * e.radius, 0, e.pos[2] + Math.cos(a) * e.radius], 0.4, 2); } jolt(0.2 * k); },
    mark(e) { bursts.hoop(e.pos, e.radius * 2, MARK, 0.4); bursts.hoop(e.pos, e.radius, '#ffffff', 0.3); },
    thunder(e, k) { shows.play('thunderclap', e.pos, { size: 0.9, tint: MARK }); jolt(0.4 * k); },
    behind(e) { const p = [e.pos[0], 0, e.pos[2]]; shows.play(e.deep ? 'doubleslash' : 'slash', p, { up: e.up * 0.6, size: 0.6 + e.radius * 0.6, tint: e.deep ? '#fff0a0' : '#e8f4ff' }); if (e.deep) { bursts.strong(at(p, e.up)); bursts.spray(12, 'spark', at(p, e.up), 4, 2.6, { from: 0.03, to: 0.006, life: 0.32, drag: 2, color: '#ffe27a' }); jolt(0.16); } },
    wind(e) { shows.play('leafwhirl', e.pos, { size: 1.3, tint: '#d8fbe6', second: '#a8f0c8' }); ringOf(e.pos, e.radius, 34, 'spark', '#d8fbe6', { speed: 8, up: 0.5, from: 0.05 }); },
    ram(e, k) { shows.play('heavyhit', [e.pos[0], 0, e.pos[2]], { up: e.up * 0.5 }); bursts.dust(e.pos, 14, 1.1); jolt(0.3 * k); },
    water(e) { bursts.hoop(e.pos, e.radius, WATER, 0.5); shows.play('splash', e.pos, { size: 1.3 }); },
    mend(e) { if (e.from) for (let i = 0; i < 7; i++) { const d = [e.pos[0] - e.from[0], e.pos[2] - e.from[2]]; bursts.fly('ember', { x: e.from[0], y: 0.7, z: e.from[2], vx: d[0] * 2.1, vy: 1.2, vz: d[1] * 2.1, from: 0.09, to: 0.03, life: 0.46, wait: i * 0.04, pull: 2.4, color: '#9cf0c0' }); } },
    bubble(e) { if (e.back) bursts.twinkle(at(e.pos, 1), '#a8ecff'); else { bursts.hoop(e.pos, 1.6, '#d8f8ff', 0.3); bursts.spray(20, 'drop', at(e.pos, 1), 3.2, 2.4, () => ({ from: 0.06, to: 0.02, life: 0.5, pull: 9, color: '#a8ecff' }), 0.5); jolt(0.2); } },
    swarm(e, k) { bursts.hoop(e.pos, e.radius, '#ffd95c', 0.35); ringOf(e.pos, e.radius * 2.2, 22, 'spark', '#ffd95c', { inwards: true, speed: 7, up: 0.8 }); jolt(0.15 * k); },
    hive(e) { bursts.dust(e.pos, 10, 1); bursts.hoop(e.pos, 1.6, '#ffc53a', 0.4); },
    charm(e) { shows.play('levelup', e.pos, { size: 0.8, tint: '#ffd95c' }); bursts.hoop(e.pos, e.radius + 1, '#ffd95c', 0.5); bursts.twinkle(at(e.pos, e.up), '#fff0b0'); },
    fireLine(e, k) { shows.play('firering', e.pos, { size: e.radius / 3 }); bursts.spray(9, 'spark', at(e.pos, 0.3), 2.4, 4.5, () => ({ from: 0.035, to: 0.008, life: R(0.4, 0.8), pull: 9, floor: true, color: '#ffa63a' })); jolt(0.12 * k); },
    stoke(e, k) { shows.play('explosion', [e.pos[0], 0, e.pos[2]], { size: 0.32 + e.radius * 0.25, up: e.up * 0.6 }); bursts.hoop(e.pos, e.radius + 0.5, '#ffd27a', 0.3); jolt(0.15 * k); },
    double(e) { bursts.hoop(e.pos, 1.5, '#f0b8ff', 0.35); bursts.twinkle(at(e.pos, 1.2), '#f0b8ff'); },
    bait(e) { bursts.dust(e.pos, 5, 0.6); bursts.hoop(e.pos, 1.6, '#ffcf6a', 0.4); },
    guard(e) { bursts.hoop(e.pos, e.radius, '#a8ecff', 0.4); if (e.back) bursts.spray(14, 'drop', at(e.pos), 3, 2.4, () => ({ from: 0.06, to: 0.02, life: 0.5, pull: 9, color: '#a8ecff' }), 0.4); else bursts.twinkle(at(e.pos, 0.8), '#d8f8ff'); },
    noFear(e) { for (const q of [1, 0.6]) bursts.hoop(e.pos, e.radius * q, '#d9a6ff', 0.4); bursts.twinkle(at(e.pos, 1), '#e8c8ff'); },
    hide(e) { shows.play('vanish', e.pos, { size: 0.5 + e.radius * 0.25, tint: '#b7a8ff' }); bursts.hoop(e.pos, e.radius, '#b7a8ff', 0.4); },
    smoke(e) { for (let i = 0; i < 46; i++) { const a = R(0, TAU), r = Math.sqrt(R(0, 1)) * e.radius; bursts.fly('smoke', { x: e.pos[0] + Math.sin(a) * r * 0.25, y: R(0.2, 0.9), z: e.pos[2] + Math.cos(a) * r * 0.25, vx: Math.sin(a) * r * 2.2, vz: Math.cos(a) * r * 2.2, vy: R(0.1, 0.5), from: 0.5, to: R(1.3, 2.1), life: R(0.7, 1) * e.seconds, drag: 3, color: i % 3 ? '#8d86a0' : '#c9c2d8', fade: 0.55 }); } bursts.hoop(e.pos, e.radius, '#c9c2d8', 0.5); },
    snatch(e, k) { shows.play('heavyhit', [e.pos[0], 0, e.pos[2]], { up: e.up, size: 0.8 }); bursts.twinkle(at(e.pos, e.up), '#ffe9a8'); jolt(0.2 * k); },
    dig(e) { bursts.dust(e.pos, 8, 0.7); bursts.spray(9, 'chunk', at(e.pos, 0.1), 1.8, 3.4, { from: 0.07, to: 0.03, life: 0.6, pull: 12, spin: 9, color: '#8a6a46' }); },
    dugUp(e) { bursts.dust(e.pos, 14, 1); bursts.spray(16, 'chunk', at(e.pos, 0.1), 2.2, 4.6, { from: 0.08, to: 0.03, life: 0.7, pull: 12, spin: 9, color: '#8a6a46' }); bursts.twinkle(at(e.pos, 0.6), '#ffd76a'); },
    fetched(e) { bursts.twinkle(at(e.pos, 0.5), '#ffe9a8'); bursts.dust(e.pos, 4, 0.5); },
    thief(e) { if (e.from) for (let i = 0; i < 9; i++) { const d = [e.pos[0] - e.from[0], e.pos[2] - e.from[2]]; bursts.fly('ember', { x: e.from[0], y: 1, z: e.from[2], vx: d[0] * 2, vy: 2.4, vz: d[1] * 2, from: 0.11, to: 0.04, life: 0.5, wait: i * 0.03, pull: 4.8, color: '#ffa0c0' }); } },
    thorns(e) { bursts.spray(5, 'chunk', at(e.pos, e.up), 2.4, 2, { from: 0.08, to: 0.03, life: 0.4, pull: 11, spin: 9, color: '#a89b88' }); },
  };

  /** Blocks of ice around somebody: they stand up quickly and shake before they break. */
  function block(f, t) { const k = Math.min(1, f.solid * 6), [x, , z] = f.pos, n = 6, r = f.radius * 0.95, late = f.solid < 0.6 ? Math.sin(t * 50) * 0.02 : 0; for (let i = 0; i < n; i++) { const a = (i / n) * TAU + f.seed, h = f.size * (0.62 + 0.24 * ((i * 7) % 3)) * k; D.draw('crystal', x + Math.sin(a) * r + late, 0, z + Math.cos(a) * r, [f.radius * 0.72, h, f.radius * 0.72], ICE, [Math.cos(a) * 0.16, a, -Math.sin(a) * 0.16], 0.72); } floor.mark('ring', x, z, f.radius + 0.35, ICE, { strength: 0.9 }); D.glow(x, f.size * 0.5, z, f.size * 0.8, '#a8e4ff', 0.3); }

  /** How far the staff reaches, on the ground, and a gold ring under whoever a strike would hit now. It shows while there is somebody to hit. */
  let ready = 0;
  function reach(sim, t, dt) {
    const mode = sim.mode, F = mode.field, A = mode.abilities, p = sim.player, it = A.staff.strike, me = p.pos; if (p.state !== 'active' || mode.drone.flying || mode.state !== 'play' || mode.combat?.on) { ready = 0; return; }
    const sweep = it.kind === 'sweep', range = sweep ? it.range : Math.min(it.range, 26), close = F.foes.some((f) => !f.dead && !f.under && !f.turned && !f.asleep && (f.hunt || f.def.still || !mode.sneak.quiet()) && Math.hypot(f.pos[0] - me[0], f.pos[2] - me[2]) - f.radius < (sweep ? range + 4.5 : range));
    ready += ((close ? 1 : 0) - ready) * Math.min(1, dt * 7); if (ready < 0.03) return;
    const { yaw, foes, at: land } = A.reach(), on = foes.length > 0, k = ready, tint = on ? '#ffe27a' : '#f3ead2', cool = F.attackCd > 0 ? 0.55 : 1;
    if (sweep) {
      const strength = (on ? 1 : 0.62) * k * cool; if (it.arc > 3) floor.circle(me[0], me[2], range, 0, tint, strength); else floor.cone(me[0], me[2], yaw, range, it.arc, 0, tint, strength);
    } else if (on && land && it.radius) floor.circle(land[0], land[2], it.radius, 0, tint, k * cool);
    else if (on) { const f = foes[0]; floor.lane(me[0], me[2], Math.atan2(f.pos[0] - me[0], f.pos[2] - me[2]), Math.hypot(f.pos[0] - me[0], f.pos[2] - me[2]) - f.radius, 0.09, 0, tint, 0.45 * k * cool); }
    for (const f of foes.slice(0, 12)) floor.circle(f.pos[0], f.pos[2], f.radius + 0.3 + 0.05 * Math.sin(t * 8), 0, '#ffd23a', k); // these a strike would hit
    // Looked at, but too far away: a grey ring.
    const far = F.sight; if (far && !foes.includes(far) && F.mark !== far) floor.circle(far.pos[0], far.pos[2], far.radius + 0.35, 0, '#aeb8bd', 0.6);
  }
  /** Whoever fetches something: what it carries over its head, and a trail to where it is going. */
  function errands(sim, t) {
    const mode = sim.mode, A = mode.abilities; for (const g of mode.friends.groups) {
      const e = A.errand(g), u = mode.friends.bodies(g)[0]; if (!e || !u) continue; const [x, , z] = u.pos, up = u.size + 0.55 + 0.06 * Math.sin(t * 6);
      if (e.what === 'bring') { const c = e.id === 'heartstone' ? '#ff7aa0' : db.trip.forage[e.id] ? '#ff6a7a' : db.trip.throwOf[e.id]?.color || '#ffe9a8'; D.draw('chunk', x, up, z, [0.34, 0.34, 0.34], c, [0, t * 3, 0.3]); D.glow(x, up, z, 0.6, c, 0.6); }
      else if (e.what === 'fetch' && u.errand) { const [a, , b] = u.errand.pos, d = Math.hypot(a - x, b - z), n = Math.min(14, Math.floor(d / 1.2)); for (let i = 1; i <= n; i++) { const q = (i - (t * 2.4) % 1) / n; if (q > 0) D.sprite('ember', x + (a - x) * q, 0.16, z + (b - z) * q, 0.07, 0.07, '#ffd98a', { fade: 0.8 }); } floor.mark('ring', a, b, 0.8 + 0.1 * Math.sin(t * 7), '#ffd98a', { strength: 0.9 }); }
      else if (e.what === 'dig') D.sprite('smoke', x + Math.sin(t * 9) * 0.2, 0.25, z + Math.cos(t * 7) * 0.2, 0.3, 0.22, '#b89a72', { fade: 0.6 });
    }
    const f = mode.drone.flying ? null : A.pointed(); if (f) floor.mark('ring', f.pos[0], f.pos[2], 1 + 0.08 * Math.sin(t * 6), '#ffd98a', { strength: 1 });
  }

  return {
    group,
    sync(sim, t, dt = 0.016) {
      const mode = sim.mode, F = mode.field, A = mode.abilities, p = sim.player.pos, eye = mode.drone.eyes().pos, seen = (o) => Math.hypot(o.pos[0] - eye[0], o.pos[2] - eye[2]) < FAR; if (!A) return; reach(sim, t, dt); errands(sim, t);
      for (const f of F.foes) { if (f.solid > 0 && !f.dead && seen(f)) block(f, t); if (f.taunt?.left > 0 && !f.dead && f.size > 0.8) D.sprite('flash', f.pos[0], f.size * 1.18, f.pos[2], 0.16, 0.16, '#ff9a4a', { fade: 0.5 + 0.4 * Math.sin(t * 9) }); }
      for (const w of F.wards) {
        const [x, , z] = w.pos, k = Math.min(1, w.left * 2.5, (w.total - w.left) * 7), n = Math.round(w.radius * 5);
        if (w.look === 'ice') { for (let i = 0; i < n; i++) { const a = (i / n) * TAU, h = (0.55 + 0.5 * ((i * 5) % 4) / 3) * k; D.draw('crystal', x + Math.sin(a) * w.radius, 0, z + Math.cos(a) * w.radius, [0.4, h, 0.4], ICE, [Math.cos(a) * 0.3, a, -Math.sin(a) * 0.3], 0.9); } floor.mark('ring', x, z, w.radius, ICE, { strength: 0.8 * k }); }
        else { floor.mark('ring', x, z, w.radius, GOLD, { strength: k }); floor.mark('ring', x, z, w.radius * 0.94, '#ffffff', { strength: 0.35 * k }); for (let i = 0; i < n; i++) { const a = (i / n) * TAU + t * 0.35, q = (t * 0.8 + i * 0.37) % 1; D.streak('spark', [x + Math.sin(a) * w.radius, 0.05, z + Math.cos(a) * w.radius], [x + Math.sin(a) * w.radius, 0.35 + 0.6 * Math.sin(q * 3.14), z + Math.cos(a) * w.radius], 0.05, GOLD, 0.75 * k); } D.shine(x, 1, z, GOLD, 8 * k); }
      }
      // Going quietly: how far each one that has not noticed anybody would see, shorter behind its back, and which nests sleep.
      const Q = mode.sneak;
      if (Q.quiet()) {
        const list = F.foes.filter((f) => !f.dead && !f.hunt && !f.asleep && !f.def.still && !f.turned && Math.hypot(f.pos[0] - p[0], f.pos[2] - p[2]) < 24).sort((a, b) => Math.hypot(a.pos[0] - p[0], a.pos[2] - p[2]) - Math.hypot(b.pos[0] - p[0], b.pos[2] - p[2])).slice(0, 10);
        for (const f of list) {
          const n = 28, close = Math.hypot(f.pos[0] - p[0], f.pos[2] - p[2]) < f.def.sees * Q.share(f, p) + 2.5, tint = close ? '#ff9a6a' : '#e8ecff'; let last = null;
          for (let i = 0; i <= n; i++) { const a = f.yaw + (i / n) * TAU, o = [f.pos[0] + Math.sin(a), 0, f.pos[2] + Math.cos(a)], r = f.def.sees * Q.share(f, o), q = [f.pos[0] + Math.sin(a) * r, 0.07, f.pos[2] + Math.cos(a) * r]; if (last) D.streak('spark', last, q, 0.08, tint, close ? 0.85 : 0.5); last = q; }
        }
        for (const s of mode.sites) if (Q.sleeping(s) && seen(s.nest)) for (let i = 0; i < 2; i++) { const q = (t * 0.35 + i / 2) % 1; D.sprite('smoke', s.nest.pos[0] + 0.5 * q, s.nest.size + 0.4 + q * 1.3, s.nest.pos[2], 0.2 + q * 0.3, 0.2 + q * 0.3, '#cfc6dc', { fade: 0.5 * Math.sin(q * 3.14), seed: i }); }
      }
      if (Q.hidden > 0) for (let i = 0; i < 6; i++) { const a = t * 0.9 + i * 1.05, q = 0.5 + 0.5 * Math.sin(t * 1.7 + i); D.sprite('smoke', p[0] + Math.sin(a) * 0.55, 0.3 + q * 0.9, p[2] + Math.cos(a) * 0.55, 0.45, 0.35, '#6a5cb0', { fade: 0.34, seed: i }); }
      const M = A.marked; if (M && !M.f.dead) { const f = M.f, k = Math.min(1, M.left * 2); floor.mark('ring', f.pos[0], f.pos[2], f.radius + 0.55 + 0.08 * Math.sin(t * 7), MARK, { strength: k }); for (let i = 0; i < 4; i++) { const a = t * 1.8 + i * (TAU / 4), r = f.radius + 0.9; D.streak('spark', [f.pos[0] + Math.sin(a) * r, f.size * 0.55, f.pos[2] + Math.cos(a) * r], [f.pos[0] + Math.sin(a) * (r - 0.35), f.size * 0.55, f.pos[2] + Math.cos(a) * (r - 0.35)], 0.07, MARK, k); } }
      if (A.bubble) { const y = sim.player.pos[1] + 0.85; D.sprite('bubble', p[0], y, p[2], 1.12, 1.12, '#a8ecff', { seed: 3, fade: 0.55 }); }
      let n = 0; for (const m of hives) m.visible = false;
      for (const h of A.hives) { // it hums
        const [x, , z] = h.pos, k = Math.min(1, (h.total - h.left) * 4, h.left * 2), b = 1 + 0.05 * Math.sin(t * 14);
        const m = (hives[n] ||= hive()); m.visible = true; m.position.set(x, surface(x, z) - 0.03, z); m.scale.set(k * b * 0.95, k * (2 - b) * 0.95, k * b * 0.95); n += 1;
        D.glow(x, 0.7, z, 1.1, '#ffc53a', 0.4 * k); floor.mark('ring', x, z, 0.95, '#ffd95c', { strength: 0.8 * k });
        for (let i = 0; i < 4; i++) { const a = t * (3 + i * 0.6) + i * 1.6; D.sprite('ember', x + Math.sin(a) * 0.8, 0.8 + 0.3 * Math.sin(t * 4 + i), z + Math.cos(a) * 0.8, 0.06, 0.06, '#ffe27a'); }
      }
      for (const b of F.baits) { const [x, , z] = b.pos, k = Math.min(1, b.left * 2), y = 0.35 + 0.06 * Math.sin(t * 5); D.draw('chunk', x, y, z, [0.5 * k, 0.42 * k, 0.5 * k], '#ffcf6a', [0, t * 2, 0.2]); D.glow(x, y, z, 1, '#ffcf6a', 0.5 * k); for (let i = 0; i < 2; i++) { const q = (t * 0.6 + i / 2) % 1; floor.mark('ring', x, z, 0.6 + q * 3, '#ffcf6a', { strength: 0.7 * (1 - q) * k }); } }
      if (A.twice > 0) for (let i = 0; i < 2; i++) { const a = t * 4 + i * Math.PI; D.sprite('ember', p[0] + Math.sin(a) * 0.75, 1.1, p[2] + Math.cos(a) * 0.75, 0.12, 0.12, '#f0b8ff'); D.glow(p[0] + Math.sin(a) * 0.75, 1.1, p[2] + Math.cos(a) * 0.75, 0.35, '#f0b8ff', 0.5); }
      for (const u of F.units) if (u.ward) D.sprite('bubble', u.pos[0], u.size * 0.5 + (u.agent?.card.body.locomotion === 'fly' ? 0.9 : 0), u.pos[2], Math.max(0.5, u.size * 0.95), Math.max(0.5, u.size * 0.95), '#a8ecff', { seed: u.seed, fade: 0.35 + 0.3 * (u.ward.hp / u.max) });
      if (F.clean > 0) for (let i = 0; i < 3; i++) { const a = t * 3 + i * 2.1; D.sprite('ember', p[0] + Math.sin(a) * 0.7, 0.5 + 0.4 * Math.sin(t * 2 + i), p[2] + Math.cos(a) * 0.7, 0.06, 0.06, '#d8f8ff', { fade: 0.8 }); }
      for (const g of mode.friends.groups) {
        const list = mode.friends.bodies(g), S = A.of(g); if (g.out || !list.length) continue; const u = list[0], chill = S.abilities.findIndex((a) => a.kind === 'chill');
        if (chill >= 0 && chill < S.learned) { const r = S.abilities[chill].radius, busy = F.foes.some((f) => f.drag?.left > 0); floor.mark('ring', u.pos[0], u.pos[2], r, ICE, { strength: busy ? 0.5 : 0.16 }); if (busy) for (let i = 0; i < 7; i++) { const a = i * 2.4 + t * 0.4, q = (t * 0.3 + i / 7) % 1; D.sprite('smoke', u.pos[0] + Math.sin(a) * r * q, 0.12, u.pos[2] + Math.cos(a) * r * q, 0.5, 0.22, '#e2f5ff', { fade: 0.35 * Math.sin(q * 3.14), seed: i }); } }
        if (S.heat > 0) for (const o of list) for (let i = 0; i < Math.min(3, S.heat); i++) { const q = (t * 1.7 + i / 3 + o.seed) % 1; D.sprite('flame', o.pos[0] - Math.sin(o.yaw) * (0.2 + q * 0.6), 0.25 + q * 0.35, o.pos[2] - Math.cos(o.yaw) * (0.2 + q * 0.6), 0.16 * (1 - q), 0.26 * (1 - q), '#ffffff', { seed: o.seed + i }); }
      }
    },
    onEvent(e, sim) {
      const me = sim.player.pos;
      if (e.what === 'foraged') { bursts.twinkle(at(e.pos, 0.5), '#ff9aa8'); bursts.spray(10, 'chunk', at(e.pos, 0.4), 1.6, 2.6, () => ({ from: 0.06, to: 0.02, life: 0.5, pull: 10, spin: 8, color: rand() > 0.4 ? '#4f8f45' : '#ff4f6a' })); }
      else if (e.what === 'emptied') { bursts.spray(24, 'smoke', at(e.pos, 1), 1.6, 1.4, () => ({ from: 0.3, to: 1, life: R(0.8, 1.5), drag: 2, color: '#6a5a78', fade: 0.6 })); bursts.dust(e.pos, 16, 1.4); }
      else if (e.what === 'sent') bursts.hoop([e.pos[0], 0.05, e.pos[2]], 1.6, '#ffd98a', 0.4);
      else if (e.what === 'ability') SHOW[e.id]?.(e, near(e.pos, me, 20));
      else if (e.what === 'bigBolt') { const p = [e.pos[0], 0, e.pos[2]], top = [e.pos[0] + R(-1.2, 1.2), 9, e.pos[2] + R(-1.2, 1.2)]; if (!shows.play('lightning', p, { size: 0.55 + e.size * 0.35 })) for (let i = 0; i < 3; i++) bursts.bolt(top, [p[0], 0.2, p[2]], '#ffe27a', 1.6 * e.size, i * 0.04); bursts.hoop(p, 1.4 * e.size, '#fff0a0', 0.3); jolt(0.3 * e.size * near(e.pos, me, 22)); }
      else if (e.what === 'solid') { crystals(e.pos, 0.8, 10); bursts.hoop([e.pos[0], 0, e.pos[2]], 0.8 + e.size * 0.5, ICE, 0.35); }
      else if (e.what === 'flame') { // a short breath of fire, as wide and as long as it reaches
        for (let i = 0; i < 20; i++) { const a = e.yaw + R(-1, 1) * e.arc * 0.75, v = e.range * R(2, 3.1), up = R(0.65, 1.05); bursts.fly('flame', { x: e.pos[0] + Math.sin(e.yaw) * 0.6, y: up, z: e.pos[2] + Math.cos(e.yaw) * 0.6, vx: Math.sin(a) * v, vy: R(-0.4, 0.9), vz: Math.cos(a) * v, from: 0.16, to: R(0.35, 0.6), life: R(0.26, 0.42), wait: i * 0.008, drag: 2.6, color: '#ffffff', fade: 0.9 }); }
        for (let i = 0; i < 8; i++) { const a = e.yaw + R(-1, 1) * e.arc; bursts.fly('spark', { x: e.pos[0] + Math.sin(e.yaw), y: 0.9, z: e.pos[2] + Math.cos(e.yaw), vx: Math.sin(a) * e.range * 2.6, vy: R(0, 2.5), vz: Math.cos(a) * e.range * 2.6, from: 0.03, to: 0.006, life: 0.45, drag: 2, tail: 0.05, color: '#ffb04a' }); }
      } else if (e.what === 'ring') { const c = db.effects[e.status]?.color || '#ffe9a8'; for (const q of [1, 0.66, 0.33]) bursts.hoop([e.pos[0], 0.05, e.pos[2]], e.range * q, q === 1 ? c : '#ffe9a8', 0.28 + q * 0.16); if (e.hits) jolt(0.12); }
      else if (e.what === 'stone') { const c = db.effects[e.status]?.color || '#c8b89a'; bursts.dust(e.pos, 5, 0.6); bursts.spray(7, 'chunk', at(e.pos, 0.3), 2.6, 3, { from: 0.08, to: 0.02, life: 0.5, pull: 12, spin: 9, color: c }); if (e.radius > 1.5 || e.status) bursts.hoop([e.pos[0], 0.05, e.pos[2]], e.radius + 0.3, c, 0.3); }
      else if (e.what === 'turnedBack') bursts.twinkle(e.pos, '#c3ccd0');
      else if (e.what === 'slipped') bursts.spray(5, 'drip', at(e.pos, 0.2), 1.8, 1.6, () => ({ from: 0.05, to: 0.02, life: 0.4, pull: 11, color: '#17120e' }));
      else if (e.what === 'learned') { bursts.twinkle(at(e.pos, 1), '#fff0b0'); shows.play('sunbeam', e.pos, { size: 0.8, tint: '#fff0b8' }); bursts.hoop(e.pos, 2, '#fff0b0', 0.6); }
    },
  };
}
