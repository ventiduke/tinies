// The three panels of evolution (src/core/trip/mountain.js): the map at the changing stones, where a creature
// is shown what was found, the pack for the next trips, and the cards a friend chooses from out there.

import * as C from '../core/trip/camp.js';
import * as M from '../core/trip/mountain.js';
import { FUNDS, FUND_COLORS } from '../core/vec.js';
import { h, button, materialPicture, scroller } from './parts.js';
import { icon } from './icons.js';

// Where the three pures of a kind stand on the map, and the middle, which is where the way up is seen from above.
const CORNERS = [[0, 540], [620, 540], [310, 3]], MID = [310, 361], R = 55;
const hex = (x, y, r) => [0, 1, 2, 3, 4, 5].map((i) => `${(x + r * Math.sin((i * Math.PI) / 3)).toFixed(1)},${(y - r * Math.cos((i * Math.PI) / 3)).toFixed(1)}`).join(' ');
const percent = (v) => { const p = Math.round((v - 1) * 100); return p ? `${p > 0 ? '+' : '−'}${Math.abs(p)}%` : 'as plain'; };
const text = (s) => s.replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);

/** @param o { db, pictures, camp(), changed(), render(), close(), go(kind), pick(id), sheet(title, sub, cls), face(species, form), cost(needs), trip(), onEvolve(animal) } */
export function createMountainView(o) {
  const { db, pictures } = o, W = db.mountain, T = db.trip, N = W.parts;
  let who = null, floor = 0, find = null, results = null; const chosen = {}; // the field each kind stands on
  const evo = (species, key) => M.evolution(db, `${species}/${key}`), numbers = (key) => [...key].map(Number);
  const lower = (id) => db.materials[id].name.toLowerCase();

  // ---- Pieces -----------------------------------------------------------------------------------
  const tag = (e) => h('div', 'tags-row', h('span', `tag w${e.pure >= 0 ? 'p' : e.worth}`, e.pure >= 0 ? 'Pure' : W.worth[e.worth].name), e.floor ? h('span', 'tag up', W.floors[e.floor].name) : null);
  /** How it compares with the plain creature: the mark in the middle is as strong as that. */
  const bars = (e) => h('div', 'evo-bars', [['Health', e.mods.hp], ['Strength', e.mods.damage * e.mods.rate], ['Speed', e.mods.speed]].map(([name, v]) => { const b = h('i'); b.style.setProperty('--v', `${Math.max(4, Math.min(100, 25 * v))}%`); return h('div', '', h('span', '', name), b, h('b', v < 0.995 ? 'less' : v > 1.005 ? 'more' : '', percent(v))); }));
  const PATH = { grow: ['grow', 'Grows bigger with every level'], split: ['multiply', 'One more of them with every level'] };
  const tricks = (e) => h('div', 'evo-tricks', h('span', '', icon(PATH[e.path][0]), e.per > 1 ? 'Two more of them with every level' : PATH[e.path][1]), M.tricksOf(db, e).map((t) => h('span', t.lent ? 'lent' : '', icon(t.lent ? 'star' : 'trick'), t.text, t.weak ? h('small', '', 'a little') : null)));

  // ---- The changing stones: the map -------------------------------------------------------------------
  const spot = (k, n, whole = N) => [0, 1].map((c) => k.at.reduce((a, i, j) => a + (n[i] / whole) * CORNERS[j][c], 0) + (n[k.up] / whole) * MID[c]);
  function map(a) {
    const k = M.kindOf(db, a.species), sel = chosen[a.species], gem = k.gems[floor], hops = (results || []).filter(Boolean), wide = 770 * (1 - 0.085 * floor), svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('viewBox', `${310 - wide / 2} ${floor ? 361 - wide * 0.56 : -92} ${wide} ${wide * 0.97}`); svg.setAttribute('class', 'evo-map');
    const color = FUND_COLORS[baseFund(k)]; let s = '';
    for (const key of k.floors[floor]) {
      const [x, y] = spot(k, numbers(key)), got = C.knows(db, a, key), pure = k.pures.indexOf(key), e = got || pure > 0 ? evo(a.species, key) : null, near = got && key !== gem && !C.knows(db, a, gem) && M.glimmers(db, a.species, key), fresh = hops.some((r) => r.key === key && r.isNew);
      const url = e && pictures.creature(a.species, color, e.base ? null : e.id);
      s += `<g ${e ? `data-field="${key}" class="${got ? 'got' : 'not'}${fresh ? ' fresh' : ''}"` : ''}><polygon points="${hex(x, y, R)}" class="field ${got ? (e.gem ? 'gem' : '') : 'dark'} ${key === sel ? 'sel' : ''} ${near ? 'near' : ''}"/>${url ? `<image href="${url}" x="${x - 44}" y="${y - 47}" width="88" height="88"/>` : `<text x="${x}" y="${y + 9}" class="q">?</text>`}</g>`;
    }
    const at = spot(k, numbers(sel)), here = M.floorOf(db, a.species, sel) === floor;
    if (here && !results && find && find !== W.lift) { const to = spot(k, db.materials[find].composition, 1); s += `<path class="pull" d="M${at}L${to}"/><circle class="pull-end" cx="${to[0]}" cy="${to[1]}" r="10"/>`; }
    for (const r of hops) { const to = spot(k, numbers(r.key)); if (Math.hypot(to[0] - at[0], to[1] - at[1]) > 6) s += `<path class="hop ${M.floorOf(db, a.species, r.key) === floor ? '' : 'away'}" d="M${at}Q${(at[0] + to[0]) / 2},${(at[1] + to[1]) / 2 - 70} ${to}"/>`; }
    if (!floor) k.pures.forEach((key, i) => { const [x, y] = spot(k, numbers(key)); s += `<text x="${x + [22, -22, 0][i]}" y="${i === 2 ? y - 66 : y + 84}">${text(evo(a.species, key).name)}</text>`; });
    svg.innerHTML = s;
    svg.addEventListener('click', (ev) => { const g = ev.target.closest('[data-field]'); if (g) { chosen[a.species] = g.dataset.field; results = null; o.render(); } });
    return svg;
  }
  const baseFund = (k) => FUNDS[k.at[0]];
  /** The mountain from the side: the peak on top, the ground below, and how much of each floor was found. */
  function floors(a) {
    const k = M.kindOf(db, a.species), all = Object.keys(a.known);
    return h('div', 'evo-floors', k.floors.map((list, f) => { const n = all.filter((key) => M.floorOf(db, a.species, key) === f).length + (f ? 0 : 1), b = h('button', `${f === floor ? 'on' : ''} ${n ? '' : 'none'}`, h('span', '', f === N ? 'Peak' : W.floors[f].name), h('b', '', `${n}/${list.length}`)); b.type = 'button'; b.dataset.floor = f; b.style.setProperty('--w', `${100 - f * 7.5}%`); b.addEventListener('click', () => { floor = f; o.render(); }); return b; }).reverse());
  }
  /** What stands on the chosen field. */
  function card(a) {
    const c = o.camp(), key = chosen[a.species], e = evo(a.species, key), got = C.knows(db, a, key), id = e.base ? null : e.id;
    if (!got) { // a pure form that is not learned yet
      const f = T.form[M.kindOf(db, a.species).forms[e.pure]], no = C.whyNotEvolve(db, c, a.id, f.id), go = button(no === 'level' ? `Needs level ${f.level} on a trip` : 'Learn it', () => { if (C.evolveTo(db, c, a.id, f.id)) { o.onEvolve?.(a); o.changed(); } }, no ? '' : 'main', { form: f.id }); go.disabled = !!no;
      return h('div', 'evo-card', h('div', 'evo-top', o.face(a.species, id), h('div', '', h('h3', '', f.name), tag(e), h('p', '', f.line))), h('div', 'row', o.cost(f.needs), go));
    }
    const n = C.packed(c, e.id), no = C.whyNotPack(db, c, a.id, key), R = C.recipe(db, a, key), shown = (a.form || null) === id;
    const pack = button(no === 'plain' ? 'Plain ones fill the pack' : no === 'full' ? 'The pack is full' : no === 'same' ? `${n} in the pack, the most` : `Pack it: ${n} of ${W.pack.same}`, () => { C.packEvolution(db, c, a.id, key); o.changed(); }, '', { packit: '' }); pack.disabled = !!no;
    const wear = button(shown ? 'Looks like this at home' : 'Show at home', () => { C.wear(db, c, a.id, key); o.changed(); }, 'quiet', { wear: key }); wear.disabled = shown;
    const how = R.steps.length ? `${evo(a.species, R.from).name}, shown ${R.steps.map((s) => (s.find === W.lift ? 'heartstone' : lower(s.find))).join(', then ')}.` : null;
    return h('div', 'evo-card', h('div', 'evo-top', o.face(a.species, id), h('div', '', h('h3', '', e.name), tag(e), bars(e))), tricks(e), how ? h('p', 'recipe', h('b', '', 'How it got there: '), how) : null,
      h('div', 'row', pack, wear, a.known[key] && !a.known[key].pure ? button('Let it go', () => { if (C.letGo(db, c, a.id, key)) { chosen[a.species] = M.kindOf(db, a.species).pures[0]; floor = 0; results = null; o.changed(); } }, 'quiet', { letgo: '' }) : null));
  }
  /** The finds that can be shown from the chosen field. One the player has is always picked. */
  function choices(a) {
    const c = o.camp(), key = chosen[a.species];
    const list = [...new Set([...T.throws.map((t) => t.id), ...Object.keys(c.stores)])].filter((id) => id !== W.lift && M.canShow(db, id)), up = M.climbFrom(db, a.species, key); if (up) list.push(W.lift);
    if (!list.includes(find) || !(c.stores[find] > 0)) find = list.find((id) => c.stores[id] > 0) || null;
    return { list, up };
  }
  /** What there is to show, how each find pulls, and what came of it. */
  function showing(a, { list, up }) {
    const c = o.camp(), key = chosen[a.species]; if (!C.knows(db, a, key)) return null;
    const tiles = list.map((id) => {
      const n = c.stores[id] || 0, lift = id === W.lift, mix = db.materials[id].composition, b = h('button', `evo-find ${id === find ? 'on' : ''}`, materialPicture(pictures, id), h('b', '', String(n)), lift ? h('span', 'lift', icon('grow'), 'up') : h('span', 'mix', FUNDS.map((f, i) => { const e = h('i'); e.style.width = `${mix[i] * 100}%`; e.style.background = FUND_COLORS[f]; return e; })));
      b.type = 'button'; b.dataset.find = id; b.title = db.materials[id].name; b.disabled = !n; b.addEventListener('click', () => { find = id; results = null; floor = M.floorOf(db, a.species, key); o.render(); }); return b;
    });
    const costs = find && C.showCost(db, a, key, find), can = find && C.canLearn(db, c, a.id, key, find);
    const go = button(!find ? 'Nothing to show it' : find === W.lift ? `Show it ${costs[find]} heartstone${costs[find] > 1 ? 's' : ''}` : `Show it the ${lower(find)}`, () => { results = C.showIt(db, c, a.id, key, find); floor = M.floorOf(db, a.species, key); const hit = results?.filter(Boolean); if (hit?.length && !hit.some((r) => M.floorOf(db, a.species, r.key) === floor)) floor = M.floorOf(db, a.species, hit[0].key); o.changed(); }, can ? 'main' : '', { show: '' }); go.disabled = !can;
    const hint = !find ? 'What you bring home from the wild can be shown here.' : find === W.lift ? `To ${W.floors[M.floorOf(db, a.species, key) + 1].name.toLowerCase()}: ${up.hard.toLowerCase()}. Each floor asks for more, and is stronger.` : 'The dotted line shows which way it pulls.';
    return h('div', 'evo-show', h('div', 'evo-finds', tiles), h('div', 'row', go, h('span', 'hint', hint)), results ? h('div', 'evo-results', results.map((r, i) => {
      const e = r && evo(a.species, r.key), b = h('button', `evo-result ${r ? (r.isNew ? 'new' : 'old') : 'nothing'}`, ...(r ? [o.face(a.species, e.base ? null : e.id), h('span', '', h('b', '', r.isNew ? 'New!' : 'Known'), e.name)] : [h('span', '', 'Learned nothing')]));
      b.type = 'button'; b.style.setProperty('--i', i); b.disabled = !r; if (r) { b.dataset.result = r.key; b.addEventListener('click', () => { chosen[a.species] = r.key; floor = M.floorOf(db, a.species, r.key); results = null; o.render(); }); } return b;
    })) : null);
  }
  function stones(picked) {
    const c = o.camp(), list = C.residents(c), a = list.find((x) => x.id === picked) || list.find((x) => c.party.includes(x.id)) || list[0]; c.learn.fresh = false;
    if (who !== a.id) { who = a.id; results = null; find = null; chosen[a.species] ??= M.kindOf(db, a.species).pures[0]; floor = M.floorOf(db, a.species, chosen[a.species]); }
    if (!C.knows(db, a, chosen[a.species]) && !(M.pureAt(db, a.species, chosen[a.species]) > 0)) chosen[a.species] = M.kindOf(db, a.species).pures[0];
    const can = choices(a), s = o.sheet('Changing stones', 'Show a creature what you found. It gets three tries to learn something new, and it forgets nothing.', 'wide');
    s.body.classList.add('evo-body');
    s.body.append(scroller('kinds', 'evo-kinds', list.map((x) => { const b = h('button', `wear ${x === a ? 'on' : ''}`, o.face(x.species, null), h('span', '', db.species[x.species].name)); b.type = 'button'; b.dataset.kind = x.species; b.addEventListener('click', () => o.pick(x.id)); return b; })), floors(a), h('div', 'evo-well', map(a)),
      scroller('evo-side', 'evo-side', card(a), showing(a, can), button([icon('card'), `The pack: ${c.pack.length} of ${W.pack.cards}`], () => o.go('pack'), 'quiet to-pack', { topack: '' })));
    return s.el;
  }

  // ---- The pack ------------------------------------------------------------------------------------
  /** A card with a picture and a name. */
  function evoTile(species, id, note, cls = '') { const e = id ? M.evolution(db, id) : null, t = h('button', `tile evo-tile ${cls}`, o.face(species, e && !e.base ? id : null), h('span', 'tile-words', h('b', '', e ? e.name : db.species[species].name), note ? h('span', '', note) : null)); t.type = 'button'; if (e?.floor) t.append(h('span', 'tile-floor', e.floor === N ? 'Peak' : String(e.floor))); if (e) t.title = e.name; return t; }
  const best = (species) => (x, y) => { const p = (key) => { const e = evo(species, key); return e.mods.hp * e.mods.damage * e.mods.rate; }; return p(y) - p(x); };
  function pack() {
    const c = o.camp(), P = W.pack, coming = c.party.map((id) => C.animalOf(c, id)).filter(Boolean), rest = C.residents(c).filter((a) => !coming.includes(a)), s = o.sheet('The pack', `Everyone sets out plain. At levels 2, 4 and 6 a friend draws ${P.shown} cards that suit it and takes one. The same again makes it stronger.`, 'wide');
    s.body.classList.add('two-wide');
    const shelves = [...coming, ...rest].map((a) => { const list = Object.keys(a.known).sort(best(a.species)); return list.length ? [h('h4', '', db.species[a.species].name, coming.includes(a) ? h('small', '', 'comes along') : null), h('div', 'tiles evo-shelf', list.map((key) => { const id = `${a.species}/${key}`, no = C.whyNotPack(db, c, a.id, key), t = evoTile(a.species, id, no === 'same' ? 'All three packed' : `${C.packed(c, id)} of ${P.same}`); t.disabled = !!no; t.dataset.add = id; t.addEventListener('click', () => { C.packEvolution(db, c, a.id, key); o.changed(); }); return t; }))] : []; }).flat();
    const home = (id) => !coming.some((a) => a.species === id.split('/')[0]), order = c.pack.slice().sort((x, y) => (home(x) ? 1 : 0) - (home(y) ? 1 : 0) || (x < y ? -1 : 1)), plain = coming[0]?.species || c.animals[0].species;
    const slots = Array.from({ length: P.cards }, (_, i) => { const id = order[i]; if (!id) { const t = evoTile(coming.length ? coming[i % coming.length].species : plain, null, 'Plain', 'plain'); t.disabled = true; return t; } const t = evoTile(id.split('/')[0], id, home(id) ? 'Stays home' : null, home(id) ? 'gone' : ''); t.dataset.out = id; t.title = `Take ${M.evolution(db, id).name} out`; t.addEventListener('click', () => { C.unpack(c, id); o.changed(); }); return t; });
    s.body.append(scroller('shelves', 'side about-side', h('h4', '', 'What they learned'), shelves.length ? shelves : h('p', 'empty', 'Nobody has learned anything yet. Show them something you found at the changing stones.')),
      h('div', 'side', h('h4', '', `In the pack: ${c.pack.length} of ${P.cards}`), h('div', 'evo-slots', slots), h('p', 'hint', `Up to ${P.same} of the same. Plain cards fill what is left, and change nothing.`), h('div', 'row pack-foot', button([icon('gate'), 'To the gate'], () => o.go('gate'), 'main', { togate: '' }), button('To the changing stones', () => o.go('stones'), 'quiet', { tostones: '' }))));
    return s.el;
  }
  /** What of the pack comes along, for the gate. */
  function strip() {
    const c = o.camp(), mine = c.pack.filter((id) => c.party.some((x) => C.animalOf(c, x)?.species === id.split('/')[0])).sort(), any = c.animals.some((a) => Object.keys(a.known).length);
    return h('div', 'evo-strip', h('h4', '', 'The pack'), h('div', 'row', h('div', 'strip', mine.length ? mine.map((id) => { const f = o.face(id.split('/')[0], id); f.title = M.evolution(db, id).name; return f; }) : h('span', 'empty', any ? 'No evolutions packed' : 'No evolutions yet. The changing stones are in the yard')), any ? button('Change the pack', () => o.go('pack'), '', { openpack: '' }) : null));
  }

  // ---- Out there: which card to take --------------------------------------------------------------------
  const next = () => o.trip()?.friends.groups.find((g) => g.hand) || null;
  function take(i) { const g = next(), m = o.trip(); if (!g || i >= g.hand.length) return; m.act.choose(g, i); if (next()) o.render(); else o.close(); }
  function choose() {
    const g = next(); if (!g) return null;
    const now = g.def.form, s = o.sheet(`${g.def.name}, level ${g.level}`, 'Take one card. The world waits.', 'medium'); s.body.classList.add('evo-choose'); s.el.dataset.panel = 'choose';
    s.body.append(...g.hand.map((id, i) => {
      const e = id && M.evolution(db, id), again = id && id === now, b = h('button', `evo-pick ${again ? 'again' : ''}`, o.face(g.species, id || now), h('kbd', '', String(i + 1)), h('b', 'called', e ? e.name : 'Stay as it is'), ...(e ? [again ? h('span', 'tag w4', 'The same again') : tag(e), again ? h('p', '', `${Math.round((W.pack.again - 1) * 100)}% more health and strength.`) : bars(e), again ? null : tricks(e)] : [h('p', '', 'A plain card. Nothing changes.')]));
      b.type = 'button'; b.dataset.take = i; b.addEventListener('click', () => take(i)); return b;
    }));
    return s.el;
  }
  return { stones, pack, strip, choose, take, canChoose: () => !!next() };
}
