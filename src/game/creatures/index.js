// Creatures modelled in code. They answer the same questions as the loaded models (models.js), so
// the game does not need to know which kind it has.

import * as THREE from 'three';
import { DEFAULT_TINT } from '../models.js';
import { slickBeetle } from './slickBeetle.js';
import { glowworm } from './glowworm.js';
import { gnasherGrub } from './gnasherGrub.js';
import { pebbleback } from './pebbleback.js';
import { gloomwisp } from './gloomwisp.js';
import { bristleback } from './bristleback.js';
import { puddler } from './puddler.js';
import { nibblerSwarm } from './nibbler.js';

const CODED = { slickBeetle, glowworm, gnasherGrub, pebbleback, gloomwisp, bristleback, puddler, nibblerSwarm };
const WHITE = new THREE.Color(0xffffff);

/** The loaded models, plus the coded creatures named in `ids` and those from the library (`guests.js`). */
export function withCoded(models, ids = Object.keys(CODED), guests = {}) {
  const own = (id) => (ids.includes(id) && Object.hasOwn(CODED, id)) || Object.hasOwn(guests, id);
  return {
    ...models,
    has: (id) => own(id) || models.has(id),
    dress(id, count, color, tint = DEFAULT_TINT) {
      if (!own(id)) return models.dress(id, count, color);
      const kind = CODED[id] || guests[id], mat = kind.material(), bodies = [];
      mat.color.copy(WHITE).lerp(new THREE.Color(color), tint);
      for (let i = 0; i < count; i++) {
        const holder = new THREE.Group(), { mesh, joints } = kind.build(mat);
        holder.add(mesh);
        holder.userData.wings = [];
        // Each of a swarm keeps its own time, so they never move as one.
        const own = {};
        mesh.rotation.y = count > 2 ? Math.sin(i * 2.4) * 0.3 : 0;
        holder.userData.pose = (motion) => { Object.assign(own, motion); own.offset += i * 1.37; own.walked += i * 0.19; kind.pose(joints, own); };
        bodies.push(holder);
      }
      return { bodies, skins: [{ mat, color: mat.color.clone(), emissive: mat.emissive.clone(), transparent: false, opacity: 1 }] };
    },
  };
}
