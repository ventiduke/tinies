// Entry point: load data and the save, create the sim, renderer, HUD and screens, and run the
// loop. The game is either at home (a yard to walk around), out on a trip, or being carried home.
// The older ways to play are in the debug panel, under "Test area". They leave the save alone.

import { loadDb } from './loadData.js';
import { createSim, FIXED_DT } from '../core/sim.js';
import { populateTestArena, packDefaultSack } from './arena.js';
import { createRenderer } from './render.js';
import { loadModels } from './models.js';
import { withCoded } from './creatures/index.js';
import { loadGuests } from './creatures/guests.js';
import { loadRobots, needs } from './players/index.js';
import { readLook, keepLook } from './players/look.js';
import { readTestView, fixedCamera } from './testView.js';
import { createInput } from './input.js';
import { createHud } from './hud.js';
import { createDebugPanel, createTuningEditor, loadSavedTuning } from '../ui/debug.js';
import { createLab } from '../ui/lab.js';
import { createWorldPanel } from '../ui/worldPanel.js';
import { createJournalView } from '../ui/journalView.js';
import { createCampView } from '../ui/campView.js';
import { createTrainView } from '../ui/trainView.js';
import { createModesView } from '../ui/modesView.js';
import { createModeHud } from '../ui/modeHud.js';
import { startMode, endMode } from '../core/modes/index.js';
import { createJournal } from '../core/journal.js';
import { FUND_COLORS } from '../core/vec.js';
import { createFollow } from './follow.js';
import { createTouch } from './touch.js';
import { giftOf } from '../core/trip/walk.js';
import { createBetween } from './between.js';
import { baseCard, button, h } from '../ui/parts.js';
import { icon } from '../ui/icons.js';
import { createTestArea } from '../ui/testArea.js';
import { createSound } from './sound/engine.js';
import { createCues } from './sound/cues.js';
import { createSoundButton } from '../ui/soundView.js';
import { deserialize } from '../core/home.js';
import { pet } from '../core/yard.js';
import * as C from '../core/trip/camp.js';
import { groundAhead, pinAt, withPin } from '../core/trip/map.js';
import * as H from '../core/trip/homeland.js';
import * as M from '../core/trip/mountain.js';
import { createParty, codeOf } from '../net/party.js';
import { peerLines, tabLines } from '../net/lines.js';
import { startWorld } from '../net/world.js';
import { readName } from '../ui/partyView.js';
import { enterCamp, refreshCamp, nearStation, pettable, carry, hold, putDown, letGo } from '../core/trip/yard.js';

const SAVE_KEY = 'tinies.trip.v1', OLD_SAVE = 'tinies.save.v1'; // the older game's save is read once and never changed
const CARRIED_SECONDS = 4.5;

function loadSave(db) {
  try {
    const saved = C.loadCamp(localStorage.getItem(SAVE_KEY) || '', db);
    if (saved) return saved;
    const old = deserialize(localStorage.getItem(OLD_SAVE) || '');
    if (old) return { camp: C.campFromOldHome(db, old.home), journal: old.journal };
  } catch { /* storage unavailable: play without saving */ }
  return { camp: newCamp(db), journal: createJournal() };
}

/** A new save gets a wild of its own. `?seed=` picks one, for checks and pictures. */
const newCamp = (db) => C.createCamp(db, Number(new URLSearchParams(location.search).get('seed')) || 1 + Math.floor(Math.random() * 2 ** 31));

