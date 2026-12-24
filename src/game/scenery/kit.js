// The building kit for scenery: one matt material with a colour per facet, a few chunky shapes,
// and instanced copies. Everything uses seeded numbers, so a place always looks the same.

import * as THREE from 'three';
import { seeded, speck } from '../random.js';
import { createSculpture, shade } from '../sculpt.js';
import { LAND, landUniforms } from '../heights.js';

export { seeded, shade, speck };

/** How many places tall grass can be pushed aside at once. */
export const PARTS = 10;
/**
 * Values every scenery material reads: the time for the wind, the player, who must stay in sight,
 * and where tall grass gives way so nothing is lost in it (x, z, radius, strength).
 */
export const shared = { time: { value: 0 }, focus: { value: new THREE.Vector3() }, parts: { value: Array.from({ length: PARTS }, () => new THREE.Vector4()) }, rim: { value: new THREE.Color(0, 0, 0) }, cloudShade: { value: 0 } };
/** Shadows of clouds, drifting over the land: 0 in the open, 1 in the middle of one. Soft and wide, so they are never taken for a mark on the ground. */
const CLOUD_SHADOW = `
uniform float uCloud, uTimeF;
// In whole numbers, so that two neighbours agree on their corners however far out they are.
float dotAt( ivec2 q ) { uint n = uint( q.x ) * 1597334677u ^ uint( q.y ) * 3812015801u; n = ( n ^ ( n >> 15u ) ) * 2246822519u; n ^= n >> 13u; return float( n & 65535u ) / 65535.0; }
float puffAt( vec2 p ) { ivec2 i = ivec2( floor( p ) ); vec2 f = fract( p ); f = f * f * ( 3.0 - 2.0 * f ); vec4 h = vec4( dotAt( i ), dotAt( i + ivec2( 1, 0 ) ), dotAt( i + ivec2( 0, 1 ) ), dotAt( i + 1 ) ); return mix( mix( h.x, h.y, f.x ), mix( h.z, h.w, f.x ), f.y ); }
float cloudAt( vec2 p ) { p = p * 0.042 + vec2( 0.045, 0.026 ) * uTimeF; return smoothstep( 0.5, 0.66, 0.7 * puffAt( p ) + 0.3 * puffAt( p * 2.3 + 7.0 ) ); }`;

/**
 * Adds the pale edge that lifts living things off the ground, strongest at night. For use in onBeforeCompile.
 * A `side` colour (`mat.userData.side.value`) adds to it, so friend and foe differ even in a crowd.
 */
export function rimLight(s, mat) {
  s.uniforms.uRim = shared.rim; s.uniforms.uSide = mat.userData.side ||= { value: new THREE.Color(0, 0, 0) };
  s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec3 uRim, uSide;')
    .replace('#include <opaque_fragment>', 'float edge = 1.0 - max( 0.0, dot( normalize( normal ), normalize( vViewPosition ) ) ); outgoingLight += uRim * edge * edge * ( 0.35 + 0.65 * max( 0.0, normal.y ) ); outgoingLight = mix( outgoingLight, uSide, step( 0.001, dot( uSide, uSide ) ) * smoothstep( 0.3, 0.85, edge ) * 0.75 );\n#include <opaque_fragment>');
}

/**
 * The matt material. `sway` is how far the wind moves a point one metre up. With `clear`, whatever
 * stands between the camera and the player turns see-through there. `leafy` lights both sides of a leaf alike.
 * `lay` is for what lies on the ground, drawn straight after it: it wins from the ground right under it, and hides behind hills.
 * `part` makes instanced plants duck near creatures. `mat.userData.glow` turns the shining parts up or down.
 */
