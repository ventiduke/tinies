// Entry point: load data and the save, create the sim, renderer, HUD and screens, and run the
// loop. The game is either at home (a screen), out on a run, or being carried home.

import { loadDb } from './loadData.js';
import { createSim, FIXED_DT } from '../core/sim.js';
import { populateTestArena, packDefaultSack } from './arena.js';
import { createRenderer } from './render.js';
import { createInput } from './input.js';
import { createHud } from './hud.js';
import { createDebugPanel, createTuningEditor, loadSavedTuning } from '../ui/debug.js';
import { createLab } from '../ui/lab.js';
import { createWorldPanel } from '../ui/worldPanel.js';
import { createJournalView } from '../ui/journalView.js';
import { createHomeView } from '../ui/homeView.js';
import { createEvolutionStation } from '../ui/evolutionView.js';
import { createJournal } from '../core/journal.js';
import { createHome, cardOf, beginRun, finishRun, syncUnlocks, serialize, deserialize } from '../core/home.js';

const SAVE_KEY = 'tinies.save.v1';
const CARRIED_SECONDS = 4.5;

function loadSave(db) {
  try {
    const saved = deserialize(localStorage.getItem(SAVE_KEY) || '');
    if (saved) return saved;
  } catch { /* storage unavailable: play without saving */ }
  return { home: createHome(db), journal: createJournal() };
}