async function boot() {
  const [db, models, guests] = await Promise.all([loadDb(), loadModels(), loadGuests(), needs(readLook().body) ? loadRobots() : null]);
  loadSavedTuning(db); // tuning changes made in the debug panel carry over between sessions
  const params = new URLSearchParams(location.search);
  const test = readTestView(params);
  if (!test.hud) document.body.dataset.hud = 'off';
  const seed = Number(params.get('seed')) || 20261221;
  if (params.has('fresh')) { try { localStorage.removeItem(SAVE_KEY); } catch { /* ignore */ } }

  // The save: the stables, the stores and the journal. The sim shares the journal.
  const save = loadSave(db), journal = save.journal, variants = {};
  let camp = save.camp;
  const sim = createSim(db, { seed, variants, journal });
  const persist = () => { try { localStorage.setItem(SAVE_KEY, C.saveCamp(camp, journal)); } catch { /* ignore */ } };

  const canvas = document.getElementById('game');
  const debug = createDebugPanel(document.body, { onToggle: (open) => { if (open) input.releaseLock(); } });
  const panelOpen = () => campView.open || modesView.open || trainView.open;
  const uiOpen = () => debug.open || journalView.open || panelOpen() || mode === 'carried';
  const input = createInput(canvas, { isUiOpen: uiOpen });
  const view = createRenderer(canvas, db, sim, withCoded(models, undefined, guests), { steady: test.freeze != null });
  const hud = createHud(document.getElementById('hud'), document.getElementById('tags'), db, sim, { portrait: view.pictures.creature });
  const carried = document.getElementById('carried');

  // 'home': the yard. 'run': out in the wild (a trip, or something from the test area). 'carried': the scene after a fall.
  let mode = 'home', carriedTimer = 0, freePlay = false;
  let selected = 0; // the slot of the hand that F and the mouse button throw
  const setMode = (m) => { mode = m; document.body.dataset.mode = m; };

  function goHome(summary = null) {
    persist();
    enterCamp(db, camp, sim);
    input.state.yaw = sim.player.yaw; input.state.pitch = db.trip.eye.pitch;
    campView.hide(); setMode('home');
    if (summary) { campView.result(summary); input.releaseLock(); } else campView.welcome();
  }
  /** The walk home after a fall: the player on the backs of four small friends. */
  function carriedScene() {
    const row = carried.querySelector('.carried-scene'), a = C.animalOf(camp, camp.party[0]) || camp.animals[0];
    const picture = (url, cls) => { const i = document.createElement('img'); i.src = url || ''; i.alt = ''; i.className = cls; return i; };
    const friend = view.pictures.creature(a.species, FUND_COLORS[baseCard(db, a.species).dominant], sim.mode?.friends?.groups.find((g) => g.animal === a.id)?.def.form || null);
    row.replaceChildren(picture(view.pictures.fallen(), 'you'), ...[0, 1, 2, 3].map(() => picture(friend, 'friend')));
  }
  /** Something changed at home: save, and bring the yard in line. */
  function campChanged() { persist(); if (mode === 'home') refreshCamp(db, camp, sim); }
  function goOut(time) {
    freePlay = false; slot = 0;
    C.beginTrip(db, camp, sim, { time });
    input.state.yaw = sim.player.yaw; input.state.pitch = sim.eye.pitch;
    campView.hide(); campView.hideWelcome(); setMode('run');
    hud.toast(time === 'night' ? 'Into the wild, by night' : 'Into the wild, by day', 1.8);
  }
  // ---- Playing together (src/net/) ------------------------------------------------------------------------------
  const net = createParty(db, {
    lines: params.get('party') === 'tabs' ? tabLines() : peerLines(db.party.broker), world: startWorld,
    who: () => ({ name: readName(), look: view.traveller.look, staff: camp.staff }), land: (time) => C.sharedKit(db, camp, time),
    onChange: () => { if (campView.open && ['party', 'gate'].includes(campView.kind)) campView.render(); }, onGo: goShared,
    onLost: (link) => { if (sim.mode?.party === link && sim.mode.state === 'play') sim.mode.finish(true, 'lost'); },
  });
  addEventListener('pagehide', () => net.leave());
  /** Somebody of the party set out. Whoever is at home goes along. */
  function goShared(trip) {
    if (mode !== 'home') { hud.toast('Your party has set out. Follow them through the gate at home', 4); return; }
    freePlay = false; slot = 0; if (sim.yard?.carry) letGo(db, sim);
    C.beginTrip(db, camp, sim, { time: trip.time, shared: net.join() });
    input.state.yaw = sim.player.yaw; input.state.pitch = sim.eye.pitch; journalView.toggle(false);
    campView.hide(); campView.hideWelcome(); setMode('run'); hud.toast('Into the wild, together', 1.8);
  }
  /** The trip is over: the party hears of it, and what was found is kept. */
  function tripOver() { net.back(); return C.endTrip(db, camp, sim); }
  /** Debug: a run that does not touch storage. */
  function freeRun(time, arena = false) {
    freePlay = true;
    sim.mode = null; sim.eye = null;
    sim.yard = null;
    sim.resetPlayer();
    if (arena) { sim.agents.length = 0; sim.zones.length = 0; sim.projectiles.length = 0; sim.wild = null; sim.solids = []; sim.lantern = null; populateTestArena(sim); } else sim.startRun({ time });
    packDefaultSack(sim);
    campView.hide(); campView.hideWelcome(); setMode('run');
  }

  const game = {
    timeScale: 1, godMode: false, showDrives: false, slowMoments: true,
    get shake() { return view.shake; }, set shake(on) { view.shake = on; },
    lookedAt: () => view.lookedAt(0.2),
    resetArena() { freeRun(sim.wild ? sim.wild.time : 'day', !sim.wild); },
    startRun(time) { freeRun(time); },
    testArena() { freeRun('day', true); },
    playTest: (id, more) => playTest(id, more),
    /** Leaving a trip this way counts as a fall. Anything else from the test area just ends. */
    goHome() { if (sim.mode?.arena) { endMode(sim); goHome(); return; } if (sim.mode?.id === 'trip') { sim.mode.finish(false); return; } if (sim.mode) endMode(sim); goHome(); },
    startTrip: (time) => goOut(time),
    train: (set = null) => { if (set) trainView.put(set); train(trainView.set); }, trainMenu: () => trainMenu(),
    /** Debug: out on a trip, right at the lair of one of the big foes, with friends who have eaten a little. */
    bigFight(who, time = 'day') {
      goOut(time); const W = sim.mode.world, p = sim.player; let lair = null; for (let r = 0; r < 12 && !lair; r++) lair = W.lairsNear(r * 300, 0).find((l) => l.def.boss === who); if (!lair) return;
      p.pos = [lair.at[0], 0, lair.at[1] - 17]; p.yaw = input.state.yaw = 0; for (const u of sim.mode.field.units) u.pos = [p.pos[0] + 1.5, 0, p.pos[2] - 1]; sim.mode.raidIn = 90; for (const g of sim.mode.friends.groups) while (g.level < 3) sim.mode.friends.feed(1);
    },
    clearCreatures() { sim.agents.length = 0; sim.zones.length = 0; sim.projectiles.length = 0; },
    packDefaultSack: () => packDefaultSack(sim),
    campChanged: () => campChanged(),
    /** Debug: stock the stores, or have everything, so the menus of home can be tried straight away. */
    giveMaterials() { for (const id of ['heartstone', ...db.trip.throws.map((t) => t.id)]) C.store(camp, id, 6); campChanged(); campView.render(); },
    unlockAll() { camp.stables = db.trip.stables.upgrades.length; for (const f of db.trip.friends) C.unlock(db, camp, f.id); for (const a of camp.animals) { delete a.guest; delete a.spent; a.best = 5; const k = M.kindOf(db, a.species); if (!k) continue; k.pures.slice(1).forEach((key) => { a.known[key] = { pure: true }; }); for (const key of [...k.floors[0], ...k.gems, ...k.floors.slice(1, 5).flatMap((l) => l.slice(0, 5))]) if (!C.knows(db, a, key)) a.known[key] = { from: k.pures[0], find: 'ash' }; } for (const s of db.trip.staffs) camp.staffs[s.id] = db.builds.staff[s.id].costs.length + 1; camp.hearth = db.trip.hearth.length; H.haveEverything(db, camp); campChanged(); campView.render(); },
  };

  const sound = createSound(), speaker = createSoundButton(document.body, sound);
  { const b = button([icon('robot'), 'Your robot', h('kbd', '', 'P')], () => { b.blur(); showRobot(); }); b.id = 'robot-toggle'; b.title = 'Change how you look: three robots, and their colours'; document.body.append(b); }
  const journalView = createJournalView(document.body, { db, pictures: view.pictures, journal, getOwned: () => [...new Set(camp.animals.map((a) => a.species))].map((id) => baseCard(db, id)) });
  const campView = createCampView(document.body, {
    onClose: () => { if (backToTraining) { backToTraining = false; trainMenu(); } },
    db, pictures: view.pictures, getCamp: () => camp, getJournal: () => journal, party: net, onChange: campChanged, onGo: (time) => (net.state === 'on' ? net.start(time) : goOut(time)), onTrain: () => { campView.hide(); trainMenu(); },
    onBuilt: (at, size) => sim.emit({ type: 'yard', kind: 'built', pos: [at[0], 0, at[1]], size }),
    onCarry: (kind) => { if (carry(db, sim, kind)) campView.hide(); },
    getTrip: () => (sim.mode?.id === 'trip' ? sim.mode : null), getPlayer: () => sim.player, onPins: setPins,
    robot: { get look() { return view.traveller.look; }, wear(look) { keepLook(look); const done = view.traveller.wear(look); net.changed(); return done; }, load: loadRobots, ready: (id) => !needs(id) },
    look: (to) => { if (to) input.keep(to); return { speed: input.state.speed, invert: input.state.invert }; }, sound, onSound: () => speaker.update(), onJournal: () => journalView.toggle(true), onGiveUp: () => game.goHome(),
    onReset: () => {
      camp = newCamp(db);
      for (const k of Object.keys(journal)) delete journal[k];
      Object.assign(journal, createJournal());
      goHome();
    },
  });

  function setPins(pins) { camp.wild.pins = pins; if (sim.mode?.map) sim.mode.map.pins = pins; campChanged(); }
  /** G: a pin where the player looks. Looking at one of theirs takes it away. */
  function pinAhead() {
    const m = sim.mode, cam = view.camera, eye = cam.position.toArray(), dir = cam.getWorldDirection(cam.position.clone()).toArray(), at = groundAhead(m.world, eye, dir, db.lands.map.far), old = pinAt(m.map.pins, at, Math.max(db.lands.map.apart, Math.hypot(at[0] - eye[0], at[1] - eye[2]) * 0.09));
    setPins(old ? m.map.pins.filter((p) => p !== old) : withPin(db, m.map.pins, 'go', at)); if (!old) view.pinged(m.map.pins.at(-1));
  }

  const modesView = createModesView(document.body, { db, pictures: view.pictures, onStart: playTest, onHome: () => game.goHome() });
  const modeHud = createModeHud(document.getElementById('hud'), document.getElementById('tags'), { db, sim, hud, view, picture: modesView.picture });
  const trainView = createTrainView(document.body, { db, pictures: view.pictures, picture: modesView.picture, ready: () => view.foesReady(), onStart: train, onHome: () => game.goHome(), onRobot: () => showRobot(true) });
  let backToTraining = false;
  /** P, or the button at home: another robot, other colours. From the menu of the training ground it leads back there. */
  function showRobot(training = false) { backToTraining = training; if (training) trainView.hide(); campView.show('robot'); input.releaseLock(); }
  let trainLand = null; // the land of the training ground, kept from one round to the next
  /** The training ground: a trip that keeps nothing. */
  function train(set) {
    freePlay = true; slot = 0; aimed = false; const again = sim.mode?.arena && sim.mode.combat.on;
    trainLand = C.beginTraining(db, camp, sim, set, trainLand).world; input.state.yaw = sim.player.yaw; input.state.pitch = sim.eye.pitch;
    campView.hide(); campView.hideWelcome(); modesView.hide(); setMode('run'); if (again && set.free) sim.mode.combat.toggle(true, true);
  }
  function trainMenu(after = null) { view.loadFoes(); trainView.show({ on: !!sim.mode?.arena, after }); input.releaseLock(); }
  let slot = 0; // what is chosen in the sack, or the card in stop and go
  function playTest(id, { picks = [], time = 'day' } = {}) {
    freePlay = true; slot = 0;
    campView.hide(); campView.hideWelcome(); modesView.hide();
    const m = startMode(sim, id, { picks, time });
    input.state.yaw = sim.player.yaw; input.state.pitch = sim.eye.pitch;
    setMode('run');
    hud.toast(m.def.name, 1.6);
  }
  /** On a trip: the staff strikes, and what is chosen in the sack flies when Q is let go. */
  function tripControls(m, pressed, turned) {
    if (pressed.has('KeyZ')) m.act.focus();
    if (pressed.has('KeyB') && m.combat.can) m.act.combat();
    if (pressed.has('KeyR') && !m.arena) { if (m.act.launch()) { aimed = false; return; } if (m.drone.wait > 0) hud.toast(`The drone is charging. ${Math.ceil(m.drone.wait)} seconds`, 1.2); }
    const n = m.bag.items.length;
    if (turned && n) slot = (((slot + turned) % n) + n) % n;
    slot = Math.max(0, Math.min(slot, n - 1));
    if (input.holding() || input.attacking()) m.act.attack();
    const it = m.bag.items[slot], can = it && db.trip.throwOf[it.id];
    if (pressed.has('KeyQ')) { if (can?.drink) m.act.toss(slot); else if (can) aimed = true; else hud.toast(it ? 'That one goes home with you' : 'Nothing to throw', 1); aimAt = aimed && touch.on ? m.act.aimHelp() : null; }
    if (aimed && !input.down('KeyQ')) { aimed = false; if (can) m.act.toss(slot); }
    m.act.aim(aimed);
    if (pressed.has('KeyX')) m.act.drop(slot);
  }
  let aimed = false, aimAt = null; // on a touch screen a throw starts out aimed at the closest foe ahead
  /** Where the camera should look to keep somebody in view, seen from where it looks now. While aiming: so that the throw lands at their feet. */
  function facing(f, aiming) {
    const p = sim.player, E = sim.eye, dx = f.pos[0] - p.pos[0], dz = f.pos[2] - p.pos[2], d = Math.max(1.2, Math.hypot(dx, dz)), G = sim.ground, up = G ? G.heightAt(f.pos[0], f.pos[2]) - G.heightAt(p.pos[0], p.pos[2]) - p.pos[1] : 0;
    const yaw = Math.atan2(dx, dz) + (aiming ? Math.atan2(E.side, d) : 0), pitch = aiming ? Math.atan2(up - E.height, d) : Math.max(-0.5, Math.min(0.12, Math.atan2(up + f.size * 0.45 - E.height, d + E.back * 0.5)));
    return { yaw: Math.atan2(Math.sin(yaw - input.state.yaw), Math.cos(yaw - input.state.yaw)), pitch };
  }
  /** The drone is up: it flies with the keys that walk, and tags instead of striking. */
  function droneControls(m, pressed, released) {
    if (released || pressed.has('KeyE')) m.act.tag();
    if (pressed.has('KeyR')) m.act.recall();
  }
  /** The keys of a trip or a test mode. The rules decide what each one does. */
  // ---- Home: what one stands next to, and carrying something small about
  function hintFor(near, friend) {
    if (near.land) return `E ${near.land.name}: clear it`;
    if (near.lot) return near.lot.building ? `E ${db.buildings.building[near.lot.building.kind].name}${({ mapRoom: ': look at the map', research: ': mix and try things out' })[near.lot.building.kind] || ''}` : 'E Free lot: build here';
    if (near.built) return `E ${near.built.def.name}: move it`;
    return near.animal != null ? `E ${friend.card.name}` : `E ${near.station.name}${near.station.prompt ? `: ${near.station.prompt}` : ''}`;
  }
  const NOT_HERE = { fence: 'It has to stand inside the fence', lot: 'Lots are for buildings', taken: 'Something is in the way' };
  /** While the hands are full: E puts it down, the wheel turns it, X puts it back. A new one is followed by the next. */
  function placing(pressed) {
    const c = sim.yard.carry, def = db.buildings.building[c.kind];
    if (pressed.has('KeyX')) { letGo(db, sim); return ''; }
    if (pressed.has('KeyE')) { const how = putDown(db, sim); if (how) { persist(); if (how === 'built') carry(db, sim, c.kind); } else hud.toast(NOT_HERE[c.no] || 'It cannot stand here', 1.4); }
    return sim.yard.carry ? `${c.no ? NOT_HERE[c.no] || 'Not here' : `E put the ${def.name.toLowerCase()} down`} · Wheel turn it · X ${c.id == null ? 'stop' : 'put it back'}` : '';
  }

  function testControls(pressed, released, turned) {
    if (sim.mode.drone?.flying) { droneControls(sim.mode, pressed, released); return; }
    const m = sim.mode, act = m.act, id = m.id, main = released || pressed.has('KeyF') && id !== 'friend';
    if (id === 'trip') tripControls(m, pressed, turned);
    if (m.field && !m.line) {
      const spells = m.combat?.on && m.combat.way.wheel; if (spells) for (let i = 0; i < 9; i++) if (pressed.has(`Digit${i + 1}`)) m.combat.way.choose(i); // on the open wheel the numbers are the spells
      if (!spells) m.field.orders.forEach((o) => { if (pressed.has(`Digit${o.key}`) || pressed.has(`Numpad${o.key}`)) act.command(o.id); });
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

  createTestArea(debug.addTab('modes', 'Test area'), { db, game, picture: modesView.picture, onModes: () => { debug.setOpen(false); campView.hideWelcome(); modesView.show(); }, onClose: () => debug.setOpen(false) });
  const world = createWorldPanel(debug.addTab('world', 'World'), { db, getSim: () => sim, game, hud });
  const lab = createLab(debug.addTab('lab', 'Lab'), {
    db, variants,
    onVariantChange: (speciesId) => sim.refreshSpecies(speciesId),
  });
  const tuning = createTuningEditor(debug.addTab('tuning', 'Tuning'), db, () => {
    lab.refresh();
    for (const sp of db.speciesList) sim.refreshSpecies(sp.id);
  }, { onCount: (n) => { document.getElementById('debug-toggle').textContent = n ? `Debug, ${n} tuned` : 'Debug'; } });
  document.getElementById('debug-toggle').addEventListener('click', () => debug.toggle());
  document.getElementById('boot').remove();

  // `?trip=day` or `?trip=night` skips home. `?mode=swarm` starts a test mode with its usual picks,
  // and `?time=day` or `?time=night` the older game with a default sack.
  if (db.modes.mode[params.get('mode')]) playTest(params.get('mode'), { time: params.get('time') === 'night' ? 'night' : 'day' });
  else if (params.has('train')) { train(trainView.set); trainMenu(); }
  else if (params.has('trip')) goOut(params.get('trip') === 'night' ? 'night' : 'day');
  else if (params.has('time')) freeRun(params.get('time') === 'night' ? 'night' : 'day'); else goHome();

  // `?join=ABCDE`: a link somebody of a party sent.
  if (codeOf(db, params.get('join') || '')) { const code = codeOf(db, params.get('join')); campView.partyCode(code); campView.show('party'); if (readName()) net.enter(code); else hud.toast('Say who you are, then press Join', 3); }

  function onRunEnd(e) {
    if (mode !== 'run' || sim.mode) return;
    if (freePlay) {
      // Debug runs loop: the gate does nothing, a fall restarts the run.
      if (e.outcome === 'death') { hud.toast('You fell. (Free run: starting again.)', 2); setTimeout(() => { if (freePlay) freeRun(sim.wild ? sim.wild.time : 'day'); }, 1800); } else { sim.wild.ended = null; sim.wild.leftGate = false; hud.toast('Free run: the gate is closed.', 1.5); }
      return;
    }
    if (e.outcome === 'return') { goHome(); return; }
    fall();
  }
  function fall() {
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
    if (e.type === 'field') { if (e.what === 'dodged' && e.big && sinceSlow > 2) { slow = 0.55; sinceSlow = 0; } else if (e.what === 'bigThrow' && (e.id === 'resinBomb')) stop = Math.max(stop, 0.09); else if (e.what === 'toppled') { stop = Math.max(stop, 0.12); slow = 0.5; } else if (e.what === 'bigFelled') { stop = 0.16; slow = 1.1; } else if (e.what === 'blowLands' && e.hits && e.heavy) stop = Math.max(stop, e.id === 'cuts' ? 0.02 : 0.075); else if (e.what === 'guarded' && e.perfect) { stop = Math.max(stop, 0.09); slow = Math.max(slow, 0.3); } return; }
    if (e.type === 'reaction') stop = Math.max(stop, slow > 0 ? 0.09 : 0.04);
  }
  function pace(dt) {
    sinceSlow += dt;
    if (stop > 0) { stop -= dt; return 0.04; }
    if (slow > 0) { slow -= dt; return 0.5 + 0.5 * Math.max(0, 1 - slow / 0.25); }
    return 1;
  }

  const cues = createCues(sound, { db, sim, view });
  const touch = createTouch(document.body, { input, canvas, onSlot: (i) => { slot = i; }, lookable: () => !uiOpen() });
  const follow = createFollow(db.trip.eye.follow), between = createBetween(sim);
  let last = performance.now(), acc = 0, wasUp = false;
  function frame(now) {
    requestAnimationFrame(frame); // first of all: an error further down then costs one picture, and does not stop the game
    between.back(); // for the same reason: nobody stays where they were only drawn
    const dt = Math.max(0, Math.min(0.1, (now - last) / 1000)); // the first frame can carry a time from before `last`
    last = now;

    const pressed = input.takePressed();
    if (pressed.has('Backquote')) debug.toggle();
    if (pressed.has('KeyH')) { if (sim.mode?.id === 'trip') modeHud.toggleKeys(); else hud.toggleHelp(); }
    if (pressed.has('KeyJ')) { journalView.toggle(); if (journalView.open) input.releaseLock(); }
    const free = !debug.open && !journalView.open && !panelOpen();
    const testing = mode === 'run' && !!sim.mode, playing = mode === 'run' && free && !testing, atHome = mode === 'home' && free, fighting = testing && free && sim.mode.state === 'play';
    input.state.gifts = !!sim.yard || !!sim.mode?.free; input.state.digitsThrow = !testing; input.state.rings = testing && !!sim.mode.field && !sim.mode.line && !sim.mode.drone?.flying;
    const loose = !!sim.yard || !!sim.mode?.free; const look = sim.mode?.drone?.flying ? db.trip.drone : loose ? db.trip.eye : null; input.state.lowest = look ? look.lowest : -0.6; input.state.highest = look ? look.highest : 1;
    const out = sim.mode?.id === 'trip';
    if (fighting && out && sim.mode.arena && (pressed.has('KeyN') || pressed.has('KeyM'))) trainMenu();
    else if (fighting && pressed.has('KeyM')) { if (out) campView.show('pause'); else modesView.show(true); input.releaseLock(); }
    if (fighting && out && pressed.has('KeyC') && !sim.mode.drone.flying && !sim.mode.combat.on) sim.mode.act.sneak();
    if (fighting && out && pressed.has('KeyT') && !sim.mode.drone.flying && campView.canChoose()) { campView.show('choose'); input.releaseLock(); }
    if (fighting && out && pressed.has('KeyY') && !sim.mode.drone.flying) { campView.show('mix'); input.releaseLock(); }
    if (fighting && out && !sim.mode.arena && pressed.has('Tab') && !sim.mode.drone.flying) { campView.show('map'); input.releaseLock(); }
    if (fighting && out && !sim.mode.arena && pressed.has('KeyG')) pinAhead();
    if (pressed.has('KeyP') && ((atHome && !sim.yard?.carry) || (fighting && out && !sim.mode.drone.flying))) showRobot();
    if (testing && !out && sim.mode.state !== 'play' && sim.mode.after > 1.8 && !modesView.open) { modesView.result(sim.mode); input.releaseLock(); }
    if (testing && out && sim.mode.arena) { if (sim.mode.state !== 'play' && sim.mode.after > 1.3 && !trainView.open) trainMenu(`You fell after ${Math.round(sim.mode.time)} seconds. Change something, or start again.`); }
    else if (testing && out && sim.mode.state !== 'play' && sim.mode.after > (sim.mode.state === 'home' ? 0.5 : 1.3)) { if (sim.mode.state === 'home') goHome(tripOver()); else { net.back(); fall(); } }
    // At home: walk up to things and use them with E.
    let homeHint = '';
    if (atHome && sim.yard?.carry) homeHint = placing(pressed);
    else if (atHome) {
      const near = nearStation(db, sim), friend = pettable(db, sim);
      if (near) homeHint = hintFor(near, friend);
      if (friend) homeHint += `${homeHint ? ' · ' : ''}T pet${near?.animal != null ? '' : ` ${friend.card.name}`}`;
      if (pressed.has('KeyE') && near?.built) { carry(db, sim, near.built.kind, near.built.id); homeHint = ''; }
      else if (pressed.has('KeyE') && near) { if (near.land || near.lot) campView.show(near.land ? 'land' : ({ mapRoom: 'map', research: 'research' })[near.lot.building?.kind] || 'lot', (near.land || near.lot).id); else campView.show(near.station?.kind || 'stables', near.animal ?? null); input.releaseLock(); }
      if (pressed.has('KeyT')) pet(db, sim);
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

    const P = db.tuning.player, K = db.tuning.combat;
    const chargeOf = (held) => K.throwChargeMin + (K.throwChargeMax - K.throwChargeMin) * Math.min(1, held / P.throwChargeTime);
    const size = db.tuning.sack.handSize, turned = input.takeWheel(), released = input.takeThrow(), aiming = input.aiming();
    if (turned) selected = (((selected + turned) % size) + size) % size;
    const picked = released?.slot ?? aiming?.slot;
    if (picked != null && picked < size) selected = picked;
    if (fighting) testControls(pressed, released, turned);
    if (atHome && sim.yard?.carry) hold(db, sim, turned);
    // The drone looks around by itself. Afterwards the camera is where the player left it.
    const up = !!sim.mode?.drone?.flying;
    if (up !== wasUp) { wasUp = up; input.state.yaw = up ? sim.mode.drone.yaw : sim.player.yaw; input.state.pitch = up ? sim.mode.drone.pitch : sim.player.pitch; }
    const magic = sim.mode?.combat?.on ? sim.mode.combat.way.wheel : null; if (magic) input.state.spells ||= { x: 0, y: 0 }; else input.state.spells = null;
    input.state.fine = sim.eye?.fine || 1; // through a narrow look the mouse goes slower
    const ctl = playing || atHome || fighting ? input.read(dt) : { yaw: input.state.yaw, pitch: input.state.pitch };
    if (magic) ctl.pick = input.state.spells;
    const looked = input.takeLook();
    if (loose && !up && ctl.forward != null) { // the free camera goes along (follow.js)
      const F = sim.mode?.field, p = sim.player, E = db.trip.eye, face = aimed ? aimAt || sim.focus : sim.focus, v = Math.hypot(p.vel[0], p.vel[2]);
      const slope = sim.ground && v > 1 ? Math.max(-0.8, Math.min(0.8, (sim.ground.heightAt(p.pos[0] + (p.vel[0] / v) * 5, p.pos[2] + (p.vel[2] / v) * 5) - sim.ground.heightAt(p.pos[0], p.pos[2])) / 5)) : 0;
      if (looked) aimAt = null;
      const w = follow.step(dt, ctl, { looked, busy: (aimed && !face) || !!input.state.ring || !!sim.mode?.combat?.aims, fight: F ? F.sinceAttack < E.follow.fight || !!F.twirl : false, run: v / db.tuning.player.sprintSpeed, slope, pitch: input.state.pitch, level: sim.eye?.pitch ?? E.pitch, target: face && !face.dead && !sim.mode?.combat?.aims ? facing(face, aimed) : null });
      input.state.yaw += w.turn; input.state.pitch = Math.max(input.state.lowest, Math.min(input.state.highest, input.state.pitch + w.tilt)); ctl.yaw = input.state.yaw; ctl.pitch = input.state.pitch; ctl.forward = w.forward; ctl.strafe = w.strafe;
    } else follow.reset();
    if (!up) { sim.player.yaw = ctl.yaw; sim.player.pitch = ctl.pitch; }
    if (released && playing && (released.slot ?? 0) < size && !sim.deployOne(selected, chargeOf(released.held)) && !sim.sack.hand[selected]) hud.toast(sim.sack.items.length ? 'The next one is still climbing up' : 'The sack is empty', 0.9);

    // The world runs during a run, the carried-home scene and at home (where it is peaceful); it waits while the journal is open.
    const shared = !!sim.mode?.party, running = test.freeze == null && (shared || (!journalView.open && !(testing && panelOpen()))); // with others in it the wild never waits, and never slows down
    acc += running ? (shared ? dt : dt * game.timeScale * pace(dt) * (sim.mode?.combat?.way?.slow ?? 1)) : 0;
    let steps = 0;
    while (acc >= FIXED_DT && steps < 12) {
      between.mark(); sim.step(FIXED_DT, up && !sim.mode?.drone?.flying ? {} : ctl); // the drone came back in the middle of a frame
      if (game.godMode) sim.player.rt.hp = sim.player.rt.maxHp;
      acc -= FIXED_DT; steps++;
    }
    if (steps === 12) acc = 0;
    if (steps) input.stepped();

    for (const e of sim.drainEvents()) {
      view.onEvent(e); hud.onEvent(e); modeHud.onEvent(e); world.onEvent(e); cues.onEvent(e);
      if (e.type === 'fuse' || e.type === 'reaction' || e.type === 'field') moment(e);
      if (e.type === 'check' && e.fired) lab.viewer.addEvent(e.composition, db.effects[e.fired].color);
      if (e.type === 'runEnd') onRunEnd(e);
      if (e.type === 'journal') persist();
    }
    if (mode === 'carried') {
      carriedTimer -= dt;
      if (carriedTimer <= 0) goHome(sim.mode?.id === 'trip' ? tripOver() : null);
    }

    const held = playing && aiming && sim.sack.hand[selected] ? aiming.held : null;
    const charge = held != null ? chargeOf(held) : null;
    const aiming2 = fighting && out && aimed;
    between.shift(acc / FIXED_DT);
    view.render(dt, { charge, throwing: sim.sack.hand[selected]?.card || null, fixed: fixedCamera(test, sim), ring: fighting && sim.mode.def.aims && (!sim.mode.rounds || sim.mode.rounds.phase === 'plan') ? sim.mode.def.aims : aiming2 ? 1 : null, reach: aiming2 ? db.trip.throwOf[sim.mode.bag.items[slot]?.id]?.radius || 0 : 0 });
    globalThis.__game.ready = true;
    hud.update(dt, view, {
      chargeFraction: held != null ? Math.min(1, held / P.throwChargeTime) : null,
      locked: input.state.locked, uiOpen: !(playing || atHome || fighting), homeHint, selected,
    });
    cues.update(dt, { mode, paused: panelOpen() || journalView.open });
    modeHud.update({ turn: input.state.ring, slot, quiet: panelOpen() });
    if (touch.on) touch.update({ on: (atHome || fighting || playing) && !up, drone: up && fighting, trip: fighting && out, home: atHome, hint: homeHint, near: fighting && out && !up ? sim.mode.near() : null, pet: atHome && !!pettable(db, sim), carry: !!sim.yard?.carry, gift: atHome || out ? giftOf(sim) : null, player: sim.player, foe: out && sim.mode.act.canFocus?.(), focus: !!sim.focus, change: fighting && out && campView.canChoose(), item: out && db.trip.throwOf[sim.mode.bag.items[slot]?.id] ? sim.mode.bag.items[slot].id : null });
    between.back();
    journalView.tick(dt);
    if (debug.open) { lab.tick(dt); world.tick(); }
  }
  // What an automated check needs to know about the game.
  globalThis.__game = {
    ready: false, models,
    get state() { return { mode, time: sim.time, agents: sim.agents.length }; },
    get draws() { return view.info.render.calls; },
    get triangles() { return view.info.render.triangles; },
  };
  if (params.has('trip')) await view.wildReady; // straight into the wild: wait for its plants
  requestAnimationFrame(frame);

  // For poking at from the console.
  globalThis.tinies = { net, sound, db, sim, view, journal, journalView, campView, modesView, trainView, modeHud, tuning, debug, lab, hud, game, input, touch, get camp() { return camp; }, get mode() { return mode; }, variants };
}

boot().catch((err) => {
  const el = document.getElementById('boot');
  el.classList.add('error');
  el.textContent = `Failed to start:\n${err.stack || err}`;
  console.error(err);
});
