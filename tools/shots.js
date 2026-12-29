// Takes the same pictures of the game every time, for comparing the look before and after.
//
//   npm run serve                                         (in another terminal)
//   node tools/shots.js OUTDIR [url=...] [only=home,day]  pictures, and a sheet per group
//   add try=slickBeetle to use a creature that is still being tried out
//   add against=DIR to get before-and-after sheets too, DIR being the OUTDIR of an earlier run
//   node tools/shots.js OUTDIR perf                       draw calls and frame time instead
//   node tools/shots.js OUTDIR cost                       draw calls and triangles only: the same
//                                                         on every computer, also without a graphics card
//
// Groups: home, day, night, fight, effects, player, robots, creatures, forms (each friend, plain and with
// both of its evolutions), drone (its screen, with the words on it),
// land (what is built around the yard).
// It needs `playwright-core` and a Chrome or Edge: see browser.js. Without a graphics card the pictures
// are right but slow to make, and `perf` says nothing about a real computer.

import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { launch, soft } from './browser.js';
import { loadDb } from '../tests/helpers.js';
import { kindOf } from '../src/core/trip/mountain.js';

const [outArg, ...rest] = process.argv.slice(2);
const opt = Object.fromEntries(rest.filter((a) => a.includes('=')).map((a) => [a.slice(0, a.indexOf('=')), a.slice(a.indexOf('=') + 1)]));
const base = opt.url || 'http://localhost:8080/';
const out = resolve(outArg || 'shots');
const only = opt.only ? opt.only.split(',') : null;
mkdirSync(out, { recursive: true });

const SPECIES = ['puddleSlug', 'emberMite', 'sparkMoth', 'frostSnail', 'slickBeetle', 'glowworm', 'gnasherGrub', 'pebbleback', 'gloomwisp', 'bristleback', 'puddler', 'nibblerSwarm'];
const TERRAINS = { sunlitClearing: [0, -24, 13], tallGrass: [-30, 2, 16], marsh: [28, 4, 17], ashField: [-20, 38, 15], shadedRocks: [24, 40, 14] };
const STATUSES = ['burning', 'wet', 'charged', 'frozen', 'oiled', 'sticky', 'toxic', 'glowing', 'lure', 'fear'];
const REACTIONS = ['shockChain', 'steam', 'explosion', 'shatter', 'toxicCloud'];

// Each shot: group, name, page address, and what to set up in the page before the picture.
const shots = [];
const at = (x, z, lookX, lookZ, pitch = -0.1) => ({ stand: [x, z], yaw: Math.atan2(lookX - x, lookZ - z), pitch });
const add = (group, name, query, setup) => { if (!only || only.includes(group)) shots.push({ group, name, query: `?fresh&hud=${setup.drone ? 1 : 0}&seed=1&freeze=120${opt.try ? `&try=${opt.try}` : ''}${query}`, setup }); };

