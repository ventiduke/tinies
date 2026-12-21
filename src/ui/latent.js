// Latent-space viewer: a rotatable 2D projection of the composition tetrahedron.
// Shows effect anchors with their radii, creatures and enemies as dots, a highlighted
// variant, and recent reaction events.
//
// Compositions map to 3D isometrically (a regular tetrahedron with edge sqrt(2)), so a
// radius in composition space is the same radius on screen, whatever the rotation.

import { FUNDS, FUND_NAMES, FUND_COLORS, dominant } from '../core/vec.js';

const VERTS = [[1, 1, 1], [1, -1, -1], [-1, 1, -1], [-1, -1, 1]].map((v) => v.map((x) => x * 0.5));
const EDGES = [[0, 1], [0, 2], [0, 3], [1, 2], [1, 3], [2, 3]];

export function createLatentViewer(canvas, db) {
  const ctx = canvas.getContext('2d');
  const view = { yaw: 0.6, pitch: 0.35, spin: true };
  const state = {
    dots: [], highlight: null, ghost: null, events: [],
    show: { status: true, control: true, self: true, reaction: true },
  };

  let drag = null;
  canvas.addEventListener('pointerdown', (e) => { drag = { x: e.clientX, y: e.clientY }; view.spin = false; canvas.setPointerCapture(e.pointerId); });
  canvas.addEventListener('pointermove', (e) => {
    if (!drag) return;
    view.yaw += (e.clientX - drag.x) * 0.01;
    view.pitch = Math.max(-1.5, Math.min(1.5, view.pitch + (e.clientY - drag.y) * 0.01));
    drag = { x: e.clientX, y: e.clientY };
  });
  canvas.addEventListener('pointerup', () => { drag = null; });
  canvas.addEventListener('dblclick', () => { view.spin = !view.spin; });

  function project(comp, w, h, s) {
    let x = 0, y = 0, z = 0;
    for (let i = 0; i < 4; i++) { x += comp[i] * VERTS[i][0]; y += comp[i] * VERTS[i][1]; z += comp[i] * VERTS[i][2]; }
    const cy = Math.cos(view.yaw), sy = Math.sin(view.yaw);
    const x1 = x * cy + z * sy, z1 = -x * sy + z * cy;
    const cp = Math.cos(view.pitch), sp = Math.sin(view.pitch);
    const y2 = y * cp - z1 * sp, z2 = y * sp + z1 * cp;
    return { x: w / 2 + x1 * s, y: h / 2 - y2 * s, z: z2 };
  }

  function draw(dt = 0) {
    const dpr = Math.min(2, globalThis.devicePixelRatio || 1);
    const w = canvas.clientWidth, h = canvas.clientHeight;
    if (!w || !h) return;
    if (canvas.width !== w * dpr || canvas.height !== h * dpr) { canvas.width = w * dpr; canvas.height = h * dpr; }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);
    if (view.spin) view.yaw += dt * 0.15;
    const s = Math.min(w, h) * 0.5;
    const P = (c) => project(c, w, h, s);
    const depthAlpha = (z) => 0.55 + 0.45 * Math.max(-1, Math.min(1, z / 0.6));

    // Tetrahedron edges and corner labels.
    const corners = FUNDS.map((_, i) => P([0, 1, 2, 3].map((j) => (i === j ? 1 : 0))));
    ctx.lineWidth = 1;
    for (const [a, b] of EDGES) {
      ctx.strokeStyle = `rgba(255,255,255,${0.12 + 0.12 * depthAlpha((corners[a].z + corners[b].z) / 2)})`;
      ctx.beginPath(); ctx.moveTo(corners[a].x, corners[a].y); ctx.lineTo(corners[b].x, corners[b].y); ctx.stroke();
    }
    ctx.font = '600 12px system-ui, sans-serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    FUNDS.forEach((f, i) => {
      const p = corners[i];
      ctx.fillStyle = FUND_COLORS[f];
      ctx.beginPath(); ctx.arc(p.x, p.y, 5, 0, 7); ctx.fill();
      const ox = p.x - w / 2, oy = p.y - h / 2, l = Math.hypot(ox, oy) || 1;
      ctx.fillText(FUND_NAMES[f], p.x + (ox / l) * 24, p.y + (oy / l) * 14);
    });

    // Everything else is depth sorted, far to near.
    const items = [];
    for (const e of db.effectList) {
      if (!e.anchor || !state.show[e.kind]) continue;
      items.push({ type: 'anchor', e, p: P(e.anchor) });
    }
    for (const d of state.dots) items.push({ type: 'dot', d, p: P(d.composition) });
    for (const ev of state.events) items.push({ type: 'event', ev, p: P(ev.composition) });
    if (state.ghost) items.push({ type: 'ghost', p: P(state.ghost) });
    if (state.highlight) items.push({ type: 'highlight', p: P(state.highlight) });
    items.sort((a, b) => a.p.z - b.p.z);

    ctx.font = '11px system-ui, sans-serif';
    for (const it of items) {
      const { p } = it;
      const a = depthAlpha(p.z);
      ctx.globalAlpha = a;
      if (it.type === 'anchor') {
        const e = it.e, r = e.radius * s;
        ctx.strokeStyle = e.color; ctx.fillStyle = e.color;
        ctx.lineWidth = e.kind === 'reaction' ? 2 : 1;
        ctx.setLineDash(e.kind === 'control' ? [5, 3] : e.kind === 'self' ? [2, 3] : []);
        ctx.beginPath(); ctx.arc(p.x, p.y, r, 0, 7); ctx.stroke();
        ctx.setLineDash([]);
        ctx.globalAlpha = a * (e.kind === 'reaction' ? 0.22 : 0.08);
        ctx.fill();
        ctx.globalAlpha = a;
        ctx.fillStyle = e.kind === 'reaction' ? '#fff' : e.color;
        ctx.font = e.kind === 'reaction' ? '600 11px system-ui, sans-serif' : '11px system-ui, sans-serif';
        ctx.fillText(e.name, p.x, p.y - (e.kind === 'reaction' ? 0 : r + 7));
      } else if (it.type === 'dot') {
        const d = it.d;
        ctx.fillStyle = FUND_COLORS[dominant(d.composition)];
        ctx.strokeStyle = '#0b0d12'; ctx.lineWidth = 1.5;
        ctx.beginPath();
        if (d.enemy) ctx.rect(p.x - 4.5, p.y - 4.5, 9, 9); else ctx.arc(p.x, p.y, 5, 0, 7);
        ctx.fill(); ctx.stroke();
        ctx.fillStyle = d.enemy ? '#ff9c9c' : '#e8ecf3';
        ctx.font = '10px system-ui, sans-serif';
        ctx.fillText(d.name, p.x, p.y + 13);
      } else if (it.type === 'ghost') {
        ctx.strokeStyle = 'rgba(255,255,255,0.5)'; ctx.setLineDash([3, 3]); ctx.lineWidth = 1;
        ctx.beginPath(); ctx.arc(p.x, p.y, 8, 0, 7); ctx.stroke(); ctx.setLineDash([]);
      } else if (it.type === 'highlight') {
        ctx.globalAlpha = 1;
        ctx.strokeStyle = '#fff'; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.arc(p.x, p.y, 9, 0, 7); ctx.stroke();
        ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(p.x, p.y, 3, 0, 7); ctx.fill();
      } else if (it.type === 'event') {
        const ev = it.ev, life = Math.max(0, 1 - ev.age / ev.ttl);
        ctx.globalAlpha = life;
        ctx.strokeStyle = ev.color; ctx.lineWidth = 2;
        const r = 5 + (1 - life) * 14;
        ctx.beginPath();
        for (let k = 0; k < 4; k++) {
          const ang = (k * Math.PI) / 4;
          ctx.moveTo(p.x - Math.cos(ang) * r, p.y - Math.sin(ang) * r);
          ctx.lineTo(p.x + Math.cos(ang) * r, p.y + Math.sin(ang) * r);
        }
        ctx.stroke();
      }
    }
    ctx.globalAlpha = 1;
    for (const ev of state.events) ev.age += dt;
    state.events = state.events.filter((ev) => ev.age < ev.ttl);
  }

  return {
    draw,
    setDots(dots) { state.dots = dots; },
    setHighlight(comp, ghost = null) { state.highlight = comp; state.ghost = ghost; },
    /** Mark where a reaction check landed. `color` usually comes from the reaction's effect. */
    addEvent(composition, color = '#fff', ttl = 8) { state.events.push({ composition, color, age: 0, ttl }); },
    setKindVisible(kind, on) { state.show[kind] = on; },
    view,
  };
}
