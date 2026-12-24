// The effects library (EFFECTS.md) on a trip: which of its effects belongs to what happens, how big, and how
// many at once. It loads after the first picture. Until then, and if it fails, the older effects do the work.

import { surface } from '../heights.js';

/** What a throw, a trick or a reaction looks like: the effect, and how far it reaches at size 1. */
const LANDS = { burning: ['firering', 2.9], wet: ['splash', 1.2], frozen: ['iceshards', 2.5], toxic: ['toxiccloud', 2], charged: ['thunderclap', 2.8], oiled: ['oilsplash', 1.3], smash: ['groundslam', 2.4] };
const REACTS = { explosion: ['explosion', 2.8], steam: ['steam', 1.9], toxicCloud: ['toxiccloud', 2] };
const FAR = 55, MOST = 14;

export function createShows(scene, D) {
  let fx = null, where = 'day', sun = [0.5, 1, 0.6], asked = false; const lasting = new Map();
  /** Nothing is seen farther away than this, and too many at once would only hide the fight. */
  const fits = (p) => fx && fx.live.length - lasting.size < MOST && Math.hypot(p[0] - D.eye.x, p[2] - D.eye.z) < FAR;
  const at = (p, up = 0) => [p[0], surface(p[0], p[2]) + up, p[2]];
  const shows = {
    get ready() { return !!fx; },
    /** Get the library, and make its materials ready before anything has to be seen in a fight. */
    async load(renderer, camera) {
      if (asked) return; asked = true;
      try {
        const { createFx } = await import('../fx/library.js'), made = createFx(scene, { place: where, sun, lamps: 0 });
        made.layers.lamps.put = (x, y, z, c, power) => D.shine(x, y - surface(x, z), z, `#${c.map((v) => Math.round(Math.min(1, v) * 255).toString(16).padStart(2, '0')).join('')}`, power); // the game has one lamp for all effects
        if (renderer.extensions.has('KHR_parallel_shader_compile')) await renderer.compileAsync(made.root, camera, scene); // without it, each is made when it is first seen
        fx = made;
      } catch (e) { console.warn('The effects library did not load. The plain effects go on.', e); }
    },
    light(place, to) { where = place; sun = [to.x, to.y, to.z]; },
    /** Plays one. False if it did not, so that something simpler can be shown. */
    play(id, p, more = {}) { if (!fits(p)) return false; fx.play(id, { ...more, at: at(p, more.up) }); return true; },
    /** What is thrown or stamped covers just the area it reaches. */
    area(kind, p, radius, more) { const [id, span] = LANDS[kind] || []; return !!id && shows.play(id, p, { size: radius / span, ...more }); },
    react(id, p, reach) { const [name, span] = REACTS[id] || []; return !!name && shows.play(name, [p[0], 0, p[2]], { size: Math.min(1.3, Math.max(0.7, reach / span)) }); },
    /** Things that go on while they are asked for in every frame, by a name of their own. */
    keep(key, id, p, more = {}) { let q = lasting.get(key); if (!q) { if (!fx || lasting.size >= 8) return; q = { it: fx.play(id, { ...more, at: at(p, more.up) }), on: true }; lasting.set(key, q); } q.on = true; q.it.move(...at(p, more.up)); },
    step(dt, camera) { if (!fx) return 0; for (const [key, q] of lasting) { if (!q.on) { q.it.stop(); lasting.delete(key); } q.on = false; } fx.update(dt, camera); return fx.shake; },
    clear() { fx?.clear(); lasting.clear(); },
  };
  return shows;
}
