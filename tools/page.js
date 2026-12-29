// Plays the game through the real page and says whether it still works: home, its menus, a trip,
// both endings, saving, older saves, the camera, and the test area. It starts its own server.
//
//   node tools/page.js [OUTDIR] [only=trips,home,camera,touch,area,big,attacks,saves,land,wild,map,builds,evolve,hunt,brews,combat,staffs,robots,party] [url=...]
//
// With OUTDIR it also saves pictures (at half the size without a graphics card).
//
// Exit code 1 if anything failed or the page reported an error. It needs `playwright-core` and a
// Chrome or Edge: see browser.js. It waits for things to happen instead of counting seconds, so it
// also works on a slow computer without a graphics card. It cannot say whether the game is fun.

import { spawn } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { launch, soft } from './browser.js';

const rest = process.argv.slice(2), opt = Object.fromEntries(rest.filter((a) => a.includes('=')).map((a) => [a.slice(0, a.indexOf('=')), a.slice(a.indexOf('=') + 1)]));
const outArg = rest.find((a) => !a.includes('=')), out = outArg ? resolve(outArg) : null, LONG = soft ? 90000 : 20000; if (out) mkdirSync(out, { recursive: true });

let server = null, base = opt.url;
if (!base) {
  const port = 8200 + (process.pid % 700); base = `http://localhost:${port}/`;
  server = spawn(process.execPath, [fileURLToPath(new URL('./serve.js', import.meta.url)), String(port)], { stdio: ['ignore', 'pipe', 'inherit'] });
  await new Promise((ready, fail) => { server.stdout.once('data', ready); server.once('exit', () => fail(new Error('The server did not start'))); });
}

const browser = await launch(), bad = []; let failed = 0, passed = 0;
const say = (name, ok) => { ok ? passed++ : failed++; console.log(ok ? 'ok  ' : 'FAIL', name); };
/** Waits until `test` is true in the page. */
const until = async (page, name, test, arg) => say(name, await page.waitForFunction(test, arg, { timeout: LONG, polling: 50 }).then(() => true, () => false));
const shot = async (page, name) => { if (!out) return; await frames(page, 2); await page.screenshot({ path: join(out, `${name}.jpg`), type: 'jpeg', quality: 86, timeout: LONG }); };
const frames = (page, n = 3) => page.evaluate(async (n) => { for (let i = 0; i < n; i++) await new Promise(requestAnimationFrame); }, n);
const key = async (page, k) => { await page.keyboard.down(k); await frames(page); await page.keyboard.up(k); await frames(page); };

