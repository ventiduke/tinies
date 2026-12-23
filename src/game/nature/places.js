// Ready-made places: a recipe (recipes.js) says which pieces stand where, and `buildPlace` puts them there,
// always the same way for the same seed, with the sky, the weather and the water that belong to it.
//
//   const place = await buildPlace('pineForest', scene, renderer, { time: 'night', weather: 'snow', season: 'winter' });
//   place.update(camera, focus, time);    // every frame

import * as THREE from 'three';
import { loadBeasts, beastList } from '../beasts/library.js';
import { wander } from '../beasts/wander.js';
import { groundGrid, groundPatches } from '../scenery/ground.js';
import { glows, shade, speck } from '../scenery/kit.js';
import { loadNature, natureList } from './library.js';
import { createBirds, createButterflies } from './life.js';
import { climate, natureMaterial } from './material.js';
import { HORIZONS, PLACES, WEATHERS, groupsOf, layOut, soft } from './recipes.js';
import { SEASONS } from './seasons.js';
import { createRainbow, createShootingStars, createSky } from './sky.js';
import { createWater } from './water.js';
import { createWeather } from './weather.js';

/** Makes ground from scenery/ground.js take snow and rain like the pieces do. */
export function settle(mesh, options = {}) {
  const P = mesh.geometry.attributes.position, a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(); // every facet must face up, or snow would miss it
  for (let i = 0; i < P.count; i += 3) { a.fromBufferAttribute(P, i); b.fromBufferAttribute(P, i + 1); c.fromBufferAttribute(P, i + 2); if ((b.z - a.z) * (c.x - a.x) - (b.x - a.x) * (c.z - a.z) < 0) { P.setXYZ(i + 1, c.x, c.y, c.z); P.setXYZ(i + 2, b.x, b.y, b.z); } }
  mesh.geometry.computeVertexNormals();
  mesh.geometry.setAttribute('fx', new THREE.BufferAttribute(new Uint8Array(mesh.geometry.attributes.position.count * 4), 4, true)); const old = mesh.material; mesh.material = natureMaterial({ depthTest: old.depthTest, depthWrite: old.depthWrite, side: old.side, ...options }); mesh.material.customProgramCacheKey = () => 'nature ground'; old.dispose(); return mesh;
}

export { PLACES };

