// Weather: rain with splashes, snow, leaves, petals, ash, dust, mist, fireflies and lightning. All of it moves
// on the graphics card, in a box that travels with the camera, so it costs one draw call for each kind.
//
//   const weather = createWeather(); scene.add(weather.group);
//   weather.set('storm', sky);             // also wets the land, raises the wind and changes the sky
//   weather.update(camera, time, sky);     // every frame

import * as THREE from 'three';
import { seeded, shared, speck } from '../scenery/kit.js';
import { LAND, landUniforms } from '../heights.js';
import { climate } from './material.js';
import { WEATHERS } from './recipes.js';

export { WEATHERS };

/** The kinds of things in the air. `fall` and `blow` are metres a second, `box` how wide and high the space is. */
const KINDS = {
  rain: { shape: 'streak', count: 2600, box: [30, 16], size: [0.012, 0.42], colors: ['#c4d8e8'], alpha: 0.5, fall: 15, blow: 1.5 },
  flakes: { shape: 'dot', count: 3200, box: [34, 17], size: [0.035, 0.035], colors: ['#ffffff', '#eef5ff'], alpha: 0.95, fall: 1.15, blow: 0.7, sway: 0.5 },
  gale: { shape: 'streak', count: 900, box: [34, 14], size: [0.03, 0.5], colors: ['#ffffff'], alpha: 0.5, fall: 2.5, blow: 5 },
  leaves: { shape: 'leaf', count: 170, box: [36, 14], size: [0.12, 0.17], colors: ['#d9772f', '#e8a83a', '#c4502c', '#f0c850'], alpha: 1, fall: 0.8, blow: 0.9, sway: 1.1 },
  petals: { shape: 'leaf', count: 340, box: [32, 12], size: [0.05, 0.07], colors: ['#f6b3cf', '#fbdbe6', '#ef9fc2'], alpha: 1, fall: 0.6, blow: 0.8, sway: 0.8 },
  ash: { shape: 'leaf', count: 420, box: [32, 13], size: [0.035, 0.05], colors: ['#6d6a68', '#8f8a86', '#ff8a3c'], alpha: 1, fall: 0.35, blow: 0.5, sway: 0.9 },
  dust: { shape: 'streak', count: 700, box: [36, 9], size: [0.022, 0.35], colors: ['#f0d8a0', '#e0be84'], alpha: 0.5, fall: 0.1, blow: 3 },
  pollen: { shape: 'dot', count: 240, box: [26, 7], size: [0.022, 0.022], colors: ['#fff6cc'], alpha: 0.75, fall: 0.06, blow: 0.22, sway: 0.7 },
  fireflies: { shape: 'spark', count: 90, box: [34, 3.4], size: [0.14, 0.14], colors: ['#d8ff7a', '#fff09a'], alpha: 1, fall: 0, blow: 0.05, sway: 1.6 },
};

const HASH = 'float hash( vec2 p ) { return fract( sin( dot( p, vec2( 127.1, 311.7 ) ) ) * 43758.5453 ); }';

