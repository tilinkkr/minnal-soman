// Displacement by looking through the surface (parallax occlusion mapping). A height picture says how deep each point lies; the eye's ray is followed
// down into it, so stones stand out, cover each other and throw small shadows along the sun. Shapes stay as they are: it costs pixels, not triangles,
// and only within a few metres. The heights were worked out from the normal maps (tools/relief.py).
import * as THREE from 'three'; import { tier } from './tier.js';
const cache = {}, pic = n => cache[n] ??= (() => { const t = new THREE.TextureLoader().load(`${import.meta.env.BASE_URL}relief/${n}.jpg`); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4; return t; })();
export const heights = n => pic(n), steps = () => [14, 9, 5][tier.i], shade = () => [5, 4, 2][tier.i];
// HGT(p): height at p, 0 to 1. Follows the ray from p0 along dv (the shift at full depth) and leaves the point in P and its height in hz.
export const march = (HGT, n) => `{ float st=1./${n}.,t=0.,a=1.,h=1.,hp=1.,tp=0.; t=-st*fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715)))); for(int i=0;i<=${n};i++){ tp=t; hp=h; t+=st; h=${HGT('(p0-dv*max(t,0.))')}; if(1.-t<=h) break; } float u=h-(1.-t), v=(1.-tp)-hp; float q=clamp(u/max(u+v,1e-4),0.,1.); t=max(0.,mix(t,tp,q)); P=p0-dv*t; hz=1.-t; }`;
// Light: how far the small stones between here and the sun stand above the ray to it.
export const dark = (HGT, n) => `{ float k=0.; for(int i=1;i<=${n};i++){ float t=(float(i)-.35)/${n}.*(1.-hz); k=max(k,(${HGT('(P+lv*t)')}-hz-t)*(1.-float(i)/${n + 2}.)); } sh=1.-clamp(k*5.,0.,.85); }`;
// For a material with pictures on uv: channel 'r', 'g' or 'b' of relief/walls.jpg, depth in metres, reach in metres.
export function relief(m, ch, depth, reach = 11) {
  const was = m.onBeforeCompile, key = m.customProgramCacheKey.bind(m), C = THREE.ShaderChunk, H = p => `textureLod(tHt,${p},lod).${ch}`, n = steps();
  m.onBeforeCompile = (s, r) => { was.call(m, s, r); s.uniforms.tHt = { value: pic('walls') };
    s.fragmentShader = 'uniform sampler2D tHt; vec2 pUv; float pSh,pHz;\n' + s.fragmentShader
      .replace('#include <map_fragment>', `pUv=vMapUv; pSh=1.; pHz=1.; { vec3 X=-vViewPosition, N=normalize(vNormal), q0=dFdx(X), q1=dFdy(X); vec2 s0=dFdx(vMapUv), s1=dFdy(vMapUv); float dd=length(X), f=1.-smoothstep(${(reach * .5).toFixed(1)},${reach.toFixed(1)},dd); if(dot(N,X)>0.) N=-N; vec3 a=cross(q1,N), b=cross(N,q0); float det=dot(q0,a), lod=max(0.,log2(max(length(s0),length(s1))*512.)-.5);
        if(f>0.&&abs(det)>1e-12){ vec3 gu=(a*s0.x+b*s1.x)/det, gv=(a*s0.y+b*s1.y)/det, V=-X/dd; float dp=${depth.toFixed(3)}*f; vec2 p0=vMapUv, P=p0, dv=vec2(dot(V,gu),dot(V,gv))*dp/max(dot(V,N),.28); float hz=1., sh=1.; ${march(H, n)} pUv=P; pHz=mix(1.,hz,f);
          #if NUM_DIR_LIGHTS > 0
          { vec3 L=directionalLights[0].direction; float ln=dot(L,N); if(ln>.02){ vec2 lv=vec2(dot(L,gu),dot(L,gv))*dp/max(ln,.25); ${dark(H, shade())} pSh=mix(1.,sh,f); } }
          #endif
        } }\n` + C.map_fragment.replaceAll('vMapUv', 'pUv'))
      .replace('#include <normal_fragment_maps>', C.normal_fragment_maps.replaceAll('vNormalMapUv', 'pUv')).replace('#include <roughnessmap_fragment>', C.roughnessmap_fragment.replaceAll('vRoughnessMapUv', 'pUv'))
      .replace('#include <aomap_fragment>', '#include <aomap_fragment>\n reflectedLight.directDiffuse*=pSh; reflectedLight.directSpecular*=pSh; reflectedLight.indirectDiffuse*=mix(.55,1.,pHz); reflectedLight.indirectSpecular*=mix(.4,1.,pHz);'); };
  m.customProgramCacheKey = () => key() + 'relief' + ch + depth; return m;
}
