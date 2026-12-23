// The evolution station: pick a planted crop, an exposure and a strength; see who survives and
// what the new strain looks like next to its parent; keep it or let it go.

import { FUND_NAMES } from '../core/vec.js';
import { cardOf, variantOf, stored, hasUnlock, exposeCrop, keepStrain, discardStrain, exposureCost, maxExposure, evolutionRng } from '../core/home.js';
import { decode } from '../core/decoder.js';
import { forecast, materialExposure, creatureExposure, describeChanges } from '../core/evolution.js';
import { cardElement } from './card.js';
import { h, button, creatureTile, materialTile, sheet, swap, scroller } from './parts.js';
import { badge } from './icons.js';

const SURVIVAL_TEXT = {
  most: 'Most of the crop should come through.',
  half: 'Expect to lose a good part of the crop.',
  few: 'Only a few are likely to survive.',
  none: 'Almost certainly fatal to the whole crop.',
};
const SIZE_TEXT = { small: 'a slight change', medium: 'a clear change', large: 'a dramatic change' };
const STRENGTH_TEXT = { 0.5: 'Light', 1: 'Normal', 1.5: 'Strong', 2: 'Overwhelming' };

/**
 * @param ctx { db, pictures, seed, getHome(), getJournal(), onChange(), onClose?() }
 */
