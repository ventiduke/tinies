// Sky, hills, clouds, stars, sun and shadows for the three places: home, day and night.
// Colours here are the ones seen on screen (LOOK.md): the sky is drawn without tone mapping.

import * as THREE from 'three';
import { createSculpture, speck } from '../sculpt.js';
import { seeded, shared } from './kit.js';

export const MOODS = {
  home: {
    top: '#7FB0E6', middle: '#F0D2B2', haze: '#FFC088', hill: '#77A2A5', glow: '#FFDDA0', glowSize: 0.9,
    cloud: '#FFF0DC', cloudShade: '#BC98A6', from: [-38, 19, 13], sun: '#FFC07C', sunPower: 4.3, up: '#BFD0F2', down: '#6E6A50', fill: 1.12, near: 30, far: 125, stars: 0, disc: 0.95, shade: 0.34, rim: ['#ffc98a', 0.1],
  },
  day: {
    top: '#6FBDF8', middle: '#A9DBFB', haze: '#F4F3DF', hill: '#8FBEDD', glow: '#FFFFFF', glowSize: 0.35,
    cloud: '#FFFFFF', cloudShade: '#A9C6E2', from: [-24, 46, -26], sun: '#FFF0D2', sunPower: 3.1, up: '#CFE6FF', down: '#6E7F4C', fill: 1.55, near: 48, far: 150, stars: 0, disc: 0.8, shade: 0.55, rim: ['#ffffff', 0.06],
  },
  night: {
    top: '#18235E', middle: '#22497F', haze: '#2F7F95', hill: '#2C6A88', glow: '#BFE6FF', glowSize: 0.55,
    cloud: '#4B74A6', cloudShade: '#294A7C', from: [26, 40, 44], sun: '#D0DEFF', sunPower: 2.9, up: '#A0B6E4', down: '#4A6272', fill: 1.8, near: 36, far: 130, stars: 1, disc: 0, shade: 0.24, rim: ['#9fc4ff', 0.42],
  },
};
/** What the light turns to when the player stays out too long: a red dusk, or a bruised night. */
export const GLOOM = {
  day: { top: '#3A2C66', middle: '#8C4C72', haze: '#D9785C', hill: '#6A4668', glow: '#FFB080', cloud: '#B0687C', cloudShade: '#4E3560', sun: '#FF9A6C', sunPower: 2.5, up: '#A493C8', down: '#66505A', fill: 1.45 },
  night: { top: '#1A0F33', middle: '#4A2358', haze: '#7E3A62', hill: '#43265A', glow: '#FF9AB0', cloud: '#5E3A6C', cloudShade: '#2E1C44', sun: '#E0B4E0', sunPower: 2.5, up: '#A794CC', down: '#5A4660', fill: 1.75 },
};
/** The air of each kind of country (core/trip/regions.js): what the haze and the hills far off turn to, by day and by night, and how far one sees. */
const AIR = {
  forest: { haze: ['#E2EFD8', '#2E7A80'], hill: ['#86B3BE', '#2A6478'], far: 0.94 }, autumn: { haze: ['#FBE3BC', '#4A6C86'], hill: ['#B9A9A8', '#3E5674'], far: 0.96 }, pine: { haze: ['#DDEBEA', '#2C6E8C'], hill: ['#7FA9BC', '#28587A'], far: 1 },
  snow: { haze: ['#EFF5FB', '#5C84B4'], hill: ['#B4CCE4', '#4A6CA0'], far: 0.86 }, coast: { haze: ['#F2F4E8', '#348CA2'], hill: ['#9CCBE4', '#2E7694'], far: 1.05 }, desert: { haze: ['#FBDDB0', '#5E5C7C'], hill: ['#D8A98C', '#544C70'], far: 1 },
  marsh: { haze: ['#D3E0BE', '#3A8272'], hill: ['#8FB0A0', '#2F6A66'], far: 0.76 }, ash: { haze: ['#C4B4B0', '#5A4C62'], hill: ['#8C7F8C', '#463C56'], far: 0.8 }, city: { haze: ['#E6E8D6', '#3C6C80'], hill: ['#9DB2B4', '#34586E'], far: 1.05 },
};
const SHADOW_SPAN = 21; // metres each way from the middle that have shadows

