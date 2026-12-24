// The journal: a book of pale pages. On the left the reactions, as far as the player has worked
// them out; on the right the field notes, or the map of the unknown. It never shows a raw number.

import { FUNDS, FUND_NAMES, FUND_COLORS } from '../core/vec.js';
import { reactionEntry, revealedRegions, reactionTier } from '../core/journal.js';
import { h, button, portraitOf, materialPicture, scroller, swap, baseCard } from './parts.js';
import { icon } from './icons.js';

const VERTS = [[1, 1, 1], [1, -1, -1], [-1, 1, -1], [-1, -1, 1]].map((v) => v.map((x) => x * 0.5));
const EDGES = [[0, 1], [0, 2], [0, 3], [1, 2], [1, 3], [2, 3]];
const TIERS = ['glimpse', 'observed', 'understood'];
const TIER_LABEL = { unknown: 'Not seen yet', glimpse: 'Glimpsed', observed: 'Observed', understood: 'Understood' };
const NEXT = { glimpse: 'See it a few more times to work out what happened.', observed: 'See it happen between a different pair of creatures to understand the rule.' };
const TIME = { any: 'by day or night', day: 'by day', night: 'at night' };
const CONDITION = { nearFire: 'near fire', light: 'drawn to a light', enemyDied: 'where an enemy fell', edge: 'along the edge', dropped: 'left behind by a defeated creature' };

export function noteText(db, note) {
  const place = note.terrain ? `In the ${db.terrains[note.terrain].name.toLowerCase()}` : 'Anywhere';
  return [place, TIME[note.time] || '', note.condition ? CONDITION[note.condition] || note.condition : ''].filter(Boolean).join(', ') + '.';
}

/**
 * @param ctx { db, pictures, journal, getOwned(): [card], onClose() }
 */
