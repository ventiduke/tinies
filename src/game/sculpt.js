// Low-poly shapes with one flat colour per facet, for things modelled in code.
//
// A sculpture collects shapes and gives back one geometry. Each shape belongs to a joint, so a whole
// creature is a single draw call and its joints can still turn. The bends are rigid: every corner
// follows exactly one joint, which suits hard facets.

import * as THREE from 'three';

const v3 = (p) => (p.isVector3 ? p : new THREE.Vector3(...p));

export function createSculpture() {
  const position = [], color = [], skin = [], glow = [], joints = [];
  const c = new THREE.Color(), m = new THREE.Matrix4();
  let shine = 0, origin = null;

  /** A joint, placed in the model's own space. Shapes made with it turn around that point. */
  function joint(name, at = [0, 0, 0], parent = null) {
    joints.push({ name, at: v3(at).clone(), parent });
    return joints.length - 1;
  }

  /**
   * One flat facet of three or more corners, listed anticlockwise as seen from outside. `bone` is a joint, or
   * for cloth a list with one entry for each corner: a joint, or up to four [joint, share].
   */
  function facet(points, paint, bone = 0, place = null) {
    c.set(paint);
    let at = place ? points.map((p) => v3(p).clone().applyMatrix4(place)) : points.map(v3);
    if (origin) at = at.map((p) => p.clone().applyMatrix4(origin));
    for (let i = 1; i < at.length - 1; i++) for (const k of [0, i, i + 1]) {
      const p = at[k]; position.push(p.x, p.y, p.z); color.push(c.r, c.g, c.b); skin.push(Array.isArray(bone) ? bone[k] : bone); glow.push(shine);
    }
  }

  /** Shapes made inside `make` give off light: 0 is none, 1 is their own colour at full strength. */
  function lit(strength, make) { const before = shine; shine = strength; make(); shine = before; }

  /** Shapes made inside `make` are placed relative to `matrix`. */
  function within(matrix, make) { const before = origin; origin = before ? before.clone().multiply(matrix) : matrix; make(); origin = before; }

  /** Joins rows of points into facets. `paint(row, column)` gives each facet its colour; null leaves a hole. */
  function skinRows(rows, paint, { bone = 0, place = null, closed = true } = {}) {
    for (let r = 0; r < rows.length - 1; r++) {
      const a = rows[r], b = rows[r + 1], n = Math.max(a.length, b.length), last = closed ? n : n - 1;
      for (let i = 0; i < last; i++) {
        const col = paint(r, i);
        if (col == null) continue;
        const j = (i + 1) % n;
        if (a.length === 1) facet([a[0], b[i], b[j]], col, bone, place);
        else if (b.length === 1) facet([a[i], b[0], a[j]], col, bone, place);
        else facet([a[i], b[i], b[j], a[j]], col, bone, place);
      }
    }
  }

  /** A ball, stretched by `size` (three half-widths). Its poles point along the Y axis of `place`. */
  function ball(size, paint, { sides = 10, rows = 7, ...rest } = {}) {
    const list = [];
    for (let r = 0; r <= rows; r++) {
      const t = (r / rows) * Math.PI, y = Math.cos(t) * size[1], s = Math.sin(t);
      list.push(r === 0 || r === rows ? [new THREE.Vector3(0, y, 0)] : Array.from({ length: sides }, (_, i) => {
        const a = ((i + 0.5) / sides) * Math.PI * 2;
        return new THREE.Vector3(Math.sin(a) * s * size[0], y, Math.cos(a) * s * size[2]);
      }));
    }
    skinRows(list, typeof paint === 'function' ? paint : () => paint, rest);
  }

  /** A tube through `points`, with its thickness at each one. The ends are closed. */
  function tube(points, widths, paint, { sides = 6, turn = 0.5, ...rest } = {}) {
    const p = points.map(v3), rows = [];
    const side = new THREE.Vector3(), up = new THREE.Vector3(), dir = new THREE.Vector3();
    p.forEach((at, k) => {
      dir.copy(p[Math.min(k + 1, p.length - 1)]).sub(p[Math.max(k - 1, 0)]).normalize();
      // Carry the last ring's direction along the tube, so it bends without twisting.
      if (k === 0) up.set(0, 1, 0).addScaledVector(dir, -dir.y); else up.addScaledVector(dir, -up.dot(dir));
      if (up.lengthSq() < 1e-4) up.set(0, 0, 1).addScaledVector(dir, -dir.z);
      side.crossVectors(up.normalize(), dir);
      rows.push(Array.from({ length: sides }, (_, i) => {
        const a = -((i + turn) / sides) * Math.PI * 2;
        return at.clone().addScaledVector(side, Math.cos(a) * widths[k]).addScaledVector(up, Math.sin(a) * widths[k]);
      }));
    });
    skinRows([[p[0]], ...rows, [p[p.length - 1]]], typeof paint === 'function' ? paint : () => paint, rest);
  }

  /** The finished geometry. Flat shading comes from the material, so no normals are needed. */
  function geometry() {
    const g = new THREE.BufferGeometry(), n = skin.length;
    g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(color, 3));
    g.computeVertexNormals();
    if (glow.some((k) => k > 0)) g.setAttribute('glow', new THREE.Float32BufferAttribute(glow, 1));
    if (joints.length) {
      const index = new Uint16Array(n * 4), weight = new Float32Array(n * 4);
      for (let i = 0; i < n; i++) (Array.isArray(skin[i]) ? skin[i] : [[skin[i], 1]]).forEach(([bone, share], k) => { index[i * 4 + k] = bone; weight[i * 4 + k] = share; });
      g.setAttribute('skinIndex', new THREE.BufferAttribute(index, 4));
      g.setAttribute('skinWeight', new THREE.BufferAttribute(weight, 4));
    }
    return g;
  }

  /** A body that uses a finished geometry, with its joints by name. Make one per creature. */
  function body(geo, material) {
    const bones = joints.map((j) => { const b = new THREE.Bone(); b.name = j.name; return b; }), byName = {};
    joints.forEach((j, i) => {
      bones[i].position.copy(j.at);
      if (j.parent != null) { bones[i].position.sub(joints[j.parent].at); bones[j.parent].add(bones[i]); }
      bones[i].userData.rest = bones[i].position.clone();
      byName[j.name] = bones[i];
    });
    const mesh = new THREE.SkinnedMesh(geo, material);
    joints.forEach((j, i) => { if (j.parent == null) mesh.add(bones[i]); });
    // Joints start unturned, so undoing their rest position is all the binding there is to do.
    mesh.bind(new THREE.Skeleton(bones, joints.map((j) => new THREE.Matrix4().makeTranslation(j.at.clone().negate()))), new THREE.Matrix4());
    mesh.frustumCulled = false; // its limits are those of the unposed shape
    return { mesh, joints: byName };
  }

  /** A place to put a shape: moved, then turned, then scaled. */
  const place = (at = [0, 0, 0], turn = [0, 0, 0], scale = [1, 1, 1]) =>
    m.compose(v3(at), new THREE.Quaternion().setFromEuler(new THREE.Euler(...turn)), v3(scale)).clone();

  return { joint, facet, skinRows, ball, tube, lit, within, geometry, body, place };
}

/** A colour nudged lighter or darker, so facets of one colour still tell apart. `k` is -1 to 1. */
export function shade(color, k) {
  const c = new THREE.Color(color);
  return k >= 0 ? c.lerp(new THREE.Color('#ffffff'), k) : c.multiplyScalar(1 + k);
}

/** The same "random" number for the same place every time, 0 to 1. */
export const speck = (a, b = 0, c = 0) => { const s = Math.sin(a * 127.1 + b * 311.7 + c * 74.7) * 43758.5453; return s - Math.floor(s); };