export function matt({ sway = 0, clear = false, leafy = false, part = false, rim = false, lay = false, ...options } = {}) {
  const mat = new THREE.MeshLambertMaterial({ vertexColors: true, ...(leafy || lay ? { side: THREE.DoubleSide } : {}), ...(lay ? { depthWrite: false } : {}), ...options });
  const power = mat.userData.glow = { value: 1 };
  mat.onBeforeCompile = (s) => {
    s.uniforms.uTime = shared.time; s.uniforms.uFocus = shared.focus; s.uniforms.uGlow = power; s.uniforms.uCloud = shared.cloudShade; s.uniforms.uTimeF = shared.time; s.uniforms.uParts = shared.parts; if (lay) Object.assign(s.uniforms, landUniforms);
    s.vertexShader = s.vertexShader
      .replace('#include <common>', `#include <common>\nattribute float glow; varying float vGlow; varying vec3 vAt; uniform float uTime;${lay ? LAND : ''}${part ? ` uniform vec4 uParts[ ${PARTS} ];` : ''}`)
      .replace('#include <project_vertex>', `
        vGlow = glow;
        vec4 mvPosition = vec4( transformed, 1.0 ); float foot = 0.0;
        #ifdef USE_INSTANCING
          foot = ( modelMatrix * instanceMatrix[ 3 ] ).y;
          mvPosition = instanceMatrix * mvPosition;
        #endif
        mvPosition = modelMatrix * mvPosition;
        ${part ? `vec2 root = instanceMatrix[ 3 ].xz; float duck = 0.0; vec2 push = vec2( 0.0 );
        for ( int i = 0; i < ${PARTS}; i ++ ) {
          vec4 q = uParts[ i ]; if ( q.w <= 0.0 ) continue;
          // The gap is longer on the side of the camera, so the view into it stays open.
          vec2 to = normalize( cameraPosition.xz - q.xy ), off = root - q.xy; float along = clamp( dot( off, to ), 0.0, 2.6 );
          vec2 away = off - to * along; float d = length( away ), k = q.w * ( 1.0 - smoothstep( q.z * 0.75, q.z + 0.7, d ) );
          if ( k > duck ) { duck = k; push = away / max( d, 0.05 ); }
        }
        mvPosition.xz += push * duck * 0.3 * ( mvPosition.y - foot ); mvPosition.y = foot + ( mvPosition.y - foot ) * ( 1.0 - 0.8 * duck );` : ''}
        ${sway ? `float high = max( 0.0, mvPosition.y - foot ); float gust = sin( uTime * 1.3 + mvPosition.x * 0.35 + mvPosition.z * 0.22 ) + 0.5 * sin( uTime * 3.1 + mvPosition.x * 1.7 + mvPosition.z );
        mvPosition.xz += vec2( 1.0, 0.45 ) * gust * ${sway.toFixed(4)} * high * min( high, 2.0 );` : ''}
        vAt = mvPosition.xyz;
        mvPosition = viewMatrix * mvPosition;${lay ? ' mvPosition = laid( mvPosition, 0.3 );' : ''}
        gl_Position = projectionMatrix * mvPosition;`);
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying float vGlow; varying vec3 vAt; uniform vec3 uFocus; uniform float uGlow;' + CLOUD_SHADOW)
      .replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\nif ( uCloud > 0.0 ) reflectedLight.directDiffuse *= 1.0 - uCloud * cloudAt( vAt.xz );')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += vColor.rgb * vGlow * uGlow;')
      .replace('#include <normal_fragment_begin>', `#include <normal_fragment_begin>${leafy ? '\nnormal = normalize( vNormal );' : ''}`)
      .replace('#include <clipping_planes_fragment>', clear ? `#include <clipping_planes_fragment>
        vec3 sight = uFocus - cameraPosition; float far = length( sight ); sight /= far;
        vec3 off = vAt - cameraPosition; float along = dot( off, sight );
        float hidden = 1.0 - smoothstep( 0.7, 1.5, length( off - sight * along ) );
        hidden = max( hidden * step( along, far - 0.7 ), 1.2 * ( 1.0 - smoothstep( 2.3, 3.4, length( off ) ) ) ); // what is right at the camera goes altogether
        if ( fract( 52.9829189 * fract( dot( floor( gl_FragCoord.xy ), vec2( 0.06711056, 0.00583715 ) ) ) ) < hidden * 0.92 ) discard;` : '#include <clipping_planes_fragment>');
    if (rim) rimLight(s, mat);
  };
  mat.customProgramCacheKey = () => `matt ${sway} ${clear} ${leafy} ${part} ${rim} ${lay}`;
  return mat;
}

