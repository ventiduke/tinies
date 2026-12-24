// Being hurt, made plain: the rim of the screen turns red, a bright arc points to where the blow came from, and the
// health bar shows what was just lost. With little health left the rim stays red and beats. It reads the state and
// never changes it. The number over the player is in modeHud.js, the red flash of the body in render.js.

import { h } from './parts.js';

const HOLD = 0.85; // seconds an arc stays

export function createHurtView(root, sim) {
  const rim = h('div', 'hurt-rim'), low = h('div', 'hurt-low'), arcs = h('div', 'hurt-arcs'), el = h('div', '', low, rim, arcs); el.id = 'hurt'; root.append(el);
  let red = 0, was = 1, list = [], shownLow = null;
  return {
    /** `share` is how much of all the health it took. */
    hit({ share, from, slow }) {
      red = Math.min(1, Math.max(red, slow ? 0.3 : 0.42 + share * 3.2)); if (slow || !from) return;
      const p = sim.player.pos, a = Math.atan2(from[0] - p[0], from[2] - p[2]); let one = list.find((q) => Math.abs(Math.atan2(Math.sin(q.a - a), Math.cos(q.a - a))) < 0.5);
      if (!one) { one = { a, el: h('i') }; arcs.append(one.el); list.push(one); if (list.length > 4) list.shift().el.remove(); }
      Object.assign(one, { a, t: HOLD, k: Math.min(1, 0.55 + share * 4) });
    },
    update(dt, { on }) {
      const rt = sim.player.rt, k = on ? Math.max(0, rt.hp / rt.maxHp) : 1; el.hidden = !on; if (!on) { red = 0; list.forEach((q) => q.el.remove()); list = []; was = 1; return; }
      red = Math.max(0, red - dt * 2.1); rim.style.opacity = (red * red * (3 - 2 * red)).toFixed(3);
      const poor = k < 0.3; if (poor !== shownLow) { shownLow = poor; low.classList.toggle('on', poor); } if (poor) low.style.setProperty('--k', (1 - k / 0.3).toFixed(2));
      for (const q of list) { q.t -= dt; const turn = sim.player.yaw - q.a; q.el.style.transform = `rotate(${turn.toFixed(3)}rad)`; q.el.style.opacity = (q.k * Math.min(1, q.t / (HOLD * 0.6))).toFixed(2); if (q.t <= 0) q.el.remove(); } list = list.filter((q) => q.t > 0);
      was = k > was ? k : Math.max(k, was - dt * 0.35);
    },
    /** How much health there was a moment ago, 0 to 1. */
    get was() { return was; },
  };
}
