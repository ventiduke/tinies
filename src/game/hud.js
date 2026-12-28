// What is drawn over the game: the hand (ui/hand.js), the aim, the creature being looked at, the
// player's health, tags over creatures and floating text. It reads the state and never changes it.

import { activeStatuses } from '../core/combat.js';
import { FUND_COLORS } from '../core/vec.js';
import { cardElement } from '../ui/card.js';
import { createHand } from '../ui/hand.js';
import { h, setText, drawEnergy } from '../ui/parts.js';
import { energyOf } from './trip/energy.js';
import { icon, badge, hasIcon } from '../ui/icons.js';
import { createHurtView } from '../ui/hurtView.js';

const DRIVE_LABEL = { attack: 'attacking', anchor: 'returning', attract: 'drawn', repel: 'fleeing', idle: '' };
const HELP = {
  run: [['1 2 3', 'throw (hold to aim)'], ['F or click', 'throw the chosen one'], ['Wheel', 'choose'], ['X', 'swap it for the next'], ['Q', 'whistle everyone back'], ['T', 'feed the sack'], ['V or right-click', 'attack'], ['G', 'eat it'], ['E', 'pick up'], ['R', 'net'], ['L', 'lantern'], ['Shift', 'sprint'], ['J', 'journal'], ['C', 'full card'], ['H', 'hide this']],
  home: [['WASD', 'walk'], ['E', 'use'], ['T', 'pet'], ['Shift', 'sprint'], ['J', 'journal'], ['H', 'hide this']],
};
const readFlag = (key) => { try { return localStorage.getItem(key) === '1'; } catch { return false; } };

/** A row of status badges that is only rebuilt when the statuses change; the rings fill every frame. */
function statusRow(db, size) {
  const el = h('div', 'marks'), rings = new Map();
  let shown = '';
  return {
    el,
    update(rt) {
      const list = activeStatuses(rt).map((s) => [s.id, s.innate ? null : s.strength]).concat(Object.keys(rt.buffs).filter(hasIcon).map((id) => [id, null]));
      if (rt.stun > 0) list.push(['stun', null]);
      const key = list.map(([id, k]) => id + (k == null ? '' : '*')).join();
      if (key !== shown) { shown = key; rings.clear(); el.replaceChildren(...list.map(([id, k]) => { const b = badge(db, id, { size, fill: k }); rings.set(id, b); return b; })); }
      for (const [id, k] of list) if (k != null) { rings.get(id).style.setProperty('--k', k.toFixed(2)); rings.get(id).classList.toggle('ripe', k > 0.8); }
    },
  };
}

