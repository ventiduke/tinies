// Sky, hills, clouds, stars, sun and shadows for the three places: home, day and night.
// Colours here are the ones seen on screen (LOOK.md): the sky is drawn without tone mapping.

import * as THREE from 'three';
import { createSculpture, speck } from '../sculpt.js';
import { seeded, shared } from './kit.js';

export const MOODS = {
  home: {
    top: '#7FB0E6', middle: '#F0D2B2', haze: '#FFC088', hill: '#77A2A5', glow: '#FFDDA0', glowSize: 0.9,
    cloud: '#FFF0DC', cloudShade: '#C9A7A6', from: [-38, 19, 13], sun: '#FFC07C', sunPower: 4.3, up: '#BFD0F2', down: '#6E6A50', fill: 1.12, near: 30, far: 125, stars: 0, rim: ['#ffc98a', 0.1],
  },
  day: {
    top: '#6FBDF8', middle: '#A9DBFB', haze: '#F4F3DF', hill: '#8FBEDD', glow: '#FFFFFF', glowSize: 0.35,
    cloud: '#FFFFFF', cloudShade: '#C3D6E6', from: [-24, 46, -26], sun: '#FFF0D2', sunPower: 3.1, up: '#CFE6FF', down: '#6E7F4C', fill: 1.55, near: 48, far: 150, stars: 0, rim: ['#ffffff', 0.06],
  },
  night: {
    top: '#18235E', middle: '#22497F', haze: '#2F7F95', hill: '#2C6A88', glow: '#BFE6FF', glowSize: 0.55,
    cloud: '#4B74A6', cloudShade: '#294A7C', from: [26, 40, 44], sun: '#D0DEFF', sunPower: 2.9, up: '#A0B6E4', down: '#4A6272', fill: 1.8, near: 36, far: 130, stars: 1, rim: ['#9fc4ff', 0.42],
  },
};
/** What the light turns to when the player stays out too long: a red dusk, or a bruised night. */
export const GLOOM = {
  day: { top: '#3A2C66', middle: '#8C4C72', haze: '#D9785C', hill: '#6A4668', glow: '#FFB080', cloud: '#B0687C', cloudShade: '#4E3560', sun: '#FF9A6C', sunPower: 2.5, up: '#A493C8', down: '#66505A', fill: 1.45 },
  night: { top: '#1A0F33', middle: '#4A2358', haze: '#7E3A62', hill: '#43265A', glow: '#FF9AB0', cloud: '#5E3A6C', cloudShade: '#2E1C44', sun: '#E0B4E0', sunPower: 2.5, up: '#A794CC', down: '#5A4660', fill: 1.75 },
};
const SHADOW_SPAN = 21; // metres each way from the middle that have shadows

/** Screen colours, untouched by light or tone mapping. */
const plain = (uniforms, vertexShader, fragmentShader, extra = {}) => new THREE.ShaderMaterial({ uniforms, vertexShader, fragmentShader, depthWrite: false, fog: false, ...extra });
const screen = (hex) => { const c = new THREE.Color(); c.set(hex).convertLinearToSRGB(); return c; };

