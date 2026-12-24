// Skies: gradient, stars, the broken moon and its pieces, northern lights, clouds, mountains on the horizon,
// and the sun or moon light that goes with them.
//
//   const sky = createSky(scene, renderer, nature, { horizon: HORIZONS.peaks });   // groups 'sky' and 'land'
//   sky.set('night');                      // or sky.between('sunset', 'night', 0.4)
//   sky.follow(camera, focus, time);       // every frame
//
// It has the same calls as scenery/atmosphere.js, so it can take its place. Colours are as seen on screen.

import * as THREE from 'three';
import { MOODS } from '../scenery/atmosphere.js';
import { seeded, shared, speck } from '../scenery/kit.js';
import { climate } from './material.js';
import { HORIZONS } from './recipes.js';

export { HORIZONS };

/** `far` is the light and the shade on mountains. `cover` is the share of clouds, `veil` how much haze hides the land. */
export const SKIES = {
  dawn: { top: '#7C9FD8', middle: '#F2C6C4', haze: '#FFD9B8', glow: '#FFF0C8', glowSize: 0.8, cloud: '#FFE6DE', cloudShade: '#A99CC4', from: [40, 20, 4], sun: '#FFD0A8', sunPower: 3.2, up: '#C4CCF0', down: '#6E6A60', fill: 1.4, near: 36, far: 170, rim: ['#ffd0c0', 0.12], stars: 0.15, moon: 0, aurora: 0, cover: 0.7, veil: 0.35, farLight: '#FFE2D4', farShade: '#8890BC' },
  day: { ...MOODS.day, from: [-34, 40, 14], near: 60, far: 260, moon: 0, aurora: 0, cover: 0.8, veil: 0.24, farLight: '#FFFFFF', farShade: '#7F9CC8' },
  sunset: { ...MOODS.home, near: 40, far: 190, moon: 0, aurora: 0, cover: 0.8, veil: 0.32, farLight: '#FFD2A4', farShade: '#7C7898' },
  dusk: { top: '#2B2F6E', middle: '#8A5C94', haze: '#F09A78', glow: '#FFC890', glowSize: 0.7, cloud: '#D88C9C', cloudShade: '#54477E', from: [-44, 18, -26], sun: '#FFB08C', sunPower: 2.4, up: '#A8A4DC', down: '#5C5468', fill: 1.55, near: 36, far: 170, rim: ['#ffb0a0', 0.25], stars: 0.6, moon: 1, cool: 0.25, aurora: 0, cover: 0.6, veil: 0.3, farLight: '#D898A4', farShade: '#544E84' },
  night: { ...MOODS.night, from: [-46, 40, -26], near: 44, far: 210, stars: 1, moon: 1, aurora: 0.8, cool: 0.45, cover: 0.35, veil: 0.3, farLight: '#A8C8EC', farShade: '#33507E' },
  storm: { top: '#3E4C60', middle: '#66778A', haze: '#93A2AA', glow: '#C8D4D8', glowSize: 0.15, cloud: '#8996A4', cloudShade: '#46525F', from: [-20, 48, -20], sun: '#D4DEE8', sunPower: 1.5, up: '#B4C4D4', down: '#56605A', fill: 1.75, near: 22, far: 120, rim: ['#c4dcf0', 0.16], stars: 0, moon: 0, aurora: 0, cover: 1.5, veil: 0.5, farLight: '#A2AEB8', farShade: '#5C6A78' },
  snow: { top: '#A9BACD', middle: '#C6D2DF', haze: '#E4EAF0', glow: '#FFFFFF', glowSize: 0.3, cloud: '#EDF1F6', cloudShade: '#AEBBCB', from: [-24, 40, 26], sun: '#F6F4F0', sunPower: 2.0, up: '#D6E2F4', down: '#9AA4B4', fill: 1.75, near: 26, far: 130, rim: ['#ffffff', 0.08], stars: 0, moon: 0, aurora: 0, cover: 1.2, veil: 0.5, farLight: '#F0F4FA', farShade: '#9CACC2' },
};