/** A cloud of small things round the camera. `amount` from 0 to 1 says how many show. */
export function createFalling(kind, seed = 3) {
  const K = KINDS[kind], rand = seeded(seed + kind.length * 31), quad = new THREE.PlaneGeometry(2, 2), geo = new THREE.InstancedBufferGeometry(), seeds = [], colors = [], c = new THREE.Color();
  geo.index = quad.index; geo.setAttribute('position', quad.attributes.position);
  for (let i = 0; i < K.count; i++) { seeds.push(rand(), rand(), rand(), rand()); c.set(rand.pick(K.colors)).convertLinearToSRGB(); colors.push(c.r, c.g, c.b); }
  geo.setAttribute('iSeed', new THREE.InstancedBufferAttribute(new Float32Array(seeds), 4)); geo.setAttribute('iColor', new THREE.InstancedBufferAttribute(new Float32Array(colors), 3)); geo.instanceCount = 0;
  const uniforms = { ...landUniforms, uTime: shared.time, went: { value: new THREE.Vector3() }, speed: { value: new THREE.Vector3(0, -1, 0) }, light: { value: 1 } }, shape = { streak: 0, dot: 1, leaf: 2, spark: 3 }[K.shape];
  const mat = new THREE.ShaderMaterial({
    uniforms, transparent: true, depthWrite: false, fog: false, side: THREE.DoubleSide, blending: K.shape === 'spark' ? THREE.AdditiveBlending : THREE.NormalBlending, defines: { SHAPE: shape },
    vertexShader: `attribute vec4 iSeed; attribute vec3 iColor; uniform float uTime; uniform vec3 went, speed; varying vec2 vP; varying vec4 vC;${LAND}
      void main() {
        vec3 box = vec3( ${K.box[0].toFixed(1)}, ${K.box[1].toFixed(1)}, ${K.box[0].toFixed(1)} ), mid = vec3( cameraPosition.x, max( cameraPosition.y, box.y * 0.5 - 0.4 ), cameraPosition.z );
        float own = iSeed.w * 6.283, slow = 0.75 + 0.5 * iSeed.w;
        vec3 p = iSeed.xyz * box + went * slow + ${(K.sway || 0).toFixed(2)} * vec3( sin( uTime * 0.9 * slow + own ), 0.3 * sin( uTime * 1.7 + own * 2.0 ), cos( uTime * 0.7 * slow + own * 3.0 ) );
        p = mod( p - mid + box * 0.5, box ) - box * 0.5 + mid;
        vP = position.xy; float d = distance( p, cameraPosition ); vec2 size = vec2( ${K.size[0].toFixed(3)}, ${K.size[1].toFixed(3)} ) * ( 0.7 + 0.6 * iSeed.w );
        // Gone near the ground, close to the eye, and at the edge of the box.
        float show = step( landAt( p.xz ) + 0.02, p.y ) * smoothstep( 0.5, 1.6, d ) * ( 1.0 - smoothstep( box.x * 0.36, box.x * 0.5, d ) ); vC = vec4( iColor, ${K.alpha.toFixed(2)} * show );
        vec4 v;
        #if SHAPE == 0
          vec3 dir = normalize( speed ), side = normalize( cross( dir, p - cameraPosition ) ); v = viewMatrix * vec4( p + side * position.x * size.x * ( 1.0 + d * 0.05 ) + dir * position.y * size.y, 1.0 );
        #elif SHAPE == 2
          float t = uTime * ( 1.4 + 2.0 * iSeed.x ) + own; vec3 a = normalize( vec3( cos( own ), 0.5 * sin( t * 0.6 ), sin( own ) ) ), b = normalize( cross( a, vec3( sin( t ), cos( t ), 0.4 ) ) );
          vC.rgb *= 0.74 + 0.36 * abs( normalize( cross( a, b ) ).y ); v = viewMatrix * vec4( p + a * position.y * size.y + b * position.x * size.x, 1.0 );
        #else
          v = viewMatrix * vec4( p, 1.0 ); v.xy += position.xy * size;
          #if SHAPE == 3
            vC.a *= pow( 0.5 + 0.5 * sin( uTime * ( 0.8 + iSeed.x ) + own * 5.0 ), 2.0 );
          #endif
        #endif
        gl_Position = projectionMatrix * v; if ( show <= 0.0 ) gl_Position = vec4( 2.0, 2.0, 2.0, 1.0 );
      }`,
    fragmentShader: `varying vec2 vP; varying vec4 vC; uniform float light;
      void main() {
        #if SHAPE == 0
          gl_FragColor = vec4( vC.rgb * light, vC.a * ( 1.0 - abs( vP.x ) ) * ( 1.0 - vP.y * vP.y ) );
        #elif SHAPE == 1
          gl_FragColor = vec4( vC.rgb * light, vC.a * ( 1.0 - smoothstep( 0.55, 1.0, length( vP ) ) ) );
        #elif SHAPE == 2
          if ( abs( vP.x ) + 0.62 * abs( vP.y ) * ( 1.0 + 0.4 * vP.y ) > 0.62 + 0.0 ) discard; gl_FragColor = vec4( vC.rgb * light * ( vP.x > 0.0 ? 1.0 : 0.88 ), vC.a );
        #else
          float d = max( 0.0, 1.0 - length( vP ) ); gl_FragColor = vec4( vC.rgb * ( d * d * 0.7 + smoothstep( 0.8, 0.9, d ) ) * vC.a, 1.0 );
        #endif
      }` });
  const mesh = new THREE.Mesh(geo, mat); mesh.frustumCulled = false; mesh.renderOrder = 6; mesh.visible = false; let last = null; const v = uniforms.speed.value;
  return {
    mesh,
    set amount(k) { geo.instanceCount = Math.round(K.count * Math.min(1, k)); mesh.visible = k > 0; },
    /** How light it is. Snow keeps more of its white in the dark than leaves do. */
    set light(k) { uniforms.light.value = kind === 'flakes' || kind === 'gale' ? 0.55 + 0.45 * k : k; },
    update(time) {
      const w = climate.wind.value, to = climate.windTo.value, step = last === null ? time : Math.max(0, Math.min(1, time - last)); last = time;
      v.set(to.x * w * K.blow, -K.fall - 0.0001, to.y * w * K.blow); uniforms.went.value.addScaledVector(v, step);
    },
  };
}

