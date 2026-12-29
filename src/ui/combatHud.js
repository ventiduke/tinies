// What combat mode shows: which type of fighting, how far the three blows are, how much the guard still holds, and
// the keys. In the training ground also what was dealt, who fell, and the way to its menu. tripHud.js calls it.

import { icon } from './icons.js';
import { h, setText } from './parts.js';

export function createCombatHud({ db, sim, setClass, setVar, when }) {
  const pips = h('div', 'cm-pips', h('i'), h('i'), h('i', 'big')), guard = h('div', 'cm-guard', icon('shield'), h('span', '', h('i'))), keys = h('div', 'cm-keys'), name = h('b'), el = h('div', 'cm', h('div', 'cm-head', name, pips, guard), keys);
  const rate = h('b'), felled = h('b'), falls = h('b'), flags = h('div', 'tr-flags'), mode_ = h('div', 'tr-key', h('kbd', '', 'B'), h('span')), box = h('div', 'tr-box', h('div', 'tr-title', 'Training ground'), h('div', 'tr-nums', h('span', '', rate, 'harm a second'), h('span', '', felled, 'felled'), h('span', '', falls, 'falls')), flags, mode_, h('div', 'tr-key', h('kbd', '', 'N'), h('span', '', 'Staffs, foes and settings')));
  mode_.dataset.key = 'KeyB'; box.lastChild.dataset.key = 'KeyN';
  return { el, box, update(mode) {
    const C = mode.combat, A = mode.arena, on = C.on; setClass(el, 'on', on); setClass(box, 'on', !!A); const mark = on ? 'on' : ''; if (document.body.dataset.combat !== mark) document.body.dataset.combat = mark;
    if (on) {
      when(keys, C.type, () => C.rule.keys.map(([k, what]) => h('span', '', h('kbd', '', k), what))); setText(name, C.rule.name);
      const M = C.type === 'melee' ? C.way : null; setClass(pips, 'off', !M); setClass(guard, 'off', !M);
      if (M) { const n = M.blow ? M.blow.n + 1 : M.count; [...pips.children].forEach((e, i) => { setClass(e, 'on', i < n); setClass(e, 'next', i === (M.open > 0 ? 2 : n)); }); setVar(guard, '--k', (M.guard.left / C.rule.guard.most).toFixed(3)); setClass(guard, 'broken', M.guard.broken > 0); setClass(guard, 'up', M.guard.up); }
    }
    if (A) {
      setText(rate, String(Math.round(A.rate))); setText(felled, String(A.felled)); setText(falls, String(A.falls)); const s = A.set;
      when(flags, `${s.immune}${s.still}`, () => [s.immune ? h('span', '', icon('shield'), 'Nothing hurts you') : null, s.still ? h('span', '', icon('stun'), 'They stand still') : null]);
      when(mode_.lastChild, `${C.can}${on}`, () => (C.can ? (on ? 'Leave combat mode' : 'Combat mode') : 'No combat mode for this staff yet')); setClass(mode_, 'cannot', !C.can); setClass(mode_, 'call', C.can && !on);
    }
    void db; void sim;
  } };
}