/** Screen colours, untouched by light or tone mapping. */
const plain = (uniforms, vertexShader, fragmentShader, extra = {}) => new THREE.ShaderMaterial({ uniforms, vertexShader, fragmentShader, depthWrite: false, fog: false, ...extra });
const screen = (hex) => { const c = new THREE.Color(); c.set(hex).convertLinearToSRGB(); return c; };

/** Colours named in text, read once. */
const read = new Map(), color = (c) => (typeof c === 'string' ? read.get(c) || read.set(c, new THREE.Color(c)).get(c) : c);
const TONES = ['top', 'middle', 'haze', 'hill', 'glow', 'cloud', 'cloudShade'], SIDES = ['land', 'dark'], LIT = ['sun', 'up', 'down'], AMOUNTS = ['glowSize', 'sunPower', 'fill', 'near', 'far', 'stars', 'disc', 'shade', 'aurora', 'cover', 'veil', 'own'];

export function createAtmosphere(scene, renderer) {
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  const u = { sea: { value: 0 }, top: { value: new THREE.Color() }, middle: { value: new THREE.Color() }, haze: { value: new THREE.Color() }, hill: { value: new THREE.Color() }, glow: { value: new THREE.Color() }, glowSize: { value: 0.5 }, cloud: { value: new THREE.Color() }, cloudShade: { value: new THREE.Color() }, sunAt: { value: new THREE.Vector3(0, 1, 0) }, night: { value: 0 }, disc: { value: 0 }, uTime: shared.time, flash: { value: 0 }, farLight: { value: new THREE.Color(1, 1, 1) }, farShade: { value: new THREE.Color() }, veil: { value: 0.25 }, cover: { value: 0.6 }, aurora: { value: 0 }, moon: { value: 0 } };
  const sky = new THREE.Group();
  scene.add(sky);

  const dome = new THREE.Mesh(new THREE.SphereGeometry(280, 32, 20), plain(u,
    'varying vec3 vDir; void main() { vDir = position; gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 ); }',
    `varying vec3 vDir; uniform vec3 top, middle, haze, glow, sunAt; uniform float glowSize, night, disc, uTime, flash;
     float hash( float n ) { return fract( sin( n * 91.17 ) * 43758.5453 ); }
     void main() {
       vec3 d = normalize( vDir ); float h = max( 0.0, d.y );
       vec3 c = mix( haze, middle, smoothstep( 0.02, 0.24, h ) ); c = mix( c, top, smoothstep( 0.16, 0.62, h ) );
       vec3 low = normalize( vec3( sunAt.x, sunAt.y * 0.55, sunAt.z ) );
       float near = max( 0.0, dot( d, low ) );
       c = mix( c, glow, glowSize * ( 0.55 * pow( near, 6.0 ) + 0.45 * pow( near, 60.0 ) ) );
       // The sun itself, with a soft edge. By night a ring of light around the moon.
       c = mix( c, mix( glow, vec3( 1.0, 0.98, 0.92 ), 0.8 ), min( 1.0, disc * ( 0.6 * pow( near, 320.0 ) + smoothstep( 0.9976, 0.9988, near ) ) ) );
       c = mix( c, glow, night * 0.34 * pow( near, 220.0 ) );
       if ( night > 0.0 ) {
         // A pale band of far stars, broken up along its length.
         float across = dot( d, normalize( vec3( 0.62, 0.42, 0.66 ) ) ), along = atan( d.x, d.z );
         float band = exp( - across * across * 34.0 ) * ( 0.76 + 0.24 * sin( along * 5.0 + 3.0 * sin( along * 2.0 + d.y * 4.0 ) ) );
         c += vec3( 0.17, 0.2, 0.3 ) * band * smoothstep( 0.1, 0.45, h ) * night;
         // Now and then a falling star.
         float beat = floor( uTime / 13.0 ), t = ( uTime - beat * 13.0 ) / 0.8;
         if ( t < 1.0 ) {
           float a = hash( beat ) * 6.283; vec3 from = normalize( vec3( sin( a ), 0.75 + 0.5 * hash( beat + 7.0 ), cos( a ) ) ), way = normalize( cross( from, vec3( cos( a * 3.0 ), 0.25, sin( a * 3.0 ) ) ) );
           if ( way.y > 0.0 ) way = - way;
           vec3 q = d - from; float x = dot( q, way ), off = length( q - way * x ), head = t * 0.5;
           c += vec3( 0.8, 0.9, 1.0 ) * smoothstep( 0.0035, 0.0, off ) * smoothstep( head - 0.16, head, x ) * step( x, head ) * ( 1.0 - t ) * night;
         }
       }
       c += vec3( 0.55, 0.6, 0.7 ) * flash * 0.6;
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
    'attribute vec3 color; uniform float sea; varying vec3 vC; varying vec3 vN; varying float vY; void main() { vC = color; vN = normal; vec3 p = position; p.y -= ( max( p.y, 0.0 ) + 4.0 ) * sea * smoothstep( -0.2, 0.35, normalize( p.xz ).y ); vY = p.y; gl_Position = projectionMatrix * modelViewMatrix * vec4( p, 1.0 ); }',
    `varying vec3 vC; varying vec3 vN; varying float vY; uniform vec3 haze, hill, sunAt;
     void main() { float lit = 0.5 + 0.5 * dot( normalize( vN ), sunAt ); vec3 c = hill * ( 0.86 + 0.2 * lit + 0.05 * vC.g ); c = mix( c, haze, vC.r + 0.85 * ( 1.0 - smoothstep( -1.0, 11.0, vY ) ) ); gl_FragColor = vec4( min( c, 1.0 ), 1.0 ); }`,
    { side: THREE.DoubleSide, depthTest: false }));
  hills.renderOrder = -28;

  // ---- Clouds ----------------------------------------------------------------------------------
  // Heaps of round lumps on a flat base. The colour of a facet holds how high it is in its cloud (r), how fast
  // that cloud drifts (g) and a little chance (b). They all turn around the middle, near ones faster.
  const C = createSculpture(), rand = seeded(77);
  function lump(x, y, z, r, floor, high, speed, id, long = 1) {
    const sides = 9, rows = 6, list = [];
    for (let k = 0; k <= rows; k++) {
      const t = (k / rows) * Math.PI, ring = Math.sin(t), n = k === 0 || k === rows ? 1 : sides;
      list.push(Array.from({ length: n }, (_, q) => { const a = ((q + (k % 2) / 2) / sides) * Math.PI * 2, w = r * (n === 1 ? 1 : 0.9 + 0.2 * speck(id, k, q)); return new THREE.Vector3(x + Math.sin(a) * ring * w * long, Math.max(floor, y + Math.cos(t) * w * 0.92), z + Math.cos(a) * ring * w * 0.85); }));
    }
    C.skinRows(list, (row, q) => { const at = list[Math.min(rows, row + (row ? 0 : 1))]; return new THREE.Color(Math.min(1, Math.max(0, (at[q % at.length].y - floor) / high)), speed, speck(id, row, q, 5)); });
  }
  /** One cloud: `far` away, its base at `y`, `size` across half its width. `flat` ones are low and long. */
  function heap(angle, far, y, size, flat, speed, id) {
    C.within(new THREE.Matrix4().makeRotationY(angle).multiply(C.place([0, y, far])), () => {
      const n = 4 + Math.floor(speck(id, 1) * 3), high = size * (flat ? 0.6 : 1.35), lean = (speck(id, 2) - 0.5) * 0.7;
      for (let k = 0; k < n; k++) {
        const u = (k / (n - 1)) * 2 - 1, big = 1 - Math.abs(u - lean) * 0.52, r = size * (flat ? 0.4 : 0.54) * big * (0.86 + 0.28 * speck(id, k, 3)), x = u * size * (flat ? 1.35 : 0.95), z = (speck(id, k, 4) - 0.5) * size * 0.4;
        if (flat) { lump(x, r * 0.3, z, r * 0.8, 0, high, speed, id * 40 + k, 2.1); continue; }
        lump(x, r * 0.42, z, r, 0, high, speed, id * 40 + k, 1.12);
        if (big > 0.72) lump(x + (speck(id, k, 6) - 0.5) * r * 0.7, r * 1.12, z * 0.5, r * 0.74, 0, high, speed, id * 40 + k + 10); // a second storey
        if (k % 2) lump(x * 0.86, r * 0.2, z + (k % 4 === 1 ? -1 : 1) * r * 0.75, r * 0.62, 0, high, speed, id * 40 + k + 20);
      }
    });
  }
  for (let i = 0; i < 9; i++) heap((i / 9) * 6.283 + rand.range(-0.2, 0.2), rand.range(188, 200), rand.range(20, 34), rand.range(17, 27), false, 0.25, i); // far, big and low
  for (let i = 0; i < 10; i++) heap((i / 10) * 6.283 + rand.range(-0.22, 0.22), rand.range(150, 172), rand.range(54, 92), rand.range(11, 19), false, 0.55, i + 20);
  for (let i = 0; i < 9; i++) heap((i / 9) * 6.283 + rand.range(-0.3, 0.3), rand.range(120, 150), rand.range(98, 128), rand.range(9, 15), true, 0.95, i + 40); // high, thin and quick
  const clouds = new THREE.Mesh(C.geometry(), plain(u,
    `attribute vec3 color; varying vec3 vN; varying vec3 vC; varying vec3 vTo; uniform float uTime;
     void main() {
       float a = uTime * 0.0065 * color.g, s = sin( a ), c = cos( a ); mat3 turn = mat3( c, 0.0, - s, 0.0, 1.0, 0.0, s, 0.0, c );
       vec4 at = modelMatrix * vec4( turn * position, 1.0 ); vN = turn * normal; vC = color; vTo = at.xyz - cameraPosition;
       gl_Position = projectionMatrix * viewMatrix * at;
     }`,
    `varying vec3 vN; varying vec3 vC; varying vec3 vTo; uniform vec3 cloud, cloudShade, haze, glow, sunAt; uniform float glowSize, night;
     void main() {
       vec3 n = normalize( vN ), to = normalize( vTo ), low = normalize( vec3( sunAt.x, sunAt.y * 0.55, sunAt.z ) );
       float lit = dot( n, normalize( sunAt + vec3( 0.0, 0.5, 0.0 ) ) ), near = max( 0.0, dot( to, low ) ), edge = 1.0 - abs( dot( n, to ) );
       vec3 c = mix( cloudShade, cloud, smoothstep( -0.32, 0.5, lit * 0.8 + ( vC.r - 0.5 ) * 0.7 + ( vC.b - 0.5 ) * 0.1 ) );
       c = mix( c, haze, 0.2 * ( 1.0 - vC.r ) * ( 1.0 - night ) );                        // the base takes the colour of the land's haze
       c = mix( c, glow, min( 1.0, ( 0.75 * pow( near, 4.0 ) + 0.4 * pow( near, 60.0 ) ) * ( 0.22 + 1.1 * edge * edge + 0.3 * vC.r ) * ( 0.35 + 0.65 * glowSize ) ) ); // lit from behind near the sun
       c = mix( c, haze, 0.62 * ( 1.0 - smoothstep( 0.05, 0.3, to.y ) ) );                  // far ones sink into the horizon
       gl_FragColor = vec4( min( c, 1.0 ), 1.0 );
     }`, { depthWrite: true }));
  clouds.renderOrder = -28.8;

  // ---- Stars and the moon ----------------------------------------------------------------------
  const dots = [], sizes = [], tints = [], pole = new THREE.Vector3(0.62, 0.42, 0.66).normalize(), way = new THREE.Vector3();
  for (let i = 0; i < 620; i++) {
    const a = rand() * 6.283, y = 0.1 + rand() * 0.88, k = Math.sqrt(1 - y * y), inBand = i > 330; way.set(Math.sin(a) * k, y, Math.cos(a) * k);
    if (inBand) { way.addScaledVector(pole, -way.dot(pole) + (rand() + rand() - 1) * 0.24).normalize(); if (way.y < 0.08) continue; } // many small ones in the band
    dots.push(way.x * 260, way.y * 260, way.z * 260); sizes.push(inBand ? 1 + rand() * 0.9 : 1.3 + rand() ** 5 * 3.4); const warm = rand(); tints.push(warm > 0.82 ? 1 : 0.84, warm > 0.82 ? 0.88 : 0.93, warm > 0.82 ? 0.74 : 1);
  }
  const starGeo = new THREE.BufferGeometry();
  starGeo.setAttribute('position', new THREE.Float32BufferAttribute(dots, 3)); starGeo.setAttribute('size', new THREE.Float32BufferAttribute(sizes, 1)); starGeo.setAttribute('tint', new THREE.Float32BufferAttribute(tints, 3));
  const stars = new THREE.Points(starGeo, plain({ uTime: shared.time, night: u.night, scale: { value: renderer.getPixelRatio() } },
    'attribute float size; attribute vec3 tint; uniform float uTime, scale; varying float vA; varying vec3 vC; void main() { float own = fract( position.x * 0.731 + position.z * 0.377 ); vC = tint; vA = ( 0.72 + 0.28 * sin( uTime * ( 0.8 + own * 2.2 ) + own * 40.0 ) ) * smoothstep( 20.0, 70.0, position.y ); gl_PointSize = ( size + 1.0 ) * scale; gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 ); }',
    'varying float vA; varying vec3 vC; uniform float night; void main() { float r = length( gl_PointCoord - 0.5 ) * 2.0; gl_FragColor = vec4( vC, night * vA * ( 1.0 - smoothstep( 0.45, 1.0, r ) ) ); }', { transparent: true }));
  stars.renderOrder = -29;
  // The moon is lit from one side, with a few wide dark seas.
  const moon = new THREE.Mesh(new THREE.SphereGeometry(14, 28, 18), plain({ night: u.night }, 'varying vec3 vN; void main() { vN = position; gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 ); }',
    `varying vec3 vN; uniform float night;
     float sea( vec3 n, vec3 at, float r ) { float d = distance( n, normalize( at ) ) + 0.035 * sin( n.x * 19.0 + n.y * 7.0 ) + 0.03 * sin( n.y * 23.0 - n.z * 9.0 ); return smoothstep( r + 0.03, r - 0.05, d ); }
     void main() {
       vec3 n = normalize( vN ); float lit = smoothstep( -0.35, 0.55, dot( n, normalize( vec3( -0.75, 0.45, 0.6 ) ) ) );
       float dark = max( max( sea( n, vec3( 0.3, 0.42, 0.84 ), 0.34 ), sea( n, vec3( -0.42, 0.2, 0.88 ), 0.27 ) ), max( sea( n, vec3( 0.08, -0.32, 0.95 ), 0.22 ), max( sea( n, vec3( -0.2, 0.72, 0.66 ), 0.17 ), sea( n, vec3( 0.66, -0.12, 0.76 ), 0.15 ) ) ) );
       vec3 c = mix( vec3( 0.95, 0.97, 1.0 ), vec3( 0.72, 0.79, 0.9 ), dark ); gl_FragColor = vec4( c * mix( vec3( 0.42, 0.5, 0.74 ), vec3( 1.0 ), lit ), smoothstep( 0.0, 0.8, night ) );
     }`, { transparent: true }));
  moon.renderOrder = -28.9;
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
  const dir = new THREE.Vector3(), aim = new THREE.Vector3(), turn = new THREE.Quaternion(), back = new THREE.Quaternion(), spot = new THREE.Vector3(), LOOK = new THREE.Matrix4(), O = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0);
  const face = () => { u.sunAt.value.copy(dir); back.setFromRotationMatrix(LOOK.lookAt(dir, O, UP)); turn.copy(back).invert(); };
  /** The sky between two hours, under so many clouds. One object, filled again every time. */
  const now = { rim: [new THREE.Color(), 1], from: [0, 1, 0] }, grey = new THREE.Color(), A1 = new THREE.Vector3(), B1 = new THREE.Vector3(); for (const n of [...TONES, ...SIDES, ...LIT]) now[n] = new THREE.Color();
  let span = SHADOW_SPAN;

  let mood = null, every = 1, frame = 0, place = null, dim = 0, bright = 0; const lum = (c) => c.r * 0.3 + c.g * 0.6 + c.b * 0.1;
  const mixed = new THREE.Color(), over = new THREE.Color(), land = { haze: new THREE.Color(), hill: new THREE.Color() }; let seen = 1, aerial = 0;
  return {
    /** On slower computers the shadows are drawn again only every few frames. */
    set shadowEvery(n) { every = n; renderer.shadowMap.autoUpdate = n === 1; },
    sun, fill,
    /** Which way the sun or the moon is. */
    toSun: dir,
    get mood() { return mood; },
    /** The colours of the sky as it is now, for water that mirrors them (nature/water.js). */
    uniforms: { ...u, farShade: u.hill, near: { value: 40 }, far: { value: 150 }, flash: { value: 0 } },
    /**
     * Part of the way from one hour to another (wild/hours.js), for a day that goes by. `cloud` from 0 to 1 is how grey the sky is,
     * `thick` how much falls through the air, so that one sees less far, `storm` how dark it gets by day. Call `country` and `gloom` after it.
     */
    hour(a, b, k, { cloud = 0, thick = 0, storm = 0 } = {}) {
      mood = now; dim = -1; for (const n of AMOUNTS) now[n] = a[n] + (b[n] - a[n]) * k; for (const n of [...TONES, ...SIDES, ...LIT]) now[n].copy(color(a[n])).lerp(color(b[n]), k);
      const pull = (c, to, much) => { const l = (c.r * 0.3 + c.g * 0.6 + c.b * 0.1) * to; c.lerp(grey.setRGB(l * 0.9, l * 0.99, l * 1.12), much * cloud); }; // clouds take the colour out of everything, and some of the light
      pull(now.top, 0.8, 0.82); pull(now.middle, 0.7, 0.78); pull(now.haze, 0.66, 0.7); pull(now.hill, 0.75, 0.6); pull(now.cloud, 0.56, 0.85); pull(now.cloudShade, 0.6, 0.8); pull(now.glow, 0.7, 0.6); pull(now.land, 0.6, 0.7); pull(now.dark, 0.8, 0.6); pull(now.sun, 0.95, 0.6);
      const late = place === 'night'; if (!late && storm > 0) { const low = 1 - 0.5 * storm; for (const n of ['top', 'middle', 'haze', 'hill', 'cloud', 'cloudShade', 'land', 'dark']) now[n].multiplyScalar(low); now.sunPower *= 1 - 0.35 * storm; now.fill *= 1 - 0.12 * storm; } now.sunPower *= 1 - (late ? 0.35 : 0.52) * cloud; now.fill *= 1 + (late ? 0.32 : 0.12) * cloud; // a dark night must not get darker still
      now.glowSize *= 1 - 0.7 * cloud; now.stars *= 1 - 0.9 * cloud; now.disc *= Math.max(0, 1 - 1.3 * cloud); now.shade *= 1 - cloud; now.aurora *= 1 - cloud; now.cover += (1.5 - now.cover) * cloud; now.veil += 0.3 * thick; now.near *= 1 - 0.45 * thick; now.far *= 1 - 0.42 * thick;
      now.rim[0].copy(color(a.rim[0])).lerp(color(b.rim[0]), k); now.rim[1] = a.rim[1] + (b.rim[1] - a.rim[1]) * k;
      u.glowSize.value = now.glowSize; u.night.value = now.stars; u.moon.value = Math.min(1, Math.max(0, now.stars * 2.4 - 0.5)); u.disc.value = now.disc; u.veil.value = now.veil; u.cover.value = now.cover; u.aurora.value = now.aurora; shared.cloudShade.value = now.shade; shared.rim.value.copy(now.rim[0]).multiplyScalar(now.rim[1]); stars.visible = now.stars > 0.02;
      // The sun moves in steps too small to see. The edges of the shadows would crawl if it moved all the time.
      aim.copy(A1.set(...a.from).normalize()).lerp(B1.set(...b.from).normalize(), k).normalize(); if (aim.dot(dir) < 0.999985) { dir.copy(aim); face(); }
    },
    /** What country the air belongs to: a list of [kind, share], as regions.js gives it. Null for a place without. */
    country(list, sea = 0) {
      u.sea.value = sea; // out at sea there are no hills
      const night = place === 'night' ? 1 : 0; seen = 1; land.haze.set(mood.haze); land.hill.set(mood.hill); if (!list) return; const h = mixed.set(mood.haze).clone(), l = mixed.set(mood.hill).clone(), much = 0.85 * (mood.own ?? 1), light = Math.min(1, (h.r * 0.3 + h.g * 0.6 + h.b * 0.1) / lum(color(MOODS[place].haze))); land.haze.setRGB(0, 0, 0); land.hill.setRGB(0, 0, 0); seen = 0;
      for (const [id, w] of list) { const A = AIR[id]; seen += w * (A?.far ?? 1); land.haze.add(mixed.copy(h).lerp(over.set(A?.haze[night] ?? mood.haze).multiplyScalar(A ? light : 1), much).multiplyScalar(w)); land.hill.add(mixed.copy(l).lerp(over.set(A?.hill[night] ?? mood.hill).multiplyScalar(A ? light : 1), much).multiplyScalar(w)); }
      dim = -1;
    },
    /** Lightning lights up the sky, from 0 to 1. */
    flash(k) { u.flash.value = this.uniforms.flash.value = k; bright = k; },
    /** How far from the player there are shadows, in metres each way. */
    set shadowSpan(n) { if (n === span) return; span = n; Object.assign(sun.shadow.camera, { left: -n, right: n, top: n, bottom: -n }); sun.shadow.camera.updateProjectionMatrix(); },
    /** What the library draws in its place: mountains and clouds (wild/horizon.js). */
    set plainSky(on) { hills.visible = clouds.visible = on; moon.visible = on && u.night.value > 0.02; },
    /** `k` from 0 to 1: how far the light has gone. Only the wild has it. */
    gloom(k) {
      const G = GLOOM[place]; if (!G || (Math.abs(k - dim) < 0.004 && !bright)) return;
      dim = k; const e = k * k * (3 - 2 * k);
      for (const c of ['top', 'middle', 'haze', 'hill', 'glow', 'cloud', 'cloudShade']) u[c].value.copy(c in land ? over.copy(land[c]).convertLinearToSRGB() : screen(mood[c])).lerp(screen(G[c]), e);
      scene.fog.color.copy(land.haze).lerp(mixed.set(G.haze), e).lerp(over.copy(land.hill).lerp(mixed.set(G.hill), e), aerial); // what is far away turns to the colour of the hills behind it
      sun.color.set(mood.sun).lerp(mixed.set(G.sun), e); sun.intensity = mood.sunPower + (G.sunPower - mood.sunPower) * e;
      fill.color.set(mood.up).lerp(mixed.set(G.up), e); fill.groundColor.set(mood.down).lerp(mixed.set(G.down), e); fill.intensity = (mood.fill + (G.fill - mood.fill) * e) * (1 + bright * 1.4);
      if (mood.land) { u.farLight.value.copy(over.copy(mood.land).convertLinearToSRGB()).lerp(screen(G.cloud), e); u.farShade.value.copy(over.copy(mood.dark).lerp(land.hill, 0.4).convertLinearToSRGB()).lerp(screen(G.hill), e); }
    },
    /** How far one sees. Out on a trip the land goes on behind the next hill, so it is further. */
    reach(k) { scene.fog.near = mood.near * (k > 1 ? 1.15 : 1);  scene.fog.far = mood.far * k * (k > 1 ? seen : 1); aerial = k > 1 ? 0.42 : 0; this.uniforms.near.value = scene.fog.near; this.uniforms.far.value = scene.fog.far; },
    set(name) {
      mood = MOODS[name]; place = name; dim = 0; seen = 1; u.sea.value = 0; land.haze.set(mood.haze); land.hill.set(mood.hill);
      for (const k of ['top', 'middle', 'haze', 'hill', 'glow', 'cloud', 'cloudShade']) u[k].value.copy(screen(mood[k]));
      u.glowSize.value = mood.glowSize; u.night.value = mood.stars; u.disc.value = mood.disc; shared.cloudShade.value = mood.shade;
      dir.set(...mood.from).normalize(); face(); this.flash(0); this.plainSky = true; this.shadowSpan = SHADOW_SPAN;
      scene.fog.color.set(mood.haze); scene.fog.near = mood.near; scene.fog.far = mood.far;
      sun.color.set(mood.sun); sun.intensity = mood.sunPower;
      fill.color.set(mood.up); fill.groundColor.set(mood.down); fill.intensity = mood.fill;
      shared.rim.value.set(mood.rim[0]).multiplyScalar(mood.rim[1]);
      stars.visible = moon.visible = mood.stars > 0;
      moon.position.set(dir.x, dir.y * 0.55, dir.z).normalize().multiplyScalar(230);
    },
    /** Keeps the sky around the camera and the shadows around what the player is looking at. */
    follow(camera, focus, time) {
      if (every > 1 && frame++ % every === 0) renderer.shadowMap.needsUpdate = true;
      dome.position.copy(camera.position); stars.position.copy(camera.position);
      moon.position.set(dir.x, dir.y * 0.55, dir.z).normalize().multiplyScalar(230).add(camera.position); moon.rotation.y = Math.atan2(-dir.x, -dir.z);
      // The hills stay behind a little as the player walks, but nobody ever gets there.
      const out = Math.hypot(camera.position.x, camera.position.z), lag = 45 * Math.tanh(out / 110) / Math.max(out, 0.001);
      const lift = Math.max(0, camera.position.y - 4) * 0.85; hills.position.set(camera.position.x * (1 - lag), lift, camera.position.z * (1 - lag));
      clouds.position.set(camera.position.x * (1 - lag / 2), lift, camera.position.z * (1 - lag / 2));
      // Move in whole shadow pixels, or every edge would crawl as the player walks.
      const step = (span * 2) / sun.shadow.mapSize.x;
      spot.copy(focus).applyQuaternion(turn);
      spot.x = Math.round(spot.x / step) * step; spot.y = Math.round(spot.y / step) * step;
      spot.applyQuaternion(back);
      sun.target.position.copy(spot); sun.position.copy(spot).addScaledVector(dir, 75);
    },
  };
}
