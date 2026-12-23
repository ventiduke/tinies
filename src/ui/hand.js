// The deck on screen: the three creatures in the hand, the one climbing up, the pile under them,
// the fuel, and who is out in the world. It only reads the state.

import { FUND_COLORS } from '../core/vec.js';
import { activeStatuses, reactionCheck, makeHit } from '../core/combat.js';
import { reactionTier } from '../core/journal.js';
import { capacity, totalWeight, hand, pile, fuelMax, kindLimit, kindsIn, bestFuel } from '../core/sack.js';
import { icon, badge } from './icons.js';

export const h = (tag, cls, ...kids) => {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  e.append(...kids);
  return e;
};
export const setText = (el, text) => { if (el.textContent !== text) el.textContent = text; };
const setClass = (el, name, on) => { if (el.classList.contains(name) !== !!on) el.classList.toggle(name, !!on); };
const setVar = (el, name, value) => { if (el.style.getPropertyValue(name) !== value) el.style.setProperty(name, value); };

export const unitsOf = (item) => {
  const n = item.card.body.swarmSize;
  return n > 1 ? Math.max(1, Math.ceil(item.rt.hp / (item.card.stats.health / n) - 1e-9)) : 1;
};

export function causeText(db, cause) {
  if (!cause) return '';
  const other = cause.other.card.name;
  if (cause.kind === 'reaction') return `Something is building up with ${other}`;
  if (cause.kind === 'eat') return `Eyeing ${other}`;
  return `Scared of ${other}`;
}

/** A creature's picture on its own colour. `portrait(speciesId, color)` gives the address. */
export function portraitOf(portrait, speciesId, card) {
  const color = FUND_COLORS[card.dominant], url = portrait(speciesId, color), box = h('span', 'portrait');
  box.style.setProperty('--dom', color);
  if (url) { const img = h('img'); img.src = url; img.alt = ''; img.draggable = false; box.append(img); }
  return box;
}

/** Which reaction a throw of `card` would set off on `target` now, if the player has worked that one out. */
export function knownReaction(db, journal, target, card) {
  if (!target || target.rt.reactionCd > 0) return null;
  const check = reactionCheck(db, activeStatuses(target.rt), makeHit(db, card));
  if (!check?.reaction) return null;
  const tier = reactionTier(db, journal, check.reaction.id);
  return tier === 'observed' || tier === 'understood' ? { id: check.reaction.id, ripe: Math.min(1, check.power) } : null;
}

