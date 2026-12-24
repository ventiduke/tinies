// Water in flat facets: lakes, rivers, a sea and waterfalls. It mirrors the colours of the sky, glitters under
// the sun or the moon, foams at the bank, shows rings in the rain, and freezes.
//
//   const water = createWater(sky);                       // one material for all of it
//   scene.add(water.lake(0, -20, 12), water.river([[-40, 0], [0, 6], [40, -4]], 5));
//
// Like the paths, still water is drawn straight after the ground without a depth test: keep the land under it flat.
// With `real`, it lies at height 0 in land that goes up and down, and hides what is under it (`pieces`).

import * as THREE from 'three';
import { shared, speck } from '../scenery/kit.js';
import { climate } from './material.js';

const NOISE = 'float hash( vec2 p ) { return fract( sin( dot( p, vec2( 127.1, 311.7 ) ) ) * 43758.5453 ); } float noise( vec2 p ) { vec2 i = floor( p ), f = fract( p ); f = f * f * ( 3.0 - 2.0 * f ); return mix( mix( hash( i ), hash( i + vec2( 1.0, 0.0 ) ), f.x ), mix( hash( i + vec2( 0.0, 1.0 ) ), hash( i + vec2( 1.0, 1.0 ) ), f.x ), f.y ); }';

/** `shallow` and `deep` are the colours by day. `ice` from 0 to 1 freezes it. */
export function createWater(sky, { shallow = '#6fc4c0', deep = '#2c7f9c', waves = 1, mirror = 0, moonAt = null, real = false } = {}) {
  const c = (x) => ({ value: new THREE.Color(x).convertLinearToSRGB() }), S = sky.uniforms;
  const u = { uTime: shared.time, uWet: climate.wet, uWind: climate.wind, shallow: c(shallow), deep: c(deep), waves: { value: waves }, still: { value: mirror }, farShade: S.farShade, ice: { value: 0 }, top: S.top, middle: S.middle, haze: S.haze, glow: S.glow, sunAt: S.sunAt, moon: S.moon, near: S.near, far: S.far, flash: S.flash, moonAt: { value: moonAt || new THREE.Vector3(-0.36, 0.44, -1).normalize() } };
  const mat = new THREE.ShaderMaterial({ uniforms: u, depthTest: real, depthWrite: real, fog: false, side: THREE.DoubleSide,
    vertexShader: `attribute float shore; attribute vec2 flow; uniform float uTime, waves, ice, uWind; varying vec3 vAt; varying float vShore; varying vec2 vFlow;
      void main() { vec3 p = position; float free = smoothstep( 0.0, 1.5, shore ) * ( 1.0 - ice ) * waves * ( 0.7 + 0.3 * uWind );
        p.y += free * ( 0.07 * sin( p.x * 0.9 + uTime * 1.1 ) + 0.06 * sin( p.z * 1.2 - uTime * 0.9 + p.x * 0.5 ) + 0.05 * sin( ( p.x - p.z ) * 0.62 + uTime * 1.6 ) );
        vAt = p; vShore = shore; vFlow = flow; gl_Position = projectionMatrix * viewMatrix * modelMatrix * vec4( p, 1.0 ); }`,
    fragmentShader: `varying vec3 vAt; varying float vShore; varying vec2 vFlow; uniform vec3 shallow, deep, top, middle, haze, glow, sunAt, moonAt, farShade; uniform float uTime, uWet, ice, moon, near, far, flash, still; ${NOISE}
      float rings( vec2 p ) { float r = 0.0; for ( int k = 0; k < 2; k ++ ) { vec2 q = p * ( k == 0 ? 1.1 : 1.7 ) + float( k ) * 7.3, i = floor( q ), f = fract( q ); float t = uTime * 1.3 + hash( i ) * 9.0, n = floor( t ), a = t - n; vec2 c = 0.3 + 0.4 * vec2( hash( i + n ), hash( i - n ) ); float d = length( f - c ); r += ( 1.0 - smoothstep( 0.0, 0.05, abs( d - a * 0.3 ) ) ) * ( 1.0 - a ); } return r; }
      void main() {
        vec3 view = normalize( vAt - cameraPosition ), n = normalize( cross( dFdx( vAt ), dFdy( vAt ) ) ); if ( n.y < 0.0 ) n = - n;
        float day = dot( haze, vec3( 0.3, 0.6, 0.1 ) ), dist = distance( vAt, cameraPosition );
        n = normalize( mix( n, vec3( 0.0, 1.0, 0.0 ), smoothstep( 25.0, 120.0, dist ) * 0.7 ) );
        vec3 r = reflect( view, n ); r.y = abs( r.y );
        vec3 mirror = mix( haze, middle, smoothstep( 0.02, 0.3, r.y ) ); mirror = mix( mirror, top, smoothstep( 0.25, 0.8, r.y ) );
        float depth = smoothstep( 0.0, 5.5, vShore + ( noise( vAt.xz * 0.5 ) - 0.5 ) * 1.4 );
        vec3 body = mix( shallow, deep, floor( depth * 4.0 + 0.5 ) / 4.0 ) * ( 0.3 + 0.8 * day ) + top * 0.12;
        if ( still > 0.0 ) { // calm water shows the hills, the trees on the bank and the moon
          vec3 q = normalize( vec3( view.x + n.x * 0.25, abs( view.y ) + abs( n.z ) * 0.12, view.z + n.z * 0.25 ) ); float around = atan( q.x, - q.z ), high = q.y / max( 0.2, length( q.xz ) );
          float hills = 0.08 + 0.08 * noise( vec2( around * 5.0, 1.0 ) ) + 0.03 * noise( vec2( around * 14.0, 4.0 ) ), trees = 0.03 + 0.035 * noise( vec2( around * 34.0, 2.0 ) );
          mirror = mix( mirror, mix( farShade, haze, 0.35 ), still * ( 1.0 - smoothstep( hills - 0.01, hills + 0.01, high ) ) ); mirror = mix( mirror, mix( farShade, deep, 0.5 ) * 0.5, still * ( 1.0 - smoothstep( trees - 0.01, trees + 0.01, high ) ) );
          float disc = smoothstep( 0.9945, 0.996, dot( q, moonAt ) ); mirror = mix( mirror, vec3( 0.86, 0.95, 1.0 ), disc * moon * still );
        }
        float glance = 0.1 + 0.25 * still + 0.5 * pow( 1.0 - max( 0.0, dot( - view, n ) ), 2.4 );
        vec3 c = mix( body, mirror, glance );
        c += ( n.x * 0.55 - n.z * 0.4 ) * 0.5 * ( 0.35 + 0.65 * day );
        // Glitter under the sun, and a wide path of light under the moon.
        c += glow * ( smoothstep( 0.982, 0.997, dot( r, normalize( sunAt ) ) ) * 0.5 * day );
        vec2 toMoon = normalize( moonAt.xz ), side = normalize( view.xz ); float line = pow( max( 0.0, dot( toMoon, side ) ), 90.0 );
        c += vec3( 0.75, 0.9, 1.0 ) * moon * line * smoothstep( 0.42, 0.8, noise( vec2( dot( vAt.xz, vec2( - toMoon.y, toMoon.x ) ) * 0.8, dot( vAt.xz, toMoon ) * 2.6 - uTime * 0.7 ) + n.xz * 3.0 ) ) * 0.6 * ( 1.0 - still );
        // Foam at the bank, and streaks where it runs.
        float lap = vShore - 0.14 - 0.12 * sin( uTime * 0.9 + noise( vAt.xz * 0.8 ) * 7.0 ), foam = 1.0 - smoothstep( 0.0, 0.1, lap ); foam = max( foam, ( 1.0 - smoothstep( 0.0, 0.05, abs( lap - 0.42 ) ) ) * step( 0.52, noise( vAt.xz * 1.7 + uTime * 0.2 ) ) * 0.6 );
        float speed = length( vFlow ); if ( speed > 0.01 ) { vec2 d = vFlow / speed; vec2 q = vec2( dot( vAt.xz, vec2( - d.y, d.x ) ) * 3.4, dot( vAt.xz, d ) * 0.75 - uTime * speed ); foam = max( foam, smoothstep( 0.74, 0.8, noise( q ) ) * 0.6 ); }
        c = mix( c, vec3( 0.95, 0.99, 1.0 ) * ( 0.36 + 0.68 * day ), foam * ( 1.0 - ice ) * 0.85 );
        if ( uWet > 0.0 ) c += rings( vAt.xz ) * uWet * 0.22 * ( 1.0 - ice ) * ( 1.0 - smoothstep( 14.0, 40.0, dist ) );
        // Ice: pale plates with cracks.
        if ( ice > 0.0 ) { vec2 q = vAt.xz * 0.34; vec2 b = floor( q ); float one = 9.0, two = 9.0, id = 0.0; for ( int y = -1; y <= 1; y ++ ) for ( int x = -1; x <= 1; x ++ ) { vec2 g = b + vec2( float( x ), float( y ) ), o = g + vec2( hash( g ), hash( g + 5.2 ) ); float d = distance( q, o ); if ( d < one ) { two = one; one = d; id = hash( g + 1.7 ); } else two = min( two, d ); }
          vec3 pale = mix( vec3( 0.62, 0.82, 0.92 ), vec3( 0.86, 0.94, 0.98 ), id * 0.7 + 0.3 * ( 1.0 - depth ) ) * ( 0.34 + 0.7 * day ); pale = mix( pale, mirror, glance * 0.5 ); pale = mix( pale, vec3( 0.97, 0.99, 1.0 ) * ( 0.38 + 0.66 * day ), ( 1.0 - smoothstep( 0.015, 0.035, two - one ) ) * 0.8 ); c = mix( c, pale, ice ); }
        c = mix( c, haze, smoothstep( near, far, dist ) ) + flash * 0.12;
        gl_FragColor = vec4( c, 1.0 );
      }` });

  /** Rows of points [x, z, shore, flowX, flowZ] become a sheet. `closed` joins each row to its start. */
  function sheet(rows, closed) {
    const p = [], shore = [], flow = [], add = (q) => { p.push(q[0], 0, q[1]); shore.push(q[2]); flow.push(q[3] || 0, q[4] || 0); };
    for (let r = 0; r < rows.length - 1; r++) { const a = rows[r], b = rows[r + 1], n = closed ? a.length : a.length - 1; for (let i = 0; i < n; i++) { const j = (i + 1) % a.length, t = (i + r) % 2 ? [a[i], b[i], b[j], a[i], b[j], a[j]] : [a[i], b[i], a[j], a[j], b[i], b[j]]; t.forEach(add); } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('shore', new THREE.Float32BufferAttribute(shore, 1)); g.setAttribute('flow', new THREE.Float32BufferAttribute(flow, 2));
    const mesh = new THREE.Mesh(g, mat); mesh.renderOrder = -8.9; mesh.frustumCulled = false; return mesh;
  }
  /** Loose triangles: a list of corners [x, z, shore, flowX, flowZ], three for each. */
  function pieces(list) {
    const g = new THREE.BufferGeometry(), at = (n, f) => { const a = new Float32Array(list.length * n); list.forEach((q, i) => f(a, i * n, q)); return new THREE.BufferAttribute(a, n); };
    g.setAttribute('position', at(3, (a, i, q) => { a[i] = q[0]; a[i + 2] = q[1]; })); g.setAttribute('shore', at(1, (a, i, q) => { a[i] = q[2]; })); g.setAttribute('flow', at(2, (a, i, q) => { a[i] = q[3]; a[i + 1] = q[4]; }));
    const mesh = new THREE.Mesh(g, mat); mesh.renderOrder = -8.9; return mesh;
  }
  const edge = (seed, a) => 1 + 0.1 * Math.sin(a * 2 + seed) + 0.07 * Math.sin(a * 3 + seed * 2.3) + 0.04 * Math.sin(a * 7 + seed * 5);
  return {
    material: mat, pieces,
    /** 0 is open water, 1 is ice. */
    set ice(k) { u.ice.value = k; },
    /** How far the bank is from the middle, for putting reeds and stones on it. */
    bank: (seed, angle, radius, stretch = 1) => [Math.sin(angle) * radius * edge(seed, angle) * stretch, Math.cos(angle) * radius * edge(seed, angle)],
    lake(x, z, radius, { seed = 1, stretch = 1 } = {}) {
      const sides = Math.max(20, Math.round(radius * 2.6)), rings = Math.max(4, Math.round(radius / 1.5)), rows = [];
      for (let k = 0; k <= rings; k++) rows.push(Array.from({ length: sides }, (_, i) => { const a = ((i + (k % 2) * 0.5) / sides) * Math.PI * 2, q = (k / rings) * (k === rings ? 1 : 1 + (speck(seed, k, i) - 0.5) * 0.06), r = q * radius * edge(seed, a); return [x + Math.sin(a) * r * stretch, z + Math.cos(a) * r, Math.max(0, (1 - q) * radius)]; }));
      return sheet(rows, true);
    },
    river(points, width, { speed = 1.4, seed = 2 } = {}) {
      const curve = new THREE.CatmullRomCurve3(points.map(([x, z]) => new THREE.Vector3(x, 0, z))), n = Math.round(curve.getLength() / 1.5), across = Math.max(4, Math.round(width / 1.1)), rows = [];
      for (let i = 0; i <= n; i++) { const p = curve.getPointAt(i / n), t = curve.getTangentAt(i / n), w = width * (1 + 0.14 * Math.sin(i * 0.5 + seed)); rows.push(Array.from({ length: across + 1 }, (_, k) => { const s = (k / across - 0.5) * w; return [p.x - t.z * s, p.z + t.x * s, w / 2 - Math.abs(s), t.x * speed, t.z * speed]; })); }
      return sheet(rows, false);
    },
    /** Everything beyond the line z = `from`, out to the horizon. */
    sea(from, { wide = 700, deep = 600, seed = 3 } = {}) {
      const xs = [], zs = [0]; for (let x = 0, w = 2; x < wide; x += w, w = x > 30 ? w * 1.3 : 2) xs.push(x); for (let z = 1.5, w = 1.5; z < deep; z += w, w = z > 30 ? w * 1.3 : 1.7) zs.push(z);
      const all = [...xs.slice(1).reverse().map((x) => -x), ...xs], wave = (x) => 1.6 * Math.sin(x * 0.11 + seed) + 0.8 * Math.sin(x * 0.27 + seed * 2);
      return sheet(zs.map((z, k) => all.map((x, i) => [x + (k ? (speck(seed, i, k) - 0.5) * 0.9 : 0), from - z + wave(x) * Math.max(0, 1 - z / 40) + (k ? (speck(k, i, seed) - 0.5) * 0.7 : 0), z])), false);
    },
    /** Falling water, `height` metres down from its place. Its front is +Z. */
    fall({ width = 2.4, height = 4 } = {}) {
      const g = new THREE.PlaneGeometry(1, 1, 8, 14), P = g.attributes.position; for (let i = 0; i < P.count; i++) { const x = P.getX(i), k = 0.5 - P.getY(i); P.setXYZ(i, x * width * (1 + 0.18 * k), -k * height, 0.75 * Math.sqrt(k) - 0.35 + 0.14 * Math.cos(x * 9)); }
      const m = new THREE.ShaderMaterial({ uniforms: u, side: THREE.DoubleSide, fog: false, vertexShader: 'varying vec2 vUv2; varying vec3 vAt; void main() { vUv2 = uv; vec4 p = modelMatrix * vec4( position, 1.0 ); vAt = p.xyz; gl_Position = projectionMatrix * viewMatrix * p; }',
        fragmentShader: `varying vec2 vUv2; varying vec3 vAt; uniform vec3 shallow, deep, haze; uniform float uTime, near, far, ice; ${NOISE} void main() { float day = dot( haze, vec3( 0.3, 0.6, 0.1 ) ), k = 1.0 - vUv2.y, t = uTime * ( 1.0 - ice ); float n = noise( vec2( vUv2.x * 11.0, k * 3.2 - t * 2.1 - k * k * 0.5 ) ), m = noise( vec2( vUv2.x * 23.0 + 4.0, k * 5.0 - t * 2.9 ) ); vec3 c = mix( deep, shallow, 0.45 + 0.4 * n ); float white = step( 0.58, n * 0.7 + m * 0.42 + smoothstep( 0.7, 1.0, k ) * 0.5 ); c = mix( c, vec3( 0.95, 0.99, 1.0 ), white ); if ( abs( vUv2.x - 0.5 ) > 0.47 - 0.05 * noise( vec2( k * 9.0 - t * 3.0, vUv2.x ) ) ) discard; c *= 0.34 + 0.72 * day; gl_FragColor = vec4( mix( c, haze, smoothstep( near, far, distance( vAt, cameraPosition ) ) ), 1.0 ); }` });
      const mesh = new THREE.Mesh(g, m); mesh.name = 'waterfall'; return mesh;
    },
    dispose() { mat.dispose(); },
  };
}
