// The panels of home (src/core/trip/camp.js): the gate, the stables, the changing stones, the
// workbench, the hearth, the cottage, and the land around it (homeland.js). Also what a trip brought, and the pause
// out in the wild. The stones, the pack and choosing a card are in mountainView.js.

import * as C from '../core/trip/camp.js';
import * as H from '../core/trip/homeland.js';
import { friendDef } from '../core/trip/friends.js';
import { staffAt, staffName } from '../core/trip/abilities.js';
import { reactionTier } from '../core/journal.js';
import { FUND_COLORS } from '../core/vec.js';
import { h, button, materialPicture, sheet as panel, swap, keepFocus, scroller, baseCard } from './parts.js';
import { icon, badge } from './icons.js';
import { soundRow } from './soundView.js';
import { landscape } from './landscape.js';
import { createMapView } from './mapView.js';
import { createMountainView } from './mountainView.js';
import { createBrewView } from './brewView.js';
import { createRobotView } from './robotView.js';
import { createPartyView } from './partyView.js';
import * as M from '../core/trip/mountain.js';
import { takes } from '../core/trip/treasures.js';

const PATH = { grow: ['grow', 'Grows bigger with every level'], split: ['multiply', 'One more of them with every level'] };

/** @param ctx { db, pictures, getCamp(), getJournal(), onChange(), onGo(time), onJournal(), onReset(), onGiveUp(), onBuilt(at, size), onCarry(kind), robot (robotView.js), party (net/party.js), getTrip(), getPlayer(), onFlag(at) } */
export function createCampView(parent, ctx) {
  const { db, pictures } = ctx, T = db.trip;
  const root = h('div', 'over'), welcome = h('div', 'welcome');
  root.id = 'home'; welcome.id = 'home-welcome'; root.hidden = welcome.hidden = true; parent.append(root, welcome);
  let current = null, last = null, erase = false, message = '', glad = false, timer = 0, picked = null, spot = null;

  const camp = () => ctx.getCamp(), changed = () => { ctx.onChange(); render(); };
  const close = () => { if (root.hidden) return; root.hidden = true; current = null; ctx.onClose?.(); };
  /** Leave a panel: to the one that sent the player here (what to do next), or out. */
  const back = () => { if (!current?.from) { close(); return; } current = { kind: current.from }; erase = false; spot = null; render(); };
  const go = (kind, id = null) => { const from = ['result', 'cottage', ...(kind === 'robot' ? ['pause', 'gate'] : []), ...(['treasures', 'starts', 'party'].includes(kind) ? ['gate'] : [])].includes(current?.kind) ? current.kind : null; current = { kind, any: true, from }; spot = null; if (id != null) picked = id; render(); };
  const sheet = (title, sub, cls, more = {}) => panel(title, sub, back, cls, { out: current?.from ? 'Back' : 'Close', ...more });
  /** Say something for a moment at the bottom of the panel: good news in green, a no in red. */
  const tell = (text, good = true) => { message = text; glad = good; };
  root.addEventListener('mousedown', (e) => { if (e.target === root) close(); });
  document.addEventListener('keydown', (e) => {
    if (root.hidden) return;
    const kind = current?.kind, stop = () => { e.preventDefault(); e.stopPropagation(); }; // or the game takes the key once the panel is gone
    if (kind === 'choose' && /^(Digit|Numpad)[1-9]$/.test(e.code)) { stop(); evo.take(Number(e.code.at(-1)) - 1); }
    else if (e.code === 'Escape') back();
    else if ((e.code === 'KeyT' && kind === 'choose') || (e.code === 'KeyM' && kind === 'pause') || (e.code === 'Tab' && kind === 'map') || (e.code === 'KeyY' && kind === 'mix')) { stop(); close(); }
    else keepFocus(root, e);
  });

  // ---- Pieces -----------------------------------------------------------------------------------
  /** A creature's picture, in the form it has. */
  function face(species, form = null) {
    const color = FUND_COLORS[baseCard(db, species).dominant], url = pictures.creature(species, color, form), box = h('span', 'portrait');
    box.style.setProperty('--dom', color); if (url) { const img = h('img'); img.src = url; img.alt = ''; img.draggable = false; box.append(img); }
    return box;
  }
  function itemPic(id) { const url = pictures.item(id), box = h('span', 'portrait'); box.style.setProperty('--dom', db.modes.item[id].color); if (url) { const img = h('img'); img.src = url; img.alt = ''; img.draggable = false; box.append(img); } return box; }
  const X = db.treasures;
  function gem(id, cls = '') { const url = pictures.treasure(id), box = h('span', `portrait gem ${cls}`); box.style.setProperty('--dom', X.treasure[id].color); if (url) { const img = h('img'); img.src = url; img.alt = ''; img.draggable = false; box.append(img); } return box; }
  const tile = (cls, pic, name, sub, ...more) => { const t = h('button', `tile ${cls}`, pic, h('span', 'tile-words', h('b', '', name), sub ? h('span', '', sub) : null), ...more); t.type = 'button'; return t; };
  function animalTile(a, { chosen = false, sub = null, plain = false } = {}) {
    const form = plain ? null : C.formOf(db, a), def = friendDef(db, a.species, form);
    const t = tile(chosen ? 'chosen' : '', face(a.species, form), def.name, sub ?? (a.guest ? (a.spent ? 'Needs a stall' : 'One trip only') : db.builds.role[db.builds.creature[a.species].role].name), h('span', 'tile-marks', def.status ? badge(db, def.status, { size: 20 }) : null, def.smash ? badge(db, 'smash', { size: 20 }) : null));
    t.dataset.animal = a.id; if (a.guest) t.classList.add('guest'); if (!C.canGo(a)) t.classList.add('weary');
    return t;
  }
  /** What something costs, with what is in the stores. */
  const cost = (needs) => h('div', 'cost-row', Object.entries(needs || {}).map(([id, n]) => { const have = camp().stores[id] || 0, e = h('span', `need ${have >= n ? 'have' : 'short'}`, materialPicture(pictures, id), `${Math.min(have, n)}/${n}`); e.title = `${db.materials[id].name}: ${have} in the stores`; return e; }));
  /** The stores: every find in the same place of every menu that takes some, those that ran out as well. */
  function stores() {
    const c = camp(), ids = [...new Set(['heartstone', ...T.throws.map((t) => t.id), ...Object.keys(c.stores)])].filter((id) => !db.materials[id].brew); // what is mixed shows at the station and at the gate
    const el = h('div', 'stores', ids.map((id) => { const n = c.stores[id] || 0, e = h('span', `need ${n ? '' : 'out'}`, materialPicture(pictures, id), String(n)); e.title = db.materials[id].name; return e; })); el.setAttribute('aria-label', 'In the stores'); return el;
  }
  /** A button that takes something from the stores. Gold when there is enough; full gold for the one a panel is about. */
  function buy(label, needs, act, data, { main = false, said = null } = {}) {
    const able = C.has(camp(), needs), b = button(label, () => { const words = said; if (act()) { if (words) tell(words); changed(); } }, able ? (main ? 'main' : 'can') : '', data);
    b.disabled = !able; if (!able) b.title = 'Not enough in the stores yet'; return b;
  }
  const done = (text) => h('span', 'sewn', icon('check'), text);
  /** One thing a creature or a staff can do. `when` says when it learns it, if it has not yet. */
  const skill = (a, when = null, tag = null) => h('div', `skill ${when ? 'later' : ''}`, icon(a.icon), h('div', '', h('b', '', a.name, when || tag ? h('i', '', when || tag) : null), h('span', '', a.line)));
  const roleTag = (species) => { const d = db.builds.creature[species], r = db.builds.role[d.role]; return h('span', `role ${r.id}`, icon(r.icon), r.name); };
  const dots = (n, most) => h('span', 'leads', Array.from({ length: most }, (_, i) => h('i', i < n ? 'on' : '')));
  const row2 = (def) => h('p', 'path', icon(PATH[def.path][0]), def.per > 1 ? 'Two more of them with every level' : PATH[def.path][1]);

  // ---- The gate: who comes, what you carry, and when ------------------------------------------------
  const step = (n, title, note, ...kids) => scroller(`step${n}`, 'step-well', h('header', '', h('span', 'num', String(n)), h('h3', '', title), note ? h('div', 'aside', note) : null), ...kids);
  function gate() {
    const c = camp(), most = C.leads(db, c), slots = C.sackSlots(db, c), used = C.places(db, c.packed), able = c.animals.filter(C.canGo).length, s = sheet('Set out', 'Break nests, free who they hold, and get home. If you fall, the sack is lost.', 'wide fit', { mark: 'gate' });
    const tiles = c.animals.slice().sort((a, b) => c.party.includes(b.id) - c.party.includes(a.id) || C.canGo(b) - C.canGo(a)).map((a) => { const on = c.party.includes(a.id), t = animalTile(a, { chosen: on, plain: true }); t.disabled = !C.canGo(a); t.setAttribute('aria-pressed', on); if (on) t.append(h('span', 'tick', icon('check'))); t.addEventListener('click', () => { if (C.togglePlace(db, c, a.id) === 'last') tell('Somebody has to come along.', false); changed(); }); return t; });
    for (let i = able; i < most; i++) tiles.push(h('span', 'tile room', 'Room for one more'));
    const hint = c.animals.length < 2 ? 'More friends are held in the wild. Break a nest to free one.' : null;
    const staffs = h('div', 'staff-picks', staffKinds.map((K) => ({ K, x: T.staffOf[C.pathOf(db, c, K.id)] })).filter(({ x }) => c.staffs[x.id]).map(({ K, x }) => { const on = c.staff === x.id, b = h('button', `pick-row ${on ? 'on' : ''}`, itemPic(x.id), h('span', '', h('b', '', K.name), C.staffLevel(c, x.id) > 1 ? h('em', 'path-name', db.builds.staff[x.id].path.name) : null, C.leads(db, c, x.id) > 1 ? `Leads ${C.leads(db, c, x.id)} friends` : null, h('em', 'gift', staffAt(db, x.id, C.staffLevel(c, x.id)).abilities.filter((q) => q.kind).map((q) => h('span', '', icon(q.icon), q.name))))); b.type = 'button'; b.dataset.staff = x.id; b.title = `${db.builds.staff[x.id].line}. ${db.builds.staff[x.id].strike.does}. ${x.move.name}: ${x.move.line}`; b.setAttribute('aria-pressed', on); b.addEventListener('click', () => { C.takeStaff(db, c, x.id); changed(); }); return b; }), pathPicks(c.staff));
    const bag = h('div', 'bag-slots'); let left = slots;
    for (const [id, n] of Object.entries(c.packed)) for (let k = n; k > 0; k -= T.sack.stack) { const b = h('button', 'bag-slot', materialPicture(pictures, id), h('b', '', `×${Math.min(k, T.sack.stack)}`)); b.type = 'button'; b.dataset.unpack = `${id}/${k}`; b.title = `Take one ${db.materials[id].name} out`; b.addEventListener('click', () => { C.pack(db, c, id, -1); changed(); }); bag.append(b); left -= 1; }
    for (let i = 0; i < left; i++) bag.append(h('span', 'bag-slot'));
    const things = [...db.recipes.brews, ...T.throws].filter((t) => c.stores[t.id]).map((t) => { const n = c.stores[t.id] - (c.packed[t.id] || 0), b = h('button', 'pick-row', materialPicture(pictures, t.id), h('span', '', h('b', '', db.materials[t.id].name), t.does), h('b', 'much', String(n))); b.type = 'button'; b.dataset.pack = t.id; b.disabled = !n; b.title = 'Put one in the sack'; b.addEventListener('click', () => { if (!C.pack(db, c, t.id, 1)) tell('The sack is full. Leave room for what you find.', false); changed(); }); return b; });
    const way = (time, name, what) => { const b = button([landscape(time), h('span', 'way-words', h('b', '', icon(time === 'day' ? 'sun' : 'moon'), name), h('span', '', what)), h('span', 'way-go', icon('arrow'))], () => ctx.onGo(time), `way ${time}`); b.id = `go-${time}`; return b; };
    s.body.classList.add('set-out'); s.el.querySelector('.shut').before(button([icon('party'), ctx.party.state === 'on' ? `Party of ${ctx.party.members.length}` : 'Play together'], () => go('party'), ctx.party.state === 'on' ? 'on' : '', { toparty: '' }), button([icon('smash'), 'Training ground'], () => ctx.onTrain(), '', { train: '' }), robotButton());
    const along = h('div', 'along', c.treasures.length ? [...c.along.map((id) => { const b = button([gem(id), h('span', '', X.treasure[id].name)], () => go('treasures'), 'along-pick', { along: id }); b.title = `${X.treasure[id].does}. Click to change`; return b; }), ...(c.along.length < takes(db, c) ? [button([icon('treasure'), h('span', '', c.along.length < c.treasures.length ? 'Take a treasure' : 'Room for a treasure')], () => go('treasures'), 'along-pick none', { along: 'none' })] : [])] : null);
    const away = ctx.party.state === 'on' && !ctx.party.host, leads = C.leadList(db, c), now = C.leadNow(db, c), from = c.wild.from ? C.landOf(db, c).cell(...c.wild.from.split(',').map(Number)).at : C.landOf(db, c).first.at;
    const aims = h('div', 'leads-row', leads.map((l) => { const on = l.id === now?.id, b = h('button', `lead-card ${on ? 'on' : ''}`, l.treasure && l.kind === 'treasure' ? gem(l.treasure) : h('span', 'lead-mark', icon(l.icon)), h('span', 'lead-words', h('b', '', l.name), h('span', '', l.line), h('em', '', l.at ? h('i', '', `${Math.round(Math.hypot(l.at[0] - from[0], l.at[1] - from[1]) / 10) * 10} m`) : null, ...Object.entries(l.reward || {}).map(([id, n]) => h('i', '', `+${n}`, materialPicture(pictures, id))), l.kind === 'lair' && l.treasure ? h('i', '', icon('treasure'), 'and a treasure') : null))); b.type = 'button'; b.dataset.lead = l.id; b.setAttribute('aria-pressed', on); b.addEventListener('click', () => { C.chooseLead(db, c, l.id); changed(); }); return b; }));
    s.body.append(step(1, 'Who comes along', h('span', 'who-head', T.evolution ? evo.strip() : null, `${c.party.length} of ${most}`), h('div', `tiles ${tiles.length > 4 ? 'many' : ''} ${tiles.length > 8 ? 'crowd' : ''}`, tiles), hint ? h('p', 'hint', hint) : null, c.party.length === 1 ? partner(C.animalOf(c, c.party[0])) : null),
      step(2, 'What you carry', `${used} of ${slots} places in the sack`, staffs, along, bag, things.length ? h('div', 'thing-picks', things) : h('p', 'hint', 'Nothing to throw yet. What you find out there can be thrown, or brought home.')),
      step(3, away || ctx.party.trip ? 'Together' : 'What for, and when', together.note(), away || ctx.party.trip ? null : startGates(c), away || ctx.party.trip ? null : aims, ctx.party.trip ? h('div', 'ways', way(ctx.party.trip.time, 'Go to them', ctx.party.trip.time === 'day' ? 'They set out by day' : 'They set out by night')) : h('div', 'ways', way('day', 'Go by day', c.trips ? 'Danger grows slowly' : 'Danger grows slowly. Good for a first trip'), way('night', 'Go by night', 'More heartstones, more danger'))));
    return s.el;
  }
  /** Who comes along, in a few words: what it does and what it needs from the player. */
  const partner = (a) => { const d = db.builds.creature[a.species]; return h('div', 'partner', h('b', '', friendDef(db, a.species).name, roleTag(a.species)), h('p', '', d.line), h('p', 'needs', icon('paw'), d.needs)); };
  /** Which gate to step out of, once an old one has been woken. A start there has to be built first. */
  const gateName = (g) => `Old gate, ${Math.round(g.metres / 10) * 10} m ${g.way}`;
  const toBuild = (key) => { const c = camp(), g = C.startGates(db, c).find((x) => x.key === key), can = C.has(c, g.needs), b = button('Build a start here', () => { if (C.buildStart(db, c, key)) { tell('Your next trip starts there.'); changed(); } }, can ? 'main' : '', { buildStart: key }); b.disabled = !can; return h('div', 'build-start', cost(g.needs), b); };
  function starts() {
    const c = camp(), s = sheet('Starting gates', 'An old gate that is awake brings you home. Build a start there, and trips can begin at it. The farther out, the more there is to win, and to fear.', 'small', { mark: 'gate', aside: stores() }), list = C.startGates(db, c).slice(1);
    s.body.append(list.length ? scroller('starts', 'bench-list', h('div', 'staff-cards two', list.map((g) => { const on = c.wild.from === g.key, from = () => { C.startAt(c, g.key); changed(); }; return h('div', `staff-card start-card ${g.built ? 'carried' : 'not'}`, h('span', 'lead-mark', icon('gate')), h('div', '', h('b', '', gateName(g)), h('p', '', g.tier.name), h('div', 'card-foot', g.built ? h('div', 'row', on ? done('Your trips start here') : button('Start trips here', from, '', { startHere: g.key })) : toBuild(g.key)))); }))) : h('p', 'hint', 'None is awake yet. Old gates stand far out: find one, wake it, and hold your ground until it is open.'));
    return s.el;
  }
  function startGates(c) {
    const all = C.startGates(db, c), list = all.filter((g) => g.built), more = all.length > list.length; if (all.length < 2) return c.trips > 1 ? h('p', 'hint', 'Far out stand old gates, asleep. Wake one, and you can build a second place to start.') : null;
    return h('div', 'start-gates', h('span', '', 'Start at'), more ? button([icon('hammer'), 'Build a start'], () => go('starts'), 'chip', { starts: '' }) : null, list.map((g) => { const on = (c.wild.from || null) === g.key, b = h('button', `chip ${on ? 'on' : ''}`, icon(g.key ? 'gate' : 'home'), g.key ? gateName(g) : 'The gate at home'); b.type = 'button'; b.dataset.start = g.key || 'first'; b.setAttribute('aria-pressed', on); b.addEventListener('click', () => { C.startAt(c, g.key); changed(); }); return b; }));
  }

  // ---- Treasures ------------------------------------------------------------------------------------
  /** The shelf: what was found, what comes along, and in what kind of country the others are. */
  function treasures() {
    const c = camp(), most = takes(db, c), n = c.treasures.length, s = sheet('Treasures', n ? `${n} of ${X.treasures.length} found. ${most === 2 ? 'Two' : 'Three'} come along on a trip.` : 'None yet. Each lies in a golden chest somewhere in the wild.', 'wide', { mark: 'treasure', aside: h('span', 'aside-count', `${c.along.length} of ${most} come along`) }), where = (t) => (t.from ? `${db.modes.foe[t.from].name} keeps it` : `Hidden ${t.in === 'coast' ? 'on' : 'in'} the ${db.lands.biome[t.in].name.toLowerCase().replace(/^the /, '')}`);
    s.body.append(h('div', 'tiles shelf-tiles', X.treasures.map((t) => {
      const has = c.treasures.includes(t.id), on = c.along.includes(t.id), e = tile(`${has ? '' : 'still unfound'} ${on ? 'chosen' : ''}`, gem(t.id, has ? '' : 'dark'), has ? t.name : 'Not found yet', has ? t.does : where(t)); e.dataset.treasure = t.id; if (on) e.append(h('span', 'tick', icon('check')));
      if (has) { e.setAttribute('aria-pressed', on); e.addEventListener('click', () => { C.toggleTreasure(db, c, t.id); changed(); }); } else e.tabIndex = -1; return e;
    }))); if (n && n < X.third) s.body.append(h('p', 'hint', `With ${X.third} treasures found, a third can come along.`));
    return s.el;
  }

  // ---- Stables and stones ---------------------------------------------------------------------------
  function about(a, main) {
    const c = camp(), form = C.formOf(db, a), def = friendDef(db, a.species, form), B2 = db.builds.creature[a.species], out = c.party.includes(a.id), price = a.guest ? null : C.trainCost(db, c, a.id), top = T.training.length + 1;
    const take = button(out ? 'Leave it home' : 'Take it along', () => { if (C.togglePlace(db, c, a.id) === 'last') tell('Somebody has to come along.', false); changed(); }, !out && main === 'take' ? 'main' : '', { take: a.id }); take.disabled = !C.canGo(a);
    return [h('div', 'about', face(a.species, form), h('div', '', h('h3', '', def.name, roleTag(a.species)), h('p', '', B2.line), h('p', 'needs', icon('paw'), B2.needs), row2(def), h('div', 'row', take, out ? done('Comes along') : null))),
      a.guest ? h('p', 'path weary', icon('home'), a.spent ? 'It has been on its one trip. With a stall of its own it can go again, and learn.' : 'It has no stall yet. From the holding pen it can go on one trip.')
        : h('div', 'train', h('div', '', h('b', '', `Sets out at level ${a.start}`), h('div', 'leads', Array.from({ length: top }, (_, i) => h('i', i < a.start ? 'on' : '')))), price ? cost(price) : done('As high as it gets'), price ? buy(`Train to level ${a.start + 1}`, price, () => C.train(db, c, a.id), { train: a.id }, { main: main === 'train', said: `${def.name} sets out at level ${a.start + 1} from now on.` }) : null),
      h('h4', '', 'What it can do'), h('div', 'skills', skill(B2.special, null, 'Your turn'), ...B2.abilities.map((x, i) => skill(x, a.guest || db.builds.learn[i] > a.start ? `At level ${db.builds.learn[i]}` : null))), T.evolution && !a.guest ? evo.ladder(a.species, a.start) : null, ...learned(a), ...loves(a)];
  }
  /** How far it has come at the stones, floor by floor. */
  function learned(a) {
    const k = M.kindOf(db, a.species); if (a.guest || !T.evolution) return []; if (!k) return [h('p', 'hint', 'It keeps its shape: the changing stones do nothing for it.')];
    const mine = Object.keys(a.known), top = Math.max(0, ...mine.map((key) => M.floorOf(db, a.species, key)));
    return [h('div', 'train', h('div', '', h('b', '', mine.length ? `${mine.length + 1} of ${k.floors.flat().length} evolutions` : 'No evolutions yet'), h('span', 'hint', top ? `Up to ${db.mountain.floors[top].name.toLowerCase()}` : 'The stones let it learn from what you find')), button([icon('stones'), 'To the changing stones'], () => { picked = a.id; current = { ...current, kind: 'stones' }; render(); }, '', { tostones: '' }))];
  }
  function stables() {
    const c = camp(), a = C.animalOf(c, picked) || C.guests(c)[0] || c.animals[0], most = C.rooms(db, c), next = C.roomCost(db, c), pen = C.guests(c), who = a.guest ? a : pen[0], s = sheet('The stables', `Your friends live here. ${c.animals.length} of ${T.friends.length} kinds found, and each needs a stall.`, 'wide fit', { mark: 'paw', aside: stores() });
    const main = pen.length && C.has(c, next) ? 'room' : !a.guest && C.has(c, C.trainCost(db, c, a.id)) ? 'train' : 'take', name = who && db.species[who.species].name;
    const more = next ? buy(who ? `A stall for ${name}` : 'Build a stall', next, () => C.buildStall(db, c, who?.id ?? null), { room: '' }, { main: main === 'room', said: who ? `${name} has a stall of its own.` : 'One more stall.' }) : done('A stall for everyone');
    const tileOf = (x) => { const t = animalTile(x, { chosen: x === a, sub: c.party.includes(x.id) ? 'Comes along' : null }); t.addEventListener('click', () => { picked = x.id; render(); }); return t; };
    const list = h('div', 'tiles', C.residents(c).map(tileOf), Array.from({ length: Math.max(0, most - C.residents(c).length) }, () => h('span', 'tile room', 'Free stall')));
    s.body.classList.add('two-wide');
    s.body.append(scroller('stalls', 'side about-side', h('div', 'room-row', h('div', '', h('b', '', `${most} of ${T.friends.length} stalls`), next ? cost(next) : null), more), list, pen.length ? h('h4', '', 'Holding pen: one trip each, until they have a stall') : null, pen.length ? h('div', 'tiles', pen.map(tileOf)) : null),
      scroller('about', 'side about-side', ...about(a, main)));
    return s.el;
  }

  // ---- The workbench ----------------------------------------------------------------------------------
  /** One thing to make or build: its picture, what it does, and below that its price beside the button. */
  const workCard = (cls, picture, name, words, price, ...foot) => h('div', `staff-card ${cls}`, picture, h('div', '', h('b', '', ...[name].flat()), ...[words].flat(), h('div', 'card-foot', price ? cost(price) : null, h('div', 'row', ...foot))));
  const staffKinds = db.builds.kinds;
  /** The two paths of a staff, side by side, to go one or the other. Nothing to pick at level 1. */
  function pathPicks(staff, full = false) {
    const c = camp(), K = db.builds.kind[db.builds.staff[staff].kind], now = C.staffLevel(c, staff), here = C.pathOf(db, c, K.id); if (!full && now < 2) return null;
    return h('div', `two-ways paths ${full ? 'full' : ''}`, K.paths.map((w, i) => {
      const S = db.builds.staff[w.id], open = now > 1, on = now && w.id === here, b = h('button', `way-pick ${on ? 'on' : ''}`, h('span', 'path-head', full ? itemPic(w.id) : null, h('b', '', w.name), full && !open ? h('i', '', i ? 'From level 2' : now ? 'As it is now' : 'As it begins') : null), h('span', '', w.line)); b.type = 'button'; b.dataset.path = w.id; b.setAttribute('aria-pressed', !!on); b.disabled = !open;
      if (full) b.append(h('span', 'path-does', ...[...S.abilities, { ...T.staffOf[w.id].move, icon: T.staffOf[w.id].move.id, key: 'V' }].map((q) => { const e = h('span', '', icon(q.icon), q.name, q.key ? h('kbd', '', q.key) : q.level > Math.max(1, now) ? h('i', '', `Level ${q.level}`) : null); e.title = q.line; return e; })));
      b.addEventListener('click', () => { C.choosePath(db, c, w.id); changed(); }); return b;
    }));
  }
  function bench() {
    const c = camp(), s = sheet('Workbench', 'Four staffs, four ways to fight. From level 2 on each can go two paths, and you can change your mind here at any time.', 'wide fit', { mark: 'hammer', aside: stores() });
    const list = staffKinds.map((K) => ({ K, id: C.pathOf(db, c, K.id) })), priceOf = ({ K, id }) => (C.staffLevel(c, id) ? C.strengthenCost(db, c, id) : K.needs), able = list.filter((x) => !C.pageMissing(db, c, x.id) && C.has(c, priceOf(x))), main = able.find((x) => x.id === c.staff) || able[0];
    const cards = list.map((x) => {
      const { K } = x, S = db.builds.staff[x.id], now = C.staffLevel(c, x.id), top = S.costs.length + 1, price = priceOf(x), mine = c.staff === x.id, way = C.staffWay(db, c, x.id);
      const ways = S.ways ? (way ? h('div', 'two-ways', S.ways.map((w) => { const b = h('button', `way-pick ${w.id === way ? 'on' : ''}`, h('b', '', w.name), w.line); b.type = 'button'; b.dataset.way = `${x.id}/${w.id}`; b.setAttribute('aria-pressed', w.id === way); b.addEventListener('click', () => { C.chooseWay(db, c, x.id, w.id); changed(); }); return b; })) : skill({ icon: 'star', name: 'One of two ways', line: S.ways.map((w) => w.name).join(' or ') }, `At level ${top}`)) : null;
      return workCard(`staff ${now ? '' : 'not'} ${mine ? 'carried' : ''}`, itemPic(x.id), K.name, [h('div', 'leads', h('span', '', now ? `Level ${now}` : 'Not made yet'), dots(now, top), mine ? done('You carry it') : null), h('p', '', `${K.line}.`), pathPicks(x.id, true), ways], price,
        now && !mine ? button('Carry it', () => { C.takeStaff(db, c, x.id); changed(); }, '', { carrystaff: x.id }) : null,
        C.pageMissing(db, c, x.id) ? h('span', 'no-page', icon('page'), 'Its page is still out there: in golden chests far out, or with a big foe') : price ? buy(now ? `Make it level ${now + 1}` : 'Make it', price, () => (now ? C.strengthen(db, c, x.id) : C.makeStaff(db, c, x.id)), { staff: x.id }, { main: x === main, said: now === 1 ? `The ${K.name.toLowerCase()} is at level 2 now. Pick its path.` : now ? `The ${K.name.toLowerCase()} is at level ${now + 1} now.` : `The ${K.name.toLowerCase()} is yours. Carry it, or leave it here.` }) : done('As good as it gets'));
    });
    const next = C.sackCost(db, c), slots = C.sackSlots(db, c);
    const sack = workCard('', h('span', 'portrait big-icon', icon('sack')), 'The sack', h('p', '', `${slots} places.${next ? ` Next: ${slots + T.sack.more}.` : ''} A rescued creature needs ${T.sack.creature}.`), next, next ? buy('Make it wider', next, () => C.widenSack(db, c), { sack: '' }, { main: !main, said: `The sack has ${slots + T.sack.more} places now.` }) : done('As wide as it gets'));
    s.body.append(scroller('bench', 'bench-list', h('div', 'staff-cards two', cards), h('h4', '', 'Your sack, and things to put anywhere inside the fence'), h('div', 'staff-cards four', sack, ...small())));
    return s.el;
  }

  // ---- The hearth ----------------------------------------------------------------------------------------
  function hearth() {
    const c = camp(), next = C.hearthNext(db, c), s = sheet('The hearth', 'Feed the fire with what only the wild has, and home helps you more.', 'medium', { mark: 'burning', aside: stores() });
    s.body.append(h('div', 'hearth-list', T.hearth.filter((l) => l.level > 1).map((l) => h('div', `hearth-step ${l.level <= c.hearth ? 'on' : l === next ? 'next' : ''}`, h('span', 'flame', icon('burning')), h('div', '', h('b', '', l.gives), l.level > c.hearth ? cost(l.needs) : null), l === next ? buy('Feed the fire', l.needs, () => C.feedHearth(db, c), { hearth: '' }, { main: true, said: l.gives }) : l.level <= c.hearth ? done('Burning') : null))));
    return s.el;
  }

  // ---- The land around home ----------------------------------------------------------------------------
  const B = db.buildings;
  function buildingPic(kind) { const url = pictures.building(kind), box = h('span', 'portrait'); box.style.setProperty('--dom', '#b9ae93'); if (url) { const img = h('img'); img.src = url; img.alt = ''; img.draggable = false; box.append(img); } return box; }
  /** Who loves a building. The ones never seen stay a secret. */
  const lovers = (def) => def.loved ? h('div', 'lovers', icon('heal'), def.loved.map((id) => { const known = camp().seen.includes(id) || camp().animals.some((a) => a.species === id), el = known ? face(id) : h('span', 'portrait who', icon('unknown')); el.title = known ? db.species[id].name : 'Someone you have not met'; return el; })) : null;
  const percent = (n) => `${Math.round(n * 100)}%`, help = (g) => [g.health ? `${percent(g.health)} more health` : null, g.learn ? `learns ${percent(g.learn)} faster` : null].filter(Boolean).join(', ');
  function land() {
    const c = camp(), open = B.lands.filter((l) => !H.isCleared(c, l.id)), l = open.find((x) => x.id === spot) || open[0], price = H.clearCost(db, c), n = B.land.lots.length;
    const s = sheet(l ? l.name : 'The land around', l ? `Overgrown. Clear it and the fence goes around it: room for ${n} buildings, and for lamps and flowers in between.` : 'All of it is cleared.', 'small', { mark: 'land', aside: stores() });
    if (!l) return s.el;
    const clear = button('Clear it', () => { if (C.clearLand(db, c, l.id)) { const at = H.landAt(db, l.id); ctx.onChange(); ctx.onBuilt(at.at, 4); close(); } }, C.has(c, price) ? 'main' : '', { clear: l.id }); clear.disabled = !C.has(c, price);
    if (current.any && open.length > 1) s.body.append(h('div', 'start-gates', open.map((x) => { const b = h('button', `chip ${x === l ? 'on' : ''}`, x.name); b.type = 'button'; b.dataset.land = x.id; b.addEventListener('click', () => { spot = x.id; render(); }); return b; })));
    s.body.append(h('div', 'room-row', h('div', '', h('b', '', 'It takes'), cost(price)), clear));
    return s.el;
  }
  /** One thing to build. `go` is its button, or a word instead. */
  const buildCard = (def, go, { mark = '', price = true } = {}) => { const el = workCard(`build ${mark}`, buildingPic(def.id), def.name, [h('p', '', def.does), lovers(def)], price ? def.needs : null, ...[go].flat()); el.dataset.kind = def.id; return el; };
  function lot() {
    const c = camp(), lots = H.allLots(db, c), l = lots.find((x) => x.id === spot) || lots.find((x) => !x.building), here = l?.building;
    const s = sheet(here ? B.building[here.kind].name : 'A free lot', here ? B.building[here.kind].does : l ? 'Choose what stands here. It can move later, for nothing.' : 'Every lot is taken. Clear more land for another.', l ? 'wide fit' : 'small', { mark: 'home', aside: stores() });
    if (!l) return s.el;
    const built = () => { ctx.onChange(); ctx.onBuilt(l.at, B.lot); close(); };
    const card = (def) => {
      const own = c.buildings.find((b) => b.kind === def.id), no = C.whyNotBuild(db, c, def.id);
      if (own && own === here) return buildCard(def, done('Stands here'), { mark: 'carried', price: false });
      if (own && no === 'enough') return buildCard(def, button(here ? 'Change places' : 'Move it here', () => { if (H.moveBuilding(db, c, own.id, { lot: l.id })) built(); }, '', { move: def.id }), { price: false });
      const go = button(here ? 'Needs a free lot' : 'Build it', () => { if (C.build(db, c, def.id, { lot: l.id })) built(); }, no || here ? '' : 'can', { build: def.id }); go.disabled = !!(no || here);
      return buildCard(def, go, { mark: 'not' });
    };
    s.body.append(scroller('build', 'bench-list', ...B.sorts.flatMap((o) => { const list = B.buildings.filter((b) => b.sort === o.id && !b.free); return list.length ? [h('h4', '', o.name), h('div', 'staff-cards three', list.map(card))] : []; }), h('h4', '', 'To put anywhere inside the fence'), h('div', 'staff-cards three', small())));
    return s.el;
  }
  /** Lamps, flowers: they go anywhere, so the player carries them out. */
  function small() {
    const c = camp();
    return B.buildings.filter((b) => b.free).map((def) => { const no = C.whyNotBuild(db, c, def.id), n = H.countOf(c, def.id), out = button(no === 'enough' ? 'That is all of them' : 'Carry one out', () => ctx.onCarry(def.id), no ? '' : 'can', { carry: def.id }); out.disabled = !!no; return buildCard(def, [n ? h('span', 'sewn', `${n} of ${def.most}`) : null, out], { mark: n ? '' : 'not' }); });
  }
  /** What a creature loves at home, and what it gets from it. */
  function loves(a) {
    const got = H.loveFor(db, camp(), a.species), list = B.buildings.filter((b) => b.loved?.includes(a.species)); if (!list.length) return [];
    return [h('h4', '', 'Loves at home'), h('div', 'lovers big', list.map((b) => { const el = h('div', `loved ${got.by.includes(b.id) ? 'has' : ''}`, buildingPic(b.id), h('span', '', b.name)); el.dataset.loved = b.id; return el; }), h('p', '', got.by.length ? `On trips: ${help(got)}.` : 'Nothing of it stands here yet.'))];
  }

  // ---- What to do next -------------------------------------------------------------------------------------
  /** Everything the player could do at home now, the most useful first. With little to do it also says what to save up for. */
  function nexts() {
    const c = camp(), can = C.ideas(db, c), out = [], nameOf = (a) => friendDef(db, a.species).name, wise = c.animals.some((a) => Object.keys(a.known).length), pen = C.guests(c), add = (kind, mark, name, what, more = {}) => out.push({ kind, mark, name, what, ...more });
    const staffWords = (id) => { const K = db.builds.kind[db.builds.staff[id].kind], now = C.staffLevel(c, id); return now ? [`Improve the ${K.name.toLowerCase()}`, now === 1 ? `It can take a path: ${K.paths.map((w) => w.name.toLowerCase()).join(' or ')}` : 'It becomes as good as it gets'] : [`Make the ${K.name.toLowerCase()}`, K.line]; };
    // Something new to show comes first until the first time it worked: nobody would think of it otherwise.
    const pupil = C.residents(c).filter((a) => can.stones.includes(a.id)).sort((a, b) => c.party.includes(b.id) - c.party.includes(a.id))[0], gift = Object.keys(c.stores).filter((id) => id !== db.mountain.lift && M.canShow(db, id)).sort((x, y) => c.stores[y] - c.stores[x])[0] || db.mountain.lift, show = () => add('stones', 'stones', `Show ${nameOf(pupil)} the ${db.materials[gift].name.toLowerCase()}`, 'At the changing stones it may learn a new shape from it', { id: pupil.id }), news = C.canShowNow(db, c) && pupil;
    if (news && !wise) show();
    if (can.stables.includes('room') && pen.length) add('stables', 'paw', `Build a stall for ${nameOf(pen[0])}`, 'Then it can go on every trip, and learn', { id: pen[0].id });
    const staff = can.bench.includes(c.staff) ? c.staff : can.bench.find((x) => x !== 'sack'); if (staff) add('bench', 'hammer', ...staffWords(staff));
    const pures = T.evolution && c.animals.filter((a) => !a.guest).map((a) => ({ a, f: C.formsOf(db, a.species).find((f) => !C.whyNotEvolve(db, c, a.id, f.id)) })).find((x) => x.f);
    if (news && wise) show(); else if (pures && !news) add('stones', 'stones', `${nameOf(pures.a)} can become a ${pures.f.name}`, 'At the changing stones', { id: pures.a.id });
    if (T.evolution && !c.pack.length && wise) add('pack', 'card', 'Pack an evolution', 'The pack is empty, so nobody can change on a trip');
    if (can.hearth.length) add('hearth', 'burning', 'Feed the hearth', C.hearthNext(db, c).gives);
    const train = c.animals.filter((a) => can.stables.includes(a.id)).sort((a, b) => c.party.includes(b.id) - c.party.includes(a.id))[0]; if (train) add('stables', 'grow', `Train ${nameOf(train)}`, db.builds.learn.includes(train.start + 1) ? `It sets out at level ${train.start + 1}, knowing one more thing` : `It sets out at level ${train.start + 1}`, { id: train.id });
    if (can.bench.includes('sack')) add('bench', 'sack', 'Widen the sack', `Room for ${T.sack.more} more things`);
    const way = C.startGates(db, c).find((g) => !g.built); if (can.gate.length) add('starts', 'gate', 'Build a starting gate', `Trips can begin ${Math.round(C.startGates(db, c).find((g) => g.key === can.gate[0]).metres / 10) * 10} m out`);
    const site = can.land.find((x) => x !== 'clear'); if (site) add('lot', 'home', `Build a ${B.building[site].name.toLowerCase()}`, B.building[site].does);
    if (can.land.includes('clear')) add('land', 'land', 'Clear a piece of land', `Room for ${B.land.lots.length} buildings`);
    if (out.length < 3) { // what is worth bringing home
      const far = (...x) => { if (out.length < 3 && !out.some((o) => o.kind === x[0])) add(...x); };
      if (pen.length && C.roomCost(db, c)) far('stables', 'paw', `${nameOf(pen[0])} needs a stall`, 'Still to find:', { needs: C.roomCost(db, c), id: pen[0].id });
      if (way) far('starts', 'gate', 'Build a starting gate', 'Trips can begin farther out', { needs: way.needs });
      const price = C.strengthenCost(db, c, c.staff); if (price && C.pageMissing(db, c, c.staff)) far('bench', 'page', `Find the page for the ${staffName(db, c.staff).toLowerCase()}`, 'A golden chest far out holds it, or a big foe'); else if (price) far('bench', 'hammer', ...staffWords(c.staff), { needs: price });
      const fire = C.hearthNext(db, c); if (fire) far('hearth', 'burning', 'Feed the hearth', fire.gives, { needs: fire.needs });
    }
    return out;
  }
  const nextList = (list) => h('div', 'todo', list.map((x, i) => button([h('span', 'head-mark', icon(x.mark)), h('span', 'todo-words', h('b', '', x.name), h('span', '', x.what), x.needs ? cost(x.needs) : null), icon('arrow')], () => go(x.kind, x.id), `${x.needs ? 'goal' : ''} ${!i && !x.needs ? 'first' : ''}`.trim(), { todo: x.kind, n: i })));

  const robot = createRobotView({ pictures, robot: ctx.robot, sheet: (...a) => sheet(...a), render: () => render(), showing: () => !root.hidden && current?.kind === 'robot' }), robotButton = (cls = '') => button([icon('robot'), 'Your robot'], () => go('robot'), cls, { torobot: '' });
  const together = createPartyView({ db, party: ctx.party, pictures, robot: ctx.robot, sheet: (...a) => sheet(...a), go, tell, render: () => render(), showing: () => !root.hidden && current?.kind === 'party', onGo: ctx.onGo }), party = () => together.panel();

  // ---- The cottage -----------------------------------------------------------------------------------------
  const haul = (r) => [...(r.treasures || []).map((id) => tile('mini gold', gem(id), X.treasure[id].name, X.treasure[id].does, h('span', 'tile-count', 'Treasure'))), ...(r.newcomers || []).map((n) => { const t = tile('mini', face(n.species), db.species[n.species].name, n.first ? (n.guest ? 'Holding pen' : null) : `Left ${T.thanks.heartstone} heartstones`, n.first ? h('span', 'tile-count', 'New') : null); return t; }), ...Object.entries(r.bag.things).map(([id, n]) => tile('mini stuff', materialPicture(pictures, id), db.materials[id].name, null, h('span', 'tile-count', `×${n}`)))].map(still);
  /** A tile that only shows something. */
  const still = (t) => { t.tabIndex = -1; t.classList.add('still'); return t; };
  function report() {
    if (!last) return [];
    const safe = last.outcome === 'home', list = safe ? haul(last) : [];
    return [h('h4', '', 'The last trip'), safe && list.length ? h('div', 'tiles minis', list) : h('p', 'hint', safe ? 'You came home with an empty sack.' : 'You fell, and the sack was lost.')];
  }
  function cottage() {
    const c = camp(), J = ctx.getJournal(), s = sheet('The cottage', 'What to do next, and how far you have come.', 'medium', { mark: 'home', aside: stores() });
    const journal = button([icon('book'), 'Open the journal', h('kbd', '', 'J')], () => ctx.onJournal()); journal.id = 'home-journal';
    const known = db.reactions.filter((r) => reactionTier(db, J, r.id) !== 'unknown').length, kinds = T.friends.filter((f) => c.seen.includes(f.id)).length, learnt = c.animals.flatMap((a) => Object.keys(a.known).map((key) => M.floorOf(db, a.species, key)));
    const facts = h('dl', 'facts home-facts', [['paw', 'Kinds found', `${kinds} of ${T.friends.length}`], T.evolution ? ['stones', 'Evolutions', learnt.length ? `${learnt.length}${Math.max(...learnt) ? `, up to ${db.mountain.floors[Math.max(...learnt)].name.toLowerCase()}` : ''}` : 'None yet'] : ['hammer', 'Best staff', (([id, n]) => `${staffName(db, id)}, level ${n}`)(Object.entries(c.staffs).sort((p, q) => q[1] - p[1] || (q[0] === c.staff) - (p[0] === c.staff))[0])], ['book', 'Reactions seen', `${known} of ${db.reactions.length}`], ['treasure', 'Treasures', `${c.treasures.length} of ${X.treasures.length}`], ['burning', 'Hearth', `${c.hearth} of ${T.hearth.length}`], ['gate', 'Trips', String(c.trips)]].map(([mark, k, v]) => h('div', '', h('dt', '', icon(mark), k), h('dd', '', v))));
    const reset = erase ? h('div', 'row ask', h('span', '', 'Erase every creature, the stores and the journal?'), button('Erase everything', () => { erase = false; last = null; ctx.onReset(); }, 'danger', { erase: '' }), button('Keep it', () => { erase = false; render(); }, '', { keep: '' })) : button('Start over', () => { erase = true; render(); }, 'quiet', { over: '' });
    const list = nexts().slice(0, 4);
    s.body.classList.add('two', 'even'); s.body.append(h('div', 'side', h('h4', '', 'What next'), nextList(list), h('div', 'row side-foot', button([icon('gate'), c.trips ? 'Set out again' : 'Set out'], () => go('gate'), 'main', { togate: '' }), journal, robotButton(), button([icon('party'), 'Play together'], () => go('party'), '', { toparty: '' }))), h('div', 'side', h('h4', '', 'So far'), facts, ...report(), h('div', 'side-foot', reset)));
    return s.el;
  }

  // ---- After a trip, and in the middle of one ----------------------------------------------------------------
  /** Who did how much of the harm, in words. */
  const share = (n) => { const all = n && n.you + n.friend; return all > 50 ? `, you did ${Math.round((n.you / all) * 100)}% of the harm and your friend ${100 - Math.round((n.you / all) * 100)}%` : ''; };
  function result() {
    const r = last, safe = r.outcome === 'home', c = camp(), list = safe ? haul(r) : [...(r.trove || []).map((id) => still(tile('mini gone', gem(id), X.treasure[id].name))), ...r.bag.creatures.map((id) => still(tile('mini gone', face(id), db.species[id].name))), ...Object.entries(r.bag.things).map(([id, n]) => still(tile('mini stuff gone', materialPicture(pictures, id), db.materials[id].name, null, h('span', 'tile-count', `×${n}`))))];
    const m = Math.floor(r.seconds / 60), sec = String(Math.floor(r.seconds % 60)).padStart(2, '0'), many = (n, one) => `${n} ${one}${n === 1 ? '' : 's'}`, list2 = nexts().slice(0, 4);
    const friends = r.levels.map((l) => ({ a: C.animalOf(c, l.animal), level: l.level, form: l.form || null })).filter((x) => x.a);
    const s = sheet(safe ? 'Home safe' : 'You fell', safe ? (r.way === 'lost' ? 'The connection to the party broke off. You are home, with everything in the sack.' : r.way === 'ring' ? 'The old ring brought you home.' : r.way === 'oldGate' ? 'The old gate is awake: a way home from now on. Build a start there, and trips can begin at it.' : 'Through the gate, with everything in the sack.') : 'The tiny ones carried you home. The sack is gone, and nothing else.', `trip-result ${safe ? 'safe' : 'lost'}`, { mark: safe ? 'home' : 'fear' });
    const L = r.lead; if (L) s.body.append(h('div', `lead-end ${safe && L.done ? 'won' : ''}`, icon(safe && L.done ? 'check' : L.icon), h('b', '', L.name), h('span', '', safe && L.done ? 'Done.' : L.n > 1 ? `${L.count} of ${L.n}.` : safe ? 'Not this time.' : 'You had to get home with it.'), ...(safe && L.done ? Object.entries(L.reward || {}).map(([id, n]) => h('span', 'need have', materialPicture(pictures, id), `+${n}`)) : [])));
    if (!safe && r.kept && (r.kept.creatures.length || Object.keys(r.kept.things).length)) s.body.append(h('p', 'hint', `The tin safe brought home: ${[...r.kept.creatures.map((id) => db.species[id].name), ...Object.entries(r.kept.things).map(([id, n]) => `${n} × ${db.materials[id].name}`)].join(', ')}.`));
    if (r.pages?.length) s.body.append(h('div', 'grown pages', h('b', '', r.pages.length > 1 ? 'New recipes' : 'A new recipe'), ...r.pages.map(brews.page)));
    s.body.append(h('div', 'result-cols', h('div', '', h('h4', '', safe ? 'You brought home' : 'Lost with the sack'), list.length ? h('div', 'tiles minis', list) : h('p', 'hint', 'Nothing this time.')),
      h('div', '', h('h4', '', 'Who was with you'), h('div', 'tiles minis', friends.map(({ a, level, form }) => still(tile('mini', face(a.species, form), friendDef(db, a.species, form).name, `Level ${level}`)))))),
      h('p', 'hint', `${m}:${sec} out there, ${many(r.nests, 'nest')} broken${(r.beaten || []).map((id) => `, ${db.modes.foe[id].name} beaten`).join('')}, ${many(r.reactions, 'reaction')}${share(r.harm)}${r.places ? `, ${many(r.places, 'new place')} on the map` : ''}.`),
      ...(Object.keys(r.grown || {}).length ? [h('div', 'grown', h('b', '', 'Grown at home'), h('div', 'cost-row', Object.entries(r.grown).map(([id, n]) => h('span', 'need have', materialPicture(pictures, id), `${n} × ${db.materials[id].name}`))))] : []),
      ...(list2.length ? [h('div', '', h('h4', '', 'What next'), nextList(list2))] : []),
      h('div', 'row', button('To the yard', close, 'main', { done: '' }), button([icon('gate'), 'Set out again'], () => go('gate'), '', { togate: '' })));
    return s.el;
  }
  function pause() {
    const s = sheet('Out in the wild', ctx.getTrip()?.party ? 'You are not alone here, so the world goes on while you read.' : 'The world waits until you go on.', 'pause', { mark: 'land' }), keys = [['Click or F', 'strike what is near, or what you look at'], ['Q', 'hold to aim, let go to throw what is chosen in the sack'], ['Wheel', 'choose in the sack'], ['1', 'To me: it comes back to you'], ['2', 'Get it: it goes for what you look at'], ['3', 'Your turn: it does its special thing'], ['4 and 5', 'what your staff can do'], ['B', 'combat mode, once you have fought enough. It runs out'], ['Right button', 'hold it to choose from all of these'], ['C', 'sneak: they notice you much later, most of all from behind'], ['T', 'let a friend change, when it can'], ['E', 'pick up, free a creature, wake the ring'], ['Food', 'heals first, then counts towards a level'], ['Y', 'mix finds from the sack into something stronger'], ['X', 'drop what is chosen, or let it out'], ['R', 'send up the drone, or call it back'], ['Space', 'jump'], ['V', 'the move of your staff. Or Space again in the air'], ['Shift', 'dodge, and hold to sprint'], ['Z', 'keep a foe in view, or let it go. Or the middle mouse button'], ['Tab', 'map'], ['J', 'journal'], ['P', 'your robot: another body, other colours']];
    const ask = erase ? h('div', 'row ask', h('span', '', 'Give up? The sack is lost, as in a fall.'), button('Give up', () => { erase = false; close(); ctx.onGiveUp(); }, 'danger', { giveup: '' }), button('Stay', () => { erase = false; render(); }, '', { stay: '' })) : h('div', 'row', button('Go on', close, 'main', { goon: '' }), button('Give up', () => { erase = true; render(); }, 'quiet', { giveup: '' }), robotButton('quiet'));
    const L = ctx.look(), slide = h('input'); Object.assign(slide, { type: 'range', min: 0.4, max: 2.4, step: 0.1, value: L.speed }); slide.setAttribute('aria-label', 'How fast the camera turns'); slide.addEventListener('input', () => ctx.look({ speed: Number(slide.value) }));
    const flip = button(L.invert ? 'Up is down: on' : 'Up is down: off', () => { ctx.look({ invert: !L.invert }); render(); }, 'quiet', { invert: '' });
    s.body.append(h('div', 'keys all', keys.map(([k, what]) => h('div', '', h('kbd', '', k), h('span', '', what)))), soundRow(ctx.sound, ctx.onSound), ask); if (!erase) ask.append(h('div', 'row look-row turns', h('span', '', 'Camera speed'), slide, flip));
    return s.el;
  }

  /** The map. In the map room there is also a way to change what stands on the lot. */
  const paper = createMapView({ db, camp, trip: ctx.getTrip, player: ctx.getPlayer, onPins: ctx.onPins, onStart: (key) => { C.startAt(camp(), key); ctx.onChange(); }, toBuild, lead: () => (ctx.getTrip() ? ctx.getTrip().hunt.lead : camp().trips ? C.leadNow(db, camp()) : null), note: () => render() });
  const map = () => paper.panel(close, spot && !ctx.getTrip() ? h('div', 'map-foot', button('Change this lot', () => { current = { kind: 'lot' }; render(); }, 'quiet', { lot: '' })) : null);

  // ---- Evolution (mountainView.js) ---------------------------------------------------------------------------
  const evo = createMountainView({ db, pictures, camp, changed, render: () => render(), close, sheet, face, cost, buy, done, trip: ctx.getTrip, onEvolve: ctx.onEvolve, pick: (id) => { picked = id; render(); }, go: (kind) => { current = { kind, from: current?.from }; render(); } });
  const stones = () => evo.stones(picked), { pack, choose } = evo;

  // ---- Recipes (brewView.js) -----------------------------------------------------------------------------------
  const brews = createBrewView({ db, pictures, camp, changed, render: () => render(), sheet, stores, buy, tell, trip: ctx.getTrip, close });
  const { mix } = brews, research = () => brews.research(spot ? button('Change this lot', () => { current = { kind: 'lot' }; render(); }, 'quiet', { lot: '' }) : null);

  const PANELS = { party, robot, mix, research, pack, choose, map, land, lot, gate, starts, treasures, stables, stones, bench, hearth, cottage, result, pause };
  function render() {
    if (!current) return;
    const el = PANELS[current.kind](); if (!el) { close(); return; }
    if (message) { const note = h('div', `say ${glad ? 'good' : ''}`, glad ? icon('check') : null, message); note.id = 'home-flash'; note.setAttribute('role', 'status'); el.append(note); message = ''; }
    swap(root, el);
  }

  return {
    get open() { return !root.hidden; },
    get kind() { return current?.kind ?? null; },
    /** Open a panel: gate, stables (with an animal), stones, bench, hearth, cottage, robot, pause, or land and lot with where it is. */
    show(kind, animal = null) { current = { kind }; if (kind === 'map') paper.fresh(); brews.forget(); if (kind === 'land' || kind === 'lot' || kind === 'map' || kind === 'research') spot = animal; else if (animal != null) picked = animal; erase = false; welcome.hidden = true; root.hidden = false; render(); },
    hide: close, render, partyCode: (c) => together.setCode(c), canChoose: () => evo.canChoose(),
    result(summary) { last = summary; this.show('result'); },
    /** The first thing a new player reads. */
    welcome() {
      welcome.replaceChildren(h('div', 'report', h('h3', '', camp().trips ? 'Home' : 'Welcome home'), h('p', '', camp().trips ? 'The gate is at the far end of the yard.' : 'You have one tiny friend. More of them are held in the wild. Walk to the gate and go and get them.'), h('p', '', h('kbd', '', 'P'), 'changes your robot and its colours.')));
      welcome.hidden = false; welcome.onclick = () => { welcome.hidden = true; }; clearTimeout(timer); timer = setTimeout(() => { welcome.hidden = true; }, 9000);
    },
    hideWelcome() { welcome.hidden = true; },
  };
}
