// What is on screen during a trip: the friends with their levels, the sack, how much the wild has
// noticed, and markers for nests and ways home. modeHud.js calls it and gives it the shared pieces.

import { FUND_COLORS } from '../core/vec.js';
import { foodFor } from '../core/trip/friends.js';
import { free } from '../core/trip/bag.js';
import { icon, badge } from './icons.js';
import { h, setText, materialPicture, baseCard } from './parts.js';

export function tripLayout({ db, sim, view, low, mid, side, orders, setClass, setVar, when, point }) {
  const T = db.trip, who = h('div', 'trip-friends'), sack = h('div', 'trip-sack'), name = h('div', 'sack-name'), wake = h('div', 'wake', h('i'), h('span', '', 'The ring is waking')), cmd = orders(), dusk = h('div', 'dusk', h('i'), T.danger.stages.map((s) => { const e = h('b'); e.style.left = `${(s.from / T.danger.full) * 100}%`; return e; })), word = h('div', 'dusk-word');
  side.append(cmd.row); low.append(h('div', 'trip-low', who, h('div', 'sack-side', name, sack))); mid.append(wake);
  const top = h('div', 'trip-top', word, dusk); side.append(top);
  const face = (species, form) => { const color = FUND_COLORS[baseCard(db, species).dominant], url = view.pictures.creature(species, color, form), box = h('span', 'portrait'); box.style.setProperty('--dom', color); if (url) { const i = h('img'); i.src = url; i.alt = ''; box.append(i); } return box; };

  return (mode, { turn, slot }) => {
    const F = mode.field, p = sim.player.pos;
    // Friends: level, how full the next one is, how many there are, and how they are doing.
    when(who, mode.friends.groups.map((g) => `${g.animal}`).join(), () => mode.friends.groups.map((g) => h('div', 'trip-friend', h('div', 'ring', face(g.species, g.def.form)), h('b', 'level'), h('span', 'many'), h('div', 'hp', h('i')))));
    mode.friends.groups.forEach((g, i) => {
      const e = who.children[i], list = mode.friends.bodies(g), hp = list.reduce((n, u) => n + Math.max(0, u.hp), 0), all = list.length * (list[0]?.max || 1), top = !g.out && g.level >= T.levels.most;
      setVar(e, '--k', top ? '1' : (g.out ? g.wake / T.levels.wake : g.xp / foodFor(db, g.level)).toFixed(3)); setText(e.children[1], g.out ? '0' : String(g.level)); setText(e.children[2], g.out ? 'Out cold. Feed it' : list.length > 1 ? `×${list.length}` : ''); setClass(e, 'weak', !g.out && hp / (all || 1) < 0.4);
      if (e.dataset.level && Number(e.dataset.level) > (g.out ? 0 : g.level)) { e.classList.remove('drop'); void e.offsetWidth; e.classList.add('drop'); } e.dataset.level = g.out ? 0 : g.level; setVar(e, '--hp', (hp / (all || 1)).toFixed(3)); setClass(e, 'gone', g.out); setClass(e, 'top', top);
    });
    // The sack. A creature takes two places.
    const B = mode.bag;
    when(sack, `${B.slots}/${B.items.map((it) => it.id || it.species).join()}`, () => [...B.items.map((it) => h('div', `sack-slot ${it.kind}`, it.kind === 'creature' ? face(it.species, null) : materialPicture(view.pictures, it.id), h('b'))), ...Array.from({ length: Math.max(0, free(T, B)) }, () => h('div', 'sack-slot empty'))]);
    B.items.forEach((it, i) => { const e = sack.children[i]; setText(e.lastChild, it.n > 1 ? String(it.n) : ''); setClass(e, 'selected', i === slot); setClass(e, 'keep', it.kind === 'creature' || !T.throwOf[it.id]); });
    const it = B.items[slot], def = it && T.throwOf[it.id];
    when(name, `${it ? it.id || it.species : ''}`, () => (it ? [def?.status ? badge(db, def.status, { size: 20 }) : null, h('b', '', it.kind === 'creature' ? db.species[it.species].name : db.materials[it.id].name), def ? h('span', '', h('kbd', '', 'Q'), def.does) : h('span', '', 'To bring home')] : [h('span', '', 'Your sack is empty')]));
    setVar(sack, '--wait', (mode.throwCd / T.throwing.every).toFixed(2));
    cmd.update(F, turn);
    // How dark it has got.
    setVar(dusk, '--k', mode.gloom().toFixed(3)); setText(word, T.danger.stages[mode.stage].name); top.dataset.stage = mode.stage;
    setClass(wake, 'on', !!mode.waking); if (mode.waking) setVar(wake, '--k', (mode.waking.t / T.ring.seconds).toFixed(3));

    // Out there: nests and who they hold, freed creatures, the ways home.
    const far = (pos) => Math.hypot(pos[0] - p[0], pos[2] - p[2]), metres = (e, pos) => { if (e) setText(e.lastChild, `${Math.round(far(pos))} m`); };
    for (const s of mode.sites) {
      const c = s.captive;
      if (!s.nest.dead) { if (far(s.nest.pos) > 13) metres(point(`n${s.nest.id}`, [s.nest.pos[0], 4, s.nest.pos[2]], () => h('div', 'far', c ? face(c.speciesId, null) : icon('nest'), h('span')), true), s.nest.pos); }
      else if (c?.captive === 'free' && far(c.pos) > 8) metres(point(`c${c.id}`, [c.pos[0], 2.4, c.pos[2]], () => h('div', 'far kind', face(c.speciesId, null), h('span')), true), c.pos);
    }
    const gate = db.world.gate, ring = [T.ring.at[0], 0, T.ring.at[1]];
    if (sim.wild.leftGate && far(gate) > 9) metres(point('gate', [gate[0], 4, gate[2]], () => h('div', 'far home', icon('home'), h('span')), true), gate);
    if (mode.ringOpen && far(ring) > 9) metres(point('ring', [ring[0], 3, ring[2]], () => h('div', 'far home', icon('ring'), h('span')), true), ring);
    const near = mode.near();
    if (near && !(near.ring && (!mode.ringOpen || mode.waking))) {
      const [id, at, what, room] = near.creature ? [`e${near.creature.id}`, near.creature.pos, near.creature.card.name, free(T, B) >= T.sack.creature] : near.find ? [`f${near.find.seed}`, near.find.pos, `${db.materials[near.find.id].name}${near.find.n > 1 ? ` ×${near.find.n}` : ''}`, true] : ['w', ring, 'Wake the ring', true];
      const e = point(id, [at[0], at[1] + 1.7, at[2]], () => h('div', 'do', h('kbd', '', 'E'), h('span'))); if (e) setText(e.lastChild, room ? what : `${what}: needs ${T.sack.creature} free places`);
    }
  };
}

/** Words for the things that happen on a trip. */
export function tripWords(e, db, say) {
  if (e.what === 'stage') say(e.name, 2.6);
  else if (e.what === 'freed') say(`${e.name} is free`, 2.2);
  else if (e.what === 'outCold') say(`${e.name} is out cold. Food wakes it`, 2.6);
  else if (e.what === 'awake') say(`${e.name} is back on its feet`, 2);
  else if (e.what === 'rescued') say(`${e.name} hops into the sack`, 1.8);
  else if (e.what === 'noRoom') say(e.needs > 1 ? `${e.name} needs ${e.needs} free places. Throw something, or drop it with X` : 'The sack is full', 2.2);
  else if (e.what === 'coldRing') say('The stones are cold', 1.6);
  else if (e.what === 'waking') say('Hold on. They heard it', 2.4);
  else return false;
  return true;
}