async function open(query, save, phone = false) {
  const context = await browser.newContext(phone ? { viewport: { width: 844, height: 390 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true } : { viewport: { width: 1280, height: 720 }, deviceScaleFactor: soft ? 0.5 : 1 });
  // The game reads its saves at the start, so an older one must be there before the page is.
  if (save) await context.addInitScript(([name, text]) => { if (!sessionStorage.put) { sessionStorage.put = 1; localStorage.setItem(name, text); } }, save);
  const page = await context.newPage(); page.setDefaultTimeout(LONG);
  page.on('pageerror', (e) => bad.push(e.stack || e.message));
  page.on('console', (m) => { if (['error', 'warning'].includes(m.type()) && !/GPU stall|GL Driver|404|swiftshader|software|fallback/i.test(m.text())) bad.push(m.text()); });
  // Where the camera stands in the first pictures: it once started far away and rushed in.
  await page.addInitScript(() => { let g; globalThis.far = 0; Object.defineProperty(globalThis, 'tinies', { configurable: true, get: () => g, set: (v) => { g = v; const { view, sim } = v, render = view.render; let n = 0; view.render = (...a) => { render(...a); if (n++ < 30) { const c = view.camera.position, p = sim.player.pos; globalThis.far = Math.max(globalThis.far, Math.hypot(c.x - p[0], c.z - p[2])); } }; } }); });
  await page.goto(base + query, { timeout: LONG }); await page.waitForFunction(() => globalThis.__game?.ready); return page;
}

async function trips() {
  const p = await open('?seed=2');
  await until(p, 'sound waits for the first key', () => !tinies.sound.state.on);
  await p.evaluate(() => { tinies.sim.player.pos = [0, 0, 13.6]; }); await frames(p, 5); await key(p, 'KeyE');
  await until(p, 'and then it is made and played', () => tinies.sound.state.on && tinies.sound.state.ready > 20 && tinies.sound.state.loops.some(([id]) => id === 'wind'));
  await until(p, 'E at the gate opens it', () => tinies.campView.kind === 'gate'); await shot(p, 'gate');
  await p.click('[data-pack=marshWater]'); await p.click('#go-day');
  await until(p, 'out on a trip, with what was packed', () => tinies.sim.mode?.id === 'trip' && tinies.sim.mode.bag.items.length === 1 && tinies.sim.mode.time > 0.2); await shot(p, 'trip-day');
  await key(p, 'KeyM'); await until(p, 'M pauses', () => tinies.campView.kind === 'pause'); say('effects and ambience have sliders of their own, and they are kept', await p.evaluate(() => { const s = document.querySelector('[data-part=ambience]'); s.value = 0.4; s.dispatchEvent(new Event('input')); const k = JSON.parse(localStorage['tinies.sound']); return k.ambience === 0.4 && k.effects === 0.7 && tinies.sound.part('ambience') === 0.4 && !!document.querySelector('[data-part=effects]'); })); const t = await p.evaluate(() => tinies.sim.mode.time); await frames(p, 8);
  say('nothing moves while it is paused', await p.evaluate((t) => tinies.sim.mode.time === t, t)); await key(p, 'Escape'); await until(p, 'and it goes on', (t) => tinies.sim.mode.time > t, t);
  await p.keyboard.down('KeyQ'); await p.waitForFunction(() => tinies.sim.player.aiming); await frames(p, 4); await p.keyboard.up('KeyQ'); await until(p, 'Q throws', () => tinies.sim.mode.bag.items.length === 0);
  await p.evaluate(() => { const m = tinies.sim.mode; tinies.game.godMode = true; m.bag.items.push({ kind: 'thing', id: 'heartstone', n: 1 }, { kind: 'creature', species: 'sparkMoth' }); tinies.sim.player.pos = [0, 0, -30]; }); await frames(p, 6); await p.evaluate(() => { tinies.sim.player.pos = [0, 0, -57]; });
  await until(p, 'home by the gate, with everything', () => tinies.mode === 'home' && tinies.campView.kind === 'result' && tinies.camp.animals.length === 2 && tinies.camp.stores.heartstone === 1 && !tinies.sim.mode); await shot(p, 'home-safe');
  await p.evaluate(() => { Object.assign(tinies.camp.stores, { heartstone: 3, stoneDust: 3 }); }); await p.click('[data-todo=bench]'); await p.click('[data-staff=oak]'); await until(p, 'a stronger staff', () => tinies.camp.staffs.oak === 2); await key(p, 'Escape');
  await p.reload(); await p.waitForFunction(() => globalThis.__game?.ready); await until(p, 'it was saved', () => tinies.camp.staffs.oak === 2 && tinies.sim.agents.length === 2);
  await p.evaluate(() => { globalThis.ash = tinies.camp.stores.ash || 0; tinies.game.startTrip('night'); tinies.sim.mode.bag.items.push({ kind: 'thing', id: 'ash', n: 2 }); }); await frames(p, 6); await shot(p, 'trip-night'); await p.evaluate(() => tinies.sim.hurtPlayer(1e5));
  await until(p, 'a fall loses the sack and nothing else', () => tinies.mode === 'home' && tinies.campView.kind === 'result' && (tinies.camp.stores.ash || 0) === globalThis.ash && tinies.camp.animals.length === 2); await shot(p, 'fell');
  await p.context().close();
}

async function home() {
  const p = await open('?fresh&seed=1'); await frames(p, 6); say('the camera starts close behind the player', await p.evaluate(() => globalThis.far > 1 && globalThis.far < 12));
  await p.evaluate(() => { const { game, camp, campView } = tinies, add = (species, more) => camp.animals.push({ id: camp.nextId++, species, form: null, known: {}, start: 1, best: 4, trips: 1, ...more }); Object.assign(camp.animals[0], { best: 5, known: { '0060': { pure: true } } }); add('puddleSlug'); add('sparkMoth', { guest: true }); add('gnasherGrub', { guest: true, spent: true }); camp.staffs.oak = 2; game.giveMaterials(); campView.hideWelcome(); }); await frames(p, 5); await shot(p, 'yard');
  for (const kind of ['stables', 'bench', 'hearth', 'cottage']) { await p.evaluate((k) => tinies.campView.show(k), kind); await until(p, `menu: ${kind}`, (k) => tinies.campView.kind === k && document.body.innerText.length > 40, kind); await shot(p, `menu-${kind}`); }
  await p.evaluate(() => tinies.campView.show('stables', 4)); say('one that had its trip cannot go again', await p.isDisabled('[data-take="4"]'));
  await p.click('[data-room]'); await until(p, 'a stall for it', () => !tinies.camp.animals[3].guest); await p.click('[data-train="4"]'); await until(p, 'training', () => tinies.camp.animals[3].start === 2);
  await p.context().close();
}

/** Another robot, other colours: at once, with the staff still in its hand, and kept for the next time. Then each of them out on a trip. */
async function robots() {
  const p = await open('?fresh&seed=1'); await p.evaluate(() => { tinies.campView.hideWelcome(); tinies.campView.show('cottage'); }); await p.click('[data-torobot]'); await until(p, 'the pictures of all three robots', () => tinies.campView.kind === 'robot' && document.querySelectorAll('.tile.robot img').length === 3); await shot(p, 'robots');
  await p.click('[data-robot=wheel]'); await until(p, 'it changes at once', () => tinies.view.traveller.kind === 'wheel' && document.querySelector('[data-robot=wheel]').classList.contains('chosen')); await p.click('[data-main=orange]'); await p.click('[data-second=white]'); await shot(p, 'robots-orange');
  say('what was chosen is kept', await p.evaluate(() => { const k = JSON.parse(localStorage['tinies.look']); return k.body === 'wheel' && k.main === 'orange' && k.second === 'white'; })); await key(p, 'Escape'); await until(p, 'and Esc leads back to the cottage', () => tinies.campView.kind === 'cottage');
  await p.goto(`${base}?trip=day&seed=4`); await p.waitForFunction(() => globalThis.__game?.ready); say('it is still there the next time', await p.evaluate(() => tinies.view.traveller.kind === 'wheel' && tinies.view.traveller.look.main === 'orange')); await key(p, 'KeyM'); await p.click('[data-torobot]'); await until(p, 'also from the pause', () => tinies.campView.kind === 'robot');
  for (const kind of ['tracks', 'ball', 'wheel']) {
    await p.evaluate(() => { if (!tinies.campView.open) tinies.campView.show('robot'); }); await p.click(`[data-robot=${kind}]`); await until(p, `on a trip: ${kind}, with a staff in its hand`, (k) => { const { kind, joints } = tinies.view.traveller; return kind === k && joints.armR.children.some((c) => c.isGroup && c.visible && c.children.some((m) => m.visible)); }, kind);
    await p.evaluate(() => { tinies.campView.hide(); tinies.game.godMode = true; tinies.sim.mode.field.foes.length = 0; tinies.sim.mode.raidIn = 1e9; }); await p.keyboard.down('KeyW'); await until(p, `${kind} drives`, () => Math.hypot(tinies.sim.player.vel[0], tinies.sim.player.vel[2]) > 4); await key(p, 'Space'); await frames(p, 8); await shot(p, `robot-${kind}`); await p.keyboard.up('KeyW');
    say(`${kind} holds together`, await p.evaluate(() => Object.values(tinies.view.traveller.joints).every((b) => b.matrixWorld.elements.every(Number.isFinite)))); await frames(p, 6);
  }
  await p.context().close();
}

/** One creature, one staff: a staff gets better and takes a way, and out there both do what they learned. */
/** Time has to pass: a game that stopped keeps its last picture, and looks fine. */
async function goesOn(p, what) { const t = await p.evaluate(() => tinies.sim.time); await until(p, what, (t) => tinies.sim.time > t + 0.5, t); }

/** The training ground and combat mode: the menu, the blows, the guard, a fall, and that none of it touches the save. */
async function combat() {
  const p = await open('?fresh&seed=1'); await p.evaluate(() => { tinies.campView.hideWelcome(); tinies.campView.show('gate'); }); const save = () => p.evaluate(() => JSON.stringify([tinies.camp, localStorage.getItem('tinies.trip.v1')])), before = await save();
  await p.click('[data-train]'); await until(p, 'the gate leads to the training ground', () => tinies.trainView.open && document.querySelectorAll('[data-trainstaff]').length === 8 && document.querySelectorAll('.tr-foe').length === tinies.db.combat.training.foes.length);
  await until(p, 'every foe has a picture', () => tinies.view.foesReady() && document.querySelectorAll('.tr-foe img').length === tinies.db.combat.training.foes.length); await shot(p, 'combat-menu');
  await p.click('[data-nobody]'); await p.click('[data-more=dummy]'); await p.click('[data-trainstart]'); await until(p, 'it starts with who was chosen', () => tinies.sim.mode?.arena && tinies.sim.mode.field.foes.map((f) => f.kind).join() === 'dummy' && tinies.sim.player.onGround);
  await p.evaluate(() => { const { sim } = tinies, q = sim.player, d = sim.mode.field.foes[0]; globalThis.said = []; const say = sim.emit; sim.emit = (e) => { if (e.type === 'field') said.push(e); return say(e); }; q.pos = [30, 0, -2]; q.yaw = tinies.input.state.yaw = 0; d.pos = [30, 0, -0.4]; });
  await key(p, 'KeyB'); await until(p, 'B: the hood comes off, once round the player', () => { const { sim, view } = tinies, c = view.camera.position, q = sim.player; return document.body.dataset.turning === 'in' && getComputedStyle(document.getElementById('hud')).opacity < 0.5 && c.z - q.pos[2] > 1 && view.traveller.joints.hood.rotation.x < -1; }); await shot(p, 'combat-ready'); await until(p, 'and B is combat mode', () => tinies.sim.mode.combat.on && document.querySelector('.cm.on') && document.body.dataset.combat === 'on');
  const blow = (n) => p.waitForFunction((n) => said.filter((e) => e.what === 'blow').length === n && !tinies.sim.mode.combat.way.blow, n); for (const n of [1, 2, 3]) { await key(p, 'KeyF'); await p.evaluate(() => { tinies.sim.mode.combat.way.left = 5; }); await blow(n); await p.evaluate(() => { const M = tinies.sim.mode.combat.way; if (M.count) M.left = 5; }); }
  await until(p, 'three blows, and the third is the heavy one', () => said.filter((e) => e.what === 'blow').map((e) => e.id).join() === 'left,right,spin' && said.filter((e) => e.what === 'blowLands' && e.hits).length === 3); await shot(p, 'combat-blows');
  await p.keyboard.down('KeyC'); await until(p, 'C guards', () => tinies.sim.mode.combat.way.guard.up && !tinies.sim.player.sneak); await shot(p, 'combat-guard'); await p.keyboard.up('KeyC'); await until(p, 'and lets go', () => !tinies.sim.mode.combat.way.guard.up);
  await p.evaluate(() => tinies.sim.hurtPlayer(9999)); await until(p, 'a fall, and up again', () => tinies.sim.mode.arena.falls === 1 && tinies.sim.player.state === 'active' && tinies.sim.player.rt.hp === tinies.sim.player.rt.maxHp);
  await key(p, 'KeyN'); await until(p, 'N opens the menu, and the fight waits', () => tinies.trainView.open); await p.click('[data-trainstaff=sickle]'); await p.click('[data-trainlevel="3"]'); await p.click('[data-trainset=immune]'); await p.click('[data-trainstart]'); await until(p, 'another staff, still in combat mode', () => tinies.sim.mode.kit.staff === 'sickle' && tinies.sim.mode.combat.on && tinies.sim.mode.arena.set.immune);
  await key(p, 'KeyN'); await until(p, 'the menu again', () => tinies.trainView.open); await p.click('[data-trainhome]'); await until(p, 'and home', () => tinies.mode === 'home' && !tinies.sim.mode);
  // Ranged: look at the weak spot, shoot, charge, look through the sharp eye.
  await p.evaluate(() => tinies.game.train({ staff: 'sling', level: 1, time: 'day', immune: true, still: true, again: false, who: { dummy: 1 } })); await until(p, 'the sling, out there', () => tinies.sim.mode?.kit.staff === 'sling' && tinies.sim.player.onGround && tinies.sim.mode.time > 0.1); if (!(await p.evaluate(() => tinies.sim.mode.combat.on))) { await key(p, 'KeyB'); await p.waitForFunction(() => tinies.sim.mode.combat.on && !tinies.sim.mode.combat.turning); }
  await p.evaluate(() => { const { sim, input } = tinies, m = sim.mode, q = sim.player, f = m.field.foes[0], G = sim.ground; q.pos = [30, 0, -5]; f.pos = [31, 0, 3]; globalThis.f = f; (function look() { const R = sim.mode?.combat?.way; if (!R?.spotOf) return; const E = sim.mode.combat.eye, a = R.spotOf(f).at, y = input.state.yaw, d = [a[0] - q.pos[0] + Math.cos(y) * E.side, a[1] - G.heightAt(q.pos[0], q.pos[2]) - q.pos[1] - E.height, a[2] - q.pos[2] - Math.sin(y) * E.side]; input.state.yaw = Math.atan2(d[0], d[2]); input.state.pitch = Math.atan2(d[1], Math.hypot(d[0], d[2])); requestAnimationFrame(look); })(); });
  await until(p, 'the ring on the weak spot lies under the reticle', () => { const r = document.querySelector('.weak.on')?.getBoundingClientRect(); return r && Math.hypot(r.left + r.width / 2 - innerWidth / 2, r.top + r.height / 2 - innerHeight / 2) < 4; });
  await p.keyboard.down('KeyF'); await p.waitForFunction(() => tinies.sim.mode.combat.way.pull >= 1); await shot(p, 'combat-bow'); await p.keyboard.up('KeyF'); await until(p, 'a full shot hits it hard', () => f.max - f.hp > 40 && tinies.sim.mode.combat.way.charge === 3);
  await p.evaluate(() => { const R = tinies.sim.mode.combat.way; R.charge = R.needs; }); await key(p, 'ShiftLeft'); await until(p, 'charged, Shift is the sharp eye', () => tinies.sim.mode.combat.way.alt && document.body.dataset.scope === 'on'); await p.waitForTimeout(600); await shot(p, 'combat-scope');
  await p.evaluate(() => { tinies.sim.mode.combat.way.alt.shots = 1; globalThis.was = f.hp; }); await key(p, 'KeyF'); await until(p, 'its last shot, and the look is back', () => f.hp < was && !tinies.sim.mode.combat.way.alt && !document.body.dataset.scope); await p.evaluate(() => tinies.game.goHome());
  await until(p, 'nothing of it is in the save', (b) => JSON.stringify([tinies.camp, localStorage.getItem('tinies.trip.v1')]) === b, before); await p.context().close();
}

/** The staffs that move and the staffs that cast, in the training ground. */
async function staffs() {
  const p = await open('?train&fresh&seed=1'); await p.waitForFunction(() => globalThis.tinies?.trainView?.open && tinies.view.foesReady(), null, { timeout: 60000 }); await p.evaluate(() => tinies.trainView.hide());
  // Movement: a loop of lightning round somebody, and tags in the phase.
  const out = async (staff) => { await p.evaluate((staff) => tinies.game.train({ staff, level: 1, time: 'day', immune: true, still: true, again: false, who: { dummy: 1 } }), staff); await p.waitForFunction((staff) => tinies.sim.mode?.kit.staff === staff && tinies.sim.player.onGround && tinies.sim.mode.time > 0.1, staff); if (!(await p.evaluate(() => tinies.sim.mode.combat.on))) { await key(p, 'KeyB'); await p.waitForFunction(() => tinies.sim.mode.combat.on && !tinies.sim.mode.combat.turning); } await p.evaluate(() => { globalThis.f = tinies.sim.mode.field.foes[0]; f.pos = [33, 0, -2]; tinies.sim.player.pos = [30, 0, -5]; }); };
  const run = (pts, end) => p.evaluate(([pts, end]) => { const { sim, input } = tinies, q = sim.player; let i = 0; (function go() { const M = sim.mode?.combat?.way; if (!M || (end === 'chain' ? !M.chain : !M.phase) || !pts[i]) return; const d = Math.hypot(pts[i][0] - q.pos[0], pts[i][1] - q.pos[2]); if (d < 1) i += 1; else input.state.yaw = Math.atan2(pts[i][0] - q.pos[0], pts[i][1] - q.pos[2]); requestAnimationFrame(go); })(); }, [pts, end]);
  await out('rod'); await p.keyboard.down('KeyW'); await key(p, 'ShiftLeft'); await p.evaluate(() => { tinies.sim.mode.combat.way.chain.left = 60; }); await run([[30, 2], [36, 2], [36, -5], [28, -5]], 'chain'); await p.waitForFunction(() => tinies.sim.mode.combat.way.chain?.long > 8); await shot(p, 'combat-path'); await until(p, 'a closed loop strikes who is inside', () => !tinies.sim.mode.combat.way.chain && f.max - f.hp > 30); await p.keyboard.up('KeyW');
  await out('veil'); await p.evaluate(() => { tinies.sim.mode.combat.way.charge = 0; }); await key(p, 'ShiftLeft'); await until(p, 'Shift too early only says so', () => document.body.innerText.includes('Not charged yet. Move through them')); await goesOn(p, 'and the game goes on');
  await p.evaluate(() => { const { view } = tinies, draw = view.render; view.render = () => { view.render = draw; throw new Error('on purpose'); }; }); await goesOn(p, 'an error costs one picture, not the game'); bad.splice(0, bad.length, ...bad.filter((e) => !e.includes('on purpose')));
  await p.evaluate(() => { tinies.sim.mode.combat.way.charge = 100; }); await key(p, 'ShiftLeft'); await until(p, 'the phase begins, and it shows', () => tinies.sim.mode.combat.way.phase && document.body.dataset.phase === 'on'); await p.evaluate(() => { tinies.sim.mode.combat.way.phase.left = 60; }); await p.keyboard.down('KeyW'); await run([[33, -2], [35, 0], [33, -2], [31, -4]], 'phase'); await until(p, 'passing through somebody tags them', () => Number(document.querySelector('.phase-tag')?.textContent) >= 1); await shot(p, 'combat-phase'); await p.evaluate(() => { globalThis.was = f.hp; }); await p.keyboard.up('KeyW'); await key(p, 'ShiftLeft'); await until(p, 'and the tags go off at the end', () => f.hp < was && !document.body.dataset.phase);
  // Casting: mana is drawn in, the wheel is picked from with a number, the spell costs what it says; and the menu keeps to the slots.
  await out('bell'); const mana = () => Object.values(tinies.sim.mode.combat.way.mana).reduce((a, b) => a + b, 0); await p.keyboard.down('KeyF'); await until(p, 'mana is drawn in', `(${mana})() > 1`); await shot(p, 'combat-mana'); await p.keyboard.up('KeyF');
  await p.evaluate(() => { const M = tinies.sim.mode.combat.way; for (const c in M.mana) M.mana[c] = M.hold; globalThis.was = f.hp; }); await p.keyboard.down('ShiftLeft'); await until(p, 'holding Shift opens the wheel, and time slows', () => document.querySelector('.cm-wheel.open') && tinies.sim.mode.combat.way.slow < 0.5); await key(p, 'Digit2'); await until(p, 'a number picks a spell', () => document.querySelectorAll('.cm-spell')[1].classList.contains('on')); await shot(p, 'combat-wheel');
  await p.keyboard.up('ShiftLeft'); await until(p, 'letting go casts it, for its price', () => f.hp < was && tinies.sim.mode.combat.way.mana.white === tinies.sim.mode.combat.way.hold - 2 && !document.querySelector('.cm-wheel.open'));
  await key(p, 'KeyN'); await p.waitForFunction(() => tinies.trainView.open); await p.evaluate(() => tinies.trainView.put({ staff: 'bell', level: 1, spells: null })); await until(p, 'the menu has its spells, and only as many as fit', () => document.querySelectorAll('[data-spell]').length === 7 && document.querySelectorAll('[data-spell].on').length === 4 && document.querySelectorAll('[data-spell]:disabled').length === 3); await p.click('[data-spell=blight]'); await p.click('[data-spell=beam]'); await until(p, 'another one can be taken instead', () => tinies.trainView.set.spells.join() === 'dread,lights,hole,beam');
  await p.context().close();
}

async function builds() {
  { const p = await open('?fresh&seed=1'); await p.evaluate(() => { tinies.campView.hideWelcome(); tinies.game.unlockAll(); }); await until(p, '"have everything" gives every kind and every staff at its best', () => { const { camp, db } = tinies; return db.trip.friends.every((f) => camp.animals.some((a) => a.species === f.id && a.best === 5 && !a.guest)) && db.trip.staffs.every((s) => camp.staffs[s.id] === 3); }); await p.evaluate(() => tinies.campView.show('gate')); await shot(p, 'builds-everything'); await p.context().close(); }
  const p = await open('?fresh&seed=1'); await p.evaluate(() => { const { game, camp, campView } = tinies; for (let i = 0; i < 4; i++) game.giveMaterials(); campView.hideWelcome(); camp.animals[0].start = 3; campView.show('stables', 1); });
  await until(p, 'the stables say what it can do', () => document.querySelectorAll('.about-side .skill').length === 4 && document.querySelectorAll('.about-side .skill.later').length === 1); await shot(p, 'builds-stables');
  await p.evaluate(() => tinies.campView.show('bench')); await p.click('[data-staff=horn]'); await until(p, 'the horn at level 2', () => tinies.camp.staffs.horn === 2); await until(p, 'its last step waits for its page', () => !document.querySelector('[data-staff=horn]:not(:disabled)') && document.body.innerText.includes('page')); await p.evaluate(() => { const { camp, campView } = tinies; camp.recipes.push('staff/horn'); camp.stores.wyvernScale = 1; campView.show('bench'); }); await p.click('[data-staff=horn]'); await until(p, 'with the page and a wyvern scale it is done', () => tinies.camp.staffs.horn === 3 && !tinies.camp.stores.wyvernScale);
  await p.click('[data-way="horn/tide"]'); await until(p, 'it takes the other way', () => tinies.camp.ways.horn === 'tide' && document.querySelector('.way-pick.on').dataset.way === 'horn/tide'); await p.click('[data-carrystaff=horn]'); await until(p, 'and comes along', () => tinies.camp.staff === 'horn'); await shot(p, 'builds-bench');
  await p.evaluate(() => { const { game, sim } = tinies; game.startTrip('day'); game.godMode = true; sim.mode.raidIn = 1e9; const F = sim.mode.field, q = sim.player; q.rt.hp = 40; for (let i = 0; i < 5; i++) F.addFoe('shard', [q.pos[0] + Math.sin(i) * 5, 0, q.pos[2] + Math.cos(i) * 5], { hunt: true }); globalThis.did = []; const say = sim.emit; sim.emit = (e) => { if (e.what === 'ability') did.push(e.id); return say(e); }; });
  await until(p, 'five things to tell, with the names of these two', () => ['Fire leap', 'Big wave', 'Wash'].every((n) => [...document.querySelectorAll('.order b')].some((b) => b.textContent === n)));
  await until(p, 'and two of three things learned', () => document.querySelectorAll('.trip-friend .cards i.on').length === 2); await until(p, 'its energy is full', () => !!document.querySelector('.trip-friend .energy .call.full')); await key(p, 'Digit3'); await until(p, '3: its special thing', () => did.includes('fireRush')); await until(p, 'which takes its energy', () => !!document.querySelector('.trip-friend .energy .call:not(.full)')); await shot(p, 'builds-special');
  await key(p, 'Digit4'); await until(p, '4: the wave of the horn, and it mends', () => did.includes('bigWave') && tinies.sim.player.rt.hp > 60); await shot(p, 'builds-wave'); await p.waitForFunction(() => !tinies.sim.mode.field.twirl); await key(p, 'Digit5'); await until(p, '5: the wash', () => did.includes('wash'));
  await p.evaluate(() => { const g = tinies.sim.mode.friends.groups[0]; g.best = g.level = 5; }); await until(p, 'at level five it learns the last one, and says so', () => document.querySelectorAll('.trip-friend .cards i.on').length === 3 && document.body.innerText.includes('Frenzy')); await shot(p, 'builds-learned');
  // Every other staff, each with another friend, does what its keys say, and nothing breaks while it is drawn.
  const others = [['veil', 'fox', 'hide', 'smoke'], ['torch', 'bee', 'fireLine'], ['sling', 'slickBeetle', 'double', 'bait'], ['bell', 'sparkMoth', 'guard', 'noFear'], ['rod', 'gnasherGrub', 'mark'], ['sickle', 'pebbleback', 'wind'], ['oak', 'frostSnail', 'stand']];
  for (const [staff, species, ...does] of others) {
    await p.evaluate(([staff, species]) => { const { game, camp, sim } = tinies; sim.mode?.finish?.(false); game.goHome?.(); let a = camp.animals.find((x) => x.species === species); if (!a) camp.animals.push(a = { ...camp.animals[0], id: camp.nextId++, species, start: 3 }); a.start = 5; camp.stables = 6; camp.staffs[staff] = 3; camp.staff = staff; camp.party = [a.id]; tinies.campView.close?.(); game.startTrip('day'); game.godMode = true; sim.mode.raidIn = 1e9; const F = sim.mode.field, q = sim.player; for (let i = 0; i < 5; i++) F.addFoe(i ? 'shard' : 'brute', [q.pos[0] + Math.sin(i - 2) * 4, 0, q.pos[2] + 4 + i % 2], { hunt: true }); globalThis.did.length = 0; }, [staff, species]);
    for (const [i, what] of does.entries()) { const code = await p.evaluate((w) => `Digit${tinies.sim.mode.field.orders.find((o) => o.id === w).key}`, what); await p.waitForFunction(() => !tinies.sim.mode.field.twirl); await key(p, code); await until(p, `${staff}: ${what}`, (w) => did.includes(w), what); if (!i) await shot(p, `builds-${staff}`); }
    await p.waitForFunction(() => !tinies.sim.mode.field.twirl); await key(p, 'Digit3'); await p.evaluate(() => tinies.sim.mode.act.attack()); await frames(p, 6);
  }
  // Quietly up to a sleeping nest, and away with something from it.
  await p.evaluate(() => { const { game, camp, sim } = tinies; sim.mode.finish(false); tinies.campView.close?.(); camp.party = [camp.animals[0].id]; camp.staff = 'oak'; const O = tinies.db.trip.opening; O.lands.push('marsh'); O.nests.push('marsh'); /* a nest that holds somebody, close by */ game.startTrip('day'); game.godMode = true; }); await p.waitForFunction(() => tinies.sim.player.onGround); await key(p, 'KeyC'); await until(p, 'C goes quietly', () => tinies.sim.player.sneak && document.querySelector('.quiet-order.on'));
  await p.evaluate(() => { const { sim } = tinies, m = sim.mode, F = m.field, s = m.sites.find((x) => x.id === 'marsh'), q = sim.player; m.raidIn = 1e9; F.foes = [s.nest]; globalThis.site = s; q.pos = [s.nest.pos[0], 0, s.nest.pos[2] - s.nest.radius - 1.2]; for (const u of F.units) u.pos = [q.pos[0] - 1, 0, q.pos[2] - 1]; });
  await until(p, 'the nest can be robbed', () => tinies.sim.mode.near()?.nest === site); await shot(p, 'sneak-nest'); await key(p, 'KeyE'); await until(p, 'whoever it held is free, and the nest still stands', () => site.captive.captive === 'free' && !site.nest.dead); await until(p, 'then it wakes', () => site.nest.roused > 0); await shot(p, 'sneak-woke');
  await p.context().close();
}

const field = (p, k) => p.evaluate((k) => document.querySelector(`[data-field="${k}"]`).dispatchEvent(new MouseEvent('click', { bubbles: true })), k).then(() => frames(p));
/** A new player, with nothing set by hand but what lay in the sack: home from the first trip, a hint, a walk to the stones,
 *  something new learned, packed, and used on the next trip. With the real setting of data/trip.json. */
async function newcomer() {
  const p = await open('?fresh&seed=3'), near = (f, more) => p.waitForFunction(f, more, { timeout: LONG }); say('evolution is switched on', await p.evaluate(() => tinies.db.trip.evolution === true));
  await p.evaluate(() => { tinies.campView.hideWelcome(); tinies.game.startTrip('day'); const m = tinies.sim.mode; tinies.game.godMode = true; m.raidIn = 1e9; m.bag.items.push({ kind: 'thing', id: 'stoneDust', n: 4 }); m.finish(true); });
  await until(p, 'home from the first trip, it says what the find is good for', () => tinies.campView.kind === 'result' && /stone dust/i.test(document.querySelector('.todo > :first-child')?.textContent) && document.querySelector('.todo > :first-child').dataset.todo === 'stones'); await shot(p, 'evolve-hint'); await key(p, 'Escape');
  await until(p, 'and an arrow stands over the stones', () => tinies.sim.yard?.news?.stones?.length > 0); await p.evaluate(() => { const { sim, input, db } = tinies, at = db.trip.home.stations.find((s) => s.kind === 'stones').pos, d = Math.hypot(...at), q = [at[0] * (1 - 5.5 / d), at[1] * (1 - 5.5 / d)]; sim.player.pos = [q[0], 0, q[1]]; sim.player.yaw = input.state.yaw = Math.atan2(at[0] - q[0], at[1] - q[1]); input.state.pitch = -0.12; }); await frames(p, 12); await shot(p, 'evolve-stones');
  await p.keyboard.down('KeyW'); await until(p, 'walking up to them, there is a hint', () => /changing stones/i.test(document.body.innerText)); await p.keyboard.up('KeyW'); await key(p, 'KeyE'); await until(p, 'E opens the map', () => tinies.campView.kind === 'stones' && document.querySelectorAll('.evo-map .field').length === 28);
  await p.click('[data-find=stoneDust]'); for (let i = 0; i < 4 && !await p.evaluate(() => !!document.querySelector('.evo-result.new')); i++) { await p.click('[data-show]'); await frames(p, 4); }
  await until(p, 'shown the dust, it learned something new', () => !!document.querySelector('.evo-result.new') && Object.keys(tinies.camp.animals[0].known).length > 0); await p.click('.evo-result.new'); await p.click('[data-packit]'); await p.click('[data-topack]'); await p.click('[data-togate]');
  await until(p, 'the gate shows the friend, the pack, what to look for and when to go', () => document.querySelector('.partner') && document.querySelectorAll('.evo-strip .portrait').length === 1 && [document.querySelector('.evo-strip'), document.querySelector('.partner b')].every((e) => e.getBoundingClientRect().bottom < e.closest('.step-well').getBoundingClientRect().bottom) && document.querySelector('.leads-row') && document.querySelector('.along') && document.querySelector('#go-day')); await shot(p, 'evolve-first-gate'); await p.click('#go-day');
  await near(() => tinies.sim.mode?.time > 0.2); say('at level 1 there is nothing to choose yet', await p.evaluate(() => { tinies.sim.mode.raidIn = 1e9; tinies.game.godMode = true; return !tinies.sim.mode.friends.groups[0].hand; })); await p.evaluate(() => { const f = tinies.sim.mode.friends; while (f.groups[0].level < 2) f.feed(2); });
  await until(p, 'at level 2 it can change', () => !!document.querySelector('.trip-friend.can')); await key(p, 'KeyC'); await until(p, 'C still sneaks while a card waits', () => tinies.sim.player.sneak && !tinies.campView.open); await shot(p, 'evolve-level'); await key(p, 'KeyC'); await until(p, 'and stops sneaking', () => !tinies.sim.player.sneak);
  await key(p, 'KeyT'); await until(p, 'T lays out the cards', () => tinies.campView.kind === 'choose' && document.querySelectorAll('.ladder .card').length === 3); await key(p, `Digit${1 + await p.evaluate(() => tinies.sim.mode.friends.groups[0].hand.findIndex((id) => id))}`);
  await until(p, 'and it is what it learned to be, with every ability it had', () => { const m = tinies.sim.mode, g = m.friends.groups[0], a = m.abilities.of(g); return !!g.def.form && g.def.form === tinies.camp.pack[0] && a.learned === 1 && a.abilities.length === 3 && !tinies.campView.open; }); await p.context().close();
}
/** Shows a creature what was found, learns a pure form, packs what came of it, and takes the cards on a trip. */
async function evolve() {
  const p = await open('?fresh&seed=1'); await p.evaluate(() => { const { game, camp, campView } = tinies; for (let i = 0; i < 3; i++) game.giveMaterials(); campView.hideWelcome(); Object.assign(camp.animals[0], { best: 8, start: 4 }); campView.show('stones'); });
  await until(p, 'the map, with nothing found yet', () => document.querySelectorAll('.evo-map .field').length === 28 && document.querySelectorAll('[data-field].got').length === 1); await p.click('[data-find=ash]'); await frames(p); say('it shows which way a find pulls', await p.evaluate(() => !!document.querySelector('.pull'))); await shot(p, 'evolve-map');
  const had = await p.evaluate(() => tinies.camp.stores.ash); for (let i = 0; i < 6; i++) { await p.click('[data-find=ash]'); await p.click('[data-show]'); if (!i) { await until(p, 'three tries, and one of the find is gone', (n) => document.querySelectorAll('.evo-result').length === 3 && tinies.camp.stores.ash === n - 1, had); } }
  await until(p, 'something was learned', () => Object.keys(tinies.camp.animals[0].known).length > 0); await shot(p, 'evolve-results');
  await field(p, '0060'); await p.click('[data-form=furnaceMite]'); await until(p, 'a pure form can be learned', () => !!tinies.camp.animals[0].known['0060']?.pure); for (let i = 0; i < 3; i++) await p.click('[data-packit]'); await until(p, 'three of the same, and no more', () => tinies.camp.pack.length === 3 && document.querySelector('[data-packit]').disabled); await shot(p, 'evolve-pure');
  await p.click('[data-topack]'); await until(p, 'the pack', () => tinies.campView.kind === 'pack' && document.querySelectorAll('[data-out]').length === 3); await p.click('[data-out]'); await until(p, 'a card can be taken out', () => tinies.camp.pack.length === 2); await p.click('[data-add="emberMite/0060"]'); await until(p, 'and put back', () => tinies.camp.pack.length === 3); await shot(p, 'evolve-pack');
  await p.click('[data-togate]'); await until(p, 'the gate shows it', () => document.querySelectorAll('.evo-strip .portrait').length === 1 && /×3/.test(document.querySelector('.evo-strip').textContent)); await shot(p, 'evolve-gate'); await p.click('#go-day');
  await until(p, 'out there it starts plain, with a choice to make', () => { const g = tinies.sim.mode?.friends?.groups[0]; return g && !g.def.form && !!g.hand && !!document.querySelector('.trip-friend.can'); }); await p.evaluate(() => { tinies.game.godMode = true; tinies.sim.mode.raidIn = 1e9; });
  await key(p, 'KeyT'); await until(p, 'T lays out the cards, and the world waits', () => tinies.campView.kind === 'choose' && document.querySelectorAll('[data-take]').length === 3); await shot(p, 'evolve-choose'); 
  // A hand can hold plain cards as well: take the evolution, wherever it lies.
  await key(p, `Digit${1 + await p.evaluate(() => tinies.sim.mode.friends.groups[0].hand.findIndex((id) => id))}`); await until(p, 'it changed', () => tinies.sim.mode.friends.groups[0].def.form === 'emberMite/0060');
  await p.evaluate(() => { const g = tinies.sim.mode.friends.groups[0]; g.owed = 1; g.hand = ['emberMite/0060', null, null]; tinies.campView.show('choose'); }); await p.click('.evo-pick.again'); await until(p, 'the same again makes it stronger', () => tinies.sim.mode.friends.groups[0].cards === 2 && !tinies.campView.open); await frames(p, 6); await shot(p, 'evolve-trip');
  await p.evaluate(() => tinies.sim.mode.finish(true)); await until(p, 'home again, plain, with all it learned', () => tinies.campView.kind === 'result' && !tinies.camp.animals[0].form && !!tinies.camp.animals[0].known['0060'] && tinies.camp.pack.length === 3); await shot(p, 'evolve-home');
  const kept = await p.evaluate(() => JSON.stringify([tinies.camp.animals[0].known, tinies.camp.pack])); await p.evaluate(() => { const c = tinies.camp; c.animals.push({ id: 90, species: 'bee', form: null, known: {}, start: 1, best: 4, trips: 1 }); tinies.campView.show('stones', 90); }); await until(p, 'the bee has a map of its own', () => document.querySelectorAll('.evo-map .field').length === 28 && /Hum Bee/.test(document.querySelector('.evo-card').textContent)); await shot(p, 'evolve-bee'); await p.evaluate(() => { tinies.camp.animals.pop(); }); await key(p, 'Escape'); await p.goto(base); await p.waitForFunction(() => globalThis.__game?.ready); await until(p, 'it was saved', (t) => JSON.stringify([tinies.camp.animals[0].known, tinies.camp.pack]) === t, kept); await p.context().close();
}

/** Clears land, builds on it, moves a building, carries a lamp out, and finds it all again after a reload. */
async function land() {
  const p = await open('?fresh&seed=1'), stand = (at, from) => p.evaluate(([at, from]) => { const { sim, input } = tinies; sim.player.pos = [at[0], 0, at[1]]; sim.player.yaw = input.state.yaw = Math.atan2(from[0] - at[0], from[1] - at[1]); input.state.pitch = -0.15; }, [at, from]).then(() => frames(p, 4));
  const shut = (name) => until(p, name, () => !tinies.campView.open), dir = [Math.cos(172 * Math.PI / 180), Math.sin(172 * Math.PI / 180)], out = (r, side = 0) => [dir[0] * r - dir[1] * side, dir[1] * r + dir[0] * side];
  await p.evaluate(() => { tinies.game.giveMaterials(); tinies.campView.hideWelcome(); }); await stand(out(14.6), out(22)); await shot(p, 'land-wild'); await key(p, 'KeyE'); await until(p, 'E at the fence offers the land', () => tinies.campView.kind === 'land' && /west/i.test(document.querySelector('.sheet h2').textContent)); await shot(p, 'menu-land');
  await p.click('[data-clear=west]'); await until(p, 'cleared, and the fence lets one through', () => tinies.camp.lands[0] === 'west' && !tinies.campView.open); await p.keyboard.down('KeyW'); await until(p, 'walking in', (r) => Math.hypot(tinies.sim.player.pos[0], tinies.sim.player.pos[2]) > r, 19); await p.keyboard.up('KeyW');
  await stand(out(23.5), out(30)); await key(p, 'KeyE'); await until(p, 'a free lot says what can stand there', () => tinies.campView.kind === 'lot' && document.querySelectorAll('.staff-card.build > .portrait img').length === tinies.db.buildings.buildings.length); await shot(p, 'menu-lot');
  await p.click('[data-build=foodField]'); await shut('building closes the menu'); say('the field stands', await p.evaluate(() => tinies.camp.buildings[0].lot === 'west/0'));
  await stand(out(21.9, -3), out(21.9, -8)); await key(p, 'KeyE'); await p.click('[data-move=foodField]'); await shut('moving it'); say('it stands somewhere else', await p.evaluate(() => tinies.camp.buildings.length === 1 && tinies.camp.buildings[0].lot === 'west/1'));
  await stand(out(17), out(24, 12)); await p.evaluate(() => tinies.campView.show('bench')); await p.click('[data-carry=lamp]'); await until(p, 'a lamp in the hands', () => tinies.sim.yard.carry?.kind === 'lamp' && !tinies.campView.open && /lamp/.test(document.querySelector('#prompt').textContent)); await shot(p, 'land-carry');
  await key(p, 'KeyE'); await until(p, 'E puts it down, and the next one follows', () => tinies.camp.buildings.length === 2 && tinies.sim.yard.carry); await key(p, 'KeyX'); await until(p, 'X: empty hands', () => !tinies.sim.yard.carry); await stand(out(13), out(24)); await shot(p, 'land-built');
  await p.evaluate(() => { globalThis.was = null; tinies.campView.show('stables', 1); }); await until(p, 'the stables say what a creature loves', () => document.querySelector('[data-loved=lamp].has') && document.querySelector('[data-loved=climbingRock]:not(.has)')); await shot(p, 'menu-loves');
  const saved = await p.evaluate(() => JSON.stringify([tinies.camp.lands, tinies.camp.buildings])); await p.goto(base); await p.waitForFunction(() => globalThis.__game?.ready); await until(p, 'it is all still there after a reload', (s) => JSON.stringify([tinies.camp.lands, tinies.camp.buildings]) === s && tinies.sim.yard.built.length === 2, saved); await p.context().close();
}

async function camera() {
  const p = await open('?fresh&trip=day&seed=4'); await p.evaluate(() => { const { sim, game } = tinies; game.godMode = true; sim.mode.field.foes.length = 0; sim.mode.raidIn = 1e9; sim.player.pos = [-45, 0, 30]; }); await frames(p, 4);
  const yaw = await p.evaluate(() => tinies.input.state.yaw); await p.keyboard.down('KeyS');
  await until(p, 'running back, the camera swings behind and the run stays straight', (y) => { const { sim, input } = tinies, d = input.state.yaw - y - Math.PI; return Math.abs(Math.atan2(Math.sin(d), Math.cos(d))) < 0.05 && Math.abs(sim.player.pos[0] + 45) < 0.3; }, yaw); await shot(p, 'camera'); await p.keyboard.up('KeyS'); await p.context().close();
  await drone();
}

/** Up, forward, tag a nest, and back, with the keys a player uses. */
async function drone() {
  const p = await open('?fresh&trip=day&seed=4'); await p.evaluate(() => { const { sim, game } = tinies, F = sim.mode.field; game.godMode = true; F.foes = F.foes.filter((f) => f.kind === 'nest'); F.finds.length = 0; sim.mode.raidIn = 1e9; }); await frames(p, 4);
  const was = await p.evaluate(() => ({ at: tinies.sim.player.pos.slice(), yaw: tinies.input.state.yaw })); await key(p, 'KeyR'); await until(p, 'R sends up the drone', () => tinies.sim.mode.drone.flying && document.body.dataset.drone === 'on');
  await p.evaluate(() => { tinies.sim.mode.drone.left = 1e9; }); await p.keyboard.down('KeyW'); await until(p, 'W flies it while the player stands still', (a) => { const { drone } = tinies.sim.mode, q = tinies.sim.player.pos; return drone.pos[2] - a[2] > 10 && Math.hypot(q[0] - a[0], q[2] - a[2]) < 0.05; }, was.at); await p.keyboard.up('KeyW');
  await p.evaluate(() => { const { sim, input } = tinies, { drone, sites } = sim.mode, s = sites.find((q) => q.id === 'sunlitClearing'), n = s.nest.pos; s.known = false; drone.vel = [0, 0, 0]; drone.pos = [n[0] - 14, 7, n[2] - 14]; sim.player.pos = [0, 0, -20]; input.state.yaw = Math.PI / 4; input.state.pitch = -Math.atan2(5.5, Math.hypot(14, 14)); });
  await until(p, 'it names the nest it looks at', () => /^Nest with a/.test(document.querySelector('.drone-aim').textContent)); await shot(p, 'drone'); await key(p, 'KeyF');
  await until(p, 'F tags it, with a marker', () => tinies.sim.mode.sites.find((s) => s.id === 'sunlitClearing').known && document.querySelectorAll('.far .portrait').length === 1 && !!document.querySelector('.far.new'));
  await key(p, 'KeyR'); await until(p, 'R calls it back, and the camera is where it was', (yaw) => { const { sim, view, input } = tinies, c = view.camera.position, q = sim.player.pos; return !sim.mode.drone.flying && !document.body.dataset.drone && Math.abs(input.state.yaw - yaw) < 0.01 && Math.hypot(c.x - q[0], c.z - q[2]) < 12; }, was.yaw);
  await key(p, 'KeyR'); say('then it has to charge', await p.evaluate(() => !tinies.sim.mode.drone.flying && tinies.sim.mode.drone.wait > 0)); await shot(p, 'drone-back'); await p.context().close();
}

/** Out of the middle into the squares, waking an old gate there, and starting at it the next time. */
async function wild() {
  // Straight out, with the plants still on their way: no square of the land may be missing while they come in.
  const early = await open('?fresh&seed=1'); say('there is ground everywhere from the first picture of a trip on', await early.evaluate(async () => { const { game, view } = tinies; let worst = 0, came = -1, n = 0; view.wildReady.then(() => { came = n; }); game.startTrip('day'); for (; n < 400 && (came < 0 || n < came + 40); n++) { await new Promise(requestAnimationFrame); worst = Math.max(worst, view.bareGround); } return worst === 0 && came >= 0; })); await early.context().close();
  const p = await open('?fresh&seed=1'); await p.evaluate(async () => { const { game, view } = tinies; await view.wildReady; game.startTrip('day'); game.godMode = true; tinies.sim.mode.raidIn = 1e9; });
  const go = (x, z, yaw = Math.PI) => p.evaluate(([x, z, yaw]) => { const { sim, input } = tinies; sim.player.pos = [x, 0, z]; sim.player.yaw = input.state.yaw = yaw; }, [x, z, yaw]);
  say('the land goes on past the middle', await p.evaluate(() => tinies.sim.mode.world.seed === tinies.camp.wild.seed));
  await go(0, 52, 0); await p.keyboard.down('KeyW'); await until(p, 'walking out of the middle', () => tinies.sim.player.pos[2] > 62); await p.keyboard.up('KeyW'); await frames(p, 6); await shot(p, 'wild-out');
  const gate = await p.evaluate(() => tinies.sim.mode.world.nearestGate(270, -30, (g) => !g.first).gate); await go(gate.at[0], gate.at[1] + 14);
  await until(p, 'an old gate gets a marker once it is seen', () => tinies.sim.mode.wilds.gates.some((g) => g.known) && !!document.querySelector('.far.thing')); await shot(p, 'wild-gate');
  await go(gate.at[0], gate.at[1] + 1); await until(p, 'it can be woken', () => /Wake the gate/.test(document.body.innerText)); await p.evaluate(() => { tinies.sim.mode.field.foes.length = 0; }); await key(p, 'KeyE');
  await until(p, 'E wakes it', () => !!tinies.sim.mode.waking?.gate); await frames(p, 8); await shot(p, 'wild-waking');
  await p.evaluate(() => { const m = tinies.sim.mode; m.waking.wave = 9; m.field.foes = m.field.foes.filter((f) => !f.holds); m.waking.t = tinies.db.trip.ring.seconds - 0.1; }); await until(p, 'and it brings the player home', (k) => tinies.mode === 'home' && tinies.campView.kind === 'result' && tinies.camp.wild.gates[0] === k, gate.key); await key(p, 'Escape');
  await p.evaluate(() => { tinies.camp.stores = {}; tinies.campView.show('gate'); }); say('an awake gate is no start yet', await p.locator(`[data-start="${gate.key}"]`).count() === 0); await p.click('[data-starts]');
  say('a start costs something', await p.locator('[data-build-start]').isDisabled()); await shot(p, 'wild-starts'); await p.evaluate(() => { const { camp, campView } = tinies; for (const id of ['heartstone', 'stoneDust', 'shadeMoss', 'marshWater', 'ash']) camp.stores[id] = 20; campView.show('starts'); }); await p.click('[data-build-start]');
  await until(p, 'it is built, and the next trip begins there', (k) => tinies.camp.wild.starts[0] === k && tinies.camp.wild.from === k && !!document.querySelector('.start-card.carried .sewn'), gate.key); await shot(p, 'wild-built'); await p.evaluate(() => tinies.campView.show('gate')); await p.click(`[data-start="first"]`); await p.click(`[data-start="${gate.key}"]`); await shot(p, 'wild-start'); await p.click('#go-night');
  await until(p, 'the next trip starts there', (at) => { const q = tinies.sim.player.pos; return tinies.sim.mode?.id === 'trip' && Math.hypot(q[0] - at[0], q[2] - at[1]) < 12; }, gate.at); await frames(p, 8); await shot(p, 'wild-gate-night');
  await p.context().close();
}

async function map() {
  const p = await open('?fresh&seed=1'); await p.evaluate(() => { const { game, sim } = tinies; game.startTrip('day'); game.godMode = true; sim.mode.raidIn = 1e9; for (let k = 0; k <= 60; k++) sim.mode.map.look([k * 4.5, 0, 100 - k * 2.2]); });
  await key(p, 'Tab'); await until(p, 'Tab opens the map', () => tinies.campView.kind === 'map' && !!document.querySelector('.paper .me')); await shot(p, 'map');
  const on = async (x, z) => { const [a, b] = await p.evaluate(([u, v]) => { const m = document.querySelector('svg.map').getScreenCTM(), q = new DOMPoint(u, v).matrixTransform(m); return [q.x, q.y]; }, [x, z]); await p.mouse.click(a, b); };
  const gate = await p.evaluate(() => { const w = tinies.sim.mode.world, g = w.gatesNear(200, 0).find((q) => tinies.sim.mode.map.seen.has(q.key)); return g; });
  await on(...gate.at); await until(p, 'a click says what lies there', () => /Old gate/.test(document.querySelector('.map-side h3').textContent)); await p.click('[data-pin=go]'); await until(p, 'the pin stands on the map', () => document.querySelectorAll('.paper .pin').length === 1); await p.click('[data-pin=danger]'); await until(p, 'it can be another kind of pin', () => document.querySelectorAll('.paper .pin').length === 1 && tinies.sim.mode.map.pins[0].kind === 'danger'); await p.waitForTimeout(600); await shot(p, 'map-pin');
  await key(p, 'Tab'); await until(p, 'Tab closes it, and the pin is on the compass', () => !tinies.campView.open && !!document.querySelector('.compass-item[data-what=pin]')); await key(p, 'KeyG'); await until(p, 'G pins what one looks at', () => tinies.sim.mode.map.pins.length === 2 && document.querySelectorAll('.compass-item[data-what=pin]').length === 2); await shot(p, 'map-marker');
  await p.evaluate(() => { const m = tinies.sim.mode; m.woke.push([...m.map.seen].find((k) => m.world.cell(...k.split(',').map(Number)).gate)); m.finish(true); }); await until(p, 'home again', () => tinies.campView.kind === 'result'); say('what was seen is kept', await p.evaluate(() => tinies.camp.wild.seen.length > 5 && tinies.camp.wild.pins.length === 2 && JSON.parse(localStorage['tinies.trip.v1']).camp.wild.seen.length > 5)); await key(p, 'Escape');
  await p.evaluate(() => { const { game, camp, sim, campView, db } = tinies; game.giveMaterials(); camp.stores.heartstone = 20; campView.hideWelcome(); camp.lands.push('west'); camp.buildings.push({ id: camp.nextId++, kind: 'mapRoom', lot: 'west/0' }); game.campChanged(); const l = sim.yard.built.find((b) => b.def.id === 'mapRoom').at; sim.player.pos = [l[0] + 2.4, 0, l[1]]; sim.player.yaw = sim.player.face = -Math.PI / 2; });
  await until(p, 'the map room offers the map', () => /look at the map/.test(document.querySelector('#prompt').textContent)); await shot(p, 'map-room'); await key(p, 'KeyE'); await until(p, 'E opens it', () => tinies.campView.kind === 'map');
  await on(...gate.at); await p.waitForSelector('.map-side [data-build-start]'); await shot(p, 'map-build'); await p.click('.map-side [data-build-start]'); await until(p, 'a start can be built from the map', (k) => tinies.camp.wild.starts.includes(k), gate.key); await p.evaluate(() => { tinies.camp.wild.from = null; }); await on(...gate.at); await p.click(`[data-map-start="${gate.key}"]`); await until(p, 'trips start at the gate that was clicked', (k) => tinies.camp.wild.from === k && !!document.querySelector('.map-side .sewn'), gate.key); await shot(p, 'map-home');
  await p.click('.map-foot [data-lot]'); await until(p, 'and the lot can still be changed', () => tinies.campView.kind === 'lot'); await p.context().close();
}

async function hunt() {
  const p = await open('?fresh&seed=1'); await p.evaluate(() => { tinies.camp.trips = 1; tinies.campView.hideWelcome(); tinies.campView.show('gate'); }); await until(p, 'three things to set out for', () => document.querySelectorAll('[data-lead]').length === 3); await shot(p, 'hunt-gate');
  await p.click('[data-lead]:nth-child(2)'); say('one of them is picked', await p.evaluate(() => tinies.camp.lead === document.querySelectorAll('[data-lead]')[1].dataset.lead)); await p.click('[data-lead]:nth-child(1)'); await p.click('#go-day');
  await until(p, 'it stands on the screen, and on the compass', () => tinies.sim.mode?.hunt?.lead?.kind === 'treasure' && !!document.querySelector('.lead-line b') && !!document.querySelector('.compass-item[data-what=lead]'));
  await p.evaluate(() => { const { sim, game } = tinies, m = sim.mode, at = m.hunt.lead.at; game.godMode = true; m.raidIn = 1e9; sim.player.pos = [at[0] + 7, 0, at[1]]; });
  await until(p, 'a golden chest stands there', () => tinies.sim.mode.hunt.chests.some((c) => c.holds.treasure)); await p.evaluate(() => { const { sim, input } = tinies, m = sim.mode, c = m.hunt.chests.find((q) => q.holds.treasure); m.field.foes = []; sim.player.pos = [c.pos[0] + Math.sin(c.yaw) * 1.7, 0, c.pos[2] + Math.cos(c.yaw) * 1.7]; sim.player.yaw = input.state.yaw = c.yaw + Math.PI; }); await frames(p, 5);
  await key(p, 'KeyE'); await until(p, 'E opens it, and that takes a moment', () => !!tinies.sim.mode.hunt.opening && !!document.querySelector('.do.opening')); await until(p, 'the treasure is found', () => tinies.sim.mode.hunt.trove.length === 1 && !!document.querySelector('.trove .gem')); await frames(p, 8); await shot(p, 'hunt-found');
  await p.evaluate(() => { const m = tinies.sim.mode; m.clock = 150; m.hunt.next = 0; }); await p.waitForFunction(() => tinies.sim.mode.hunt.star, null, { timeout: LONG }); await p.evaluate(() => { const { sim, input } = tinies, to = sim.mode.hunt.star.pos, q = sim.player.pos; sim.player.yaw = input.state.yaw = Math.atan2(to[0] - q[0], to[2] - q[2]); }); /* it may land behind the player, and only what is ahead gets a marker */ await until(p, 'a star falls once something stirs', () => tinies.sim.mode.hunt.star && !(tinies.sim.mode.hunt.star.falls > 0) && !!document.querySelector('.far.fallen')); await shot(p, 'hunt-star');
  await p.evaluate(() => tinies.sim.mode.finish(true)); await until(p, 'home with it', () => tinies.campView.kind === 'result' && tinies.camp.treasures.length === 1 && !!document.querySelector('.tile.gold')); await shot(p, 'hunt-home'); await key(p, 'Escape');
  await p.evaluate(() => { tinies.sim.player.pos = [5.3, 0, -9.9]; }); await frames(p, 6); await key(p, 'KeyE'); await until(p, 'the shelf shows it', () => tinies.campView.kind === 'treasures' && !!document.querySelector('[data-treasure].chosen')); await shot(p, 'hunt-shelf'); await p.click('[data-treasure].chosen'); say('and it can stay home', await p.evaluate(() => tinies.camp.along.length === 0)); await p.close();
}

async function brews() {
  const p = await open('?trip=day&seed=1'); await p.evaluate(() => { const { sim, game } = tinies, m = sim.mode; game.godMode = true; m.raidIn = 1e9; m.field.foes = []; m.bag.items = [{ kind: 'thing', id: 'ash', n: 2 }, { kind: 'thing', id: 'marshWater', n: 1 }, { kind: 'thing', id: 'bitterroot', n: 1 }]; m.brews.learn(tinies.db.recipes.brew.emberTea, sim.player.pos); });
  await until(p, 'a page is found, and Mix lights up', () => document.querySelector('[data-key=KeyY]').classList.contains('can')); await key(p, 'KeyY'); await until(p, 'Y opens mixing', () => tinies.campView.kind === 'mix'); await p.click('[data-mix=emberTea]'); await until(p, 'three finds make one drink', () => tinies.sim.mode.bag.items.some((it) => it.id === 'emberTea')); await shot(p, 'brew-mix'); await key(p, 'KeyY'); await until(p, 'Y closes it', () => !tinies.campView.open);
  await p.evaluate(() => { tinies.sim.mode.bag.items = [{ kind: 'thing', id: 'emberTea', n: 1 }]; }); await frames(p); await key(p, 'KeyQ'); await until(p, 'Q drinks it', () => tinies.sim.mode.brews.drunk?.id === 'emberTea' && !!document.querySelector('.drunk.on')); await shot(p, 'brew-drunk');
  await p.evaluate(() => tinies.sim.mode.finish(false)); await until(p, 'the page comes home after a fall', () => tinies.campView.kind === 'result' && !!document.querySelector('.page-found') && tinies.camp.recipes.includes('emberTea')); await shot(p, 'brew-home'); await key(p, 'Escape');
  await p.evaluate(() => { const { game, camp, sim, campView } = tinies; game.giveMaterials(); campView.hideWelcome(); camp.lands.push('west'); camp.buildings.push({ id: camp.nextId++, kind: 'research', lot: 'west/0' }); game.campChanged(); const l = sim.yard.built.find((b) => b.def.id === 'research').at; sim.player.pos = [l[0] + 2.6, 0, l[1]]; sim.player.yaw = sim.player.face = -Math.PI / 2; }); await until(p, 'the station offers mixing', () => /mix/.test(document.querySelector('#prompt').textContent)); await shot(p, 'brew-station'); await key(p, 'KeyE');
  await until(p, 'E opens it', () => tinies.campView.kind === 'research'); for (const id of ['glowResin', 'ash', 'glowResin']) await p.click(`[data-part=${id}]`); await p.click('[data-try]'); await until(p, 'trying things out finds a recipe', () => tinies.camp.recipes.includes('resinBomb') && tinies.camp.stores.resinBomb === 1); await shot(p, 'brew-found'); await p.click('[data-lot]'); await until(p, 'and the lot can be changed', () => tinies.campView.kind === 'lot'); await p.context().close();
}

async function area() {
  const p = await open('?fresh'), was = await p.evaluate(() => localStorage['tinies.trip.v1']);
  const pick = async (id) => { await p.evaluate(() => { tinies.debug.show('modes'); tinies.debug.setOpen(true); }); await p.click(`[data-area=${id}]`); };
  for (const id of ['card', 'swarm', 'friend', 'line', 'rounds']) { await pick(id); await until(p, `test area: ${id}`, (id) => tinies.sim.mode?.id === id && !tinies.debug.open, id); await frames(p, 4); await shot(p, `area-${id}`); await p.evaluate(() => tinies.game.goHome()); }
  await pick('night'); await until(p, 'test area: the sack of cards', () => tinies.sim.wild?.time === 'night' && tinies.sim.sack.items.length > 0 && !tinies.sim.mode); await p.evaluate(() => tinies.game.goHome()); await frames(p);
  say('none of them touched the save', await p.evaluate((x) => tinies.mode === 'home' && localStorage['tinies.trip.v1'] === x, was)); await p.context().close();
}

/** On a phone: a thumb walks and turns the camera, the buttons act, and what stands on the screen can be tapped. */
async function touch() {
  const p = await open('?fresh&trip=day&seed=4', null, true); await p.evaluate(() => { const { sim, game } = tinies; game.godMode = true; sim.mode.field.foes.length = 0; sim.mode.raidIn = 1e9; sim.mode.bag.items.push({ kind: 'thing', id: 'ash', n: 2 }, { kind: 'thing', id: 'marshWater', n: 1 }); sim.player.pos = [-45, 0, 30]; }); await frames(p, 4);
  await until(p, 'touch: the buttons are there', () => tinies.touch.on && document.querySelector('.tb.toss:not(.none)') && innerWidth === 1100);
  const cdp = await p.context().newCDPSession(p), on = (type, x, y, id = 1) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y, id }] }), middle = async (what) => p.evaluate((w) => { const r = document.querySelector(w).getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; }, what); // in the page's own pixels
  const press = async (what) => { await on('touchStart', ...await middle(what)); await frames(p, 3); await on('touchEnd'); await frames(p); };
  await on('touchStart', 170, 330); await on('touchMove', 170, 190); await until(p, 'the thumb walks, and past the rim it runs', () => Math.hypot(tinies.sim.player.vel[0], tinies.sim.player.vel[2]) > 7.5); await shot(p, 'touch-run'); await on('touchEnd'); await until(p, 'and lets go', () => Math.hypot(tinies.sim.player.vel[0], tinies.sim.player.vel[2]) < 0.1);
  const yaw = await p.evaluate(() => tinies.input.state.yaw); await on('touchStart', 620, 160); await on('touchMove', 660, 160); await on('touchMove', 700, 160); await on('touchEnd'); await until(p, 'a finger turns the camera', (y) => tinies.input.state.yaw < y - 0.1, yaw);
  await p.evaluate(() => { const { sim } = tinies, emit = sim.emit; globalThis.jumps = 0; sim.emit = (e) => { if (e.type === 'walk' && e.what === 'jump') jumps += 1; return emit(e); }; });
  await press('.tb.jump'); await until(p, 'jump', () => jumps === 1); // the jump itself: a short one can be over between two slow frames
  await until(p, 'down again', () => tinies.sim.player.onGround); await press('.sack-slot[data-slot="1"]'); await until(p, 'a tap chooses in the sack', () => document.querySelector('.sack-slot[data-slot="1"]').classList.contains('selected'));
  await on('touchStart', ...await middle('.tb.toss')); await until(p, 'held, the throw is aimed', () => tinies.sim.player.aiming); await frames(p, 5); await shot(p, 'touch-aim'); await on('touchEnd'); await until(p, 'let go, it flies', () => tinies.sim.mode.bag.items.length === 1);
  await press('[data-key=Digit2]'); await until(p, 'a tap gives a command', () => tinies.sim.mode.field.order.id === 'attack'); await press('.tb-menu [data-press=Tab]'); await until(p, 'the map opens', () => tinies.campView.kind === 'map'); await shot(p, 'touch-map'); await p.context().close();
}

