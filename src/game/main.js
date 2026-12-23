// Entry point: load data and the save, create the sim, renderer, HUD and screens, and run the
// loop. The game is either at home (a yard to walk around), out on a run, or being carried home.

import { loadDb } from './loadData.js';
import { createSim, FIXED_DT } from '../core/sim.js';
import { populateTestArena, packDefaultSack } from './arena.js';
import { createRenderer } from './render.js';
import { loadModels } from './models.js';
import { withCoded } from './creatures/index.js';
import { readTestView, fixedCamera } from './testView.js';
import { createInput } from './input.js';
import { createHud } from './hud.js';
import { createDebugPanel, createTuningEditor, loadSavedTuning } from '../ui/debug.js';
import { createLab } from '../ui/lab.js';
import { createWorldPanel } from '../ui/worldPanel.js';
import { createJournalView } from '../ui/journalView.js';
import { createHomeView } from '../ui/homeView.js';
import { createModesView } from '../ui/modesView.js';
import { createModeHud } from '../ui/modeHud.js';
import { startMode, endMode } from '../core/modes/index.js';
import { createEvolutionStation } from '../ui/evolutionView.js';
import { createJournal } from '../core/journal.js';
import { FUND_COLORS } from '../core/vec.js';
import { createHome, cardOf, beginRun, finishRun, syncUnlocks, serialize, deserialize } from '../core/home.js';
import { enterYard, refreshYard, nearby, pettable, pickUp, letOut, pet } from '../core/yard.js';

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
  const [db, models] = await Promise.all([loadDb(), loadModels()]);
  loadSavedTuning(db); // tuning changes made in the debug panel carry over between sessions
  const params = new URLSearchParams(location.search);
  const test = readTestView(params);
  if (!test.hud) document.body.dataset.hud = 'off';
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
  const panelOpen = () => homeView.open || station.isOpen || modesView.open;
  const uiOpen = () => debug.open || journalView.open || panelOpen() || mode === 'carried';
  const input = createInput(canvas, { isUiOpen: uiOpen });
  const view = createRenderer(canvas, db, sim, withCoded(models), { steady: test.freeze != null });
  const hud = createHud(document.getElementById('hud'), document.getElementById('tags'), db, sim, { portrait: view.pictures.creature });
  const carried = document.getElementById('carried');

  // 'home': the yard. 'run': out in the wild (or the debug test arena). 'carried': the scene after a fall.
  let mode = 'home', carriedTimer = 0, freePlay = false;
  let selected = 0; // the slot of the hand that F and the mouse button throw
  const setMode = (m) => { mode = m; document.body.dataset.mode = m; };

  function goHome(summary = null) {
    const unlocked = syncUnlocks(db, home, journal);
    persist();
    enterYard(db, home, sim);
    input.state.yaw = sim.player.yaw;
    homeView.hide();
    station.close();
    setMode('home');
    homeView.welcome(summary, unlocked);
  }
  /** The walk home after a fall: the player on the backs of four small friends. */
  function carriedScene() {
    const row = carried.querySelector('.carried-scene'), card = cardOf(db, home, Object.keys(db.home.starter.creatures)[0]);
    const picture = (url, cls) => { const i = document.createElement('img'); i.src = url || ''; i.alt = ''; i.className = cls; return i; };
    const friend = view.pictures.creature(card.speciesId, FUND_COLORS[card.dominant]);
    row.replaceChildren(picture(view.pictures.fallen(), 'you'), ...[0, 1, 2, 3].map(() => picture(friend, 'friend')));
  }
  /** Home changed (packing, planting, a new strain, a patch): save, and bring the yard in line. */
  function homeChanged() {
    persist();
    if (mode === 'home') refreshYard(db, home, sim);
  }
  function goOut(time) {
    freePlay = false;
    beginRun(db, home, sim, { time });
    persist();
    homeView.hide();
    homeView.hideWelcome();
    station.close();
    setMode('run');
  }
  /** Debug: a run that does not touch storage. */
  function freeRun(time, arena = false) {
    freePlay = true;
    sim.mode = null;
    sim.yard = null;
    sim.resetPlayer();
    if (arena) { sim.agents.length = 0; sim.zones.length = 0; sim.projectiles.length = 0; sim.wild = null; sim.solids = []; sim.lantern = null; populateTestArena(sim); } else sim.startRun({ time });
    packDefaultSack(sim);
    homeView.hide();
    homeView.hideWelcome();
    station.close();
    setMode('run');
  }

  const game = {
    timeScale: 1, godMode: false, showDrives: false, slowMoments: true,
    get shake() { return view.shake; }, set shake(on) { view.shake = on; },
    lookedAt: () => view.lookedAt(0.2),
    resetArena() { freeRun(sim.wild ? sim.wild.time : 'day', !sim.wild); },
    startRun(time) { freeRun(time); },
    testArena() { freeRun('day', true); },
    playTest: (id, more) => playTest(id, more),
    goHome() { if (mode === 'run' && !freePlay) goHome(finishRun(db, home, sim, 'return')); else { if (sim.mode) endMode(sim); sim.resetPlayer(); sim.wild = null; sim.agents.length = 0; goHome(); } },
    clearCreatures() { sim.agents.length = 0; sim.zones.length = 0; sim.projectiles.length = 0; },
    packDefaultSack: () => packDefaultSack(sim),
    /** Debug: stock the home stores so the evolution station can be tried straight away. */
    giveMaterials() { for (const m of db.materialList) home.storage.materials[m.id] = (home.storage.materials[m.id] || 0) + 6; homeChanged(); if (homeView.open) homeView.render(); if (station.isOpen) station.render(); },
    unlockAll() {
      for (const u of db.home.unlocks) if (!home.unlocked.includes(u.id)) { home.unlocked.push(u.id); if (u.kind === 'plot') home.plots.push({ type: u.plotType, variantId: null }); }
      homeChanged(); if (homeView.open) homeView.render(); if (station.isOpen) station.render();
    },
  };

  const owned = () => {
    const ids = new Set([...Object.keys(home.storage.creatures), ...home.loadout, ...sim.sack.items.map((it) => it.variantId)]);
    return [...ids].map((id) => cardOf(db, home, id));
  };
  const journalView = createJournalView(document.body, { db, pictures: view.pictures, journal, getOwned: owned });
  const homeView = createHomeView(document.body, {
    db, pictures: view.pictures, getHome: () => home, getJournal: () => journal, onChange: homeChanged, onGo: goOut,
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
    db, pictures: view.pictures, seed, getHome: () => home, getJournal: () => journal,
    onChange: () => { homeChanged(); if (homeView.open) homeView.render(); },
  });

  // Other ways to fight, to try out. They leave the save alone.
  const modesView = createModesView(document.body, { db, pictures: view.pictures, onStart: playTest, onHome: () => game.goHome() });
  const modeHud = createModeHud(document.getElementById('hud'), document.getElementById('tags'), { db, sim, hud, view, picture: modesView.picture });
  document.getElementById('modes-toggle').addEventListener('click', () => { homeView.hideWelcome(); modesView.show(); });
  let slot = 0; // the card chosen in stop and go
  function playTest(id, { picks = [], time = 'day' } = {}) {
    freePlay = true; slot = 0;
    homeView.hide(); homeView.hideWelcome(); station.close(); modesView.hide();
    const m = startMode(sim, id, { picks, time });
    input.state.yaw = sim.player.yaw; input.state.pitch = sim.eye.pitch;
    setMode('run');
    hud.toast(m.def.name, 1.6);
  }
  /** The keys of a test mode. The rules decide what each one does. */
  function testControls(pressed, released, turned) {
    const m = sim.mode, act = m.act, id = m.id, main = released || pressed.has('KeyF') && id !== 'friend';
    if (m.field && !m.line) {
      M_ORDERS.forEach((o, i) => { if (pressed.has(`Digit${i + 1}`) || pressed.has(`Numpad${i + 1}`)) act.command(o.id); });
      const ring = input.takeRing(), order = ring && modeHud.orderOf(ring); if (order) act.command(order);
      if (pressed.has('KeyE')) act.gather();
    }
    if (id === 'card') {
      if (released && !act.throw(m.def.aims)) hud.toast(sim.sack.items.length ? 'The next one is still climbing up' : 'Everyone is out', 0.8);
      if (pressed.has('KeyR')) act.redraw();
      if (pressed.has('KeyQ')) sim.recall();
      if (input.attacking()) act.attack();
    } else if (id === 'swarm') {
      if (turned) act.turn(turned); if (pressed.has('KeyQ')) act.turn(1);
      if (released && !act.throw(m.def.aims) && !m.sack.throwCd) hud.toast('None ready yet', 0.8);
      if (pressed.has('KeyR')) act.favour();
      if (input.attacking()) act.attack();
    } else if (id === 'friend') {
      if (input.holding() || input.attacking()) act.attack();
      if (pressed.has('KeyZ')) act.grow(); if (pressed.has('KeyX')) act.split();
    } else if (id === 'line') {
      if (main) act.lunge(); if (pressed.has('KeyQ')) act.flip();
    } else if (id === 'rounds') {
      const n = m.rounds.hand.length;
      if (turned && n) slot = (((slot + turned) % n) + n) % n;
      for (let i = 0; i < n; i++) if (pressed.has(`Digit${i + 1}`)) slot = i;
      slot = Math.min(slot, Math.max(0, n - 1));
      if (released && m.rounds.phase === 'plan' && n && !act.place(slot, m.def.aims)) hud.toast('Not enough breath', 0.9);
      if (pressed.has('KeyX')) act.undo(); if (pressed.has('KeyR')) act.go();
    }
  }
  const M_ORDERS = db.modes.orders;

  const world = createWorldPanel(debug.addTab('world', 'World'), { db, getSim: () => sim, game, hud });
  const lab = createLab(debug.addTab('lab', 'Lab'), {
    db, variants: home.variants,
    onVariantChange: (speciesId) => { sim.refreshSpecies(speciesId); homeChanged(); if (homeView.open) homeView.render(); },
  });
  const tuning = createTuningEditor(debug.addTab('tuning', 'Tuning'), db, () => {
    lab.refresh();
    for (const sp of db.speciesList) sim.refreshSpecies(sp.id);
  }, { onCount: (n) => { document.getElementById('debug-toggle').textContent = n ? `Debug, ${n} tuned` : 'Debug'; } });
  document.getElementById('debug-toggle').addEventListener('click', () => debug.toggle());
  document.getElementById('boot').remove();

  // `?time=day` or `?time=night` skips home and starts a free run with a default sack (for testing).
  // `?mode=swarm` starts a test mode with its usual picks.
  if (db.modes.mode[params.get('mode')]) playTest(params.get('mode'), { time: params.get('time') === 'night' ? 'night' : 'day' });
  else if (params.has('time')) freeRun(params.get('time') === 'night' ? 'night' : 'day'); else goHome();

  function onRunEnd(e) {
    if (mode !== 'run' || sim.mode) return;
    if (freePlay) {
      // Debug runs loop: the gate does nothing, a fall restarts the run.
      if (e.outcome === 'death') { hud.toast('You fell. (Free run: starting again.)', 2); setTimeout(() => { if (freePlay) freeRun(sim.wild ? sim.wild.time : 'day'); }, 1800); } else { sim.wild.ended = null; sim.wild.leftGate = false; hud.toast('Free run: the gate is closed.', 1.5); }
      return;
    }
    if (e.outcome === 'return') { goHome(finishRun(db, home, sim, 'return')); return; }
    setMode('carried');
    carriedTimer = CARRIED_SECONDS;
    carriedScene();
    carried.classList.remove('play'); void carried.offsetWidth; carried.classList.add('play');
    input.releaseLock();
  }

  // `?freeze=N`: play N steps at once, without drawing them, and then hold still.
  if (test.freeze != null) {
    for (let i = 0; i < test.freeze; i++) sim.step(FIXED_DT, { yaw: input.state.yaw, pitch: input.state.pitch });
    sim.drainEvents();
  }

  // Big moments close to the player play slower, so there is time to see them: the fuse of a
  // reaction a little, and the reaction itself after a very short stop. Only the clock changes.
  let slow = 0, stop = 0, sinceSlow = 99;
  function moment(e) {
    if (!game.slowMoments || mode !== 'run' || !e.pos || Math.hypot(e.pos[0] - sim.player.pos[0], e.pos[2] - sim.player.pos[2]) > 16) return;
    if (e.type === 'fuse' && sinceSlow > 4) { slow = 0.75; sinceSlow = 0; }
    if (e.type === 'reaction') stop = Math.max(stop, slow > 0 ? 0.09 : 0.04);
  }
  function pace(dt) {
    sinceSlow += dt;
    if (stop > 0) { stop -= dt; return 0.04; }
    if (slow > 0) { slow -= dt; return 0.5 + 0.5 * Math.max(0, 1 - slow / 0.25); }
    return 1;
  }

  let last = performance.now(), acc = 0;
  function frame(now) {
    const dt = Math.min(0.1, (now - last) / 1000);
    last = now;

    const pressed = input.takePressed();
    if (pressed.has('Backquote')) debug.toggle();
    if (pressed.has('KeyH')) hud.toggleHelp();
    if (pressed.has('KeyJ')) { journalView.toggle(); if (journalView.open) input.releaseLock(); }
    const free = !debug.open && !journalView.open && !panelOpen();
    const testing = mode === 'run' && !!sim.mode, playing = mode === 'run' && free && !testing, atHome = mode === 'home' && free, fighting = testing && free && sim.mode.state === 'play';
    input.state.digitsThrow = !testing; input.state.rings = testing && !!sim.mode.field && !sim.mode.line;
    if ((atHome || fighting) && pressed.has('KeyM')) { homeView.hideWelcome(); modesView.show(fighting); input.releaseLock(); }
    if (testing && sim.mode.state !== 'play' && sim.mode.after > 1.8 && !modesView.open) { modesView.result(sim.mode); input.releaseLock(); }
    // At home: walk up to things and use them. E on a creature picks it up, E at a station opens it.
    let homeHint = '';
    if (atHome) {
      const near = nearby(db, home, sim), friend = pettable(db, sim);
      if (near && near.kind === 'creature') homeHint = `E pick up ${near.agent.card.name}`;
      else if (near && near.kind === 'station') homeHint = `E ${near.station.name}: ${near.station.prompt}`;
      else if (near && near.kind === 'plot') {
        const plot = home.plots[near.index];
        homeHint = `E ${db.plotTypes[plot.type].name} ${near.index + 1}: ${plot.variantId ? `growing ${cardOf(db, home, plot.variantId).name}` : 'nothing planted'}`;
      }
      if (friend) homeHint += `${homeHint ? ' · ' : ''}T pet ${friend.card.name}`;
      if (pressed.has('KeyE') && near) {
        if (near.kind === 'creature') { if (!pickUp(db, home, sim, near.agent)) hud.toast('It does not fit in the sack', 1.2); else persist(); }
        else {
          const kind = near.kind === 'plot' ? 'plot' : near.station.kind;
          if (kind === 'evolution') station.open(); else homeView.show(kind, near.kind === 'plot' ? near.index : null);
          homeView.hideWelcome();
          input.releaseLock();
        }
      }
      if (pressed.has('KeyT')) pet(db, sim);
      if (pressed.has('KeyC')) hud.toggleHeldCard();
    }
    if (playing) {
      if (pressed.has('KeyG') && !sim.eat(selected)) hud.toast('Nothing there to eat', 0.8);
      if (pressed.has('KeyX') && !sim.stow(selected)) hud.toast('There is nothing to swap it for', 0.9);
      if (pressed.has('KeyT') && !sim.feed()) hud.toast('Nothing to feed the sack. Gather something with E.', 1.4);
      if (pressed.has('KeyQ')) sim.recall();
      if (input.attacking()) sim.playerAttack();
      if (pressed.has('KeyC')) hud.toggleHeldCard();
      if (pressed.has('KeyE')) { const n = sim.scoop().length; if (n) hud.toast(`Scooped ${n}`, 0.8); sim.gather(); }
      if (pressed.has('KeyR')) sim.useNet();
      if (pressed.has('KeyL')) sim.toggleLantern();
    }

    const P = db.tuning.player, C = db.tuning.combat;
    const chargeOf = (held) => C.throwChargeMin + (C.throwChargeMax - C.throwChargeMin) * Math.min(1, held / P.throwChargeTime);
    const size = db.tuning.sack.handSize, turned = input.takeWheel(), released = input.takeThrow(), aiming = input.aiming();
    if (turned) selected = (((selected + turned) % size) + size) % size;
    const picked = released?.slot ?? aiming?.slot;
    if (picked != null && picked < size) selected = picked;
    if (fighting) testControls(pressed, released, turned);
    const ctl = playing || atHome || fighting ? input.read(dt) : { yaw: input.state.yaw, pitch: input.state.pitch };
    sim.player.yaw = ctl.yaw; sim.player.pitch = ctl.pitch;
    if (released && playing && (released.slot ?? 0) < size && !sim.deployOne(selected, chargeOf(released.held)) && !sim.sack.hand[selected]) hud.toast(sim.sack.items.length ? 'The next one is still climbing up' : 'The sack is empty', 0.9);
    if (released && atHome) { if (letOut(db, home, sim)) persist(); else hud.toast('The sack is empty', 0.9); }

    // The world runs during a run, the carried-home scene and at home (where it is peaceful); it waits while the journal is open.
    const running = !journalView.open && test.freeze == null && !(testing && modesView.open);
    acc += running ? dt * game.timeScale * pace(dt) : 0;
    let steps = 0;
    while (acc >= FIXED_DT && steps < 12) {
      sim.step(FIXED_DT, ctl);
      if (game.godMode) sim.player.rt.hp = sim.player.rt.maxHp;
      acc -= FIXED_DT; steps++;
    }
    if (steps === 12) acc = 0;

    for (const e of sim.drainEvents()) {
      view.onEvent(e); hud.onEvent(e); modeHud.onEvent(e); world.onEvent(e);
      if (e.type === 'fuse' || e.type === 'reaction') moment(e);
      if (e.type === 'check' && e.fired) lab.viewer.addEvent(e.composition, db.effects[e.fired].color);
      if (e.type === 'runEnd') onRunEnd(e);
      if (e.type === 'journal') persist();
    }
    if (mode === 'carried') {
      carriedTimer -= dt;
      if (carriedTimer <= 0) goHome(finishRun(db, home, sim, 'death'));
    }

    const held = playing && aiming && sim.sack.hand[selected] ? aiming.held : null;
    const charge = held != null ? chargeOf(held) : null;
    view.render(dt, { charge, throwing: sim.sack.hand[selected]?.card || null, fixed: fixedCamera(test, sim), ring: fighting && sim.mode.def.aims && (!sim.mode.rounds || sim.mode.rounds.phase === 'plan') ? sim.mode.def.aims : null });
    globalThis.__game.ready = true;
    hud.update(dt, view, {
      chargeFraction: held != null ? Math.min(1, held / P.throwChargeTime) : null,
      locked: input.state.locked, uiOpen: !(playing || atHome || fighting), homeHint, selected,
    });
    modeHud.update({ turn: input.state.ring, slot, quiet: panelOpen() });
    journalView.tick(dt);
    if (debug.open) { lab.tick(dt); world.tick(); }
    requestAnimationFrame(frame);
  }
  // What an automated check needs to know about the game.
  globalThis.__game = {
    ready: false, models,
    get state() { return { mode, time: sim.time, agents: sim.agents.length }; },
    get draws() { return view.info.render.calls; },
    get triangles() { return view.info.render.triangles; },
  };
  requestAnimationFrame(frame);

  // For poking at from the console.
  globalThis.tinies = { db, sim, view, journal, journalView, homeView, modesView, modeHud, station, tuning, debug, lab, hud, game, input, get home() { return home; }, get mode() { return mode; }, variants: home.variants };
}

boot().catch((err) => {
  const el = document.getElementById('boot');
  el.classList.add('error');
  el.textContent = `Failed to start:\n${err.stack || err}`;
  console.error(err);
});
