// What combat mode shows: which type of fighting, how far the three blows are, how much the guard still holds, and
// the keys. In the training ground also what was dealt, who fell, and the way to its menu. tripHud.js calls it.

import { icon } from './icons.js';
import { h, setText } from './parts.js';

const clamp = (k) => Math.max(0, Math.min(1, k));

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
  /** How often each foe has been passed through. */
  function tags(mode, M) { for (const [f, n] of M.tags) { if (f.dead) continue; const e = point(`v${f.id}`, [f.pos[0], f.size + 0.75, f.pos[2]], () => h('div', 'phase-tag')); if (e) setText(e, String(n)); } }
  return { el, box, update(mode) {
    const C = mode.combat, A = mode.arena, on = C.on, scope = on && C.eye.back === 0 ? 'on' : ''; if (document.body.dataset.scope !== scope) document.body.dataset.scope = scope; const spot = on && C.way.sight?.crit ? 'spot' : on && C.way.sight?.f ? 'foe' : ''; if (document.body.dataset.sight !== spot) document.body.dataset.sight = spot; setClass(el, 'on', on); setClass(box, 'on', !!A); const mark = on ? 'on' : ''; if (document.body.dataset.combat !== mark) document.body.dataset.combat = mark;
    if (on) {
      when(keys, C.def.id, () => C.keys.map(([k, what]) => h('span', '', h('kbd', '', k), what))); setText(name, C.rule.name);
      const way = C.way, dots = way.pips, m = way.meter, g = way.guard;
      setClass(pips, 'off', !dots); if (dots) [...pips.children].forEach((e, i) => { setClass(e, 'big', !!dots.big && i === 2); setClass(e, 'on', i < dots.n); setClass(e, 'next', i === dots.next); setClass(e, 'gone', i >= dots.of); });
      setClass(fill, 'off', !m); if (m) { setVar(fill, '--k', clamp(m.k).toFixed(3)); setClass(fill, 'ready', m.ready); setClass(fill, 'runs', m.runs); setText(fill.lastChild, m.name); }
      setClass(guard, 'off', !g); if (g) { setVar(guard, '--k', (g.left / C.rule.guard.most).toFixed(3)); setClass(guard, 'broken', g.broken > 0); setClass(guard, 'up', g.up); }
    }
    if (on && C.type === 'ranged') spots(mode, C.way); if (on && C.way.phase) tags(mode, C.way); const veil = on && C.way.phase ? 'on' : ''; if (document.body.dataset.phase !== veil) document.body.dataset.phase = veil;
    if (A) {
      setText(rate, String(Math.round(A.rate))); setText(felled, String(A.felled)); setText(falls, String(A.falls)); const s = A.set;
      when(flags, `${s.immune}${s.still}`, () => [s.immune ? h('span', '', icon('shield'), 'Nothing hurts you') : null, s.still ? h('span', '', icon('stun'), 'They stand still') : null]);
      when(mode_.lastChild, `${C.can}${on}`, () => (C.can ? (on ? 'Leave combat mode' : 'Combat mode') : 'No combat mode for this staff yet')); setClass(mode_, 'cannot', !C.can); setClass(mode_, 'call', C.can && !on);
    }
    void db; void sim;
  } };
}