/** Drops that hit the ground: small rings that open and fade. */
function createSplashes(count = 420, area = 26) {
  const quad = new THREE.PlaneGeometry(2, 2), geo = new THREE.InstancedBufferGeometry(); geo.index = quad.index; geo.setAttribute('position', quad.attributes.position);
  geo.setAttribute('iSeed', new THREE.InstancedBufferAttribute(Float32Array.from({ length: count }, (_, i) => speck(i, 5)), 1)); geo.instanceCount = count;
  const mat = new THREE.ShaderMaterial({ uniforms: { ...landUniforms, uTime: shared.time, light: { value: 1 } }, transparent: true, depthWrite: false, fog: false,
    vertexShader: `attribute float iSeed; uniform float uTime; varying vec2 vP; varying float vK; ${HASH}${LAND}
      void main() { float t = uTime * 1.9 + iSeed * 37.0, n = floor( t ), k = t - n; vK = k; vP = position.xy; vec2 at = vec2( hash( vec2( n, iSeed * 91.0 ) ), hash( vec2( iSeed * 57.0, n ) ) ) * ${area.toFixed(1)};
        at = mod( at - cameraPosition.xz + ${(area / 2).toFixed(1)}, ${area.toFixed(1)} ) - ${(area / 2).toFixed(1)} + cameraPosition.xz; float r = 0.03 + 0.13 * sqrt( k );
        gl_Position = projectionMatrix * laid( viewMatrix * vec4( at.x + position.x * r, landAt( at ) + 0.03, at.y - position.y * r, 1.0 ), 0.12 ); }`,
    fragmentShader: 'varying vec2 vP; varying float vK; uniform float light; void main() { float d = length( vP ), ring = smoothstep( 0.62, 0.8, d ) * ( 1.0 - smoothstep( 0.86, 1.0, d ) ); gl_FragColor = vec4( vec3( 0.86, 0.93, 1.0 ) * light, ring * ( 1.0 - vK ) * 0.6 ); }' });
  const mesh = new THREE.Mesh(geo, mat); mesh.frustumCulled = false; mesh.renderOrder = -7; mesh.visible = false;
  return { mesh, set light(k) { mat.uniforms.light.value = k; }, set amount(k) { geo.instanceCount = Math.round(count * k); mesh.visible = k > 0; } };
}

/** Low mist that drifts between things. It thins out near the eye and at the ground. */
export function createMist({ count = 46, area = 90, color = '#dfe8ee', seed = 4 } = {}) {
  const quad = new THREE.PlaneGeometry(2, 2), geo = new THREE.InstancedBufferGeometry(), rand = seeded(seed), seeds = []; geo.index = quad.index; geo.setAttribute('position', quad.attributes.position);
  for (let i = 0; i < count; i++) seeds.push(rand(), rand(), rand(), rand());
  geo.setAttribute('iSeed', new THREE.InstancedBufferAttribute(new Float32Array(seeds), 4)); geo.instanceCount = count;
  const u = { ...landUniforms, uTime: shared.time, color: { value: new THREE.Color(color).convertLinearToSRGB() }, strength: { value: 0 }, uWindTo: climate.windTo };
  const mat = new THREE.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false, fog: false,
    vertexShader: `attribute vec4 iSeed; uniform float uTime; uniform vec2 uWindTo; varying vec2 vP; varying float vA, vY;${LAND}
      void main() { float area = ${area.toFixed(1)}; vec2 at = iSeed.xy * area + uWindTo * uTime * ( 0.35 + 0.4 * iSeed.z ); at = mod( at - cameraPosition.xz + area * 0.5, area ) - area * 0.5 + cameraPosition.xz;
        vec4 v = viewMatrix * vec4( at.x, landAt( at ) + 0.9 + iSeed.w * 1.4, at.y, 1.0 ); vec2 size = vec2( 9.0 + 7.0 * iSeed.z, 2.1 + 1.6 * iSeed.w ); vP = position.xy; vY = 0.9 + iSeed.w * 1.4 + position.y * size.y; v.xy += position.xy * size;
        float d = - v.z; vA = smoothstep( 3.0, 15.0, d ) * ( 1.0 - smoothstep( area * 0.34, area * 0.5, d ) ); gl_Position = projectionMatrix * v; }`,
    fragmentShader: 'varying vec2 vP; varying float vA, vY; uniform vec3 color; uniform float strength; void main() { float d = max( 0.0, 1.0 - length( vP ) ); gl_FragColor = vec4( color, d * d * ( 3.0 - 2.0 * d ) * vA * strength * 0.4 * smoothstep( 0.0, 1.1, vY ) ); }' });
  const mesh = new THREE.Mesh(geo, mat); mesh.frustumCulled = false; mesh.renderOrder = 5; mesh.visible = false;
  return { mesh, set strength(k) { u.strength.value = k; mesh.visible = k > 0; }, set color(c) { u.color.value.copy(c); } };
}