async function boot() {
  const db = await loadDb();
  loadSavedTuning(db); // tuning changes made in the debug panel carry over between sessions
  const params = new URLSearchParams(location.search);
  const seed = Number(params.get('seed')) || 20261221;
  if (params.has('fresh')) { try { localStorage.removeItem(SAVE_KEY); } catch { /* ignore */ } }

  // The save: home (storage, strains, plots) and the journal. The sim shares both.
  const save = loadSave(db);
  const home = save.home;
  const journal = save.journal;
  const sim = createSim(db, { seed, variants: home.variants, journal });
  const persist = () => { try { localStorage.setItem(SAVE_KEY, serialize(home, journal)); } catch { /* ignore */ } };

  const canvas = document.getElementById('game');
  const debug = createDebugPanel(document.body, { onToggle: (open) => { if (open) input.releaseLock(); } });
  const uiOpen = () => debug.open || journalView.open || mode !== 'run';
  const input = createInput(canvas, { isUiOpen: uiOpen });
  const view = createRenderer(canvas, db, sim);
  const hud = createHud(document.getElementById('hud'), document.getElementById('tags'), db, sim);
  const carried = document.getElementById('carried');

  // 'home': the home screen. 'run': out in the wild (or the debug test arena). 'carried': the scene after a fall.
  let mode = 'home', carriedTimer = 0, freePlay = false;
  const setMode = (m) => { mode = m; document.body.dataset.mode = m; };

  function goHome(summary = null) {
    const unlocked = syncUnlocks(db, home, journal);
    persist();
    setMode('home');
    input.releaseLock();
    homeView.show(summary, unlocked);
  }
  function goOut(time) {
    freePlay = false;
    beginRun(db, home, sim, { time });
    persist();
    homeView.hide();
    station.close();
    setMode('run');
  }
  /** Debug: a run that does not touch storage. */
  function freeRun(time, arena = false) {
    freePlay = true;
    sim.resetPlayer();
    if (arena) { sim.agents.length = 0; sim.zones.length = 0; sim.projectiles.length = 0; sim.wild = null; sim.lantern = null; populateTestArena(sim); } else sim.startRun({ time });
    packDefaultSack(sim);
    homeView.hide();
    station.close();
    setMode('run');
  }

  const game = {
    timeScale: 1, godMode: false, showDrives: true,
    lookedAt: () => view.lookedAt(0.2),
    resetArena() { freeRun(sim.wild ? sim.wild.time : 'day', !sim.wild); },
    startRun(time) { freeRun(time); },
    testArena() { freeRun('day', true); },
    goHome() { if (mode === 'run' && !freePlay) goHome(finishRun(db, home, sim, 'return')); else { sim.resetPlayer(); sim.wild = null; sim.agents.length = 0; goHome(); } },
    clearCreatures() { sim.agents.length = 0; sim.zones.length = 0; sim.projectiles.length = 0; },
    packDefaultSack: () => packDefaultSack(sim),
    /** Debug: stock the home stores so the evolution station can be tried straight away. */
    giveMaterials() { for (const m of db.materialList) home.storage.materials[m.id] = (home.storage.materials[m.id] || 0) + 6; persist(); if (homeView.open) homeView.render(); if (station.isOpen) station.render(); },
    unlockAll() {
      for (const u of db.home.unlocks) if (!home.unlocked.includes(u.id)) { home.unlocked.push(u.id); if (u.kind === 'plot') home.plots.push({ type: u.plotType, variantId: null }); }
      persist(); if (homeView.open) homeView.render(); if (station.isOpen) station.render();
    },
  };

  const owned = () => {
    const ids = new Set([...Object.keys(home.storage.creatures), ...home.loadout, ...sim.sack.items.map((it) => it.variantId)]);
    return [...ids].map((id) => cardOf(db, home, id));
  };
  const journalView = createJournalView(document.body, { db, journal, getOwned: owned });
  const homeView = createHomeView(document.body, {
    db, getHome: () => home, onChange: persist, onGo: goOut,
    onJournal: () => journalView.toggle(true),
    onEvolve: (plot) => station.open(plot),
    onReset: () => {
      // Keep the same strains object: the sim and the lab hold on to it.
      const blank = createHome(db), strains = home.variants;
      for (const k of Object.keys(strains)) delete strains[k];
      for (const k of Object.keys(home)) delete home[k];
      Object.assign(home, blank, { variants: strains });
      for (const k of Object.keys(journal)) delete journal[k];
      Object.assign(journal, createJournal());
      goHome();
    },
  });

  const station = createEvolutionStation(document.body, {
    db, seed, getHome: () => home, getJournal: () => journal,
    onChange: () => { persist(); if (homeView.open) homeView.render(); },
  });

  const world = createWorldPanel(debug.addTab('world', 'World'), { db, getSim: () => sim, game, hud });
  const lab = createLab(debug.addTab('lab', 'Lab'), {
    db, variants: home.variants,
    onVariantChange: (speciesId) => { sim.refreshSpecies(speciesId); persist(); if (homeView.open) homeView.render(); },
  });
  const tuning = createTuningEditor(debug.addTab('tuning', 'Tuning'), db, () => {
    lab.refresh();
    for (const sp of db.speciesList) sim.refreshSpecies(sp.id);
  }, { onCount: (n) => { document.getElementById('debug-toggle').textContent = n ? `Debug (\`) · ${n} tuned` : 'Debug (`)'; } });
  document.getElementById('debug-toggle').addEventListener('click', () => debug.toggle());
  document.getElementById('boot').remove();

  // `?time=day` or `?time=night` skips home and starts a free run with a default sack (for testing).
  if (params.has('time')) freeRun(params.get('time') === 'night' ? 'night' : 'day'); else goHome();

  function onRunEnd(e) {
    if (mode !== 'run') return;
    if (freePlay) {
      // Debug runs loop: the gate does nothing, a fall restarts the run.
      if (e.outcome === 'death') { hud.toast('You fell. (Free run: starting again.)', 2); setTimeout(() => { if (freePlay) freeRun(sim.wild ? sim.wild.time : 'day'); }, 1800); } else { sim.wild.ended = null; sim.wild.leftGate = false; hud.toast('Free run: the gate is closed.', 1.5); }
      return;
    }
    if (e.outcome === 'return') { goHome(finishRun(db, home, sim, 'return')); return; }
    setMode('carried');
    carriedTimer = CARRIED_SECONDS;
    carried.classList.remove('play'); void carried.offsetWidth; carried.classList.add('play');
    input.releaseLock();
  }

  let last = performance.now(), acc = 0;
  function frame(now) {
    const dt = Math.min(0.1, (now - last) / 1000);
    last = now;

    const pressed = input.takePressed();
    if (pressed.has('Backquote')) debug.toggle();
    if (pressed.has('KeyJ')) { journalView.toggle(); if (journalView.open) input.releaseLock(); }
    const playing = mode === 'run' && !debug.open && !journalView.open;
    if (playing) {
      for (let i = 1; i <= db.tuning.sack.handSize; i++) if (pressed.has(`Digit${i}`)) sim.pick(i - 1);
      if (pressed.has('KeyG') && !sim.eatHeld() && sim.sack.items.length) hud.toast('Nothing in hand yet', 0.8);
      if (pressed.has('KeyC')) hud.toggleHeldCard();
      if (pressed.has('KeyE')) { const n = sim.scoop().length; if (n) hud.toast(`Scooped ${n}`, 0.8); sim.gather(); }
      if (pressed.has('KeyR')) sim.useNet();
      if (pressed.has('KeyL')) sim.toggleLantern();
      if (pressed.has('KeyQ')) { sim.autoScoop = !sim.autoScoop; hud.toast(`Auto-scoop ${sim.autoScoop ? 'on' : 'off'}`, 0.9); }
    }

    const P = db.tuning.player, C = db.tuning.combat;
    const chargeOf = (held) => C.throwChargeMin + (C.throwChargeMax - C.throwChargeMin) * Math.min(1, held / P.throwChargeTime);
    const released = input.takeThrow();
    const ctl = playing ? input.read(dt) : { yaw: input.state.yaw, pitch: input.state.pitch };
    sim.player.yaw = ctl.yaw; sim.player.pitch = ctl.pitch;
    if (released != null && playing && !sim.throwHeld(chargeOf(released))) {
      hud.toast(sim.sack.items.length ? (sim.sack.heldId == null ? 'Press 1–3 to reach into the sack' : 'Still reaching') : 'The sack is empty', 0.9);
    }

    // The world runs during a run and the carried-home scene; it waits at home and while the journal is open.
    const running = (mode === 'run' || mode === 'carried') && !journalView.open;
    acc += running ? dt * game.timeScale : 0;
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
      if (e.type === 'runEnd') onRunEnd(e);
      if (e.type === 'journal') persist();
    }
    if (mode === 'carried') {
      carriedTimer -= dt;
      if (carriedTimer <= 0) goHome(finishRun(db, home, sim, 'death'));
    }

    const held = playing ? input.chargeHeld() : null;
    const charge = held != null ? chargeOf(held) : null;
    view.render(dt, { charge });
    hud.update(dt, view, {
      chargeFraction: held != null ? Math.min(1, held / P.throwChargeTime) : null,
      locked: input.state.locked, uiOpen: !playing,
    });
    journalView.tick(dt);
    if (debug.open) { lab.tick(dt); world.tick(); }
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);

  // For poking at from the console.
  globalThis.tinies = { db, sim, view, journal, journalView, homeView, station, tuning, debug, lab, hud, game, input, get home() { return home; }, get mode() { return mode; }, variants: home.variants };
}

boot().catch((err) => {
  const el = document.getElementById('boot');
  el.classList.add('error');
  el.textContent = `Failed to start:\n${err.stack || err}`;
  console.error(err);
});
