// What is on screen during a trip: the friends with their levels, the sack, how much the wild has
// noticed, what the drone sees, and markers for the nests and ways home the player knows. modeHud.js calls it and gives it the shared pieces.

import { FUND_COLORS } from '../core/vec.js';
import { foodFor } from '../core/trip/friends.js';
import { free } from '../core/trip/bag.js';
import { inReach } from '../core/modes/foeMoves.js';
import { energyOf } from '../game/trip/energy.js';
import { icon, badge } from './icons.js';
import { h, setText, materialPicture, baseCard, drawEnergy } from './parts.js';
import { createCompass } from './compass.js';
import { createCombatHud } from './combatHud.js';

const an = (name) => `${/^[AEIOU]/.test(name) ? 'an' : 'a'} ${name}`;
const tapped = (key, e) => { e.dataset.key = key; return e; };
const slotOf = (i, e) => { e.dataset.slot = i; return e; };
/** What the drone is looking at, in words. */
function wordsFor(db, t) {
  if (t.what === 'nest') return t.of.captive ? `Nest with ${an(t.of.captive.card.name)}` : 'Nest';
  return t.what === 'find' ? db.materials[t.of.id].name : t.what === 'foe' ? t.of.def.name : t.what === 'gate' ? 'An old gate' : 'The far ring';
}

/** The picture of the drone: snow, lines, corners, how long it lasts, and what is in the middle. */
function droneScreen(db, { setClass, setVar, when }) {
  const R = db.trip.drone, W = 256, H = 144, snow = h('canvas', 'snow'), left = h('i'), secs = h('b'), bars = h('div', 'bars', [0, 1, 2, 3].map(() => h('i'))), aim = h('div', 'drone-aim'), stamp = h('div', 'drone-stamp'); snow.width = W; snow.height = H;
  const el = h('div', 'drone-screen', snow, h('div', 'lines'), h('div', 'frame', [0, 1, 2, 3].map(() => h('i'))), h('div', 'drone-top', h('span', 'cell', left), secs, bars), aim, stamp, h('div', 'drone-keys', [['W A S D', 'fly'], ['Shift', 'faster'], ['Space', 'up'], ['F or click', 'tag'], ['R', 'come back']].map(([k, what]) => h('span', '', h('kbd', '', k), what))));
  const pen = snow.getContext('2d'), dots = pen.createImageData(W, H), still = matchMedia('(prefers-reduced-motion: reduce)'); let burst = 0, stamped = -9, was = false, last = 0, n = 1, drawn = 0;
  const chance = () => (n = (n * 16807) % 2147483647) / 2147483647;
  /** Snow with a few torn lines in it. */
  function draw() {
    for (let y = 0; y < H; y++) { const torn = chance() > 0.93; for (let x = 0; x < W; x++) { const v = 40 + chance() * 190, i = (y * W + x) * 4; dots.data[i] = v * 0.8; dots.data[i + 1] = v * 0.97; dots.data[i + 2] = v; dots.data[i + 3] = torn ? 255 : chance() * 255; } }
    pen.putImageData(dots, 0, 0);
  }
  return { el,
  /** A tag that has just been set: the ring in the middle closes on it, and its picture and name stay for a moment. */
  stamp(name, face) { stamp.replaceChildren(h('i', 'burst'), h('i', 'burst late'), h('div', 'stamp-card', face, h('div', '', h('b', '', 'Tagged'), h('span', '', name)))); setClass(el, 'stamped', true); stamped = performance.now() / 1000; },
  update(drone) {
    const now = performance.now() / 1000, up = drone.flying; if (el.classList.contains('stamped') && (!up || now - stamped > 1.5)) { setClass(el, 'stamped', false); stamp.replaceChildren(); } if (up !== was) { was = up; burst = 1; } else burst = Math.max(0, burst - (now - last) * 3.5); last = now;
    setClass(el, 'on', up); setClass(el, 'fading', !up && burst > 0); document.body.dataset.drone = up ? 'on' : '';
    const bad = up ? (1 - drone.signal()) ** 1.6 * 0.82 : 0, k = Math.max(burst * 0.9, bad); setVar(el, '--snow', k.toFixed(2));
    if (k > 0.01 && now - drawn > (still.matches ? 0.5 : 0.05)) { drawn = now; draw(); }
    if (!up) return;
    setVar(el, '--left', (drone.left / drone.most()).toFixed(3)); setText(secs, String(Math.ceil(drone.left))); setClass(el, 'ending', drone.left < 8);
    const good = Math.ceil(drone.signal() * 4); [...bars.children].forEach((b, i) => setClass(b, 'full', i < good));
    const t = drone.look(); setClass(el, 'locked', !!t && !t.tagged);
    when(aim, t ? `${t.what}${t.of.id ?? ''}${t.of.seed ?? ''}${t.tagged}` : '', () => (t ? [h('b', '', wordsFor(db, t)), t.tagged ? h('span', '', 'Tagged') : h('span', '', h('kbd', '', 'F'), 'Tag it')] : []));
  } };
}

