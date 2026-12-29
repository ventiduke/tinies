// Gives a finished robot other highlight colours. What is pink or purple on it is found by its hue (hue.js), so this
// works for every robot, also for one that comes later: draw it in pink and purple and it can wear all colours.

import * as THREE from 'three';
import { PLAIN, colorOf } from './look.js';
import { highlight, light, shift } from './hue.js';

/** The same shape in the colours of `look`. The one it was drawn in is given back as it is. */
export function paint(geometry, look) {
  if (look.main === PLAIN.main && look.second === PLAIN.second) return geometry;
  const g = new THREE.BufferGeometry(), old = geometry.attributes.color, n = old.count, out = new Float32Array(n * 3), from = [null, light(colorOf(PLAIN.main)), light(colorOf(PLAIN.second))], to = [null, light(colorOf(look.main)), light(colorOf(look.second))];
  for (const [name, a] of Object.entries(geometry.attributes)) if (name !== 'color') g.setAttribute(name, a);
  for (let i = 0; i < n; i++) { const c = [old.getX(i), old.getY(i), old.getZ(i)], h = highlight(...c); out.set(h ? shift(c, from[h], to[h]) : c, i * 3); }
  g.setAttribute('color', new THREE.BufferAttribute(out, 3)); return g;
}
