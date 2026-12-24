// The material of the nature library: the matt look of all scenery, plus wind that travels over the land,
// leaves that change colour with the season, and snow or rain that lies on whatever faces up.
//
// Every corner of a library piece has a colour and `fx`: glow, bend (how much the wind moves it), paint (how
// bright a leaf is once it takes another colour) and soft (thin blades, lit like the ground).

import * as THREE from 'three';
import { matt, shared } from '../scenery/kit.js';

/** What the weather does to every piece at once. Change the values, never the objects. */
export const climate = {
  /** 0 to 1: how much snow lies on things. */
  snow: { value: 0 },
  /** 0 to 1: how wet things are. Darker, and a little shiny towards the light. */
  wet: { value: 0 },
  /** How strong the wind is. 1 is a light breeze, 3 a storm. */
  wind: { value: 1 },
  /** Where it blows to: x, z. */
  windTo: { value: new THREE.Vector2(0.91, 0.41) },
  /** 0 to 1: how much of the colour the night takes, so grass is not day green under the moon. */
  cool: { value: 0 },
  snowColor: { value: new THREE.Color('#eef4ff') },
};

/** The wind at a place, for anything drawn with a shader of its own. Needs uTime, uWind and uWindTo. */
export const WIND = /* glsl */`
  uniform float uWind; uniform vec2 uWindTo;
  /** 0 to about 1.3: gusts roll over the land in long waves. */
  float gustAt( vec2 p ) {
    float along = dot( p, uWindTo ), across = dot( p, vec2( - uWindTo.y, uWindTo.x ) );
    float a = 0.5 + 0.5 * sin( uTime * 1.15 - along * 0.21 + 1.3 * sin( across * 0.09 + uTime * 0.13 ) );
    return a * a + 0.3 * ( 0.5 + 0.5 * sin( uTime * 2.6 - along * 0.63 + across * 0.31 ) );
  }`;

const made = new Map(), vec = (v) => `vec3( ${v.map((x) => x.toFixed(4)).join(', ')} )`;
const spinning = ({ axis, speed }) => `${vec(axis)}, ${((speed * Math.PI * 2) / 60).toFixed(4)}`;
/** Turns a point around an axis, `rate` radians a second. For sails, wheels and rings. */
const SPIN = 'vec3 turned( vec3 p, vec3 axis, float rate ) { float a = uTime * rate, c = cos( a ), s = sin( a ); return p * c + cross( axis, p ) * s + axis * dot( axis, p ) * ( 1.0 - c ); }';
const depths = new Map();
/** What draws the shadow of a part that turns, so the shadow turns too. */
export function spinShadow(spin) {
  const turn = spinning(spin), key = `spin shadow ${turn} ${vec(spin.at)}`;
  if (!depths.has(key)) {
    const mat = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking });
    mat.onBeforeCompile = (s) => { s.uniforms.uTime = shared.time; s.vertexShader = s.vertexShader.replace('void main() {', `uniform float uTime;\n${SPIN}\nvoid main() {`).replace('#include <begin_vertex>', `vec3 transformed = turned( position - ${vec(spin.at)}, ${turn} ) + ${vec(spin.at)};`); };
    mat.customProgramCacheKey = () => key; depths.set(key, mat);
  }
  return depths.get(key);
}

/**
 * One shared material for each set of options. `wind` is how many metres the loosest parts move in a breeze.
 * `leafy` lights both sides of thin leaves. `clear` turns see-through between the camera and the player,
 * `part` lets grass give way around creatures (see kit.js). `spin` = { axis, speed, at } turns it all the time,
 * `glass` from 0 to 1 is how solid a see-through part is. With `own`, you get one of your own.
 */