export function tripLayout({ db, sim, view, low, mid, side, orders, setClass, setVar, when, point, picture }) {
  const T = db.trip, M = db.modes, who = h('div', 'trip-friends'), sack = h('div', 'trip-sack'), trove = h('div', 'trove'), care = h('div', 'care'), name = h('div', 'sack-name'), wake = h('div', 'wake', h('i'), h('span')), cmd = orders(), dusk = h('div', 'dusk', h('i'), T.danger.stages.map((s) => { const e = h('b'); e.style.left = `${(s.from / T.danger.full) * 100}%`; return e; })), word = h('div', 'dusk-word');
  side.append(cmd.row); low.append(h('div', 'trip-low', who, h('div', 'sack-side', care, trove, name, sack))); mid.append(wake);
  const rich = h('span', 'rich'), goal = h('div', 'lead-line'), compass = createCompass({ setClass }), scout = h('div', 'scout'), deep = h('div', 'deep', icon('hill'), h('span')), top = h('div', 'trip-top', h('div', 'dusk-top', word, rich), dusk, deep, goal, scout); side.append(top, compass.el);
  const screen = droneScreen(db, { setClass, setVar, when }), charge = h('i'), fly = h('div', 'order drone-order', h('span', 'order-icon', icon('drone'), charge), h('b', '', 'Drone'), h('kbd', '', 'R')); side.prepend(screen.el);
  // The one big foe that fights: its health, and below it how close it is to falling over.
  const bigHp = h('i'), bigWas = h('em'), bigPoise = h('i'), bigName = h('b'), bigSay = h('span'), bigBar = h('div', 'big-bar', h('div', 'big-name', bigName, bigSay), h('div', 'big-hp', bigWas, bigHp), h('div', 'big-poise', bigPoise)); side.append(bigBar); let lastHp = 1; cmd.row.prepend(fly); let flown = false; fly.dataset.key = 'KeyR';
  const M1 = T.staffOf[sim.mode.kit.staff]?.move, wait = h('i'), gift = M1 ? h('div', 'order gift-order', h('span', 'order-icon', icon(M1.id), wait), h('b', '', M1.name), h('kbd', '', 'V')) : null; if (gift) cmd.row.prepend(gift); // the staff's own move
  const quiet = tapped('KeyC', h('div', 'order quiet-order', h('span', 'order-icon', icon('eye'), h('i')), h('b', '', 'Sneak'), h('kbd', '', 'C'))); cmd.row.append(quiet);
  const mixer = tapped('KeyY', h('div', 'order quiet-order', h('span', 'order-icon', icon('flask'), h('i')), h('b', '', 'Mix'), h('kbd', '', 'Y'))); cmd.row.append(mixer); // lit when there is something to mix
  const drunk = h('div', 'drunk', icon('flask'), h('b'), h('i'));
  low.querySelector('.sack-side').prepend(drunk); const fight = createCombatHud({ db, sim, setClass, setVar, when, point }); low.append(fight.soul, fight.el); side.append(fight.spells); side.append(fight.box);
  const face = (species, form) => { const color = FUND_COLORS[baseCard(db, species).dominant], url = view.pictures.creature(species, color, form), box = h('span', 'portrait'); box.style.setProperty('--dom', color); if (url) { const i = h('img'); i.src = url; i.alt = ''; box.append(i); } return box; };

  const gem = (id) => { const url = view.pictures.treasure(id), box = h('span', 'portrait gem'); box.style.setProperty('--dom', db.treasures.treasure[id].color); if (url) { const i = h('img'); i.src = url; i.alt = ''; box.append(i); } return box; };
  const FEELS = { burning: 'On fire', toxic: 'Poisoned', frozen: 'Frozen', wet: 'Soaked: slow', oiled: 'Oily: slow' };
  /** In a few words, what a friend is going through and why: [tone, words, icon]. The worst comes first. */
  function doing(F, g, list, left) {
    if (g.out || !list.length) return ['', '']; const job = sim.mode.abilities.errand(g); if (job) return ['good', job.what === 'dig' ? 'Digs for food' : `${job.what === 'fetch' ? 'Fetches' : 'Brings you'} ${db.materials[job.id].name.toLowerCase()}`, job.what === 'dig' ? 'hill' : 'sack'];
    const on = Object.keys(FEELS).find((id) => list.some((u) => u.on?.[id] > 0)); if (on) return ['bad', FEELS[on], on];
    if (list.some((u) => u.stun > 0)) return ['bad', 'Dazed', 'stun'];
    const scared = list.find((u) => u.fear > 0); if (scared) return ['bad', `Scared by ${an(M.foe[scared.scare]?.name || 'howl')}`, 'fear'];
    const f = list.map((u) => u.target).find((t) => t && !t.dead), why = list.map((u) => u.why).filter((w) => w && F.time - w.at < 1.6 && M.foe[w.what]).sort((a, b) => b.sum - a.sum)[0], m = f ? F.matchOf(f.kind, F.typeOf(list[0])) : 0;
    if (why && (left < 0.45 || why.sum > list[0].max * 0.3)) return ['bad', `Hurt by ${an(M.foe[why.what].name)}`, 'worse'];
    if (f) return m > 0 ? ['good', `Good against ${an(f.def.name)}`, 'better'] : m < 0 ? ['weak', `Bad against ${an(f.def.name)}`, 'worse'] : ['', ''];
    return left < 0.4 ? ['bad', 'Badly hurt: find food', 'heal'] : ['', ''];
  }

  /** Is a heavy blow about to land on friends who have not been called back? The order that saves them lights up. */
  const heavyComing = (F) => F.order.id !== 'gather' && F.foes.some((f) => f.act?.phase === 'windup' && (f.def.big || f.act.def.heavy) && F.units.some((u) => !u.dead && inReach(f, f.act, u.pos, u.radius)));

  /** What was just tagged, until its marker has shown it. */
  let fresh = null;
  const tagged = (e) => {
    fresh = { kind: e.kind, pos: e.pos, until: performance.now() + 5000 };
    if (e.kind === 'nest') screen.stamp(e.species ? `Nest with ${an(db.species[e.species].name)}` : 'Nest', e.species ? face(e.species, null) : icon('nest'));
    else if (e.kind === 'chest') screen.stamp('A chest', icon('chest'));
    else if (e.kind === 'find') screen.stamp(db.materials[e.id].name, materialPicture(view.pictures, e.id));
    else screen.stamp(e.kind === 'foe' ? db.modes.foe[e.foe].name : e.kind === 'gate' ? 'An old gate' : 'The far ring', e.kind === 'foe' ? picture(e.foe) : icon(e.kind === 'gate' ? 'gate' : 'ring'));
  };
  /** How far it is. The marker of a thing just tagged pops up. */
  const metres = (e, pos, kind, p) => { if (!e) return; setText(e.lastChild, `${Math.round(Math.hypot(pos[0] - p[0], pos[2] - p[2]))} m`); if (fresh?.kind === kind && performance.now() < fresh.until && Math.hypot(pos[0] - fresh.pos[0], pos[2] - fresh.pos[2]) < 3) { fresh = null; e.prepend(h('i', 'ping')); e.classList.add('new'); } };

  const PIN = Object.fromEntries(db.lands.map.pins.map((q) => [q.id, q])); let townAt = null, lookAgain = 0;
  /** The closest town or ruin that is on the map, looked up now and then. */
  function townNear(mode, p) {
    if (performance.now() < lookAgain) return townAt; lookAgain = performance.now() + 700; const w = mode.world, S = w.size, i = Math.floor(p[0] / S), j = Math.floor(p[2] / S); let least = 420; townAt = null;
    for (const k of mode.map.seen) { const [a, b] = k.split(',').map(Number); if (Math.abs(a - i) > 7 || Math.abs(b - j) > 7) continue; const c = w.plan(a, b), d = c.town ? Math.hypot(c.at[0] - p[0], c.at[1] - p[2]) : 1e9; if (d < least) { least = d; townAt = c; } } return townAt;
  }

  return Object.assign((mode, { turn, slot }) => {
    const F = mode.field, p = sim.player.pos; fight.update(mode);
    // Friends: level, how full the next one is, how many there are, and how they are doing.
    when(who, mode.friends.groups.map((g) => `${g.animal} ${g.def.form} ${g.cards}`).join(), () => mode.friends.groups.map((g) => h('div', 'trip-friend', h('div', 'ring', face(g.species, g.def.form)), h('b', 'level'), h('span', 'many'), h('div', 'hp', h('i')), h('div', 'energy'), h('div', 'cards', mode.abilities.of(g).abilities.map(() => h('i'))), h('div', 'change', h('kbd', '', 'T'), 'Change'), h('div', 'doing'))));
    mode.friends.groups.forEach((g, i) => {
      const e = who.children[i], list = mode.friends.bodies(g), hp = list.reduce((n, u) => n + Math.max(0, u.hp), 0), all = list.length * (list[0]?.max || 1), top = !g.out && g.level >= T.levels.most;
      setVar(e, '--k', top ? '1' : (g.out ? g.wake / T.levels.wake : g.xp / foodFor(db, g.level)).toFixed(3)); setText(e.children[1], g.out ? '0' : String(g.level)); setText(e.children[2], g.out ? 'Out cold. Feed it' : list.length > 1 ? `×${list.length}` : ''); setClass(e, 'weak', !g.out && hp / (all || 1) < 0.4);
      if (e.dataset.level && Number(e.dataset.level) > (g.out ? 0 : g.level)) { e.classList.remove('drop'); void e.offsetWidth; e.classList.add('drop'); } e.dataset.level = g.out ? 0 : g.level; setVar(e, '--hp', (hp / (all || 1)).toFixed(3)); setClass(e, 'gone', g.out); setClass(e, 'top', top); setClass(e, 'can', !!g.hand); { const A = mode.abilities.of(g); [...e.querySelector('.cards').children].forEach((c, n) => setClass(c, 'on', n < A.learned)); }
      drawEnergy(e.querySelector('.energy'), energyOf(mode, g));
      const [tone, words, ic] = doing(F, g, list, all ? hp / all : 1); when(e.lastChild, `${tone} ${words}`, () => (words ? [ic ? icon(ic) : null, words] : [])); e.lastChild.dataset.tone = tone;
    });
    // The sack. A creature takes two places.
    const B = mode.bag;
    when(sack, `${B.slots}/${B.items.map((it) => it.id || it.species).join()}`, () => [...B.items.map((it, i) => slotOf(i, h('div', `sack-slot ${it.kind}`, it.kind === 'creature' ? face(it.species, null) : materialPicture(view.pictures, it.id), h('b')))), ...Array.from({ length: Math.max(0, free(T, B)) }, () => h('div', 'sack-slot empty'))]);
    B.items.forEach((it, i) => { const e = sack.children[i]; setText(e.lastChild, it.n > 1 ? String(it.n) : ''); setClass(e, 'selected', i === slot); setClass(e, 'keep', it.kind === 'creature' || !T.throwOf[it.id]); });
    const it = B.items[slot], def = it && T.throwOf[it.id];
    when(name, `${it ? it.id || it.species : ''}`, () => (it ? [def?.status ? badge(db, def.status, { size: 20 }) : null, h('b', '', it.kind === 'creature' ? db.species[it.species].name : db.materials[it.id].name), def ? h('span', '', h('kbd', '', 'Q'), def.does) : h('span', '', 'To bring home')] : [h('span', '', 'Your sack is empty')]));
    setVar(sack, '--wait', (mode.throwCd / T.throwing.every).toFixed(2));
    cmd.update(F, turn); setClass(cmd.row.querySelector('[data-key=Digit1]'), 'now', heavyComing(F));
    const W = mode.brews; setClass(mixer, 'can', db.recipes.brews.some((b) => !W.whyNot(b.id))); setClass(drunk, 'on', !!W.drunk); if (W.drunk) { setText(drunk.children[1], `${W.drunk.name}${W.blows ? ` ×${W.blows}` : ''}`); setVar(drunk, '--k', (W.left / W.drunk.seconds).toFixed(3)); setVar(drunk, '--c', W.drunk.color); }
    // What the trip is for, what was found for it, and how much more everything holds by now.
    const H = mode.hunt, lead = H.lead, more = H.more(); when(rich, String(more), () => (more ? [`+${more}`, materialPicture(view.pictures, 'heartstone')] : [])); rich.title = 'More heartstones in every nest, chest and star';
    when(goal, lead ? `${lead.id} ${lead.count} ${lead.done}` : '', () => (lead ? [icon(lead.done ? 'check' : lead.icon), h('span', '', h('b', '', lead.name), lead.done ? 'Done. Now get home' : lead.n > 1 ? `${lead.count} of ${lead.n}` : lead.at ? 'Follow the golden sign' : null)] : [])); setClass(goal, 'done', !!lead?.done);
    when(trove, H.trove.join(), () => H.trove.map(gem));
    // How dark it has got.
    setVar(dusk, '--k', mode.gloom().toFixed(3)); setText(word, T.danger.stages[mode.stage].name); top.dataset.stage = mode.stage;
    const here = mode.tierHere(); setText(deep.lastChild, mode.haven ? 'In town: safe' : mode.unnoticed < 1 ? 'Unnoticed: danger grows slowly' : here.from ? `${here.name}: danger grows faster` : 'Near the gate'); deep.dataset.tier = mode.haven ? 'haven' : here.id;
    setClass(wake, 'on', !!mode.waking); if (mode.waking) { const w = mode.waking, k = w.t / T.ring.seconds; setVar(wake, '--k', k.toFixed(3)); setText(wake.lastChild, w.away ? 'Too far away: it falls asleep again' : w.by ? `Held by a ${w.by.def.name}. Drive it off!` : w.foes ? `${w.foes} on it, slowing it down` : `The way home wakes: ${Math.floor(k * 100)}%`); wake.dataset.how = w.by || w.away ? 'held' : w.foes ? 'slow' : ''; }

    // The drone: how far it has charged, and a word about it when nothing is marked.
    const drone = mode.drone; screen.update(drone); flown ||= drone.flying;
    const big = sim.mode.big?.(); setClass(bigBar, 'on', !!big); if (document.body.dataset.big !== (big ? 'on' : 'off')) document.body.dataset.big = big ? 'on' : 'off'; if (big) { const k = Math.max(0, big.hp / big.max); lastHp = k > lastHp ? k : lastHp + (k - lastHp) * 0.03; setText(bigName, big.def.name); setText(bigSay, big.down > 0 ? 'It is down. Everybody at it!' : big.act?.phase === 'rest' ? 'Open!' : 'On guard'); setVar(bigHp, '--k', k.toFixed(4)); setVar(bigWas, '--k', lastHp.toFixed(4)); setVar(bigPoise, '--k', (big.down > 0 ? big.down / big.def.fall : (big.poise || 0) / (big.poiseMax || 1)).toFixed(3)); setClass(bigBar, 'down', big.down > 0); setClass(bigBar, 'open', big.down > 0 || big.act?.phase === 'rest'); setClass(bigBar, 'wild', big.stage === 2); } else lastHp = 1;
    const G = sim.player.gift; if (gift && G) { setVar(gift, '--k', (G.left ? 0 : Math.max(0, G.wait) / M1.every).toFixed(3)); setClass(gift, 'waits', !G.left); setClass(gift, 'on', !!sim.player.gliding || sim.player.dash?.kind === 'rush'); }
    { const Q = mode.sneak, on = Q.quiet() || sim.player.sneak; setClass(quiet, 'on', !!on); setClass(quiet, 'seen', !!on && !Q.unseen); setText(quiet.children[1], !on ? 'Sneak' : Q.hidden > 0 ? 'Hidden' : Q.unseen ? 'Nobody sees you' : 'They see you'); }
    setVar(fly, '--k', (drone.wait / drone.waits).toFixed(3)); setClass(fly, 'waits', drone.wait > 0);
    const lost = mode.sites.some((s) => !s.nest.dead) && !mode.sites.some((s) => !s.nest.dead && s.known), tip = drone.flying ? '' : lost ? (drone.wait > 0 ? 'charging' : 'lost') : mode.kit.first && !flown ? 'first' : ''; setClass(fly, 'call', !!tip && tip !== 'charging');
    when(scout, tip, () => (tip === 'charging' ? 'No nest marked. The drone is charging' : tip ? [h('kbd', '', 'R'), tip === 'lost' ? 'No nest marked. Send up the drone' : 'Send up the drone to look ahead'] : null));

    // Out there: the nests the player knows and who they hold, freed creatures, what was tagged, the ways home.
    const far = (pos) => Math.hypot(pos[0] - p[0], pos[2] - p[2]);
    for (const s of mode.sites) {
      const c = s.captive;
      if (!s.nest.dead) { if (s.known && (drone.flying || far(s.nest.pos) > 13)) metres(point(`n${s.nest.id}`, [s.nest.pos[0], 4, s.nest.pos[2]], () => h('div', 'far', c ? face(c.speciesId, null) : icon('nest'), h('span'))), s.nest.pos, 'nest', p); }
      else if (c?.captive === 'free' && far(c.pos) > 8) metres(point(`c${c.id}`, [c.pos[0], 2.4, c.pos[2]], () => h('div', 'far kind', face(c.speciesId, null), h('span')), true), c.pos, '', p);
    }
    for (const f of mode.field.foes) if (f.tagged && far(f.pos) > 7) metres(point(`t${f.id}`, [f.pos[0], f.size + 1.3, f.pos[2]], () => h('div', 'far', picture(f.kind), h('span')), true), f.pos, 'foe', p);
    for (const f of mode.field.finds) if (f.tagged && !f.taken && far(f.pos) > 4) metres(point(`g${f.seed}`, [f.pos[0], 2, f.pos[2]], () => h('div', 'far thing', materialPicture(view.pictures, f.id), h('span')), true), f.pos, 'find', p);
    const gate = mode.wilds.home(), ring = [T.ring.at[0], 0, T.ring.at[1]];
    if (sim.wild.leftGate && far(gate) > 9) metres(point('gate', [gate[0], 4, gate[2]], () => h('div', 'far home', icon('home'), h('span'))), gate, '', p);
    if (mode.ringOpen && drone.ringKnown && far(ring) > 9) metres(point('ring', [ring[0], 3, ring[2]], () => h('div', 'far home', icon('ring'), h('span'))), ring, 'ring', p);
    for (const g of mode.wilds.gates) if (g.known && !g.awake && far(g.pos) > 9) metres(point(`o${g.key}`, [g.pos[0], 5, g.pos[2]], () => h('div', 'far thing', icon('gate'), h('span'))), g.pos, 'gate', p);
    for (const f of mode.field.foes) if (f.def.big && f.asleep && far(f.pos) > 16 && far(f.pos) < 95) metres(point(`b${f.id}`, [f.pos[0], f.size + 1.5, f.pos[2]], () => h('div', 'far big', icon('fear'), h('span')), true), f.pos, '', p);
    for (const q of mode.map.pins) { const def = PIN[q.kind] || PIN.go, id = `${q.kind}${q.at}`; if (far([q.at[0], 0, q.at[1]]) < 3) continue; const e = point(`p${id}`, [q.at[0], 3.4, q.at[1]], () => { const el = h('div', 'far pinned', icon(def.icon), h('span')); el.style.color = def.color; return el; }); metres(e, [q.at[0], 0, q.at[1]], '', p); }
    // The others of a party: their name, how they are, and how far off they are.
    const mates = mode.party ? [...mode.party.mates.values()].filter((m) => m.active) : [];
    for (const m of mates) { const d = far(m.pos), e = point(`m${m.id}`, [m.pos[0], m.pos[1] + 2.25, m.pos[2]], () => { const el = h('div', 'far mate-tag', h('b', '', m.name), h('i'), h('span')); el.style.setProperty('--c', m.color); return el; }, d > 30); if (e) { setVar(e, '--k', Math.max(0, m.hp / (m.max || 1)).toFixed(3)); setText(e.lastChild, d > 30 ? `${Math.round(d)} m` : ''); } }
    const star = H.star && !(H.star.falls > 0) ? H.star : null, goalAt = lead?.at && !lead.done && !(lead.treasure && H.trove.includes(lead.treasure)) ? [lead.at[0], 0, lead.at[1]] : null, sensed = H.sensed();
    if (star && far(star.pos) > 6) metres(point('star', [star.pos[0], 4, star.pos[2]], () => h('div', 'far fallen', icon('star'), h('span'))), star.pos, '', p);
    if (goalAt && far(goalAt) > 14) metres(point('lead', [goalAt[0], 4.4, goalAt[2]], () => h('div', 'far lead', icon(lead.icon), h('span'))), goalAt, '', p);
    for (const c of H.chests) if (c.known && !c.open && far(c.pos) > 6 && far(c.pos) < 320) metres(point(`h${c.id}`, [c.pos[0], 2.2, c.pos[2]], () => h('div', 'far thing', icon('chest'), h('span')), true), c.pos, 'chest', p);
    if (H.opening) { const c = H.opening, e = point('opening', [c.pos[0], 2.5, c.pos[2]], () => h('div', 'do opening', h('i'), h('span', '', 'Stay with it'))); if (e) setVar(e, '--k', c.t.toFixed(2)); }
    // The same on the compass, where what lies behind can be found too.
    const eyes = drone.eyes(), sure = [...mode.map.pins.map((q) => ({ id: `p${q.kind}${q.at}`, what: 'pin', pos: q.at, icon: (PIN[q.kind] || PIN.go).icon, color: (PIN[q.kind] || PIN.go).color, near: 3 }))], flat = (pos) => [pos[0], pos[2]];
    for (const m of mates) sure.push({ id: `m${m.id}`, what: 'mate', pos: flat(m.pos), icon: 'robot', color: m.color, near: 12 });
    if (goalAt) sure.push({ id: 'lead', what: 'lead', pos: flat(goalAt), icon: lead.icon, color: '#ffcf5a', near: 14 }); if (star) sure.push({ id: 'star', what: 'star', pos: flat(star.pos), icon: 'star', color: '#c4dcff', near: 5 }); if (sensed && sensed.key !== lead?.key) sure.push({ id: 'sensed', what: 'lead', pos: sensed.at, icon: 'treasure', color: '#a8e0ff', near: 10 });
    if (sim.wild.leftGate) sure.push({ id: 'home', what: 'home', pos: flat(gate), icon: 'home', color: '#ffe2a0' }); if (mode.ringOpen && drone.ringKnown) sure.push({ id: 'ring', what: 'home', pos: flat(ring), icon: 'ring', color: '#ffe2a0' });
    for (const s of mode.sites.filter((s) => s.known && !s.nest.dead && far(s.nest.pos) < 220).sort((a, b) => far(a.nest.pos) - far(b.nest.pos)).slice(0, 3)) sure.push({ id: `n${s.nest.id}`, what: 'nest', pos: flat(s.nest.pos), icon: 'nest', color: '#ff8a76', near: 13 });
    for (const g of mode.wilds.gates) if (g.known && !g.awake) sure.push({ id: `o${g.key}`, what: 'gate', pos: flat(g.pos), icon: 'gate', color: '#c8d4dc' });
    const town = townNear(mode, p); if (town) sure.push({ id: `t${town.key}`, what: 'town', pos: town.at, icon: 'town', color: '#f4e6c4', near: 24 });
    compass.update(eyes.pos, eyes.yaw, sure);
    // A throw that would hit our own turns its ring red, and says who above the sack, where it covers nothing.
    const land = sim.player.aiming ? sim.throwLanding(1) : null, c = land && mode.caught(slot, land); mode.careless = !!c;
    const hits = c ? [...new Map(c.units.map((u) => [u.group?.animal, u.group])).values()].filter(Boolean) : [];
    when(care, c ? `${c.me} ${hits.map((g) => `${g.animal}${g.def.form}`).join()}` : '', () => (c ? [icon('worse'), h('span', '', 'This hits'), ...hits.map((g) => face(g.species, g.def.form)), c.me ? h('b', '', hits.length ? 'and you' : 'you') : null] : [])); setClass(care, 'on', !!c);
    const near = drone.flying ? null : mode.near(), far1 = drone.flying ? null : mode.abilities.pointed();
    if (far1 && far1 !== near?.find && far(far1.pos) > 3) { const e = point(`f${far1.seed}`, [far1.pos[0], 3.1, far1.pos[2]], () => tapped('Digit2', h('div', 'do', h('kbd', '', '2'), h('span')))); if (e) setText(e.lastChild, `Get it: ${db.materials[far1.id].name.toLowerCase()}`); }
    if (near && !((near.ring && !mode.ringOpen) || ((near.ring || near.gate) && mode.waking))) {
      const [id, at, what, room] = near.creature ? [`e${near.creature.id}`, near.creature.pos, near.creature.card.name, free(T, B) >= T.sack.creature] : near.chest ? [`k${near.chest.id}`, near.chest.pos, near.chest.kind === 'star' ? 'Break the star open' : near.chest.holds.treasure ? 'Open the golden chest' : 'Open the chest', true] : near.find ? [`f${near.find.seed}`, near.find.pos, `${T.forage[near.find.id] ? 'Eat: ' : ''}${db.materials[near.find.id].name}${near.find.n > 1 ? ` ×${near.find.n}` : ''}${T.forage[near.find.id] && sim.player.rt.hp < sim.player.rt.maxHp ? `, +${mode.eating() * near.find.n} health` : ''}`, true] : near.nest ? [`n${near.nest.id}`, near.nest.nest.pos, near.nest.captive?.captive === 'held' ? `Free the ${near.nest.captive.card.name} quietly` : 'Take a heartstone quietly', true] : near.gate ? [`w${near.gate.key}`, near.gate.pos, 'Wake the gate', true] : ['w', ring, 'Wake the ring', true];
      const e = point(id, [at[0], at[1] + 1.7, at[2]], () => tapped('KeyE', h('div', 'do', h('kbd', '', 'E'), h('span')))); if (e) setText(e.lastChild, room ? what : `${what}: needs ${T.sack.creature} free places`);
    }
  }, { tagged });
}

