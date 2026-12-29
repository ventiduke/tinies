// The menu of the training ground: which staff and how strong, who comes, and what is allowed. What was chosen last is
// kept in the browser, apart from the save.

import { h, button, sheet, swap, scroller, keepFocus } from './parts.js';
import { icon } from './icons.js';
import { trainingSet } from '../core/trip/training.js';
import { baseOf, kindOf, staffName } from '../core/trip/abilities.js';
import { SPELL_ICON, costOf } from './combatHud.js';
import { keysOf } from '../core/trip/combat/combat.js';

const KEEP = 'tinies.training';
const FLAGS = [['immune', 'shield', 'Nothing hurts you', 'Hits, fire and poison do no harm'], ['respawn', 'heal', 'Up again after a fall', 'On your feet at once, and the fight goes on'], ['again', 'multiply', 'They come again', 'A new round once all of them are gone'], ['still', 'stun', 'They stand still', 'To try things out in peace'], ['free', 'smash', 'Combat mode is always ready', 'It need not be earned, and it does not run out'], ['friend', 'paw', 'A friend comes along', 'The first of those who go with you']];

export function createTrainView(root, { db, pictures, picture, ready = () => true, onStart, onHome, onRobot }) {
  const R = db.combat.training, over = h('div', 'over'); over.id = 'training'; over.hidden = true; root.append(over); let set, running = false, fell = null, changed = false;
  try { set = trainingSet(db, JSON.parse(localStorage.getItem(KEEP) || '{}')); } catch { set = trainingSet(db); }
  const keep = () => { try { localStorage.setItem(KEEP, JSON.stringify(set)); } catch { /* ignore */ } }, put = (more) => { set = trainingSet(db, { ...set, ...more }); changed = true; keep(); render(); };
  const itemPic = (id) => { const url = pictures.item(id), box = h('span', 'portrait'); box.style.setProperty('--dom', db.modes.item[id].color); if (url) { const i = h('img'); i.src = url; i.alt = ''; box.append(i); } return box; };

  function render() {
    const B = db.builds.staff[set.staff], S = db.combat.staff[set.staff], top = B.costs.length + 1;
    const s = sheet('Training ground', fell || 'Try every staff against anybody. Nothing here changes your home.', close, 'wide fit training', { mark: 'smash', out: running ? 'Back to it' : 'Close' });
    const K = kindOf(db, set.staff), staffs = h('div', 'tr-staffs', db.builds.kinds.map((k) => { const on = k === K, id = on ? set.staff : k.paths[0].id, b = h('button', `pick-row ${on ? 'on' : ''}`, itemPic(id), h('span', '', h('b', '', k.name), h('em', 'cm-tag', db.combat.type[k.id].name))); b.type = 'button'; b.dataset.trainkind = k.id; b.setAttribute('aria-pressed', on); b.addEventListener('click', () => { if (!on) put({ staff: id, way: null, spells: null }); }); return b; }));
    const paths = h('div', 'two-ways paths', K.paths.map((w) => { const on = set.level > 1 && w.id === set.staff, b = h('button', `way-pick ${on ? 'on' : ''}`, h('span', 'path-head', itemPic(w.id), h('b', '', w.name)), h('span', '', w.line)); b.type = 'button'; b.dataset.trainstaff = w.id; b.setAttribute('aria-pressed', on); b.addEventListener('click', () => put({ staff: w.id, level: Math.max(2, set.level), way: null, spells: w.id === set.staff ? set.spells : null })); return b; }));
    const level = h('div', 'row', Array.from({ length: top }, (_, i) => button(`Level ${i + 1}`, () => put({ level: i + 1, spells: null, ...(i ? null : { staff: baseOf(db, set.staff) }) }), set.level === i + 1 ? 'on' : '', { trainlevel: i + 1 }))), ways = set.level === top && B.ways ? h('div', 'row', B.ways.map((w, i) => { const on = set.way ? set.way === w.id : !i, b = button(w.name, () => put({ way: w.id }), on ? 'on' : '', { trainway: w.id }); b.title = w.line; return b; })) : null;
    const T = S && db.combat.type[S.type], about = T ? h('div', 'tr-about', h('p', '', h('b', '', `${T.name}. `), set.level > 1 ? S.line : T.line), h('div', 'keys', keysOf(S, T, set.level).map(([k, what]) => h('div', '', h('kbd', '', k), what)))) : h('p', 'hint', B.line);
    const foes = h('div', 'tr-foes', R.foes.map((f) => { const n = set.who[f.id] || 0, M = db.modes.foe[f.id], face = picture(f.id), to = (k) => () => put({ who: { ...set.who, [f.id]: k } }), less = button('−', to(n - 1), '', { less: f.id }), more = button('+', to(n ? n + 1 : f.count), '', { more: f.id }); less.disabled = !n; more.disabled = n >= f.most; less.setAttribute('aria-label', `One ${M.name} less`); more.setAttribute('aria-label', `One ${M.name} more`); return h('div', `tr-foe ${n ? 'on' : ''}`, face, h('b', '', M.name), h('span', 'tr-count', less, h('i', '', String(n)), more)); }));
    const flags = h('div', 'tr-sets', FLAGS.map(([id, ic, name, what]) => { const b = h('button', `pick-row ${set[id] ? 'on' : ''}`, icon(ic), h('span', '', h('b', '', name), what), h('em', 'tr-onoff', set[id] ? 'On' : 'Off')); b.type = 'button'; b.dataset.trainset = id; b.setAttribute('aria-pressed', set[id]); b.addEventListener('click', () => put({ [id]: !set[id] })); return b; }));
    const go = button([icon('smash'), running && !fell ? (changed ? 'Start again with this' : 'Start again') : 'Start'], start, 'main', { trainstart: '' }), day = button([icon('sun'), 'Day'], () => put({ time: 'day' }), set.time === 'day' ? 'on' : ''), night = button([icon('moon'), 'Night'], () => put({ time: 'night' }), set.time === 'night' ? 'on' : '');
    s.body.classList.add('three'); s.el.querySelector('.shut').before(button([icon('robot'), 'Your robot'], onRobot, '', { torobot: '' }));
    const foot = h('div', 'row tr-go', h('p', 'hint', running && changed ? 'What you changed counts from the next start.' : ''), day, night, go, running ? button([icon('home'), 'Go home'], () => { hide(); onHome(); }, 'quiet', { trainhome: '' }) : null);
    const most = S?.book ? S.slots[Math.min(set.level, S.slots.length) - 1] : 0, spells = S?.book ? [h('h4', '', `Spells to bring, ${set.spells.length} of ${most}`), h('div', 'tr-spells', S.book.map((id) => { const q = db.combat.spell[id], on = set.spells.includes(id), b = h('button', `pick-row ${on ? 'on' : ''}`, icon(SPELL_ICON[id]), h('span', '', h('b', '', q.name), q.line), costOf(q)); b.type = 'button'; b.dataset.spell = id; b.setAttribute('aria-pressed', on); b.disabled = !on && set.spells.length >= most; b.addEventListener('click', () => { const next = on ? set.spells.filter((x) => x !== id) : [...set.spells, id]; if (next.length) put({ spells: next }); }); return b; }))] : [];
    s.body.append(scroller('staffs', 'tr-col', h('h4', '', 'Staff'), staffs, h('h4', '', 'How good it is'), level, h('h4', '', set.level > 1 ? 'Its path' : 'Two paths, from level 2 on'), paths, ways), scroller('foes', 'tr-col', h('h4', '', 'Who comes', button('Nobody', () => put({ who: {} }), 'quiet', { nobody: '' })), foes), scroller('sets', 'tr-col', h('h4', '', staffName(db, set.staff, set.level)), about, ...spells, h('h4', '', 'Rules'), flags)); s.el.append(foot);
    swap(over, s.el);
  }
  /** The bodies from the creature library come a moment later: then their pictures do as well. */
  const wait = () => { if (over.hidden) return; if (ready()) render(); else setTimeout(wait, 700); };
  const start = () => { hide(); onStart(set); }, hide = () => { over.hidden = true; fell = null; };
  /** Closing it without a start: back to the fight, or to where it was opened. After a fall there is nothing to go back to. */
  const close = () => { if (fell) start(); else hide(); };
  over.addEventListener('keydown', (e) => keepFocus(over, e)); addEventListener('keydown', (e) => { if (!over.hidden && (e.code === 'Escape' || (e.code === 'KeyN' && !e.repeat))) { e.stopPropagation(); e.preventDefault(); close(); } }, true);
  return { get open() { return !over.hidden; }, get set() { return set; }, put, hide, show({ on = false, after = null } = {}) { running = on; fell = after; changed = false; over.hidden = false; render(); if (!ready()) wait(); } };
}
