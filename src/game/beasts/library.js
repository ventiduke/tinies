// Creatures, monsters and machines made in Blender (art/blender/nature/gentle.py, monsters.py, machines.py).
//
//   const beasts = await loadBeasts(['gentle']);               // only the groups you need
//   const fox = beasts.make('fox', { coat: 'snow' });          // { group, joints, motion, pose }
//   scene.add(fox.group); fox.motion.pace = 1; fox.motion.walked += 0.02; fox.pose();
//
// wander.js lets them walk about by themselves. creatures.html shows them all. NATURE.md says how to use them.
// A group that fails to load gives plain egg shapes of the right size, so a scene never breaks.

import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { createKit, matt } from '../scenery/kit.js';
import { createMotion } from '../creatures/motion.js';
import { unpack } from '../nature/library.js';
import { COATS } from './coats.js';
import { poseBeast, study } from './pose.js';

const ROOT = new URL('../../../assets/beasts/', import.meta.url), loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder), files = new Map();
let list = null;

/** Every creature: { id, group, tags, size: [wide, high, long], triangles, note, plan, main, how, joints }. */
export const beastList = () => (list ||= fetch(new URL('list.json', ROOT)).then((r) => { if (!r.ok) throw new Error(`status ${r.status}`); return r.json(); }));

const load = (group) => {
  if (!files.has(group)) files.set(group, loader.loadAsync(new URL(`${group}.glb`, ROOT).href).then(({ scene }) => { const out = new Map(); scene.traverse((o) => { if (o.isMesh) for (const n of [o.name, o.parent?.name]) if (n) out.set(n, o); }); return out; }).catch((err) => { console.warn(`Beasts: ${group}.glb did not load, using simple shapes. ${err.message}`); return new Map(); }));
  return files.get(group);
};

/** What stands in when a file does not load. */
function standIn({ size: [w, h, d], main }) {
  const K = createKit(5); K.ball([w * 0.35, h * 0.45, d * 0.3], main, { at: [0, h * 0.45, 0], sides: 8, rows: 6 }); const g = K.geometry(), n = g.attributes.position.count;
  g.setAttribute('fx', new THREE.BufferAttribute(new Uint8Array(n * 4), 4, true)); return g;
}

/** The shape as a skinned body wants it: `fx` holds the light it gives off, its joint, and how bright the coat is there. */
function skin(geometry) {
  const fx = geometry.attributes.fx, n = fx.count, index = new Uint16Array(n * 4), weight = new Float32Array(n * 4), glow = new Float32Array(n);
  for (let i = 0; i < n; i++) { index[i * 4] = Math.round(fx.getY(i) * 255); weight[i * 4] = 1; glow[i] = fx.getX(i); }
  geometry.setAttribute('skinIndex', new THREE.BufferAttribute(index, 4)); geometry.setAttribute('skinWeight', new THREE.BufferAttribute(weight, 4)); geometry.setAttribute('glow', new THREE.BufferAttribute(glow, 1));
  return geometry;
}

/** A little more light from the sky than the plain material, because the shade in their corners is painted on already. */
function sky(mat) {
  const base = mat.onBeforeCompile, key = mat.customProgramCacheKey();
  mat.onBeforeCompile = (s) => { base(s); s.fragmentShader = s.fragmentShader.replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\nreflectedLight.indirectDiffuse *= 1.4;'); };
  mat.customProgramCacheKey = () => `${key} beast`; return mat;
}

function wear(geometry, color) {
  const g = geometry.clone(), c = g.attributes.color, fx = g.attributes.fx, k = new THREE.Color(color);
  for (let i = 0; i < c.count; i++) { const p = fx.getZ(i) / 0.6; if (p > 0.02) c.setXYZ(i, Math.min(1, k.r * p), Math.min(1, k.g * p), Math.min(1, k.b * p)); }
  return g;
}

export async function loadBeasts(wanted = null) {
  const all = await beastList(), names = wanted || [...new Set(all.map((p) => p.group))], loaded = new Map(await Promise.all(names.map(async (g) => [g, await load(g)])));
  const info = new Map(all.filter((p) => loaded.has(p.group)).map((p) => [p.id, p])), shapes = new Map(), known = new Map(), mats = new Map();
  const look = (id) => { const p = info.get(id); if (!p) throw new Error(`there is no creature "${id}" in ${names.join(', ')}`); return p; };

  const lib = {
    list: [...info.values()], info: look, has: (id) => info.has(id),
    /** Creatures with every one of these tags, as ids. */
    find: (...tags) => lib.list.filter((p) => tags.every((t) => p.tags.includes(t) || p.group === t)).map((p) => p.id),
    /** The shape in one coat: a name from coats.js or any colour. Shared by all who wear it. */
    shape(id, coat = null) {
      const key = `${id} ${coat || ''}`, p = look(id);
      if (!shapes.has(key)) { const mesh = coat ? null : loaded.get(p.group).get(id); shapes.set(key, coat ? wear(lib.shape(id), COATS[coat] || coat) : skin(mesh ? unpack(mesh) : standIn(p))); }
      return shapes.get(key);
    },
    /** A material of the kind the game's own creatures have. With `own`, one nobody else uses, to colour or fade it. */
    material(id, { own = false } = {}) {
      const { glass } = look(id).how, key = glass || 0, make = () => sky(matt({ side: THREE.DoubleSide, rim: true, ...(glass ? { transparent: true, opacity: glass } : {}) }));
      if (own) return make(); if (!mats.has(key)) mats.set(key, make()); return mats.get(key);
    },
    /** One living creature. Call `pose()` every frame after changing `motion`. */
    make(id, { coat = null, size = 1, cast = true, own = false, offset = 0 } = {}) {
      const p = look(id); if (!known.has(id)) known.set(id, study(p));
      const B = known.get(id), bones = p.joints.map(([name]) => Object.assign(new THREE.Bone(), { name })), joints = {}, group = new THREE.Group(), mesh = new THREE.SkinnedMesh(lib.shape(id, coat), lib.material(id, { own }));
      p.joints.forEach(([name, at, parent], i) => { const b = bones[i]; b.position.set(...at); if (parent >= 0) { const [x, y, z] = p.joints[parent][1]; b.position.x -= x; b.position.y -= y; b.position.z -= z; bones[parent].add(b); } else mesh.add(b); b.userData.rest = b.position.clone(); joints[name] = b; });
      mesh.bind(new THREE.Skeleton(bones, p.joints.map(([, at]) => new THREE.Matrix4().makeTranslation(-at[0], -at[1], -at[2]))), new THREE.Matrix4());
      mesh.frustumCulled = false; mesh.castShadow = cast; mesh.receiveShadow = false; mesh.name = id; group.add(mesh); group.scale.setScalar(size); group.name = id;
      const beast = { id, info: p, group, mesh, joints, size, motion: createMotion(offset), pose(m = beast.motion) { poseBeast(joints, B, p.plan, m); }, dispose() { mesh.skeleton.dispose(); if (own) mesh.material.dispose(); group.removeFromParent(); } };
      beast.pose(); return beast;
    },
    /** The same creature in the form `creatures/index.js` keeps its own in, so the game can use one: see CREATURES.md. */
    kind: (id, options = {}) => ({ material: () => lib.material(id, { own: true }), build(mat) { const { mesh, joints } = lib.make(id, options); mesh.material = mat; mesh.removeFromParent(); mesh.scale.setScalar(options.size || 1); return { mesh, joints }; }, pose: (joints, m) => poseBeast(joints, known.get(id), look(id).plan, m) }),
  };
  return lib;
}

export { COATS };
