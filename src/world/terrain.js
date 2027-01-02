import { heights, march, dark, steps, shade } from '../core/relief.js';
import * as THREE from 'three'; import { tier } from '../core/tier.js';
import { fbm, smooth, lerp, clamp } from '../core/util.js';
import { maps, wind } from './kit.js'; import { thin } from '../core/passes.js'; import { DECKS, shape, inHole } from './naadu.js';

export const roadX = z => 2.4 * Math.sin(z * .055) * smooth(60, 20, Math.abs(z));
const pad = (x, z, x0, x1, z0, z1, f = 2) => smooth(x0 - f, x0, x) * smooth(x1 + f, x1, x) * smooth(z0 - f, z0, z) * smooth(z1 + f, z1, z);
export const PADDY = { x0: -46, x1: -7.5, z0: -52, z1: 46 };
// The scooter route leaves the road, runs along a raised paddy embankment and comes back. CANAL is the gap in it.
export const CANAL = [-9.2, -3.6], trackX = z => lerp(roadX(z), -9, smooth(15, 4, z) * smooth(-24, -13, z));
// North of the village: a river across the whole valley, then the flat ground the town stands on.
export const RIVER = { z: -66, half: 8.6 }, riverZ = x => RIVER.z + 5 * Math.sin(Math.max(0, Math.abs(x) - 26) * .045) * Math.sign(x), TOWN = { x0: -66, x1: 66, z0: -172, z1: -77 };
export function groundY(x, z) {
  const d = Math.abs(x - roadX(z)); let y = smooth(2.3, 4, d) * (.06 + .22 * fbm(x * .22, z * .22, 3, 3));
  y = lerp(y, .16, pad(x, z, 6.2, 24, 10, 33)); y = lerp(y, .14, pad(x, z, 4.6, 13, -41, -28, 1.2));
  const p = pad(x, z, PADDY.x0, PADDY.x1, PADDY.z0, PADDY.z1, 1.6);
  if (p > 0) { const cx = ((x + 100) % 13), cz = ((z + 104) % 17); const bund = Math.max(smooth(.75, .35, Math.min(cx, 13 - cx)), smooth(.75, .35, Math.min(cz, 17 - cz))); y = lerp(y, lerp(-.42, .06, bund), p); }
  if (z < 15 && z > -24) { const gap = smooth(CANAL[0] - .5, CANAL[0] + .3, z) * smooth(CANAL[1] + .5, CANAL[1] - .3, z) * smooth(-13, -10.8, x) * smooth(-4.6, -7, x); y = lerp(y, .10, smooth(2.3, 1.45, Math.abs(x - trackX(z)) * .9)); y = lerp(y, -.46, gap); }
  y = lerp(y, .14, pad(x, z, -10.2, -4, -38, -30, .9));
  const r = Math.max(0, Math.hypot(x * .8, z * .72) - 48); y += smooth(0, 70, r) * (9 + 22 * fbm(x * .018 + 5, z * .018, 1, 4)) * .8; y = shape(x, z, y);
  if (z < -40) { y = lerp(y, .10, pad(x, z, TOWN.x0, TOWN.x1, TOWN.z0, TOWN.z1, 15)); const d2 = Math.abs(z - riverZ(x)); y = lerp(y, -1.35, smooth(RIVER.half + 1.2, RIVER.half - 2.4, d2)); } return y;
}

