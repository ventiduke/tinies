// The nature library: trees, plants, rocks, ruins and sky pieces made in Blender (art/blender/nature/).
//
//   const nature = await loadNature(['trees', 'rocks']);           // only the groups you need
//   scene.add(nature.spread('oak1', items, { season: 'autumn' }));  // items: { at, turn, lean, size, tint }
//
// nature.html shows every piece. NATURE.md says how to use them and how to make more. A group that fails to
// load gives simple shapes of the right size, so a place never stays empty.

import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { scatter, createKit, speck } from '../scenery/kit.js';
import { natureMaterial, spinShadow } from './material.js';
import { leafColor } from './seasons.js';

const ROOT = new URL('../../../assets/nature/', import.meta.url), loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
let list = null;
const groups = new Map();

/** The list of pieces: { id, group, tags, size: [wide, high, deep], triangles, far, leaves, wind, leafy, note }. */
export const natureList = () => (list ||= fetch(new URL('list.json', ROOT)).then((r) => { if (!r.ok) throw new Error(`status ${r.status}`); return r.json(); }));

/** Plain numbers from a packed attribute. */
function plain(attribute, matrix = null) {
  const n = attribute.count, size = attribute.itemSize, out = new Float32Array(n * size), v = new THREE.Vector3();
  for (let i = 0; i < n; i++) {
    if (matrix) { v.fromBufferAttribute(attribute, i).applyMatrix4(matrix).toArray(out, i * 3); continue; }
    for (let k = 0; k < size; k++) out[i * size + k] = attribute.getComponent(i, k);
  }
  return new THREE.BufferAttribute(out, size);
}

/** A mesh from the file as the game wants it: loose triangles in metres, with flat normals. */
export function unpack(mesh) {
  mesh.updateWorldMatrix(true, false);
  const from = mesh.geometry.index ? mesh.geometry.toNonIndexed() : mesh.geometry, g = new THREE.BufferGeometry(), n = from.attributes.position.count;
  g.setAttribute('position', plain(from.attributes.position, mesh.matrixWorld));
  const c = from.attributes.color, fx = from.attributes._fx, color = new Uint8Array(n * 3), extra = new Uint8Array(n * 4), byte = (x) => Math.round(Math.min(1, Math.max(0, x)) * 255);
  for (let i = 0; i < n; i++) { for (let k = 0; k < 3; k++) color[i * 3 + k] = byte(c.getComponent(i, k)); for (let k = 0; k < 4; k++) extra[i * 4 + k] = byte(fx.getComponent(i, k)); }
  g.setAttribute('color', new THREE.BufferAttribute(color, 3, true)); g.setAttribute('fx', new THREE.BufferAttribute(extra, 4, true));
  g.computeVertexNormals();
  // Blades take the light of the ground they stand on, or half of each clump would be black.
  const N = g.attributes.normal, v = new THREE.Vector3();
  for (let i = 0; i < n; i++) if (extra[i * 4 + 3] > 127) { v.fromBufferAttribute(N, i); if (v.y < 0) v.negate(); v.multiplyScalar(0.32); v.y += 1; v.normalize(); N.setXYZ(i, v.x, v.y, v.z); }
  g.computeBoundingSphere();
  return g;
}

/** What stands in when a file does not load: a cone for a tree, a stone for the rest. */
function standIn({ id, size: [w, h, d], tags }) {
  const K = createKit(id.length * 7 + 1);
  if (tags.includes('tree')) { K.drum([[0, w * 0.05], [h * 0.3, w * 0.04]], '#7a5237', { sides: 5 }); K.drum([[h * 0.25, w * 0.4], [h, 0.01]], '#6c9a4a', { sides: 7 }); } else K.rock([w / 2, h / 2, d / 2], '#8b8f96', { sink: 0 });
  const g = K.geometry(); g.deleteAttribute('glow');
  g.setAttribute('fx', new THREE.BufferAttribute(new Uint8Array(g.attributes.position.count * 4), 4, true)); g.computeBoundingSphere();
  return g;
}