const plain = (uniforms, vertexShader, fragmentShader, extra = {}) => new THREE.ShaderMaterial({ uniforms, vertexShader, fragmentShader, depthWrite: false, fog: false, ...extra });
const screen = (color) => new THREE.Color(color).convertLinearToSRGB();
const COLORS = ['top', 'middle', 'haze', 'glow', 'cloud', 'cloudShade', 'farLight', 'farShade'], LIGHTS = ['sun', 'up', 'down'], NUMBERS = ['glowSize', 'sunPower', 'fill', 'near', 'far', 'stars', 'moon', 'aurora', 'cover', 'veil', 'cool', 'shade'];
/** Unlit pieces of the library: their own colours, lit from one side by the colours of the sky. */
const FACES = /* glsl */`attribute vec3 color; attribute vec4 fx; varying vec3 vC, vN, vAt; varying float vGlow;
  void main() { mat4 m = modelMatrix;
    #ifdef USE_INSTANCING
      m = modelMatrix * instanceMatrix;
    #endif
    vC = pow( color, vec3( 0.4545 ) ); vGlow = fx.x; vN = normalize( mat3( m ) * normal ); vec4 p = m * vec4( position, 1.0 ); vAt = p.xyz; gl_Position = projectionMatrix * viewMatrix * p; }`;
const NOISE = /* glsl */`float hash( vec2 p ) { return fract( sin( dot( p, vec2( 127.1, 311.7 ) ) ) * 43758.5453 ); }
  float noise( vec2 p ) { vec2 i = floor( p ), f = fract( p ); f = f * f * ( 3.0 - 2.0 * f ); return mix( mix( hash( i ), hash( i + vec2( 1.0, 0.0 ) ), f.x ), mix( hash( i + vec2( 0.0, 1.0 ) ), hash( i + vec2( 1.0, 1.0 ) ), f.x ), f.y ); }`;