/** A sculpture with the shapes buildings are made of. Boxes and posts stand on their own `at`. */
export function createKit(seed = 1) {
  const S = createSculpture();
  let n = seed * 100;
  const tint = (paint, k = 0.1) => { n += 1; const at = n; return typeof paint === 'function' ? paint : (r, i) => shade(paint, (speck(at, r, i) - 0.5) * k); };
  const placed = ({ at = [0, 0, 0], turn = [0, 0, 0] }) => S.place(at, turn);

  /** A box `[wide, high, deep]`. `taper` narrows the top, `wonk` moves the corners so it looks made by hand. */
  function box([w, h, d], paint, { taper = 0, wonk = 0.02, vary = 0.1, ...where } = {}) {
    const col = tint(paint, vary), id = n, m = placed(where), P = [];
    for (let i = 0; i < 8; i++) {
      const top = i > 3, k = top ? 1 - taper : 1, sx = i % 4 === 0 || i % 4 === 3 ? -1 : 1, sz = i % 4 < 2 ? 1 : -1;
      const j = (a) => (speck(id, i, a) - 0.5) * wonk;
      P.push(new THREE.Vector3(sx * w * 0.5 * k + j(1), (top ? h : 0) + j(2), sz * d * 0.5 * k + j(3)));
    }
    const faces = [[0, 1, 5, 4], [1, 2, 6, 5], [2, 3, 7, 6], [3, 0, 4, 7], [4, 5, 6, 7], [3, 2, 1, 0]];
    faces.forEach((f, i) => { const c = col(i, 0); if (c != null) S.facet(f.map((k) => P[k]), c, where.bone ?? 0, m); });
  }

  /** A round post or drum: `rings` is a list of [height, radius]. The top is closed. */
  function drum(rings, paint, { sides = 8, wonk = 0, vary = 0.1, spin = 0, ...where } = {}) {
    const col = tint(paint, vary), id = n;
    const rows = rings.map(([y, r], k) => Array.from({ length: sides }, (_, i) => {
      const a = ((i + spin) / sides) * Math.PI * 2, q = r * (1 + (speck(id, k, i) - 0.5) * wonk);
      return new THREE.Vector3(Math.sin(a) * q, y + (speck(id, i, k + 9) - 0.5) * wonk * r * 0.5, Math.cos(a) * q);
    }));
    rows.reverse(); // from the top down, so the facets face outwards
    const top = rings[rings.length - 1];
    S.skinRows(top[1] > 0.001 ? [[new THREE.Vector3(0, top[0], 0)], ...rows] : [[new THREE.Vector3(0, top[0], 0)], ...rows.slice(1)], col, { place: placed(where), bone: where.bone ?? 0 });
  }

  /** A boulder: a ball with its points pushed about, cut off flat at the ground. */
  function rock(size, paint, { sides = 7, rows = 5, wonk = 0.34, vary = 0.16, sink = 0.25, ...where } = {}) {
    const col = tint(paint, vary), id = n, [w, h, d] = Array.isArray(size) ? size : [size, size * 0.8, size], list = [];
    for (let r = 0; r <= rows; r++) {
      const t = (r / rows) * Math.PI;
      const point = (i) => {
        const a = ((i + (r % 2) * 0.5) / sides) * Math.PI * 2, q = 1 + (speck(id, r, i) - 0.5) * wonk;
        return new THREE.Vector3(Math.sin(a) * Math.sin(t) * w * q, Math.max(0, h * (1 - sink) + Math.cos(t) * h * (1 + (speck(id, i, r) - 0.5) * wonk)), Math.cos(a) * Math.sin(t) * d * q);
      };
      list.push(r === 0 || r === rows ? [new THREE.Vector3(0, Math.max(0, h * (1 - sink) + Math.cos(t) * h), 0)] : Array.from({ length: sides }, (_, i) => point(i)));
    }
    S.skinRows(list, col, { place: placed(where), bone: where.bone ?? 0 });
  }

  /** A length of wood or rope between two points. */
  const beam = (a, b, width, paint, { sides = 4, vary = 0.12, end = width } = {}) => S.tube([a, b], [width, end], tint(paint, vary), { sides });
  const ball = (size, paint, { vary = 0.1, ...rest } = {}) => S.ball(Array.isArray(size) ? size : [size, size, size], tint(paint, vary), { ...rest, place: placed(rest) });

  /** The finished shape as a mesh. */
  function mesh(material, { cast = true, receive = true } = {}) {
    const out = new THREE.Mesh(S.geometry(), material);
    out.castShadow = cast; out.receiveShadow = receive;
    return out;
  }
  return { ...S, box, drum, rock, beam, ball, mesh };
}

