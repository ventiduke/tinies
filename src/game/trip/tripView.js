// What only a trip has to show: creatures held over nests, the old ring of stones, finds in the
// air and where they land, and friends levelling up. It reads the state and never changes it.

import * as THREE from 'three';
import { createKit, matt, seeded, speck } from '../scenery/kit.js';
import { ringStones } from '../../core/trip/trip.js';
import { kindOf } from '../../core/trip/mountain.js';
import { FUNDS, FUND_COLORS } from '../../core/vec.js';
import { high } from '../heights.js';
import { createShows } from './shows.js';
import { createFoesView } from './foesView.js';
import { createBuildsView } from './buildsView.js';
import { createHuntView } from './huntView.js';
import { createCombatView } from './combatView.js';

export function createTripView(scene, db, { D, floor, bursts, jolt }) {
  const T = db.trip, rand = seeded(909), group = new THREE.Group(), [rx, rz] = T.ring.at; group.visible = false; scene.add(group);

  // ---- The old ring: leaning stones with marks cut in them that light up --------------------------
  const K = createKit(860), G = createKit(861);
  for (const [i, s] of ringStones(T).entries()) {
    const h = s.top, a = Math.atan2(s.at[0] - rx, s.at[1] - rz), m = K.place([s.at[0], 0, s.at[1]], [0.08 * (speck(i, 1) - 0.5), a + Math.PI, 0.16 * (speck(i, 2) - 0.5)]);
    K.within(m, () => { K.box([0.72, h, 0.46], '#8b8f98', { taper: 0.28, wonk: 0.14, vary: 0.2 }); K.box([0.56, 0.24, 0.38], '#a7abb2', { at: [0, h - 0.05, 0], taper: 0.5, wonk: 0.1 }); for (const e of [-1, 1]) K.rock([0.24, 0.17, 0.22], '#6f737c', { at: [e * 0.36, 0, 0.12], sides: 6, rows: 4 }); });
    G.within(m, () => G.lit(1.2, () => { for (let k = 0; k < 4; k++) G.box([0.26 - (k % 2) * 0.1, 0.06, 0.03], '#ffffff', { at: [(k % 2) * 0.05, 0.5 + k * 0.33, 0.235 - k * 0.022], wonk: 0.01 }); }));
  }
  const glowMat = new THREE.MeshBasicMaterial({ color: '#8fe8ff', transparent: true, toneMapped: false });
  const signs = new THREE.Mesh(G.geometry(), glowMat); group.add(K.mesh(matt()), signs);

  // ---- What the drone has just tagged: a beam of light over it, which shoots up and thins out -----
  const beams = [], BEAM = 1.5, shows = createShows(scene, D), foes = createFoesView(scene, db, { D, floor, bursts, jolt, shows }), builds = createBuildsView(db, { scene, D, floor, bursts, jolt, shows, rand }), hunt = createHuntView(scene, db, { D, floor, bursts, jolt, shows }), combat = createCombatView(db, { D, floor, bursts, jolt, shows, rand }); let was = null;
  function beam(b, t) {
    b.from ??= t; const k = (t - b.from) / BEAM, [x, , z] = b.pos; if (k >= 1 || k < 0) return false;
    const up = 13 * Math.min(1, k * 6), thin = (1 - k) ** 1.5, w = Math.min(0.5, 0.2 + b.radius * 0.12);
    D.streak('spark', [x, 0, z], [x, up, z], w * (0.25 + thin), '#4fd2ff', thin); D.streak('spark', [x, 0, z], [x, up, z], w * 0.4 * thin, '#ffffff', thin);
    D.glow(x, 0.8, z, b.radius * 1.5, '#4fd2ff', 0.6 * thin); floor.mark('ring', x, z, b.radius, '#4fd2ff', { strength: thin }); return true;
  }

  /** Light that rises from the ground where the way home is, faster and faster while it wakes (`wake`, 0 to 1). */
  function stir(x, z, reach, k, t) {
    const wake = Math.min(1, k);
    floor.mark('ring', x, z, reach, '#8fe8ff', { strength: 0.35 + 0.5 * wake }); D.glow(x, 0.6, z, 2.2 + 2 * wake, '#8fe8ff', 0.12 + 0.5 * wake);
    const n = Math.round(6 + 26 * wake); for (let i = 0; i < n; i++) { const f = (t * (0.25 + wake * 0.9) + i / n) % 1, a = i * 2.4 + t * (0.6 + wake * 3), r = reach * (0.85 - 0.6 * f * wake); D.sprite('ember', x + Math.sin(a) * r, 0.1 + f * (1.6 + 3 * wake), z + Math.cos(a) * r, 0.06, 0.06, '#c8f6ff', { fade: Math.sin(f * 3.14) }); }
    if (wake > 0) D.shine(x, 1.4, z, '#8fe8ff', 30 * wake);
  }

  const show = { shows, foes, sync(sim, t, dt = 0.016) {
    foes.sync(sim, t, dt); hunt.sync(sim, t);
    const mode = sim.mode?.id === 'trip' ? sim.mode : null; group.visible = builds.group.visible = !!mode; group.position.y = mode ? high(rx, rz) : 0; if (mode !== was) { was = mode; shows.clear(); } if (!mode) { beams.length = 0; return; }
    for (let i = beams.length - 1; i >= 0; i--) if (!beam(beams[i], t)) beams.splice(i, 1);
    // The player's pins: a thin light, wider and taller the farther off it is, so it can be made out over the hills.
    const seer = mode.drone.eyes().pos; for (const q of mode.map.pins) {
      const [x, z] = q.at, d = Math.hypot(x - seer[0], z - seer[2]), def = db.lands.map.pins.find((a) => a.id === q.kind); if (d > 420 || !def) continue; const w = 0.05 + d * 0.0042, up = 9 + d * 0.16, k = Math.min(1, d / 14), beat = 0.8 + 0.2 * Math.sin(t * 2.4 + x);
      D.streak('spark', [x, 0, z], [x, up, z], w * 2.6, def.color, 0.85 * k * beat); D.streak('spark', [x, 0, z], [x, up * 0.8, z], w * 0.5, '#ffffff', 0.22 * k); if (d < 70) floor.mark('ring', x, z, 1.1 + 0.12 * Math.sin(t * 2.4), def.color, { strength: 0.75 });
    }
    builds.sync(sim, t, dt); combat.sync(sim, t, dt);
    const w = mode.waking, wake = w && !w.gate ? w.t / T.ring.seconds : 0, open = mode.ringOpen, me = mode.drone.eyes().pos;
    glowMat.opacity = open ? 0.55 + 0.25 * Math.sin(t * (2 + wake * 8)) + wake * 0.4 : 0.1;
    if (open) {
      stir(rx, rz, T.ring.radius, wake, t);
    }
    // What is rare can be seen from a little way off.
    for (const f of mode.field.finds) if (!f.taken && f.id === db.mountain.lift && Math.hypot(f.pos[0] - me[0], f.pos[2] - me[2]) < 38) shows.keep(`h${f.seed}`, 'loot', f.pos, { tint: '#ff8ac8', size: 0.9 });
    // Old gates: a light under those that are awake, and the same stir as in the ring while one wakes.
    for (const g of mode.wilds.gates) { if (Math.hypot(g.pos[0] - me[0], g.pos[2] - me[2]) > 90) continue; const k = w?.gate === g ? w.t / T.ring.seconds : 0; if (k || g.awake) stir(g.pos[0], g.pos[2], db.lands.gates.reach, k, t); }
    for (const o of mode.open) { shows.keep(`way${o.at[0]}`, 'portal', o.at, { size: 1.5, tint: '#8fe8ff' }); stir(o.at[0], o.at[2], o.reach, 0.8, t); } // it stands open
    // What was drunk shows around the player, and what was thrown stays while it works.
    const W = mode.brews, b = W.drunk, q = sim.player.pos; if (b) {
      const k = Math.min(1, W.left / 2), [x, y, z] = q; D.glow(x, y + 0.7, z, 1.5, b.color, 0.28 * k); for (let i = 0; i < 5; i++) { const f = (t * 0.8 + i / 5) % 1, a = i * 2.4 + t * 1.6; D.sprite('ember', x + Math.sin(a) * 0.55, y + 0.15 + f * 1.3, z + Math.cos(a) * 0.55, 0.06, 0.06, b.color, { fade: Math.sin(f * 3.14) * k }); }
      if (b.chill) { floor.mark('ring', x, z, b.chill.radius, b.color, { strength: 0.75 * k }); for (let i = 0; i < 10; i++) { const a = i * 0.628 + t * 0.7, r = b.chill.radius * (0.6 + 0.35 * Math.sin(i * 7 + t)); D.sprite('ember', x + Math.sin(a) * r, y + 0.3 + 0.25 * Math.sin(t * 2 + i), z + Math.cos(a) * r, 0.05, 0.05, '#e6f8ff', { fade: k }); } }
      if (W.blows) for (let i = 0; i < W.blows; i++) { const a = t * 1.8 + (i / W.blows) * 6.283; D.draw('chunk', x + Math.sin(a) * 0.95, y + 0.75 + 0.08 * Math.sin(t * 3 + i), z + Math.cos(a) * 0.95, [0.3, 0.38, 0.22], '#b7a58a', [t, a, 0.4]); }
    }
    for (const c of W.clouds) { const k = Math.min(1, c.left / 0.6), at = c.pos; floor.mark('ring', at[0], at[2], c.radius, c.b.color, { strength: 0.8 * k }); if (c.b.pulls) shows.keep(`cloud${at[0]}`, 'whirlpool', at, { size: c.radius / 1.8 }); else { for (let i = 0; i < 7; i++) { const a = i * 0.9 + t * 0.25, r = c.radius * (0.2 + 0.6 * ((i * 0.37) % 1)); D.sprite('smoke', at[0] + Math.sin(a) * r, 4 + 0.3 * Math.sin(t + i), at[2] + Math.cos(a) * r, 1.7, 1.1, '#5d6b8c', { fade: 0.75 * k }); } shows.keep(`cloud${at[0]}`, 'staticfield', at, { size: c.radius / 2 }); } }
    for (const s of mode.sites) {
      const c = s.captive; if (!c || c.captive === 'taken') continue;
      const [x, y, z] = c.pos, r = Math.max(0.62, c.radius * 1.55), eyes = mode.drone.eyes().pos, near = Math.hypot(x - eyes[0], z - eyes[2]);
      if (c.captive === 'held') { // in a bubble of dark glass, held by threads from the nest
        if (near > 60) continue;
        D.sprite('bubble', x, y + c.radius * 0.8, z, r, r, '#ff7ad0', { seed: c.id }); D.glow(x, y + c.radius, z, r * 1.7, '#ff5ab0', 0.26);
        for (let i = 0; i < 4; i++) { const a = i * 1.571 + t * 0.5; D.streak('spark', [x + Math.sin(a) * 0.9, 0.7, z + Math.cos(a) * 0.9], [x + Math.sin(a) * r * 0.7, y, z + Math.cos(a) * r * 0.7], 0.035, '#ff6ab8', 0.7); }
      } else { floor.mark('ring', x, z, r + 0.35 + 0.08 * Math.sin(t * 4), '#8ff0b8', { strength: 0.9 }); D.glow(x, y + 0.5, z, 1.3, '#a8ffcc', 0.3); D.draw('marker', x, y + c.radius * 2 + 0.75 + Math.sin(t * 5) * 0.12, z, [0.42, 0.34, 0.42], '#8ff0b8', [Math.PI, t * 2, 0]); }
    }
  },
  /** A pin that was just set by looking there. */
  pinged(pin) { const p = [pin.at[0], 0, pin.at[1]], color = db.lands.map.pins.find((a) => a.id === pin.kind).color; bursts.hoop(p, 3.2, color, 0.7); bursts.hoop(p, 1.6, '#ffffff', 0.45); },
  onEvent(e, sim) {
    foes.onEvent(e, sim);
    if (e.type !== 'field' || sim.mode?.id !== 'trip') return;
    builds.onEvent(e, sim); hunt.onEvent(e, sim); combat.onEvent(e, sim);
    const p = e.pos, color = e.status ? db.effects[e.status].color : '#d8c8a8', me = sim.player.pos, close = p ? Math.max(0, 1 - Math.hypot(p[0] - me[0], p[2] - me[2]) / 18) : 0;
    if (e.what === 'tagged') { beams.push({ pos: p, radius: e.radius, from: null }); bursts.hoop(p, e.radius * 1.7, '#4fd2ff', 0.75); bursts.hoop(p, e.radius, '#d8f6ff', 0.5); bursts.spray(16, 'ember', [p[0], 0.3, p[2]], e.radius, 4.5, () => ({ from: 0.06 + rand() * 0.07, to: 0.015, life: 0.7 + rand() * 0.6, drag: 1.2, color: '#8fe8ff' }), e.radius * 0.5); }
    else if (e.what === 'level') {
      if (shows.play('levelup', p, { size: 0.85 + e.level * 0.05, second: color })) { bursts.hoop(p, e.radius, '#fff0b0', 0.42); jolt(0.25 * close); return; }
      bursts.hoop(p, e.radius, '#fff0b0', 0.42); bursts.hoop(p, e.radius * 0.6, color, 0.5); bursts.strong([p[0], 0.7, p[2]]); if (e.status) bursts.status(e.status, [p[0], 0.7, p[2]]);
      bursts.spray(26, 'ember', [p[0], 0.2, p[2]], 1.6, 5.5, () => ({ from: 0.05 + rand() * 0.07, to: 0.01, life: 0.7 + rand() * 0.6, drag: 1.6, pull: 1, color: rand() > 0.5 ? '#ffe28a' : color }), 0.5); jolt(0.25 * close);
    } else if (e.what === 'evolved') { // higher floors make a bigger moment of it
      const up = FUND_COLORS[FUNDS[kindOf(db, e.species).up]], much = 1 + e.floor * 0.3; if (shows.play('sunbeam', p, { size: 0.9 + e.floor * 0.08, tint: e.floor ? up : '#fff0b8' })) { shows.play('leafwhirl', p, { tint: '#ffd9ec', second: color }); bursts.hoop(p, e.radius, color, 0.6); jolt(0.3 * close); return; } bursts.hoop(p, e.radius * 0.7, '#ffffff', 0.35); bursts.hoop(p, e.radius * 1.2, color, 0.6); bursts.strong([p[0], 0.7, p[2]]); bursts.twinkle(p, '#fff4c8'); if (e.status) bursts.status(e.status, [p[0], 0.7, p[2]]);
      bursts.spray(Math.round(24 * much), 'ember', [p[0], 0.3, p[2]], 1.4 * much, 6.5, () => ({ from: 0.05 + rand() * 0.08, to: 0.01, life: 0.8 + rand() * 0.7, drag: 1.5, pull: 1, color: e.floor && rand() > 0.5 ? up : rand() > 0.5 ? '#fff0b8' : color }), 0.5); jolt(0.3 * close);
    } else if (e.what === 'knack') {
      bursts.hoop(p, e.radius, color, 0.34); if (shows.area(e.status || 'smash', p, e.radius)) { jolt(0.2 * close); return; } if (e.status) bursts.status(e.status, [p[0], 0.5, p[2]]); landing(e.status, !e.status, p, e.radius * 0.75); jolt(0.2 * close);
    } else if (e.what === 'tossed') { bursts.hoop(p, e.radius, color, 0.36); if (!shows.area(e.smash ? 'smash' : e.status, p, e.radius) || e.status === 'wet' || e.status === 'charged') landing(e.status, e.smash, p, e.radius); jolt((e.smash ? 0.5 : 0.25) * close); }
    else if (e.what === 'page') { if (!shows.play('sunbeam', p, { size: 0.6, tint: '#ffe9b0' })) bursts.twinkle(p, '#fff0b0'); bursts.hoop(p, 2.4, '#ffe9b0', 0.6); }
    else if (e.what === 'drank') { if (!shows.play('heal', p, { size: 0.9, tint: e.color })) bursts.twinkle(p, e.color); bursts.hoop(p, 1.8, e.color, 0.45); }
    else if (e.what === 'mixed') bursts.twinkle(p, '#b8ffd8');
    else if (e.what === 'bounced') { if (!shows.play('block', p, { up: 0.6 })) bursts.hoop(p, 1.2, '#e6d8b8', 0.3); bursts.spray(8, 'chunk', [p[0], 0.8, p[2]], 3, 3, () => ({ from: 0.1, to: 0.03, life: 0.6, pull: 12, spin: 9, floor: true, color: '#b7a58a' })); jolt(0.2); }
    else if (e.what === 'bigThrow') {
      const b = db.recipes.brew[e.id]; bursts.hoop(p, e.radius, b.color, 0.5); bursts.hoop(p, e.radius * 0.6, '#ffffff', 0.35);
      if (e.id === 'resinBomb') { if (!shows.play('explosion', p, { size: e.radius / 2.6 })) landing('burning', true, p, e.radius); shows.area('burning', p, e.radius); jolt(1 * close); }
      else if (e.id === 'iceStone') { if (!shows.area('frozen', p, e.radius)) landing('frozen', false, p, e.radius); shows.play('snowburst', p, { size: e.radius / 1.5 }); jolt(0.4 * close); }
      else if (e.id === 'dreamPowder') { if (!shows.play('toxiccloud', p, { size: e.radius / 2, tint: b.color })) landing('toxic', false, p, e.radius); bursts.twinkle(p, b.color); }
      else { shows.area('wet', p, e.radius * 0.7); jolt(0.3 * close); }
    } else if (e.what === 'iceBreaks') { landing('frozen', false, p, e.radius); if (!shows.play('iceshards', p, { size: e.radius / 2 })) bursts.strong([p[0], 0.6, p[2]]); shows.area('smash', p, e.radius); jolt(0.7 * close); }
    else if (e.what === 'levelLost') { bursts.hoop(p, 1.3, '#ff8a7a', 0.36); bursts.spray(12, 'ember', [p[0], 0.6, p[2]], 2.2, 2.6, () => ({ from: 0.07, to: 0.01, life: 0.5 + rand() * 0.3, drag: 1.5, pull: 5, color: rand() > 0.5 ? '#ff8a7a' : '#ffd28a' }), 0.3); bursts.spray(5, 'smoke', [p[0], 0.4, p[2]], 1, 0.7, { from: 0.15, to: 0.5, life: 0.5, drag: 3, color: '#e8d8c8', fade: 0.6 }); jolt(0.25 * close); }
    else if (e.what === 'outCold') { bursts.hoop(p, 2, '#ff8a7a', 0.5); bursts.spray(12, 'smoke', [p[0], 0.4, p[2]], 1.6, 1, { from: 0.2, to: 0.8, life: 0.8, drag: 3, color: '#b8a8a0', fade: 0.7 }); jolt(0.45 * close); }
    else if (e.what === 'awake' && shows.play('heal', p)) return;
    else if (e.what === 'awake') { bursts.twinkle(p, '#a8ffcc'); bursts.hoop(p, 1.6, '#8ff0b8', 0.5); }
    else if (e.what === 'ate') bursts.twinkle([p[0], e.size * 0.8, p[2]], '#8ff0b8');
    else if (e.what === 'jump') bursts.bolt(e.from, e.to, e.color, 0.8);
    else if (e.what === 'freed') { shows.play('befriend', p, { size: 1.2 }); bursts.spray(18, 'crystal', p, 3, 3, () => ({ from: 0.1 + rand() * 0.12, to: 0.04, life: 0.8, pull: 11, spin: 9, floor: true, color: '#ffa0dc' })); bursts.twinkle(p, '#a8ffcc'); }
    else if (e.what === 'rescued' && shows.play('hearts', p)) return;
    else if (e.what === 'rescued') { bursts.twinkle(p, '#a8ffcc'); bursts.strong([p[0], 0.7, p[2]]); }
    else if (e.what === 'found') shows.play('pickup', p, { up: 0.3, tint: e.id === db.mountain.lift ? '#ff9ad0' : null });
    else if (e.what === 'felled' && e.foe === 'nest') shows.play('crystals', p, { size: 1.5, tint: '#ff6a5a', second: '#ffb46a' });
    else if (e.what === 'felled' && e.size >= 1) shows.play('defeated', [p[0], 0, p[2]], { size: e.size });
    else if (e.what === 'slam') shows.area('smash', p, e.radius);
    else if (e.what === 'howl' && !e.calm) shows.play('dread', p, { size: e.radius / 2.6 });
    else if (e.what === 'waking') { bursts.hoop(p, e.gate ? db.lands.gates.reach : T.ring.radius, '#8fe8ff', 0.6); jolt(0.3); }
  } };

  /** A find going off, or a friend's knack: what it is made of flies out over the whole area it reaches. */
  function landing(status, smash, p, r) {
    const at = [p[0], 0.15, p[2]], R = (a, b) => a + rand() * (b - a);
    if (status === 'wet') { bursts.spray(26, 'jet', at, r * 1.5, 4.6, () => ({ from: R(0.02, 0.045), to: 0.01, life: R(0.4, 0.65), pull: 12, color: '#8fd0ff', tail: 0.05 }), r * 0.3); bursts.spray(12, 'drop', at, r, 4, () => ({ from: 0.06, to: 0.02, life: 0.55, pull: 12, color: '#6fbdf5' }), r * 0.4); }
    else if (status === 'burning') { bursts.spray(16, 'blast', [p[0], 0.3, p[2]], r * 1.3, 1.6, () => ({ from: 0.2, to: R(0.5, 0.85), life: R(0.45, 0.75), drag: 3.5, spin: R(-0.8, 0.8), fade: 0.95 }), r * 0.3); bursts.spray(18, 'spark', at, r * 2, 4.5, () => ({ from: 0.03, to: 0.008, life: R(0.4, 0.8), pull: 9, floor: true, color: '#ffa63a' })); }
    else if (status === 'charged') { for (let i = 0; i < 7; i++) { const a = i * 0.898 + rand(), l = r * R(0.6, 1); bursts.bolt([p[0], 0.9, p[2]], [p[0] + Math.sin(a) * l, 0.05, p[2] + Math.cos(a) * l], '#ffd84a', 0.9, i * 0.025); } bursts.spray(16, 'spark', [p[0], 0.6, p[2]], r * 1.8, 3, () => ({ from: 0.025, to: 0.008, life: 0.45, pull: 10, color: '#ffe27a' })); }
    else if (status === 'toxic') { bursts.spray(14, 'smoke', at, r * 1.2, 0.5, () => ({ from: 0.2, to: R(0.6, 0.95), life: R(0.9, 1.4), drag: 2.2, color: '#a9bd36', fade: 0.6, tall: 0.75 }), r * 0.3); bursts.spray(9, 'bubble', at, r * 0.8, 1.7, () => ({ from: 0.03, to: R(0.07, 0.14), life: R(0.6, 1), drag: 1.5, color: '#c2d63c' }), 0.4); }
    else if (status === 'frozen') { bursts.spray(20, 'crystal', at, r * 1.4, 3.4, () => ({ from: R(0.14, 0.34), to: 0.08, life: R(0.6, 0.9), pull: 11, spin: 9, floor: true, color: '#d4f2ff' })); bursts.spray(9, 'smoke', at, r, 0.3, () => ({ from: 0.2, to: R(0.5, 0.8), life: R(0.6, 1), drag: 2.6, color: '#e2f5ff', fade: 0.35 }), r * 0.4); }
    else if (status === 'oiled') bursts.spray(18, 'drip', at, r * 1.4, 3, () => ({ from: R(0.04, 0.09), to: 0.03, life: 0.55, pull: 11, color: '#17120e' }));
    if (smash) { bursts.dust(p, 18, r * 0.7); bursts.spray(20, 'chunk', at, r * 1.7, 5.5, () => ({ from: R(0.05, 0.15), to: 0.03, life: R(0.7, 1.1), pull: 14, spin: 9, floor: true, color: rand() > 0.5 ? '#a89b88' : '#7f766b' })); }
  }
  return show;
}
