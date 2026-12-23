// The panels of home (src/core/trip/camp.js): the gate, the stables, the changing stones, the
// workbench, the hearth, the cottage, and the land around it (homeland.js). Also what a trip brought, and the pause out in the wild.

import * as C from '../core/trip/camp.js';
import * as H from '../core/trip/homeland.js';
import { friendDef } from '../core/trip/friends.js';
import { reactionTier } from '../core/journal.js';
import { FUND_COLORS } from '../core/vec.js';
import { h, button, materialPicture, sheet, swap, scroller, baseCard } from './parts.js';
import { icon, badge } from './icons.js';
import { landscape } from './landscape.js';
import { createMapView } from './mapView.js';

const PATH = { grow: ['grow', 'Grows bigger with every level'], split: ['multiply', 'One more of them with every level'] };

/** @param ctx { db, pictures, getCamp(), getJournal(), onChange(), onGo(time), onJournal(), onReset(), onGiveUp(), onBuilt(at, size), onCarry(kind), getTrip(), getPlayer(), onFlag(at) } */
export function createCampView(parent, ctx) {
  const { db, pictures } = ctx, T = db.trip;
  const root = h('div', 'over'), welcome = h('div', 'welcome');
  root.id = 'home'; welcome.id = 'home-welcome'; root.hidden = welcome.hidden = true; parent.append(root, welcome);
  let current = null, last = null, erase = false, message = '', timer = 0, picked = null, spot = null;

  const camp = () => ctx.getCamp(), changed = () => { ctx.onChange(); render(); };
  const close = () => { if (root.hidden) return; root.hidden = true; current = null; ctx.onClose?.(); };
  root.addEventListener('mousedown', (e) => { if (e.target === root) close(); });
  document.addEventListener('keydown', (e) => { if (root.hidden) return; if (e.code === 'Escape') close(); else if (e.code === 'Tab' && current?.kind === 'map') { e.preventDefault(); e.stopPropagation(); close(); } });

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
    const t = tile(chosen ? 'chosen' : '', face(a.species, a.form), def.name, sub ?? (a.guest ? (a.spent ? 'Needs a stall' : 'One trip only') : `Starts at ${a.start}`), h('span', 'tile-marks', def.status ? badge(db, def.status, { size: 20 }) : null, def.smash ? badge(db, 'smash', { size: 20 }) : null));
    t.dataset.animal = a.id; if (a.guest) t.classList.add('guest'); if (!C.canGo(a)) t.classList.add('weary');
    return t;
  }
  /** What something costs, with what is in the stores. */
  const cost = (needs) => h('div', 'cost-row', Object.entries(needs || {}).map(([id, n]) => { const have = camp().stores[id] || 0, e = h('span', `need ${have >= n ? 'have' : 'short'}`, materialPicture(pictures, id), `${Math.min(have, n)}/${n}`); e.title = db.materials[id].name; return e; }));
  const stores = () => { const list = Object.entries(camp().stores).filter(([, n]) => n > 0); return h('div', 'stores', list.length ? list.map(([id, n]) => { const e = h('span', 'need have', materialPicture(pictures, id), String(n)); e.title = db.materials[id].name; return e; }) : h('span', 'empty', 'Nothing in the stores yet.')); };
  const row2 = (def) => h('p', 'path', icon(PATH[def.path][0]), def.per > 1 ? 'Two more of them with every level' : PATH[def.path][1]);

  // ---- The gate: who comes, what you carry, and when ------------------------------------------------
  function gate() {
    const c = camp(), most = C.power(c), slots = C.sackSlots(db, c), used = C.places(db, c.packed), s = sheet('Set out', 'Break nests, free who they hold, and get home. If you fall, everything in the sack is lost.', close, 'wide');
    const who = scroller('who', 'tiles', c.animals.slice().sort((a, b) => c.party.includes(b.id) - c.party.includes(a.id) || C.canGo(b) - C.canGo(a)).map((a) => { const t = animalTile(a, { chosen: c.party.includes(a.id) }); t.disabled = !C.canGo(a); t.addEventListener('click', () => { if (C.togglePlace(c, a.id) === 'last') message = 'Somebody has to come along.'; changed(); }); return t; }));
    const staffs = h('div', 'tiles staffs', T.staffs.filter((x) => c.staffs[x.id]).map((x) => { const t = tile(c.staff === x.id ? 'chosen' : '', itemPic(x.id), db.modes.item[x.id].name, `Leads ${C.power(c, x.id)}`); t.dataset.staff = x.id; t.title = db.modes.item[x.id].does; t.addEventListener('click', () => { C.takeStaff(c, x.id); changed(); }); return t; }));
    const bag = h('div', 'bag-slots'); let left = slots;
    for (const [id, n] of Object.entries(c.packed)) for (let k = n; k > 0; k -= T.sack.stack) { const b = h('button', 'bag-slot', materialPicture(pictures, id), h('b', '', `×${Math.min(k, T.sack.stack)}`)); b.type = 'button'; b.title = `Take one ${db.materials[id].name} out`; b.addEventListener('click', () => { C.pack(db, c, id, -1); changed(); }); bag.append(b); left -= 1; }
    for (let i = 0; i < left; i++) bag.append(h('span', 'bag-slot'));
    const things = h('div', 'cost-row', T.throws.filter((t) => (c.stores[t.id] || 0) > (c.packed[t.id] || 0)).map((t) => { const b = h('button', 'need pick', materialPicture(pictures, t.id), `${c.stores[t.id] - (c.packed[t.id] || 0)}`); b.type = 'button'; b.dataset.pack = t.id; b.title = `${db.materials[t.id].name}: ${t.does}`; b.addEventListener('click', () => { if (!C.pack(db, c, t.id, 1)) message = 'The sack is full. Leave room for what you find.'; changed(); }); return b; }));
    const way = (time, name) => { const b = button([landscape(time), h('span', 'way-words', h('b', '', icon(time === 'day' ? 'sun' : 'moon'), name), h('span', '', time === 'day' ? 'Danger grows slowly' : 'More heartstones, more danger'))], () => ctx.onGo(time), `way ${time}`); b.id = `go-${time}`; return b; };
    s.body.classList.add('set-out');
    const known = c.party.map((id) => C.animalOf(c, id)).filter((a) => a?.forms.length);
    s.body.append(h('div', 'side', h('h4', '', `Who comes along: ${c.party.length} of ${most}`), who, known.length ? h('div', 'go-as', known.map((a) => wearing(a))) : null),
      h('div', 'side', h('h4', '', 'You carry'), staffs, h('h4', '', `In the sack: ${used} of ${slots}`), bag, h('h4', '', 'From the stores, to throw'), things.childNodes.length ? things : h('p', 'empty', 'Nothing to throw yet. What you find out there can be thrown, or brought home.')),
      h('div', 'side ways-up', startGates(c), way('day', 'By day'), way('night', 'By night')));
    return s.el;
  }
  /** Which gate to step out of, once an old one has been woken. */
  function startGates(c) {
    const list = C.startGates(db, c); if (list.length < 2) return null;
    return h('div', 'start-at', h('h4', '', 'Start at'), h('div', 'start-gates', list.map((g) => { const b = h('button', `wear ${(c.wild.from || null) === g.key ? 'on' : ''}`, icon(g.key ? 'gate' : 'home'), h('span', '', g.key ? `Old gate, ${Math.round(g.metres / 10) * 10} m ${g.way}` : 'The gate at home')); b.type = 'button'; b.dataset.start = g.key || 'first'; b.addEventListener('click', () => { C.startAt(c, g.key); changed(); }); return b; })));
  }

  // ---- Stables and stones ---------------------------------------------------------------------------
  /** Which of the forms it knows a creature goes out in. */
  function wearing(a) {
    const c = camp();
    return h('div', 'wearing', [null, ...a.forms].map((id) => { const b = h('button', `wear ${a.form === id ? 'on' : ''}`, face(a.species, id), h('span', '', id ? T.form[id].name : db.species[a.species].name)); b.type = 'button'; b.dataset.wear = id || 'plain'; b.addEventListener('click', () => { C.wear(c, a.id, id); changed(); }); return b; }));
  }
  function about(a) {
    const c = camp(), def = friendDef(db, a.species, a.form), out = c.party.includes(a.id), price = a.guest ? null : C.trainCost(db, c, a.id), top = T.training.length + 1;
    const take = button(out ? 'Leave it home' : 'Take it along', () => { if (C.togglePlace(c, a.id) === 'last') message = 'Somebody has to come along.'; changed(); }, out || a.guest ? '' : 'main', { take: a.id }); take.disabled = !C.canGo(a);
    const train = price ? button(`Start at level ${a.start + 1}`, () => { if (C.train(db, c, a.id)) changed(); }, C.has(c, price) ? 'main' : '', { train: a.id }) : null; if (train && !C.has(c, price)) train.disabled = true;
    return [h('div', 'about', face(a.species, a.form), h('div', '', h('h3', '', def.name), h('p', '', def.does), row2(def), h('div', 'row', take))),
      a.guest ? h('p', 'path weary', icon('home'), a.spent ? 'It has been on its one trip. With a stall of its own it can go again, and learn.' : 'It has no stall yet. From the holding pen it can go on one trip.')
        : h('div', 'train', h('div', '', h('b', '', 'Starting level'), h('div', 'leads', Array.from({ length: top }, (_, i) => h('i', i < a.start ? 'on' : '')))), price ? cost(price) : h('span', 'sewn', 'As high as it gets'), train),
      ...loves(a), a.forms.length ? h('h4', '', 'Goes out as') : null, a.forms.length ? wearing(a) : null];
  }
  function formsFor(a, buy) {
    const c = camp(), list = C.formsOf(db, a.species).filter((f) => !a.forms.includes(f.id));
    if (!list.length) return h('p', 'hint', 'It knows every form.');
    return h('div', 'forms', list.map((f) => {
      const no = C.whyNotEvolve(db, c, a.id, f.id), def = friendDef(db, a.species, f.id);
      const go = button(no === 'level' ? `Needs level ${f.level} on a trip` : no === 'guest' ? 'Needs a stall first' : 'Learn it', () => { if (C.evolveTo(db, c, a.id, f.id)) { ctx.onEvolve?.(a); changed(); } }, no ? '' : 'main', { form: f.id }); go.disabled = !!no;
      return h('div', 'form-card', face(a.species, f.id), h('div', '', h('b', '', f.name), h('p', '', f.line), row2(def), buy ? cost(f.needs) : null, buy ? go : null));
    }));
  }
  function stables() {
    const c = camp(), a = C.animalOf(c, picked) || C.guests(c)[0] || c.animals[0], most = C.rooms(db, c), next = C.roomCost(db, c), pen = C.guests(c), who = a.guest ? a : pen[0], s = sheet('The stables', `${c.animals.length} of ${T.friends.length} kinds found. Each needs a stall.`, close, 'wide');
    const more = next ? button(who ? `A stall for ${db.species[who.species].name}` : 'Build a stall', () => { if (C.buildStall(db, c, who?.id ?? null)) changed(); }, C.has(c, next) ? 'main' : '', { room: '' }) : h('span', 'sewn', 'A stall for everyone'); if (next && !C.has(c, next)) more.disabled = true;
    const tileOf = (x) => { const t = animalTile(x, { chosen: x === a, sub: c.party.includes(x.id) ? 'Comes along' : null }); t.addEventListener('click', () => { picked = x.id; render(); }); return t; };
    const list = h('div', 'tiles', C.residents(c).map(tileOf), Array.from({ length: Math.max(0, most - C.residents(c).length) }, () => h('span', 'tile room', 'Free stall')));
    s.body.classList.add('two-wide');
    s.body.append(scroller('stalls', 'side', h('div', 'room-row', h('div', '', h('b', '', `${most} of ${T.friends.length} stalls`), next ? cost(next) : null), more), list, pen.length ? h('h4', '', 'Holding pen: one trip each, until they have a stall') : null, pen.length ? h('div', 'tiles', pen.map(tileOf)) : null, h('h4', '', 'In the stores'), stores()),
      scroller('about', 'side about-side', ...about(a), h('h4', '', 'Forms it could learn'), formsFor(a, false), a.guest ? null : button('To the changing stones', () => { picked = a.id; current = { kind: 'stones' }; render(); }, 'quiet')));
    return s.el;
  }
  function stones() {
    const c = camp(), open = C.residents(c).filter((x) => x.forms.length < C.formsOf(db, x.species).length), a = open.find((x) => x.id === picked) || open.find((x) => C.formsOf(db, x.species).some((f) => !C.whyNotEvolve(db, c, x.id, f.id))) || open[0], s = sheet('Changing stones', 'A creature learns a new form here. At home it can change back and forth.', close, 'wide');
    s.body.classList.add('two-wide');
    s.body.append(h('div', 'side', scroller('open', 'tiles', open.map((x) => { const t = animalTile(x, { chosen: x === a }); t.addEventListener('click', () => { picked = x.id; render(); }); return t; })), open.length ? null : h('p', 'empty', 'Everyone here knows every form. Free more kinds in the wild.'), h('h4', '', 'In the stores'), stores()),
      scroller('forms', 'side about-side', a ? h('h4', '', `${db.species[a.species].name} could learn`) : null, a ? formsFor(a, true) : null));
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
    s.body.append(scroller('bench', 'bench-list', h('div', 'stores-line', h('b', '', 'In the stores'), stores()), h('div', 'staff-cards', cards), h('div', 'staff-card', h('span', 'portrait big-icon', icon('sack')), h('div', '', h('b', '', 'The sack'), h('p', '', `${C.sackSlots(db, c)} places. A rescued creature needs ${T.sack.creature}.${next ? ` Next: ${C.sackSlots(db, c) + T.sack.more}.` : ''}`), next ? cost(next) : null, h('div', 'row', wide))), ...small()));
    return s.el;
  }

  // ---- The hearth ----------------------------------------------------------------------------------------
  function hearth() {
    const c = camp(), next = C.hearthNext(db, c), s = sheet('The hearth', 'Everything home gives you comes from this fire. It burns what only the wild has.', close, 'medium');
    const go = next ? button('Feed the fire', () => { const l = C.feedHearth(db, c); if (l) { message = l.gives; changed(); } }, C.has(c, next.needs) ? 'main' : '', { hearth: '' }) : null; if (go && !C.has(c, next.needs)) go.disabled = true;
    s.body.append(h('div', 'hearth-list', T.hearth.filter((l) => l.level > 1).map((l) => h('div', `hearth-step ${l.level <= c.hearth ? 'on' : l === next ? 'next' : ''}`, h('span', 'flame', icon('burning')), h('div', '', h('b', '', l.gives), l.level > c.hearth ? cost(l.needs) : null), l === next ? go : null))), stores());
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
    const s = sheet(l ? l.name : 'The land around', l ? 'Overgrown. The fence can go around it.' : 'All of it is cleared.', close, 'small');
    if (!l) return s.el;
    const go = button('Clear it', () => { if (C.clearLand(db, c, l.id)) { const at = H.landAt(db, l.id); ctx.onChange(); ctx.onBuilt(at.at, 4); close(); } }, C.has(c, price) ? 'main' : '', { clear: l.id }); go.disabled = !C.has(c, price);
    s.body.append(h('p', '', `Room for ${n} buildings, and for lamps and flowers in between.`), current.any && open.length > 1 ? h('div', 'row picks', open.map((x) => button(x.name, () => { spot = x.id; render(); }, x === l ? 'on' : 'quiet', { land: x.id }))) : null, cost(price), h('div', 'row', go), h('h4', '', 'In the stores'), stores());
    return s.el;
  }
  /** One thing to build. `go` is its button, or a word instead. */
  const buildCard = (def, go, { mark = '', price = true } = {}) => { const el = h('div', `staff-card build ${mark}`, buildingPic(def.id), h('div', '', h('b', '', def.name), h('p', '', def.does), lovers(def), price ? cost(def.needs) : null, h('div', 'row', go))); el.dataset.kind = def.id; return el; };
  function lot() {
    const c = camp(), lots = H.allLots(db, c), l = lots.find((x) => x.id === spot) || lots.find((x) => !x.building), here = l?.building;
    const s = sheet(here ? B.building[here.kind].name : 'A free lot', here ? B.building[here.kind].does : 'Choose what stands here. It can move later, for nothing.', close, 'wide');
    if (!l) return s.el;
    const done = () => { ctx.onChange(); ctx.onBuilt(l.at, B.lot); close(); };
    const card = (def) => {
      const own = c.buildings.find((b) => b.kind === def.id), no = C.whyNotBuild(db, c, def.id);
      if (own && own === here) return buildCard(def, h('span', 'sewn', 'Stands here'), { mark: 'carried', price: false });
      if (own && no === 'enough') return buildCard(def, button(here ? 'Change places' : 'Move it here', () => { if (H.moveBuilding(db, c, own.id, { lot: l.id })) done(); }, '', { move: def.id }), { price: false });
      const go = button(here ? 'Needs a free lot' : 'Build it', () => { if (C.build(db, c, def.id, { lot: l.id })) done(); }, no || here ? '' : 'main', { build: def.id }); go.disabled = !!(no || here);
      return buildCard(def, go, { mark: 'not' });
    };
    s.body.append(scroller('build', 'bench-list', h('div', 'stores-line', h('b', '', 'In the stores'), stores()), ...B.sorts.flatMap((o) => { const list = B.buildings.filter((b) => b.sort === o.id && !b.free); return list.length ? [h('h4', '', o.name), h('div', 'staff-cards', list.map(card))] : []; }), ...small()));
    return s.el;
  }
  /** Lamps, flowers: they go anywhere, so the player carries them out. */
  function small() {
    const c = camp(), list = B.buildings.filter((b) => b.free);
    return [h('h4', '', 'To put anywhere inside the fence'), h('div', 'staff-cards', list.map((def) => { const no = C.whyNotBuild(db, c, def.id), n = H.countOf(c, def.id), go = button(no === 'enough' ? 'That is all of them' : 'Carry one out', () => ctx.onCarry(def.id), no ? '' : 'main', { carry: def.id }); go.disabled = !!no; return buildCard(def, [go, n ? h('span', 'sewn', `${n} of ${def.most} stand`) : null], { mark: n ? '' : 'not' }); }))];
  }
  /** What a creature loves at home, and what it gets from it. */
  function loves(a) {
    const got = H.loveFor(db, camp(), a.species), list = B.buildings.filter((b) => b.loved?.includes(a.species)); if (!list.length) return [];
    return [h('h4', '', 'Loves at home'), h('div', 'lovers big', list.map((b) => { const el = h('div', `loved ${got.by.includes(b.id) ? 'has' : ''}`, buildingPic(b.id), h('span', '', b.name)); el.dataset.loved = b.id; return el; }), h('p', '', got.by.length ? `On trips: ${help(got)}.` : 'Nothing of it stands here yet.'))];
  }

  // ---- The cottage -----------------------------------------------------------------------------------------
  function report() {
    if (!last) return h('div', 'report', h('h3', '', 'Home'), h('p', '', 'What your next trip brings will be listed here.'));
    const safe = last.outcome === 'home', list = safe ? haul(last) : null;
    return h('div', `report ${safe ? 'safe' : 'lost'}`, h('h3', '', safe ? 'Home safe' : 'You fell'), h('p', '', safe ? (list.length ? 'The last trip brought this.' : 'The sack was empty.') : 'The sack was lost.'), list?.length ? h('div', 'tiles minis', list) : null);
  }
  const haul = (r) => [...(r.newcomers || []).map((n) => { const t = tile('mini', face(n.species), db.species[n.species].name, n.first ? (n.guest ? 'Holding pen' : null) : `Left ${T.thanks.heartstone} heartstones`, n.first ? h('span', 'tile-count', 'New') : null); return t; }), ...Object.entries(r.bag.things).map(([id, n]) => tile('mini stuff', materialPicture(pictures, id), db.materials[id].name, null, h('span', 'tile-count', `×${n}`)))];
  function cottage() {
    const c = camp(), J = ctx.getJournal(), s = sheet('The cottage', c.trips ? `${c.trips} trip${c.trips === 1 ? '' : 's'} so far.` : 'No trips yet. The gate is at the far end of the yard.', close, 'medium');
    const journal = button([icon('book'), 'Open the journal', h('kbd', '', 'J')], () => ctx.onJournal(), 'main'); journal.id = 'home-journal';
    const known = db.reactions.filter((r) => reactionTier(db, J, r.id) !== 'unknown').length, kinds = T.friends.filter((f) => c.seen.includes(f.id)).length, forms = T.forms.filter((f) => c.seen.includes(f.id)).length;
    const facts = h('dl', 'facts', [['Kinds found', `${kinds} of ${T.friends.length}`], ['Forms', `${forms} of ${T.forms.length}`], ['Reactions seen', `${known} of ${db.reactions.length}`], ['Hearth', `${c.hearth} of ${T.hearth.length}`]].map(([k, v]) => h('div', '', h('dt', '', k), h('dd', '', v))));
    const reset = erase ? h('div', 'row ask', h('span', '', 'Erase every creature, the stores and the journal?'), button('Erase everything', () => { erase = false; last = null; ctx.onReset(); }, 'danger'), button('Keep it', () => { erase = false; render(); })) : h('div', 'row', button('Start over', () => { erase = true; render(); }, 'quiet'));
    s.body.classList.add('two', 'even'); s.body.append(h('div', 'side', report(), journal), h('div', 'side', facts, reset));
    return s.el;
  }

  // ---- After a trip, and in the middle of one ----------------------------------------------------------------
  function result() {
    const r = last, safe = r.outcome === 'home', c = camp(), list = safe ? haul(r) : [...r.bag.creatures.map((id) => tile('mini gone', face(id), db.species[id].name)), ...Object.entries(r.bag.things).map(([id, n]) => tile('mini stuff gone', materialPicture(pictures, id), db.materials[id].name, null, h('span', 'tile-count', `×${n}`)))];
    const m = Math.floor(r.seconds / 60), sec = String(Math.floor(r.seconds % 60)).padStart(2, '0'), todo = C.ideas(db, c), can = [];
    if (todo.bench.length) can.push(['bench', 'Workbench', todo.bench.some((x) => x !== 'sack') ? 'A staff can be made stronger' : 'The sack can be made wider']);
    if (todo.stables.length) can.push(['stables', 'The stables', todo.stables[0] === 'room' ? (C.guests(c).length ? `${db.species[C.guests(c)[0].species].name} could get a stall` : 'There is enough for a stall') : `${db.species[C.animalOf(c, todo.stables[0]).species].name} could start higher`]);
    if (todo.stones.length) can.push(['stones', 'Changing stones', `${friendDef(db, C.animalOf(c, todo.stones[0]).species).name} can learn a form`]);
    if (todo.hearth.length) can.push(['hearth', 'The hearth', 'There is enough to feed the fire']);
    if (todo.land.includes('clear')) can.push(['land', 'The land around', 'There is enough to clear a piece']);
    if (todo.land.some((x) => x !== 'clear')) can.push(['lot', 'A free lot', `There is enough for a ${B.building[todo.land.find((x) => x !== 'clear')].name.toLowerCase()}`]);
    const back = r.levels.map((l) => ({ a: C.animalOf(c, l.animal), level: l.level })).filter((x) => x.a);
    const s = h('section', 'sheet trip-result', h('header', 'sheet-head', h('h2', '', safe ? 'Home safe' : 'You fell'), h('p', '', safe ? (r.way === 'ring' ? 'The old ring brought you home.' : r.way === 'oldGate' ? 'The old gate is awake. You can start there from now on.' : 'Through the gate, with everything in the sack.') : 'The tiny ones carried you home. The sack is gone.')),
      h('div', 'result-cols', h('div', '', h('h4', '', safe ? 'You brought home' : 'Lost with the sack'), list.length ? h('div', 'tiles minis', list) : h('p', 'empty', 'Nothing this time.')),
        h('div', '', h('h4', '', 'Your friends'), h('div', 'tiles minis', back.map(({ a, level }) => tile('mini', face(a.species, a.form), friendDef(db, a.species, a.form).name, null, h('span', 'tile-count', String(level))))), h('p', 'hint', `${m}:${sec} out there. ${r.nests} nest${r.nests === 1 ? '' : 's'} broken, ${r.reactions} reactions.${r.places ? ` ${r.places} new place${r.places === 1 ? '' : 's'} on the map.` : ''}`), Object.keys(r.grown || {}).length ? h('div', 'grown', h('h4', '', 'Grown at home'), h('div', 'cost-row', Object.entries(r.grown).map(([id, n]) => h('span', 'need have', materialPicture(pictures, id), `${n} × ${db.materials[id].name}`)))) : null)),
      can.length ? h('div', 'todo', can.map(([kind, name, what]) => button([h('b', '', name), h('span', '', what)], () => { current = { kind, any: true }; spot = null; render(); }, '', { todo: kind }))) : null,
      h('div', 'row', button('To the yard', close, 'main', { done: '' })));
    return s;
  }
  function pause() {
    const s = sheet('Out in the wild', 'The world waits.', close, 'small'), keys = [['Click or F', 'strike what is near, or what you look at'], ['Q', 'hold to aim, let go to throw what is chosen in the sack'], ['Wheel', 'choose in the sack'], ['1 to 5', 'commands. Or hold the right button'], ['E', 'pick up, free a creature, wake the ring'], ['Food', 'heals first, then counts towards a level'], ['X', 'drop what is chosen, or let it out'], ['Shift', 'sprint'], ['Tab', 'map'], ['J', 'journal']];
    const ask = erase ? h('div', 'row ask', h('span', '', 'Give up? The sack is lost, as in a fall.'), button('Give up', () => { erase = false; close(); ctx.onGiveUp(); }, 'danger'), button('Stay', () => { erase = false; render(); })) : h('div', 'row', button('Go on', close, 'main'), button('Give up', () => { erase = true; render(); }, 'quiet'));
    s.body.append(h('div', 'keys', keys.map(([k, what]) => h('div', '', h('kbd', '', k), what))), ask);
    return s.el;
  }

  /** The map. In the map room there is also a way to change what stands on the lot. */
  const paper = createMapView({ db, camp, trip: ctx.getTrip, player: ctx.getPlayer, onFlag: ctx.onFlag, onStart: (key) => { C.startAt(camp(), key); ctx.onChange(); }, note: () => render() });
  const map = () => paper.panel(close, spot && !ctx.getTrip() ? h('div', 'map-foot', button('Change this lot', () => { current = { kind: 'lot' }; render(); }, 'quiet', { lot: '' })) : null);

  const PANELS = { map, land, lot, gate, stables, stones, bench, hearth, cottage, result, pause };
  function render() {
    if (!current) return;
    const el = PANELS[current.kind]();
    if (message) { const note = h('div', 'say', message); note.id = 'home-flash'; el.append(note); message = ''; }
    swap(root, el);
  }

  return {
    get open() { return !root.hidden; },
    get kind() { return current?.kind ?? null; },
    /** Open a panel: gate, stables (with an animal), stones, bench, hearth, cottage, pause, or land and lot with where it is. */
    show(kind, animal = null) { current = { kind }; if (kind === 'map') paper.fresh(); if (kind === 'land' || kind === 'lot' || kind === 'map') spot = animal; else if (animal != null) picked = animal; erase = false; welcome.hidden = true; root.hidden = false; render(); },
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
