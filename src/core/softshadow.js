import * as THREE from 'three';
// Shadows sharpen where they touch and soften with distance. The map can only answer "is it dark at this depth?", so ask twice, `off` nearer the sun:
// if it is still dark there, the thing casting the shadow is far away, and the filter opens up. Call once, before any material is compiled.
export function softShadows({ off = .0095, min = .75, max = 2.7, taps = 5 } = {}) {
  const C = THREE.ShaderChunk, a = 'vec2 radius = shadowRadius * texelSize;'; if (!C.shadowmap_pars_fragment.includes(a)) return;
  let s = C.shadowmap_pars_fragment.replace(a, `vec2 radius = shadowRadius * texelSize;
				if ( shadowRadius > 2.0 ) { float zz = shadowCoord.z - ${off.toFixed(4)}; float nearer = texture( shadowMap, vec3( shadowCoord.xy + texelSize * vec2( 5., 3. ), zz ) ) + texture( shadowMap, vec3( shadowCoord.xy - texelSize * vec2( 3., 5. ), zz ) ); radius *= mix( ${max.toFixed(2)}, ${min.toFixed(2)}, nearer * .5 ); }`);
  if (taps !== 5) { const i = s.indexOf('shadow = (', s.indexOf('Vogel disk')), e = ') * 0.2;', j = s.indexOf(e, i); if (i > 0 && j > 0) s = s.slice(0, i) + `shadow = 0.; for ( int i = 0; i < ${taps}; i ++ ) shadow += texture( shadowMap, vec3( shadowCoord.xy + vogelDiskSample( i, ${taps}, phi ) * radius, shadowCoord.z ) ); shadow /= ${taps.toFixed(1)};` + s.slice(j + e.length); }
  C.shadowmap_pars_fragment = s;
}
