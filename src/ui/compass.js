// The compass at the top of a trip: which way the player looks, and where the things they know lie: pins, the way
// home, nests, old gates, the closest town. What lies behind waits at the rim. Next to it: the map, and a quick pin.

import { h, setText } from './parts.js';
import { icon } from './icons.js';

const SPAN = 1.25, SIDE = 210, wrap = (a) => a - Math.PI * 2 * Math.round(a / (Math.PI * 2)); // how far to each side it shows, in radians and pixels
const WAYS = [['N', Math.PI], ['E', Math.PI / 2], ['S', 0], ['W', -Math.PI / 2]]; // the sea lies to the south, the snow to the north

export function createCompass({ setClass }) {
  const strip = h('div', 'compass-strip'), pin = h('div', 'compass-key', icon('flag'), h('kbd', '', 'G')), map = h('div', 'compass-key', icon('map'), h('kbd', '', 'Tab')), el = h('div', 'compass', pin, strip, map), items = new Map(); pin.dataset.key = 'KeyG'; map.dataset.key = 'Tab'; pin.title = 'Pin where you look'; map.title = 'Map';
  const ticks = Array.from({ length: 24 }, (_, i) => { const a = (i / 24) * Math.PI * 2, way = WAYS.find((q) => Math.abs(wrap(q[1] - a)) < 0.01), e = h('i', way ? 'way' : i % 3 ? '' : 'half', way ? way[0] : ''); strip.append(e); return { e, a }; });
  const place = (e, off) => { e.style.transform = `translateX(${(-off / SPAN * SIDE).toFixed(1)}px)`; };
  return { el,
    /** `list`: [{ id, pos: [x, z], icon, color, near: hide it closer than this }]. */
    update(from, yaw, list) {
      for (const t of ticks) { const off = wrap(t.a - yaw), out = Math.abs(off) > SPAN; if (t.out !== out) { t.out = out; t.e.style.visibility = out ? 'hidden' : ''; } if (!out) { place(t.e, off); t.e.style.opacity = (1 - (Math.abs(off) / SPAN) ** 3).toFixed(2); } }
      const seen = new Set();
      for (const q of list) {
        const dx = q.pos[0] - from[0], dz = q.pos[1] - from[2], d = Math.hypot(dx, dz); if (d < (q.near ?? 9)) continue; seen.add(q.id);
        let e = items.get(q.id); if (!e) { e = h('div', 'compass-item', icon(q.icon), h('span')); e.dataset.what = q.what; e.style.setProperty('--c', q.color); strip.append(e); items.set(q.id, e); }
        const off = wrap(Math.atan2(dx, dz) - yaw), out = Math.abs(off) > SPAN; setClass(e, 'out', out); place(e, Math.max(-SPAN, Math.min(SPAN, off))); setText(e.lastChild, `${Math.round(d)} m`); setClass(e, 'mid', Math.abs(off) < 0.16); e.style.zIndex = String(500 - Math.min(400, Math.round(d)));
      }
      for (const [id, e] of items) if (!seen.has(id)) { e.remove(); items.delete(id); }
    } };
}