/** A big foe: its lair is on the map, it wakes, warns before it strikes, falls over, and leaves its hoard. */
async function big() {
  const p = await open('?fresh&seed=1'); await p.evaluate(() => { tinies.debug.show('modes'); tinies.debug.setOpen(true); }); await p.click('[data-big=giant]'); await until(p, 'the test area starts a trip at a lair', () => tinies.sim.mode?.id === 'trip' && !!tinies.sim.mode.field.foes.find((f) => f.kind === 'giant' && f.asleep));
  await p.evaluate(() => { const { game, sim, camp } = tinies; game.godMode = true; const F = sim.mode.field; globalThis.foe = F.foes.filter((f) => f.kind === 'giant').sort((a, b) => Math.hypot(a.pos[0] - sim.player.pos[0], a.pos[2] - sim.player.pos[2]) - Math.hypot(b.pos[0] - sim.player.pos[0], b.pos[2] - sim.player.pos[2]))[0]; F.foes = [foe]; void camp; }); await until(p, 'its body is there', () => tinies.view.foesReady());
  await p.keyboard.down('KeyW'); await until(p, 'it wakes when somebody comes close', () => !foe.asleep); await p.keyboard.up('KeyW'); await until(p, 'its health is on the screen', () => document.querySelector('.big-bar.on .big-name b')?.textContent === foe.def.name); await key(p, 'KeyZ'); await until(p, 'Z keeps it in view', () => tinies.sim.focus === foe);
  await until(p, 'it shows where it will strike', () => foe.act?.phase === 'windup'); await shot(p, 'big-warning'); await until(p, 'and strikes', () => foe.act?.phase === 'go' || foe.act?.phase === 'rest'); await p.evaluate(() => tinies.sim.mode.field.shake(foe, 9999)); await until(p, 'shaken enough, it goes down', () => foe.down > 0 && document.querySelector('.big-bar.down')); await shot(p, 'big-down');
  await p.evaluate(() => tinies.sim.mode.field.hurtFoe(foe, 99999)); await until(p, 'beaten, it leaves its hoard', () => tinies.sim.mode.field.finds.filter((f) => f.id === 'heartstone').length >= 4 && tinies.sim.mode.beaten[0] === 'giant' && !document.querySelector('.big-bar.on')); await shot(p, 'big-beaten');
  await key(p, 'Tab'); await until(p, 'and its lair is on the map', () => tinies.campView.kind === 'map' && tinies.sim.mode.map.seen.size > 0); await shot(p, 'big-map'); await key(p, 'Tab'); await p.evaluate(() => tinies.sim.mode.finish(true)); await until(p, 'home remembers it', () => tinies.camp.wild.beaten?.giant === 1); await p.context().close();
}

