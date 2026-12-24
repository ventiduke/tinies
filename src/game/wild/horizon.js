// What stands on the horizon of a trip, and the clouds over it: mountains, mesas and volcanoes of the nature library, all
// round, each kind over the country that lies that way. Nobody ever gets there. Drawn with the colours of the sky
// (scenery/atmosphere.js), so they follow the hour and the weather.
//
//   const far = createHorizon(nature, air.uniforms); scene.add(far.group);
//   far.follow(camera, time, dt, world, at);             // every frame

import * as THREE from 'three';
import { seeded, speck } from '../scenery/kit.js';
import { createCurtains, createMoon, createRainbow, createShootingStars } from '../nature/sky.js';

/** Which mountains stand where a country lies: [piece, size]. Big ones behind, low ones between them. */
const STANDS = {
  meadow: [['peak1', 1.7], ['hills1', 1.7], ['peak2', 1.75], ['hills2', 1.6]], forest: [['hills1', 1.9], ['peak3', 1.6], ['hills2', 1.9], ['ridge1', 1.4]], autumn: [['ridge1', 1.5], ['hills2', 1.8], ['peak3', 1.5], ['hills1', 1.8]],
  pine: [['peak2', 1.9], ['ridge1', 1.8], ['peak1', 1.8], ['peak3', 1.8]], snow: [['peak1', 2], ['peak2', 2], ['ridge1', 1.9], ['peak3', 2]], marsh: [['hills1', 1.6], ['hills2', 1.5], ['ridge1', 1.1], ['hills1', 1.5]],
  desert: [['mesa2', 1.5], ['ridge2', 1.4], ['mesa1', 1.15], ['mesa2', 1.2]], ash: [['volcano1', 1.5], ['ridge2', 1.6], ['peak3', 1.5], ['ridge2', 1.4]], coast: [null, ['hills2', 0.9], null, null],
  city: [['highrise1', 1.25], ['highrise2', 1.5], ['hills2', 1.5], ['highrise1', 1.6]],
};
const SLOTS = 15, AWAY = 330, ASKS = 520, SINK = 0.16, TALL = 1.3; // how many stand round, how far off, how far ahead they ask what country lies there, and how fast they rise (a second)

const FACES = /* glsl */`attribute vec3 color; attribute vec4 fx; varying vec3 vC, vN, vAt; varying float vGlow;
  void main() { mat4 m = modelMatrix * instanceMatrix; vC = pow( color, vec3( 0.4545 ) ); vGlow = fx.x; vN = normalize( mat3( m ) * normal ); vec4 p = m * vec4( position, 1.0 ); vAt = p.xyz; gl_Position = projectionMatrix * viewMatrix * p;
    // Behind everything that is really there, whatever the numbers say.
    gl_Position.z = gl_Position.w * ( 0.996 + 0.0039 * gl_Position.z / gl_Position.w ); }`;
const plain = (uniforms, fragmentShader) => new THREE.ShaderMaterial({ uniforms, vertexShader: FACES, fragmentShader, fog: false });