const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), A = new THREE.Vector3(), B = new THREE.Vector3();

/** Many copies of one shape in one draw call. Each item: { at, turn, lean, size, tint }. */
export function scatter(geometry, material, items, { cast = false, receive = true } = {}) {
  const mesh = new THREE.InstancedMesh(geometry, material, Math.max(1, items.length));
  mesh.count = items.length;
  items.forEach((it, i) => {
    const s = it.size ?? 1;
    M.compose(A.set(...it.at), Q.setFromEuler(E.set(it.lean ?? 0, it.turn ?? 0, 0, 'YXZ')), Array.isArray(s) ? B.set(...s) : B.setScalar(s));
    mesh.setMatrixAt(i, M);
    if (it.tint) mesh.setColorAt(i, new THREE.Color(it.tint));
  });
  mesh.castShadow = cast; mesh.receiveShadow = receive;
  mesh.computeBoundingSphere();
  return mesh;
}

/**
 * Soft round glows that face the camera, all in one draw call. Items: { at, size, color, strength,
 * flicker }. `flat` lays one on the ground, like a pool of light. With `drift` they wander that many
 * metres, and with `rise` they float up that far and start again.
 */
export function glows(items, { drift = 0, rise = 0 } = {}) {
  const quad = new THREE.PlaneGeometry(2, 2), geo = new THREE.InstancedBufferGeometry();
  geo.index = quad.index; geo.setAttribute('position', quad.attributes.position);
  const at = [], color = [], more = [], c = new THREE.Color();
  items.forEach((it, i) => { at.push(...it.at, it.size); c.set(it.color); color.push(c.r, c.g, c.b, it.strength ?? 0.6); more.push(it.flicker ?? 0, i * 1.7, it.flat ? 1 : 0); });
  geo.setAttribute('iAt', new THREE.InstancedBufferAttribute(new Float32Array(at), 4));
  geo.setAttribute('iColor', new THREE.InstancedBufferAttribute(new Float32Array(color), 4));
  geo.setAttribute('iMore', new THREE.InstancedBufferAttribute(new Float32Array(more), 3));
  geo.instanceCount = items.length;
  const mat = new THREE.ShaderMaterial({
    uniforms: { uTime: shared.time, uStrength: { value: 1 }, uDrift: { value: drift }, uRise: { value: Math.max(rise, 0.0001) } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: `attribute vec4 iAt; attribute vec4 iColor; attribute vec3 iMore; uniform float uTime, uDrift, uRise; varying vec2 vUv2; varying vec4 vCol;
      void main() {
        vUv2 = position.xy; vCol = iColor;
        vCol.a *= 1.0 - iMore.x * ( 0.5 + 0.5 * sin( uTime * 9.0 + iMore.y ) * sin( uTime * 5.3 + iMore.y * 2.0 ) );
        vec3 c = iAt.xyz + uDrift * vec3( sin( uTime * 0.6 + iMore.y * 3.0 ), 0.35 * sin( uTime * 0.9 + iMore.y ), cos( uTime * 0.45 + iMore.y * 2.0 ) );
        if ( uRise > 0.01 ) { float up = fract( uTime * 0.16 + iMore.y * 0.37 ); c.y += up * uRise; vCol.a *= min( 1.0, up * 8.0 ) * ( 1.0 - up ); }
        vec4 p = iMore.z > 0.5 ? modelViewMatrix * vec4( c + vec3( position.x, 0.0, -position.y ) * iAt.w, 1.0 ) : modelViewMatrix * vec4( c, 1.0 ) + vec4( position.xy * iAt.w, 0.0, 0.0 );
        gl_Position = projectionMatrix * p;
      }`,
    fragmentShader: `varying vec2 vUv2; varying vec4 vCol; uniform float uStrength;
      void main() { float d = max( 0.0, 1.0 - length( vUv2 ) ); gl_FragColor = vec4( vCol.rgb * vCol.a * uStrength * d * d, 1.0 ); }`,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.frustumCulled = false; mesh.renderOrder = 5;
  return mesh;
}