const GH = p => `dot(mix(textureLod(tHt,${p}*s,lod).rgb,textureLod(tHt,mat2(.8,-.6,.6,.8)*${p}*s*.73+.37,lod).rgb,kk),w)`;
export class Terrain {
  constructor(scene) {
    const N = tier.i === 2 ? 148 : 190, S = 175, g = new THREE.PlaneGeometry(2, 2, N, N); g.rotateX(-Math.PI / 2); const p = g.attributes.position;
    const w = u => S * (.30 * u + .70 * u * u * u);
    for (let i = 0; i < p.count; i++) { const x = w(p.getX(i)), z = w(p.getZ(i)); p.setXYZ(i, x, groundY(x, z), z); } g.computeVertexNormals(); g.deleteAttribute('uv'); { const I = g.index.array, k = [], far = i => !inHole(p.getX(i), p.getZ(i)); for (let i = 0; i < I.length; i += 3) if (!(far(I[i]) && far(I[i + 1]) && far(I[i + 2]))) k.push(I[i], I[i + 1], I[i + 2]); g.setIndex(k); } // further out the open country has its own ground (land.js)
    
    this.rip = { value: null }; this.ripC = { value: new THREE.Vector3(0, -66, 16) }; this.refl = { value: null }; this.reflM = { value: new THREE.Matrix4() }; this.rain = { value: 0 }; this.mirY = { value: 0 };
    const road = maps('red_dirt_mud_01'), grass = maps('leafy_grass'), leaf = maps('brown_mud_leaves_01');
    const mat = new THREE.MeshStandardMaterial({ roughness: 1 });
    const U = { tR: { value: road.map }, tRn: { value: road.normalMap }, tG: { value: grass.map }, tGn: { value: grass.normalMap }, tL: { value: leaf.map }, tLn: { value: leaf.normalMap }, uRefl: this.refl, uReflM: this.reflM, uRain: this.rain, uWet: wind.uWet, uT: wind.uTime, tHt: { value: heights('ground') }, uMirY: this.mirY };
    mat.onBeforeCompile = s => { Object.assign(s.uniforms, U);
      s.vertexShader = 'varying vec3 vW;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vW=(modelMatrix*vec4(position,1.)).xyz;');
      s.fragmentShader = `varying vec3 vW; uniform sampler2D tR,tRn,tG,tGn,tL,tLn,uRefl; uniform mat4 uReflM; uniform float uWet,uT,uRain; float gPud; vec3 gN; float gSh=1.,gHz=1.; uniform sampler2D tHt; uniform float uMirY;
      float hh(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
      float nn(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(hh(i),hh(i+vec2(1,0)),f.x),mix(hh(i+vec2(0,1)),hh(i+vec2(1,1)),f.x),f.y); }
      float ff(vec2 p){ return nn(p)*.55+nn(p*2.1+3.)*.3+nn(p*4.3+9.)*.15; }
      float roadX(float z){ return 2.4*sin(z*.055)*(1.-smoothstep(20.,60.,abs(z))); }
      float trackX(float z){ return mix(roadX(z),-9.,(1.-smoothstep(4.,15.,z))*smoothstep(-24.,-13.,z)); }
      // Procedural noise breaks the visible tiling: two scales of the same scan, blended.
      vec3 tx(sampler2D t,vec2 u){ float k=smoothstep(.35,.65,nn(u*.7)); return mix(texture2D(t,u).rgb,texture2D(t,mat2(.8,-.6,.6,.8)*u*.73+.37).rgb,k); }
      vec2 rip(vec2 p,float t){ vec2 r=vec2(0.); for(int i=0;i<2;i++){ vec2 q=p*(2.6+float(i)*1.7)+float(i)*7.3; vec2 c=floor(q); vec2 f=fract(q)-.5; float h=hh(c+float(i)); float a=fract(t*.9+h); vec2 o=(vec2(hh(c+3.1),hh(c+5.7))-.5)*.5; float d=length(f-o); float w=sin((d-a*.5)*42.)*smoothstep(.10,0.,abs(d-a*.5))*(1.-a); r+=(f-o)/(d+.01)*w; } return r; }
      ` + s.fragmentShader
        .replace('#include <map_fragment>', `
        float rd=min(abs(vW.x-roadX(vW.z)),abs(vW.x-trackX(vW.z))*1.15+.1); float e=ff(vW.xz*1.3); float n2=ff(vW.xz*.16+4.);
        float road=1.-smoothstep(1.7,2.7,rd+(e-.5)*1.5); float yard=smoothstep(5.,7.,vW.x)*(1.-smoothstep(23.,25.,vW.x))*smoothstep(9.,11.,vW.z)*(1.-smoothstep(32.,34.,vW.z));
        yard=max(yard,smoothstep(3.6,4.8,vW.x)*(1.-smoothstep(13.,14.5,vW.x))*smoothstep(-43.,-41.,vW.z)*(1.-smoothstep(-28.,-26.5,vW.z)));
        yard=max(yard,smoothstep(22.,23.5,vW.x)*(1.-smoothstep(37.5,39.5,vW.x))*smoothstep(10.,12.,vW.z)*(1.-smoothstep(32.,34.,vW.z)));
        float mud=max(clamp(yard*(.55+e*.9),0.,1.),smoothstep(.62,.72,n2)*.8); float low=smoothstep(-.05,-.3,vW.y); mud=max(mud,low);
        vec2 P=vW.xz; { vec3 V=cameraPosition-vW; float dd=length(V), f=1.-smoothstep(4.5,13.,dd), dg=(1.-road)*max(mud,1.-mud); vec2 dx=dFdx(vW.xz), dy=dFdy(vW.xz); // displacement: the eye's ray goes down between the stones, see relief.js
          if(f>0.&&vW.y>-.2){ V/=dd; float s=road>.5?.34:mud>.5?.36:.42, kk=smoothstep(.35,.65,nn(vW.xz*s*.7)), lod=max(0.,log2(max(length(dx),length(dy))*s*512.)-.5), dp=.055*f*smoothstep(.5,.8,max(road,dg)); vec3 w=road>.5?vec3(1.,0.,0.):mud>.5?vec3(0.,0.,1.):vec3(0.,1.,0.); vec2 p0=vW.xz, dv=V.xz*dp/max(V.y,.2); float hz=1., sh=1.;
            ${march(GH, steps())} gHz=mix(1.,hz,f);
            #if NUM_DIR_LIGHTS > 0
            { vec3 L=normalize((vec4(directionalLights[0].direction,0.)*viewMatrix).xyz); if(L.y>.05){ vec2 lv=L.xz*dp/max(L.y,.22); ${dark(GH, shade())} gSh=mix(1.,sh,f*smoothstep(0.,.03,dp)); } }
            #endif
          } }
        vec3 cR=tx(tR,P*.34), cG=tx(tG,P*.42), cL=tx(tL,P*.36);
        cR*=vec3(1.18,.80,.60)*mix(.82,1.12,n2); cG*=mix(vec3(.62,.80,.40),vec3(.95,1.0,.55),n2); cL*=vec3(1.05,.82,.64);
        float tr=smoothstep(.34,.12,abs(rd-.78)); cR*=1.-.20*tr; // cart and jeep ruts
        vec3 cc=mix(mix(cG,cL,mud),cR,road); { float far=smoothstep(1.0,3.6,vW.y)*(1.-road); vec3 floorC=mix(cG*vec3(.26,.40,.24),cL*vec3(.30,.30,.22),smoothstep(.45,.62,ff(vW.xz*.31+2.))); cc=mix(cc,floorC,far*.92); float tn=smoothstep(-74.,-80.,vW.z)*(1.-far); cc=mix(cc,cc*vec3(.62,.80,.52),tn*.8); } vec3 nR=texture2D(tRn,P*.34).xyz, nG=texture2D(tGn,P*.42).xyz, nL=texture2D(tLn,P*.36).xyz; gN=(mix(mix(nG,nL,mud),nR,road)*2.-1.);
        float pn=ff(vW.xz*vec2(.62,.40)+11.); float lvl=mix(.80,.43,uWet); gPud=smoothstep(lvl,lvl+.05,pn+tr*.13)*max(road,yard*.7);
        float hero=1.-smoothstep(1.25,1.75,length((vW.xz-vec2(roadX(-14.),-14.))*vec2(1.,.72))+(e-.5)*.7); gPud=max(gPud,hero);
        float damp=max(uWet*.75,smoothstep(lvl-.14,lvl,pn+tr*.13)*road); cc*=1.-.42*damp; cc=mix(cc,cc*vec3(.42,.36,.33),gPud); diffuseColor.rgb=cc;`)
        .replace('#include <roughnessmap_fragment>', `float roughnessFactor=mix(mix(.96,.52,damp),.30,gPud);`)
        .replace('#include <normal_fragment_maps>', `vec3 wn=normalize(vec3(gN.x,1.35,gN.y)); vec2 rp=rip(vW.xz,uT)*uRain*.10; wn=normalize(mix(wn,vec3(rp.x+sin(vW.x*9.+uT*2.)*.004,1.,rp.y),gPud));
          vec3 gw=normalize((vec4(normal,0.)*viewMatrix).xyz); wn=normalize(vec3(gw.x+wn.x,wn.y*max(gw.y,.05),gw.z+wn.z)); normal=normalize((viewMatrix*vec4(wn,0.)).xyz);`)
        .replace('#include <aomap_fragment>', `#include <aomap_fragment>\n { float w=1.-gPud; reflectedLight.directDiffuse*=mix(1.,gSh,w); reflectedLight.indirectDiffuse*=mix(1.,mix(.5,1.,gHz),w); } reflectedLight.directSpecular*=1.-.9*gPud; reflectedLight.indirectSpecular*=1.-.8*gPud;`)
        .replace('#include <opaque_fragment>', `
          if(gPud>.01){ vec4 pc=uReflM*vec4(vW.x,uMirY,vW.z,1.); vec2 ruv=pc.xy/pc.w; ruv+=wn.xz*.10*gPud; vec3 V=normalize(cameraPosition-vW); float fr=.05+.95*pow(1.-clamp(V.y,0.,1.),4.); outgoingLight=mix(outgoingLight,texture2D(uRefl,clamp(ruv,.002,.998)).rgb,clamp(fr*1.15+.18,0.,.94)*gPud); }
          #include <opaque_fragment>`); };
    this.mat = mat; this.mesh = new THREE.Mesh(g, mat); this.mesh.receiveShadow = true; this.mesh.renderOrder = 10; /* under everything, so drawn after it */ scene.add(this.mesh);