export function createSky(scene, renderer, nature, { horizon = HORIZONS.peaks, moonAt = [-0.42, 0.31, -1], moonSize = 1, clouds: amount = 30, shadowSpan = 24, seed = 77, turn: round = 0 } = {}) {
  const u = Object.fromEntries([...COLORS.map((k) => [k, { value: new THREE.Color() }]), ...NUMBERS.map((k) => [k, { value: 0 }])]); u.sunAt = { value: new THREE.Vector3(0, 1, 0) }; u.uTime = shared.time; u.flash = { value: 0 };
  const sky = new THREE.Group(), rand = seeded(seed), moonDir = new THREE.Vector3(...moonAt).normalize(); scene.add(sky);

  const dome = new THREE.Mesh(new THREE.SphereGeometry(900, 32, 20), plain(u, 'varying vec3 vDir; void main() { vDir = position; gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 ); }',
    `varying vec3 vDir; uniform vec3 top, middle, haze, glow, sunAt; uniform float glowSize, stars, flash; ${NOISE}
     void main() {
       vec3 d = normalize( vDir ); float h = max( 0.0, d.y );
       vec3 c = mix( haze, middle, smoothstep( 0.02, 0.24, h ) ); c = mix( c, top, smoothstep( 0.16, 0.62, h ) );
       vec3 low = normalize( vec3( sunAt.x, sunAt.y * 0.55, sunAt.z ) ); float near = max( 0.0, dot( d, low ) );
       c = mix( c, glow, glowSize * ( 0.55 * pow( near, 6.0 ) + 0.45 * pow( near, 60.0 ) ) );
       // The milky band across a clear night.
       vec3 n = normalize( vec3( 0.42, 0.72, -0.55 ) ); float off = dot( d, n ); vec2 q = vec2( atan( d.x, - d.z ) * 3.0, off * 7.0 );
       float cloudy = noise( q * 1.4 + 3.0 ) * 0.6 + noise( q * 3.7 ) * 0.4, band = exp( - pow( ( off + 0.1 * ( cloudy - 0.5 ) ) * 6.0, 2.0 ) );
       c += vec3( 0.42, 0.5, 0.66 ) * band * cloudy * 0.42 * stars * smoothstep( 0.08, 0.4, h );
       c += vec3( 0.55, 0.6, 0.7 ) * flash * 0.6;
       c += ( fract( sin( dot( gl_FragCoord.xy, vec2( 12.9898, 78.233 ) ) ) * 43758.5453 ) - 0.5 ) / 255.0;
       gl_FragColor = vec4( c, 1.0 );
     }`, { side: THREE.BackSide })); dome.renderOrder = -40;

  // ---- Stars: many small ones, a few large with points -----------------------------------------------
  const at = [], more = [], tint = [], c = new THREE.Color();
  for (let i = 0; i < 900; i++) {
    const a = rand() * 6.283, y = 0.05 + rand() * 0.94, k = Math.sqrt(1 - y * y), big = i % 45 === 0; at.push(Math.sin(a) * k * 860, y * 860, Math.cos(a) * k * 860);
    more.push(big ? 9 + rand() * 5 : 1.3 + rand() ** 4 * 3, big ? 1 : 0, rand() * 6.283); c.set(rand.pick(['#ffffff', '#dfeaff', '#fff0d8', '#d8f4ff', '#ffe2dc'])); tint.push(c.r, c.g, c.b);
  }
  const starGeo = new THREE.BufferGeometry(); starGeo.setAttribute('position', new THREE.Float32BufferAttribute(at, 3)); starGeo.setAttribute('more', new THREE.Float32BufferAttribute(more, 3)); starGeo.setAttribute('tint', new THREE.Float32BufferAttribute(tint, 3));
  const stars = new THREE.Points(starGeo, plain({ uTime: shared.time, stars: u.stars, scale: { value: renderer.getPixelRatio() } },
    'attribute vec3 more, tint; uniform float uTime, scale; varying float vA, vBig; varying vec3 vC; void main() { vC = tint; vBig = more.y; vA = 0.7 + 0.3 * sin( uTime * ( 0.8 + more.z * 0.3 ) + more.z * 9.0 ); gl_PointSize = more.x * scale; gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 ); }',
    'varying float vA, vBig; varying vec3 vC; uniform float stars; void main() { vec2 p = abs( gl_PointCoord - 0.5 ) * 2.0; float round = 1.0 - smoothstep( 0.6, 1.0, length( p ) ), sharp = clamp( 1.0 - sqrt( p.x ) - sqrt( p.y ) + 0.12, 0.0, 1.0 ) * 3.0; gl_FragColor = vec4( vC, min( 1.0, mix( round, sharp, vBig ) ) * vA * stars ); }', { transparent: true })); stars.renderOrder = -39;

  // ---- The moon ----------------------------------------------------------------------------------------
  const moon = createMoon(nature, u, moonDir, moonSize);

  // ---- Northern lights: two hanging curtains -------------------------------------------------------------
  const curtains = createCurtains(u.aurora, 1);

  // ---- Clouds: three rings, drawn once for each shape ---------------------------------------------------------
  const cloudMat = plain(u, FACES, 'varying vec3 vC, vN, vAt; uniform vec3 cloud, cloudShade, haze, sunAt; uniform float flash; void main() { float k = smoothstep( -0.75, 0.55, dot( normalize( vN ), normalize( sunAt * 0.6 + vec3( 0.0, 1.0, 0.0 ) ) ) ); vec3 c = mix( cloudShade, cloud, k ); c = mix( c, haze, 0.12 * ( 1.0 - smoothstep( 20.0, 110.0, vAt.y ) ) ); gl_FragColor = vec4( c + flash * 0.35, 1.0 ); }', { depthWrite: true });
  const drifting = [], kinds = ['cloud1', 'cloud2', 'cloud3', 'cloudbank1', 'wisp1'].filter((id) => nature.has(id)), byKind = new Map(kinds.map((k) => [k, []]));
  for (let i = 0; i < Math.ceil(amount * 1.6); i++) { // `cover` decides how many of them show
    const kind = kinds[i % 7 === 5 ? 4 : i % 5 === 3 ? 3 : i % 3], high = kind === 'wisp1', a = i * 2.39996 + rand.range(-0.2, 0.2), r = rand.range(330, 520), y = high ? rand.range(190, 290) : rand.range(70, 170), s = rand.range(5.5, 11) * (kind === 'cloudbank1' ? 0.75 : 1);
    byKind.get(kind)?.push({ at: new THREE.Vector3(Math.sin(a) * r, y, Math.cos(a) * r), turn: a, size: s, rank: i / amount });
  }
  const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), S = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0), clouds = new THREE.Group();
  for (const [kind, all] of byKind) { if (!all.length) continue; const mesh = new THREE.InstancedMesh(nature.shape(kind), cloudMat, all.length); mesh.renderOrder = -34; mesh.userData.all = all; clouds.add(mesh); drifting.push(mesh); }
  const spreadClouds = () => { for (const mesh of drifting) { let n = 0; for (const it of mesh.userData.all) if (it.rank < u.cover.value) mesh.setMatrixAt(n++, M.compose(it.at, Q.setFromAxisAngle(UP, it.turn), S.setScalar(it.size))); mesh.count = n; mesh.instanceMatrix.needsUpdate = true; } };

  // ---- The horizon ------------------------------------------------------------------------------------------------
  const landMat = plain({ ...u, snow: climate.snow, snowColor: climate.snowColor }, FACES, 'varying vec3 vC, vN, vAt; varying float vGlow; uniform vec3 farLight, farShade, haze, sunAt, snowColor; uniform float veil, flash, snow, cool; void main() { float k = smoothstep( -0.15, 0.85, dot( normalize( vN ), sunAt ) ); vec3 own = mix( vC, snowColor, smoothstep( 0.62, 0.5, 1.0 - snow * 0.5 ) * smoothstep( 0.3, 0.5, vN.y ) ); own = mix( own, dot( own, vec3( 0.3, 0.6, 0.1 ) ) * vec3( 0.8, 1.0, 1.15 ), cool ); vec3 c = own * mix( farShade, farLight, k ); float d = length( vAt.xz - cameraPosition.xz ); float mist = clamp( veil * 0.7 + smoothstep( 120.0, 620.0, d ) * 0.45 + 0.6 * ( 1.0 - smoothstep( -4.0, 26.0, vAt.y ) ), 0.0, 1.0 ); c = mix( c, haze, mist ); c = mix( c, vC * 1.1, vGlow * 0.8 ); gl_FragColor = vec4( min( c + flash * 0.12, 1.0 ), 1.0 ); }', { depthWrite: true });
  const land = new THREE.Group(), places = new Map();
  for (const [id, degrees, distance, size, turn] of horizon) if (nature.has(id)) (places.get(id) || places.set(id, []).get(id)).push({ degrees, distance, size, turn });
  for (const [id, list] of places) {
    const mesh = new THREE.InstancedMesh(nature.shape(id), landMat, list.length); mesh.renderOrder = -32;
    list.forEach((it, i) => { const a = ((it.degrees + round) * Math.PI) / 180; mesh.setMatrixAt(i, M.compose(new THREE.Vector3(Math.sin(a) * it.distance, -5, -Math.cos(a) * it.distance), Q.setFromAxisAngle(UP, -a + (it.turn % 0.6) * 0.5), S.setScalar(it.size))); }); land.add(mesh);
  }
  sky.add(dome, stars, moon, ...curtains, clouds, land); sky.traverse((o) => { o.frustumCulled = false; });

  // ---- Light ------------------------------------------------------------------------------------------------------
  scene.fog = new THREE.Fog(0xffffff, 40, 200);
  const fill = new THREE.HemisphereLight(0xffffff, 0x888888, 1), sun = new THREE.DirectionalLight(0xffffff, 1); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.normalBias = 0.06; sun.shadow.bias = -0.0004; sun.shadow.radius = 1.6;
  Object.assign(sun.shadow.camera, { left: -shadowSpan, right: shadowSpan, top: shadowSpan, bottom: -shadowSpan, near: 5, far: 170 }); scene.add(fill, sun, sun.target);
  const dir = new THREE.Vector3(), back = new THREE.Quaternion(), turn = new THREE.Quaternion(), spot = new THREE.Vector3(), O = new THREE.Vector3(), from = new THREE.Vector3(); let mood = null, every = 1, frame = 0;

  function show(a, b = a, k = 0) {
    mood = k < 0.5 ? a : b;
    for (const n of COLORS) u[n].value.copy(screen(a[n])).lerp(screen(b[n]), k);
    for (const n of NUMBERS) u[n].value = (a[n] ?? 0) * (1 - k) + (b[n] ?? 0) * k;
    climate.cool.value = u.cool.value; shared.cloudShade.value = u.shade.value;
    const light = (n) => new THREE.Color(a[n]).lerp(new THREE.Color(b[n]), k);
    sun.color.copy(light(LIGHTS[0])); fill.color.copy(light(LIGHTS[1])); fill.groundColor.copy(light(LIGHTS[2])); sun.intensity = u.sunPower.value; fill.intensity = u.fill.value;
    dir.set(...a.from).normalize().lerp(from.set(...b.from).normalize(), k); dir.y = Math.max(dir.y, 0.22); dir.normalize(); u.sunAt.value.copy(dir);
    scene.fog.color.set(a.haze).lerp(new THREE.Color(b.haze), k); scene.fog.near = u.near.value; scene.fog.far = u.far.value;
    shared.rim.value.set(a.rim[0]).multiplyScalar(a.rim[1]);
    stars.visible = u.stars.value > 0.01; moon.visible = u.moon.value > 0.01; for (const m of curtains) m.visible = u.aurora.value > 0.01;
    back.setFromRotationMatrix(M.lookAt(dir, O.set(0, 0, 0), UP)); turn.copy(back).invert(); spreadClouds();
  }
  return {
    group: sky, sun, fill, toSun: dir, moon, uniforms: u,
    get mood() { return mood; },
    set shadowEvery(n) { every = n; renderer.shadowMap.autoUpdate = n === 1; },
    set(name) { show(SKIES[name]); },
    /** Part of the way from one sky to another, for a day that goes by. */
    between(a, b, k) { show(SKIES[a], SKIES[b], k); },
    /** Changes single values, such as { aurora: 1, cover: 0 }, on top of what is set. */
    tune(values) { for (const [k, v] of Object.entries(values)) if (NUMBERS.includes(k)) u[k].value = v; for (const m of curtains) m.visible = u.aurora.value > 0.01; stars.visible = u.stars.value > 0.01; moon.visible = u.moon.value > 0.01; sun.intensity = u.sunPower.value; fill.intensity = u.fill.value; scene.fog.near = u.near.value; scene.fog.far = u.far.value; spreadClouds(); },
    /** 0 to 1: lightning lights up the clouds. */
    flash(k) { u.flash.value = k; fill.intensity = u.fill.value * (1 + k * 1.6); },
    follow(camera, focus, time) {
      if (every > 1 && frame++ % every === 0) renderer.shadowMap.needsUpdate = true;
      const p = camera.position; dome.position.copy(p); stars.position.copy(p); for (const m of curtains) m.position.set(p.x, 0, p.z);
      moon.position.copy(moonDir).multiplyScalar(560).add(p); moon.lookAt(p); moon.drift(time);
      land.position.set(p.x * 0.85, 0, p.z * 0.85); clouds.position.set(p.x * 0.9, 0, p.z * 0.9); clouds.rotation.y = time * 0.0022;
      const step = (shadowSpan * 2) / 2048; spot.copy(focus).applyQuaternion(turn); spot.x = Math.round(spot.x / step) * step; spot.y = Math.round(spot.y / step) * step; spot.applyQuaternion(back);
      sun.target.position.copy(spot); sun.position.copy(spot).addScaledVector(dir, 85);
    },
    dispose() { climate.cool.value = 0; shared.cloudShade.value = 0; scene.remove(sky, fill, sun, sun.target); sun.shadow.map?.dispose(); for (const m of [...drifting, ...land.children]) m.dispose(); scene.fog = null; },
  };
}

