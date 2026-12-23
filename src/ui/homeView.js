// Home panels. Home is a yard the player walks around (src/core/yard.js); each station in it
// opens one of these panels over the scene: the packing bench, a garden plot, the gate, the
// cottage. A welcome card greets the player on the way in from a run.

import { FUND_COLORS } from '../core/vec.js';
import { createRuntime } from '../core/combat.js';
import { agitationCause } from '../core/sack.js';
import {
  cardOf, stored, packCreature, unpackCreature, moveInLoadout, packMaterial, unpackMaterial, unpackAll,
  loadoutWeight, loadoutCapacity, loadoutKindLimit, loadoutKinds, whyNotPack, plant, clearPlot, canCraftPatch, craftPatch } from '../core/home.js';
import { cardElement } from './card.js';
import { causeText } from './hand.js';

const h = (tag, cls, text) => {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text != null) e.textContent = text;
  return e;
};
const button = (text, fn, cls = '') => { const b = h('button', cls, text); b.addEventListener('click', fn); return b; };

/**
 * @param ctx { db, getHome(), onChange(), onGo(time), onJournal(), onReset(), onEvolve(plotIndex?), onClose() }
 */
export function createHomeView(parent, ctx) {
  const { db } = ctx;
  const root = h('div', 'home');
  root.id = 'home';
  root.hidden = true;
  const welcome = h('div', 'home-welcome');
  welcome.id = 'home-welcome';
  welcome.hidden = true;
  parent.append(root, welcome);
  let current = null, summary = null, news = [], welcomeTimer = 0;

  const strainName = (home, id) => cardOf(db, home, id).name;
  const changed = () => { ctx.onChange(); render(); };
  const close = () => { if (root.hidden) return; root.hidden = true; current = null; ctx.onClose?.(); };
  root.addEventListener('mousedown', (e) => { if (e.target === root) close(); });
  document.addEventListener('keydown', (e) => { if (e.code === 'Escape' && !root.hidden) close(); });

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

  const storedIds = (home) => Object.keys(home.storage.creatures).filter((id) => stored(home, id) > 0);

  // ---- The packing bench: storage on one side, the sack on the other
  function packingPanel(home, show) {
    const ids = storedIds(home);
    const storage = h('div', 'home-col');
    storage.append(h('h3', '', 'Storage'));
    if (!ids.length) storage.append(h('div', 'muted', 'No creatures in storage.'));
    for (const id of ids) {
      const card = cardOf(db, home, id);
      const row = h('div', 'home-row');
      row.style.setProperty('--dom', FUND_COLORS[card.dominant]);
      row.addEventListener('mouseenter', () => show(id));
      const main = h('div', 'home-row-main');
      main.append(h('b', '', card.name), h('span', 'muted', ` ×${stored(home, id)} · weight ${card.stats.weight.toFixed(1)}`));
      const pack = button('Pack', () => { const no = whyNotPack(db, home, id); if (no) flash(no === 'kinds' ? `The sack has pockets for ${loadoutKindLimit(db, home)} kinds, and they are taken.` : 'The sack is too heavy for it.'); else packCreature(db, home, id); changed(); });
      pack.dataset.pack = id;
      row.append(main, pack);
      storage.append(row);
    }
    storage.append(h('h4', '', 'Materials'));
    const mats = Object.entries(home.storage.materials).filter(([, n]) => n > 0);
    if (!mats.length) storage.append(h('div', 'muted', 'None yet. Gather them in the wild, or take them from creatures you defeat.'));
    for (const [id, n] of mats) {
      const row = h('div', 'home-row');
      const main = h('div', 'home-row-main');
      main.append(h('b', '', db.materials[id].name), h('span', 'muted', ` ×${n}`));
      row.append(main, button('Pack', () => { if (!packMaterial(db, home, id)) flash('It does not fit in the sack.'); changed(); }));
      storage.append(row);
    }

    const packing = h('div', 'home-col');
    const w = loadoutWeight(db, home), cap = loadoutCapacity(db, home);
    packing.append(h('h3', '', 'The sack'));
    packing.append(h('div', 'muted', `${loadoutKinds(db, home).size} / ${loadoutKindLimit(db, home)} kinds · ${w.toFixed(1)} / ${cap} weight. Top of the list is the top of the sack; the top three start in your hand.`));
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
    if (!home.loadout.length) packing.append(h('div', 'muted home-note', 'Nothing packed. Use Pack on a creature in storage, or pick one up in the meadow.'));
    const fillAll = button('Pack one of each that fits', () => {
      for (const id of Object.keys(home.storage.creatures)) packCreature(db, home, id);
      changed();
    });
    fillAll.id = 'home-fill';
    const tools = h('div', 'home-tools');
    tools.append(fillAll, button('Empty the sack', () => { unpackAll(home); changed(); }));
    packing.append(tools);
    packing.append(h('div', 'muted home-note', 'In the wild, creatures that come back go under the others, so what you pack is a circle: think about who follows whom.'));
    // Sack patches, sewn from what defeated creatures leave behind.
    packing.append(h('h4', '', 'Sack patches'));
    for (const patch of db.patchList) {
      const owned = home.patches.includes(patch.id);
      const row = h('div', 'home-row');
      const main = h('div', 'home-row-main');
      const gains = [patch.capacity ? `+${patch.capacity} weight` : '', patch.containment ? `+${patch.containment} containment` : '', patch.kinds ? `+${patch.kinds} kind` : ''].filter(Boolean).join(', ');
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
    return { title: 'Packing bench', sub: 'What goes out with you, and in what order.', cols: [storage, packing], first: home.loadout[0] || ids[0] };
  }

  // ---- One garden plot
  function plotPanel(home, i, show) {
    const plot = home.plots[i], type = db.plotTypes[plot.type], ids = storedIds(home);
    const col = h('div', 'home-col');
    const box = h('div', 'home-plot');
    box.append(h('div', 'home-plot-head', plot.variantId ? `Growing ${strainName(home, plot.variantId)}` : 'Nothing planted'));
    box.append(h('div', 'muted', plot.variantId ? `Adds ${type.yield} to storage after every run, whether you walk home or are carried.` : `${type.does}`));
    const select = h('select');
    select.append(new Option(plot.variantId ? 'Replant with…' : 'Plant…', ''));
    for (const id of ids) if (id !== plot.variantId) select.append(new Option(`${strainName(home, id)} (uses one from storage)`, id));
    select.addEventListener('change', () => { if (select.value && plant(db, home, i, select.value)) changed(); });
    select.dataset.plot = String(i);
    const tools = h('div', 'home-plot-tools');
    tools.append(select);
    if (plot.variantId) {
      const evolve = button('Take the crop to the evolution station', () => { close(); ctx.onEvolve(i); }); evolve.dataset.evolve = String(i);
      tools.append(evolve, button('Clear', () => { clearPlot(home, i); changed(); }));
    }
    box.append(tools);
    col.append(box);
    if (!ids.length && !plot.variantId) col.append(h('div', 'muted home-note', 'There is nothing in storage to plant. Bring creatures home from the wild.'));
    return { title: `${type.name} ${i + 1}`, sub: type.does, cols: [col], first: plot.variantId || ids[0] };
  }

  // ---- The gate
  function gatePanel(home) {
    const col = h('div', 'home-col');
    const w = loadoutWeight(db, home), cap = loadoutCapacity(db, home), n = home.loadout.length;
    col.append(h('div', n ? '' : 'home-warn', n ? `In the sack: ${n} creature${n === 1 ? '' : 's'}, ${w.toFixed(1)} / ${cap} weight.`
      : 'The sack is empty. Pick creatures up in the meadow, or pack at the bench, before you go.'));
    const day = button('☀️ Go out by day', () => ctx.onGo('day'), 'big'); day.id = 'go-day';
    const night = button('🌙 Go out by night', () => ctx.onGo('night'), 'big'); night.id = 'go-night';
    col.append(day, night);
    col.append(h('div', 'muted home-note', 'Different creatures are about by day and by night. Walk back through the gate to bring your sack home. If you fall, the sack and everything in it is lost.'));
    return { title: 'The gate', sub: 'The wild is on the other side.', cols: [col], first: home.loadout[0] };
  }

  // ---- The cottage: the last run, the journal, what the journal has opened up
  function cottagePanel(home) {
    const col = h('div', 'home-col');
    const last = summaryBox(home);
    col.append(last || h('div', 'muted', home.runs ? `${home.runs} run${home.runs === 1 ? '' : 's'} so far.` : 'No runs yet. The gate is at the far end of the yard.'));
    const journal = button('📖 Open the journal (J)', () => ctx.onJournal(), 'big'); journal.id = 'home-journal';
    col.append(journal);
    col.append(h('h4', '', 'What understanding has opened up'));
    for (const u of db.home.unlocks) {
      const have = home.unlocked.includes(u.id);
      col.append(h('div', have ? 'home-unlock' : 'muted', `${have ? '✓' : '·'} ${u.text}${have ? '' : ` (understand ${u.understood} reaction${u.understood === 1 ? '' : 's'})`}`));
    }
    const reset = button('Start over (erase the save)', () => { if (confirm('Erase storage, strains and the journal, and start again?')) ctx.onReset(); }, 'danger');
    col.append(reset);
    return { title: 'The cottage', sub: home.runs ? `${home.runs} run${home.runs === 1 ? '' : 's'} so far` : 'Home.', cols: [col] };
  }

  function render() {
    if (!current) return;
    const home = ctx.getHome();
    const detail = h('div', 'home-detail');
    const show = (id) => detail.replaceChildren(cardElement(db, cardOf(db, home, id)));
    const kind = current.kind;
    const p = kind === 'packing' ? packingPanel(home, show) : kind === 'plot' ? plotPanel(home, current.arg, show) : kind === 'gate' ? gatePanel(home) : cottagePanel(home);
    const head = h('div', 'home-head');
    const shut = button('Close (Esc)', close); shut.id = 'home-close';
    head.append(h('h2', '', p.title), h('span', 'muted', p.sub || ''), shut);
    const note = h('div', 'home-flash');
    note.id = 'home-flash';
    const cols = h('div', `home-cols cols-${p.cols.length + (p.first ? 1 : 0)}`);
    cols.append(...p.cols);
    if (p.first) { const side = h('div', 'home-col'); side.append(detail); cols.append(side); show(p.first); }
    const panel = h('div', `home-panel panel-${kind}`);
    panel.append(head, note, cols);
    root.replaceChildren(panel);
  }

  function flash(text) {
    queueMicrotask(() => { const el = root.querySelector('#home-flash'); if (el) el.textContent = text; });
  }

  return {
    get open() { return !root.hidden; },
    get kind() { return current ? current.kind : null; },
    /** Open a panel: 'packing', 'plot' (with its index), 'gate' or 'cottage'. */
    show(kind, arg = null) { current = { kind, arg }; root.hidden = false; render(); },
    hide: close,
    render,
    /** The card that greets the player in the yard: how the last run went, or how home works. */
    welcome(lastSummary = null, unlocked = []) {
      summary = lastSummary; news = unlocked;
      const home = ctx.getHome();
      const box = summaryBox(home) || h('div', 'home-summary');
      if (!summary) {
        box.append(h('b', '', home.runs ? 'Home.' : 'Welcome home.'));
        box.append(h('div', '', 'Your creatures roam the meadow, and each planted plot grows more of its crop while you are out.'));
        box.append(h('div', '', 'Pick up the ones you want to take (E) or pack at the bench, then walk to the gate.'));
      }
      box.append(h('div', 'muted home-dismiss', 'Click to dismiss'));
      welcome.replaceChildren(box);
      welcome.hidden = false;
      welcome.onclick = () => { welcome.hidden = true; };
      clearTimeout(welcomeTimer);
      welcomeTimer = setTimeout(() => { welcome.hidden = true; }, 16000);
    },
    hideWelcome() { welcome.hidden = true; },
  };
}
