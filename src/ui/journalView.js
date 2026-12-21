// The journal screen: reactions by tier, field notes, and the fogged latent map.
// It never shows a raw number.

import { FUNDS, FUND_NAMES, FUND_COLORS } from '../core/vec.js';
import { reactionEntry, revealedRegions, reactionTier } from '../core/journal.js';

const h = (tag, cls, text) => {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text != null) e.textContent = text;
  return e;
};

const VERTS = [[1, 1, 1], [1, -1, -1], [-1, 1, -1], [-1, -1, 1]].map((v) => v.map((x) => x * 0.5));
const EDGES = [[0, 1], [0, 2], [0, 3], [1, 2], [1, 3], [2, 3]];
const TIER_LABEL = { unknown: 'Unknown', glimpse: 'Glimpse', observed: 'Observed', understood: 'Understood' };
const TIME = { any: 'by day or night', day: 'by day', night: 'at night' };
const CONDITION = { nearFire: 'near fire', light: 'drawn to a light', enemyDied: 'where an enemy fell', edge: 'along the edge', dropped: 'left behind by a defeated creature' };

export function noteText(db, note) {
  const place = note.terrain ? `In the ${db.terrains[note.terrain].name.toLowerCase()}` : 'Anywhere';
  return [place, TIME[note.time] || '', note.condition ? CONDITION[note.condition] || note.condition : ''].filter(Boolean).join(', ') + '.';
}

/**
 * @param ctx { db, journal, getOwned(): [card], onClose() }
 */
