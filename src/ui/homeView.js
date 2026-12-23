// Home panels. Home is a yard the player walks around (src/core/yard.js); each station in it
// opens one of these panels over the scene: the packing bench, a garden plot, the gate, the
// cottage. A welcome card greets the player on the way in from a run.

import { createRuntime, reactionCheck, makeHit } from '../core/combat.js';
import { agitationCause } from '../core/sack.js';
import { reactionTier } from '../core/journal.js';
import {
  cardOf, stored, packCreature, unpackCreature, moveInLoadout, packMaterial, unpackMaterial, unpackAll,
  loadoutWeight, loadoutCapacity, loadoutKindLimit, loadoutKinds, whyNotPack, plant, clearPlot, canCraftPatch, craftPatch } from '../core/home.js';
import { cardElement } from './card.js';
import { causeText } from './hand.js';
import { h, button, portraitOf, creatureTile, materialTile, sheet, swap, scroller, baseCard } from './parts.js';
import { icon, badge } from './icons.js';
import { landscape } from './landscape.js';

const NO_ROOM = { weight: 'The sack is too heavy for it.' };

/**
 * @param ctx { db, pictures, getHome(), getJournal(), onChange(), onGo(time), onJournal(), onReset(), onEvolve(plotIndex?), onClose() }
 */
