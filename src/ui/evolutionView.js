// The evolution station: pick a planted crop, an exposure and a strength; see who survives and
// what the new strain looks like next to its parent; keep it or let it go.

import { FUND_NAMES } from '../core/vec.js';
import { cardOf, variantOf, stored, hasUnlock, exposeCrop, keepStrain, discardStrain, exposureCost, maxExposure, evolutionRng } from '../core/home.js';
import { decode } from '../core/decoder.js';
import { forecast, materialExposure, creatureExposure, describeChanges } from '../core/evolution.js';
import { cardElement } from './card.js';

const h = (tag, cls, text) => {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text != null) e.textContent = text;
  return e;
};
const button = (text, fn, cls = '') => { const b = h('button', cls, text); b.addEventListener('click', fn); return b; };

const SURVIVAL_TEXT = {
  most: 'Most of the crop should come through.',
  half: 'Expect to lose a good part of the crop.',
  few: 'Only a few are likely to survive.',
  none: 'Almost certainly fatal to the whole crop.',
};
const SIZE_TEXT = { small: 'a slight change', medium: 'a clear change', large: 'a dramatic change' };
const STRENGTH_TEXT = { 0.5: 'Light', 1: 'Normal', 1.5: 'Strong', 2: 'Overwhelming' };

/**
 * @param ctx { db, seed, getHome(), getJournal(), onChange(), onClose?() }
 */