export function createHud(root, tagLayer, db, sim, { portrait = () => null } = {}) {
  const byId = (tag, id, ...kids) => { const e = h(tag, '', ...kids); e.id = id; return e; };
  const chargeFill = h('i');
  const reticle = byId('div', 'reticle'), charge = byId('div', 'charge', chargeFill);
  const cards = createHand(db, sim, portrait);
  const hurt = createHurtView(root, sim), hpWas = h('em'), hpFill = h('i'), hpText = h('span'), mine = statusRow(db, 24), nature = byId('div', 'player-nature');
  const statusLine = byId('div', 'status-line', nature, mine.el, h('div', 'life', icon('heal'), h('div', 'bar', hpWas, hpFill), hpText));
  // The creature under the reticle, at the top.
  const foeName = h('b'), foeKind = h('span'), foeHp = h('i'), foeShield = h('em'), foeMarks = statusRow(db, 30), foeWeak = h('div', 'foe-weak');
  const foe = byId('div', 'target-card', h('div', 'foe-head', foeName, foeKind), h('div', 'foe-bar', foeHp, foeShield), foeMarks.el, foeWeak);
  const fullCard = byId('div', 'held-card'); fullCard.classList.add('off');
  const toast = byId('div', 'toast'), place = byId('div', 'place'), prompt = byId('div', 'prompt'), help = byId('div', 'help');
  const clickToPlay = byId('div', 'click-to-play', 'Click to look around with the mouse, or use the arrow keys');
  root.append(place, foe, prompt, reticle, charge, cards.trouble, cards.root, cards.out, statusLine, fullCard, toast, clickToPlay, help);

  const tags = new Map(), floaters = [];
  let helpShown = null, helpOff = readFlag('tinies.help'), showDrives = false, shownFoe = '', shownFull = '', toastTimer = 0;

  const named = {}; // when each reaction was last named: a chain of them says it once
  function floater(pos, text, color, big = false, mark = null, more = {}) {
    const el = h('div', `floater${big ? ' big' : ''}${more.look ? ` ${more.look}` : ''}`, ...(mark ? [icon(mark)] : []), text);
    el.style.color = color;
    tagLayer.append(el);
    floaters.push({ el, pos: pos.slice(), age: 0, ttl: big ? 1.7 : 0.9, ...more });
  }
  const over = (pos, up) => [pos[0], pos[1] + up, pos[2]];
  const nameOf = (id) => db.effects[id].name;

  const api = {
    toggleHeldCard() { fullCard.classList.toggle('off'); shownFull = ''; },
    toggleHelp() { helpOff = !helpOff; helpShown = null; try { localStorage.setItem('tinies.help', helpOff ? '1' : '0'); } catch { /* ignore */ } },
    /** The number of a hit, adding up while it goes on. `mark` is a small icon in front of it. */
    number(id, pos, amount, { color = '#ffffff', big = false, mark = null, look = '', aside = null, plus = '' } = {}) {
      const last = floaters.find((f) => f.sum != null && f.id === id && f.age < 0.7 && f.mark === mark);
      if (last) { last.sum += amount; last.age = Math.min(last.age, 0.12); last.el.lastChild.textContent = plus + Math.round(last.sum); last.el.classList.toggle('big', big || last.sum >= 60); return; }
      if (amount >= 0.5) floater(over(pos, 0.35), plus + Math.round(amount), color, big, mark, { id, sum: amount, mark, look, aside: aside ?? (id % 2 ? 34 : -34) });
    },
    /** The player was hurt: { share, from, slow } as in the event of core/modes/field.js. */
    hurt(e) { hurt.hit(e); if (!e.slow) { statusLine.classList.remove('struck'); void statusLine.offsetWidth; statusLine.classList.add('struck'); } },
    /** A word over somebody that floats away. */
    word(pos, text, color = '#ffffff') { floater(over(pos, 0.5), text, color, true); },
    setShowDrives(on) { showDrives = on; },
    toast(text, seconds = 1.6) { setText(toast, text); toast.classList.add('on'); toastTimer = seconds; },

    /** Turn sim events into words. */
    onEvent(e) {
      if (e.type === 'hit') {
        if (!e.evaded && e.damage + e.absorbed >= 0.5) {
          // One number for each target. Blows close together add up in it, instead of piling up on the creature.
          const more = e.damage + e.absorbed, last = floaters.find((f) => f.sum != null && f.id === e.targetId && f.age < 0.7);
          const mine = sim.byId?.(e.targetId)?.faction === 'player'; if (mine && more < 6) return;
          if (last) { last.sum += more; last.age = Math.min(last.age, 0.1); setText(last.el, String(Math.round(last.sum))); last.el.classList.toggle('big', last.sum >= 25); if (db.reactions.some((r) => r.name === e.label)) last.el.style.color = '#ffc04d'; }
          else floater(over(e.pos, 0.2), `${Math.round(more)}`, db.reactions.some((r) => r.name === e.label) ? '#ffc04d' : mine ? '#ff9a86' : e.absorbed > e.damage ? '#c3cbd8' : e.mult >= 1.1 ? '#ffe98a' : '#ffffff', more >= 25, null, { id: e.targetId, sum: more, aside: 46 });
        }
      } else if (e.type === 'reaction') { if (sim.time - (named[e.id] ?? -9) > 1.2) floater(over(e.pos, 2.1), nameOf(e.id), db.effects[e.id].color, true, e.id); named[e.id] = sim.time; named.any = sim.time; }
      else if (e.type === 'move' && e.phase === 'broken') floater(over(e.pos, 1), 'interrupted', '#c3cbd8');
      else if (e.type === 'crash') { if (e.dazed) floater(over(e.pos, 1.2), 'Dazed', '#ffffff', false, 'stun'); }
      else if (e.type === 'whiff') floater(over(e.pos, 0.5), 'miss', '#c3cbd8');
      else if (e.type === 'status' && e.froze) floater(e.pos, 'Frozen solid', '#c8f4ff', true, 'frozen');
      else if (e.type === 'payoff') { if (!(sim.time - named.any < 0.6)) floater(over(e.pos, 0.6), nameOf(e.id), '#ffe98a', false, e.id); }
      else if (e.type === 'recall') { if (e.count) api.toast('You whistle. They come running.', 1.2); }
      else if (e.type === 'sack') {
        if (e.kind === 'reaction') api.toast(`${nameOf(e.id)} in the sack!${e.lost.length ? ` Lost ${e.lost.join(', ')}.` : ''}`, 2.4);
        else if (e.kind === 'escape') api.toast(e.reason === 'fear' ? `${e.name} fled the sack, scared of ${e.from}` : e.reason === 'no room' ? `No room: a new ${e.name} tumbled out` : `${e.name} forced its way out of the sack`, 2.2);
        else if (e.kind === 'eaten') api.toast(`${e.predator} ate ${e.prey} in the sack`, 2.2);
        else if (e.kind === 'died') api.toast(`${e.name} died in the sack`, 2);
        else if (e.kind === 'full') api.toast(e.why === 'kinds' ? `Every pocket is taken: no room for a new kind (${e.name})` : `The sack is too heavy for ${e.name}`, 1.8);
        else if (e.kind === 'fed') api.toast(`The sack eats the ${e.name.toLowerCase()}`, 1.2);
        else if (e.kind === 'ate') {
          const got = [e.effect, e.status].filter(Boolean).map(nameOf);
          api.toast(`You ate ${e.name}${got.length ? ` and took on its nature: ${got.join(' and ')}` : ''}${e.status ? '. Your attack carries it.' : ''}`, 2.8);
        }
      } else if (e.type === 'journal') {
        if (e.kind === 'reaction') api.toast(e.tier === 'glimpse' ? 'Journal: something happened' : e.tier === 'observed' ? `Journal: ${nameOf(e.id)}, observed. You will spot the chance for it from now on.` : `Journal: ${nameOf(e.id)}, understood`, 3);
        else if (e.kind === 'species') api.toast(`Field note: ${e.name}`, 1.8);
      } else if (e.type === 'gather') floater([e.pos[0], 0.8, e.pos[2]], `+ ${e.count > 1 ? `${e.count} ` : ''}${e.name}`, '#fff3b0', true);
      else if (e.type === 'net') {
        if (e.caught) floater(e.pos, `Caught ${e.name}`, '#ffffff', true);
        if (e.captured) api.toast(`${e.name} is yours now: it is in the sack, hurt but alive`, 2.4);
      } else if (e.type === 'death') { if (e.faction === 'wild' && sim.wild) floater([e.pos[0], 1.1, e.pos[2]], 'Dazed', '#ffffff', true, 'stun'); }
      else if (e.type === 'yard') {
        if (e.kind === 'pet' || e.kind === 'loves') floater(e.pos, '', '#ff8fb0', true, 'heal');
        else if (e.kind === 'pickedUp') floater([e.pos[0], 0.8, e.pos[2]], `${e.name} hops into the sack`, '#fff3b0', true);
        else if (e.kind === 'letOut') floater([e.pos[0], 0.8, e.pos[2]], `${e.name} is out`, '#fff3b0', true);
      } else if (e.type === 'run' && sim.mode) { /* the trip says so itself */
      } else if (e.type === 'lantern') api.toast(e.placed ? 'Lantern set down' : 'Lantern picked up', 1);
      else if (e.type === 'run') api.toast(e.time === 'night' ? 'Into the wild, by night' : 'Into the wild, by day', 2);
      else if (e.type === 'playerDown') { if (!sim.wild) api.toast('You went down.', 2); }
    },

    update(dt, view, { chargeFraction, locked, uiOpen, homeHint = '', selected = 0 }) {
      const p = sim.player, atHome = !!sim.yard;
      const target = uiOpen ? null : view.lookedAt();
      cards.update({ selected, target, quiet: uiOpen });

      const helpMode = helpOff ? 'off' : atHome ? 'home' : 'run';
      if (helpMode !== helpShown) { helpShown = helpMode; help.replaceChildren(...(helpOff ? [h('div', '', h('kbd', '', 'H'), 'keys')] : HELP[helpMode].map(([k, what]) => h('div', '', h('kbd', '', k), what)))); }

      // Where the player is, and what is in reach.
      const terrain = sim.wild ? sim.terrainAt(p.pos) : null, where = atHome ? 'Home' : sim.wild ? (sim.mode?.world ? sim.mode.world.nameAt(p.pos) || 'Open ground' : terrain ? terrain.name : 'Open ground') : '';
      if (place.dataset.where !== where) { place.dataset.where = where; place.replaceChildren(...(where ? [icon(atHome ? 'home' : sim.wild.time === 'night' ? 'moon' : 'sun'), where] : [])); }
      let hint = atHome && !uiOpen ? homeHint : '';
      if (sim.wild && !uiOpen) {
        const T = db.tuning.tools, dist = (pos) => Math.hypot(pos[0] - p.pos[0], pos[2] - p.pos[2]);
        const node = sim.wild.nodes.find((n) => !n.taken && dist(n.pos) <= T.gatherRange), husks = sim.wild.husks.filter((x) => !x.taken);
        const dazed = husks.find((x) => x.dazed > 0 && dist(x.pos) - x.radius <= T.netRange), drop = husks.find((x) => x.count > 0 && dist(x.pos) <= T.gatherRange);
        const wildOne = sim.agents.find((a) => a.faction === 'neutral' && a.state === 'active' && dist(a.pos) - a.radius <= T.netRange);
        const nearGate = sim.wild.leftGate && !sim.wild.ended && dist(sim.mode?.wilds?.home() || db.world.gate) <= 12;
        hint = [dazed ? `R net the dazed ${dazed.name} to keep it (${Math.ceil(dazed.dazed)}s)` : '', drop ? `E take ${drop.count} ${db.materials[drop.materialId].name}${dazed === drop ? ' instead' : ''}` : '',
          node ? `E gather ${db.materials[node.materialId].name}` : '', wildOne ? `R net ${wildOne.card.name}` : '', nearGate ? 'Walk through the gate to go home' : ''].filter(Boolean).join(' · ');
      }
      if (prompt.dataset.hint !== hint) {
        prompt.dataset.hint = hint; // a single capital at the start of a part is a key
        prompt.replaceChildren(...hint.split(' · ').filter(Boolean).map((part) => { const m = /^([A-Z]) (.*)$/.exec(part); return h('span', '', ...(m ? [h('kbd', '', m[1]), m[2]] : [part])); }));
      }
      hurt.update(dt, { on: !!sim.wild && !uiOpen && !atHome && p.state === 'active' }); hpWas.style.width = `${Math.min(1, hurt.was) * 100}%`;
      hpFill.style.width = `${Math.max(0, (p.rt.hp / p.rt.maxHp) * 100)}%`;
      setText(hpText, String(Math.max(0, Math.ceil(p.rt.hp))));
      statusLine.classList.toggle('low', p.rt.hp < p.rt.maxHp * 0.3);
      setText(nature, p.nature ? `${p.nature.name}'s nature, ${Math.ceil(p.nature.time)}s${p.nature.status ? `: your attack is ${nameOf(p.nature.status).toLowerCase()}` : ''}` : '');
      mine.update(p.rt);
      charge.classList.toggle('on', chargeFraction != null);
      reticle.classList.toggle('aiming', chargeFraction != null);
      if (chargeFraction != null) chargeFill.style.width = `${chargeFraction * 100}%`;
      clickToPlay.style.display = locked || uiOpen ? 'none' : '';
      if (toastTimer > 0) { toastTimer -= dt; if (toastTimer <= 0) toast.classList.remove('on'); }

      // Who is being looked at.
      foe.classList.toggle('on', !!target && !atHome);
      if (target && !atHome) {
        const key = `${target.id}:${target.card.name}:${target.faction}`;
        if (key !== shownFoe) {
          shownFoe = key; foe.dataset.side = target.faction; foe.style.setProperty('--dom', FUND_COLORS[target.card.dominant]);
          setText(foeName, target.card.name); setText(foeKind, { wild: 'hostile', neutral: 'wild', player: 'yours' }[target.faction] || '');
        }
        foeHp.style.width = `${Math.max(0, (target.rt.hp / target.rt.maxHp) * 100)}%`;
        foeShield.style.width = target.rt.maxShield > 0 ? `${Math.min(100, (target.rt.shield / target.rt.maxHp) * 100)}%` : '0';
        foeMarks.update(target.rt);
        setText(foeWeak, target.move?.phase === 'windup' ? target.move.def.name : '');
      }
      // The full card (C) of whoever is looked at, or else of the chosen creature.
      if (!fullCard.classList.contains('off')) {
        const card = target?.card || sim.sack.hand[selected]?.card || sim.sack.items[0]?.card || null, fk = card ? `${card.name}:${card.hitStatuses.join()}:${card.intensity}` : '';
        if (fk !== shownFull) { shownFull = fk; fullCard.replaceChildren(...(card ? [cardElement(db, card, { portrait })] : [])); }
      }

      // Tags. Names only for what is looked at or close: the rest show health and statuses.
      const seen = new Set();
      for (const a of sim.agents) {
        if (a.state !== 'active') continue;
        const away = Math.hypot(a.pos[0] - p.pos[0], a.pos[2] - p.pos[2]);
        if (away > 38) continue;
        const at = view.project([a.pos[0], a.pos[1] + a.radius * 2 + 0.35, a.pos[2]]);
        if (!at) continue;
        seen.add(a.id);
        let t = tags.get(a.id);
        if (!t) {
          const name = h('div', 'tag-name', a.card.name), hp = h('i'), sh = h('em'), marks = statusRow(db, 18), drive = h('div', 'drive'), energy = h('div', 'energy');
          const el = h('div', `nametag ${a.faction}`, marks.el, name, h('div', 'hp', hp, sh), energy, drive);
          tagLayer.append(el);
          t = { el, hp, sh, marks, drive, energy };
          tags.set(a.id, t);
        }
        t.el.style.transform = `translate(${at.x.toFixed(1)}px, ${at.y.toFixed(1)}px) translate(-50%, -100%)`;
        t.el.style.opacity = a.burrowed ? '0.45' : '1';
        t.el.classList.toggle('named', a === target || (away < (atHome ? 3.2 : 9) && a.faction !== 'player'));
        t.el.classList.toggle('whole', a.rt.hp >= a.rt.maxHp - 0.01);
        t.hp.style.width = `${(a.rt.hp / a.rt.maxHp) * 100}%`;
        t.sh.style.width = a.rt.maxShield > 0 ? `${Math.min(100, (a.rt.shield / a.rt.maxHp) * 100)}%` : '0';
        if (a.faction !== 'player' && a !== target) t.marks.update(a.rt); // the one looked at has them in the bar at the top
        t.marks.el.hidden = a.faction === 'player' || a === target;
        if (a.faction === 'player' && sim.mode?.abilities) { const g = sim.mode.friends.groups.find((o) => sim.mode.friends.bodies(o)[0]?.agent === a); drawEnergy(t.energy, g ? energyOf(sim.mode, g) : []); }
        setText(t.drive, showDrives ? DRIVE_LABEL[a.drive] || '' : '');
      }
      for (const [id, t] of tags) if (!seen.has(id)) { t.el.remove(); tags.delete(id); }

      // Floating text drifts up and fades.
      for (let i = floaters.length - 1; i >= 0; i--) {
        const f = floaters[i];
        f.age += dt;
        if (f.age >= f.ttl) { f.el.remove(); floaters.splice(i, 1); continue; }
        const at = view.project([f.pos[0], f.pos[1] + 1.1 * (1 - (1 - f.age / f.ttl) ** 2), f.pos[2]]);
        f.el.style.display = at ? '' : 'none';
        if (!at) continue;
        f.el.style.transform = `translate(${(at.x + (f.aside || 0)).toFixed(1)}px, ${at.y.toFixed(1)}px) translate(-50%, -50%) scale(${(1 + 0.5 * Math.max(0, 1 - f.age / 0.12)).toFixed(2)})`;
        f.el.style.opacity = String(Math.min(1, (1 - f.age / f.ttl) * 2.2));
      }
    },
  };
  return api;
}