export function createAtmosphere(scene, renderer) {
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  const u = { top: { value: new THREE.Color() }, middle: { value: new THREE.Color() }, haze: { value: new THREE.Color() }, hill: { value: new THREE.Color() }, glow: { value: new THREE.Color() }, glowSize: { value: 0.5 }, cloud: { value: new THREE.Color() }, cloudShade: { value: new THREE.Color() }, sunAt: { value: new THREE.Vector3(0, 1, 0) }, uTime: shared.time };
  const sky = new THREE.Group();
  scene.add(sky);

  const dome = new THREE.Mesh(new THREE.SphereGeometry(280, 32, 20), plain(u,
    'varying vec3 vDir; void main() { vDir = position; gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 ); }',
    `varying vec3 vDir; uniform vec3 top, middle, haze, glow, sunAt; uniform float glowSize;
     void main() {
       vec3 d = normalize( vDir ); float h = max( 0.0, d.y );
       vec3 c = mix( haze, middle, smoothstep( 0.02, 0.24, h ) ); c = mix( c, top, smoothstep( 0.16, 0.62, h ) );
       vec3 low = normalize( vec3( sunAt.x, sunAt.y * 0.55, sunAt.z ) );
       float near = max( 0.0, dot( d, low ) );
       c = mix( c, glow, glowSize * ( 0.55 * pow( near, 6.0 ) + 0.45 * pow( near, 60.0 ) ) );
       c += ( fract( sin( dot( gl_FragCoord.xy, vec2( 12.9898, 78.233 ) ) ) * 43758.5453 ) - 0.5 ) / 255.0;
       gl_FragColor = vec4( c, 1.0 );
     }`, { side: THREE.BackSide }));
  dome.renderOrder = -30;

  // ---- Hills: three rings of facets, each paler than the one in front --------------------------
  const H = createSculpture();
  [[205, 40, 0.46, 5], [172, 28, 0.24, 3], [142, 17, 0.04, 1]].forEach(([r, high, pale, n]) => {
    const steps = 60, line = (k, i) => {
      const a = (i / steps) * Math.PI * 2, tall = high * (0.42 + 0.34 * Math.sin(a * n + n) + 0.2 * Math.sin(a * (n * 2 + 3) + 1) + 0.18 * speck(n, i % steps));
      return new THREE.Vector3(Math.sin(a) * (r - (2 - k) * 9), k === 0 ? -4 : tall * (k === 1 ? 0.55 : 1), Math.cos(a) * (r - (2 - k) * 9));
    };
    const rows = [0, 1, 2].map((k) => Array.from({ length: steps }, (_, i) => line(k, i)));
    H.skinRows(rows, (row, i) => new THREE.Color(pale + (row === 0 ? 0.1 : 0), speck(n, row, i), 0));
  });
  const hills = new THREE.Mesh(H.geometry(), plain(u,
    'attribute vec3 color; varying vec3 vC; varying vec3 vN; varying float vY; void main() { vC = color; vN = normal; vY = position.y; gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 ); }',
    `varying vec3 vC; varying vec3 vN; varying float vY; uniform vec3 haze, hill, sunAt;
     void main() { float lit = 0.5 + 0.5 * dot( normalize( vN ), sunAt ); vec3 c = hill * ( 0.86 + 0.2 * lit + 0.05 * vC.g ); c = mix( c, haze, vC.r + 0.85 * ( 1.0 - smoothstep( -1.0, 11.0, vY ) ) ); gl_FragColor = vec4( min( c, 1.0 ), 1.0 ); }`,
    { side: THREE.DoubleSide, depthTest: false }));
  hills.renderOrder = -28;

  // ---- Clouds ----------------------------------------------------------------------------------
  const C = createSculpture(), rand = seeded(77);
  for (let i = 0; i < 15; i++) {
    const a = (i / 15) * Math.PI * 2 + rand.range(-0.15, 0.15), r = rand.range(150, 190), y = rand.range(44, 104), size = rand.range(5, 10.5), n = 3 + Math.floor(rand() * 3);
    C.within(new THREE.Matrix4().makeRotationY(a).multiply(C.place([0, y, r])), () => {
      for (let k = 0; k < n; k++) {
        const x = (k - (n - 1) / 2) * size * 0.82, s = size * (k === Math.floor(n * 0.4) ? 1.25 : 0.72 - 0.13 * Math.abs(k - n * 0.4)) * rand.range(0.85, 1.1), id = i * 9 + k;
        const rows = [1, 0.74, 0.12, -0.2].map((t, row) => (row === 0 ? [new THREE.Vector3(x, s * 1.12, 0)] : Array.from({ length: 8 }, (_, q) => {
          const b = (q / 8) * Math.PI * 2, w = [0, 0.66, 1.05, 0.8][row] * s * (0.88 + 0.24 * speck(id, row, q));
          return new THREE.Vector3(x + Math.sin(b) * w * 1.05, (t < 0.2 ? t * size * 0.8 : t * s * 1.15), Math.cos(b) * w * 0.7);
        })));
        C.skinRows([...rows, [new THREE.Vector3(x, -size * 0.17, 0)]], () => '#ffffff');
      }
    });
  }
  const clouds = new THREE.Mesh(C.geometry(), plain(u,
    'varying vec3 vN; void main() { vN = normalize( mat3( modelMatrix ) * normal ); gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 ); }',
    'varying vec3 vN; uniform vec3 cloud, cloudShade, sunAt; void main() { gl_FragColor = vec4( mix( cloudShade, cloud, smoothstep( -0.5, 0.75, dot( vN, normalize( sunAt + vec3( 0.0, 0.5, 0.0 ) ) ) ) ), 1.0 ); }',
    { depthWrite: true }));
  clouds.renderOrder = -29;

  // ---- Stars and the moon ----------------------------------------------------------------------
  const dots = [], sizes = [];
  for (let i = 0; i < 260; i++) { const a = rand() * 6.283, y = 0.12 + rand() * 0.86, k = Math.sqrt(1 - y * y); dots.push(Math.sin(a) * k * 260, y * 260, Math.cos(a) * k * 260); sizes.push(1.4 + rand() ** 3 * 2.6); }
  const starGeo = new THREE.BufferGeometry();
  starGeo.setAttribute('position', new THREE.Float32BufferAttribute(dots, 3)); starGeo.setAttribute('size', new THREE.Float32BufferAttribute(sizes, 1));
  const stars = new THREE.Points(starGeo, plain({ uTime: shared.time, scale: { value: renderer.getPixelRatio() } },
    'attribute float size; uniform float uTime, scale; varying float vA; void main() { vA = 0.65 + 0.35 * sin( uTime * 1.4 + position.x ); gl_PointSize = size * scale; gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 ); }',
    'varying float vA; void main() { if ( length( gl_PointCoord - 0.5 ) > 0.5 ) discard; gl_FragColor = vec4( 0.86, 0.94, 1.0, vA ); }', { transparent: true }));
  stars.renderOrder = -29;
  const L = createSculpture();
  L.ball([15, 15, 15], (r, i) => new THREE.Color(0.80 + 0.1 * speck(r, i) - (speck(r, i, 3) > 0.8 ? 0.12 : 0), 0.9 + 0.08 * speck(r, i) - (speck(r, i, 3) > 0.8 ? 0.1 : 0), 0.96), { sides: 12, rows: 9 });
  const moon = new THREE.Mesh(L.geometry(), plain({}, 'attribute vec3 color; varying vec3 vC; void main() { vC = color; gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 ); }', 'varying vec3 vC; void main() { gl_FragColor = vec4( vC, 1.0 ); }'));
  moon.renderOrder = -28.5;
  sky.add(dome, hills, clouds, stars, moon);
  for (const m of sky.children) m.frustumCulled = false;

  // ---- Light -----------------------------------------------------------------------------------
  scene.fog = new THREE.Fog(0xffffff, 30, 120);
  const fill = new THREE.HemisphereLight(0xffffff, 0x888888, 1);
  const sun = new THREE.DirectionalLight(0xffffff, 1);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.normalBias = 0.06; sun.shadow.bias = -0.0004; sun.shadow.radius = 1.3;
  Object.assign(sun.shadow.camera, { left: -SHADOW_SPAN, right: SHADOW_SPAN, top: SHADOW_SPAN, bottom: -SHADOW_SPAN, near: 5, far: 150 });
  scene.add(fill, sun, sun.target);
  const dir = new THREE.Vector3(), turn = new THREE.Quaternion(), back = new THREE.Quaternion(), spot = new THREE.Vector3();

  let mood = null, every = 1, frame = 0, place = null, dim = 0;
  const mixed = new THREE.Color();
  return {
    /** On slower computers the shadows are drawn again only every few frames. */
    set shadowEvery(n) { every = n; renderer.shadowMap.autoUpdate = n === 1; },
    sun, fill,
    /** Which way the sun or the moon is. */
    toSun: dir,
    get mood() { return mood; },
    /** `k` from 0 to 1: how far the light has gone. Only the wild has it. */
    gloom(k) {
      const G = GLOOM[place]; if (!G || Math.abs(k - dim) < 0.004) return;
      dim = k; const e = k * k * (3 - 2 * k);
      for (const c of ['top', 'middle', 'haze', 'hill', 'glow', 'cloud', 'cloudShade']) u[c].value.copy(screen(mood[c])).lerp(screen(G[c]), e);
      scene.fog.color.set(mood.haze).lerp(mixed.set(G.haze), e);
      sun.color.set(mood.sun).lerp(mixed.set(G.sun), e); sun.intensity = mood.sunPower + (G.sunPower - mood.sunPower) * e;
      fill.color.set(mood.up).lerp(mixed.set(G.up), e); fill.groundColor.set(mood.down).lerp(mixed.set(G.down), e); fill.intensity = mood.fill + (G.fill - mood.fill) * e;
    },
    set(name) {
      mood = MOODS[name]; place = name; dim = 0;
      for (const k of ['top', 'middle', 'haze', 'hill', 'glow', 'cloud', 'cloudShade']) u[k].value.copy(screen(mood[k]));
      u.glowSize.value = mood.glowSize;
      dir.set(...mood.from).normalize(); u.sunAt.value.copy(dir);
      scene.fog.color.set(mood.haze); scene.fog.near = mood.near; scene.fog.far = mood.far;
      sun.color.set(mood.sun); sun.intensity = mood.sunPower;
      fill.color.set(mood.up); fill.groundColor.set(mood.down); fill.intensity = mood.fill;
      shared.rim.value.set(mood.rim[0]).multiplyScalar(mood.rim[1]);
      stars.visible = moon.visible = mood.stars > 0;
      moon.position.set(dir.x, dir.y * 0.55, dir.z).normalize().multiplyScalar(230);
      back.setFromRotationMatrix(new THREE.Matrix4().lookAt(dir, new THREE.Vector3(), new THREE.Vector3(0, 1, 0))); turn.copy(back).invert();
    },
    /** Keeps the sky around the camera and the shadows around what the player is looking at. */
    follow(camera, focus, time) {
      if (every > 1 && frame++ % every === 0) renderer.shadowMap.needsUpdate = true;
      dome.position.copy(camera.position); stars.position.copy(camera.position);
      moon.position.set(dir.x, dir.y * 0.55, dir.z).normalize().multiplyScalar(230).add(camera.position);
      hills.position.set(camera.position.x * 0.6, 0, camera.position.z * 0.6);
      clouds.position.set(camera.position.x * 0.8, 0, camera.position.z * 0.8); clouds.rotation.y = time * 0.0016;
      // Move in whole shadow pixels, or every edge would crawl as the player walks.
      const step = (SHADOW_SPAN * 2) / 2048;
      spot.copy(focus).applyQuaternion(turn);
      spot.x = Math.round(spot.x / step) * step; spot.y = Math.round(spot.y / step) * step;
      spot.applyQuaternion(back);
      sun.target.position.copy(spot); sun.position.copy(spot).addScaledVector(dir, 75);
    },
  };
}