    // Flooded paddy: same reflection buffer, tinted and rippled by the wind.
    const wg = new THREE.PlaneGeometry(PADDY.x1 - PADDY.x0, PADDY.z1 - PADDY.z0); wg.rotateX(-Math.PI / 2);
    const wm = new THREE.MeshStandardMaterial({ color: 0x2b2a1c, roughness: .08 }); this.pool = new THREE.MeshStandardMaterial({ color: 0x33523a, roughness: .3, envMapIntensity: .25 });
    this.pool.onBeforeCompile = wm.onBeforeCompile = s => { Object.assign(s.uniforms, { uMirY: this.mirY, uRefl: this.refl, uReflM: this.reflM, uT: wind.uTime, uWind: wind.uWind, uRip: this.rip, uRipC: this.ripC });
      s.vertexShader = 'varying vec3 vW;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vW=(modelMatrix*vec4(position,1.)).xyz;');
      s.fragmentShader = 'varying vec3 vW; uniform sampler2D uRefl; uniform mat4 uReflM; uniform float uT,uWind; uniform sampler2D uRip; uniform vec3 uRipC; uniform float uMirY;\n' + s.fragmentShader.replace('#include <opaque_fragment>', `
        vec2 q=vW.xz; vec2 w=vec2(sin(q.x*3.1+q.y*1.7+uT*1.8)+sin(q.x*7.3-q.y*5.1+uT*2.6)*.5,cos(q.y*3.7-q.x*1.3+uT*1.5)+cos(q.y*8.1+uT*2.9)*.5)*(.003+.004*uWind);
        { vec2 ru=(vW.xz-uRipC.xy)/uRipC.z+.5; vec2 ed=smoothstep(vec2(0.),vec2(.1),ru)*smoothstep(vec2(1.),vec2(.9),ru); float e=1./64.; w+=vec2(texture2D(uRip,ru+vec2(e,0.)).r-texture2D(uRip,ru-vec2(e,0.)).r,texture2D(uRip,ru+vec2(0.,e)).r-texture2D(uRip,ru-vec2(0.,e)).r)*ed.x*ed.y*.22; }
        vec4 pc=uReflM*vec4(vW.xyz,1.); vec3 V=normalize(cameraPosition-vW); float fr=(.06+.94*pow(1.-clamp(V.y,0.,1.),3.5))*(1.-smoothstep(.3,.5,abs(vW.y-uMirY)));
        outgoingLight=mix(outgoingLight,texture2D(uRefl,clamp(pc.xy/pc.w+w,.002,.998)).rgb*(uMirY>.5?.62:1.),clamp(fr*1.1+(uMirY>.5?-.03:.1),0.,.95));\n#include <opaque_fragment>`); };
    this.water = new THREE.Mesh(wg, wm); this.water.position.set((PADDY.x0 + PADDY.x1) / 2, -.25, (PADDY.z0 + PADDY.z1) / 2); scene.add(this.water);
    this.ripples = new Ripples(); this.river = new THREE.Mesh(new THREE.PlaneGeometry(300, 42).rotateX(-Math.PI / 2), riverMat(this)); this.river.position.set(0, -.25, RIVER.z); scene.add(this.river);
  }
}

