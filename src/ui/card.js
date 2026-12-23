// The full card of a creature: what players plan around. Built from a decoded Card; it never shows
// the vector as numbers (the debug lab does that separately).

import { FUNDS, FUND_NAMES, FUND_COLORS } from '../core/vec.js';
import { icon, badge } from './icons.js';
import { h, portraitOf } from './parts.js';

const LOCOMOTION = { walk: 'Walks', crawl: 'Crawls', fly: 'Flies', burrow: 'Burrows', float: 'Floats' };
const ATTACK = { melee: 'fights close up', ranged: 'shoots', pulse: 'hits all around it', none: 'does not attack' };
const MOVES = {
  burst: 'Bursts, hitting everything around it', dash: 'Runs straight through whatever is in its way', hop: 'Leaps, and lands hard',
  flit: 'Darts from one target to the next', latch: 'Holds on to one target and keeps biting',
};
const MAX_INTENSITY = 2.5;

const effect = (db, id) => { const e = h('span', 'eff', badge(db, id, { size: 18 }), db.effects[id].name); e.title = db.effects[id].does || ''; return e; };
const fund = (f) => { const e = h('span', 'fund', FUND_NAMES[f]); e.style.setProperty('--c', FUND_COLORS[f]); return e; };
const plain = (text) => h('span', 'plain', text);

/** What a signature move does, in words. */
export function moveText(db, card) {
  const m = card.move;
  if (!m) return '';
  const patch = m.patch && card.hitStatus ? `, leaving ${db.effects[card.hitStatus].name.toLowerCase()} ground` : '';
  return `${MOVES[m.kind] || ''}${m.stun ? ', and stuns' : ''}${patch}.`;
}

/** Four-colour bar: segment widths are the N/L/M/S mix, total length is intensity. */
export function compositionBar(card) {
  const fill = h('div', 'compbar-fill', FUNDS.map((f, i) => { const s = h('span'); s.style.flex = `${card.composition[i]} 0 0`; s.style.background = FUND_COLORS[f]; s.title = FUND_NAMES[f]; return s; }));
  fill.style.width = `${Math.min(100, (card.intensity / MAX_INTENSITY) * 100)}%`;
  return h('div', 'compbar', fill);
}

const row = (label, items, none = 'nothing') => h('div', 'card-row', h('span', 'card-label', label), h('span', 'card-value', items.length ? items : plain(none)));

/** Build a card element. `portrait(speciesId, color)` gives its picture; without one it has only words. */
export function cardElement(db, card, { portrait = null } = {}) {
  const root = h('article', 'card');
  root.style.setProperty('--dom', FUND_COLORS[card.dominant]);
  if (portrait) root.append(h('div', 'card-top', portraitOf(portrait, card.speciesId, card), h('div', 'card-marks', card.hitStatuses.map((id) => badge(db, id, { size: 30 })))));
  root.append(compositionBar(card));

  const n = card.body.swarmSize, strain = card.name !== card.speciesName;
  root.append(h('div', 'card-head', h('b', 'card-name', card.name), h('span', 'card-sub', `${strain ? `${card.speciesName}, generation ${card.generation}. ` : ''}${n > 1 ? `Swarm of ${n}. ` : ''}${LOCOMOTION[card.body.locomotion] || card.body.locomotion}, ${ATTACK[card.body.attackStyle]}.`)));
  if (card.move) root.append(h('div', 'card-move', h('b', '', card.move.name), h('span', '', moveText(db, card))));

  root.append(h('div', 'card-stats', ['speed', 'health', 'shield', 'damage', 'range'].map((k) => h('div', 'stat', h('span', 'card-label', k), h('span', 'pips', [1, 2, 3, 4, 5].map((i) => h('i', i <= (card.pips[k] || 0) ? 'on' : '')))))));

  const feeds = card.feedsOn.map((id) => effect(db, id));
  if (card.isPredator) feeds.push(h('span', 'eff', icon('prey'), 'smaller creatures'));
  const threat = db.tuning.drives.threatMultiplier;
  const flees = FUNDS.filter((f) => card.matchups && card.matchups.incoming[f] >= threat).map(fund);
  root.append(
    row('Hits leave', card.hitStatuses.map((id) => effect(db, id))),
    row('Feeds on', feeds),
    row('When full', card.payoff ? [effect(db, card.payoff)] : []),
    row('Strong against', card.strongAgainst.map(fund)),
    row('Weak against', card.weakAgainst.map(fund)),
    row('Flees from', flees, 'very little'),
    row('If you eat it', [card.eatEffect, card.eatStatus].filter(Boolean).map((id) => effect(db, id))),
  );
  const tag = (name, does, cls = '') => { const t = h('span', `tag ${cls}`.trim(), name); t.title = does; return t; };
  const tags = [...card.innateTraits.map((id) => tag(db.traits[id].name, db.traits[id].does)), ...card.acquiredTraits.map((id) => tag(`+ ${db.effects[id].name}`, `Won through evolution: ${db.effects[id].does}`, 'won'))];
  if (tags.length) root.append(h('div', 'card-tags', tags));
  return root;
}
