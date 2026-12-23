// The pieces every menu is made of: elements, buttons, pictures and tiles. The look is in
// styles/menus.css: deep spruce panels, ivory cards on them, amber for the one main thing to do.

import { FUND_COLORS } from '../core/vec.js';
import { baseVariant, decode } from '../core/decoder.js';
import { badge } from './icons.js';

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

/** A panel over the game, with a title and a way out. Returns the parts to fill. */
export function sheet(title, sub, onClose, cls = '') {
  const shut = button([h('kbd', '', 'Esc'), 'Close'], onClose, 'quiet shut');
  const body = h('div', 'sheet-body');
  return { el: h('section', `sheet ${cls}`.trim(), h('header', 'sheet-head', h('h2', '', title), sub ? h('p', '', sub) : null, shut), body), body };
}

/** Rebuild what is inside `root` without losing how far its lists were scrolled. */
export function swap(root, ...kids) {
  const at = [...root.querySelectorAll('[data-scroll]')].map((e) => [e.dataset.scroll, e.scrollTop]);
  root.replaceChildren(...kids);
  for (const [name, top] of at) { const e = root.querySelector(`[data-scroll="${name}"]`); if (e) e.scrollTop = top; }
}
export const scroller = (name, cls, ...kids) => { const e = h('div', cls, ...kids); e.dataset.scroll = name; return e; };

const plainCards = new Map();
/** The card of a species as it is found in the wild, whatever strains the player has of it. */
export function baseCard(db, speciesId) {
  if (!plainCards.has(speciesId)) plainCards.set(speciesId, decode(db, db.species[speciesId], baseVariant(db.species[speciesId])));
  return plainCards.get(speciesId);
}
