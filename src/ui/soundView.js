// Louder, quieter, silent: a small button in the corner and a slider in the pause menu. Every button of a menu clicks.

import { h, button } from './parts.js';
import { icon } from './icons.js';

/** The slider for menus, as pieces of a row. `told` is called after a change. */
export function soundRow(sound, told = () => {}) {
  const slide = h('input'); Object.assign(slide, { type: 'range', min: 0, max: 1, step: 0.05, value: sound.muted ? 0 : sound.level }); slide.setAttribute('aria-label', 'How loud the game is');
  slide.addEventListener('input', () => { sound.level = Number(slide.value); told(); }); slide.addEventListener('change', () => sound.play('found'));
  return [icon('sound'), h('span', '', 'Sound'), slide];
}
export function createSoundButton(root, sound) {
  const el = h('button'); el.id = 'sound-toggle'; el.type = 'button'; let shown = null;
  const update = () => { const off = sound.muted || sound.level === 0; if (off === shown) return; shown = off; el.replaceChildren(icon(off ? 'silent' : 'sound')); el.title = off ? 'Sound is off' : 'Sound is on'; el.setAttribute('aria-label', el.title); el.setAttribute('aria-pressed', String(!off)); };
  el.addEventListener('click', () => { if (sound.muted || sound.level === 0) { if (sound.level === 0) sound.level = 0.7; sound.muted = false; sound.play('found', { after: 0.05 }); } else sound.muted = true; update(); el.blur(); });
  root.append(el); update();
  root.addEventListener('click', (e) => { const b = e.target.closest?.('button'); if (b && b !== el) sound.play(b.disabled ? 'no' : 'click', { gap: 0.03 }); }, true);
  return { update };
}
