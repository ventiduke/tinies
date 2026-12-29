// What combat mode shows: which type of fighting, how far the three blows are, how much the guard still holds, and
// the keys. In the training ground also what was dealt, who fell, and the way to its menu. tripHud.js calls it.

import { icon } from './icons.js';
import { h, setText } from './parts.js';

export function createCombatHud({ db, sim, setClass, setVar, when, point }) {
  const pips = h('div', 'cm-pips', h('i'), h('i'), h('i', 'big')), guard = h('div', 'cm-guard', icon('shield'), h('span', '', h('i'))), fill = h('div', 'cm-fill', h('span', '', h('i')), h('kbd', '', 'Shift'), h('b')), keys = h('div', 'cm-keys'), name = h('b'), el = h('div', 'cm', h('div', 'cm-head', name, pips, guard, fill), keys);
  const rate = h('b'), felled = h('b'), falls = h('b'), flags = h('div', 'tr-flags'), mode_ = h('div', 'tr-key', h('kbd', '', 'B'), h('span')), box = h('div', 'tr-box', h('div', 'tr-title', 'Training ground'), h('div', 'tr-nums', h('span', '', rate, 'harm a second'), h('span', '', felled, 'felled'), h('span', '', falls, 'falls')), flags, mode_, h('div', 'tr-key', h('kbd', '', 'N'), h('span', '', 'Staffs, foes and settings')));
  mode_.dataset.key = 'KeyB'; box.lastChild.dataset.key = 'KeyN';
  /** A ring round the weak spot of whoever is near enough, so that it can be seen by day as well. */
  function spots(mode, R) {
    const me = sim.player.pos, eye = R.eye, far = eye.back === 0 ? 75 : 32, zoom = innerHeight / 2 / Math.tan(((eye.fov || 60) * Math.PI) / 360);
    for (const f of mode.field.foes) {
      const d = Math.hypot(f.pos[0] - me[0], f.pos[2] - me[2]); if (f.dead || f.under || f.turned || f.far || d > far || (f.asleep && f.def.hides)) continue; const s = R.spotOf(f, true);
      if (s.back && ((f.pos[0] - me[0]) * Math.sin(f.yaw) + (f.pos[2] - me[2]) * Math.cos(f.yaw)) / (d || 1) < 0.25) continue;
      const e = point(`w${f.id}`, s.at, () => h('div', 'weak')); if (!e) continue; setVar(e, '--s', `${Math.max(11, Math.min(120, (s.r * 2 * zoom) / (d + eye.back))).toFixed(0)}px`); setClass(e, 'on', R.sight?.f === f && R.sight.crit);
    }
  }
  return { el, box, update(mode) {
    const C = mode.combat, A = mode.arena, on = C.on, scope = on && C.eye.back === 0 ? 'on' : ''; if (document.body.dataset.scope !== scope) document.body.dataset.scope = scope; const spot = on && C.way.sight?.crit ? 'spot' : on && C.way.sight?.f ? 'foe' : ''; if (document.body.dataset.sight !== spot) document.body.dataset.sight = spot; setClass(el, 'on', on); setClass(box, 'on', !!A); const mark = on ? 'on' : ''; if (document.body.dataset.combat !== mark) document.body.dataset.combat = mark;
    if (on) {
      when(keys, C.def.id, () => C.keys.map(([k, what]) => h('span', '', h('kbd', '', k), what))); setText(name, C.rule.name);
      const R = C.type === 'ranged' ? C.way : null; setClass(fill, 'off', !R); if (R) { const n = R.alt ? (R.alt.shots < Infinity ? R.alt.shots / C.def.alt.shots : R.alt.left / C.def.alt.seconds) : R.charge / R.needs; setVar(fill, '--k', n.toFixed(3)); setClass(fill, 'ready', !R.alt && n >= 1); setClass(fill, 'runs', !!R.alt); setText(fill.lastChild, R.alt?.shots < Infinity ? `${C.def.alt.name}, ${R.alt.shots} left` : C.def.alt.name); }
      const M = C.type === 'melee' ? C.way : null; setClass(pips, 'off', !M); setClass(guard, 'off', !M);
      if (M) { const n = M.blow ? M.blow.n + 1 : M.count; [...pips.children].forEach((e, i) => { setClass(e, 'on', i < n); setClass(e, 'next', i === (M.open > 0 ? 2 : n)); }); setVar(guard, '--k', (M.guard.left / C.rule.guard.most).toFixed(3)); setClass(guard, 'broken', M.guard.broken > 0); setClass(guard, 'up', M.guard.up); }
    }
    if (on && C.type === 'ranged') spots(mode, C.way);
    if (A) {
      setText(rate, String(Math.round(A.rate))); setText(felled, String(A.felled)); setText(falls, String(A.falls)); const s = A.set;
      when(flags, `${s.immune}${s.still}`, () => [s.immune ? h('span', '', icon('shield'), 'Nothing hurts you') : null, s.still ? h('span', '', icon('stun'), 'They stand still') : null]);
      when(mode_.lastChild, `${C.can}${on}`, () => (C.can ? (on ? 'Leave combat mode' : 'Combat mode') : 'No combat mode for this staff yet')); setClass(mode_, 'cannot', !C.can); setClass(mode_, 'call', C.can && !on);
    }
    void db; void sim;
  } };
}
