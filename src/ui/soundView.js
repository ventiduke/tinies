// Louder, quieter, silent: a small button in the corner and three sliders in the pause menu. Every button of a menu clicks.

import { h, button } from './parts.js';
import { icon } from './icons.js';

const PARTS = [[null, 'Sound', 'How loud the game is', 'found'], ['effects', 'Effects', 'How loud steps, hits and voices are', 'hitMine'], ['ambience', 'Ambience', 'How loud wind, water and birds are', 'birdA']];
/** The sliders for menus, as one row: everything, what somebody does, and the land. `told` is called after a change. */
export function soundRow(sound, told = () => {}) {
  return h('div', 'row look-row sound-row', icon('sound'), PARTS.map(([id, name, what, sample]) => {
    const slide = h('input'); Object.assign(slide, { type: 'range', min: 0, max: 1, step: 0.05, value: id ? sound.part(id) : sound.muted ? 0 : sound.level }); slide.setAttribute('aria-label', what); slide.title = what; slide.dataset.part = id || 'all';
    slide.addEventListener('input', () => { if (id) sound.setPart(id, Number(slide.value)); else sound.level = Number(slide.value); told(); }); slide.addEventListener('change', () => sound.play(sample)); return h('label', '', h('span', '', name), slide);
  }));
}
export function createSoundButton(root, sound) {
  const el = h('button'); el.id = 'sound-toggle'; el.type = 'button'; let shown = null;
  const update = () => { const off = sound.muted || sound.level === 0; if (off === shown) return; shown = off; el.replaceChildren(icon(off ? 'silent' : 'sound')); el.title = off ? 'Sound is off' : 'Sound is on'; el.setAttribute('aria-label', el.title); el.setAttribute('aria-pressed', String(!off)); };
  el.addEventListener('click', () => { if (sound.muted || sound.level === 0) { if (sound.level === 0) sound.level = 0.7; sound.muted = false; sound.play('found', { after: 0.05 }); } else sound.muted = true; update(); el.blur(); });
  root.append(el); update();
  root.addEventListener('click', (e) => { const b = e.target.closest?.('button'); if (b && b !== el) sound.play(b.disabled ? 'no' : 'click', { gap: 0.03 }); }, true);
  return { update };
}