/** Every attack of every foe with moves, drawn for real: one of each kind at a time, all of them at once. */
async function attacks() {
  const p = await open('?fresh&seed=1&trip=day'); await until(p, 'the bodies of the foes are there', () => tinies.view.foesReady());
  const rounds = await p.evaluate(() => { const { game, sim, db } = tinies, m = sim.mode; game.godMode = true; m.raidIn = 1e9; globalThis.kinds = db.modes.foes.filter((f) => f.moves); return Math.max(...kinds.map((k) => k.moves.length)); });
  for (let i = 0; i < rounds; i++) {
    await p.evaluate((i) => { const { sim } = tinies, F = sim.mode.field, q = sim.player; q.pos = [0, 0, -30]; F.foes.length = 0; globalThis.went = new Set(); globalThis.due = []; globalThis.from = sim.time;
      kinds.forEach((k, n) => { const m = k.moves[i]; if (!m) return; const a = (n / kinds.length) * 6.283, f = F.addFoe(k.id, [Math.sin(a) * 9, 0, -30 + Math.cos(a) * 9], { hunt: true, scale: 99 }); f.asleep = false; f.def = { ...k, circles: 0, pack: false, leash: 0, moves: k.moves.map((x) => (x === m ? { ...x, near: 0, far: 99, only: false, stage: 1, weight: 1, crowd: 0 } : { ...x, only: true })) }; due.push([f, m.id]); });
      const look = () => { for (const [f, id] of due) if (f.act?.id === id && f.act.phase !== 'windup') went.add(f); if (went.size < due.length) requestAnimationFrame(look); }; look(); }, i);
    await until(p, `attack ${i + 1} of each foe`, () => went.size === due.length); await p.waitForTimeout(500); // and what it leaves behind
  }
  const t = await p.evaluate(() => tinies.sim.time); await until(p, 'and the game goes on', (t) => tinies.sim.time > t + 0.5, t); /* a frame can take half a second without a graphics card */ await p.context().close();
}

