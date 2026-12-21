// Heads-up display: the hand and sack panel, reticle and charge, player health and statuses, the target card,
// name tags over creatures and floating combat text.

import { activeStatuses } from '../core/combat.js';
import { cardElement } from '../ui/card.js';
import { createSackPanel } from '../ui/sackPanel.js';

const h = (tag, attrs = {}, ...kids) => {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (k === 'class') e.className = v; else if (k === 'text') e.textContent = v; else e.setAttribute(k, v);
  }
  e.append(...kids);
  return e;
};

const DRIVE_LABEL = { attack: 'attacking', anchor: 'returning', attract: 'drawn', repel: 'fleeing', idle: '' };

export function createHud(root, tagLayer, db, sim) {
  const reticle = h('div', { id: 'reticle' });
  const chargeFill = h('i');
  const charge = h('div', { id: 'charge' }, chargeFill);
  const sackPanel = createSackPanel(db, sim);
  const hpFill = h('i');
  const statuses = h('div', { id: 'player-statuses' });
  const nature = h('div', { id: 'player-nature' });
  const statusLine = h('div', { id: 'status-line' }, nature, statuses, h('div', { class: 'bar' }, hpFill));
  const targetCard = h('div', { id: 'target-card' });
  const toast = h('div', { id: 'toast' });
  const clickToPlay = h('div', { id: 'click-to-play', text: 'Click to look around with the mouse (or use the arrow keys)' });
  const place = h('div', { id: 'place' });
  const prompt = h('div', { id: 'prompt' });
  const help = h('div', { id: 'help' });
  const HELP = {
    run: 'WASD move · Shift sprint · Space jump (jumbles the sack)<br>Mouse or arrows look · hold click or F: throw the top three<br>1–3 throw one · G eat the top one · right-click or V: attack<br>E scoop or gather · R net (wild or dazed) · L lantern · Q auto-scoop<br>J journal · C card · ` debug',
    home: 'WASD move · Shift sprint · Mouse or arrows look<br>E use what you are standing at, or pick a creature up<br>Click or F: let the top creature out of the sack · T pet<br>J journal · C card · ` debug',
  };
  let helpShown = null;
  root.append(place, prompt, reticle, charge, sackPanel.hand, sackPanel.panel, sackPanel.heldCard, statusLine, targetCard, toast, clickToPlay, help);

  // Name tags, pooled by agent id.
  const tags = new Map();
  let showDrives = true;
  let shownTarget = null, shownKey = '';
  let toastTimer = 0;
  const floaters = [];

  function floater(pos, text, color, big = false) {
    const el = h('div', { class: `floater${big ? ' big' : ''}`, text });
    el.style.color = color;
    tagLayer.append(el);
    floaters.push({ el, pos: pos.slice(), age: 0, ttl: big ? 1.6 : 0.9 });
  }

  return {
    toggleHeldCard() { sackPanel.heldCard.classList.toggle('off'); },
    setShowDrives(on) { showDrives = on; },
    toast(text, seconds = 1.6) { toast.textContent = text; toast.style.opacity = '1'; toastTimer = seconds; },

    /** Turn sim events into floating text. */
    onEvent(e) {
      if (e.type === 'hit') {
        if (e.evaded) floater(e.pos, 'miss', '#9aa6b8');
        else if (e.damage + e.absorbed >= 0.5) {
          const txt = `${Math.round(e.damage + e.absorbed)}${e.mult >= 1.1 ? '!' : ''}`;
          floater(e.pos, txt, e.label ? '#ffb347' : e.absorbed > e.damage ? '#b0b7c3' : e.mult >= 1.1 ? '#ffe14a' : e.mult <= 0.9 ? '#8e99ad' : '#ffffff');
        }
      } else if (e.type === 'reaction') {
        const eff = db.effects[e.id];
        floater([e.pos[0], e.pos[1] + 0.8, e.pos[2]], `${eff.icon} ${eff.name}!`, eff.color, true);
      } else if (e.type === 'status' && e.froze) {
        floater(e.pos, '❄️ Frozen solid', '#c8f4ff', true);
      } else if (e.type === 'payoff') {
        const eff = db.effects[e.id];
        floater([e.pos[0], e.pos[1] + 0.6, e.pos[2]], `${eff.icon} ${eff.name}`, eff.color, true);
      } else if (e.type === 'eat') {
        floater(e.pos, '🍖', '#ffffff');
      } else if (e.type === 'sack') {
        if (e.kind === 'reaction') {
          const eff = db.effects[e.id];
          this.toast(`${eff.icon} ${eff.name} in the sack!${e.lost.length ? ` Lost ${e.lost.join(', ')}.` : ''}`, 2.4);
          sackPanel.panel.classList.remove('flash'); void sackPanel.panel.offsetWidth; sackPanel.panel.classList.add('flash');
        } else if (e.kind === 'escape') {
          this.toast(e.reason === 'fear' ? `${e.name} fled the sack, scared of ${e.from}` : e.reason === 'no room' ? `No room: a new ${e.name} tumbled out` : `${e.name} forced its way out of the sack`, 2.2);
        } else if (e.kind === 'eaten') this.toast(`🍖 ${e.predator} ate ${e.prey} in the sack`, 2.2);
        else if (e.kind === 'died') this.toast(`${e.name} died in the sack`, 2);
        else if (e.kind === 'full') this.toast(`No room in the sack for ${e.name}`, 1.4);
        else if (e.kind === 'ate') {
          const got = [e.effect, e.status].filter(Boolean).map((id) => `${db.effects[id].icon} ${db.effects[id].name}`);
          this.toast(`You ate ${e.name}${got.length ? ` and took on its nature: ${got.join(' and ')}` : ''}${e.status ? '. Your attack carries it.' : ''}`, 2.8);
        } else if (e.kind === 'jumbled') {
          if (sim.sack.items.length > 1) this.toast('Sack jumbled', 0.6);
        }
      } else if (e.type === 'journal') {
        if (e.kind === 'reaction') {
          this.toast(e.tier === 'glimpse' ? '📖 Journal: something happened' : e.tier === 'observed' ? `📖 Journal: ${db.effects[e.id].name} observed. Its region is on the map.` : `📖 Journal: ${db.effects[e.id].name} understood`, 2.6);
        } else if (e.kind === 'species') this.toast(`📖 Field note: ${e.name}`, 1.8);
      } else if (e.type === 'gather') {
        floater([e.pos[0], 0.8, e.pos[2]], `+ ${e.count > 1 ? `${e.count} ` : ''}${e.name}`, '#fff3b0', true);
      } else if (e.type === 'net') {
        if (e.caught) floater(e.pos, `Caught ${e.name}`, '#ffffff', true);
        if (e.captured) this.toast(`${e.name} is yours now: it is in the sack, hurt but alive`, 2.4);
      } else if (e.type === 'death') {
        if (e.faction === 'wild' && sim.wild) floater([e.pos[0], 1.1, e.pos[2]], '💫 dazed', '#ffffff', true);
      } else if (e.type === 'yard') {
        if (e.kind === 'pet') floater(e.pos, '♥', '#ff8fb0', true);
        else if (e.kind === 'pickedUp') floater([e.pos[0], 0.8, e.pos[2]], `${e.name} hops into the sack`, '#fff3b0', true);
        else if (e.kind === 'letOut') floater([e.pos[0], 0.8, e.pos[2]], `${e.name} is out`, '#fff3b0', true);
      } else if (e.type === 'lantern') {
        this.toast(e.placed ? '🏮 Lantern set down' : '🏮 Lantern picked up', 1);
      } else if (e.type === 'run') {
        this.toast(e.time === 'night' ? '🌙 Into the wild, by night' : '☀️ Into the wild, by day', 2);
      } else if (e.type === 'playerDown') {
        if (!sim.wild) this.toast('You went down.', 2);
      }
    },

    update(dt, view, { chargeFraction, locked, uiOpen, homeHint = '' }) {
      const p = sim.player;
      sackPanel.update();
      const helpMode = sim.yard ? 'home' : 'run';
      if (helpMode !== helpShown) { helpShown = helpMode; help.innerHTML = HELP[helpMode]; }
      // Where the player is, and what is in reach.
      const terrain = sim.wild ? sim.terrainAt(p.pos) : null;
      const where = sim.yard ? '🏡 Home' : sim.wild ? `${terrain ? terrain.name : 'Open ground'} · ${sim.wild.time === 'night' ? '🌙 night' : '☀️ day'}` : '';
      if (place.textContent !== where) place.textContent = where;
      let hint = sim.yard && !uiOpen ? homeHint : '';
      if (sim.wild && !uiOpen) {
        const T = db.tuning.tools, dist = (pos) => Math.hypot(pos[0] - p.pos[0], pos[2] - p.pos[2]);
        const node = sim.wild.nodes.find((n) => !n.taken && dist(n.pos) <= T.gatherRange);
        const husks = sim.wild.husks.filter((x) => !x.taken);
        const dazed = husks.find((x) => x.dazed > 0 && dist(x.pos) - x.radius <= T.netRange);
        const drop = husks.find((x) => x.count > 0 && dist(x.pos) <= T.gatherRange);
        const wildOne = sim.agents.find((a) => a.faction === 'neutral' && a.state === 'active' && dist(a.pos) - a.radius <= T.netRange);
        const nearGate = sim.wild.leftGate && !sim.wild.ended && dist(db.world.gate) <= 12;
        hint = [dazed ? `R net the dazed ${dazed.name} to keep it (${Math.ceil(dazed.dazed)}s)` : '', drop ? `E take ${drop.count} ${db.materials[drop.materialId].name}${dazed === drop ? ' instead' : ''}` : '',
          node ? `E gather ${db.materials[node.materialId].name}` : '', wildOne ? `R net ${wildOne.card.name}` : '', nearGate ? 'Walk through the gate to go home' : ''].filter(Boolean).join(' · ');
      }
      if (prompt.textContent !== hint) prompt.textContent = hint;
      hpFill.style.width = `${Math.max(0, (p.rt.hp / p.rt.maxHp) * 100)}%`;
      const nat = p.nature ? `${p.nature.status ? db.effects[p.nature.status].icon : '🍽️'} ${p.nature.name}'s nature · ${Math.ceil(p.nature.time)}s` : '';
      if (nature.textContent !== nat) nature.textContent = nat;
      statuses.textContent = activeStatuses(p.rt).map((s) => db.effects[s.id].icon).concat(Object.keys(p.rt.buffs).map((id) => db.effects[id]?.icon || '')).join(' ');
      charge.style.opacity = chargeFraction != null ? '1' : '0';
      if (chargeFraction != null) chargeFill.style.width = `${chargeFraction * 100}%`;
      clickToPlay.style.display = locked || uiOpen ? 'none' : '';
      if (toastTimer > 0) { toastTimer -= dt; if (toastTimer <= 0) toast.style.opacity = '0'; }

      // Target card: the creature under the reticle.
      const target = uiOpen ? null : view.lookedAt();
      const key = target ? `${target.id}:${target.card.name}:${target.card.hitStatuses.join()}:${target.card.pips.health}` : '';
      if (target !== shownTarget || key !== shownKey) {
        shownTarget = target; shownKey = key;
        targetCard.replaceChildren(...(target ? [cardElement(db, target.card)] : []));
      }

      // Name tags.
      const seen = new Set();
      for (const a of sim.agents) {
        if (a.state !== 'active') continue;
        const at = view.project([a.pos[0], a.pos[1] + a.radius * 2 + 0.35, a.pos[2]]);
        const far = Math.hypot(a.pos[0] - p.pos[0], a.pos[2] - p.pos[2]) > 38;
        if (!at || far) continue;
        seen.add(a.id);
        let t = tags.get(a.id);
        if (!t) {
          const name = h('div', { text: a.card.name });
          const hp = h('i'), sh = h('div', { class: 'sh' });
          const st = h('div', { class: 'st' }), drive = h('div', { class: 'drive' });
          const en = h('i');
          const el = h('div', { class: `nametag ${a.faction}` }, st, name, sh, h('div', { class: 'hp' }, hp), h('div', { class: 'en' }, en), drive);
          tagLayer.append(el);
          t = { el, hp, sh, st, drive, en };
          tags.set(a.id, t);
        }
        t.el.style.left = `${at.x}px`; t.el.style.top = `${at.y}px`;
        t.el.style.opacity = a.burrowed ? '0.45' : '1';
        t.hp.style.width = `${(a.rt.hp / a.rt.maxHp) * 100}%`;
        t.sh.style.width = a.rt.maxShield > 0 ? `${(a.rt.shield / a.rt.maxShield) * 44}px` : '0';
        t.sh.style.margin = '0 auto';
        t.en.style.width = `${a.card.energyCapacity > 0 ? Math.min(100, (a.rt.energy / a.card.energyCapacity) * 100) : 0}%`;
        const buffs = Object.keys(a.rt.buffs).map((id) => db.effects[id]?.icon || '').join('');
        const icons = activeStatuses(a.rt).map((s) => db.effects[s.id].icon).join('') + buffs + (a.rt.stun > 0 ? '💫' : '');
        if (t.st.textContent !== icons) t.st.textContent = icons;
        const d = showDrives ? DRIVE_LABEL[a.drive] || '' : '';
        if (t.drive.textContent !== d) t.drive.textContent = d;
      }
      for (const [id, t] of tags) if (!seen.has(id)) { t.el.remove(); tags.delete(id); }

      // Floating text drifts up and fades.
      for (const f of floaters) {
        f.age += dt;
        const at = view.project([f.pos[0], f.pos[1] + f.age * 1.2, f.pos[2]]);
        if (!at) { f.el.style.display = 'none'; continue; }
        f.el.style.display = '';
        f.el.style.left = `${at.x}px`; f.el.style.top = `${at.y}px`;
        f.el.style.opacity = String(Math.max(0, 1 - f.age / f.ttl));
      }
      for (let i = floaters.length - 1; i >= 0; i--) {
        if (floaters[i].age >= floaters[i].ttl) { floaters[i].el.remove(); floaters.splice(i, 1); }
      }
    },
  };
}