export function createEvolutionStation(parent, ctx) {
  const { db, pictures } = ctx;
  const root = h('div', 'over');
  root.id = 'evolution';
  root.hidden = true;
  parent.append(root);
  root.addEventListener('mousedown', (e) => { if (e.target === root) api.close(); });
  document.addEventListener('keydown', (e) => { if (e.code === 'Escape' && !root.hidden) api.close(); });
  // What the player has picked so far, and what happened last (for a crop that died out).
  const pick = { plot: null, source: '', intensity: 1 };
  let last = null;

  const strengths = () => {
    const E = db.tuning.evolution, out = [];
    for (let v = E.intensityMin; v <= E.intensityMax + 1e-9; v += E.intensityStep) out.push(Math.round(v * 100) / 100);
    return out;
  };
  const fullCard = (card) => cardElement(db, card, { portrait: pictures.creature });
  const parseSource = (value) => { const [kind, id] = value.split(':'); return kind && id ? { kind, id } : null; };
  const exposureOf = (home, source) => (source.kind === 'material' ? materialExposure(db, source.id) : creatureExposure(cardOf(db, home, source.id), source.id));

  function decision(home) {
    const p = home.pendingStrain, parentCard = cardOf(db, home, p.parentId), childCard = decode(db, db.species[p.variant.speciesId], p.variant);
    const changes = describeChanges(db, parentCard, childCard), SIGN = { up: '▲', down: '▼', new: '+' };
    const middle = h('div', 'changes',
      h('p', 'lead', `${p.survivors} of ${p.crop ?? 10} survived the ${p.exposureName.toLowerCase()} and bred. It is ${SIZE_TEXT[p.size] || 'a change'}.`),
      (p.newTraits || []).map((id) => h('div', 'won-trait', badge(db, id, { size: 34 }), h('div', '', h('span', '', 'New trait, for good'), h('b', '', db.effects[id].name)))),
      h('h4', '', 'What changed'),
      changes.length ? changes.map((c) => h('div', `change ${c.kind}`, h('i', '', SIGN[c.kind] || '−'), c.text)) : h('p', 'empty', 'Nothing you can see yet.'));
    const name = h('input', 'name');
    name.type = 'text'; name.maxLength = 40; name.value = p.variant.name; name.id = 'evo-name'; name.setAttribute('aria-label', 'Name of the new strain');
    const keep = button(`Keep ${p.survivors === 1 ? 'it' : `all ${p.survivors}`}`, () => { keepStrain(db, home, ctx.getJournal(), name.value); last = null; ctx.onChange(); render(); }, 'main'); keep.id = 'evo-keep';
    const drop = button('Let them go', () => { discardStrain(home); last = null; ctx.onChange(); render(); }, 'quiet'); drop.id = 'evo-discard';
    const s = sheet('A new strain', 'Compare it with its parent, then keep it or let it go.', () => api.close(), 'wide');
    s.body.classList.add('strain');
    s.body.append(h('div', 'side', h('h4', '', 'Parent'), scroller('parent', 'detail', fullCard(parentCard))), middle, h('div', 'side', h('h4', '', 'New strain'), scroller('child', 'detail', fullCard(childCard))));
    s.el.append(h('footer', 'row', h('label', 'named', 'Name', name), keep, drop));
    return s.el;
  }

  function setup(home) {
    const planted = home.plots.map((p, i) => ({ p, i })).filter(({ p }) => p.variantId);
    if (!planted.some(({ i }) => i === pick.plot)) pick.plot = planted.length ? planted[0].i : null;
    const step = (n, title, ...kids) => h('section', 'step', h('h3', '', h('kbd', '', String(n)), title), ...kids);
    const chosen = (el, on, fn) => { el.classList.toggle('chosen', on); el.setAttribute('aria-pressed', String(on)); el.addEventListener('click', () => { fn(); render(); }); return el; };

    // Crop.
    const crops = planted.length
      ? h('div', 'tiles', planted.map(({ p, i }) => { const t = creatureTile(db, pictures, cardOf(db, home, p.variantId), { sub: `${db.plotTypes[p.type].name} ${i + 1}` }); t.dataset.crop = String(i); return chosen(t, pick.plot === i, () => { pick.plot = i; }); }))
      : h('p', 'empty', 'Nothing is planted. The station works on a whole crop, so plant a garden plot first.');

    // Exposure.
    const sources = [];
    for (const [id, n] of Object.entries(home.storage.materials)) if (n > 0) sources.push([`material:${id}`, materialTile(db, pictures, id, { count: n })]);
    if (hasUnlock(home, 'creatureExposure')) for (const id of Object.keys(home.storage.creatures)) if (stored(home, id) > 0) sources.push([`creature:${id}`, creatureTile(db, pictures, cardOf(db, home, id), { count: stored(home, id), sub: 'uses one' })]);
    if (!sources.some(([v]) => v === pick.source)) pick.source = '';
    const things = sources.length ? h('div', 'tiles', sources.map(([v, t]) => { t.dataset.source = v; return chosen(t, pick.source === v, () => { pick.source = v; }); }))
      : h('p', 'empty', 'You have no materials yet. Gather some in the wild and bring them home.');

    // Strength.
    const top = maxExposure(db, home);
    if (pick.intensity > top) pick.intensity = top;
    const levels = h('div', 'levels', strengths().map((v) => { const b = chosen(button(STRENGTH_TEXT[v] || String(v), () => {}, 'level', { strength: String(v) }), pick.intensity === v, () => { pick.intensity = v; }); b.disabled = v > top; if (v > top) b.title = 'The journal has to open this up first.'; return b; }));

    const source = parseSource(pick.source), hint = h('div', 'forecast');
    let ready = false, side = null;
    if (pick.plot != null) {
      const parentId = home.plots[pick.plot].variantId, variant = variantOf(db, home, parentId);
      side = fullCard(cardOf(db, home, parentId));
      if (source) {
        const exposure = exposureOf(home, source);
        const f = forecast(db, db.species[variant.speciesId], variant, exposure, pick.intensity);
        const cost = source.kind === 'material' ? exposureCost(db, pick.intensity) : 1;
        const have = source.kind === 'material' ? home.storage.materials[source.id] || 0 : stored(home, source.id);
        hint.append(h('b', f.harmful ? 'harm' : 'mild', f.harmful ? `${exposure.name} is harmful to them.` : `${exposure.name} does them little harm.`),
          h('p', '', SURVIVAL_TEXT[f.survival]),
          h('p', '', f.toward ? `Survivors of something harmful lean toward what resists it: here, ${FUND_NAMES[f.toward]}.` : `Survivors of something mild take after it: here, toward ${exposure.name.toLowerCase()}.`),
          h('p', have >= cost ? 'cost' : 'cost harm', source.kind === 'material' ? `Uses ${cost} ${exposure.name.toLowerCase()} (you have ${have}) and the whole crop.` : `Uses one ${exposure.name} and the whole crop.`));
        ready = have >= cost;
      } else hint.append(h('p', '', 'Choose what to expose the crop to, and see what to expect.'));
    }
    const go = button('Expose the crop', () => { last = exposeCrop(db, home, evolutionRng(ctx.seed, home), pick.plot, source, pick.intensity); ctx.onChange(); render(); }, 'main'); go.id = 'evo-go';
    go.disabled = !ready;

    const s = sheet('Evolution station', 'Expose a crop to something, and breed from the ones that come through.', () => api.close(), 'wide');
    s.body.classList.add('lab-bench');
    const lost = last && last.error ? last.error : last && !last.child ? `None of the ${last.crop} survived the ${last.exposure.name.toLowerCase()}. The crop is lost and the bed is empty.` : null;
    s.body.append(scroller('steps', 'steps-list', step(1, 'Choose a crop', crops), step(2, 'Expose it to', things), step(3, 'How strongly', levels)),
      h('div', 'side', lost ? h('p', 'uneasy-note', lost) : null, hint, go, h('p', 'hint', 'This uses up the crop and empties the bed. Creatures in storage are safe. A strain keeps its body and its innate traits, so some weaknesses never breed out.')),
      scroller('crop', 'detail', side));
    return s.el;
  }

  function render() {
    const home = ctx.getHome();
    swap(root, home.pendingStrain ? decision(home) : setup(home));
  }

  const api = {
    get isOpen() { return !root.hidden; },
    open(plotIndex = null) { if (plotIndex != null) pick.plot = plotIndex; last = null; root.hidden = false; render(); },
    close() { if (root.hidden) return; root.hidden = true; ctx.onClose?.(); },
    render,
  };
  return api;
}