add('home', 'gate', '', at(0, -4, 0, 16));
add('home', 'cottage', '', at(0, 8, 0, -12, -0.02));
add('home', 'stables', '', at(3.5, 0, 11, 2.4));
add('home', 'pen', '', at(3, 4.6, 6.6, 10, -0.2));
add('home', 'meadow', '', at(0, 6, -8, 2));
add('home', 'station', '', at(-5, -1, -12, -5.5));
add('home', 'above', '', { camera: [[0, 34, -26], [0, 0, 1]] });
// Home with land around it: empty lots, and everything built.
const LAND = (id) => { const l = JSON.parse(readFileSync(new URL('../data/buildings.json', import.meta.url))), a = l.lands.find((x) => x.id === id).angle * Math.PI / 180, r = l.land.away; return [Math.cos(a), Math.sin(a), r]; };
for (const id of ['west', 'stones', 'cottage', 'stables', 'bench']) { const [x, z, r] = LAND(id); add('land', id, '', { ...at(x * 13.5, z * 13.5, x * r, z * r, -0.12), land: 'built' }); }
{ const [x, z, r] = LAND('west'); add('land', 'wild', '', { ...at(x * 8.5, z * 8.5, x * r, z * r, -0.12), land: 'wild' }); add('land', 'cleared', '', { ...at(x * 13.5, z * 13.5, x * r, z * r, -0.12), land: 'cleared' }); }
for (const kind of ['foodField', 'mapRoom', 'restingPlace', 'pond', 'climbingRock', 'sandBath']) add('land', kind, '', { ...at(0, 5, 0, 16), land: 'built', visit: kind });
add('land', 'above', '', { camera: [[0, 46, -40], [0, 0, 0]], land: 'built' });
for (const time of ['day', 'night']) {
  add(time, 'gate', `&time=${time}`, at(0, -44, 0, -57, 0));
  for (const [id, [x, z, r]] of Object.entries(TERRAINS)) {
    const l = Math.hypot(x, -50 - z), k = (r + 5) / l;
    add(time, id, `&time=${time}`, at(x - x * k, z + (-50 - z) * k, x, z));
  }
}
for (const time of ['day', 'night']) for (const steps of [70, 150, 230]) add('fight', `${time}-${steps}`, `&time=${time}`, { ...at(0, -42, 0, -30, -0.12), fight: steps });
for (const time of ['day', 'night']) {
  add('effects', `${time}-statuses`, `&time=${time}`, { line: STATUSES.map((status) => ['frostSnail', status]), columns: 5 });
  add('effects', `${time}-reactions`, `&time=${time}`, { reactions: REACTIONS });
}
for (const [view, cam] of Object.entries({ front: [0.9, 1.5, 3], side: [3.1, 1.3, 0.2], back: [-0.9, 1.6, -3] })) add('player', view, '', { ...at(0, 5, 0, 16), around: cam });
// The three robots at home, by day and at night, from ahead and behind: only=robots
for (const [place, q, where] of [['home', '', at(0, 5, 0, 16)], ['day', '&time=day', at(0, -42, 0, -30)], ['night', '&time=night', at(0, -42, 0, -30)]]) for (const body of ['ball', 'tracks', 'wheel']) for (const [view, cam] of Object.entries({ ahead: [-1.3, 1.5, 2.9], behind: [-0.9, 1.7, -3.1] })) add('robots', `${place}-${body}-${view}`, `${q}&robot=${body}`, { ...where, around: cam });
for (const light of ['home', 'day', 'night']) for (const id of SPECIES) add('creatures', `${light}-${id}`, light === 'home' ? '' : `&time=${light}`, { portrait: id });

// Each kind as it is found, its two pures, one in between, and one from floors 2, 4 and the peak.
{ const db = loadDb(); for (const time of ['day', 'night']) for (const { id } of db.trip.friends) { const k = kindOf(db, id); if (k) add('forms', `${time}-${id}`, `&time=${time}`, { forms: id, list: [k.pures[1], k.pures[2], k.gems[0], k.gems[2], k.gems[4], k.gems[6]].map((key) => `${id}/${key}`) }); } }
for (const time of ['day', 'night']) for (const [name, stand, from] of [['near', [6, -44], [-11, 7, -29]], ['edge', [-14, -46], [-11, 7, -29]]]) add('drone', `${time}-${name}`, `&trip=${time}`, { drone: { stand, from, at: 'sunlitClearing' } });