async function saves() {
  const journal = { reactions: {}, species: {}, materials: {}, pockets: [] }, first = JSON.stringify({ version: 1, home: { storage: { creatures: { frostSnail: 2, puddleSlug: 1 }, materials: {} }, loadout: ['sparkMoth'], plots: [], patches: [], unlocked: [], variants: {}, runs: 3, loadoutMaterials: {} }, journal });
  const p = await open('', ['tinies.save.v1', first]); await until(p, 'a save of the first game moves in', () => ['frostSnail', 'puddleSlug', 'sparkMoth'].every((s) => tinies.camp.animals.some((a) => a.species === s))); say('and is left alone', await p.evaluate((t) => localStorage['tinies.save.v1'] === t, first)); await p.context().close();
  const stock = (id, species, form, best) => ({ id, species, form, best, trips: 2, tired: false }), camp = { version: 1, animals: [stock(1, 'emberMite', null, 4), stock(2, 'puddleSlug', 'springSlug', 5), stock(3, 'puddleSlug', null, 2)], party: [3], staff: 'oak', staffs: { oak: 2, horn: 1 }, sack: 1, stables: 0, stores: { heartstone: 1 }, packed: {}, hearth: 2, trips: 5, falls: 1, nextId: 4, seen: ['emberMite', 'puddleSlug', 'springSlug'] };
  const q = await open('', ['tinies.trip.v1', JSON.stringify({ version: 1, camp, journal })]); await until(q, 'a save with a stock of creatures becomes one of each', () => tinies.camp.animals.length === 2 && Object.values(tinies.camp.animals[1].known).some((k) => k.pure) && tinies.camp.pack.length === 3 && tinies.camp.party[0] === 2 && tinies.camp.hearth === 2); await q.context().close();
}

