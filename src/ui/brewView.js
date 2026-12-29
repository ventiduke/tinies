// Recipes on screen: mixing on a trip (Y), and the research station at home, where any three finds can be tried
// together. The rules are in src/core/trip/brews.js. What nobody found yet only shows how far out its page lies.

import * as C from '../core/trip/camp.js';
import { PARTS } from '../core/trip/brews.js';
import { contents } from '../core/trip/bag.js';
import { h, button, materialPicture, scroller } from './parts.js';
import { icon } from './icons.js';

const NO = { needs: 'Not enough in the sack', hunted: 'They are too close to stop and mix', room: 'The sack is full', page: 'Not known yet' };
const KIND = { drink: ['flask', 'Drink'], throw: ['jar', 'Throw'] };

/** @param ctx what campView lends: { db, pictures, camp, changed, render, sheet, stores, buy, tell, trip, close } */
export function createBrewView({ db, pictures, camp, changed, render, sheet, stores, buy, tell, trip, close }) {
  const R = db.recipes; let tried = [];
  const kindTag = (b) => h('i', `kind ${b.kind}`, icon(KIND[b.kind][0]), KIND[b.kind][1]);
  /** What it is made of, and how much of it there is. */
  const parts = (b, have) => h('div', 'cost-row', Object.entries(b.needs).map(([id, n]) => { const e = h('span', `need ${(have[id] || 0) >= n ? 'have' : 'short'}`, materialPicture(pictures, id), `${Math.min(have[id] || 0, n)}/${n}`); e.title = `${db.materials[id].name}: ${have[id] || 0}`; return e; }));
  function card(b, have, foot, count = 0) {
    const el = h('div', 'staff-card brew', materialPicture(pictures, b.id), h('div', '', h('b', '', b.name, kindTag(b)), h('p', '', `${b.does}.`, b.kind === 'drink' ? h('em', '', `  ${b.seconds} seconds`) : null), h('div', 'card-foot', parts(b, have), h('div', 'row', count ? h('span', 'sewn', `${count} made`) : null, foot))));
    el.style.setProperty('--dom', b.color); el.dataset.brew = b.id; return el;
  }
  const unknown = (b) => { const t = db.lands.tiers[b.from], el = h('div', 'staff-card brew secret', h('span', 'portrait stuff', icon('page')), h('div', '', h('b', '', 'A page nobody found yet', kindTag(b)), h('p', '', b.from ? `It lies far out: ${t.name.toLowerCase()} or farther` : 'It may lie in any chest'))); return el; };
  const lists = (known, card1) => h('div', 'staff-cards two', ...R.brews.filter((b) => known(b.id)).map(card1), ...R.brews.filter((b) => !known(b.id)).map(unknown));

  /** Out in the wild: mix from the sack. */
  function mix() {
    const mode = trip(), B = mode.brews, have = contents(mode.bag).things, s = sheet('Mix', `Three finds make one thing. ${mode.party ? 'The others do not wait, so be quick.' : 'The world waits while you choose.'}`, 'wide fit mixing', { mark: 'flask' });
    if (!B.calm()) s.body.append(h('p', 'hint warn', NO.hunted));
    s.body.append(scroller('mix', 'bench-list', lists((id) => B.known.has(id), (b) => { const no = B.whyNot(b.id), go = button('Mix it', () => { if (mode.act.mix(b.id)) { tell(`${b.name} is in the sack. Choose it with the wheel, then ${b.kind === 'drink' ? 'Q to drink' : 'Q to throw'}.`); render(); } }, no ? '' : 'can', { mix: b.id }); go.disabled = !!no; if (no) go.title = NO[no]; return card(b, have, go, have[b.id]); })), h('p', 'hint', 'Chests in ruins and the hoards of big foes hold pages with new recipes. A page you found stays known, even if you fall.'));
    return s.el;
  }

  /** At home: mix from the stores, and try three finds together. */
  function research(foot = null) {
    const c = camp(), s = sheet('Research station', 'Mix what you know, or try any three finds together. What is tried is used up.', 'wide fit mixing', { mark: 'flask', aside: stores() });
    const left = (id) => (c.stores[id] || 0) - tried.filter((x) => x === id).length;
    const pot = h('div', 'pot', [0, 1, 2].map((i) => { const id = tried[i], b = h('button', `bag-slot ${id ? '' : 'none'}`, id ? materialPicture(pictures, id) : null); b.type = 'button'; b.disabled = !id; if (id) { b.title = `Take the ${db.materials[id].name.toLowerCase()} out`; b.addEventListener('click', () => { tried.splice(i, 1); render(); }); } return b; }));
    const go = button('Try it', () => {
      const got = C.tryOut(db, c, tried); tried = []; if (!got) return;
      if (got.id) tell(got.isNew ? `Something new: ${R.brew[got.id].name}! You know how to make it now.` : `${R.brew[got.id].name}. You knew that one.`); else tell(got.close >= 2 ? 'It fizzes, and goes flat. Two of these belong together.' : 'Nothing but mud.', false); changed();
    }, tried.length === 3 ? 'main' : '', { try: '' }); go.disabled = tried.length < 3;
    const picks = h('div', 'part-picks', PARTS.map((id) => { const b = h('button', 'pick-row', materialPicture(pictures, id), h('span', '', h('b', '', db.materials[id].name)), h('b', 'much', String(Math.max(0, left(id))))); b.type = 'button'; b.dataset.part = id; b.disabled = left(id) < 1 || tried.length > 2; b.addEventListener('click', () => { tried.push(id); render(); }); return b; }));
    s.body.classList.add('two-wide');
    s.body.append(scroller('brews', 'side about-side', h('h4', '', `Recipes: ${c.recipes.filter((id) => R.brew[id]).length} of ${R.brews.length}`), lists((id) => c.recipes.includes(id), (b) => card(b, c.stores, buy('Mix it', b.needs, () => C.brew(db, c, b.id), { brew: b.id }, { said: `${b.name} is in the stores. Pack it at the gate.` }), c.stores[b.id]))),
      h('div', 'side', h('h4', '', 'Try something'), h('div', 'try', pot, go), picks, foot));
    return s.el;
  }
  return { mix, research, forget: () => { tried = []; }, page: (id) => { const b = R.brew[id]; if (!b) return h('span', 'page-found', h('span', 'portrait stuff', icon('page')), h('b', '', db.builds.kind[id.split('/')[1]].name), h('span', '', 'How to make its last step, at the workbench')); return h('span', 'page-found', materialPicture(pictures, id), h('b', '', b.name), h('span', '', b.does)); }, close };
}