/** Runs in the page. The game is frozen, so nothing moves unless it is moved here. */
function prepare({ setup, reactions }) {
  const { sim, view, input, db } = globalThis.tinies;
  const P = sim.player, render = view.render;
  const look = (cam) => { view.render = (dt, o) => render(dt, { ...o, fixed: { from: cam[0], to: cam[1] } }); };
  const stand = ([x, z], yaw, pitch = 0) => { P.pos = [x, 0, z]; P.yaw = yaw; input.state.yaw = yaw; input.state.pitch = pitch; };
  if (setup.stand) stand(setup.stand, setup.yaw, setup.pitch);
  if (setup.camera) look(setup.camera);
  if (setup.around) { const c = setup.around; look([[P.pos[0] + c[0], c[1], P.pos[2] + c[2]], [P.pos[0], 0.95, P.pos[2]]]); }

  const clear = () => { sim.agents.length = 0; sim.zones.length = 0; sim.projectiles.length = 0; };
  const put = (id, x, z, yaw, faction = 'neutral') => {
    const a = sim.spawn(id, { faction, pos: [x, db.species[id].body.locomotion === 'fly' ? 0.35 : 0, z] });
    a.yaw = yaw;
    for (const k of a.card.permanentStatuses) a.rt.suppressed[k] = 99; // their own status effects would hide them
    return a;
  };
  if (setup.land) { const { camp, game } = globalThis.tinies; if (setup.land === 'built') { game.unlockAll(); } else { game.giveMaterials(); if (setup.land === 'cleared') camp.lands.push('west'); game.campChanged(); } }
  if (setup.visit) { // one building from close by, with those who love it
    const b = sim.yard.built.find((x) => x.kind === setup.visit), guests = sim.agents.filter((a) => b.def.everyone || b.def.loved?.includes(a.speciesId)).slice(0, b.def.use?.one ? 1 : 3), s = Math.sin(b.turn), c = Math.cos(b.turn), spot = (x, z) => [b.at[0] + x * c + z * s, b.at[1] - x * s + z * c];
    guests.forEach((a, i) => { const [x, z] = b.def.use.one ? b.at : spot((i - 1) * 0.8, 0.35 - (i % 2) * 0.7); Object.assign(a, { pos: [x, 0, z], yaw: b.turn + i - 1 }); Object.assign(a.yard, { use: b, there: true, spot: [x, 0, z], range: 0.05, target: [x, 0, z], rest: 1e9, move: 1e9, play: 1e9 }); });
    for (const a of sim.agents) if (!guests.includes(a) && Math.hypot(a.pos[0] - b.at[0], a.pos[2] - b.at[1]) < 6) a.pos = [0, 0, 6];
    stand([0, 6], 0); for (let i = 0; i < 60; i++) sim.step(1 / 60, {}); sim.drainEvents(); const [ex, ez] = spot(2.6, 5.2); look([[ex, 3.1, ez], [b.at[0], 0.75, b.at[1]]]);
  }
  if (setup.drone) {
    const { drone, sites, act } = sim.mode, { stand: [x, z], from, at } = setup.drone, n = sites.find((s) => s.id === at).nest.pos, v = [n[0] - from[0], 1.5 - from[1], n[2] - from[2]];
    P.pos = [x, 0, z]; document.getElementById('click-to-play').remove(); act.launch(); Object.assign(drone, { pos: from, yaw: Math.atan2(v[0], v[2]), pitch: Math.atan2(v[1], Math.hypot(v[0], v[2])), left: 7 });
  }
  if (setup.portrait) {
    clear(); stand([0, -58], 0);
    const [x, z] = sim.yard ? [3, 12] : [0, -40];
    const a = put(setup.portrait, x, z, 0.5), r = Math.max(a.radius, 0.22), y = a.pos[1] + a.card.stats.size * 0.6;
    look([[x + r * 0.6, y + r * 1.3, z + r * 4.2], [x, y, z]]);
  }
  if (setup.forms) {
    clear(); if (sim.wild) sim.wild.nodes.length = 0; stand([0, -58], 0);
    const all = [null, ...setup.list].map((form) => Object.assign(put(setup.forms, 0, -38, Math.PI + 0.45), { form }));
    const gap = Math.max(0.8, all[0].radius * 2.9); all.forEach((a, i) => { a.pos[0] = (3 - i) * gap; });
    look([[0, gap * 1.5 + all[0].pos[1], -38 - gap * 5], [0, gap * 0.25 + all[0].pos[1], -38]]);
  }
  if (setup.line) {
    clear(); stand([0, -58], 0);
    setup.line.forEach(([id, status], i) => {
      const a = put(id, ((i % setup.columns) - (setup.columns - 1) / 2) * -1.9, -38 - Math.floor(i / setup.columns) * 2.4, Math.PI);
      if (status) a.rt.statuses[status] = { strength: 1, time: 99 };
    });
    look([[0, 3.1, -46.5], [0, 0.2, -39]]);
  }
  if (setup.reactions) {
    clear(); stand([0, -58], 0);
    look([[0, 6.5, -52], [0, 0.5, -38]]);
    setup.reactions.forEach((id, i) => {
      const x = (i - 2) * -4.6, eff = db.effects[id];
      put('frostSnail', x, -38, Math.PI);
      const cloud = eff.params.cloud || eff.params.mist;
      if (id === 'steam') sim.zones.push({ id: 900 + i, kind: 'mist', pos: [x, 0, -38], radius: 2.2, ttl: 5 });
      else if (id === 'toxicCloud') sim.zones.push({ id: 900 + i, kind: 'status', statusId: 'toxic', airborne: true, pos: [x, 0, -38], radius: 2.2, ttl: 5, strength: 0.8 });
      if (id === 'shockChain') put('puddler', x - 1.6, -36.4, Math.PI);
      void cloud;
    });
    // Hold every effect at a third of its life, so the picture does not depend on timing.
    globalThis.__fire = () => setup.reactions.forEach((id, i) => view.onEvent({ type: 'reaction', id, pos: [(i - 2) * -4.6, 0.5, -38], chain: id === 'shockChain' ? [[[(i - 2) * -4.6, 0.5, -38], [(i - 2) * -4.6 - 1.6, 0.5, -36.4]]] : [] }));
  }
  if (setup.fight) {
    clear();
    for (const [id, x, z] of [['puddler', -2, -33], ['bristleback', 2.5, -32], ['nibblerSwarm', 0, -31]]) sim.spawn(id, { pos: [x, 0, z] });
    for (const [id, x, z] of [['emberMite', -1.5, -36], ['sparkMoth', 1.2, -37], ['puddleSlug', 3, -36], ['slickBeetle', 0.4, -35], ['frostSnail', -3.4, -35.5]]) sim.spawn(id, { faction: 'player', pos: [x, 0, z] });
    for (let i = 0; i < setup.fight; i++) {
      if (i % 30 === 10) sim.playerAttack();
      sim.step(1 / 60, { yaw: input.state.yaw, pitch: input.state.pitch });
      if (i < setup.fight - 12) sim.drainEvents(); // the last fifth of a second is still on screen
    }
  }
}