// ---- running water. The flow map holds, for every metre of river, which way the water goes and how fast (r,g) and how much it foams (b): quick in the
// middle, slow at the banks, parted and curling behind the bridge piers. The ripples are carried along it in two overlapping phases, so they never stretch.
let noiseTex = null; export const ripples2 = () => noiseTex ??= (() => { const N = 128, d = new Uint8Array(N * N * 4), h = new Float32Array(N * N), T = 6.28318 / N; for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { let s = 0; for (const [a, b, p, k] of [[3, 2, 0, 1], [-2, 5, 1.7, .8], [7, -3, 4.1, .6], [5, 9, 2.3, .45], [-11, 6, 5.2, .35], [13, 11, .6, .25], [-17, 9, 3.3, .2]]) s += k * Math.sin((a * i + b * j) * T + p + .9 * Math.sin((b * i - a * j) * T)); h[j * N + i] = s; } const at = (i, j) => h[(j & N - 1) * N + (i & N - 1)]; for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const o = (j * N + i) * 4; d[o] = 128 + clamp((at(i + 1, j) - at(i - 1, j)) * .5, -1, 1) * 127; d[o + 1] = 128 + clamp((at(i, j + 1) - at(i, j - 1)) * .5, -1, 1) * 127; d[o + 2] = 128 + clamp(at(i, j) / 3.2, -1, 1) * 127; d[o + 3] = 255; } const t = new THREE.DataTexture(d, N, N); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true; return t; })();
export function flowMap(W, H, w, h, vel) { const d = new Uint8Array(w * h * 4); for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const [a, b, f] = vel((i + .5) / w * W - W / 2, (j + .5) / h * H - H / 2), o = (j * w + i) * 4; d[o] = 128 + clamp(a, -1, 1) * 127; d[o + 1] = 128 + clamp(b, -1, 1) * 127; d[o + 2] = clamp(f, 0, 1) * 255; d[o + 3] = 255; } const t = new THREE.DataTexture(d, w, h); t.magFilter = t.minFilter = THREE.LinearFilter; t.needsUpdate = true; return t; }
// GLSL: gives the ripple slope (xy) and height (z) at p, carried along the flow f.
export const FLOW = `vec3 flowN(sampler2D t,vec2 p,vec2 f,float T,float s){ float a=fract(T), b=fract(T+.5); vec3 A=texture2D(t,(p-f*(a-.5))*s).xyz*2.-1., B=texture2D(t,(p-f*(b-.5))*s+.37).xyz*2.-1.; return mix(A,B,abs(1.-2.*a)); }\n`;
function riverMat(T) { const PIERS = [[-2.6, -3], [-2.6, 3], [2.6, -3], [2.6, 3], [-27, -4], [-27, 4], ...DECKS.flatMap(d => [-2.6, 2.6].flatMap(a => [-5, 5].map(b => [d.x + a, d.z + b - riverZ(d.x + a)])))], map = flowMap(660, 42, 560, 48, (x, z) => { const c = riverZ(x) - RIVER.z, c2 = riverZ(x + 2) - RIVER.z, u = Math.abs(z - c) / RIVER.half, k = .30 + .62 * Math.max(0, 1 - u * u); let a = k, b = k * (c2 - c) / 2, f = .35 * smooth(.62, 1.0, u); for (const [px, pz] of PIERS) { const dx = x - px, dz = z - c - pz, r2 = dx * dx + dz * dz, q = .8 / (r2 + .5); a -= q * (dx * dx - dz * dz) / (r2 + .2); b -= 2 * q * dx * dz / (r2 + .2); if (dx > 0) { const w = Math.exp(-Math.abs(dz) / (.35 + dx * .12)) * Math.exp(-dx / 6); f += .9 * w; b += Math.sin(dx * 2.2) * .35 * w; } f += .7 * Math.exp(-r2 * 1.6); } return [a, b, f]; });
  const m = new THREE.MeshStandardMaterial({ color: 0x24301f, roughness: .07 }); m.onBeforeCompile = s => { Object.assign(s.uniforms, { uMirY: T.mirY, uRefl: T.refl, uReflM: T.reflM, uT: wind.uTime, uRip: T.rip, uRipC: T.ripC, tFlow: { value: map }, tRp: { value: ripples2() } });
    s.vertexShader = 'varying vec3 vW;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vW=(modelMatrix*vec4(position,1.)).xyz;');
    s.fragmentShader = 'varying vec3 vW; uniform sampler2D uRefl,uRip,tFlow,tRp; uniform mat4 uReflM; uniform float uT; uniform vec3 uRipC; uniform float uMirY; vec3 fl; float foam;\n' + FLOW + s.fragmentShader.replace('#include <map_fragment>', `vec3 fm=texture2D(tFlow,(vW.xz-vec2(0.,${RIVER.z.toFixed(1)}))/vec2(660.,42.)+.5).xyz; vec2 fv=(fm.xy*2.-1.)*vec2(1.,1.); fl=flowN(tRp,vW.xz,fv*3.2,uT*.42,.16)+.6*flowN(tRp,vW.zx+9.,fv.yx*2.6,uT*.55,.41); foam=smoothstep(.55,1.15,fm.z*1.1+fl.z*.45); diffuseColor.rgb=mix(diffuseColor.rgb*(1.+.35*fl.z),vec3(.62,.64,.56),foam*.8);`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=mix(.07,.8,foam);')
      .replace('#include <normal_fragment_maps>', 'normal=normalize((viewMatrix*vec4(normalize(vec3(-fl.x*.22,1.,-fl.y*.22)),0.)).xyz);')
      .replace('#include <opaque_fragment>', `{ vec2 w=fl.xy*.016; vec2 ru=(vW.xz-uRipC.xy)/uRipC.z+.5; vec2 ed=smoothstep(vec2(0.),vec2(.1),ru)*smoothstep(vec2(1.),vec2(.9),ru); float e=1./64.; w+=vec2(texture2D(uRip,ru+vec2(e,0.)).r-texture2D(uRip,ru-vec2(e,0.)).r,texture2D(uRip,ru+vec2(0.,e)).r-texture2D(uRip,ru-vec2(0.,e)).r)*ed.x*ed.y*.22;
        vec4 pc=uReflM*vec4(vW.x,-.25,vW.z,1.); vec3 V=normalize(cameraPosition-vW); float fr=.06+.94*pow(1.-clamp(V.y,0.,1.),3.5); outgoingLight=mix(outgoingLight,texture2D(uRefl,clamp(pc.xy/pc.w+w,.002,.998)).rgb,clamp(fr*1.1+.06,0.,.92)*(1.-foam)*step(abs(uMirY),.3)); }\n#include <opaque_fragment>`); }; m.customProgramCacheKey = () => 'river-flow'; return m; }