export function natureMaterial({ wind = 0, leafy = false, clear = false, part = false, own = false, rim = false, spin = null, glass = 0, ...options } = {}) {
  const turn = spin && spinning(spin), key = `nature ${wind} ${leafy} ${clear} ${part} ${rim} ${glass} ${turn} ${spin?.at}`;
  if (!own && !Object.keys(options).length && made.has(key)) return made.get(key);
  const mat = matt({ clear, part, leafy, rim, ...(glass ? { transparent: true, opacity: glass, depthWrite: false } : {}), ...options }), base = mat.onBeforeCompile;
  mat.onBeforeCompile = (s) => {
    base(s);
    Object.assign(s.uniforms, { uSnow: climate.snow, uWet: climate.wet, uWind: climate.wind, uWindTo: climate.windTo, uSnowColor: climate.snowColor, uCool: climate.cool });
    s.vertexShader = s.vertexShader
      .replace('#include <common>', `#include <common>\nattribute vec4 fx; varying vec4 vFx;`)
      .replace('void main() {', `${WIND}\n${turn ? SPIN : ''}\nvoid main() {`)
      .replace('#include <beginnormal_vertex>', turn ? `vec3 objectNormal = turned( normal, ${turn} );` : '#include <beginnormal_vertex>')
      .replace('#include <begin_vertex>', turn ? `vec3 transformed = turned( position - ${vec(spin.at)}, ${turn} ) + ${vec(spin.at)};` : '#include <begin_vertex>')
      .replace('vGlow = glow;', 'vGlow = fx.x; vFx = fx;')
      // A copy's colour goes on the leaves only. Pure white means: keep your own.
      .replace('#include <color_vertex>', `vColor = vec4( color, 1.0 );
        #ifdef USE_INSTANCING_COLOR
          vColor.rgb = mix( vColor.rgb, instanceColor.rgb * fx.z, step( 0.01, fx.z ) * step( instanceColor.r + instanceColor.g + instanceColor.b, 2.999 ) );
        #endif`)
      .replace('mvPosition = modelMatrix * mvPosition;', `mvPosition = modelMatrix * mvPosition;
        ${wind ? `{
          float loose = fx.y * ${wind.toFixed(4)} * uWind, gust = gustAt( mvPosition.xz );
          float shake = sin( uTime * 4.3 + dot( mvPosition.xyz, vec3( 1.9, 1.3, 2.3 ) ) ) * ( 0.25 + 0.45 * gust );
          mvPosition.xz += uWindTo * loose * ( 0.2 + 1.5 * gust + 0.5 * shake ) + vec2( - uWindTo.y, uWindTo.x ) * loose * shake * 0.45;
          mvPosition.y -= loose * gust * 0.35;
        }` : ''}`);
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec4 vFx; uniform float uSnow, uWet, uCool; uniform vec3 uSnowColor;')
      .replace('#include <color_fragment>', `#include <color_fragment>
        {
          vec3 above = normalize( ( viewMatrix * vec4( 0.0, 1.0, 0.0, 0.0 ) ).xyz );
          float face = dot( normalize( vNormal ), above ) + ( 1.0 - uSnow ) * 0.22 * ( sin( vAt.x * 0.55 + 1.7 * sin( vAt.z * 0.33 ) ) * sin( vAt.z * 0.61 + vAt.y ) - 0.75 ), edge = mix( 1.04, vFx.z > 0.01 ? - 0.22 : 0.12, uSnow );
          float lies = mix( smoothstep( edge, edge + 0.05, face ), uSnow * ( 0.62 + 0.25 * vFx.y ), step( 0.5, vFx.w ) );
          lies *= step( 0.001, uSnow ) * ( 1.0 - step( 0.3, vFx.x ) );
          diffuseColor.rgb = mix( diffuseColor.rgb, dot( diffuseColor.rgb, vec3( 0.3, 0.6, 0.1 ) ) * vec3( 0.62, 1.0, 1.42 ), uCool * ( 1.0 - vFx.x ) );
          diffuseColor.rgb = mix( diffuseColor.rgb * ( 1.0 - 0.3 * uWet ), uSnowColor * ( 0.86 + 0.17 * dot( vColor.rgb, vec3( 0.3, 0.6, 0.1 ) ) ), lies );
        }`)
      // Leaves let light through, and the sky reaches into every shade: no side is ever black.
      .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
        reflectedLight.indirectDiffuse *= 1.45 + 0.4 * step( 0.01, vFx.z );`)
      .replace('#include <opaque_fragment>', `{
          // Rain leaves a cool shine on what faces the sky.
          vec3 above = normalize( ( viewMatrix * vec4( 0.0, 1.0, 0.0, 0.0 ) ).xyz ), eye = normalize( vViewPosition );
          float glance = pow( 1.0 - max( 0.0, dot( normalize( normal ), eye ) ), 3.0 );
          outgoingLight += vec3( 0.55, 0.68, 0.82 ) * uWet * glance * max( 0.0, dot( normalize( normal ), above ) ) * ${part || leafy ? '0.045' : '0.2'} * max( 0.03, 1.0 - 2.8 * uCool );
        }
        #include <opaque_fragment>`);
  };
  mat.customProgramCacheKey = () => key;
  if (!own && !Object.keys(options).length) made.set(key, mat);
  return mat;
}

export { shared };