const load = (group) => {
  if (!groups.has(group)) {
    groups.set(group, loader.loadAsync(new URL(`${group}.glb`, ROOT).href).then(({ scene }) => {
      const meshes = new Map(); scene.traverse((o) => { if (o.isMesh) meshes.set(o.name || o.parent.name, o); if (o.isMesh && o.parent?.name) meshes.set(o.parent.name, o); });
      return meshes;
    }).catch((err) => { console.warn(`Nature: ${group}.glb did not load, using simple shapes. ${err.message}`); return new Map(); }));
  }
  return groups.get(group);
};

/** Loads the groups named, or all of them. Asking twice costs nothing. */
export async function loadNature(wanted = null) {
  const all = await natureList(), names = wanted || [...new Set(all.map((p) => p.group))], files = new Map(await Promise.all(names.map(async (g) => [g, await load(g)])));
  const info = new Map(all.filter((p) => files.has(p.group)).map((p) => [p.id, p])), shapes = new Map();
  const look = (id) => { const p = info.get(id); if (!p) throw new Error(`nature has no "${id}" in ${names.join(', ')}`); return p; };

  /** The parts of a piece that turn or are made of glass: how to finish the mesh of each. */
  const parts = (id, far, { cast, receive, ...options }) => (files.get(look(id).group).size ? look(id).parts || [] : []).map(({ name, axis, speed, at, glass }) => {
    const spin = axis && { axis, speed, at };
    return Object.assign((mesh) => { mesh.castShadow = cast && !glass; mesh.receiveShadow = receive; mesh.name = `${id}+${name}`; if (spin) { mesh.customDepthMaterial = spinShadow(spin); mesh.frustumCulled = false; } if (glass) mesh.renderOrder = 2; return mesh; }, { shape: lib.shape(id, far, name), material: lib.material(id, { ...options, ...(spin ? { spin } : {}), ...(glass ? { glass } : {}) }) });
  });

  const lib = {
    list: [...info.values()],
    info: look,
    has: (id) => info.has(id),
    /** Pieces with every one of these tags, as ids. */
    find: (...tags) => lib.list.filter((p) => tags.every((t) => p.tags.includes(t) || p.group === t)).map((p) => p.id),
    /** The geometry of a piece. `far` gives the light version for distances over about 40 m, if it has one. */
    shape(id, far = false, part = '') {
      const p = look(id), key = (far && p.far ? `${id}_far` : id) + (part && `+${part}`);
      if (!shapes.has(key)) { const mesh = files.get(p.group).get(key); shapes.set(key, mesh ? unpack(mesh) : part ? new THREE.BufferGeometry() : standIn(p)); }
      return shapes.get(key);
    },
    /** Has a shape been asked for before? The first time takes a moment. */
    unpacked: (id, far = false) => shapes.has(far && look(id).far ? `${id}_far` : id),
    /** The material that suits a piece. Options go to natureMaterial. */
    material: (id, options = {}) => { const p = look(id); return natureMaterial({ wind: p.wind || 0, leafy: !!p.leafy, rim: p.leaves !== 'grass', ...options }); },
    /** One piece as a mesh of its own. Parts that turn or are made of glass hang on it as children. */
    mesh(id, { far = false, cast = true, receive = true, ...options } = {}) {
      const mesh = new THREE.Mesh(lib.shape(id, far), lib.material(id, options)); mesh.castShadow = cast; mesh.receiveShadow = receive; mesh.name = id;
      for (const p of parts(id, far, { cast, receive, ...options })) mesh.add(p(new THREE.Mesh(p.shape, p.material)));
      return mesh;
    },
    /**
     * Many copies in one draw call. Items: { at: [x, y, z], turn, lean, size, tint }. With a `season`, copies
     * without a tint get a leaf colour of that season.
     */
    spread(id, items, { season = null, far = false, cast = true, receive = true, ...options } = {}) {
      const kind = look(id).leaves, colored = season && kind ? items.map((it, i) => (it.tint ? it : { ...it, tint: leafColor(kind, season, speck(it.at[0], it.at[2], i)) })) : items;
      const mesh = scatter(lib.shape(id, far), lib.material(id, options), colored, { cast, receive }); mesh.name = id;
      for (const p of parts(id, far, { cast, receive, ...options })) mesh.add(p(scatter(p.shape, p.material, colored)));
      return mesh;
    },
  };
  return lib;
}