/** The broken moon with its loose pieces. `u` holds top, middle and moon (0 to 1). `drift(time)` lets the pieces float. */
export function createMoon(nature, u, moonDir, moonSize = 1) {
  const moon = new THREE.Group(), pieces = [], rock = plain({ ...u, moonDir: { value: moonDir } }, FACES,
    'varying vec3 vC, vN, vAt; varying float vGlow; uniform vec3 top, middle; uniform float moon; void main() { float lit = 0.5 + 0.5 * dot( normalize( vN ), normalize( cameraPosition - vAt + vec3( -260.0, 220.0, 0.0 ) ) ); vec3 c = vC * mix( vec3( 0.5, 0.58, 0.76 ), vec3( 1.02, 1.04, 1.02 ), smoothstep( 0.25, 0.9, lit ) ); c = mix( c, vC * 1.1, vGlow ); gl_FragColor = vec4( mix( mix( top, middle, 0.3 ), c, 0.94 * moon ), 1.0 ); }', { depthWrite: true });
  if (nature.has('moon1')) {
    moon.add(new THREE.Mesh(nature.shape('moon1'), rock));
    const loose = new THREE.Mesh(nature.shape('moonpieces1'), rock); moon.add(loose); pieces.push(loose);
  }
  const halo = new THREE.Mesh(new THREE.PlaneGeometry(74, 74), plain({ moon: u.moon }, 'varying vec2 vP; void main() { vP = uv * 2.0 - 1.0; gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 ); }',
    'varying vec2 vP; uniform float moon; void main() { float d = max( 0.0, 1.0 - length( vP ) ); gl_FragColor = vec4( vec3( 0.5, 0.72, 0.86 ) * d * d * 0.42 * moon, 1.0 ); }', { transparent: true, blending: THREE.AdditiveBlending }));
  halo.position.z = -14; halo.renderOrder = -38; moon.add(halo); for (const m of moon.children) if (m !== halo) m.renderOrder = -37;
  moon.scale.setScalar(5 * moonSize);
  moon.drift = (time) => { for (const q of pieces) { q.rotation.z = 0.02 * Math.sin(time * 0.05); q.position.y = 0.3 * Math.sin(time * 0.11); } };
  return moon;
}