export function createEvolutionStation(parent, ctx) {
  const { db } = ctx;
  const root = h('div', 'evo');
  root.id = 'evolution';
  root.hidden = true;
  parent.append(root);
  // What the player has picked so far, and what happened last (for a crop that died out).
  const pick = { plot: null, source: '', intensity: 1 };
  let last = null;

  const strengths = () => {
    const E = db.tuning.evolution, out = [];
    for (let v = E.intensityMin; v <= E.intensityMax + 1e-9; v += E.intensityStep) out.push(Math.round(v * 100) / 100);
    return out;
  };
  const parseSource = (value) => { const [kind, id] = value.split(':'); return kind && id ? { kind, id } : null; };
  const exposureOf = (home, source) => (source.kind === 'material' ? materialExposure(db, source.id) : creatureExposure(cardOf(db, home, source.id), source.id));

  function decision(home) {
    const p = home.pendingStrain;
    const species = db.species[p.variant.speciesId];
    const parentCard = cardOf(db, home, p.parentId), childCard = decode(db, species, p.variant);
    const box = h('div', 'evo-result');
    box.append(h('div', 'evo-lead', `${p.survivors} of ${p.crop ?? 10} survived the ${p.exposureName.toLowerCase()} and bred: ${SIZE_TEXT[p.size] || 'a change'}.`));
    for (const id of p.newTraits || []) box.append(h('div', 'evo-new', `✨ New trait: ${db.effects[id].icon || ''} ${db.effects[id].name}. It keeps this for good.`));

    const cards = h('div', 'evo-cards');
    const left = h('div', 'evo-side'); left.append(h('h4', '', 'Parent'), cardElement(db, parentCard));
    const right = h('div', 'evo-side'); right.append(h('h4', '', 'New strain'), cardElement(db, childCard));
    const middle = h('div', 'evo-changes');
    middle.append(h('h4', '', 'What changed'));
    const changes = describeChanges(db, parentCard, childCard);
    if (!changes.length) middle.append(h('div', 'muted', 'Nothing you can see yet.'));
    for (const c of changes) middle.append(h('div', `evo-change ${c.kind}`, `${c.kind === 'up' ? '▲' : c.kind === 'down' ? '▼' : c.kind === 'new' ? '✚' : '✖'} ${c.text}`));
    cards.append(left, middle, right);
    box.append(cards);

    const name = h('input', 'evo-name');
    name.type = 'text'; name.maxLength = 40; name.value = p.variant.name; name.id = 'evo-name';
    const keep = button(`Keep as a new strain (${p.survivors} member${p.survivors === 1 ? '' : 's'})`, () => {
      keepStrain(db, home, ctx.getJournal(), name.value);
      last = null;
      ctx.onChange(); render();
    }, 'big'); keep.id = 'evo-keep';
    const drop = button('Discard', () => { discardStrain(home); last = null; ctx.onChange(); render(); }); drop.id = 'evo-discard';
    const tools = h('div', 'evo-tools');
    tools.append(h('span', 'muted', 'Name'), name, keep, drop);
    box.append(tools);
    return box;
  }

  function setup(home) {
    const box = h('div', 'evo-setup');
    const planted = home.plots.map((p, i) => ({ p, i })).filter(({ p }) => p.variantId);
    if (!planted.some(({ i }) => i === pick.plot)) pick.plot = planted.length ? planted[0].i : null;

    const controls = h('div', 'evo-controls');
    const side = h('div', 'evo-side');

    // Crop.
    const plotSel = h('select'); plotSel.id = 'evo-plot';
    for (const { p, i } of planted) plotSel.append(new Option(`${db.plotTypes[p.type].name} ${i + 1}: ${cardOf(db, home, p.variantId).name} (crop of ${db.plotTypes[p.type].crop})`, String(i)));
    if (pick.plot != null) plotSel.value = String(pick.plot);
    plotSel.addEventListener('change', () => { pick.plot = Number(plotSel.value); render(); });

    // Exposure.
    const srcSel = h('select'); srcSel.id = 'evo-source';
    srcSel.append(new Option('Choose…', ''));
    for (const [id, n] of Object.entries(home.storage.materials)) if (n > 0) srcSel.append(new Option(`${db.materials[id].name} ×${n}`, `material:${id}`));
    if (hasUnlock(home, 'creatureExposure')) {
      for (const id of Object.keys(home.storage.creatures)) if (stored(home, id) > 0) srcSel.append(new Option(`A living ${cardOf(db, home, id).name} (uses one)`, `creature:${id}`));
    }
    if (![...srcSel.options].some((o) => o.value === pick.source)) pick.source = '';
    srcSel.value = pick.source;
    srcSel.addEventListener('change', () => { pick.source = srcSel.value; render(); });

    // Strength.
    const top = maxExposure(db, home);
    if (pick.intensity > top) pick.intensity = top;
    const strSel = h('select'); strSel.id = 'evo-strength';
    for (const v of strengths()) {
      const o = new Option(`${STRENGTH_TEXT[v] || v}${v > top ? ' (locked)' : ''}`, String(v));
      o.disabled = v > top;
      strSel.append(o);
    }
    strSel.value = String(pick.intensity);
    strSel.addEventListener('change', () => { pick.intensity = Number(strSel.value); render(); });

    const field = (label, control) => { const f = h('label', 'evo-field'); f.append(h('span', 'muted', label), control); return f; };
    controls.append(field('Crop', plotSel), field('Expose it to', srcSel), field('Strength', strSel));

    const source = parseSource(pick.source);
    const hint = h('div', 'evo-forecast');
    let ready = false;
    if (pick.plot == null) {
      hint.append(h('div', 'muted', 'Plant a plot first: the station works on a whole crop of one strain.'));
    } else {
      const parentId = home.plots[pick.plot].variantId, variant = variantOf(db, home, parentId);
      side.append(h('h4', '', 'The crop'), cardElement(db, cardOf(db, home, parentId)));
      if (!source) {
        hint.append(h('div', 'muted', Object.values(home.storage.materials).some((n) => n > 0)
          ? 'Choose what to expose the crop to.'
          : 'You have no materials yet. Gather some in the wild (E near a glinting node) and bring them home.'));
      } else {
        const exposure = exposureOf(home, source);
        const f = forecast(db, db.species[variant.speciesId], variant, exposure, pick.intensity);
        const cost = source.kind === 'material' ? exposureCost(db, pick.intensity) : 1;
        const have = source.kind === 'material' ? home.storage.materials[source.id] || 0 : stored(home, source.id);
        hint.append(h('div', f.harmful ? 'evo-harm' : 'evo-benign', f.harmful ? `${exposure.name} is harmful to them.` : `${exposure.name} does them little harm.`));
        hint.append(h('div', '', SURVIVAL_TEXT[f.survival]));
        hint.append(h('div', '', f.toward
          ? `Survivors of something harmful lean toward what resists it: here, ${FUND_NAMES[f.toward]}.`
          : `Survivors of something mild take after it: here, toward ${exposure.name.toLowerCase()}.`));
        hint.append(h('div', have >= cost ? 'muted' : 'evo-harm', source.kind === 'material'
          ? `Uses ${cost} ${exposure.name.toLowerCase()} (you have ${have}) and the whole crop.`
          : `Uses one ${exposure.name} and the whole crop.`));
        ready = have >= cost;
      }
    }
    const go = button('Expose the crop', () => {
      const result = exposeCrop(db, home, evolutionRng(ctx.seed, home), pick.plot, source, pick.intensity);
      last = result;
      ctx.onChange(); render();
    }, 'big'); go.id = 'evo-go';
    go.disabled = !ready;

    const left = h('div', 'evo-left');
    left.append(controls, hint, go);
    if (last && last.error) left.append(h('div', 'evo-harm', last.error));
    else if (last && !last.child) left.append(h('div', 'evo-lost', `None of the ${last.crop} survived the ${last.exposure.name.toLowerCase()}. The crop is lost and the plot is empty.`));
    left.append(h('div', 'muted home-note', 'Evolving uses up the crop and empties the plot; the creatures in storage are not touched. A strain keeps its body and its innate traits whatever you do to it, so some weaknesses can be reduced but never bred out.'));
    box.append(left, side);
    return box;
  }

  function render() {
    const home = ctx.getHome();
    const head = h('div', 'evo-head');
    const close = button('Back to home', () => api.close()); close.id = 'evo-close';
    head.append(h('h2', '', 'Evolution station'), h('span', 'muted', home.pendingStrain ? 'A new strain is waiting for your decision.' : 'Expose a crop to something and breed from the survivors.'), close);
    root.replaceChildren(head, home.pendingStrain ? decision(home) : setup(home));
  }

  const api = {
    get isOpen() { return !root.hidden; },
    open(plotIndex = null) { if (plotIndex != null) pick.plot = plotIndex; last = null; root.hidden = false; render(); },
    close() { root.hidden = true; ctx.onClose?.(); },
    render,
  };
  return api;
}