export function createHomeView(parent, ctx) {
  const { db, pictures } = ctx;
  const root = h('div', 'over'), welcome = h('div', 'welcome');
  root.id = 'home'; welcome.id = 'home-welcome';
  root.hidden = welcome.hidden = true;
  parent.append(root, welcome);
  let current = null, summary = null, news = [], welcomeTimer = 0, tab = 'creatures', shown = null, message = '', erase = false;

  const card = (id) => cardOf(db, ctx.getHome(), id);
  const changed = () => { ctx.onChange(); render(); };
  const close = () => { if (root.hidden) return; root.hidden = true; current = null; ctx.onClose?.(); };
  const say = (text) => { message = text; };
  root.addEventListener('mousedown', (e) => { if (e.target === root) close(); });
  document.addEventListener('keydown', (e) => { if (e.code === 'Escape' && !root.hidden) close(); });

  const storedIds = (home) => Object.keys(home.storage.creatures).filter((id) => stored(home, id) > 0);
  const materialsOf = (list) => Object.entries(list).filter(([, n]) => n > 0);
  const detail = h('div', 'detail');
  function show(id) { shown = id; detail.replaceChildren(...(id ? [cardElement(db, card(id), { portrait: pictures.creature })] : [])); }
  const onHover = (el, id) => { el.addEventListener('mouseenter', () => { if (shown !== id) show(id); }); el.addEventListener('focus', () => { if (shown !== id) show(id); }); return el; };

  // ---- The last run ---------------------------------------------------------------------------
  function runReport(home) {
    if (!summary) return null;
    const safe = summary.outcome === 'return', things = [...Object.entries(summary.creatures).filter(([, n]) => n > 0).map(([id, n]) => creatureTile(db, pictures, card(id), { count: n, cls: 'mini' })), ...materialsOf(summary.materials).map(([id, n]) => materialTile(db, pictures, id, { count: n, cls: 'mini' }))];
    return h('div', `report ${safe ? 'safe' : 'lost'}`,
      h('h3', '', safe ? 'Home safe' : 'You fell'),
      h('p', '', safe ? (things.length ? 'This went into storage.' : 'The sack was empty.') : things.length ? 'The tiny ones carried you home. This was lost with the sack.' : 'The tiny ones carried you home. The sack was empty, so nothing was lost.'),
      things.length ? h('div', 'tiles minis', things) : null,
      summary.copies ? h('p', '', `${summary.copies} of those multiplied out in the wild.`) : null,
      summary.yields.length ? h('p', '', `The garden grew ${summary.yields.map((y) => `${y.count} ${card(y.variantId).name}`).join(', ')}.`) : null,
      news.map((u) => h('p', 'news', icon('book'), `Your journal opened something up: ${u.text}.`)));
  }

  // ---- The packing bench: storage on one side, the deck on the other --------------------------
  function storageSide(home) {
    const tabs = h('div', 'tabs', [['creatures', 'Creatures'], ['food', 'Materials'], ['patches', 'Patches']].map(([id, name]) => button(name, () => { tab = id; render(); }, `tab${tab === id ? ' on' : ''}`, { tab: id })));
    const list = scroller(`storage-${tab}`, 'tiles');
    if (tab === 'creatures') {
      const ids = storedIds(home);
      if (!ids.length) list.append(h('p', 'empty', 'Nobody is in storage. Bring creatures home from the wild, or wait for the garden.'));
      for (const id of ids) {
        const no = whyNotPack(db, home, id), c = card(id);
        const t = creatureTile(db, pictures, c, { count: stored(home, id), sub: `weight ${c.stats.weight.toFixed(1)}`, cls: no ? 'no' : '' });
        t.dataset.pack = id;
        t.addEventListener('click', () => { if (no) say(NO_ROOM[no] || `The sack has pockets for ${loadoutKindLimit(db, home)} kinds, and they are taken.`); else packCreature(db, home, id, { under: true }); changed(); });
        list.append(onHover(t, id));
      }
    } else if (tab === 'food') {
      const mats = materialsOf(home.storage.materials);
      list.append(h('p', 'hint', 'Materials are food for the sack. In the wild you gather more, but a few to start with help.'));
      if (!mats.length) list.append(h('p', 'empty', 'None yet. Gather them in the wild, or take them from what you defeat.'));
      for (const [id, n] of mats) {
        const t = materialTile(db, pictures, id, { count: n, sub: `weight ${db.materials[id].weight.toFixed(1)}` });
        t.addEventListener('click', () => { if (!packMaterial(db, home, id)) say(NO_ROOM.weight); changed(); });
        list.append(t);
      }
    } else {
      for (const patch of db.patchList) {
        const owned = home.patches.includes(patch.id), can = canCraftPatch(db, home, patch.id);
        const gains = [patch.capacity ? `Carries ${patch.capacity} more weight` : '', patch.containment ? 'Holds restless creatures better' : '', patch.kinds ? `Room for ${patch.kinds} more kind` : ''].filter(Boolean).join('. ');
        list.append(h('div', `patch${owned ? ' owned' : ''}`, h('div', 'patch-words', h('b', '', `${patch.name} patch`), h('span', '', `${gains}.`)),
          owned ? h('span', 'sewn', 'Sewn on') : h('div', 'patch-cost', Object.entries(patch.cost).map(([id, n]) => { const have = home.storage.materials[id] || 0; return h('span', have >= n ? 'have' : 'short', `${db.materials[id].name} ${Math.min(have, n)}/${n}`); })),
          owned ? null : (() => { const b = button('Sew', () => { if (craftPatch(db, home, patch.id)) changed(); }, can ? 'main' : '', { patch: patch.id }); b.disabled = !can; return b; })()));
      }
    }
    return h('div', 'side', tabs, list);
  }

  /** Pairs in the deck whose reaction the player has already worked out. Nothing is given away. */
  function knownPairs(home) {
    const cards = [...new Map(home.loadout.map((id) => [id, card(id)])).values()], out = new Map();
    for (const a of cards) for (const b of cards) {
      if (a === b || !a.hitStatus) continue;
      const r = reactionCheck(db, [{ id: a.hitStatus, strength: 1 }], makeHit(db, b))?.reaction;
      if (r && !out.has(r.id) && ['observed', 'understood'].includes(reactionTier(db, ctx.getJournal(), r.id))) out.set(r.id, [a, b]);
    }
    return [...out];
  }

  function deckSide(home) {
    const size = db.tuning.sack.handSize, items = home.loadout.map((id) => { const c = card(id); return { id, card: c, rt: createRuntime(db, c) }; });
    const troubles = [];
    const move = (from, to) => { const d = Math.sign(to - from); for (let i = from; i !== to; i += d) moveInLoadout(home, i, d); changed(); };
    const spot = (it, i) => {
      const t = creatureTile(db, pictures, it.card, { cls: 'deck' });
      t.draggable = true; t.dataset.at = String(i); t.title = 'Click to take it out. Drag to change the order.';
      t.addEventListener('click', () => { unpackCreature(home, i); changed(); });
      t.addEventListener('dragstart', (e) => { e.dataTransfer.setData('text/plain', String(i)); e.dataTransfer.effectAllowed = 'move'; t.classList.add('dragging'); });
      t.addEventListener('dragend', () => t.classList.remove('dragging'));
      t.addEventListener('dragover', (e) => { e.preventDefault(); t.classList.add('over-me'); });
      t.addEventListener('dragleave', () => t.classList.remove('over-me'));
      t.addEventListener('drop', (e) => { e.preventDefault(); const from = Number(e.dataTransfer.getData('text/plain')); if (Number.isInteger(from) && from !== i && from >= 0 && from < items.length) move(from, i); });
      t.addEventListener('keydown', (e) => { const d = e.code === 'ArrowLeft' ? -1 : e.code === 'ArrowRight' ? 1 : 0; if (d && items[i + d]) { e.preventDefault(); move(i, i + d); root.querySelector(`[data-at="${i + d}"]`)?.focus(); } });
      // The same check the sack runs on neighbours once it is hungry.
      const cause = items[i + 1] && (agitationCause(db, it, items[i + 1]) || agitationCause(db, items[i + 1], it));
      if (cause) { t.classList.add('uneasy'); troubles.push(`${it.card.name} and ${items[i + 1].card.name}: ${causeText(db, cause).toLowerCase()}`); }
      return onHover(t, it.id);
    };
    const tiles = items.map(spot), gap = (i) => h('div', 'tile deck hole', h('span', '', String(i + 1)));
    const first = Array.from({ length: size }, (_, i) => h('div', 'first-slot', h('kbd', '', String(i + 1)), tiles[i] || gap(i)));

    const kinds = [...loadoutKinds(db, home)], limit = loadoutKindLimit(db, home), w = loadoutWeight(db, home), cap = loadoutCapacity(db, home);
    const pockets = h('div', 'pockets', Array.from({ length: limit }, (_, i) => { const id = home.loadout.find((v) => card(v).speciesId === kinds[i]); return id ? portraitOf(pictures.creature, kinds[i], card(id)) : h('span', 'pocket'); }));
    const fill = h('i'); fill.style.width = `${Math.min(100, (w / cap) * 100)}%`;
    const pairs = knownPairs(home), food = materialsOf(home.loadoutMaterials);
    const fillUp = button('Fill it for me', () => { for (let n = 0, went = true; went && n < 40; n++) { went = false; for (const id of storedIds(home)) if (packCreature(db, home, id, { under: true })) went = true; } changed(); });
    fillUp.id = 'home-fill';
    return h('div', 'side deck-side',
      h('div', 'meters', h('div', 'meter', h('span', '', `Kinds ${kinds.length}/${limit}`), pockets), h('div', 'meter grow', h('span', '', `Weight ${w.toFixed(1)}/${cap}`), h('div', 'gauge', fill))),
      scroller('deck', 'deck-list',
        h('h4', '', 'First hand'), h('div', 'first', first),
        h('h4', '', 'Then, in this order'),
        items.length > size ? h('div', 'tiles rest', tiles.slice(size)) : h('p', 'empty', items.length ? 'Nothing under your first hand yet.' : 'Pick creatures on the left. The first three start in your hand.'),
        food.length ? h('h4', '', 'Food') : null,
        food.length ? h('div', 'tiles minis', food.map(([id, n]) => { const t = materialTile(db, pictures, id, { count: n, cls: 'mini' }); t.title = 'Click to take one out.'; t.addEventListener('click', () => { unpackMaterial(home, id); changed(); }); return t; })) : null,
        pairs.length ? h('h4', '', 'Works together') : null,
        pairs.map(([id, [a, b]]) => h('div', 'pair', portraitOf(pictures.creature, a.speciesId, a), h('span', '', 'then'), portraitOf(pictures.creature, b.speciesId, b), badge(db, id, { size: 24 }), h('b', '', db.effects[id].name))),
        troubles.length ? h('p', 'uneasy-note', icon('stun'), `If the sack goes hungry, these will not get along. ${[...new Set(troubles)].slice(0, 3).join('. ')}.`) : null),
      h('div', 'row', fillUp, button('Empty it', () => { unpackAll(home); changed(); }, 'quiet')));
  }
  function packing(home) {
    const s = sheet('Packing bench', 'Who comes along, and in what order. Creatures that come back go to the bottom, so the deck goes round.', close, 'wide');
    s.body.classList.add('three');
    s.body.append(storageSide(home), deckSide(home), detail);
    const ids = storedIds(home);
    show(shown && (home.loadout.includes(shown) || ids.includes(shown)) ? shown : home.loadout[0] || ids[0] || null);
    return s.el;
  }

  // ---- One garden plot --------------------------------------------------------------------------
  function plotPanel(home, i) {
    const plot = home.plots[i], type = db.plotTypes[plot.type], ids = storedIds(home).filter((id) => id !== plot.variantId);
    const s = sheet(`${type.name} ${i + 1}`, `Gives ${type.yield} new creatures after every run, however the run ends.`, close, 'medium');
    const evolve = plot.variantId && button('Take the crop to the evolution station', () => { close(); ctx.onEvolve(i); }, '', { evolve: String(i) });
    const now = plot.variantId ? h('div', 'planted', portraitOf(pictures.creature, card(plot.variantId).speciesId, card(plot.variantId)), h('div', '', h('span', '', 'Growing'), h('b', '', card(plot.variantId).name), h('div', 'row', evolve, button('Clear the bed', () => { clearPlot(home, i); changed(); }, 'quiet'))))
      : h('div', 'planted bare', h('div', '', h('b', '', 'Nothing planted'), h('span', '', 'Choose a creature. It moves into the bed and more of its kind grow.')));
    const list = scroller('plant', 'tiles');
    for (const id of ids) {
      const t = creatureTile(db, pictures, card(id), { count: stored(home, id) });
      t.dataset.plant = id;
      t.addEventListener('click', () => { if (plant(db, home, i, id)) changed(); });
      list.append(onHover(t, id));
    }
    if (!ids.length) list.append(h('p', 'empty', plot.variantId ? 'Nobody else is in storage.' : 'There is nobody in storage to plant. Bring creatures home from the wild.'));
    s.body.classList.add('two');
    s.body.append(h('div', 'side', now, h('h4', '', plot.variantId ? 'Plant someone else' : 'Plant one from storage'), list), detail);
    show(plot.variantId || ids[0] || null);
    return s.el;
  }

  // ---- The gate -----------------------------------------------------------------------------------
  function gatePanel(home) {
    const n = home.loadout.length, w = loadoutWeight(db, home), cap = loadoutCapacity(db, home), J = ctx.getJournal();
    const s = sheet('The gate', 'Walk back through it to bring your sack home. If you fall, the sack is lost.', close, 'medium');
    const way = (time, name) => {
      const met = Object.entries(J.species).filter(([, notes]) => notes.some((x) => x.time === time || x.time === 'any')).map(([id]) => id).slice(0, 7);
      const b = button([landscape(time), h('span', 'way-words', h('b', '', icon(time === 'day' ? 'sun' : 'moon'), name), met.length ? h('span', 'way-met', met.map((id) => portraitOf(pictures.creature, id, baseCard(db, id)))) : h('span', '', 'You have not met anyone there yet.'))], () => ctx.onGo(time), `way ${time}`);
      b.id = `go-${time}`;
      return b;
    };
    s.body.append(h('div', 'ways', way('day', 'By day'), way('night', 'By night')),
      n ? h('div', 'pack-strip', h('span', '', `In the sack: ${n}, weight ${w.toFixed(1)}/${cap}`), h('div', 'strip', home.loadout.slice(0, 14).map((id) => portraitOf(pictures.creature, card(id).speciesId, card(id)))))
        : h('p', 'uneasy-note', icon('sack'), 'The sack is empty. Pack at the bench, or pick creatures up in the meadow, before you go.'));
    return s.el;
  }

  // ---- The cottage: the last run, the journal, what the journal has opened up -------------------
  function cottagePanel(home) {
    const s = sheet('The cottage', home.runs ? `${home.runs} run${home.runs === 1 ? '' : 's'} so far.` : 'No runs yet. The gate is at the far end of the yard.', close, 'medium');
    const journal = button([icon('book'), 'Open the journal', h('kbd', '', 'J')], () => ctx.onJournal(), 'main'); journal.id = 'home-journal';
    const understood = db.reactions.filter((r) => reactionTier(db, ctx.getJournal(), r.id) === 'understood').length;
    const gifts = h('div', 'gifts', db.home.unlocks.map((u) => { const have = home.unlocked.includes(u.id); return h('div', `gift${have ? ' have' : ''}`, h('span', 'gift-mark', have ? '✓' : `${Math.min(understood, u.understood)}/${u.understood}`), h('span', '', u.text)); }));
    const reset = erase
      ? h('div', 'row ask', h('span', '', 'Erase storage, strains and the journal?'), button('Erase everything', () => { erase = false; ctx.onReset(); }, 'danger'), button('Keep it', () => { erase = false; render(); }))
      : h('div', 'row', button('Start over', () => { erase = true; render(); }, 'quiet'));
    s.body.classList.add('two', 'even');
    s.body.append(h('div', 'side', runReport(home) || h('div', 'report', h('h3', '', 'Home'), h('p', '', 'What you bring back from your next run will be listed here.')), journal), h('div', 'side', h('h4', '', 'Opened up by understanding reactions'), gifts, reset));
    return s.el;
  }

  function render() {
    if (!current) return;
    const home = ctx.getHome(), kind = current.kind;
    const el = kind === 'packing' ? packing(home) : kind === 'plot' ? plotPanel(home, current.arg) : kind === 'gate' ? gatePanel(home) : cottagePanel(home);
    if (message) { const note = h('div', 'say', message); note.id = 'home-flash'; el.append(note); message = ''; }
    swap(root, el);
  }

  return {
    get open() { return !root.hidden; },
    get kind() { return current ? current.kind : null; },
    /** Open a panel: 'packing', 'plot' (with its index), 'gate' or 'cottage'. */
    show(kind, arg = null) { current = { kind, arg }; shown = null; erase = false; root.hidden = false; render(); },
    hide: close,
    render,
    /** The card that greets the player in the yard: how the last run went, or how home works. */
    welcome(lastSummary = null, unlocked = []) {
      summary = lastSummary; news = unlocked;
      const home = ctx.getHome();
      welcome.replaceChildren(runReport(home) || h('div', 'report', h('h3', '', home.runs ? 'Home' : 'Welcome home'), h('p', '', 'Pack your sack at the bench, then walk out through the gate. The garden grows more creatures while you are away.')));
      welcome.hidden = false;
      welcome.onclick = () => { welcome.hidden = true; };
      clearTimeout(welcomeTimer);
      welcomeTimer = setTimeout(() => { welcome.hidden = true; }, summary ? 16000 : 11000);
    },
    hideWelcome() { welcome.hidden = true; },
  };
}
