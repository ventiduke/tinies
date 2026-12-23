// The placeholder body of a creature: a primitive for its way of moving, with a dark nose that
// shows where its front is. Used until the species has a model, and on the model page for scale.

import * as THREE from 'three';

const sphere = new THREE.SphereGeometry(1, 14, 10);
const geoms = {
  walk: sphere,
  crawl: sphere,
  fly: new THREE.OctahedronGeometry(1, 0),
  burrow: new THREE.CylinderGeometry(0.7, 1, 1.6, 10),
  float: sphere,
};
const bodyScale = { walk: [1, 0.85, 1.15], crawl: [1.05, 0.5, 1.4], fly: [1, 0.55, 1.3], burrow: [0.8, 0.8, 0.8], float: [1, 1, 1] };
const noseGeo = new THREE.SphereGeometry(0.28, 8, 6);
const wingGeo = new THREE.BoxGeometry(2.6, 0.06, 0.7);
const dark = new THREE.MeshStandardMaterial({ color: 0x15171c, roughness: 0.6 });

/** One body, standing on the floor and facing +Z. */
export function placeholderBody(loco, size, mat) {
  const u = new THREE.Group();
  const body = new THREE.Mesh(geoms[loco] || sphere, mat);
  body.scale.set(...bodyScale[loco].map((s) => s * size));
  body.position.y = size * bodyScale[loco][1];
  const nose = new THREE.Mesh(noseGeo, dark);
  nose.scale.setScalar(size);
  nose.position.set(0, size * bodyScale[loco][1] * 1.1, size * bodyScale[loco][2] * 0.9);
  u.add(body, nose);
  if (loco === 'fly') {
    const wing = new THREE.Mesh(wingGeo, new THREE.MeshStandardMaterial({ color: 0xffffff, transparent: true, opacity: 0.55 }));
    wing.scale.setScalar(size); wing.position.y = size * 0.7;
    u.add(wing); u.userData.wing = wing;
  }
  return u;
}
