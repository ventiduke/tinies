// Heads-up display: hotbar, reticle and charge, player health and statuses, the target card,
// name tags over creatures and floating combat text.

import { FUND_COLORS } from '../core/vec.js';
import { activeStatuses } from '../core/combat.js';
import { decode, baseVariant } from '../core/decoder.js';
import { cardElement } from '../ui/card.js';

const h = (tag, attrs = {}, ...kids) => {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (k === 'class') e.className = v; else if (k === 'text') e.textContent = v; else e.setAttribute(k, v);
  }
  e.append(...kids);
  return e;
};

const DRIVE_LABEL = { attack: 'attacking', anchor: 'returning', attract: 'drawn', repel: 'fleeing', idle: '' };

export function createHud(root, tagLayer, db, sim, variants) {
  const reticle = h('div', { id: 'reticle' });
  const chargeFill = h('i');
  const charge = h('div', { id: 'charge' }, chargeFill);
  const hotbar = h('div', { id: 'hotbar' });
  const hpFill = h('i');
  const statuses = h('div', { id: 'player-statuses' });
  const statusLine = h('div', { id: 'status-line' }, statuses, h('div', { class: 'bar' }, hpFill));
  const targetCard = h('div', { id: 'target-card' });
  const toast = h('div', { id: 'toast' });
  const clickToPlay = h('div', { id: 'click-to-play', text: 'Click to look around with the mouse (or use the arrow keys)' });
  const help = h('div', { id: 'help' });
  help.innerHTML = 'WASD move · Shift sprint · Space jump<br>Mouse or arrows look · hold click or F to throw<br>1–9 pick a creature · E scoop · Q auto-scoop · ` debug';
  root.append(reticle, charge, hotbar, statusLine, targetCard, toast, clickToPlay, help);

  const species = db.playerSpecies;
  let selected = 0;
  const slots = species.map((sp, i) => {
    const slot = h('div', { class: 'slot' }, h('b', { text: String(i + 1) }), sp.name);
    hotbar.append(slot);
    return slot;
  });
  function refreshHotbar() {
    species.forEach((sp, i) => {
      const card = decode(db, sp, variants[sp.id] || baseVariant(sp));
      slots[i].style.setProperty('--dom', FUND_COLORS[card.dominant]);
      slots[i].classList.toggle('active', i === selected);
    });
  }
  refreshHotbar();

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
    get selectedSpecies() { return species[selected].id; },
    select(i) { if (i >= 0 && i < species.length) { selected = i; refreshHotbar(); } },
    refreshHotbar,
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
      } else if (e.type === 'playerDown') {
        this.toast('You went down. (Death and the trip home arrive in a later milestone.)', 2.5);
      }
    },

    update(dt, view, { chargeFraction, locked, uiOpen }) {
      const p = sim.player;
      hpFill.style.width = `${Math.max(0, (p.rt.hp / p.rt.maxHp) * 100)}%`;
      statuses.textContent = activeStatuses(p.rt).map((s) => db.effects[s.id].icon).join(' ');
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
