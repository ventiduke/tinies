// The player's body: one of three robots, in two highlight colours the player picks (look.js).
//
//   const one = createPlayer(look);      a body that stays what it is: { view, mat, joints, act, pose }
//   const me = createTraveller(look);    the one in the game: me.wear(look) changes it on the spot

import * as THREE from 'three';
import { matt } from '../scenery/kit.js';
import { ballRobot } from '../player.js';
import { createPlayerMotion } from './motion.js';
import { assemble, loadRobots, needs, robot } from './load.js';
import { lookOf, PLAIN } from './look.js';
import { paint } from './paint.js';
import { totalWeight, capacity } from '../../core/sack.js';

export { loadRobots, needs };

/** Shadows are looked up 6 cm above the ground (`normalBias` in atmosphere.js), so the shadow of a small ball starts
 *  beside it and the robot seems to float. Lowering what casts it by as much puts it back. */
function grounded() {
  const mat = new THREE.MeshDepthMaterial();
  mat.onBeforeCompile = (s) => { s.vertexShader = s.vertexShader.replace('#include <project_vertex>', 'transformed.y -= 0.06;\n#include <project_vertex>'); };
  return mat;
}

/** `look`: { body, main, second }. A robot whose file is not there gives the one on the ball. */
export function createPlayer(look = PLAIN, mat = matt({ rim: true, flatShading: true })) {
  const want = lookOf(look), file = robot(want.body), kind = file ? want.body : 'ball', ball = file ? null : ballRobot(), shape = paint(file ? file.shape : ball.shape, want), { mesh, joints } = file ? assemble(file, shape, mat) : ball.body(shape, mat);
  const view = new THREE.Group(); mesh.castShadow = mesh.receiveShadow = true; mesh.customDepthMaterial = grounded(); view.add(mesh);
  return { kind, view, mesh, mat, joints, ...createPlayerMotion({ kind, joints, how: file?.how, cape: ball?.cape(joints) }), dispose() { mesh.skeleton.dispose(); mesh.customDepthMaterial.dispose(); if (shape !== (file || ball).shape) shape.dispose(); view.removeFromParent(); } };
}

/** The player's own body. `view`, `mat` and `joints` stay the same objects when it changes. */
export function createTraveller(look) {
  const view = new THREE.Group(), mat = matt({ rim: true, flatShading: true }), joints = {}, told = []; let now = null, worn = null, asked = 0;
  function put(want) {
    const next = createPlayer(want, mat); worn = want; for (const f of told) f.off?.(); now?.dispose(); now = next;
    for (const k in joints) delete joints[k]; Object.assign(joints, next.joints); view.add(next.view); for (const f of told) f.on();
  }
  put(lookOf(look));
  return {
    view, mat, joints, act: (name) => now.act(name), pose: (s) => now.pose(s),
    get kind() { return now.kind; }, get look() { return worn; },
    /** For what hangs on its joints: `on` puts it there, now and after each change, and `off` takes it away before. */
    hang(on, off) { told.push({ on, off }); on(); },
    /** Another robot or other colours, at once if it is there, else as soon as it has come. */
    async wear(want) { const mine = ++asked, next = lookOf(want); worn = next; if (needs(next.body)) await loadRobots(); if (mine === asked) put(next); },
  };
}

const clamp = (k) => Math.max(0, Math.min(1, k));
/** How full the sack is, and how upset what is in it, both 0 to 1. */
export function sackState(db, sim) {
  const items = sim.sack.items, worst = items.reduce((k, it) => Math.max(k, it.agitation || 0), 0);
  return { load: clamp(totalWeight(sim.sack) / capacity(db, sim.sack)), upset: clamp(worst) };
}