/** Two tabs of one browser, in a party: both go out, see each other and the same foes, and come home. */
async function party() {
  const a = await open('?seed=2&party=tabs&robot=ball,pink,purple'), b = await a.context().newPage(); b.setDefaultTimeout(LONG); b.on('pageerror', (e) => bad.push(e.stack || e.message)); b.on('console', (m) => { if (m.type() === 'error' && !/404/.test(m.text())) bad.push(m.text()); });
  await a.evaluate(() => tinies.campView.show('party')); await a.fill('[data-field=name]', 'Hanna Jo'); await a.keyboard.press('KeyJ'); say('typing a name opens nothing else', await a.evaluate(() => tinies.campView.kind === 'party' && !tinies.journalView.open)); await shot(a, 'party-off'); await a.click('[data-partyopen]');
  await until(a, 'a party opens and has a code', () => tinies.net.state === 'on' && /^[A-Z]{5}$/.test(tinies.net.code)); const code = await a.evaluate(() => tinies.net.code);
  await b.goto(`${base}?seed=5&party=tabs&robot=ball,teal,yellow&join=${code}`, { timeout: LONG }); await b.waitForFunction(() => globalThis.__game?.ready);
  await until(a, 'a link brings the other in', () => tinies.net.members.length === 2); await until(b, 'who sees who is there', () => tinies.net.state === 'on' && document.querySelectorAll('.tile.mate:not(.none)').length === 2); await frames(a, 6); await shot(a, 'party-on');
  await b.click('[data-togate]'); await until(b, 'the gate says with whom', () => /Hanna Jo/.test(document.querySelector('.party-note')?.textContent)); await shot(b, 'party-gate'); await b.click('#go-day');
  for (const [p, who] of [[a, 'whoever invited'], [b, 'whoever came']]) await until(p, `${who} is out, and sees the other and what lives here`, () => tinies.sim.mode?.party?.mates.size === 1 && [...tinies.sim.mode.party.mates.values()][0].active && tinies.sim.mode.field.foes.length > 5 && tinies.sim.mode.field.finds.length > 5);
  for (const p of [a, b]) await p.evaluate(() => { tinies.game.godMode = true; });
  await b.evaluate(() => { tinies.sim.player.pos = [3, 0, -44]; }); await until(a, 'they are where they went, with their friends', () => { const m = [...tinies.sim.mode.party.mates.values()][0]; return Math.hypot(m.pos[0] - 3, m.pos[2] + 44) < 1 && m.units.size > 0; }); await until(a, 'with a name over them', () => /Hanna Jo/.test(document.querySelector('.mate-tag')?.textContent)); await frames(a, 5); await shot(a, 'party-out');
  const id = await b.evaluate(() => { const F = tinies.sim.mode.field, f = F.foes.find((o) => o.kind !== 'nest' && !o.def.big); F.hurtFoe(f, 9999, { who: F.staffName }); return f.id; }); await until(a, 'a foe one of them fells is gone for the other', (id) => !tinies.sim.mode.field.foes.some((f) => f.id === id), id);
  const t = await a.evaluate(() => { tinies.campView.show('pause'); return tinies.sim.mode.time; }); await until(a, 'a menu does not stop the wild', (t) => tinies.sim.mode.time > t + 0.3, t); await a.evaluate(() => tinies.campView.hide());
  await a.evaluate(() => { tinies.sim.mode.bag.items.push({ kind: 'thing', id: 'heartstone', n: 1 }); tinies.sim.mode.finish(true); }); await until(a, 'one goes home', () => tinies.mode === 'home' && tinies.campView.kind === 'result'); await until(b, 'the other stays out alone', () => tinies.sim.mode?.state === 'play' && tinies.sim.mode.party.mates.size === 0);
  await a.evaluate(() => tinies.campView.show('party')); await a.click('[data-partygo]'); await until(a, 'and can go back to them', () => tinies.sim.mode?.party?.mates.size === 1); await a.close(); await until(b, 'if the party breaks off, the other comes home safe', () => tinies.mode === 'home' && tinies.campView.kind === 'result' && /broke off/.test(document.querySelector('.sheet').textContent)); await b.context().close();
}

