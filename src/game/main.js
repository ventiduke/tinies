// Entry point: load data, create the sim, renderer, HUD and debug panel, and run the loop.

import { loadDb } from './loadData.js';
import { createSim, FIXED_DT } from '../core/sim.js';
import { populateTestArena, packDefaultSack } from './arena.js';
import { createRenderer } from './render.js';
import { createInput } from './input.js';
import { createHud } from './hud.js';
import { createDebugPanel, createTuningEditor } from '../ui/debug.js';
import { createLab } from '../ui/lab.js';
import { createWorldPanel } from '../ui/worldPanel.js';
import { createJournalView } from '../ui/journalView.js';
import { createJournal } from '../core/journal.js';
import { decode, baseVariant } from '../core/decoder.js';

async function boot() {
  const db = await loadDb();
  const variants = {}; // species id -> the variant currently in use for that species
  const seed = Number(new URLSearchParams(location.search).get('seed')) || 20261221;
  const params = new URLSearchParams(location.search);
  const journal = createJournal();
  let sim = createSim(db, { seed, variants, journal });
  sim.startRun({ time: params.get('time') === 'night' ? 'night' : 'day' });
  packDefaultSack(sim);

  const canvas = document.getElementById('game');
  const debug = createDebugPanel(document.body, { onToggle: (open) => { if (open) input.releaseLock(); } });
  const input = createInput(canvas, { isUiOpen: () => debug.open || journalView.open });
  let view = createRenderer(canvas, db, sim);
  const hud = createHud(document.getElementById('hud'), document.getElementById('tags'), db, sim);

  const game = {
    timeScale: 1, godMode: false, showDrives: true,
    lookedAt: () => view.lookedAt(0.2),
    resetArena() { sim.startRun({ time: sim.wild ? sim.wild.time : 'day' }); },
    startRun(time) { sim.startRun({ time }); },
    testArena() { sim.agents.length = 0; sim.zones.length = 0; sim.projectiles.length = 0; sim.wild = null; sim.lantern = null; sim.player.pos = [0, 0, 0]; populateTestArena(sim); },
    clearCreatures() { sim.agents.length = 0; sim.zones.length = 0; sim.projectiles.length = 0; },
    packDefaultSack: () => packDefaultSack(sim),
  };

  // The journal lists creatures the player owns: for now, whatever is in the sack.
  const journalView = createJournalView(document.body, {
    db, journal,
    getOwned: () => [...new Set(sim.sack.items.map((it) => it.speciesId))].map((id) => decode(db, db.species[id], variants[id] || baseVariant(db.species[id]))),
  });

  const world = createWorldPanel(debug.addTab('world', 'World'), { db, getSim: () => sim, game, hud });
  const lab = createLab(debug.addTab('lab', 'Lab'), {
    db, variants,
    onVariantChange: (speciesId) => sim.refreshSpecies(speciesId),
  });
  createTuningEditor(debug.addTab('tuning', 'Tuning'), db, () => {
    lab.refresh();
    for (const sp of db.speciesList) sim.refreshSpecies(sp.id);
  });
  document.getElementById('debug-toggle').addEventListener('click', () => debug.toggle());
  document.getElementById('boot').remove();

  let last = performance.now(), acc = 0;
  function frame(now) {
    const dt = Math.min(0.1, (now - last) / 1000);
    last = now;

    const pressed = input.takePressed();
    if (pressed.has('Backquote')) debug.toggle();
    for (let i = 1; i <= db.tuning.sack.handSize; i++) if (pressed.has(`Digit${i}`)) sim.pick(i - 1);
    if (pressed.has('KeyG') && !sim.eatHeld() && sim.sack.items.length) hud.toast('Nothing in hand yet', 0.8);
    if (pressed.has('KeyC')) hud.toggleHeldCard();
    if (pressed.has('KeyJ')) { journalView.toggle(); if (journalView.open) input.releaseLock(); }
    if (pressed.has('KeyE')) { const n = sim.scoop().length; if (n) hud.toast(`Scooped ${n}`, 0.8); sim.gather(); }
    if (pressed.has('KeyR')) sim.useNet();
    if (pressed.has('KeyL')) sim.toggleLantern();
    if (pressed.has('KeyQ')) { sim.autoScoop = !sim.autoScoop; hud.toast(`Auto-scoop ${sim.autoScoop ? 'on' : 'off'}`, 0.9); }

    const P = db.tuning.player, C = db.tuning.combat;
    const chargeOf = (held) => C.throwChargeMin + (C.throwChargeMax - C.throwChargeMin) * Math.min(1, held / P.throwChargeTime);
    const released = input.takeThrow();
    const uiOpen = debug.open || journalView.open;
    const ctl = uiOpen ? { yaw: input.state.yaw, pitch: input.state.pitch } : input.read(dt);
    sim.player.yaw = ctl.yaw; sim.player.pitch = ctl.pitch;
    if (released != null && !uiOpen && !sim.throwHeld(chargeOf(released))) {
      hud.toast(sim.sack.items.length ? (sim.sack.heldId == null ? 'Press 1–3 to reach into the sack' : 'Still reaching') : 'The sack is empty', 0.9);
    }

    acc += journalView.open ? 0 : dt * game.timeScale; // the world waits while the journal is open
    let steps = 0;
    while (acc >= FIXED_DT && steps < 12) {
      sim.step(FIXED_DT, ctl);
      if (game.godMode) sim.player.rt.hp = sim.player.rt.maxHp;
      acc -= FIXED_DT; steps++;
    }
    if (steps === 12) acc = 0;

    for (const e of sim.drainEvents()) {
      view.onEvent(e); hud.onEvent(e); world.onEvent(e);
      if (e.type === 'check' && e.fired) lab.viewer.addEvent(e.composition, db.effects[e.fired].color);
    }

    const held = uiOpen ? null : input.chargeHeld();
    const charge = held != null ? chargeOf(held) : null;
    view.render(dt, { charge });
    hud.update(dt, view, {
      chargeFraction: held != null ? Math.min(1, held / P.throwChargeTime) : null,
      locked: input.state.locked, uiOpen,
    });
    journalView.tick(dt);
    if (debug.open) { lab.tick(dt); world.tick(); }
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);

  // For poking at from the console.
  globalThis.tinies = { db, variants, journal, journalView, debug, lab, hud, game, input, get sim() { return sim; }, get view() { return view; } };
}

boot().catch((err) => {
  const el = document.getElementById('boot');
  el.classList.add('error');
  el.textContent = `Failed to start:\n${err.stack || err}`;
  console.error(err);
});
