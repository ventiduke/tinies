// The menu of ways to fight: pick one, choose what to bring, and play. Afterwards it shows how it
// went. Nothing here touches the save.

import { choices } from '../core/modes/index.js';
import { h, button, sheet, swap, scroller, portraitOf, baseCard } from './parts.js';
import { badge, icon } from './icons.js';

/** The keys of each way to fight. */
export const KEYS = {
  trip: [['F or click', 'attack'], ['Q', 'throw'], ['Wheel', 'choose what'], ['E', 'pick up'], ['R', 'drone'], ['1 2 3', 'call it, send it, its special thing'], ['4 5', 'what your staff can do'], ['Right-click', 'hold for all of these'], ['B', 'combat mode, once it is ready'], ['C', 'sneak'], ['T', 'let a friend change'], ['Y', 'mix from the sack'], ['Tab', 'map'], ['G', 'pin where you look'], ['Space', 'jump'], ['V, or Space in the air', 'the move of your staff'], ['Shift', 'dodge, hold to sprint'], ['Z', 'keep a foe in view']],
  card: [['F or click', 'throw'], ['R', 'draw again'], ['V or right-click', 'attack'], ['Q', 'whistle them back'], ['WASD', 'walk'], ['Shift', 'sprint']],
  swarm: [['F or click', 'throw a group'], ['Q or wheel', 'next kind'], ['R', 'make more of this kind'], ['1 to 5', 'commands'], ['Right-click', 'hold for commands'], ['E', 'pick up'], ['V', 'sweep']],
  friend: [['F or click', 'attack'], ['1 to 5', 'commands'], ['Right-click', 'hold for commands'], ['Z', 'grow'], ['X', 'split in two'], ['E', 'pick up']],
  line: [['WASD', 'walk a loop'], ['Shift', 'sprint'], ['F or click', 'send the first one'], ['Q', 'turn the line round']],
  rounds: [['1 to 4', 'choose'], ['F or click', 'place it'], ['X', 'take back'], ['R', 'go'], ['WASD', 'a few steps']],
};