export function createHand(db, sim, portrait) {
  const S = db.tuning.sack;
  const root = h('div'); root.id = 'hand';

  // Fuel, at the left.
  const fuelFill = h('i'), fuelText = h('b'), feedKey = h('kbd', '', 'T'), feedText = h('span');
  const fuel = h('div', 'fuel', h('div', 'fuel-tube', fuelFill, icon('fuel')), h('div', 'fuel-words', fuelText, h('div', 'fuel-feed', feedKey, feedText)));

  // The cards.
  const row = h('div', 'cards'), slots = [];
  for (let i = 0; i < S.handSize; i++) {
    const body = h('div', 'hcard-body'), key = h('kbd', '', String(i + 1)), combo = h('div', 'combo'), climb = h('div', 'climb');
    const el = h('div', 'hcard', climb, body, key, combo);
    row.append(el);
    slots.push({ el, body, combo, climb, key: '', climbKey: '', comboKey: '', hp: null });
  }

  // The pile, at the right: who comes next, then how many are under it.
  const nextUp = h('div', 'pile-next'), more = h('span', 'pile-more'), kinds = h('span'), weight = h('span');
  const pileEl = h('div', 'pile', h('div', 'pile-title', 'Next'), h('div', 'pile-row', nextUp, more), h('div', 'pile-facts', kinds, weight));
  root.append(fuel, row, pileEl);

  // Who is out, down the right side.
  const out = h('div'); out.id = 'out';
  const outTitle = h('div', 'out-title', 'Out there'), outList = h('div', 'out-list'), whistle = h('div', 'out-key', h('kbd', '', 'Q'), ' whistle them back');
  out.append(outTitle, outList, whistle);
  const tokens = new Map();

  const trouble = h('div'); trouble.id = 'sack-trouble';
  let pileKey = '';

  function fill(slot, item) {
    const c = item.card, hp = h('i');
    const marks = h('div', 'hcard-marks', ...c.hitStatuses.map((id) => badge(db, id, { size: 26 })));
    const words = h('div', 'hcard-words', h('b', '', c.name), h('span', '', c.move?.name || ''));
    slot.body.replaceChildren(portraitOf(portrait, item.speciesId, c), marks, words, h('div', 'hcard-hp', hp));
    slot.hp = hp;
    setVar(slot.el, '--dom', FUND_COLORS[c.dominant]);
  }

  return {
    root, out, trouble,
    /** `selected` is the slot F throws; `target` is the creature being looked at. */
    update({ selected = 0, target = null, quiet = false } = {}) {
      const sack = sim.sack, inHand = hand(db, sack), below = pile(sack), atHome = !!sim.yard;
      setClass(root, 'at-home', atHome);
      setClass(root, 'waiting', sack.deployCd > 0);
      const foe = target && target.faction !== 'player' && !quiet ? target : null;

      slots.forEach((slot, i) => {
        const it = inHand[i], key = it ? `${it.id}:${it.card.name}:${it.card.hitStatuses.join()}:${it.card.dominant}` : '';
        if (key !== slot.key) {
          const arrived = key && !slot.key;
          slot.key = key;
          if (it) fill(slot, it); else slot.body.replaceChildren();
          if (arrived) { slot.el.classList.remove('arrive'); void slot.el.offsetWidth; slot.el.classList.add('arrive'); }
        }
        setClass(slot.el, 'empty', !it);
        setClass(slot.el, 'selected', !atHome && i === selected);
        if (it) {
          slot.hp.style.width = `${Math.max(0, (it.rt.hp / it.rt.maxHp) * 100)}%`;
          setClass(slot.el, 'full', it.card.energyCapacity > 0 && Object.keys(it.rt.buffs).length > 0);
          setClass(slot.el, 'upset', it.agitation > 0.5);
        }
        // The next creature climbs up into an empty slot.
        const climbing = !it && sack.draw?.slot === i ? below[0] : null, ck = climbing ? String(climbing.id) : '';
        if (ck !== slot.climbKey) { slot.climbKey = ck; slot.climb.replaceChildren(...(climbing ? [portraitOf(portrait, climbing.speciesId, climbing.card)] : [])); }
        if (climbing) setVar(slot.el, '--k', (1 - sack.draw.left / sack.draw.total).toFixed(3));
        setClass(slot.el, 'climbing', !!climbing);
        setClass(slot.el, 'hungry', !!climbing && sack.fuel <= 0);
        // What it would set off, but only once the player has worked that reaction out.
        const known = it && foe ? knownReaction(db, sim.journal, foe, it.card) : null, word = known ? known.id : '';
        if (word !== slot.comboKey) { slot.comboKey = word; slot.combo.replaceChildren(...(known ? [icon(known.id), db.effects[known.id].name] : [])); if (known) setVar(slot.combo, '--c', db.effects[known.id].color); }
        setClass(slot.el, 'combo-on', !!known);
        if (known) setVar(slot.combo, '--ripe', known.ripe.toFixed(2));
      });

      const pk = below.slice(0, 3).map((it) => it.id).join() + `/${below.length}`;
      if (pk !== pileKey) {
        pileKey = pk;
        nextUp.replaceChildren(...below.slice(0, 3).map((it) => portraitOf(portrait, it.speciesId, it.card)));
        setText(more, below.length > 3 ? `+${below.length - 3}` : '');
      }
      const away = sim.agents.filter((a) => a.faction === 'player' && a.out != null && !a.rt.dead && (a.state === 'active' || a.state === 'thrown'));
      setText(kinds, `${kindsIn(sack, away.map((a) => a.speciesId)).size}/${kindLimit(db, sack)} kinds`);
      setText(weight, `${Math.round(totalWeight(sack))}/${capacity(db, sack)} weight`);

      const k = sack.fuel / fuelMax(db, sack), best = bestFuel(db, sack), portions = Object.values(sack.materials).reduce((n, x) => n + x, 0);
      setVar(fuel, '--k', Math.min(1, k).toFixed(3));
      setClass(fuel, 'low', k < 0.27); setClass(fuel, 'out', sack.fuel <= 0);
      setText(fuelText, sack.fuel <= 0 ? 'Hungry' : 'Fed');
      setText(feedText, best ? `feed (${portions})` : 'nothing to feed');
      setClass(feedKey, 'off', !best);

      const seen = new Set();
      for (const a of away) {
        seen.add(a.id);
        let t = tokens.get(a.id);
        if (!t) { const hp = h('i'); const el = h('div', 'token', portraitOf(portrait, a.speciesId, a.card), h('div', 'token-hp', hp)); t = { el, hp }; tokens.set(a.id, t); outList.append(el); }
        setVar(t.el, '--k', Math.max(0, 1 - a.out / S.outSeconds).toFixed(2));
        setClass(t.el, 'homing', !!a.homing);
        t.hp.style.width = `${Math.max(0, (a.rt.hp / a.rt.maxHp) * 100)}%`;
      }
      for (const [id, t] of tokens) if (!seen.has(id)) { t.el.remove(); tokens.delete(id); }
      setClass(out, 'none', !away.length || atHome);

      // Restless only when the food has run out: say who, and why.
      const worst = sack.items.reduce((w, it) => (it.agitation > 0.25 && it.agitation > (w?.agitation ?? 0) ? it : w), null);
      const strain = sack.items.find((it) => it.escape > 0.3);
      setText(trouble, worst ? `${worst.card.name}: ${causeText(db, worst.cause) || 'restless'}. Feed the sack.` : strain ? `${strain.card.name} is working its way out of the sack` : '');
    },
  };
}