export function createHorizon(nature, u) {
  const group = new THREE.Group(), rand = seeded(77), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), S = new THREE.Vector3(), P = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0);

  // ---- Clouds: `cover` says how many show. They grow and shrink, they never pop up. -------------------------------------
  const cloudMat = plain(u, `varying vec3 vC, vN, vAt; uniform vec3 cloud, cloudShade, haze, glow, sunAt; uniform float flash, glowSize; void main() {
    vec3 n = normalize( vN ), to = normalize( vAt - cameraPosition ); float k = smoothstep( -0.75, 0.55, dot( n, normalize( sunAt * 0.6 + vec3( 0.0, 1.0, 0.0 ) ) ) ); vec3 c = mix( cloudShade, cloud, k );
    float near = max( 0.0, dot( to, normalize( vec3( sunAt.x, sunAt.y * 0.55, sunAt.z ) ) ) ), edge = 1.0 - abs( dot( n, to ) ); c = mix( c, glow, min( 0.85, 0.75 * pow( near, 5.0 ) * ( 0.2 + 0.9 * edge ) * glowSize ) );
    c = mix( c, haze, 0.55 * ( 1.0 - smoothstep( 0.06, 0.3, to.y ) ) ); gl_FragColor = vec4( min( c + flash * 0.35, 1.0 ), 1.0 ); }`);
  const kinds = ['cloud1', 'cloud2', 'cloud3', 'cloudbank1', 'wisp1'].filter((id) => nature.has(id)), byKind = new Map(kinds.map((k) => [k, []])), clouds = new THREE.Group(), drifting = []; let covered = -1;
  for (let i = 0; i < 54; i++) {
    const kind = ['cloud1', 'cloud2', 'cloud3', 'cloudbank1', 'cloud2', 'wisp1', 'cloud1'][i % 7], high = kind === 'wisp1', a = i * 2.39996 + rand.range(-0.2, 0.2), r = rand.range(250, 400), y = high ? rand.range(170, 240) : rand.range(62, 150), s = rand.range(4.6, 9) * (kind === 'cloudbank1' ? 0.8 : 1);
    byKind.get(kind)?.push({ at: new THREE.Vector3(Math.sin(a) * r, y, Math.cos(a) * r), turn: a, size: s, rank: (i + 0.5) / 36 });
  }
  for (const [kind, all] of byKind) { if (!all.length) continue; const m = new THREE.InstancedMesh(nature.shape(kind), cloudMat, all.length); m.renderOrder = -28.6; m.userData.all = all; clouds.add(m); drifting.push(m); }
  function spread() {
    const cover = u.cover.value; if (Math.abs(cover - covered) < 0.004) return; covered = cover;
    for (const m of drifting) { let n = 0; for (const it of m.userData.all) { const k = Math.min(1, Math.max(0, (cover - it.rank) * 7 + 0.5)); if (k > 0) m.setMatrixAt(n++, M.compose(it.at, Q.setFromAxisAngle(UP, it.turn), S.setScalar(it.size * (0.35 + 0.65 * k) * Math.min(1, k * 4)))); } m.count = n; m.instanceMatrix.needsUpdate = true; }
  }

  // ---- Mountains ---------------------------------------------------------------------------------------------------------
  const landMat = plain(u, `varying vec3 vC, vN, vAt; varying float vGlow; uniform vec3 farLight, farShade, haze, sunAt; uniform float veil, flash, night; void main() {
    float k = smoothstep( -0.15, 0.85, dot( normalize( vN ), sunAt ) ); vec3 own = mix( vC, dot( vC, vec3( 0.3, 0.6, 0.1 ) ) * vec3( 0.8, 1.0, 1.15 ), 0.45 * night ); vec3 c = own * mix( farShade, farLight, k );
    float low = 1.0 - smoothstep( -4.0, 30.0, vAt.y - cameraPosition.y ), d = length( vAt.xz - cameraPosition.xz ); c = mix( c, haze, clamp( veil + smoothstep( 180.0, 700.0, d ) * 0.4 + 0.6 * low, 0.0, 1.0 ) ); c = mix( c, vC * 1.1, vGlow * 0.8 ); gl_FragColor = vec4( min( c + flash * 0.12, 1.0 ), 1.0 ); }`);
  const ids = [...new Set(Object.values(STANDS).flat().filter(Boolean).map(([id]) => id))].filter((id) => nature.has(id)), meshes = new Map(ids.map((id) => { const m = new THREE.InstancedMesh(nature.shape(id, true), landMat, SLOTS); m.count = 0; m.renderOrder = -28.4; return [id, m]; })), land = new THREE.Group(); land.add(...meshes.values());
  const slots = Array.from({ length: SLOTS }, (_, i) => ({ a: ((i + 0.6 * (speck(i, 3) - 0.5)) / SLOTS) * Math.PI * 2, r: AWAY + 80 * (i % 2) + 40 * speck(i, 4), turn: (speck(i, 5) - 0.5) * 0.7, size: 0.85 + 0.35 * speck(i, 6), up: 0, is: null, want: null })); let asked = 0, still = false;
  /** What should stand in a direction: by the country out there. Out at sea there is nothing. */
  const wanted = (world, at, s, i) => { const x = at[0] + Math.sin(s.a) * ASKS, z = at[2] - Math.cos(s.a) * ASKS, here = world.regions.at(x, z); return here.inland < 20 ? null : STANDS[here.top][i % 4]; };

  const curtains = createCurtains(u.aurora, 0.55), stars = createShootingStars(), bow = createRainbow(), moon = createMoon(nature, u, new THREE.Vector3(0, 0, 1)), moonAt = new THREE.Vector3(); for (const m of moon.children) m.renderOrder = -28.9; for (const c of curtains) c.renderOrder = -28.8; stars.group.renderOrder = -28.8; bow.group.renderOrder = -28.2; bow.group.material.uniforms.strength.value = 0; bow.group.visible = false;
  group.add(moon, clouds, land, ...curtains, stars.group, bow.group); group.traverse((o) => { o.frustumCulled = false; });
  return {
    group,
    /** 0 to 1: a rainbow opposite the sun. */
    set rainbow(k) { bow.group.material.uniforms.strength.value = 0.34 * k; bow.group.visible = k > 0.01; },
    /** `now` puts everything in place at once, for the start of a trip. */
    follow(camera, time, dt, world, at, toSun, now = false) {
      const p = camera.position, out = Math.hypot(p.x, p.z), lag = (60 * Math.tanh(out / 200)) / Math.max(out, 0.001), lift = Math.max(0, p.y - 4) * 0.85; spread();
      clouds.position.set(p.x * (1 - lag / 2), lift, p.z * (1 - lag / 2)); clouds.rotation.y = time * 0.0026; land.position.set(p.x * (1 - lag), lift - 6, p.z * (1 - lag)); for (const c of curtains) { c.position.set(p.x, lift, p.z); c.visible = u.aurora.value > 0.02; }
      moon.visible = u.moon.value > 0.01; if (moon.visible) { const side = u.disc.value > 0 ? -1 : 1; moon.position.copy(moonAt.set(toSun.x * side, Math.abs(toSun.y) * 0.5, toSun.z * side) // at dusk it comes up across from the sun
        .normalize()).multiplyScalar(560).add(p); moon.lookAt(p); moon.drift(time); }
      stars.update(camera, time); stars.group.visible &&= u.night.value > 0.7; if (bow.group.visible) bow.update(camera, toSun);
      if ((asked -= dt) <= 0 || now) { asked = 1.5; slots.forEach((s, i) => { s.want = wanted(world, at, s, i); if (now) { s.is = s.want; s.up = s.is ? 1 : 0; } }); still = false; }
      if (still && !now) return; still = true;
      for (const m of meshes.values()) m.count = 0;
      for (const s of slots) { // one sinks behind the haze before the next one rises
        const same = s.is?.[0] === s.want?.[0], goal = same && s.is ? 1 : 0; if (s.up !== goal) { s.up += Math.max(-SINK * dt, Math.min(SINK * dt, goal - s.up)); still = false; } if (!same && s.up <= 0) { s.is = s.want; still = false; }
        const m = s.is && s.up > 0 && meshes.get(s.is[0]); if (!m) continue; const k = s.up * s.up * (3 - 2 * s.up), size = s.is[1] * s.size; m.setMatrixAt(m.count++, M.compose(P.set(Math.sin(s.a) * s.r, 0, -Math.cos(s.a) * s.r), Q.setFromAxisAngle(UP, -s.a + s.turn), S.set(size, size * TALL * k, size))); m.instanceMatrix.needsUpdate = true;
      }
    },
    dispose() { group.removeFromParent(); for (const m of [...drifting, ...meshes.values()]) m.dispose(); },
  };
}