/** Northern lights: two hanging curtains. `strength` is a uniform from 0 to 1, `size` how far away they hang. */
export function createCurtains(strength, size = 1) {
  const strip = (from, to, r, base, high, id) => {
    const g = new THREE.BufferGeometry(), p = [], q = [], index = [], n = 90;
    for (let i = 0; i <= n; i++) { const k = i / n, a = from + (to - from) * k, rr = r + 40 * Math.sin(k * 9 + id * 2), y = base + 16 * Math.sin(k * 7 + id) + 9 * Math.sin(k * 17 + id * 3); for (const h of [0, 1]) { p.push(Math.sin(a) * rr, y + h * high, -Math.cos(a) * rr); q.push(k, h); } if (i < n) index.push(i * 2, i * 2 + 2, i * 2 + 1, i * 2 + 1, i * 2 + 2, i * 2 + 3); }
    g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(q, 2)); g.setIndex(index); return g;
  };
  const lights = plain({ uTime: shared.time, aurora: strength }, 'varying vec2 vUv2; uniform float uTime; void main() { vUv2 = uv; vec3 p = position; p.y += 8.0 * sin( uTime * 0.17 + uv.x * 12.0 ); p.x += 9.0 * sin( uTime * 0.11 + uv.x * 8.0 ); gl_Position = projectionMatrix * modelViewMatrix * vec4( p, 1.0 ); }',
    `varying vec2 vUv2; uniform float uTime, aurora; ${NOISE}
     void main() { float x = vUv2.x, h = vUv2.y; float folds = 0.35 + 0.65 * noise( vec2( x * 26.0 + uTime * 0.12, uTime * 0.05 ) ), rays = 0.55 + 0.45 * noise( vec2( x * 150.0 - uTime * 0.3, h * 1.4 ) );
       float body = smoothstep( 0.0, 0.06, h ) * pow( 1.0 - h, 1.7 ), ends = smoothstep( 0.0, 0.14, x ) * smoothstep( 1.0, 0.86, x );
       vec3 c = mix( vec3( 0.2, 0.95, 0.62 ), vec3( 0.56, 0.36, 0.96 ), smoothstep( 0.08, 0.62, h + 0.25 * noise( vec2( x * 9.0, 2.0 ) ) ) );
       gl_FragColor = vec4( c * folds * rays * body * ends * aurora * 0.62, 1.0 ); }`, { transparent: true, blending: THREE.AdditiveBlending, side: THREE.DoubleSide });
  return [strip(-1.35, 0.5, 620, 95, 130, 1), strip(-0.5, 1.25, 680, 135, 150, 4)].map((g) => { g.scale(size, size, size); const m = new THREE.Mesh(g, lights); m.renderOrder = -36; return m; });
}

