// The pieces every menu is made of: elements, buttons, pictures and tiles. The look is in
// styles/menus.css: deep spruce panels, ivory cards on them, amber for the one main thing to do.

import { FUND_COLORS } from '../core/vec.js';
import { baseVariant, decode } from '../core/decoder.js';
import { badge, icon } from './icons.js';

export const h = (tag, cls, ...kids) => {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  e.append(...kids.flat().filter((k) => k != null));
  return e;
};
export const setText = (el, text) => { if (el.textContent !== text) el.textContent = text; };

/** A button. `cls` 'main' is the one thing a panel is for; 'quiet' is for things that undo. */
export function button(label, fn, cls = '', data = null) {
  const b = h('button', `btn ${cls}`.trim(), ...[label].flat());
  b.type = 'button';
  b.addEventListener('click', fn);
  if (data) Object.assign(b.dataset, data);
  return b;
}

/** A creature's picture on its own colour. `portrait(speciesId, color)` gives the address. */
export function portraitOf(portrait, speciesId, card) {
  const color = FUND_COLORS[card.dominant], url = portrait?.(speciesId, color), box = h('span', 'portrait');
  box.style.setProperty('--dom', color);
  if (url) { const img = h('img'); img.src = url; img.alt = ''; img.draggable = false; box.append(img); }
  return box;
}

export function materialPicture(pictures, id) {
  const url = pictures.material(id), box = h('span', 'portrait stuff');
  if (url) { const img = h('img'); img.src = url; img.alt = ''; img.draggable = false; box.append(img); }
  return box;
}

const tile = (cls, picture, name, sub, count) => h('button', `tile ${cls}`.trim(), picture, h('span', 'tile-words', h('b', '', name), sub ? h('span', '', sub) : null), count != null ? h('span', 'tile-count', `×${count}`) : null);

/** A small card for one creature, to pick from a row of them. */
export function creatureTile(db, pictures, card, { count = null, sub = null, cls = '' } = {}) {
  const t = tile(cls, portraitOf(pictures.creature, card.speciesId, card), card.name, sub, count);
  t.type = 'button';
  t.append(h('span', 'tile-marks', card.hitStatuses.map((id) => badge(db, id, { size: 20 }))));
  return t;
}
export function materialTile(db, pictures, id, { count = null, sub = null, cls = '' } = {}) {
  const t = tile(`stuff ${cls}`, materialPicture(pictures, id), db.materials[id].name, sub, count);
  t.type = 'button';
  return t;
}

/**
 * A panel over the game: an icon, a title, one line that says what it is for, and a way out. Returns the parts to fill.
 * `mark` is the icon, `aside` something beside the title (the stores), `out` the word for the way out.
 */
export function sheet(title, sub, onClose, cls = '', { mark = null, aside = null, out = 'Close' } = {}) {
  const shut = button([h('kbd', '', 'Esc'), h('span', '', out)], onClose, 'quiet shut'), body = h('div', 'sheet-body'); body.dataset.scroll = title;
  const el = h('section', `sheet ${cls}`.trim(), h('header', 'sheet-head bar', mark ? h('span', 'head-mark', icon(mark)) : null, h('div', 'head-words', h('h2', '', title), sub ? h('p', '', sub) : null), aside, shut), body);
  el.setAttribute('role', 'dialog'); el.setAttribute('aria-label', title); return { el, body };
}

const BUTTONS = 'button:not(:disabled), [href], input';
/** What tells a button apart after its panel was built anew. */
const nameOf = (e) => JSON.stringify({ ...e.dataset, id: e.id });
/** Rebuild what is inside `root` without losing how far its lists were scrolled, or which button the keyboard is on. */
export function swap(root, ...kids) {
  const at = [...root.querySelectorAll('[data-scroll]')].map((e) => [e.dataset.scroll, e.scrollTop]), on = root.contains(document.activeElement) ? document.activeElement : null;
  const name = on?.matches('button') ? nameOf(on) : null, i = name ? [...root.querySelectorAll('button')].indexOf(on) : -1;
  root.replaceChildren(...kids);
  for (const [n, top] of at) { const e = [...root.querySelectorAll('[data-scroll]')].find((x) => x.dataset.scroll === n); if (e) e.scrollTop = top; }
  const all = [...root.querySelectorAll('button')], same = name && name !== '{"id":""}' ? all.find((e) => nameOf(e) === name) : all[i], first = root.firstElementChild;
  if (first) first.tabIndex = -1; (same && !same.disabled ? same : first)?.focus({ preventScroll: true });
}
/** Tab stays inside an open panel. */
export function keepFocus(root, e) {
  if (e.code !== 'Tab') return;
  const all = [...root.querySelectorAll(BUTTONS)].filter((x) => x.offsetParent), end = e.shiftKey ? all[0] : all[all.length - 1], on = document.activeElement;
  if (all.length && (on === end || !root.contains(on) || (e.shiftKey && on === root.firstElementChild))) { e.preventDefault(); (e.shiftKey ? all[all.length - 1] : all[0]).focus(); }
}
export const scroller = (name, cls, ...kids) => { const e = h('div', cls, ...kids); e.dataset.scroll = name; return e; };

const plainCards = new Map();
/** The card of a species as it is found in the wild, whatever strains the player has of it. */
export function baseCard(db, speciesId) {
  if (!plainCards.has(speciesId)) plainCards.set(speciesId, decode(db, db.species[speciesId], baseVariant(db.species[speciesId])));
  return plainCards.get(speciesId);
}

/** The thin bar under a friend's health, piece by piece (game/trip/energy.js). A piece that is spent flashes. */
export function drawEnergy(bar, parts) {
  const key = parts.map((q) => q.id).join(); if (bar.dataset.parts !== key) { bar.dataset.parts = key; bar.replaceChildren(...parts.map((q) => h('i', q.call ? 'call' : ''))); }
  parts.forEach((q, n) => {
    const e = bar.children[n], k = q.k.toFixed(2), was = e.dataset.k; if (was === k) return; e.dataset.k = k; e.style.setProperty('--e', k); e.classList.toggle('full', q.k >= 1);
    if (was - q.k > 0.5) { e.classList.remove('spent'); void e.offsetWidth; e.classList.add('spent'); }
  });
}