/** Lightning far off. It gives back how bright the sky is right now, from 0 to 1. */
function createLightning(seed = 9) {
  const mat = new THREE.MeshBasicMaterial({ color: '#f4f8ff', fog: false, transparent: true, side: THREE.DoubleSide, depthWrite: false }), group = new THREE.Group();
  const bolt = (n) => {
    const p = [], strip = (from, steps, wide, lean) => { let [x, y] = from; for (let i = 0; i < steps; i++) { const k = 1 - i / steps, nx = x + (speck(n, i, wide * 9) - 0.5 + lean) * 26, ny = y - 200 / 11, w = wide * (0.35 + k * 0.65), v = w * (1 - 1 / steps); p.push(x - w, y, 0, x + w, y, 0, nx + v, ny, 0, x - w, y, 0, nx + v, ny, 0, nx - v, ny, 0); if (wide > 1 && i % 3 === 2) strip([nx, ny], 4, wide * 0.4, i % 2 ? 0.8 : -0.8); x = nx; y = ny; } };
    strip([0, 200], 11, 2.2, 0); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); return new THREE.Mesh(g, mat);
  };
  const bolts = [1, 2, 3].map(bolt); for (const b of bolts) { b.frustumCulled = false; b.renderOrder = -33; b.visible = false; } group.add(...bolts);
  return { group, update(camera, time, on) {
    const every = 5.5, n = Math.floor(time / every), t = time - n * every - speck(seed, n) * 3, k = on && t > 0 ? Math.max(Math.exp(-t * 7), t > 0.16 ? 0.8 * Math.exp(-(t - 0.16) * 6) : 0) : 0, a = (speck(seed, n, 2) - 0.5) * 1.7;
    bolts.forEach((b, i) => { b.visible = k > 0.12 && i === n % 3; if (b.visible) { b.position.set(camera.position.x + Math.sin(a) * 420, 0, camera.position.z - Math.cos(a) * 420); b.lookAt(camera.position.x, 0, camera.position.z); } });
    mat.opacity = Math.min(1, k * 1.6); return k > 0.02 ? k : 0;
  } };
}

export function createWeather() {
  const group = new THREE.Group(), kinds = new Map(), splashes = createSplashes(), mist = createMist(), storm = createLightning(); group.add(splashes.mesh, mist.mesh, storm.group); let now = {}, light = 1;
  const falling = (k) => { if (!kinds.has(k)) { const f = createFalling(k); f.light = light; kinds.set(k, f); group.add(f.mesh); } return kinds.get(k); };
  return {
    group,
    get now() { return now; },
    /** One of WEATHERS, or your own amounts. With a sky, the light in the air follows it. */
    set(what, sky = null) {
      now = typeof what === 'string' ? WEATHERS[what] : what;
      for (const k of Object.keys(KINDS)) if (now[k] || kinds.has(k)) falling(k).amount = now[k] || 0;
      splashes.amount = now.rain || 0; mist.strength = now.mist || 0; climate.wet.value = now.wet || 0; climate.snow.value = now.snow || 0; climate.wind.value = now.wind ?? 1;
      if (sky) this.lightFrom(sky);
    },
    /** Makes these kinds ready, so that nothing stops when the first drop falls. Compile `group` after it. */
    prepare(list) { for (const k of list) falling(k); },
    lightFrom(sky) { const c = sky.uniforms.haze.value; light = Math.min(1, 0.32 + 0.85 * (c.r * 0.3 + c.g * 0.6 + c.b * 0.1)); for (const f of kinds.values()) f.light = light; splashes.light = light; mist.color = c.clone().lerp(new THREE.Color(1, 1, 1), 0.18); },
    update(camera, time, sky = null) { for (const f of kinds.values()) if (f.mesh.visible) f.update(time); const k = storm.update(camera, time, !!now.lightning); if (sky && sky.uniforms.flash.value !== k) sky.flash(k); },
    dispose() { group.traverse((o) => { o.geometry?.dispose(); o.material?.dispose(); }); group.removeFromParent(); climate.wet.value = 0; climate.snow.value = 0; climate.wind.value = 1; },
  };
}