/** Shooting stars, one now and then. Add `group` to the scene. */
export function createShootingStars(seed = 5) {
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, 1, 0, 0, 1, 1, 0, 0, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
  const mat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, fog: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { k: { value: 0 } }, vertexShader: 'varying vec2 vP; void main() { vP = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4( position.x * 110.0, ( position.y - 0.5 ) * 2.6, 0.0, 1.0 ); }', fragmentShader: 'varying vec2 vP; uniform float k; void main() { float w = 1.0 - abs( vP.y * 2.0 - 1.0 ); gl_FragColor = vec4( vec3( 0.85, 0.95, 1.0 ) * pow( vP.x, 2.5 ) * w * k, 1.0 ); }' });
  const mesh = new THREE.Mesh(g, mat); mesh.frustumCulled = false; mesh.renderOrder = -38;
  return { group: mesh, update(camera, time) {
    const every = 7, n = Math.floor(time / every), t = (time - n * every) / 0.9, a = -0.9 + 1.8 * speck(seed, n), y = 0.35 + 0.3 * speck(seed, n, 2), s = speck(seed, n, 3) > 0.5 ? 1 : -1;
    mesh.visible = t < 1; if (t >= 1) return; mat.uniforms.k.value = Math.sin(t * Math.PI);
    mesh.position.set(Math.sin(a) * 700, y * 700, -Math.cos(a) * 700).add(camera.position); mesh.quaternion.copy(camera.quaternion); mesh.rotateZ(s > 0 ? -0.5 : Math.PI + 0.5); mesh.translateX(t * 260);
  } };
}

/** A rainbow opposite the sun. */
export function createRainbow() {
  const mesh = new THREE.Mesh(new THREE.RingGeometry(0.86, 1, 72, 1, 0, Math.PI), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, fog: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { strength: { value: 0.3 } }, vertexShader: 'varying vec2 vP; void main() { vP = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 ); }',
    fragmentShader: 'varying vec2 vP; uniform float strength; void main() { float k = ( length( vP ) - 0.86 ) / 0.14; vec3 c = clamp( abs( fract( ( 1.0 - k ) * 0.78 + vec3( 1.0, 0.6667, 0.3333 ) ) * 6.0 - 3.0 ) - 1.0, 0.0, 1.0 ); gl_FragColor = vec4( c * strength * smoothstep( 0.0, 0.25, k ) * smoothstep( 1.0, 0.75, k ) * smoothstep( 0.0, 0.35, vP.y ), 1.0 ); }' }));
  mesh.scale.setScalar(260); mesh.renderOrder = -31; mesh.frustumCulled = false;
  return { group: mesh, update(camera, toSun) { mesh.position.set(camera.position.x - toSun.x * 420, -10, camera.position.z - toSun.z * 420); mesh.lookAt(camera.position.x, -10, camera.position.z); } };
}
