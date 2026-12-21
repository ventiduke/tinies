// Creature card: what players plan around. Built from a decoded Card; never shows the
// vector as numbers (the debug lab does that separately).

import { FUNDS, FUND_NAMES, FUND_COLORS } from '../core/vec.js';

const el = (tag, cls, text) => {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text != null) e.textContent = text;
  return e;
};

const LOCOMOTION = { walk: 'Walker', crawl: 'Crawler', fly: 'Flyer', burrow: 'Burrower', float: 'Floater' };
const ATTACK = { melee: 'melee', ranged: 'ranged', pulse: 'area pulse', none: 'no attack' };
const MAX_INTENSITY = 2.5;

function effectChip(db, id, cls = '') {
  const e = db.effects[id];
  const chip = el('span', `chip ${cls}`, `${e.icon} ${e.name}`);
  chip.title = e.does;
  chip.style.setProperty('--chip', e.color);
  return chip;
}

function fundChip(f) {
  const chip = el('span', 'chip fund', FUND_NAMES[f]);
  chip.style.setProperty('--chip', FUND_COLORS[f]);
  return chip;
}

/** Four-colour bar: segment widths are the N/L/M/S mix, total length is intensity. */
export function compositionBar(card) {
  const track = el('div', 'compbar');
  const fill = el('div', 'compbar-fill');
  fill.style.width = `${Math.min(100, (card.intensity / MAX_INTENSITY) * 100)}%`;
  FUNDS.forEach((f, i) => {
    const seg = el('span');
    seg.style.flex = `${card.composition[i]} 0 0`;
    seg.style.background = FUND_COLORS[f];
    seg.title = FUND_NAMES[f];
    fill.append(seg);
  });
  track.append(fill);
  return track;
}

function pips(n) {
  const wrap = el('span', 'pips');
  for (let i = 1; i <= 5; i++) wrap.append(el('i', i <= n ? 'on' : ''));
  return wrap;
}

function row(label, ...content) {
  const r = el('div', 'card-row');
  r.append(el('span', 'card-label', label));
  const v = el('span', 'card-value');
  for (const c of content.flat()) v.append(c instanceof Node ? c : document.createTextNode(c));
  r.append(v);
  return r;
}

/** Build a card element. `compact` gives the small form used in lists (sack panel, hotbar). */
export function cardElement(db, card, { compact = false } = {}) {
  const root = el('div', `card${compact ? ' compact' : ''}`);
  root.style.setProperty('--dom', FUND_COLORS[card.dominant]);

  const head = el('div', 'card-head');
  head.append(el('span', 'card-name', card.name));
  const sub = card.name !== card.speciesName ? `${card.speciesName} · gen ${card.generation}` : `gen ${card.generation}`;
  head.append(el('span', 'card-sub', sub));
  root.append(head, compositionBar(card));

  const swarm = card.body.swarmSize > 1 ? `Swarm of ${card.body.swarmSize} · ` : '';
  root.append(el('div', 'card-body', `${swarm}${LOCOMOTION[card.body.locomotion] || card.body.locomotion} · ${ATTACK[card.body.attackStyle]}`));

  if (compact) {
    const line = el('div', 'card-chips');
    if (card.hitStatuses.length) card.hitStatuses.forEach((id) => line.append(effectChip(db, id)));
    else line.append(el('span', 'muted', 'no status'));
    root.append(line);
    return root;
  }

  const stats = el('div', 'card-stats');
  for (const k of ['speed', 'health', 'shield', 'damage', 'range']) {
    const s = el('div', 'stat');
    s.append(el('span', 'card-label', k), pips(card.pips[k] || 0));
    stats.append(s);
  }
  root.append(stats);

  const none = () => el('span', 'muted', 'none');
  root.append(row('Hits apply', card.hitStatuses.length ? card.hitStatuses.map((id) => effectChip(db, id)) : none()));

  const feeds = card.feedsOn.map((id) => effectChip(db, id, 'soft'));
  if (card.isPredator) feeds.push(el('span', 'chip soft', '🍖 smaller creatures'));
  root.append(row('Feeds on', feeds.length ? feeds : none()));
  root.append(row('When full', card.payoff ? effectChip(db, card.payoff) : none()));

  const drawn = card.feedsOn.slice(0, 2).map((id) => db.effects[id].name.toLowerCase());
  if (card.isPredator) drawn.push('prey');
  const threat = db.tuning.drives.threatMultiplier;
  const flees = FUNDS.filter((f) => card.matchups && card.matchups.incoming[f] >= threat).map((f) => `${FUND_NAMES[f]}-heavy things`);
  root.append(row('Drawn to', drawn.length ? drawn.join(', ') : 'nothing in particular'));
  root.append(row('Flees from', flees.length ? flees.join(', ') : 'very little'));

  root.append(row('Strong vs', card.strongAgainst.length ? card.strongAgainst.map(fundChip) : none()));
  root.append(row('Weak vs', card.weakAgainst.length ? card.weakAgainst.map(fundChip) : none()));

  const eat = [];
  if (card.eatEffect) eat.push(effectChip(db, card.eatEffect));
  if (card.eatStatus) eat.push(el('span', 'muted', `${card.eatEffect ? ' and ' : ''}you get ${db.effects[card.eatStatus].name}`));
  root.append(row('Eat effect', eat.length ? eat : none()));

  const tags = el('div', 'card-tags');
  for (const id of card.innateTraits) {
    const t = el('span', 'tag', db.traits[id].name);
    t.title = db.traits[id].does;
    tags.append(t);
  }
  for (const id of card.acquiredTraits) {
    const t = el('span', 'tag acquired', `+ ${db.effects[id].name}`);
    t.title = `Acquired through evolution: ${db.effects[id].does}`;
    tags.append(t);
  }
  root.append(tags);
  return root;
}