/** Words for the things that happen on a trip. */
export function tripWords(e, db, say, sim) {
  if (e.what === 'stage') say(e.line ? `${e.name}. ${e.line}` : e.name, 4);
  else if (e.what === 'mateJoined') say(`${e.name} is with you`, 2.4);
  else if (e.what === 'mateLeft') say(`${e.name} is not out here any more`, 2.8);
  else if (e.what === 'treasure') say(`${e.name}. ${e.does}. Now get it home`, 5);
  else if (e.what === 'leadStep') say(`${e.count} of ${e.n}`, 1.6);
  else if (e.what === 'leadDone') { if (e.reward) say('Done. Your reward waits at home', 3.4); }
  else if (e.what === 'star') say('A star falls!', 2.4);
  else if (e.what === 'starDown') say('It came down close by. They saw it as well', 3.2);
  else if (e.what === 'starGone') say('The star has gone out', 2);
  else if (e.what === 'chestHeard') say('Somebody heard that', 1.6);
  else if (e.what === 'trainingUp') say('Up again', 1.2);
  else if (e.what === 'spellNot') say(`Not enough mana: ${e.less.join(' and ')} is missing`, 1.5);
  else if (e.what === 'altReady') say('Charged. Press Shift', 1.8);
  else if (e.what === 'combatNot') say('Combat mode is not ready. Strike, heal, and use what you both can do', 2);
  else if (e.what === 'spiritFull') say('Combat mode is ready: B', 2);
  else if (e.what === 'combat' && e.spent) say('Your fighting spirit is used up', 1.6);
  else if (e.what === 'hurlNot') say('Nothing caught yet. Hold it down to draw mana in', 1.4);
  else if (e.what === 'altNot') say(e.why === 'path' ? 'Nothing yet. A path at level 2 gives Shift something to do' : e.why === 'cool' ? 'Not yet, it has to gather' : sim.mode?.combat?.type === 'movement' ? 'Not charged yet. Move through them' : 'Not charged yet. Hits charge it', 1.4);
  else if (e.what === 'guardBroken') say('Your guard is broken', 1.4);
  else if (e.what === 'again') say('The spare core lights up. You get up again', 3);
  else if (['opening', 'chestOpen', 'starTaken'].includes(e.what)) return true;
  else if (e.what === 'lookout') say(e.nests ? `You see far from here. ${e.nests} ${e.nests > 1 ? 'nests' : 'nest'} in sight` : 'You see far from here', 3);
  else if (e.what === 'bigFight') say(`${e.name}. “To me” before it strikes, “Get it” when it is open`, 5);
  else if (e.what === 'bigLeft') say('It goes back to its place', 2);
  else if (e.what === 'enraged') say(`${e.name} is furious`, 2);
  else if (e.what === 'bigFelled') say(`${e.name} is beaten. Its hoard is yours`, 3.6);
  else if (e.what === 'woke' && !e.big) say('That was no chest', 1.8);
  else if (e.what === 'freed') say(`${e.name} is free`, 2.2);
  else if (e.what === 'outCold') say(`${e.name} is out cold. Food wakes it`, 2.6);
  else if (e.what === 'learned') say(`${e.name} learned ${e.ability}. ${e.line}`, 4.6);
  else if (e.what === 'nobody') say('Nobody close enough', 1);
  else if (e.what === 'choose') say(`${e.name} can change. Press T`, 3);
  else if (e.what === 'evolved') say(e.same ? `${e.name}, stronger than before` : e.twist ? `${e.name}. ${e.twist.name}: ${e.twist.text.charAt(0).toLowerCase()}${e.twist.text.slice(1)}` : e.name, e.twist ? 4 : 2.2);
  else if (e.what === 'page') say(e.staff ? `A page: the last step of the ${db.builds.kind[e.staff].name.toLowerCase()}. The workbench can make it` : `A page: how to make ${e.name.toLowerCase()}. Press Y to mix`, 3.6);
  else if (e.what === 'mixed') say(e.name, 1.6);
  else if (e.what === 'wornOff') say(`The ${e.name.toLowerCase()} has worn off`, 1.6);
  else if (e.what === 'bounced') say(e.left ? `It bounces off. ${e.left} more` : 'It bounces off. That was the last', 1.4);
  else if (e.what === 'plainCards') say(`${e.name} catches its breath`, 2);
  else if (e.what === 'awake') say(`${e.name} is back on its feet`, 2);
  else if (e.what === 'stolen') say(e.got === 'creature' ? `The ${e.name} is free. Quick, before they notice` : 'A heartstone. Quick, before they notice', 2.6);
  else if (e.what === 'emptied') say('Nothing left in it. The nest goes out', 2.4);
  else if (e.what === 'place') say(`${e.name}. Your friend learns from every new place`, 2.8);
  else if (e.what === 'raid' && e.lost) say('They are looking for you. They have not seen you', 2.8);
  else if (e.what === 'foraged' || e.what === 'sent') return true;
  else if (e.what === 'stirred') say('The nest wakes up!', 2);
  else if (e.what === 'ability' && e.id === 'thief') say('It brings you something from the nest', 2);
  else if (e.what === 'rescued') say(`${e.name} hops into the sack`, 1.8);
  else if (e.what === 'noRoom') say(e.needs > 1 ? `${e.name} needs ${e.needs} free places. Throw something, or drop it with X` : 'The sack is full', 2.2);
  else if (e.what === 'droneBack' && e.why === 'hit') say('Something hit you', 1.6);
  else if (e.what === 'rested') say('Everyone is rested and hits harder for a while', 2.6);
  else if (e.what === 'restOver') say('The rest has worn off', 1.8);
  else if (e.what === 'coldRing') say('The stones are cold', 1.6);
  else if (e.what === 'oldGate') say('An old gate. It could be woken', 2.6);
  else if (e.what === 'deeper') say(`${e.name}. Tougher foes, better finds`, 3);
  else if (e.what === 'haven') say(`${e.name}. You are safe here`, 3);
  else if (e.what === 'shaken') say('They lost your trail', 1.8);
  else if (e.what === 'waking') say('It wakes. They heard it, and come to stop it', 3);
  else if (e.what === 'wakingLost') say('It fell asleep again', 2);
  else if (e.what === 'wayOpen') say('The way home is open. Step in when you like', 3.4);
  else return false;
  return true;
}
