// Debug lab: pick any species, edit its variant's composition and intensity with sliders,
// and watch the card, the affinities and the latent-space viewer update live.

import { FUNDS, FUND_NAMES, FUND_COLORS, scale, sub, sum } from '../core/vec.js';
import { decode, baseVariant, effectiveVector, constraintsFor } from '../core/decoder.js';
import { cardElement } from './card.js';
import { createLatentViewer } from './latent.js';

const h = (tag, attrs = {}, ...kids) => {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (k === 'class') e.className = v; else if (k === 'text') e.textContent = v; else e.setAttribute(k, v);
  }
  e.append(...kids);
  return e;
};

/**
 * @param container element to fill
 * @param ctx { db, variants, onVariantChange(speciesId) }
 *   `variants` maps species id -> the variant currently used for that species everywhere.
 */
export function createLab(container, ctx) {
  const { db, variants } = ctx;
  container.classList.add('lab');

  const select = h('select', { id: 'lab-species' });
  for (const sp of db.speciesList) {
    select.append(h('option', { value: sp.id, text: `${sp.name}${sp.faction === 'wild' ? ' (enemy)' : ''}` }));
  }
  const reset = h('button', { text: 'Reset to species base', id: 'lab-reset' });
  const controls = h('div', { class: 'lab-controls' }, h('label', { text: 'Species ' }, select), reset);

  const sliders = {};
  const readouts = {};
  const sliderBox = h('div', { class: 'lab-sliders' });
  for (const f of FUNDS) {
    const input = h('input', { type: 'range', min: '0', max: '100', step: '1', id: `lab-${f}` });
    input.style.accentColor = FUND_COLORS[f];
    const out = h('span', { class: 'lab-readout' });
    sliders[f] = input; readouts[f] = out;
    sliderBox.append(h('label', { class: 'lab-slider' }, h('span', { class: 'lab-fund', text: FUND_NAMES[f] }), input, out));
  }
  const intensity = h('input', { type: 'range', min: '0.2', max: '3', step: '0.05', id: 'lab-intensity' });
  const intensityOut = h('span', { class: 'lab-readout' });
  sliderBox.append(h('label', { class: 'lab-slider' }, h('span', { class: 'lab-fund', text: 'Intensity' }), intensity, intensityOut));

  const note = h('div', { class: 'muted lab-note' });
  const affBox = h('div', { class: 'lab-aff' });
  const canvas = h('canvas', { class: 'latent', id: 'latent-canvas' });
  const legend = h('div', { class: 'muted lab-note', text: 'Drag to rotate, double-click to toggle spin. Solid rings: statuses. Dashed: control. Dotted: self. Filled: reactions. Circles are your species, squares are enemies.' });
  const cardBox = h('div', { class: 'lab-card' });

  const toggles = h('div', { class: 'lab-controls' });
  const left = h('div', { class: 'lab-col' }, controls, sliderBox, note, h('h4', { text: 'Latent space' }), toggles, canvas, legend);
  const right = h('div', { class: 'lab-col' }, cardBox, h('h4', { text: 'Effect affinities' }), affBox);
  container.append(left, right);

  const viewer = createLatentViewer(canvas, db);
  let showSpecies = true;
  for (const [kind, label] of [['status', 'Statuses'], ['control', 'Control'], ['self', 'Self'], ['reaction', 'Reactions'], ['species', 'Species']]) {
    const box = h('input', { type: 'checkbox', 'data-kind': kind });
    box.checked = true;
    box.addEventListener('change', () => {
      if (kind === 'species') { showSpecies = box.checked; render(); } else viewer.setKindVisible(kind, box.checked);
    });
    toggles.append(h('label', {}, box, ` ${label}`));
  }
  const speciesDots = () => db.speciesList.map((sp) => ({
    name: sp.name, enemy: sp.faction === 'wild',
    composition: effectiveVector(db, sp, variants[sp.id] || baseVariant(sp)).composition,
  }));

  const current = () => db.species[select.value];
  const variantOf = (sp) => (variants[sp.id] ||= baseVariant(sp));

  /** Move the sliders to show a variant's effective vector. */
  function syncSliders() {
    const sp = current();
    const { composition: c, intensity: I } = effectiveVector(db, sp, variantOf(sp));
    FUNDS.forEach((f, i) => { sliders[f].value = String(Math.round(c[i] * 100)); });
    intensity.value = String(I);
    render();
  }

  /** Write the slider values into the variant's offset. */
  function applySliders() {
    const sp = current();
    const weights = FUNDS.map((f) => Number(sliders[f].value));
    const total = sum(weights) || 1;
    const target = scale(weights.map((w) => w / total), Number(intensity.value));
    variantOf(sp).offset = sub(target, scale(sp.composition, sp.intensity));
    render();
    ctx.onVariantChange?.(sp.id);
  }

  function render() {
    const sp = current();
    const variant = variantOf(sp);
    const card = decode(db, sp, variant);
    const { min } = constraintsFor(db, sp);
    FUNDS.forEach((f, i) => {
      const floor = min[i] > 0 ? ` (floor ${min[i].toFixed(2)})` : '';
      readouts[f].textContent = `${card.composition[i].toFixed(2)}${floor}`;
    });
    intensityOut.textContent = card.intensity.toFixed(2);
    const asked = FUNDS.map((f) => Number(sliders[f].value));
    const askedTotal = sum(asked) || 1;
    const clamped = FUNDS.some((f, i) => Math.abs(asked[i] / askedTotal - card.composition[i]) > 0.006);
    note.textContent = clamped
      ? 'Innate traits are holding this vector at a floor: the card shows the clamped result.'
      : 'Readouts show the effective composition after innate constraints.';

    cardBox.replaceChildren(cardElement(db, card));

    const th = db.tuning.decoder.affinityThreshold;
    const rows = db.effectList.filter((e) => e.anchor && e.kind !== 'reaction')
      .map((e) => [e, card.affinities[e.id]]).sort((a, b) => b[1] - a[1]).slice(0, 7);
    affBox.replaceChildren(...rows.map(([e, a]) => {
      const bar = h('span', { class: 'aff-bar' }, h('i'));
      bar.firstChild.style.width = `${a * 100}%`;
      bar.firstChild.style.background = a >= th ? e.color : '#566';
      bar.style.setProperty('--th', `${th * 100}%`);
      return h('div', { class: 'aff-row' }, h('span', { class: 'aff-name', text: `${e.icon} ${e.name}` }), bar,
        h('span', { class: 'lab-readout', text: a.toFixed(2) }));
    }));

    viewer.setDots(showSpecies ? speciesDots().filter((d) => d.name !== sp.name) : []);
    viewer.setHighlight(card.composition, sp.composition);
  }

  select.addEventListener('change', syncSliders);
  for (const f of FUNDS) sliders[f].addEventListener('input', applySliders);
  intensity.addEventListener('input', applySliders);
  reset.addEventListener('click', () => {
    const sp = current();
    variants[sp.id] = baseVariant(sp);
    syncSliders();
    ctx.onVariantChange?.(sp.id);
  });

  syncSliders();
  return {
    viewer,
    tick(dt) { viewer.draw(dt); },
    selectSpecies(id) { select.value = id; syncSliders(); },
    refresh: render,
  };
}