// A real wave equation on a 64 x 64 patch that follows the player. Each step visits every cell once: 4096 cells, no allocation.
const RN = 64;
export class Ripples {
  constructor() { this.a = new Float32Array(RN * RN); this.b = new Float32Array(RN * RN); this.tex = new THREE.DataTexture(this.a, RN, RN, THREE.RedFormat, THREE.FloatType); this.tex.magFilter = this.tex.minFilter = THREE.LinearFilter; this.tex.needsUpdate = true; this.size = 16; this.cx = 0; this.cz = -66; this.acc = 0; this.quiet = 1e9; }
  move(x, z) { const c = this.size / RN, X = Math.round(x / c) * c, Z = Math.round(z / c) * c, i = Math.round((X - this.cx) / c), j = Math.round((Z - this.cz) / c); if (!i && !j) return; for (const k of ['a', 'b']) { const o = this[k], n = new Float32Array(RN * RN); if (Math.abs(i) < RN && Math.abs(j) < RN) for (let y = 0; y < RN; y++) for (let q = 0; q < RN; q++) { const u = q + i, v = y + j; if (u >= 0 && v >= 0 && u < RN && v < RN) n[y * RN + q] = o[v * RN + u]; } o.set(n); } this.cx = X; this.cz = Z; }
  drop(x, z, h = .5) { const u = Math.round((x - this.cx) / this.size * RN + RN / 2), v = Math.round((z - this.cz) / this.size * RN + RN / 2); if (u < 2 || v < 2 || u > RN - 3 || v > RN - 3) return; this.a[v * RN + u] += h; this.a[v * RN + u + 1] += h * .5; this.a[v * RN + u - 1] += h * .5; this.a[(v + 1) * RN + u] += h * .5; this.a[(v - 1) * RN + u] += h * .5; this.quiet = 0; }
  update(dt, T) { T.ripC.value.set(this.cx, this.cz, this.size); if (this.quiet > 5) return; this.quiet += dt; this.acc = Math.min(.1, this.acc + dt); while (this.acc > 1 / 40) { this.acc -= 1 / 40; const a = this.a, b = this.b; for (let y = 1; y < RN - 1; y++) for (let i = y * RN + 1, e = i + RN - 2; i < e; i++) b[i] = ((a[i - 1] + a[i + 1] + a[i - RN] + a[i + RN]) * .5 - b[i]) * .968; this.a = b; this.b = a; } this.tex.image.data = this.a; this.tex.needsUpdate = true; T.rip.value = this.tex; }
}
// Planar reflection about y = 0, shared by road puddles and paddy water.
export class Reflection {
  constructor(render, terrain) {
    this.h = 0; this.wide = false; this.R = render; this.T = terrain; this.cam = new THREE.PerspectiveCamera(); this.cam.layers.set(0); this.scale = .5;
    this.rt = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter }); terrain.refl.value = this.rt.texture; this.none = new THREE.DataTexture(new Uint8Array(4), 1, 1); this.none.needsUpdate = true; this.before = null; this.after = null;
    this.bias = new THREE.Matrix4().set(.5, 0, 0, .5, 0, .5, 0, .5, 0, 0, .5, .5, 0, 0, 0, 1); this.pl = new THREE.Plane(); this.cp = new THREE.Vector4(); this.q = new THREE.Vector4(); this.v = new THREE.Vector2(); this.t = new THREE.Vector3(); this.u = new THREE.Vector3();
  }
  render() {
    const { renderer: r, camera: c, scene } = this.R, k = this.cam; this.v.copy(this.R.inner); const w = Math.max(2, this.v.x * this.scale | 0), h = Math.max(2, this.v.y * this.scale | 0); if (this.rt.width !== w || this.rt.height !== h) this.rt.setSize(w, h);
    c.updateMatrixWorld(); const H = this.T.mirY.value = this.h; if (c.matrixWorld.elements[13] < H + .02) return; if (this.wide) k.layers.enable(2); else k.layers.disable(2); // layer 2: what the water of the open country mirrors
    this.R.place(); k.position.setFromMatrixPosition(c.matrixWorld); c.getWorldDirection(this.t); this.u.set(0, 1, 0).transformDirection(c.matrixWorld); this.t.add(k.position);
    k.position.y = 2 * H - k.position.y; this.t.y = 2 * H - this.t.y; this.u.y *= -1; k.up.copy(this.u).negate(); k.up.set(this.u.x, this.u.y, this.u.z); k.lookAt(this.t); k.projectionMatrix.copy(c.projectionMatrix); k.updateMatrixWorld();
    this.T.reflM.value.copy(this.bias).multiply(k.projectionMatrix).multiply(k.matrixWorldInverse);
    this.pl.setFromNormalAndCoplanarPoint(new THREE.Vector3(0, 1, 0), new THREE.Vector3(0, H - .03, 0)).applyMatrix4(k.matrixWorldInverse); this.cp.set(this.pl.normal.x, this.pl.normal.y, this.pl.normal.z, this.pl.constant);
    const p = k.projectionMatrix, q = this.q; q.set((Math.sign(this.cp.x) + p.elements[8]) / p.elements[0], (Math.sign(this.cp.y) + p.elements[9]) / p.elements[5], -1, (1 + p.elements[10]) / p.elements[14]); this.cp.multiplyScalar(2 / this.cp.dot(q));
    p.elements[2] = this.cp.x; p.elements[6] = this.cp.y; p.elements[10] = this.cp.z + 1; p.elements[14] = this.cp.w; k.projectionMatrixInverse.copy(p).invert();
    const { mesh, water, river } = this.T; mesh.visible = water.visible = river.visible = false; this.before?.();
    const au = r.shadowMap.autoUpdate, nu = r.shadowMap.needsUpdate; r.shadowMap.autoUpdate = r.shadowMap.needsUpdate = false; r.setRenderTarget(this.rt); r.clear(); /* the hills wear the ground's material, which reads the mirror: while it is drawn they get a blank one, or the graphics chip drops them */ this.T.refl.value = this.none; thin(() => r.render(scene, k)); this.T.refl.value = this.rt.texture; r.setRenderTarget(null); r.shadowMap.autoUpdate = au; r.shadowMap.needsUpdate = nu; this.after?.(); mesh.visible = water.visible = river.visible = true;
  }
}
