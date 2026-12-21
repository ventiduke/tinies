// The sack on screen: the top three creatures that go out next (bottom centre), the side panel
// listing everything as small cards with agitation meters, and the full card of the top creature.

import { FUND_COLORS } from '../core/vec.js';
import { activeStatuses } from '../core/combat.js';
import { capacity, containment, totalWeight, itemWeight } from '../core/sack.js';
import { cardElement, compositionBar } from './card.js';

const h = (tag, cls, text) => {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text != null) e.textContent = text;
  return e;
};
const setText = (el, text) => { if (el.textContent !== text) el.textContent = text; };

const unitsOf = (item) => {
  const n = item.card.body.swarmSize;
  return n > 1 ? Math.max(1, Math.ceil(item.rt.hp / (item.card.stats.health / n) - 1e-9)) : 1;
};
const label = (item) => (item.card.body.swarmSize > 1 ? `${item.card.name} ×${unitsOf(item)}` : item.card.name);

export function causeText(db, cause) {
  if (!cause) return '';
  const other = cause.other.card.name;
  if (cause.kind === 'reaction') return `${cause.effect.icon} ${cause.effect.name} building with ${other}`;
  if (cause.kind === 'eat') return `🍖 eyeing ${other}`;
  return `😱 scared of ${other}`;
}

