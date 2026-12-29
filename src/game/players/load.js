// The robots made in Blender (art/blender/nature/players.py), fetched when somebody wears one or looks at them.

import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { unpack } from '../nature/library.js';
import { ROBOTS } from './look.js';
import { highlight } from './hue.js';

const ROOT = new URL('../../../assets/players/', import.meta.url), ready = new Map(); let coming = null;

/** The shade in their corners is painted on, and the game adds its own: without this they would be darker than the robot on the ball. */
const BRIGHT = 1.35;
function skin(geometry) {
  const fx = geometry.attributes.fx, c = geometry.attributes.color, n = fx.count, index = new Uint16Array(n * 4), weight = new Float32Array(n * 4), glow = new Float32Array(n);
  for (let i = 0; i < n; i++) { index[i * 4] = Math.round(fx.getY(i) * 255); weight[i * 4] = 1; glow[i] = fx.getX(i); const q = [c.getX(i), c.getY(i), c.getZ(i)]; if (!highlight(...q)) c.setXYZ(i, ...q.map((x) => Math.min(1, x * BRIGHT))); }
  geometry.setAttribute('skinIndex', new THREE.BufferAttribute(index, 4)); geometry.setAttribute('skinWeight', new THREE.BufferAttribute(weight, 4)); geometry.setAttribute('glow', new THREE.BufferAttribute(glow, 1));
  geometry.deleteAttribute('fx'); return geometry;
}

/** Fetches them, once. It never fails: a robot that did not come is one that `robot()` does not have. */
export const loadRobots = () => (coming ||= Promise.all([
  fetch(new URL('list.json', ROOT)).then((r) => { if (!r.ok) throw new Error(`status ${r.status}`); return r.json(); }),
  new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync(new URL('players.glb', ROOT).href),
]).then(([list, { scene }]) => {
  const meshes = new Map(); scene.traverse((o) => { if (o.isMesh) for (const n of [o.name, o.parent?.name]) if (n) meshes.set(n, o); });
  for (const p of list) if (meshes.has(p.id)) ready.set(p.id, { ...p, shape: skin(unpack(meshes.get(p.id))) });
}).catch((err) => { console.warn(`The other robots did not load, so the player stays on the ball. ${err.message}`); coming = null; }));

/** Nothing to wait for if the robot is made in code. */
export const needs = (id) => !!ROBOTS.find((r) => r.id === id)?.file && !ready.has(id);
export const robot = (id) => ready.get(id) || null;

/** A body of its own: { mesh, joints }. */
export function assemble({ joints: list }, shape, material) {
  const bones = list.map(([name]) => Object.assign(new THREE.Bone(), { name })), joints = {}, mesh = new THREE.SkinnedMesh(shape, material);
  list.forEach(([name, at, parent], i) => {
    const b = bones[i]; b.position.set(...at);
    if (parent >= 0) { const [x, y, z] = list[parent][1]; b.position.x -= x; b.position.y -= y; b.position.z -= z; bones[parent].add(b); } else mesh.add(b);
    b.userData.rest = b.position.clone(); joints[name] = b;
  });
  mesh.bind(new THREE.Skeleton(bones, list.map(([, at]) => new THREE.Matrix4().makeTranslation(-at[0], -at[1], -at[2]))), new THREE.Matrix4());
  mesh.frustumCulled = false; return { mesh, joints };
}
