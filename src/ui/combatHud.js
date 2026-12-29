// What combat mode shows: which type of fighting, how far the three blows are, how much the guard still holds, and
// the keys. In the training ground also what was dealt, who fell, and the way to its menu. tripHud.js calls it.

import { icon } from './icons.js';
import { h, setText } from './parts.js';

/** The sign of each colour of mana (a shape as well, not only a colour) and of each spell. */
export const MANA_ICON = { blue: 'wet', green: 'nest', white: 'sun', black: 'moon' }, SPELL_ICON = { lights: 'star', frost: 'frozen', wave: 'order-wind', roots: 'grow', mend: 'heal', ward: 'shield', beam: 'sun', dread: 'fear', hole: 'order-gather', blight: 'toxicCloud', stars: 'order-special' };
export const costOf = (s) => h('span', 'spell-cost', Object.entries(s.cost).flatMap(([c, n]) => Array.from({ length: n }, () => { const e = icon(MANA_ICON[c]); e.classList.add(`mana-${c}`); return e; })));

const clamp = (k) => Math.max(0, Math.min(1, k));

export function createCombatHud({ db, sim, setClass, setVar, when, point }) {
  const pots = h('div', 'cm-pots', Object.entries(MANA_ICON).map(([c, i]) => { const e = h('span', `pot mana-${c}`, icon(i), h('b')); e.dataset.mana = c; return e; })), next = h('div', 'cm-next');
  const pips = h('div', 'cm-pips', h('i'), h('i'), h('i', 'big')), guard = h('div', 'cm-guard', icon('shield'), h('span', '', h('i'))), fill = h('div', 'cm-fill', h('span', '', h('i')), h('kbd', '', 'Shift'), h('b')), keys = h('div', 'cm-keys'), name = h('b'), el = h('div', 'cm', h('div', 'cm-head', name, pips, guard, fill, pots, next), keys), spells = h('div', 'cm-wheel');
  const rate = h('b'), felled = h('b'), falls = h('b'), flags = h('div', 'tr-flags'), mode_ = h('div', 'tr-key', h('kbd', '', 'B'), h('span')), box = h('div', 'tr-box', h('div', 'tr-title', 'Training ground'), h('div', 'tr-nums', h('span', '', rate, 'harm a second'), h('span', '', felled, 'felled'), h('span', '', falls, 'falls')), flags, mode_, h('div', 'tr-key', h('kbd', '', 'N'), h('span', '', 'Staffs, foes and settings')));
  /** How full the fighting spirit is: it has to be earned, and in combat mode it runs out. */
  const soul = h('div', 'cm-soul', h('kbd', '', 'B'), icon('smash'), h('span', '', h('i')), h('b')); soul.dataset.key = 'KeyB';
  mode_.dataset.key = 'KeyB'; box.lastChild.dataset.key = 'KeyN';
  /** A ring round the weak spot of whoever is near enough, so that it can be seen by day as well. */
  function spots(mode, R) {
    const me = sim.player.pos, eye = R.eye, bow = mode.combat.def.bow, far = eye.back === 0 ? 75 : bow.reach ? (R.alt ? mode.combat.def.alt.range : bow.reach) + 1.5 : 32, zoom = innerHeight / 2 / Math.tan(((eye.fov || 60) * Math.PI) / 360);
    for (const f of mode.field.foes) {
      const d = Math.hypot(f.pos[0] - me[0], f.pos[2] - me[2]); if (f.dead || f.under || f.turned || f.far || d > far || (f.asleep && f.def.hides)) continue; const s = R.spotOf(f, true);
      if (s.back && ((f.pos[0] - me[0]) * Math.sin(f.yaw) + (f.pos[2] - me[2]) * Math.cos(f.yaw)) / (d || 1) < 0.25) continue;
      const e = point(`w${f.id}`, s.at, () => h('div', 'weak')); if (!e) continue; setVar(e, '--s', `${Math.max(11, Math.min(120, (s.r * 2 * zoom) / (d + eye.back))).toFixed(0)}px`); setClass(e, 'on', R.sight?.f === f && R.sight.crit);
    }
  }
  /** How often each foe has been passed through. */
  function tags(mode, M) { for (const [f, n] of M.tags) { if (f.dead) continue; const e = point(`v${f.id}`, [f.pos[0], f.size + 0.75, f.pos[2]], () => h('div', 'phase-tag')); if (e) setText(e, String(n)); } }
  /** What casting shows: how much mana there is, the spell of a short press, and the wheel while Shift is held. */
  function casts(M) {
    const have = Object.values(M.mana).join(), s = M.spells[M.last];
    for (const e of pots.children) { const c = e.dataset.mana, n = M.mana[c]; setText(e.lastChild, `${n}/${M.hold}`); setClass(e, 'full', n >= M.hold); setClass(e, 'none', !n); }
    when(next, s.id, () => [h('kbd', '', 'Shift'), icon(SPELL_ICON[s.id]), h('b', '', s.name), costOf(s)]); setClass(next, 'cannot', M.lacks(s).length > 0);
    when(spells, M.spells.map((q) => q.id).join(), () => [h('div', 'cm-mid', h('b'), h('span'), h('em')), ...M.spells.map((q, i) => { const a = (i / M.spells.length) * Math.PI * 2, e = h('div', 'cm-spell', h('span', 'cm-sign', icon(SPELL_ICON[q.id])), h('b', '', q.name), costOf(q), h('kbd', '', String(i + 1))); e.style.setProperty('--c', q.color); e.style.left = `${50 + Math.sin(a) * 38}%`; e.style.top = `${50 - Math.cos(a) * 38}%`; return e; })]);
    setClass(spells, 'open', !!M.wheel); if (!M.wheel) return; const pick = M.spells[M.wheel.pick]; when(spells.firstChild, `${pick?.id}${have}`, () => (pick ? [h('b', '', pick.name), h('span', '', pick.line), h('em', '', M.lacks(pick).length ? 'Not enough mana' : 'Let go to cast')] : [h('b', '', 'Choose a spell'), h('span', '', 'Move the mouse, or press its number')]));
    [...spells.children].slice(1).forEach((e, i) => { setClass(e, 'on', i === M.wheel.pick); setClass(e, 'cannot', M.lacks(M.spells[i]).length > 0); });
  }
  /** The ring round the reticle: as wide as a shot may go off. */
  const ring = document.getElementById('reticle'); let wide = '', pulled = '';
  function aim(C) { const s = C.on && C.way.spread, now = s ? `${Math.max(9, (2 * Math.tan(s) * innerHeight) / 2 / Math.tan(((C.eye.fov || 60) * Math.PI) / 360)).toFixed(0)}px` : ''; if (now !== wide && ring) { wide = now; ring.style.setProperty('--spread', now || '0px'); setClass(ring, 'spreads', !!now); } const k = C.on && !C.turning && C.way.drawn, to = k > 0 ? k.toFixed(2) : ''; if (to !== pulled && ring) { pulled = to; ring.style.setProperty('--draw', to || '0'); setClass(ring, 'draws', !!to); setClass(ring, 'full', k >= 1); } }
  return { el, box, spells, soul, update(mode) {
    const C = mode.combat, A = mode.arena, turns = C.turning ? (C.turning.to ? 'in' : 'out') : ''; if (document.body.dataset.turning !== turns) document.body.dataset.turning = turns; const on = C.on && !C.turning, scope = on && C.eye.back === 0 ? 'on' : ''; if (document.body.dataset.scope !== scope) document.body.dataset.scope = scope; const spot = on && C.way.sight?.crit ? 'spot' : on && C.way.sight?.f ? 'foe' : ''; if (document.body.dataset.sight !== spot) document.body.dataset.sight = spot; setClass(el, 'on', on); setClass(box, 'on', !!A); const mark = on ? 'on' : ''; if (document.body.dataset.combat !== mark) document.body.dataset.combat = mark;
    const Z = C.spirit; setClass(soul, 'off', !C.can || !!turns); if (C.can) { const full = Z.ready && !on; setVar(soul, '--k', clamp(Z.k).toFixed(3)); setClass(soul, 'ready', full); setClass(soul, 'runs', on); setClass(soul, 'low', on && Z.low); setText(soul.lastChild, on ? (A?.set.free ? 'Combat mode' : `${Math.ceil(Z.left)}`) : full ? 'Combat mode is ready' : 'Combat mode'); }
    if (on) {
      when(keys, `${C.def.id}${C.path}`, () => C.keys.map(([k, what]) => h('span', '', h('kbd', '', k), what))); setText(name, C.rule.name);
      const way = C.way, dots = way.pips, m = way.meter, g = way.guard;
      setClass(pips, 'off', !dots); if (dots) [...pips.children].forEach((e, i) => { setClass(e, 'big', !!dots.big && i === 2); setClass(e, 'on', i < dots.n); setClass(e, 'next', i === dots.next); setClass(e, 'gone', i >= dots.of); });
      setClass(fill, 'off', !m); if (m) { setVar(fill, '--k', clamp(m.k).toFixed(3)); setClass(fill, 'ready', m.ready); setClass(fill, 'runs', m.runs); setText(fill.lastChild, m.name); }
      setClass(guard, 'off', !g); if (g) { setVar(guard, '--k', (g.left / C.rule.guard.most).toFixed(3)); setClass(guard, 'broken', g.broken > 0); setClass(guard, 'up', g.up); }
    }
    aim(C); if (on && C.type === 'ranged') spots(mode, C.way); if (on && C.way.phase) tags(mode, C.way); const magic = on && C.type === 'casting'; setClass(pots, 'off', !magic); setClass(next, 'off', !magic); if (magic) casts(C.way); else setClass(spells, 'open', false); const slow = magic && C.way.wheel ? 'on' : ''; if (document.body.dataset.wheel !== slow) document.body.dataset.wheel = slow; const veil = on && C.way.phase ? 'on' : ''; if (document.body.dataset.phase !== veil) document.body.dataset.phase = veil;
    if (A) {
      setText(rate, String(Math.round(A.rate))); setText(felled, String(A.felled)); setText(falls, String(A.falls)); const s = A.set;
      when(flags, `${s.immune}${s.still}${s.free}`, () => [s.free ? h('span', '', icon('smash'), 'Combat mode is always ready') : null, s.immune ? h('span', '', icon('shield'), 'Nothing hurts you') : null, s.still ? h('span', '', icon('stun'), 'They stand still') : null]);
      when(mode_.lastChild, `${C.can}${on}${Z.ready}`, () => (C.can ? (on ? 'Leave combat mode' : Z.ready ? 'Combat mode' : 'Combat mode: fight to earn it') : 'No combat mode for this staff yet')); setClass(mode_, 'cannot', !C.can); setClass(mode_, 'call', C.can && !on && Z.ready);
    }
    void db; void sim;
  } };
}
