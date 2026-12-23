// The panels of home (src/core/trip/camp.js): the gate, the stables, the changing stones, the
// workbench, the hearth and the cottage. Also what a trip brought, and the pause out in the wild.

import * as C from '../core/trip/camp.js';
import { friendDef } from '../core/trip/friends.js';
import { reactionTier } from '../core/journal.js';
import { FUND_COLORS } from '../core/vec.js';
import { h, button, materialPicture, sheet, swap, scroller, baseCard } from './parts.js';
import { icon, badge } from './icons.js';
import { landscape } from './landscape.js';

const PATH = { grow: ['grow', 'Grows bigger with every level'], split: ['multiply', 'One more of them with every level'] };

/** @param ctx { db, pictures, getCamp(), getJournal(), onChange(), onGo(time), onJournal(), onReset(), onGiveUp() } */
export function createCampView(parent, ctx) {
  const { db, pictures } = ctx, T = db.trip;
  const root = h('div', 'over'), welcome = h('div', 'welcome');
  root.id = 'home'; welcome.id = 'home-welcome'; root.hidden = welcome.hidden = true; parent.append(root, welcome);
  let current = null, last = null, erase = false, parting = null, message = '', timer = 0, picked = null;

  const camp = () => ctx.getCamp(), changed = () => { ctx.onChange(); render(); };
  const close = () => { if (root.hidden) return; root.hidden = true; current = null; ctx.onClose?.(); };
  root.addEventListener('mousedown', (e) => { if (e.target === root) close(); });
  document.addEventListener('keydown', (e) => { if (e.code === 'Escape' && !root.hidden) close(); });

  // ---- Pieces -----------------------------------------------------------------------------------
  /** A creature's picture, in the form it has. */
  function face(species, form = null) {
    const color = FUND_COLORS[baseCard(db, species).dominant], url = pictures.creature(species, color, form), box = h('span', 'portrait');
    box.style.setProperty('--dom', color); if (url) { const img = h('img'); img.src = url; img.alt = ''; img.draggable = false; box.append(img); }
    return box;
  }
  function itemPic(id) { const url = pictures.item(id), box = h('span', 'portrait'); box.style.setProperty('--dom', db.modes.item[id].color); if (url) { const img = h('img'); img.src = url; img.alt = ''; img.draggable = false; box.append(img); } return box; }
  const tile = (cls, pic, name, sub, ...more) => { const t = h('button', `tile ${cls}`, pic, h('span', 'tile-words', h('b', '', name), sub ? h('span', '', sub) : null), ...more); t.type = 'button'; return t; };
  function animalTile(a, { chosen = false, sub = null } = {}) {
    const def = friendDef(db, a.species, a.form);
    const t = tile(chosen ? 'chosen' : '', face(a.species, a.form), def.name, sub ?? (a.tired ? 'Tired' : `Best level ${a.best}`), h('span', 'tile-marks', def.status ? badge(db, def.status, { size: 20 }) : null, def.smash ? badge(db, 'smash', { size: 20 }) : null));
    t.dataset.animal = a.id; if (a.tired) t.classList.add('weary');
    return t;
  }
  /** What something costs, with what is in the stores. */
  const cost = (needs) => h('div', 'cost-row', Object.entries(needs || {}).map(([id, n]) => { const have = camp().stores[id] || 0, e = h('span', `need ${have >= n ? 'have' : 'short'}`, materialPicture(pictures, id), `${Math.min(have, n)}/${n}`); e.title = db.materials[id].name; return e; }));
  const stores = () => { const list = Object.entries(camp().stores).filter(([, n]) => n > 0); return h('div', 'stores', list.length ? list.map(([id, n]) => { const e = h('span', 'need have', materialPicture(pictures, id), String(n)); e.title = db.materials[id].name; return e; }) : h('span', 'empty', 'Nothing in the stores yet.')); };
  const row2 = (def) => h('p', 'path', icon(PATH[def.path][0]), def.per > 1 ? 'Two more of them with every level' : PATH[def.path][1]);

  // ---- The gate: who comes, what you carry, and when ------------------------------------------------
  function gate() {
    const c = camp(), most = C.power(c), slots = C.sackSlots(db, c), used = C.places(db, c.packed), s = sheet('Set out', 'Break nests, free who they hold, and get home. If you fall, everything in the sack is lost.', close, 'wide');
    const who = scroller('who', 'tiles', C.residents(c).sort((a, b) => c.party.includes(b.id) - c.party.includes(a.id)).map((a) => { const t = animalTile(a, { chosen: c.party.includes(a.id) }); t.addEventListener('click', () => { if (C.togglePlace(c, a.id) === 'last') message = 'Somebody has to come along.'; changed(); }); return t; }));
    const staffs = h('div', 'tiles staffs', T.staffs.filter((x) => c.staffs[x.id]).map((x) => { const t = tile(c.staff === x.id ? 'chosen' : '', itemPic(x.id), db.modes.item[x.id].name, `Leads ${C.power(c, x.id)}`); t.dataset.staff = x.id; t.title = db.modes.item[x.id].does; t.addEventListener('click', () => { C.takeStaff(c, x.id); changed(); }); return t; }));
    const bag = h('div', 'bag-slots'); let left = slots;
    for (const [id, n] of Object.entries(c.packed)) for (let k = n; k > 0; k -= T.sack.stack) { const b = h('button', 'bag-slot', materialPicture(pictures, id), h('b', '', `×${Math.min(k, T.sack.stack)}`)); b.type = 'button'; b.title = `Take one ${db.materials[id].name} out`; b.addEventListener('click', () => { C.pack(db, c, id, -1); changed(); }); bag.append(b); left -= 1; }
    for (let i = 0; i < left; i++) bag.append(h('span', 'bag-slot'));
    const things = h('div', 'cost-row', T.throws.filter((t) => (c.stores[t.id] || 0) > (c.packed[t.id] || 0)).map((t) => { const b = h('button', 'need pick', materialPicture(pictures, t.id), `${c.stores[t.id] - (c.packed[t.id] || 0)}`); b.type = 'button'; b.dataset.pack = t.id; b.title = `${db.materials[t.id].name}: ${t.does}`; b.addEventListener('click', () => { if (!C.pack(db, c, t.id, 1)) message = 'The sack is full. Leave room for what you find.'; changed(); }); return b; }));
    const way = (time, name) => { const b = button([landscape(time), h('span', 'way-words', h('b', '', icon(time === 'day' ? 'sun' : 'moon'), name), h('span', '', time === 'day' ? 'Danger grows slowly' : 'More heartstones, more danger'))], () => ctx.onGo(time), `way ${time}`); b.id = `go-${time}`; return b; };
    s.body.classList.add('set-out');
    const off = C.guests(c); if (off.length) s.el.append(h('div', 'say warn', `No room at home for ${off.map((x) => friendDef(db, x.species, x.form).name).join(' and ')}. If you go now, ${off.length > 1 ? 'they leave' : 'it leaves'}.`));
    s.body.append(h('div', 'side', h('h4', '', `Who comes along: ${c.party.length} of ${most}`), who),
      h('div', 'side', h('h4', '', 'You carry'), staffs, h('h4', '', `In the sack: ${used} of ${slots}`), bag, h('h4', '', 'From the stores, to throw'), things.childNodes.length ? things : h('p', 'empty', 'Nothing to throw yet. What you find out there can be thrown, or brought home.')),
      h('div', 'side ways-up', way('day', 'By day'), way('night', 'By night')));
    return s.el;
  }

  // ---- Stables and stones ---------------------------------------------------------------------------
  function about(a) {
    const c = camp(), def = friendDef(db, a.species, a.form), out = c.party.includes(a.id);
    return [h('div', 'about', face(a.species, a.form), h('div', '', h('h3', '', def.name), a.form ? h('span', 'was', `Was ${db.species[a.species].name}`) : null, h('p', '', def.does), row2(def), h('p', 'path', icon('stun'), `Best level so far: ${a.best}`), a.tired ? h('p', 'path weary', icon('moon'), 'Tired. One trip at home, and it is rested.') : null, a.guest ? h('p', 'path weary', icon('home'), 'No room for it yet. It leaves when you next set out.') : null)),
      h('div', 'row', a.guest ? null : button(out ? 'Leave it home' : 'Take it along', () => { if (C.togglePlace(c, a.id) === 'last') message = 'Somebody has to come along.'; changed(); }, out ? '' : 'main', { take: a.id }),
        a.guest || C.residents(c).length > 1 ? (parting === a.id ? [h('span', '', 'For good?'), button('Say goodbye', () => { parting = null; C.letGo(db, c, a.id); picked = null; changed(); }, 'danger', { goodbye: '' }), button('Keep it', () => { parting = null; render(); })] : button('Let it go', () => { parting = a.id; render(); }, 'quiet', { letgo: '' })) : null)];
  }
  function formsFor(a, buy) {
    const c = camp();
    if (a.form) return h('p', 'hint', 'It has its form for good. Another one of its kind could take the other.');
    return h('div', 'forms', C.formsOf(db, a.species).map((f) => {
      const no = C.whyNotEvolve(db, c, a.id, f.id), def = friendDef(db, a.species, f.id), had = c.seen.includes(f.id);
      const go = button(no === 'level' ? `Needs level ${f.level} on a trip` : 'Change it', () => { if (C.evolveTo(db, c, a.id, f.id)) { ctx.onEvolve?.(a); changed(); } }, no ? '' : 'main', { form: f.id }); go.disabled = !!no;
      return h('div', `form-card ${had ? 'had' : ''}`, face(a.species, f.id), h('div', '', h('b', '', f.name), h('p', '', f.line), row2(def), buy ? cost(f.needs) : null, buy ? go : null));
    }));
  }
  function stables() {
    const c = camp(), a = C.animalOf(c, picked) || c.animals[0], most = C.rooms(db, c), next = C.roomCost(db, c), s = sheet('The stables', `Room for ${most}. ${C.residents(c).length} live here.`, close, 'wide');
    const more = next ? button(`Room for ${most + T.stables.more}`, () => { if (C.widenStables(db, c)) changed(); }, C.has(c, next) ? 'main' : '', { room: '' }) : h('span', 'sewn', 'As big as they get'); if (next && !C.has(c, next)) more.disabled = true;
    const list = scroller('stalls', 'tiles', c.animals.map((x) => { const t = animalTile(x, { chosen: x === a, sub: x.guest ? 'No room yet' : c.party.includes(x.id) ? 'Comes along' : null }); if (x.guest) t.classList.add('guest'); t.addEventListener('click', () => { picked = x.id; parting = null; render(); }); return t; }).concat(Array.from({ length: Math.max(0, most - C.residents(c).length) }, () => h('span', 'tile room'))));
    const missing = T.friends.length - new Set(c.animals.map((x) => x.species)).size;
    s.body.classList.add('two-wide');
    s.body.append(h('div', 'side', h('div', 'room-row', h('div', '', h('b', '', 'Build more stalls'), next ? cost(next) : null), more), list, missing ? h('p', 'hint', `${missing} kinds are still out there.`) : null), scroller('about', 'side about-side', ...about(a), h('h4', '', a.form ? 'Its form' : 'What it could become'), formsFor(a, false), a.form ? null : button('To the changing stones', () => { current = { kind: 'stones' }; render(); }, 'quiet')));
    return s.el;
  }
  function stones() {
    const c = camp(), open = C.residents(c).filter((x) => !x.form), a = open.find((x) => x.id === picked) || open.find((x) => C.formsOf(db, x.species).some((f) => !C.whyNotEvolve(db, c, x.id, f.id))) || open[0], s = sheet('Changing stones', 'A creature takes a new form here, for good.', close, 'wide');
    s.body.classList.add('two-wide');
    s.body.append(h('div', 'side', scroller('open', 'tiles', open.map((x) => { const t = animalTile(x, { chosen: x === a }); t.addEventListener('click', () => { picked = x.id; render(); }); return t; })), open.length ? null : h('p', 'empty', 'Everyone here has a form already. Free more of them in the wild.'), h('h4', '', 'In the stores'), stores()),
      scroller('forms', 'side about-side', a ? h('h4', '', `${friendDef(db, a.species, a.form).name} could become`) : null, a ? formsFor(a, true) : null));
    return s.el;
  }

  // ---- The workbench ----------------------------------------------------------------------------------
  function bench() {
    const c = camp(), s = sheet('Workbench', 'A stronger staff leads one more friend.', close, 'wide');
    const cards = T.staffs.map((x) => {
      const it = db.modes.item[x.id], now = C.power(c, x.id), price = now ? C.strengthenCost(db, c, x.id) : x.needs;
      const go = price ? button(now ? `Make it lead ${now + 1}` : 'Make it', () => { if (now ? C.strengthen(db, c, x.id) : C.makeStaff(db, c, x.id)) changed(); }, C.has(c, price) ? 'main' : '', { staff: x.id }) : h('span', 'sewn', 'As strong as it gets'); if (price && !C.has(c, price)) go.disabled = true;
      return h('div', `staff-card ${now ? '' : 'not'} ${c.staff === x.id ? 'carried' : ''}`, itemPic(x.id), h('div', '', h('b', '', it.name, it.status ? badge(db, it.status, { size: 20 }) : null), h('p', '', it.does), h('div', 'leads', h('span', '', 'Leads'), Array.from({ length: x.most }, (_, i) => h('i', i < now ? 'on' : ''))), price ? cost(price) : null, h('div', 'row', go, now && c.staff !== x.id ? button('Carry it', () => { C.takeStaff(c, x.id); changed(); }) : now ? h('span', 'sewn', 'You carry it') : null)));
    });
    const next = C.sackCost(db, c), wide = next ? button('Make it wider', () => { if (C.widenSack(db, c)) changed(); }, C.has(c, next) ? 'main' : '', { sack: '' }) : h('span', 'sewn', 'As wide as it gets'); if (next && !C.has(c, next)) wide.disabled = true;
    s.body.append(scroller('bench', 'bench-list', h('div', 'stores-line', h('b', '', 'In the stores'), stores()), h('div', 'staff-cards', cards), h('div', 'staff-card', h('span', 'portrait big-icon', icon('sack')), h('div', '', h('b', '', 'The sack'), h('p', '', `${C.sackSlots(db, c)} places. A rescued creature needs ${T.sack.creature}.${next ? ` Next: ${C.sackSlots(db, c) + T.sack.more}.` : ''}`), next ? cost(next) : null, h('div', 'row', wide)))));
    return s.el;
  }

  // ---- The hearth ----------------------------------------------------------------------------------------
  function hearth() {
    const c = camp(), next = C.hearthNext(db, c), s = sheet('The hearth', 'Everything home gives you comes from this fire. It burns what only the wild has.', close, 'medium');
    const go = next ? button('Feed the fire', () => { const l = C.feedHearth(db, c); if (l) { message = l.gives; changed(); } }, C.has(c, next.needs) ? 'main' : '', { hearth: '' }) : null; if (go && !C.has(c, next.needs)) go.disabled = true;
    s.body.append(h('div', 'hearth-list', T.hearth.filter((l) => l.level > 1).map((l) => h('div', `hearth-step ${l.level <= c.hearth ? 'on' : l === next ? 'next' : ''}`, h('span', 'flame', icon('burning')), h('div', '', h('b', '', l.gives), l.level > c.hearth ? cost(l.needs) : null), l === next ? go : null))), stores());
    return s.el;
  }

  // ---- The cottage -----------------------------------------------------------------------------------------
  function report() {
    if (!last) return h('div', 'report', h('h3', '', 'Home'), h('p', '', 'What your next trip brings will be listed here.'));
    const safe = last.outcome === 'home', list = safe ? haul(last) : null;
    return h('div', `report ${safe ? 'safe' : 'lost'}`, h('h3', '', safe ? 'Home safe' : 'You fell'), h('p', '', safe ? (list.length ? 'The last trip brought this.' : 'The sack was empty.') : 'The sack was lost.'), list?.length ? h('div', 'tiles minis', list) : null);
  }
  const haul = (r) => [...(r.newcomers || []).map((n) => { const t = tile('mini', face(n.species), db.species[n.species].name, n.guest ? 'No room yet' : null, n.first ? h('span', 'tile-count', 'New') : null); return t; }), ...Object.entries(r.bag.things).map(([id, n]) => tile('mini stuff', materialPicture(pictures, id), db.materials[id].name, null, h('span', 'tile-count', `×${n}`)))];
  function cottage() {
    const c = camp(), J = ctx.getJournal(), s = sheet('The cottage', c.trips ? `${c.trips} trip${c.trips === 1 ? '' : 's'} so far.` : 'No trips yet. The gate is at the far end of the yard.', close, 'medium');
    const journal = button([icon('book'), 'Open the journal', h('kbd', '', 'J')], () => ctx.onJournal(), 'main'); journal.id = 'home-journal';
    const known = db.reactions.filter((r) => reactionTier(db, J, r.id) !== 'unknown').length, kinds = T.friends.filter((f) => c.seen.includes(f.id)).length, forms = T.forms.filter((f) => c.seen.includes(f.id)).length;
    const facts = h('dl', 'facts', [['Kinds found', `${kinds} of ${T.friends.length}`], ['Forms', `${forms} of ${T.forms.length}`], ['Reactions seen', `${known} of ${db.reactions.length}`], ['Hearth', `${c.hearth} of ${T.hearth.length}`]].map(([k, v]) => h('div', '', h('dt', '', k), h('dd', '', v))));
    const reset = erase ? h('div', 'row ask', h('span', '', 'Erase the stables, the stores and the journal?'), button('Erase everything', () => { erase = false; last = null; ctx.onReset(); }, 'danger'), button('Keep it', () => { erase = false; render(); })) : h('div', 'row', button('Start over', () => { erase = true; render(); }, 'quiet'));
    s.body.classList.add('two', 'even'); s.body.append(h('div', 'side', report(), journal), h('div', 'side', facts, reset));
    return s.el;
  }

  // ---- After a trip, and in the middle of one ----------------------------------------------------------------
  function result() {
    const r = last, safe = r.outcome === 'home', c = camp(), list = safe ? haul(r) : [...r.bag.creatures.map((id) => tile('mini gone', face(id), db.species[id].name)), ...Object.entries(r.bag.things).map(([id, n]) => tile('mini stuff gone', materialPicture(pictures, id), db.materials[id].name, null, h('span', 'tile-count', `×${n}`)))];
    const m = Math.floor(r.seconds / 60), sec = String(Math.floor(r.seconds % 60)).padStart(2, '0'), todo = C.ideas(db, c), can = [];
    if (todo.bench.length) can.push(['bench', 'Workbench', todo.bench.some((x) => x !== 'sack') ? 'A staff can be made stronger' : 'The sack can be made wider']);
    if (todo.stables.length) can.push(['stables', 'The stables', C.guests(c).length ? 'Somebody has no room yet' : 'There is enough for more stalls']);
    if (todo.stones.length) can.push(['stones', 'Changing stones', `${friendDef(db, C.animalOf(c, todo.stones[0]).species).name} can change its form`]);
    if (todo.hearth.length) can.push(['hearth', 'The hearth', 'There is enough to feed the fire']);
    const back = r.levels.map((l) => ({ a: C.animalOf(c, l.animal), level: l.level })).filter((x) => x.a);
    const s = h('section', 'sheet trip-result', h('header', 'sheet-head', h('h2', '', safe ? 'Home safe' : 'You fell'), h('p', '', safe ? (r.way === 'ring' ? 'The old ring brought you home.' : 'Through the gate, with everything in the sack.') : 'The tiny ones carried you home. The sack is gone.')),
      h('div', 'result-cols', h('div', '', h('h4', '', safe ? 'You brought home' : 'Lost with the sack'), list.length ? h('div', 'tiles minis', list) : h('p', 'empty', 'Nothing this time.')),
        h('div', '', h('h4', '', 'Your friends'), h('div', 'tiles minis', back.map(({ a, level }) => tile('mini', face(a.species, a.form), friendDef(db, a.species, a.form).name, a.tired ? 'Tired' : null, h('span', 'tile-count', String(level))))), h('p', 'hint', `${m}:${sec} out there. ${r.nests} nest${r.nests === 1 ? '' : 's'} broken, ${r.reactions} reactions.`))),
      can.length ? h('div', 'todo', can.map(([kind, name, what]) => button([h('b', '', name), h('span', '', what)], () => { current = { kind }; render(); }, '', { todo: kind }))) : null,
      h('div', 'row', button('To the yard', close, 'main', { done: '' })));
    return s;
  }
  function pause() {
    const s = sheet('Out in the wild', 'The world waits.', close, 'small'), keys = [['Click or F', 'strike what is near, or what you look at'], ['Q', 'hold to aim, let go to throw what is chosen in the sack'], ['Wheel', 'choose in the sack'], ['1 to 5', 'commands. Or hold the right button'], ['E', 'pick up, free a creature, wake the ring'], ['Food', 'heals first, then counts towards a level'], ['X', 'drop what is chosen, or let it out'], ['Shift', 'sprint'], ['J', 'journal']];
    const ask = erase ? h('div', 'row ask', h('span', '', 'Give up? The sack is lost, as in a fall.'), button('Give up', () => { erase = false; close(); ctx.onGiveUp(); }, 'danger'), button('Stay', () => { erase = false; render(); })) : h('div', 'row', button('Go on', close, 'main'), button('Give up', () => { erase = true; render(); }, 'quiet'));
    s.body.append(h('div', 'keys', keys.map(([k, what]) => h('div', '', h('kbd', '', k), what))), ask);
    return s.el;
  }

  const PANELS = { gate, stables, stones, bench, hearth, cottage, result, pause };
  function render() {
    if (!current) return;
    const el = PANELS[current.kind]();
    if (message) { const note = h('div', 'say', message); note.id = 'home-flash'; el.append(note); message = ''; }
    swap(root, el);
  }

  return {
    get open() { return !root.hidden; },
    get kind() { return current?.kind ?? null; },
    /** Open a panel: gate, stables (with an animal), stones, bench, hearth, cottage or pause. */
    show(kind, animal = null) { current = { kind }; if (animal != null) picked = animal; erase = false; welcome.hidden = true; root.hidden = false; render(); },
    hide: close, render,
    result(summary) { last = summary; this.show('result'); },
    /** The first thing a new player reads. */
    welcome() {
      welcome.replaceChildren(h('div', 'report', h('h3', '', camp().trips ? 'Home' : 'Welcome home'), h('p', '', camp().trips ? 'The gate is at the far end of the yard.' : 'You have one tiny friend. More of them are held in the wild. Walk to the gate and go and get them.')));
      welcome.hidden = false; welcome.onclick = () => { welcome.hidden = true; }; clearTimeout(timer); timer = setTimeout(() => { welcome.hidden = true; }, 9000);
    },
    hideWelcome() { welcome.hidden = true; },
  };
}