export function createSackPanel(db, sim) {
  const S = db.tuning.sack;

  // Side panel.
  const weightText = h('span', 'sack-weight');
  const weightFill = h('i');
  const patchText = h('div', 'sack-patches');
  const list = h('div', 'sack-list');
  const materials = h('div', 'sack-materials');
  const empty = h('div', 'muted sack-empty', 'Empty. Scoop creatures with E, or add some from the debug panel (`).');
  const panel = h('div', 'sack-panel');
  panel.id = 'sack-panel';
  const head = h('div', 'sack-head');
  head.append(h('b', '', 'Sack'), weightText);
  const weightBar = h('div', 'sack-bar');
  weightBar.append(weightFill);
  panel.append(head, weightBar, patchText, list, empty, materials);

  // The hand.
  const handEl = h('div', 'hand');
  handEl.id = 'hand';
  const slots = [];
  for (let i = 0; i < S.handSize; i++) {
    const key = h('b', '', String(i + 1)), name = h('span', 'hand-name'), icons = h('span', 'hand-icons'), eat = h('span', 'hand-eat');
    const el = h('div', 'hand-slot');
    el.append(key, name, icons, eat);
    handEl.append(el);
    slots.push({ el, name, icons, eat });
  }
  const hint = h('div', 'hand-hint');
  handEl.append(hint);

  // Full card of the creature on top (the one G eats).
  const heldCard = h('div', 'held-card');
  heldCard.id = 'held-card';
  let heldKey = '';

  const rows = new Map(); // item id -> row
  let orderKey = '';

  function makeRow(item) {
    const el = h('div', 'sack-row');
    const key = h('b', 'sack-key');
    const name = h('span', 'sack-name'), icons = h('span', 'sack-icons'), weight = h('span', 'sack-w');
    const top = h('div', 'sack-top');
    top.append(name, icons, weight);
    const hp = h('i'), en = h('i'), ag = h('i'), esc = h('i');
    const meters = h('div', 'sack-meters');
    const hpBar = h('div', 'm hp'), enBar = h('div', 'm en');
    hpBar.append(hp); enBar.append(en);
    meters.append(hpBar, enBar);
    const agBar = h('div', 'm ag'), escBar = h('div', 'm esc');
    agBar.append(ag); escBar.append(esc);
    const cause = h('div', 'sack-cause');
    const main = h('div', 'sack-main');
    const chips = h('div', 'sack-chips');
    main.append(top, compositionBar(item.card), meters, chips, agBar, escBar, cause);
    el.append(key, main);
    const row = { el, key, name, icons, weight, hp, en, ag, esc, agBar, escBar, cause, chips, cardKey: '' };
    return row;
  }

  function chipsFor(row, item) {
    const c = item.card;
    const key = `${c.name}|${c.hitStatuses.join()}|${c.eatEffect}|${c.payoff}|${c.isPredator}`;
    if (row.cardKey === key) return;
    row.cardKey = key;
    row.el.style.setProperty('--dom', FUND_COLORS[c.dominant]);
    const parts = [];
    parts.push(c.hitStatuses.length ? `hits ${c.hitStatuses.map((id) => db.effects[id].icon).join('')}` : 'no status');
    if (c.payoff) parts.push(`full ${db.effects[c.payoff].icon}`);
    const eat = (c.eatEffect ? db.effects[c.eatEffect].icon : '') + (c.eatStatus ? db.effects[c.eatStatus].icon : '');
    if (eat) parts.push(`eat ${eat}`);
    if (c.isPredator) parts.push('🍖');
    row.chips.textContent = parts.join(' · ');
    row.chips.title = [
      c.hitStatuses.length ? `Hits apply ${c.hitStatuses.map((id) => db.effects[id].name).join(', ')}` : 'Hits apply no status',
      c.payoff ? `When full: ${db.effects[c.payoff].name}` : '',
      c.eatEffect ? `Eat: ${db.effects[c.eatEffect].name}` : '',
      c.isPredator ? 'Predator' : '',
    ].filter(Boolean).join('. ');
  }

  return {
    panel, hand: handEl, heldCard,

    update() {
      const sack = sim.sack, items = sack.items;
      const cap = capacity(db, sack), w = totalWeight(sack);
      setText(weightText, `${w.toFixed(1)} / ${cap} weight`);
      weightFill.style.width = `${Math.min(100, (w / cap) * 100)}%`;
      weightFill.className = w / cap > 0.85 ? 'heavy' : '';
      setText(patchText, sack.patches.length
        ? `${sack.patches.map((id) => db.patches[id].name).join(', ')} patch · containment ${containment(db, sack).toFixed(1)}`
        : `containment ${containment(db, sack).toFixed(1)}`);
      empty.style.display = items.length ? 'none' : '';
      const mats = Object.entries(sack.materials).filter(([, n]) => n > 0);
      setText(materials, mats.length ? `Materials: ${mats.map(([id, n]) => `${db.materials[id].name} ×${n}`).join(', ')}` : '');
      materials.style.display = mats.length ? '' : 'none';

      // Rebuild the order only when it changes.
      const key = items.map((it) => it.id).join();
      if (key !== orderKey) {
        orderKey = key;
        const live = new Set(items.map((it) => it.id));
        for (const [id, row] of rows) if (!live.has(id)) { row.el.remove(); rows.delete(id); }
        for (const it of items) {
          let row = rows.get(it.id);
          if (!row) { row = makeRow(it); rows.set(it.id, row); }
          list.append(row.el);
        }
      }

      items.forEach((it, i) => {
        const row = rows.get(it.id);
        chipsFor(row, it);
        const inHand = i < S.handSize;
        row.el.classList.toggle('in-hand', inHand);
        row.el.classList.toggle('agitated', it.agitation > 0.66);
        setText(row.key, inHand ? String(i + 1) : '');
        setText(row.name, label(it));
        const buffs = Object.keys(it.rt.buffs).map((id) => db.effects[id]?.icon || '').join('');
        setText(row.icons, activeStatuses(it.rt).map((s) => db.effects[s.id].icon).join('') + buffs);
        setText(row.weight, itemWeight(it).toFixed(1));
        row.hp.style.width = `${Math.max(0, (it.rt.hp / it.rt.maxHp) * 100)}%`;
        row.en.style.width = `${it.card.energyCapacity > 0 ? Math.min(100, (it.rt.energy / it.card.energyCapacity) * 100) : 0}%`;
        row.agBar.style.display = it.agitation > 0.005 ? '' : 'none';
        row.ag.style.width = `${Math.min(100, it.agitation * 100)}%`;
        row.escBar.style.display = it.escape > 0.005 ? '' : 'none';
        row.esc.style.width = `${Math.min(100, it.escape * 100)}%`;
        const why = [causeText(db, it.cause), it.card.intensity > containment(db, sack) ? '⛓️ straining at the sack' : ''].filter(Boolean).join(' · ');
        setText(row.cause, why);
        row.cause.style.display = why ? '' : 'none';
      });

      // Up next: the top three.
      const waiting = sack.deployCd > 0;
      slots.forEach((slot, i) => {
        const it = items[i];
        slot.el.classList.toggle('empty', !it);
        slot.el.classList.toggle('ready', !!it && !waiting);
        slot.el.classList.toggle('top', !!it && i === 0);
        if (!it) { setText(slot.name, '—'); setText(slot.icons, ''); setText(slot.eat, ''); return; }
        slot.el.style.setProperty('--dom', FUND_COLORS[it.card.dominant]);
        setText(slot.name, label(it));
        setText(slot.icons, activeStatuses(it.rt).map((s) => db.effects[s.id].icon).join('') + Object.keys(it.rt.buffs).map((id) => db.effects[id]?.icon || '').join(''));
        const c = it.card;
        const gives = [c.eatStatus ? `${db.effects[c.eatStatus].icon} shots` : '', c.eatEffect ? db.effects[c.eatEffect].icon : ''].filter(Boolean).join(' ');
        setText(slot.eat, i === 0 && gives && !sim.yard ? `G eat: ${gives}` : '');
      });
      setText(empty, sim.yard ? 'Empty. Pick creatures up in the meadow with E, or pack at the bench by the gate.' : 'Empty. Scoop creatures with E, or add some from the debug panel (`).');
      setText(hint, sim.yard ? (items.length ? 'Packed for the next run · click: let the top one out' : 'Sack empty · E: pick a creature up, or pack at the bench')
        : !items.length ? 'Sack empty · right-click: attack · E: scoop them back'
        : 'Click: throw these · 1–3: throw one · G: eat the top · Space: jumble');

      // Full card for the creature on top.
      const topItem = items[0] || null;
      const hk = topItem ? `${topItem.id}:${topItem.card.name}:${topItem.card.hitStatuses.join()}:${topItem.card.intensity}` : '';
      if (hk !== heldKey) {
        heldKey = hk;
        heldCard.replaceChildren(...(topItem ? [h('div', 'held-title', 'Top of the sack'), cardElement(db, topItem.card)] : []));
      }
    },
  };
}
