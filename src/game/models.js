// Loads the finished creature models listed in data/models.json. A species without a model, or
// with one that fails to load, keeps its placeholder body, so the game always runs.
//
//   "puddleSlug": { "file": "assets/models/puddleSlug.glb", "tint": 0.15 }
//
// Models are in metres at the species' own size, stand on the floor at the origin and face +Z.
// `tint` (0 to 1) is how strongly the colour of the dominant fundamental shows through.
// Parts whose name starts with "wing" flap. Each is an empty node at the body with the wing inside it.

import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { clone } from 'three/addons/utils/SkeletonUtils.js';

import { LIVING, bendable, live } from './creatures/living.js';

export const DEFAULT_TINT = 0.15;
const ROOT = new URL('../../', import.meta.url);
const WHITE = new THREE.Color(0xffffff);
const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);

/** The parts that flap, with the side each one is on. A wing's own mesh sits inside its hinge. */
function findWings(body) {
  const wings = [];
  body.traverse((o) => { if (/^wing/i.test(o.name) && !o.isMesh) wings.push({ hinge: o, side: Math.sign(o.position.x) || 1 }); });
  return wings;
}

/** Sweeps the wings back and forth around their hinges. `time` is in seconds. */
export function flap(wings, time) {
  const back = 0.3 + Math.sin(time * 18) * 0.5;
  for (const { hinge, side } of wings) hinge.rotation.y = side * back;
}

export async function loadModels(base = ROOT) {
  const loaded = new Map(), problems = [];
  let list = {};
  try {
    const res = await fetch(new URL('data/models.json', base));
    if (!res.ok) throw new Error(`status ${res.status}`);
    list = (await res.json()).creatures || {};
  } catch (err) { problems.push(`data/models.json: ${err.message}`); }

  await Promise.all(Object.entries(list).map(async ([speciesId, entry]) => {
    try {
      const { scene } = await loader.loadAsync(new URL(entry.file, base).href);
      loaded.set(speciesId, { scene, tint: entry.tint ?? DEFAULT_TINT });
    } catch (err) { problems.push(`${entry.file}: ${err.message}`); }
  }));
  for (const p of problems) console.warn(`Model not loaded, using the placeholder. ${p}`);

  return {
    problems,
    has: (speciesId) => loaded.has(speciesId),
    /**
     * Bodies for one creature. They share materials, so a status can change all of them at once.
     * `skins` lists each material with the colours it returns to; the caller disposes of them.
     */
    dress(speciesId, count, color, tint = loaded.get(speciesId).tint) {
      const { scene } = loaded.get(speciesId), moves = Object.hasOwn(LIVING, speciesId), bent = [];
      scene.updateMatrixWorld(true);
      const skins = new Map(), bodies = [];
      const wash = WHITE.clone().lerp(new THREE.Color(color), tint);
      // A bent mesh needs a material of its own, because the bend is measured in the body's own space.
      const skin = (source, mesh = null) => {
        const key = moves && mesh && !/^wing/i.test(mesh.name) ? `${source.uuid} ${mesh.name}` : source;
        if (!skins.has(key)) {
          const mat = source.clone();
          if ('metalness' in mat) mat.metalness = 0; // the game has no reflections, so metal would look black
          mat.color?.multiply(wash);
          if (key !== source) bent.push(bendable(mat, speciesId, mesh.matrixWorld));
          skins.set(key, { mat, color: mat.color?.clone(), emissive: mat.emissive?.clone(), transparent: mat.transparent, opacity: mat.opacity });
        }
        return skins.get(key).mat;
      };
      for (let i = 0; i < count; i++) {
        const body = clone(scene);
        body.updateMatrixWorld(true);
        body.traverse((o) => { if (o.isMesh) o.material = Array.isArray(o.material) ? o.material.map((mat) => skin(mat)) : skin(o.material, o); });
        const holder = new THREE.Group();
        holder.add(body);
        holder.userData.wings = findWings(body);
        if (moves) holder.userData.pose = live(speciesId, body, bent, i);
        bodies.push(holder);
      }
      return { bodies, skins: [...skins.values()] };
    },
  };
}
