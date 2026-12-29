// Pictures of creatures and materials for the cards and menus, taken with the game's own renderer from the same bodies
// that walk around in it. One is made the first time it is asked for, and kept.

import * as THREE from 'three';
import { createMotion } from './creatures/motion.js';
import { seeded } from './scenery/kit.js';
import { createPlayer } from './players/index.js';
import { readLook } from './players/look.js';
import { matt } from './scenery/kit.js';
import { shapeOf, itemShape } from './modes/shapes.js';
import { treasureShape } from './trip/treasureShapes.js';
import { buildingShape } from './yard/homeland.js';

const SIZE = 224;

/** `bodiesOf(speciesId, locomotion, size, count, color)` builds the bodies, as for the world. */
export function createPortraits(renderer, db, bodiesOf, materials, wearForm = null) {
  const made = new Map(), box = new THREE.Box3(), all = new THREE.Box3(), mid = new THREE.Vector3(), span = new THREE.Vector3();
  let studio = null;

  function setUp() {
    const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(24, 1, 0.05, 60);
    const key = new THREE.DirectionalLight(0xfff1dc, 3.4), back = new THREE.DirectionalLight(0xbfd8ff, 2.4);
    key.position.set(-1.6, 2.6, 2.4); back.position.set(2.2, 1.6, -2);
    scene.add(key, back, new THREE.HemisphereLight(0xffffff, 0x8a7a6a, 1.7));
    const target = new THREE.WebGLRenderTarget(SIZE, SIZE, { samples: 4 });
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = SIZE;
    return { scene, camera, target, canvas, pixels: new Uint8Array(SIZE * SIZE * 4) };
  }

  /** A creature on its own, or three of a swarm. */
  function creature(speciesId, color, form = null) {
    const { body } = db.species[speciesId], swarm = body.swarmSize > 1, rand = seeded(31).range;
    const { bodies, skins } = bodiesOf(speciesId, body.locomotion, body.size, swarm ? 3 : 1, color);
    if (form) wearForm?.(db, speciesId, form, bodies, skins);
    const group = new THREE.Group(), still = { ...createMotion(1.2), time: 1.2 };
    bodies.forEach((b, i) => {
      b.userData.pose?.(still);
      if (swarm) b.position.set([0, -0.95, 0.9][i] * body.size * 1.25, 0, [0.7, -0.55, -0.7][i] * body.size * 1.25);
      b.rotation.y = 0.55 + (swarm ? rand(-0.3, 0.3) : 0);
      group.add(b);
    });
    const loose = bodies.map((b) => b.userData.wears?.turning).filter(Boolean), url = shoot(group, 0.26, form ? 1.1 : 1, loose);
    for (const s of skins) s.mat.dispose();
    group.traverse((o) => o.skeleton?.dispose());
    return url;
  }

  /** Photograph anything that fits in a group, from the front and a little above. What is `loose`, on a creature, may stick out at the sides. */
  function shoot(group, lift = 0.26, room = 1, loose = null) {
    const { scene, camera, target, canvas, pixels } = studio ||= setUp();
    scene.add(group);
    group.updateMatrixWorld(true);
    const off = loose || [], on = off.map((m) => m.parent); for (const m of off) m.removeFromParent();
    box.setFromObject(group); on.forEach((b, i) => { b.add(off[i]); all.setFromObject(off[i]); box.max.y = Math.max(box.max.y, all.max.y); }); box.getCenter(mid); box.getSize(span);
    const far = room * (Math.max(span.y, loose ? span.x * 1.04 : 0, Math.hypot(span.x, span.z) * 0.66) * 0.5) / Math.tan((camera.fov / 360) * Math.PI);
    camera.position.set(mid.x, mid.y + far * lift, mid.z + far); camera.lookAt(mid);
    const before = { target: renderer.getRenderTarget(), shadows: renderer.shadowMap.enabled, color: renderer.getClearColor(new THREE.Color()), alpha: renderer.getClearAlpha() };
    renderer.shadowMap.enabled = false;
    renderer.setRenderTarget(target); renderer.setClearColor(0x000000, 0); renderer.clear();
    renderer.render(scene, camera);
    renderer.readRenderTargetPixels(target, 0, 0, SIZE, SIZE, pixels);
    renderer.setRenderTarget(before.target); renderer.setClearColor(before.color, before.alpha); renderer.shadowMap.enabled = before.shadows;
    scene.remove(group);

    // A render target holds light as it is, upside down. Turn it over and encode it for the screen.
    const g = canvas.getContext('2d'), image = g.createImageData(SIZE, SIZE);
    for (let y = 0; y < SIZE; y++) for (let x = 0; x < SIZE; x++) {
      const from = ((SIZE - 1 - y) * SIZE + x) * 4, to = (y * SIZE + x) * 4, a = pixels[from + 3];
      for (let c = 0; c < 3; c++) image.data[to + c] = a ? 255 * Math.pow(Math.min(1, pixels[from + c] / a), 1 / 2.2) : 0;
      image.data[to + 3] = a;
    }
    g.putImageData(image, 0, 0);
    return canvas.toDataURL('image/png');
  }

  /** The address of a picture, or null if one cannot be made. */
  function kept(key, take) {
    if (!made.has(key)) {
      let url = null;
      try { url = take(); } catch (err) { console.warn(`No picture of ${key}: ${err.message}`); }
      made.set(key, url);
    }
    return made.get(key);
  }
  const still = (look) => { const one = createPlayer(look); for (let i = 0; i < 40; i++) one.pose({ time: i / 60 + 0.5, dt: 1 / 60, vel: [0, 0, 0], up: 0, yaw: 0, charge: null, load: 0.45, upset: 0, hurt: 9 }); return one; };
  const single = (object, turn = 0) => { const g = new THREE.Group(); object.rotation.y = turn; g.add(object); return g; };
  return {
    creature: (speciesId, color, form = null) => kept(`${speciesId} ${color} ${form || ''}`, () => creature(speciesId, color, form)),
    material: (id) => kept(`material ${id}`, () => shoot(single(materials.make(id), 0.5), 0.5)),
    /** Something to build at home. */
    building: (kind) => kept(`building ${kind}`, () => shoot(single(buildingShape(kind), 0.5), 0.42, 0.92)),
    /** A small unit or a foe of the test modes, and what the player can carry there. */
    shape: (id) => kept(`shape ${id}`, () => shoot(single(new THREE.Mesh(shapeOf(id), matt()), 0.42), 0.2, 1.2)),
    /** Somebody from the creature library, as `make` builds it. */
    foe: (id, make) => kept(`foe ${id}`, () => { const g = single(make(), 0.5); g.traverse((o) => { o.frustumCulled = false; }); return shoot(g, 0.16, 1.04); }),
    item: (id) => kept(`item ${id}`, () => { const m = new THREE.Mesh(itemShape(id), matt()), g = new THREE.Group(); m.rotation.set(0, 0.7, -0.6); m.position.y = -0.2; g.add(m); return shoot(g, 0.1, 0.82); }),
    /** A treasure (data/treasures.json). */
    treasure: (id) => kept(`treasure ${id}`, () => shoot(single(new THREE.Mesh(treasureShape(id), matt()), 0.35), 0.3, 1.02)),
    /** The player lying flat, for the walk home after a fall. */
    fallen: () => { const look = readLook(); return kept(`fallen ${Object.values(look)}`, () => { const one = still(look), g = single(one.view); if (one.joints.sack) one.joints.sack.scale.setScalar(0.001); one.view.rotation.set(-Math.PI / 2, 0, -Math.PI / 2, 'YXZ'); const url = shoot(g, 0.12, 1.65); one.dispose(); return url; }); },
    /** One of the player's robots in its colours, for choosing. */
    robot: (look) => kept(`robot ${look.body} ${look.main} ${look.second}`, () => { const one = still(look), g = single(one.view, 0.5), url = shoot(g, 0.2, look.body === 'tracks' ? 1.16 : 1.03, []); one.dispose(); return url; }),
  };
}