export async function buildPlace(what, scene, renderer, { time = null, weather = null, season, seed = 1, nature = null, alive = true } = {}) {
  const recipe = typeof what === 'string' ? PLACES[what] : what, lib = nature || await loadNature(groupsOf(recipe, await natureList())), group = new THREE.Group(), W = recipe.water || {}, when = season === undefined ? recipe.season : season;
  const airName = weather || recipe.weather || 'clear', air = { ...WEATHERS[airName] }, clock = time || recipe.time, bright = !['night', 'dusk'].includes(clock);
  scene.add(group);

  // ---- Sky and air
  const sky = createSky(scene, renderer, lib, { horizon: HORIZONS[recipe.horizon] || recipe.horizon, turn: recipe.turn || 0 }); sky.set(air.sky && bright ? air.sky : clock); if (air.tune) sky.tune(air.sky && bright ? Object.fromEntries(Object.entries(air.tune).filter(([k]) => ['near', 'far', 'veil'].includes(k))) : air.tune);
  const sky2 = createWeather(); group.add(sky2.group); const wet = air.rain || air.flakes;
  sky2.set({ ...(wet ? {} : { ...recipe.air, ...(bright ? { fireflies: 0 } : { pollen: 0 }) }), ...air, snow: Math.max(recipe.snow || 0, air.snow || 0) }, sky);
  const stars = createShootingStars(); group.add(stars.group);
  const night = !bright, extras = []; if (recipe.birds && !wet && !night) extras.push(createBirds()); if (recipe.butterflies && !wet && !night) extras.push(createButterflies({ at: [0, 0, -4], reach: 11 }));
  let bow = null; if (airName === 'rain' && !night) { bow = createRainbow(); extras.push(bow.group); }

  // ---- Land
  const [one, two, three] = recipe.ground, seasonal = when && recipe.grassFrom == null && !recipe.snow ? SEASONS[when].grass : null, base = new THREE.Color(one), pull = seasonal ? new THREE.Color(seasonal[0]) : null, mixIn = (c) => (pull && when !== recipe.season ? `#${new THREE.Color(c).lerp(pull, 0.75).getHexString()}` : c);
  const g1 = mixIn(one), g2 = mixIn(two), g3 = mixIn(three), side = (z) => (W.sea != null ? Math.max(0, Math.min(1, (z - 2) / 16)) : 1);
  const height = (x, z) => Math.max(0, Math.hypot(x, z) - 46) * 0.055 * (0.5 + soft(x * 0.03, z * 0.03, 3)) * side(z);
  const land = settle(groundGrid({ half: 46, step: 2.7, far: 230, height, paint: (x, z) => { const k = soft(x * 0.11, z * 0.11, 5); return recipe.grassFrom != null && z > recipe.grassFrom + 5 * soft(x * 0.2, z * 0.2, 8) ? shade('#93ad5a', (k - 0.5) * 0.2) : k > 0.6 ? g2 : k < 0.34 ? g3 : g1; } })); group.add(land);
  const lakes = W.lakes || (W.lake ? [W.lake] : []); let water = null;
  if (recipe.water) water = createWater(sky, { ...(W.sea == null && !W.river ? { waves: 0.3, mirror: 1 } : {}), ...W.colors });
  if (recipe.path || lakes.length || W.river) {
    const flat = groundPatches(), bank = recipe.snow ? '#c3d3e4' : shade(one, -0.24), trail = recipe.trail || '#c4a673';
    for (const [x, z, r, s, wide = 1] of lakes) flat.blob(x, z, r * 1.17, bank, { stretch: wide, wonk: 0.12, sides: 30 });
    if (W.river) { const c = new THREE.CatmullRomCurve3(W.river[0].map(([x, z]) => new THREE.Vector3(x, 0, z))); flat.path(c.getPoints(40).map((p) => [p.x, p.z]), W.river[1] * 1.42, bank, { wonk: 0.5 }); }
    if (recipe.path) { const c = new THREE.CatmullRomCurve3(recipe.path.map(([x, z]) => new THREE.Vector3(x, 0, z))), p = c.getPoints(24).map((q) => [q.x, q.z]); flat.path(p, 2.3, shade(trail, -0.12), { wonk: 0.5 }); flat.path(p, 1.7, trail, { wonk: 0.4 }); }
    group.add(settle(flat.mesh()));
  }
  if (W.sea != null) { const flat = groundPatches(); flat.path([[-120, W.sea + 1.4], [120, W.sea + 1.4]], 6, shade(one, -0.16), { wonk: 1.2 }); group.add(settle(flat.mesh())); group.add(water.sea(W.sea)); }
  for (const [x, z, r, s = 1, wide = 1] of lakes) group.add(water.lake(x, z, r, { seed: s, stretch: wide }));
  if (W.river) group.add(water.river(...W.river));
  if (water) water.ice = Math.max(W.ice || 0, airName === 'blizzard' ? 1 : 0);

  // ---- Everything that stands on it
  const spots = layOut(recipe, { seed, half: (id) => Math.max(lib.info(id).size[0], lib.info(id).size[2]) / 2 }), lamps = [];
  for (const [id, all] of spots) {
    const p = lib.info(id), bare = climate.snow.value > 0.6 && p.tags.includes('flower') && !p.tags.includes('snow'), items = bare ? all.filter((_, i) => i % 6 === 0) : all; // snow buries most flowers
    // Stones sit in the ground, and what stands far off stands on its hill.
    for (const it of items) it.at[1] += height(it.at[0], it.at[2]) - (/^(boulder|slab|spire|basalt|arch|moonrock1)/.test(id) ? p.size[1] * it.size * 0.09 : 0);
    const tiny = p.leaves === 'grass' && !recipe.snow, near = items.filter((it) => !p.far || Math.hypot(it.at[0], it.at[2]) < (p.size[1] < 1.6 ? 13 : 34)), far = items.filter((it) => !near.includes(it)), cast = p.group !== 'plants' || p.size[1] > 0.7;
    if (tiny && !when) for (const it of items) it.tint = shade(one, (speck(it.at[0], it.at[2]) - 0.4) * 0.25);
    if (tiny && when) { const c = SEASONS[when].grass; for (const it of items) it.tint = `#${new THREE.Color(c[Math.floor(speck(it.at[0], it.at[2]) * c.length)]).lerp(base, when === recipe.season ? 0.5 : 0).getHexString()}`; }
    const options = { season: when, cast: cast && items.some((it) => it.cast !== false), ...(p.leaves === 'grass' ? { part: true } : {}) };
    if (near.length) group.add(lib.spread(id, near, options)); if (far.length) group.add(lib.spread(id, far, { ...options, far: true, cast: false }));
    const glow = { glowcap1: '#4f9cff', glowcap2: '#e07aff', glowshroom1: '#5ce8e0', crystal1: '#8a78ff', crystal2: '#4ce0cc', crystal3: '#ffb04c', moonrock1: '#8fd8ff', crater1: '#8fd8ff', lamppost2: '#ffc46a', lamp1: '#ffc46a', campfire1: '#ff9a4c', forge1: '#ff9a4c', shrine1: '#6fe8c8', obelisk1: '#7ff0e0', gatering1: '#7ff0e0', generator1: '#ffb04c', altar1: '#b98aff', crystalcave1: '#a78aff', eggs1: '#b8f08a', slimepit1: '#a8ec5c' }[id];
    if (glow) for (const it of near) { const s = it.size * (id === 'campfire1' ? 2 : 1) * (id.startsWith('glowcap') ? 1 : 0.55); lamps.push({ at: [it.at[0], 0.05, it.at[2]], size: 4.2 * s, color: glow, strength: night ? 0.3 : 0.06, flat: true }, { at: [it.at[0], p.size[1] * it.size * (id === 'lamppost2' ? 0.92 : 0.62), it.at[2]], size: 2.6 * s, color: glow, strength: night ? 0.26 : 0.08 }); }
  }
  if (lamps.length) group.add(glows(lamps));

  if (recipe.light) { const [x, y, z, color, power, reach] = recipe.light, fire = new THREE.PointLight(color, bright ? power * 0.3 : power, reach, 1.6); fire.position.set(x, y, z); group.add(fire); }

  // ---- Who lives there: they walk around whatever stands in the way.
  const lives = [];
  if (alive && recipe.beasts) {
    const all = await beastList(), kinds = new Map(all.map((p) => [p.id, p.group])), beasts = await loadBeasts([...new Set(recipe.beasts.map(([id]) => kinds.get(id)))]), blocks = [...spots].flatMap(([id, at]) => { const [w, h, d] = lib.info(id).size, r = Math.max(w, d) / 2; return h > 0.55 && r > 0.3 ? at.map((it) => [it.at[0], it.at[2], r * it.size * (r > 1 ? 0.85 : 0.7)]) : []; }), river = W.river && new THREE.CatmullRomCurve3(W.river[0].map(([x, z]) => new THREE.Vector3(x, 0, z))).getPoints(40);
    const dry = (x, z) => !lakes.some(([lx, lz, r, , s = 1]) => Math.hypot((x - lx) / s, z - lz) < r * 1.1) && !(river && river.some((p) => Math.hypot(p.x - x, p.z - z) < W.river[1] * 0.75)) && !(W.sea != null && z < W.sea + 1.5);
    recipe.beasts.forEach(([id, x, z, reach = 3, { wet: swims = false, sleep = false, size = 1, coat = null, high = 0 } = {}], i) => {
      const beast = beasts.make(id, { size, coat }), room = Math.max(0.3, Math.max(beasts.info(id).size[0], beasts.info(id).size[2]) * size * 0.35), up = beasts.info(id).how.hover > 0.5;
      if (swims) beast.motion.swim = 1;
      group.add(beast.group); lives.push(wander(beast, { at: [x, 0, z], reach, sleep, seed: seed * 50 + i, free: (a, b) => up || (dry(a, b) !== swims && !blocks.some(([p, q, r]) => Math.hypot(p - a, q - b) < r + room)), height: (a, b) => height(a, b) + high }));
    });
  }
  if (extras.length) group.add(...extras);
  let last = null;
  return {
    group, sky, weather: sky2, water, nature: lib, recipe, lives,
    update(camera, focus, t) { const dt = Math.min(0.1, Math.max(0, t - (last ?? t))); last = t; for (const l of lives) l.update(dt, t); sky.follow(camera, focus, t); sky2.update(camera, t, sky); stars.update(camera, t); stars.group.visible &&= sky.uniforms.stars.value > 0.5; bow?.update(camera, sky.toSun); },
    dispose() { sky.dispose(); sky2.dispose(); water?.dispose(); for (const l of lives) l.beast.dispose(); group.traverse((o) => { if (o.isInstancedMesh) o.dispose(); }); scene.remove(group); climate.snow.value = 0; },
  };
}
