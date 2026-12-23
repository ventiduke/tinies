// Pictures of creatures for the cards, taken with the game's own renderer from the same bodies
// that walk around in it. One is made the first time it is asked for, and kept.

import * as THREE from 'three';
import { createMotion } from './creatures/motion.js';
import { seeded } from './scenery/kit.js';

const SIZE = 224;

/** `bodiesOf(speciesId, locomotion, size, count, color)` builds the bodies, as for the world. */
export function createPortraits(renderer, db, bodiesOf) {
  const made = new Map(), box = new THREE.Box3(), mid = new THREE.Vector3(), span = new THREE.Vector3();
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

  function take(speciesId, color) {
    const { scene, camera, target, canvas, pixels } = studio ||= setUp();
    const { body } = db.species[speciesId], swarm = body.swarmSize > 1, rand = seeded(31).range;
    const { bodies, skins } = bodiesOf(speciesId, body.locomotion, body.size, swarm ? 3 : 1, color);
    const group = new THREE.Group(), still = { ...createMotion(1.2), time: 1.2 };
    bodies.forEach((b, i) => {
      b.userData.pose?.(still);
      if (swarm) b.position.set([0, -0.95, 0.9][i] * body.size * 1.25, 0, [0.7, -0.55, -0.7][i] * body.size * 1.25);
      b.rotation.y = 0.55 + (swarm ? rand(-0.3, 0.3) : 0);
      group.add(b);
    });
    scene.add(group);
    group.updateMatrixWorld(true);
    box.setFromObject(group); box.getCenter(mid); box.getSize(span);
    const far = (Math.max(span.y, Math.hypot(span.x, span.z) * 0.66) * 0.5) / Math.tan((camera.fov / 360) * Math.PI);
    camera.position.set(mid.x, mid.y + far * 0.26, mid.z + far); camera.lookAt(mid);
    const before = { target: renderer.getRenderTarget(), shadows: renderer.shadowMap.enabled, color: renderer.getClearColor(new THREE.Color()), alpha: renderer.getClearAlpha() };
    renderer.shadowMap.enabled = false;
    renderer.setRenderTarget(target); renderer.setClearColor(0x000000, 0); renderer.clear();
    renderer.render(scene, camera);
    renderer.readRenderTargetPixels(target, 0, 0, SIZE, SIZE, pixels);
    renderer.setRenderTarget(before.target); renderer.setClearColor(before.color, before.alpha); renderer.shadowMap.enabled = before.shadows;
    scene.remove(group);
    for (const s of skins) s.mat.dispose();
    group.traverse((o) => o.skeleton?.dispose());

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
  return (speciesId, color) => {
    const key = `${speciesId} ${color}`;
    if (!made.has(key)) {
      let url = null;
      try { url = take(speciesId, color); } catch (err) { console.warn(`No picture of ${speciesId}: ${err.message}`); }
      made.set(key, url);
    }
    return made.get(key);
  };
}
