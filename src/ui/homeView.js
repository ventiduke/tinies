// Home base screen: storage, plots, the packing station and the gate. For the prototype home
// is a screen rather than a place to walk around (see DECISIONS.md, H1).

import { FUND_COLORS } from '../core/vec.js';
import { createRuntime } from '../core/combat.js';
import { agitationCause } from '../core/sack.js';
import {
  cardOf, stored, packCreature, unpackCreature, moveInLoadout, packMaterial, unpackMaterial, unpackAll,
  loadoutWeight, loadoutCapacity, plant, clearPlot, canCraftPatch, craftPatch } from '../core/home.js';
import { cardElement } from './card.js';
import { causeText } from './sackPanel.js';

const h = (tag, cls, text) => {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text != null) e.textContent = text;
  return e;
};
const button = (text, fn, cls = '') => { const b = h('button', cls, text); b.addEventListener('click', fn); return b; };

/**
 * @param ctx { db, getHome(), onChange(), onGo(time), onJournal(), onReset(), onEvolve(plotIndex?) }
 */
export function createHomeView(parent, ctx) {
  const { db } = ctx;
  const root = h('div', 'home');
  root.id = 'home';
  root.hidden = true;
  parent.append(root);
  let summary = null, news = [];

  const strainName = (home, id) => cardOf(db, home, id).name;
  const changed = () => { ctx.onChange(); render(); };

  function summaryBox(home) {
    if (!summary) return null;
    const box = h('div', `home-summary ${summary.outcome}`);
    const list = (obj, nameOf) => Object.entries(obj).filter(([, n]) => n > 0).map(([id, n]) => `${nameOf(id)} ×${n}`).join(', ');
    const creatures = list(summary.creatures, (id) => strainName(home, id));
    const materials = list(summary.materials, (id) => db.materials[id].name);
    if (summary.outcome === 'return') {
      box.append(h('b', '', `Run ${summary.run}: home safe.`));
      box.append(h('div', '', creatures || materials ? `Into storage: ${[creatures, materials].filter(Boolean).join(' · ')}` : 'The sack was empty.'));
      if (summary.copies) box.append(h('div', '', `${summary.copies} of those multiplied out in the wild.`));
    } else {
      box.append(h('b', '', `Run ${summary.run}: you fell, and the tiny ones carried you home.`));
      box.append(h('div', '', creatures || materials ? `Lost with the sack: ${[creatures, materials].filter(Boolean).join(' · ')}` : 'The sack was empty, so nothing was lost.'));
    }
    if (summary.yields.length) box.append(h('div', '', `The plots grew: ${summary.yields.map((y) => `${strainName(home, y.variantId)} +${y.count}`).join(', ')}`));
    for (const u of news) box.append(h('div', 'home-unlock', `📖 Unlocked from the journal: ${u.text}`));
    return box;
  }

  function render() {
    const home = ctx.getHome();
    const detail = h('div', 'home-detail');
    const show = (id) => detail.replaceChildren(cardElement(db, cardOf(db, home, id)));

    // ---- Storage
    const storage = h('div', 'home-col');
    storage.append(h('h3', '', 'Storage'));
    const ids = Object.keys(home.storage.creatures).filter((id) => stored(home, id) > 0);
    if (!ids.length) storage.append(h('div', 'muted', 'No creatures in storage.'));
    for (const id of ids) {
      const card = cardOf(db, home, id);
      const row = h('div', 'home-row');
      row.style.setProperty('--dom', FUND_COLORS[card.dominant]);
      row.addEventListener('mouseenter', () => show(id));
      const main = h('div', 'home-row-main');
      main.append(h('b', '', card.name), h('span', 'muted', ` ×${stored(home, id)} · weight ${card.stats.weight.toFixed(1)}`));
      const pack = button('Pack', () => { if (!packCreature(db, home, id)) flash('It does not fit in the sack.'); changed(); });
      pack.dataset.pack = id;
      row.append(main, pack);
      storage.append(row);
    }
    storage.append(h('h4', '', 'Materials'));
    const mats = Object.entries(home.storage.materials).filter(([, n]) => n > 0);
    if (!mats.length) storage.append(h('div', 'muted', 'None yet. Gather them in the wild.'));
    for (const [id, n] of mats) {
      const row = h('div', 'home-row');
      const main = h('div', 'home-row-main');
      main.append(h('b', '', db.materials[id].name), h('span', 'muted', ` ×${n}`));
      row.append(main, button('Pack', () => { if (!packMaterial(db, home, id)) flash('It does not fit in the sack.'); changed(); }));
      storage.append(row);
    }

    // ---- Plots
    const plots = h('div', 'home-col');
    plots.append(h('h3', '', 'Plots'));
    home.plots.forEach((plot, i) => {
      const type = db.plotTypes[plot.type];
      const box = h('div', 'home-plot');
      box.title = type.does;
      box.append(h('div', 'home-plot-head', `${type.name} ${i + 1}`));
      box.append(h('div', '', plot.variantId ? `Growing ${strainName(home, plot.variantId)}: +${type.yield} each run` : 'Empty'));
      const select = h('select');
      select.append(new Option(plot.variantId ? 'Replant with…' : 'Plant…', ''));
      for (const id of ids) if (id !== plot.variantId) select.append(new Option(`${strainName(home, id)} (uses one)`, id));
      select.addEventListener('change', () => { if (select.value && plant(db, home, i, select.value)) changed(); });
      select.dataset.plot = String(i);
      const tools = h('div', 'home-plot-tools');
      tools.append(select);
      if (plot.variantId) {
        const evolve = button('Evolve', () => ctx.onEvolve(i)); evolve.dataset.evolve = String(i);
        tools.append(evolve, button('Clear', () => { clearPlot(home, i); changed(); }));
      }
      box.append(tools);
      plots.append(box);
    });
    plots.append(h('div', 'muted home-note', 'Each planted plot adds members to storage after every run, whether you walk home or are carried.'));
    // ---- Evolution station (its own screen)
    plots.append(h('h3', '', 'Evolution station'));
    const station = h('div', `home-plot${home.pendingStrain ? ' waiting' : ''}`);
    station.append(h('div', '', home.pendingStrain
      ? `A new strain is waiting: ${home.pendingStrain.variant.name}. Keep it or let it go.`
      : 'Expose a planted crop to a material and breed a new strain from the survivors.'));
    const open = button(home.pendingStrain ? 'Decide' : 'Open the station', () => ctx.onEvolve()); open.id = 'home-evolve';
    const stationTools = h('div', 'home-plot-tools'); stationTools.append(open);
    station.append(stationTools);
    plots.append(station);

    // ---- Packing station
    const packing = h('div', 'home-col');
    const w = loadoutWeight(db, home), cap = loadoutCapacity(db, home);
    packing.append(h('h3', '', 'Packing station'));
    packing.append(h('div', 'muted', `Sack: ${w.toFixed(1)} / ${cap} weight. Top of the list is the top of the sack; the top three are your hand.`));
    const bar = h('div', 'sack-bar'); const fill = h('i'); fill.style.width = `${Math.min(100, (w / cap) * 100)}%`; bar.append(fill); packing.append(bar);
    const items = home.loadout.map((id) => { const card = cardOf(db, home, id); return { card, rt: createRuntime(db, card) }; });
    home.loadout.forEach((id, i) => {
      const card = items[i].card;
      const row = h('div', `home-row${i < db.tuning.sack.handSize ? ' in-hand' : ''}`);
      row.style.setProperty('--dom', FUND_COLORS[card.dominant]);
      row.addEventListener('mouseenter', () => show(id));
      const main = h('div', 'home-row-main');
      main.append(h('b', '', `${i + 1}. ${card.name}`), h('span', 'muted', ` ${card.stats.weight.toFixed(1)}`));
      // Warn about neighbours, using the same check the sack runs.
      const causes = [items[i - 1], items[i + 1]].filter(Boolean).map((other) => agitationCause(db, items[i], other)).filter(Boolean);
      if (causes.length) main.append(h('div', 'home-warn', causeText(db, causes[0])));
      row.append(main, button('↑', () => { moveInLoadout(home, i, -1); changed(); }, 'tiny'), button('↓', () => { moveInLoadout(home, i, 1); changed(); }, 'tiny'),
        button('✕', () => { unpackCreature(home, i); changed(); }, 'tiny'));
      packing.append(row);
    });
    for (const [id, n] of Object.entries(home.loadoutMaterials).filter(([, c]) => c > 0)) {
      const row = h('div', 'home-row');
      const main = h('div', 'home-row-main');
      main.append(h('b', '', db.materials[id].name), h('span', 'muted', ` ×${n}`));
      row.append(main, button('✕', () => { unpackMaterial(home, id); changed(); }, 'tiny'));
      packing.append(row);
    }
    if (!home.loadout.length) packing.append(h('div', 'muted home-note', 'Nothing packed. Use Pack on a creature in storage.'));
    const fillAll = button('Pack one of each that fits', () => {
      for (const id of Object.keys(home.storage.creatures)) packCreature(db, home, id);
      changed();
    });
    fillAll.id = 'home-fill';
    packing.append(h('div', 'home-tools'), fillAll, button('Empty the sack', () => { unpackAll(home); changed(); }));
    packing.append(h('div', 'muted home-note', 'In the wild, lighter creatures drift up and heavier ones sink, so this order is only where they start.'));
    // Sack patches, sewn from what defeated creatures leave behind.
    packing.append(h('h4', '', 'Sack patches'));
    for (const patch of db.patchList) {
      const owned = home.patches.includes(patch.id);
      const row = h('div', 'home-row');
      const main = h('div', 'home-row-main');
      const gains = [patch.capacity ? `+${patch.capacity} weight` : '', patch.containment ? `+${patch.containment} containment` : ''].filter(Boolean).join(', ');
      main.append(h('b', '', `${patch.name} patch`), h('span', 'muted', ` ${gains}`));
      main.append(h('div', 'muted', owned ? 'Sewn into the sack.'
        : `Needs ${Object.entries(patch.cost).map(([id, n]) => `${n} ${db.materials[id].name} (have ${home.storage.materials[id] || 0})`).join(', ')}`));
      row.title = patch.does;
      row.append(main);
      if (!owned) {
        const sew = button('Sew', () => { if (craftPatch(db, home, patch.id)) changed(); });
        sew.disabled = !canCraftPatch(db, home, patch.id);
        sew.dataset.patch = patch.id;
        row.append(sew);
      }
      packing.append(row);
    }

    // ---- Gate
    const gate = h('div', 'home-col');
    gate.append(h('h3', '', 'Gate'));
    const day = button('☀️ Go out by day', () => ctx.onGo('day'), 'big'); day.id = 'go-day';
    const night = button('🌙 Go out by night', () => ctx.onGo('night'), 'big'); night.id = 'go-night';
    gate.append(day, night);
    gate.append(h('div', 'muted home-note', 'Different creatures are about by day and by night. Walk back through the gate to bring your sack home. If you fall, the sack and everything in it is lost.'));
    const journal = button('📖 Journal (J)', () => ctx.onJournal()); journal.id = 'home-journal';
    gate.append(journal);
    gate.append(h('h4', '', 'Card (hover a creature)'));
    gate.append(detail);
    const reset = button('Start over (erase the save)', () => { if (confirm('Erase storage, strains and the journal, and start again?')) ctx.onReset(); }, 'danger');
    gate.append(reset);

    const head = h('div', 'home-head');
    head.append(h('h2', '', 'Home'), h('span', 'muted', home.runs ? `${home.runs} run${home.runs === 1 ? '' : 's'} so far` : 'Safe ground. Pack a sack and head out through the gate.'));
    const cols = h('div', 'home-cols');
    cols.append(storage, plots, packing, gate);
    const note = h('div', 'home-flash');
    note.id = 'home-flash';
    root.replaceChildren(...[head, summaryBox(home), note, cols].filter(Boolean));
    if (ids.length) show(home.loadout[0] || ids[0]);
  }

  function flash(text) {
    queueMicrotask(() => { const el = root.querySelector('#home-flash'); if (el) el.textContent = text; });
  }

  return {
    get open() { return !root.hidden; },
    show(lastSummary = null, unlocked = []) { summary = lastSummary; news = unlocked; root.hidden = false; render(); },
    hide() { root.hidden = true; },
    render,
  };
}