/** The page to listen on: something plays, before and now, and a mark is kept. */
async function sounds() {
  const context = await browser.newContext(), p = await context.newPage(); p.setDefaultTimeout(LONG); p.on('pageerror', (e) => bad.push(e.stack || e.message)); await p.goto(`${new URL('sounds.html', base)}`); await until(p, 'the listening page shows every sound', () => document.querySelectorAll('.row[id]').length > 150);
  for (const [name, q] of [['before', ':not(.now)'], ['now', '.now']]) { await p.click(`#s-river .play${q}`); await until(p, `the river plays, ${name}`, () => listening.state().playing === 1 && listening.state().on === 'running'); }
  await p.click('.scenes .now'); await until(p, 'and a whole scene', () => listening.state().playing === 1 && !document.querySelector('#s-river .on')); await p.click('#s-motor .bad'); say('what is not good yet is kept', await p.evaluate(() => JSON.parse(localStorage['tinies.listening']).motor === 'bad')); await context.close();
}

// Without a graphics card every page draws on the processor, so only two at a time.
const jobs = Object.entries({ trips, area, staffs, home: async () => { await home(); await land(); }, builds, evolve: async () => { await newcomer(); await evolve(); }, camera, touch, big, attacks, saves: async () => { await saves(); await sounds(); }, wild, map, hunt, brews, combat, land, robots, party }).filter(([name]) => (opt.only ? opt.only.split(',').includes(name) : name !== 'land')), began = Date.now();
await Promise.all(Array.from({ length: soft ? 2 : 5 }, async () => { while (jobs.length) { const [name, run] = jobs.shift(); await run().catch((e) => { failed++; console.log('FAIL', `${name}: ${e.message.split('\n')[0]}`); }); } }));
await browser.close(); server?.removeAllListeners('exit'); server?.kill();
const errors = [...new Set(bad)]; if (errors.length) console.log(`Errors on the page:\n${errors.slice(0, 8).join('\n')}`);
console.log(`${passed} ok, ${failed} failed, ${errors.length} errors on the page, ${Math.round((Date.now() - began) / 1000)} s${soft ? ' (no graphics card)' : ''}`);
process.exit(failed || errors.length ? 1 : 0);