export function createJournalView(parent, ctx) {
  const { db, pictures } = ctx;
  const root = h('div', 'over'), canvas = h('canvas', 'journal-map');
  root.id = 'journal';
  root.hidden = true;
  parent.append(root);
  root.addEventListener('mousedown', (e) => { if (e.target === root) api.toggle(false); });
  document.addEventListener('keydown', (e) => { if (e.code === 'Escape' && !root.hidden) { e.stopImmediatePropagation(); api.toggle(false); } }, true);
  let page = 'notes';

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
    if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(hgt * dpr)) { canvas.width = Math.round(w * dpr); canvas.height = Math.round(hgt * dpr); }
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.clearRect(0, 0, w, hgt);
    if (!drag) view.yaw += dt * 0.12;
    const s = Math.min(w, hgt) * 0.56;
    const P = (c) => project(c, w, hgt, s);
    const corners = FUNDS.map((_, i) => P([0, 1, 2, 3].map((j) => (i === j ? 1 : 0))));

    // Fog: the whole space starts as a dim, featureless solid.
    g.fillStyle = 'rgba(150,185,190,0.09)';
    for (const tri of [[0, 1, 2], [0, 1, 3], [0, 2, 3], [1, 2, 3]]) {
      g.beginPath(); g.moveTo(corners[tri[0]].x, corners[tri[0]].y);
      g.lineTo(corners[tri[1]].x, corners[tri[1]].y); g.lineTo(corners[tri[2]].x, corners[tri[2]].y); g.closePath(); g.fill();
    }
    g.strokeStyle = 'rgba(247,241,227,0.35)'; g.lineWidth = 1.5;
    for (const [a, b] of EDGES) { g.beginPath(); g.moveTo(corners[a].x, corners[a].y); g.lineTo(corners[b].x, corners[b].y); g.stroke(); }
    g.font = `600 13px ${getComputedStyle(canvas).fontFamily}`; g.textAlign = 'center';

    // Revealed regions: reactions observed or better, and pockets found through evolution.
    const names = [];
    for (const r of revealedRegions(db, ctx.journal)) {
      const c = P(r.anchor);
      const rad = Math.max(10, r.radius * s * 1.6);
      const grad = g.createRadialGradient(c.x, c.y, 0, c.x, c.y, rad);
      grad.addColorStop(0, r.color); grad.addColorStop(1, 'rgba(0,0,0,0)');
      g.globalAlpha = r.tier === 'understood' ? 0.9 : 0.6;
      g.fillStyle = grad; g.beginPath(); g.arc(c.x, c.y, rad, 0, Math.PI * 2); g.fill();
      g.globalAlpha = 1;
      g.fillStyle = '#f7f1e3'; let y = c.y - rad - 3;
      while (names.some((n) => Math.abs(n[0] - c.x) < 90 && Math.abs(n[1] - y) < 15)) y -= 16; // names never lie on top of each other
      names.push([c.x, y]); g.fillText(r.name, c.x, y);
    }
    // Owned variants as dots.
    for (const card of ctx.getOwned()) {
      const c = P(card.composition);
      g.fillStyle = FUND_COLORS[card.dominant]; g.strokeStyle = '#0d1a1f'; g.lineWidth = 2;
      g.beginPath(); g.arc(c.x, c.y, 5.5, 0, Math.PI * 2); g.stroke(); g.fill();
    }
    FUNDS.forEach((f, i) => { const c = corners[i]; g.fillStyle = FUND_COLORS[f]; g.beginPath(); g.arc(c.x, c.y, 4, 0, Math.PI * 2); g.fill(); g.fillText(FUND_NAMES[f], c.x, c.y + (c.y > hgt / 2 ? 20 : -11)); });
  }

  function reaction(r) {
    const e = reactionEntry(db, ctx.journal, r.id), named = e.tier === 'observed' || e.tier === 'understood', level = TIERS.indexOf(e.tier);
    const seal = h('span', 'seal', icon(named ? r.id : 'unknown'));
    if (named) seal.style.setProperty('--c', db.effects[r.id].color);
    const steps = h('span', 'steps', TIERS.map((_, i) => h('i', i <= level ? 'on' : '')), TIER_LABEL[e.tier]);
    return h('article', `reaction ${e.tier}`, seal, h('div', '', h('header', '', h('b', '', e.tier === 'unknown' ? 'Unknown' : e.title), steps), e.tier === 'unknown' ? null : h('p', '', e.text), NEXT[e.tier] ? h('p', 'next', NEXT[e.tier]) : null));
  }

  function notes() {
    const list = scroller('notes', 'notes');
    const book = (title, entries, picture, nameOf) => {
      const ids = Object.keys(entries);
      list.append(h('h4', '', title));
      if (!ids.length) list.append(h('p', 'empty', 'Nothing noted yet. Walk around and look.'));
      for (const id of ids) list.append(h('div', 'note', picture(id), h('div', '', h('b', '', nameOf(id)), entries[id].map((n) => h('span', '', noteText(db, n))))));
    };
    book('Creatures', ctx.journal.species, (id) => portraitOf(pictures.creature, id, baseCard(db, id)), (id) => db.species[id].name);
    book('Materials', ctx.journal.materials, (id) => materialPicture(pictures, id), (id) => db.materials[id].name);
    return list;
  }

  function refresh() {
    const tabs = h('div', 'tabs', [['notes', 'Field notes'], ['map', 'Map of the unknown']].map(([id, name]) => button(name, () => { page = id; refresh(); }, `tab${page === id ? ' on' : ''}`, { page: id })));
    const seen = db.reactions.some((r) => reactionTier(db, ctx.journal, r.id) !== 'unknown');
    const right = page === 'notes' ? notes() : h('div', 'map-page', canvas, h('p', 'hint', `${seen ? 'Bright regions are reactions you have observed.' : 'Fogged. Regions appear as you observe reactions.'} Dots are the creatures you own. Drag to turn.`));
    const shut = button([h('kbd', '', 'J'), 'Close'], () => api.toggle(false), 'quiet shut');
    swap(root, h('section', 'book', shut,
      h('div', 'leaf', h('h2', '', 'Journal'), h('p', 'hint', 'What you have seen happen out there. It fills in as you watch.'), scroller('reactions', 'reactions', db.reactions.map(reaction))),
      h('div', 'leaf right', tabs, right)));
  }

  const api = {
    get open() { return !root.hidden; },
    toggle(on = root.hidden) { root.hidden = !on; if (on) refresh(); else ctx.onClose?.(); },
    /** Turn to 'notes' or 'map'. */
    turnTo(name) { page = name; if (!root.hidden) refresh(); },
    refresh,
    tick(dt) { if (!root.hidden && page === 'map') drawMap(dt); },
  };
  return api;
}