const quiet = /GPU stall|GL Driver|preserveDrawing/;
async function open(browser, query, size) {
  const context = await browser.newContext(size);
  const page = await context.newPage(), bad = [];
  page.on('pageerror', (e) => bad.push(e.message));
  page.on('console', (m) => { if (['error', 'warning'].includes(m.type()) && !quiet.test(m.text()) && !/404/.test(m.text())) bad.push(m.text()); });
  await page.goto(base + query, { timeout: soft ? 90000 : 30000 });
  await page.waitForFunction(() => globalThis.__game?.ready, null, { timeout: soft ? 90000 : 30000 });
  return { context, page, bad };
}

const SCENES = [['home', '?fresh&seed=1&hud=0'], ['day', '?fresh&seed=1&hud=0&time=day'], ['night', '?fresh&seed=1&hud=0&time=night'], ['fight', '?fresh&seed=1&hud=0&time=day'], ['trip', '?fresh&seed=1&hud=0&trip=night']];
if (rest.includes('cost')) {
  // Turns once around in 24 steps and keeps the most expensive view.
  const browser = await launch(), rows = [], jobs = SCENES.filter(([name]) => name !== 'fight'); // two at a time: without a graphics card they slow each other down
  await Promise.all([1, 2].map(async () => { while (jobs.length) {
    const [name, query] = jobs.shift();
    const { page, bad } = await open(browser, `${query}&freeze=120`, { viewport: { width: 640, height: 360 } });
    const most = (up) => page.evaluate((up) => { const { drone, act } = tinies.sim.mode || {}; if (up) { act.launch(); drone.pos = [0, 12, -20]; } let draws = 0, triangles = 0; for (let i = 0; i < 24; i++) { (up ? drone : tinies.sim.player).yaw = (i / 24) * Math.PI * 2; tinies.view.render(0, {}); draws = Math.max(draws, tinies.view.info.render.calls); triangles = Math.max(triangles, tinies.view.info.render.triangles); } return { draws, triangles }; }, up);
    const list = [{ name, ...await most(false) }]; if (name === 'trip' && await page.evaluate(() => !!tinies.sim.mode.drone)) list.push({ name: 'trip, from the drone', ...await most(true) });
    if (name === 'home') { await page.evaluate(() => tinies.game.unlockAll()); list.push({ name: 'home, everything built', ...await most(false) }); }
    rows.push(...list.map((row) => ({ ...row, limit: 200, errors: bad.length }))); await page.close();
  } }));
  await browser.close(); console.table(rows); writeFileSync(join(out, 'cost.json'), JSON.stringify(rows, null, 2));
  if (rows.some((r) => r.draws > r.limit || r.errors)) process.exitCode = 1;
} else if (rest.includes('perf')) {
  // Frame rate limits off, so the number is what a frame costs and not the screen's refresh rate.
  // `ms` waits for the graphics chip to finish each frame. `ms4x` does the same with the processor
  // slowed to a quarter, as a stand-in for an older laptop.
  const browser = await launch(['--disable-frame-rate-limit', '--disable-gpu-vsync']);
  const results = [];
  for (const [name, query] of SCENES) { // one at a time, or they would slow each other down
    const { context, page, bad } = await open(browser, query, { viewport: { width: 1920, height: 1080 } });
    const cdp = await context.newCDPSession(page);
    await page.evaluate((fight) => {
      const { sim, view } = tinies;
      // A crowded trip: a friend that has split six times, and forty shards that keep coming.
      if (sim.mode?.id === 'trip') { const F = sim.mode.field; tinies.game.godMode = true; sim.mode.friends.feed(9999); for (let i = 0; i < 40; i++) F.addFoe('shard', [Math.sin(i) * 7, 0, -40 + Math.cos(i) * 6], { hunt: true, scale: 40 }); for (const status of ['wet', 'burning', 'toxic']) F.addPatch({ status, radius: 2.6, seconds: 60 }, [{ wet: -3, burning: 0, toxic: 3 }[status], 0, -40]); }
      if (fight) for (let i = 0; i < 4; i++) for (const [id, faction] of [['puddler', 'wild'], ['nibblerSwarm', 'wild'], ['bristleback', 'wild'], ['emberMite', 'player'], ['sparkMoth', 'player'], ['frostSnail', 'player']]) sim.spawn(id, { faction, pos: [i * 2 - 3, 0, faction === 'wild' ? -40 : -44] });
      const render = view.render, gl = document.getElementById('game').getContext('webgl2'), pixel = new Uint8Array(4);
      view.render = (...a) => { render(...a); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, pixel); };
    }, name === 'fight');
    const measure = () => page.evaluate(async () => {
      const times = [], draws = [], tris = [];
      let last = performance.now();
      const until = last + 3500;
      while (last < until) {
        await new Promise(requestAnimationFrame);
        const now = performance.now();
        if (until - now < 3000) { times.push(now - last); draws.push(__game.draws); tris.push(__game.triangles); }
        last = now; tinies.input.state.yaw += 0.008;
      }
      const at = (q) => +times.sort((a, b) => a - b)[Math.floor((times.length - 1) * q)].toFixed(1);
      const gl = document.getElementById('game').getContext('webgl2'), info = gl.getExtension('WEBGL_debug_renderer_info');
      return { median: at(0.5), p95: at(0.95), draws: Math.max(...draws), triangles: Math.max(...tris), agents: tinies.sim.agents.length, gpu: gl.getParameter(info.UNMASKED_RENDERER_WEBGL) };
    });
    const full = await measure();
    await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
    const slow = await measure();
    results.push({ name, ms: full.median, msWorst5: full.p95, ms4x: slow.median, ms4xWorst5: slow.p95, draws: full.draws, triangles: full.triangles, agents: full.agents, gpu: full.gpu, bad });
    await context.close();
  }
  await browser.close();
  console.table(results.map(({ gpu, bad, ...r }) => ({ ...r, errors: bad.length })));
  console.log(results[0].gpu);
  writeFileSync(join(out, 'perf.json'), JSON.stringify(results, null, 2));
} else {
  const browser = await launch();
  const queue = shots.slice();
  const worker = async () => {
    while (queue.length) {
      const s = queue.shift(), small = s.group === 'creatures';
      const file = join(out, `${s.group}-${s.name}.jpg`);
      try {
        const { context, page, bad } = await open(browser, s.query, { viewport: small ? { width: 480, height: 400 } : { width: 1280, height: 720 } });
        await page.evaluate(prepare, { setup: s.setup });
        await page.waitForTimeout(700);
        if (s.setup.reactions) { await page.evaluate(() => { const { view } = globalThis.tinies, render = view.render; globalThis.__fire(); view.render = (dt, o) => render(0, o); for (let i = 0; i < 11; i++) render(1 / 60, {}); }); await page.waitForTimeout(120); }
        await page.screenshot({ path: file, type: 'jpeg', quality: 86 });
        console.log(`${s.group}-${s.name}`, bad.join(' | ') || 'ok');
        s.file = file;
        await context.close();
      } catch (e) { console.log(`${s.group}-${s.name}`, 'FAILED', e.message.split('\n')[0]); process.exitCode = 1; }
    }
  };
  await Promise.all([1, 2, 3, 4].map(worker));
  // One sheet per group.
  const page = await browser.newPage();
  for (const group of new Set(shots.map((s) => s.group))) {
    const list = shots.filter((s) => s.group === group && s.file), cols = group === 'creatures' ? 6 : list.length < 5 ? 2 : 3, w = group === 'creatures' ? 300 : 620;
    await page.setViewportSize({ width: cols * (w + 8) + 8, height: 400 });
    await page.setContent(`<body style="margin:8px;background:#222;color:#eee;font:14px sans-serif;display:grid;grid-template-columns:repeat(${cols},${w}px);gap:8px">${list.map((s) => `<div><img style="width:100%;display:block" src="data:image/jpeg;base64,${readFileSync(s.file).toString('base64')}">${s.name}</div>`).join('')}</body>`);
    await page.screenshot({ path: join(out, `sheet-${group}.jpg`), type: 'jpeg', quality: 84, fullPage: true });
  }
  // Before on the left, after on the right.
  if (opt.against) for (const group of new Set(shots.map((s) => s.group))) {
    const img = (f) => `<img style="width:100%;display:block" src="data:image/jpeg;base64,${readFileSync(f).toString('base64')}">`;
    const pairs = shots.filter((s) => s.group === group && s.file).map((s) => [s, join(resolve(opt.against), `${s.group}-${s.name}.jpg`)]).filter(([, f]) => existsSync(f)); if (!pairs.length) continue;
    await page.setViewportSize({ width: 1300, height: 400 });
    await page.setContent(`<body style="margin:8px;background:#222;color:#eee;font:14px sans-serif;display:grid;grid-template-columns:1fr 1fr;gap:8px">${pairs.map(([s, f]) => `<div>${img(f)}${s.name}, before</div><div>${img(s.file)}${s.name}, after</div>`).join('')}</body>`);
    await page.screenshot({ path: join(out, `compare-${group}.jpg`), type: 'jpeg', quality: 82, fullPage: true });
  }
  await browser.close();
}