export function createJournalView(parent, ctx) {
  const { db } = ctx;
  const root = h('div', 'journal');
  root.id = 'journal';
  root.hidden = true;
  const close = h('button', '', 'Close (J)');
  close.addEventListener('click', () => api.toggle(false));
  const head = h('div', 'journal-head');
  head.append(h('h2', '', 'Journal'), close);
  const reactions = h('div', 'journal-col'), notes = h('div', 'journal-col'), mapCol = h('div', 'journal-col');
  const canvas = h('canvas', 'journal-map');
  const legend = h('div', 'muted journal-legend');
  mapCol.append(h('h3', '', 'Map of the unknown'), canvas, legend);
  const body = h('div', 'journal-body');
  body.append(reactions, notes, mapCol);
  root.append(head, body);
  parent.append(root);

  const view = { yaw: 0.6, pitch: 0.35 };
  let drag = null;
  canvas.addEventListener('pointerdown', (e) => { drag = { x: e.clientX, y: e.clientY }; canvas.setPointerCapture(e.pointerId); });
  canvas.addEventListener('pointermove', (e) => {
    if (!drag) return;
    view.yaw += (e.clientX - drag.x) * 0.01;
    view.pitch = Math.max(-1.5, Math.min(1.5, view.pitch + (e.clientY - drag.y) * 0.01));
    drag = { x: e.clientX, y: e.clientY };
  });
  canvas.addEventListener('pointerup', () => { drag = null; });

  function project(comp, w, hgt, s) {
    let x = 0, y = 0, z = 0;
    for (let i = 0; i < 4; i++) { x += comp[i] * VERTS[i][0]; y += comp[i] * VERTS[i][1]; z += comp[i] * VERTS[i][2]; }
    const cy = Math.cos(view.yaw), sy = Math.sin(view.yaw);
    const x1 = x * cy + z * sy, z1 = -x * sy + z * cy;
    const cp = Math.cos(view.pitch), sp = Math.sin(view.pitch);
    return { x: w / 2 + x1 * s, y: hgt / 2 - (y * cp - z1 * sp) * s, z: y * sp + z1 * cp };
  }

  function drawMap(dt) {
    const g = canvas.getContext('2d');
    const dpr = Math.min(2, globalThis.devicePixelRatio || 1);
    const w = canvas.clientWidth, hgt = canvas.clientHeight;
    if (!w || !hgt) return;
    if (canvas.width !== w * dpr || canvas.height !== hgt * dpr) { canvas.width = w * dpr; canvas.height = hgt * dpr; }
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.clearRect(0, 0, w, hgt);
    if (!drag) view.yaw += dt * 0.12;
    const s = Math.min(w, hgt) * 0.52;
    const P = (c) => project(c, w, hgt, s);
    const corners = FUNDS.map((_, i) => P([0, 1, 2, 3].map((j) => (i === j ? 1 : 0))));

    // Fog: the whole space starts as a dim, featureless solid.
    g.fillStyle = 'rgba(120,130,150,0.10)';
    for (const tri of [[0, 1, 2], [0, 1, 3], [0, 2, 3], [1, 2, 3]]) {
      g.beginPath(); g.moveTo(corners[tri[0]].x, corners[tri[0]].y);
      g.lineTo(corners[tri[1]].x, corners[tri[1]].y); g.lineTo(corners[tri[2]].x, corners[tri[2]].y); g.closePath(); g.fill();
    }
    g.strokeStyle = 'rgba(255,255,255,0.22)'; g.lineWidth = 1;
    for (const [a, b] of EDGES) { g.beginPath(); g.moveTo(corners[a].x, corners[a].y); g.lineTo(corners[b].x, corners[b].y); g.stroke(); }
    g.font = '11px system-ui, sans-serif'; g.textAlign = 'center';
    FUNDS.forEach((f, i) => { g.fillStyle = FUND_COLORS[f]; g.fillText(FUND_NAMES[f], corners[i].x, corners[i].y - 8); });

    // Revealed regions: reactions observed or better, and pockets found through evolution.
    for (const r of revealedRegions(db, ctx.journal)) {
      const c = P(r.anchor);
      const rad = Math.max(8, r.radius * s * 1.6);
      const grad = g.createRadialGradient(c.x, c.y, 0, c.x, c.y, rad);
      grad.addColorStop(0, r.color); grad.addColorStop(1, 'rgba(0,0,0,0)');
      g.globalAlpha = r.tier === 'understood' ? 0.9 : 0.6;
      g.fillStyle = grad; g.beginPath(); g.arc(c.x, c.y, rad, 0, Math.PI * 2); g.fill();
      g.globalAlpha = 1;
      g.fillStyle = '#fff'; g.fillText(r.name, c.x, c.y - rad - 3);
    }
    // Owned variants as dots.
    for (const card of ctx.getOwned()) {
      const c = P(card.composition);
      g.fillStyle = FUND_COLORS[card.dominant]; g.strokeStyle = '#000';
      g.beginPath(); g.arc(c.x, c.y, 4, 0, Math.PI * 2); g.fill(); g.stroke();
    }
  }

  function refresh() {
    reactions.replaceChildren(h('h3', '', 'Reactions'));
    for (const r of db.reactions) {
      const e = reactionEntry(db, ctx.journal, r.id);
      const row = h('div', `journal-entry tier-${e.tier}`);
      const title = h('div', 'journal-title');
      title.append(h('span', '', `${e.icon} ${e.title}`), h('span', 'journal-tier', TIER_LABEL[e.tier]));
      row.append(title, h('div', 'journal-text', e.text));
      if (e.tier === 'glimpse') row.append(h('div', 'muted journal-hint', 'See it a few more times to work out what happened.'));
      if (e.tier === 'observed') row.append(h('div', 'muted journal-hint', 'See it happen between a different pair of creatures to understand the rule.'));
      reactions.append(row);
    }
    notes.replaceChildren(h('h3', '', 'Field notes'));
    const book = (title, entries, nameOf) => {
      const ids = Object.keys(entries);
      notes.append(h('h4', '', title));
      if (!ids.length) { notes.append(h('div', 'muted', 'Nothing noted yet.')); return; }
      for (const id of ids) {
        const row = h('div', 'journal-entry');
        row.append(h('div', 'journal-title', nameOf(id)));
        for (const n of entries[id]) row.append(h('div', 'journal-text', noteText(db, n)));
        notes.append(row);
      }
    };
    book('Creatures', ctx.journal.species, (id) => db.species[id].name);
    book('Materials', ctx.journal.materials, (id) => db.materials[id].name);
    const seen = db.reactions.filter((r) => reactionTier(db, ctx.journal, r.id) !== 'unknown').length;
    legend.textContent = seen
      ? 'Bright regions are reactions you have observed. Dots are the creatures you own. Drag to turn.'
      : 'Fogged. Regions appear as you observe reactions. Dots are the creatures you own. Drag to turn.';
  }

  const api = {
    get open() { return !root.hidden; },
    toggle(on = root.hidden) { root.hidden = !on; if (on) refresh(); else ctx.onClose?.(); },
    refresh,
    tick(dt) { if (!root.hidden) drawMap(dt); },
  };
  return api;
}