export function createModesView(root, { db, pictures, onStart, onHome }) {
  const over = h('div', 'over'); over.id = 'modes'; over.hidden = true; root.append(over);
  const M = db.modes, chosen = {};
  let at = M.list[0].id, time = 'day', playing = false;
  try { const kept = JSON.parse(localStorage.getItem('tinies.modes') || '{}'); if (M.mode[kept.at]) at = kept.at; Object.assign(chosen, kept.chosen); if (kept.time === 'night') time = 'night'; } catch { /* start afresh */ }
  const keep = () => { try { localStorage.setItem('tinies.modes', JSON.stringify({ at, chosen, time })); } catch { /* ignore */ } };

  const isCreature = (id) => !!db.species[id];
  function picture(id, from = null) {
    const own = db.modes.foe[id]?.body && pictures.foeOf?.(id); if (own) { const img = h('img'), box = h('span', 'portrait'); box.style.setProperty('--dom', '#8a7aa0'); img.src = own; img.alt = ''; img.draggable = false; box.append(img); return box; }
    if (db.modes.foe[id]?.body) return h('span', 'portrait foe-face', icon('fear')); // its body lives in the creature library
    if (isCreature(id)) return portraitOf(pictures.creature, id, baseCard(db, id));
    const url = from === 'items' ? pictures.item(id) : pictures.shape(id), box = h('span', 'portrait'), color = (M.item[id] || M.kind[id])?.color || '#8a7aa0';
    box.style.setProperty('--dom', color);
    if (url) { const img = h('img'); img.src = url; img.alt = ''; img.draggable = false; box.append(img); }
    return box;
  }
  const picksOf = (def) => (chosen[def.id] ||= def.picks.map((p) => p.start.slice())).map((ids, i) => { const ok = choices(db, def.picks[i]); ids = ids.filter((id) => ok.includes(id)); return ids; });

  function option(def, i, id, ids) {
    const pick = def.picks[i], known = isCreature(id) ? baseCard(db, id) : null, thing = M.item[id] || M.kind[id], n = ids.filter((x) => x === id).length;
    const marks = known ? known.hitStatuses : thing?.status ? [thing.status] : [];
    const t = h('button', `tile ${n ? 'chosen' : ''}`, picture(id, pick.from), h('span', 'tile-words', h('b', '', known ? known.name : thing.name), h('span', '', known ? known.move?.name || '' : thing.does)), n && pick.repeat ? h('span', 'tile-count', ids.map((x, k) => (x === id ? k + 1 : '')).filter(Boolean).join(', ')) : null, h('span', 'tile-marks', marks.map((s) => badge(db, s, { size: 20 }))));
    t.type = 'button'; t.dataset.pick = id;
    t.addEventListener('click', () => {
      let next = ids.slice();
      if (pick.count === 1) next = [id];
      else if (pick.repeat) next = next.length >= pick.count ? [id] : [...next, id];
      else next = n ? next.filter((x) => x !== id) : [...next, id].slice(-pick.count);
      chosen[def.id][i] = next; keep(); render();
    });
    return t;
  }

  function render() {
    const def = M.mode[at], picks = picksOf(def), ready = def.picks.every((p, i) => picks[i].length === p.count);
    const list = h('div', 'mode-list', M.list.map((m) => { const b = h('button', `mode-tab ${m.id === at ? 'on' : ''}`, h('span', 'faces', m.faces.map((f) => picture(f))), h('span', '', h('b', '', m.name), h('span', '', m.line))); b.type = 'button'; b.dataset.mode = m.id; b.addEventListener('click', () => { at = m.id; keep(); render(); }); return b; }));
    const body = def.picks.flatMap((p, i) => [h('h4', '', p.title, h('em', '', p.sub ? `${p.sub}${picks[i].length < p.count ? `. ${p.count - picks[i].length} more` : ''}` : '')), h('div', `tiles ${p.from}`, choices(db, p).map((id) => option(def, i, id, picks[i])))]);
    const go = button('Play', () => start(), 'main'); go.disabled = !ready; go.dataset.play = '';
    const day = button([icon('sun'), 'Day'], () => { time = 'day'; keep(); render(); }, time === 'day' ? 'on' : ''), night = button([icon('moon'), 'Night'], () => { time = 'night'; keep(); render(); }, time === 'night' ? 'on' : '');
    const side = h('div', 'side mode-side', h('h3', '', def.name), h('ul', 'teaches', def.teaches.map((x) => h('li', '', x))), h('div', 'keys', KEYS[def.id].map(([k, what]) => h('div', '', h('kbd', '', k), what))), h('div', 'mode-go', h('div', 'row times', day, night), go, playing ? button('Go home', () => { over.hidden = true; onHome(); }, 'quiet') : null));
    const s = sheet('Test area', playing ? 'The fight waits. Close this to go on.' : 'The other ways to fight. Your home stays as it is.', hide, 'wide');
    s.body.classList.add('three', 'modes-body');
    s.body.append(scroller('modes', 'mode-scroll', list), scroller('picks', 'mode-picks', body), side);
    swap(over, s.el);
  }
  const start = () => { over.hidden = true; onStart(at, { picks: picksOf(M.mode[at]).map((x) => x.slice()), time }); };
  const hide = () => { if (over.dataset.result) onHome(); over.hidden = true; delete over.dataset.result; };
  addEventListener('keydown', (e) => { if (e.code === 'Escape' && !over.hidden) hide(); });

  return {
    get open() { return !over.hidden; },
    picture,
    /** `during`: opened in the middle of a fight, which waits. Closing the menu goes on with it. */
    show(during = false) { playing = during; delete over.dataset.result; over.hidden = false; render(); },
    hide() { over.hidden = true; delete over.dataset.result; },
    /** Start again with the same picks. */
    again: start,
    /** How it went. */
    result(mode) {
      const won = mode.state === 'won', F = mode.field, m = Math.floor(mode.time / 60), s = String(Math.floor(mode.time % 60)).padStart(2, '0');
      const facts = [['Time', `${m}:${s}`], [mode.goal.what === 'nests' ? 'Nests broken' : 'Waves beaten', `${mode.goal.done} of ${mode.goal.all}`]];
      if (F) facts.push(['Foes felled', F.felled], ['Reactions', F.react]);
      if (mode.id === 'swarm') facts.push(['Small ones lost', F.lost], ['Kinds in the sack', mode.sack.pockets.length]);
      if (mode.id === 'line') facts.push(['Loops closed', mode.line.loops], ['Most in one loop', mode.line.best]);
      if (mode.id === 'friend') facts.push(['Grown', mode.growth.size], ['Friends', mode.growth.many]);
      if (mode.rounds) facts.push(['Rounds', mode.rounds.round]);
      over.dataset.result = '1'; over.hidden = false;
      swap(over, h('section', 'sheet result', h('header', 'sheet-head', h('h2', '', won ? 'You did it' : 'You fell'), h('p', '', mode.def.name)), h('dl', 'facts', facts.map(([k, x]) => h('div', '', h('dt', '', k), h('dd', '', String(x))))),
        h('div', 'row', button('Play again', () => { over.hidden = true; delete over.dataset.result; start(); }, 'main', { again: '' }), button('Change something', () => this.show(true)), button('Go home', hide, 'quiet'))));
    },
  };
}
