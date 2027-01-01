// What makes a surface read as real up close: creases and weave in the normal, uneven dye, dust, stains, a worn lacquer.
// All of it is procedural and measured in the rest pose, so nothing swims and no texture is loaded. It fades out with distance,
// and weak devices leave it out of the shader altogether.
import * as THREE from 'three';
import { tier } from '../core/tier.js';
export const NOISE = `float hs(vec3 p){p=fract(p*.1031);p+=dot(p,p.yzx+33.33);return fract((p.x+p.y)*p.z);} float ns(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(mix(hs(i),hs(i+vec3(1,0,0)),f.x),mix(hs(i+vec3(0,1,0)),hs(i+vec3(1,1,0)),f.x),f.y),mix(mix(hs(i+vec3(0,0,1)),hs(i+vec3(1,0,1)),f.x),mix(hs(i+vec3(0,1,1)),hs(i+vec3(1,1,1)),f.x),f.y),f.z);}
      vec3 skBump(vec3 sp,vec3 n,float h){ vec3 sx=dFdx(sp),sy=dFdy(sp),r1=cross(sy,n),r2=cross(n,sx); float d=dot(sx,r1); return normalize(abs(d)*n-sign(d)*(dFdx(h)*r1+dFdy(h)*r2)); }\n`;
const NEAR = 'float fd=1.-smoothstep(1.6,5.,length(vViewPosition));';
// Height in metres for each kind of material.
const HEIGHT = {
  cloth: `float a=ns(vec3(q.x*15.+q.y*10.,q.y*31.,q.z*15.)), b=ns(vec3(q.x*42.-q.y*26.,q.y*58.,q.z*42.)+4.); float h=-abs(a-.5)*.0075-abs(b-.5)*.0022; vec3 w=fwidth(q); float wk=1.-smoothstep(.0006,.0016,w.x+w.y+w.z); h+=.00010*wk*(sin((q.x+q.z)*2600.)+sin(q.y*2600.));`,
  leather: 'float a=ns(q*420.), b=ns(q*90.); float h=.00016*abs(a-.5)*2.-.00016*smoothstep(.10,.0,abs(b-.5));',
  metal: 'float h=.00004*ns(q*vec3(140.,600.,140.));',
};
// Stains are soft-edged blobs at fixed places on the body: [x, y, z, radius, colour it is multiplied by, strength].
export const marksU = (list = [], hem = 0) => { const P = [], C = []; for (let i = 0; i < 4; i++) { const m = list[i]; P.push(m ? new THREE.Vector4(m[0], m[1], m[2], m[3]) : new THREE.Vector4(0, -9, 0, .01)); const c = new THREE.Color(m ? m[4] : 0xffffff); C.push(new THREE.Vector4(c.r, c.g, c.b, m ? m[5] ?? 1 : 0)); } return { uMk: { value: P }, uMc: { value: C }, uHem: { value: hem } }; };
export const clothHead = () => tier.i > 1 ? '' : 'uniform vec4 uMk[4],uMc[4]; uniform float uHem;\n' + NOISE;
export const clothColor = () => tier.i > 1 ? '' : `{ diffuseColor.rgb*=.90+.16*ns(vRest*8.)+.05*ns(vRest*70.); float e=(ns(vRest*55.)-.5)*.45+(ns(vRest*17.)-.5)*.7; for(int i=0;i<4;i++){ float d=distance(vRest,uMk[i].xyz)/uMk[i].w+e; diffuseColor.rgb*=mix(vec3(1.),uMc[i].rgb,uMc[i].a*(smoothstep(1.,.25,d)*.85+.15*smoothstep(1.,.92,d))*.9); }
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.30,.17,.095),uHem*smoothstep(.34,.03,vRest.y+.16*ns(vRest*19.))*(.5+.5*ns(vRest*120.))); }`;
export const clothNormal = (k = 1) => tier.i > 1 ? '' : `{ ${NEAR} if(fd>0.){ vec3 q=vRest; ${HEIGHT.cloth} normal=skBump(-vViewPosition,normal,h*fd*${k.toFixed(2)}); roughnessFactor*=.92+.16*b; } }`;
// The same for the plain finishes of outfit.js, which have no rest attribute of their own.
export function surface(m, kind, amt = 1) {
  m.userData.key = 'sf' + kind; m.customProgramCacheKey = () => m.userData.key + tier.i; if (tier.i > 1) return m;
  m.onBeforeCompile = s => { s.vertexShader = 'varying vec3 vRest;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vRest=position;');
    s.fragmentShader = 'varying vec3 vRest;\n' + NOISE + s.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>\n diffuseColor.rgb*=.86+.20*ns(vRest*${kind === 'cloth' ? '9.' : '26.'})+.08*ns(vRest*160.);`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>\n { ${NEAR} if(fd>0.){ vec3 q=vRest; ${HEIGHT[kind]} normal=skBump(-vViewPosition,normal,h*fd*${amt.toFixed(2)}); } roughnessFactor*=.80+.45*ns(vRest*${kind === 'metal' ? '38.' : '60.'}); }`); };
  return m;
}
