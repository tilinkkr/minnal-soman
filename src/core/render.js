import { sparing } from './spare.js'; import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { HDRLoader } from 'three/addons/loaders/HDRLoader.js';
import { GTAO } from './gtao.js';
import { lerp, breath } from './util.js'; import { tier, detect, watch, level } from './tier.js'; import { Lamps, VLight } from './lamps.js'; import { thin, settle } from './passes.js'; import { Dof } from './dof.js'; import { Haze, OVER } from './haze.js';

// Percentage-closer soft shadows (PCSS). The shadow map only answers "is it dark at this depth?", so the blocker search asks four places at three
// depths: how many still say dark 1.2 m and 4.5 m nearer the sun tells how far away the blocker is, and that sets how wide the edge is filtered.
// A foot on the ground gets a crisp edge, a palm crown eleven metres up a soft one. Fully lit ground leaves after four reads.
{ const C = THREE.ShaderChunk, t = C.shadowmap_pars_fragment, a = 'vec2 radius = shadowRadius * texelSize;', i = t.indexOf(a), e = t.indexOf(') * 0.2;', i); if (i > 0 && e > 0) C.shadowmap_pars_fragment = t.slice(0, i) + `float phi = interleavedGradientNoise( gl_FragCoord.xy ) * PI2;
				if ( shadowRadius > 2.0 ) {
					#define SH(o,d) texture( shadowMap, vec3( shadowCoord.xy + (o), shadowCoord.z - (d) ) )
					vec2 s0 = vogelDiskSample( 0, 4, phi ) * texelSize * 11., s1 = vogelDiskSample( 1, 4, phi ) * texelSize * 11., s2 = vogelDiskSample( 2, 4, phi ) * texelSize * 11., s3 = vogelDiskSample( 3, 4, phi ) * texelSize * 11.;
					float lit = SH(s0,.0012) + SH(s1,.0012) + SH(s2,.0012) + SH(s3,.0012);
					if ( lit < 3.99 ) {
						float dark = 4. - lit, m = 4. - ( SH(s0,.0076) + SH(s1,.0076) + SH(s2,.0076) + SH(s3,.0076) ), f = 4. - ( SH(s0,.0283) + SH(s1,.0283) + SH(s2,.0283) + SH(s3,.0283) );
						float far = ( .25 * dark + 2. * min( m, dark ) + 7. * min( f, dark ) ) / max( dark, .01 ); // metres to the blocker, about
						float wide = clamp( far * 1.15 * shadowRadius / 3., .8, 11. ), z = shadowCoord.z - wide * .000055; shadow = 0.;
						for ( int i = 0; i < 9; i ++ ) shadow += texture( shadowMap, vec3( shadowCoord.xy + vogelDiskSample( i, 9, phi ) * wide * texelSize, z ) );
						shadow /= 9.;
					}
				} else { vec2 radius = shadowRadius * texelSize; shadow = 0.; for ( int i = 0; i < 5; i ++ ) shadow += .2 * texture( shadowMap, vec3( shadowCoord.xy + vogelDiskSample( i, 5, phi ) * radius, shadowCoord.z ) ); }` + t.slice(e + 8); }
const vs = `varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }`;

// Ray-marched height fog with a drifting noise field, lit by the sun's phase function, plus
// screen-space light shafts taken from the depth buffer (sky = light, geometry = occluder).
const Atmosphere = {
  uniforms: {
    tDiffuse: { value: null }, tAO: { value: null }, tHaze: { value: null }, uHz: { value: new THREE.Vector2(2, 2) }, uNF: { value: new THREE.Vector2(.1, 900) }, uAO: { value: 0 }, tDepth: { value: null }, uInv: { value: new THREE.Matrix4() }, uCam: { value: new THREE.Vector3() },
    uSun: { value: new THREE.Vector3(0, 1, 0) }, uSunScreen: { value: new THREE.Vector3() }, uSunCol: { value: new THREE.Color() }, uFogCol: { value: new THREE.Color() },
    uDensity: { value: .02 }, uFalloff: { value: .16 }, uShaft: { value: 1 }, uTime: { value: 0 }, uSteps: { value: 10 }, tSm: { value: null }, uSm: { value: new THREE.Matrix4() }, uBeam: { value: new THREE.Vector2() }, uLp: { value: [0, 1, 2, 3].map(() => new THREE.Vector3()) }, uLc: { value: [0, 1, 2, 3].map(() => new THREE.Vector3()) },
  },
  vertexShader: vs,
  // Contact shade on the picture, then the haze over it.
  fragmentShader: `uniform sampler2D tDiffuse,tDepth,tAO; uniform float uAO; varying vec2 vUv; ${OVER}
  void main(){ vec4 src=texture2D(tDiffuse,vUv); if(uAO>0.){ float o=mix(1.,texture2D(tAO,vUv).r,uAO); vec3 al=clamp(src.rgb,0.,1.)*.6; src.rgb*=max(vec3(o),((o*(2.0404*al-.3324)+(.6417-4.7951*al))*o+(2.7552*al+.6903))*o); }
    vec4 h=haze(vUv,texture2D(tDepth,vUv).r); gl_FragColor=vec4(max(src.rgb*h.a+h.rgb,vec3(0.)),1.); }`,
  // The haze itself: light it adds (rgb) and how much of the picture it lets through (a).
  hazeShader: `
  uniform sampler2D tDepth; uniform mat4 uInv; uniform vec3 uCam,uSun,uSunScreen,uSunCol,uFogCol; uniform float uDensity,uFalloff,uShaft,uTime,uSteps; uniform vec3 uLp[4],uLc[4]; uniform highp sampler2DShadow tSm; uniform mat4 uSm; uniform vec2 uBeam; varying vec2 vUv;
  float h31(vec3 p){ p=fract(p*.1031); p+=dot(p,p.zyx+31.32); return fract((p.x+p.y)*p.z); }
  float n3(vec3 p){ vec3 i=floor(p),f=fract(p); f=f*f*(3.-2.*f);
    return mix(mix(mix(h31(i),h31(i+vec3(1,0,0)),f.x),mix(h31(i+vec3(0,1,0)),h31(i+vec3(1,1,0)),f.x),f.y),
               mix(mix(h31(i+vec3(0,0,1)),h31(i+vec3(1,0,1)),f.x),mix(h31(i+vec3(0,1,1)),h31(i+vec3(1,1,1)),f.x),f.y),f.z); }
  float ign(vec2 p){ return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715)))); }
  void main(){
    float d=texture2D(tDepth,vUv).r;
    vec4 w=uInv*vec4(vUv*2.-1.,d*2.-1.,1.); vec3 wp=w.xyz/w.w; vec3 ray=wp-uCam; float len=min(length(ray),170.); vec3 dir=normalize(ray+1e-5);
    float jit=ign(gl_FragCoord.xy); float st=len/uSteps; float od=0.;
    for(int i=0;i<16;i++){ if(float(i)>=uSteps) break; vec3 p=uCam+dir*st*(float(i)+jit);
      float n=n3(p*vec3(.09,.22,.09)+vec3(uTime*.12,0.,uTime*.07)); od+=st*uDensity*exp(-max(p.y,-1.)*uFalloff)*(.35+1.3*n); }
    float T=exp(-od); float c=clamp(dot(dir,uSun),0.,1.); float ph=c*c*c*c; ph=.25*c*c+ph*ph*1.4;
    if(d>=.99999) T=mix(1.,T,.45);
    vec3 col=(uFogCol+uSunCol*ph)*(1.-T);
    // Sunbeams in the air itself: along the first thirty metres the shadow picture is asked at every step whether the sun reaches it, so leaves, roofs and people cut the light into shafts.
    if(uBeam.x>0.){ float L=min(len,30.), lit=0., ds=L/uBeam.y; for(int i=0;i<14;i++){ if(float(i)>=uBeam.y) break; vec3 p=uCam+dir*ds*(float(i)+jit); vec4 q=uSm*vec4(p,1.); q.xyz/=q.w; vec2 e=abs(q.xy-.5); float s=max(e.x,e.y)<.49&&q.z<1.?texture(tSm,vec3(q.xy,q.z-.002)):1.; lit+=s*(.45+1.1*n3(p*.55+uTime*vec3(.10,.03,.07))); }
      col+=uSunCol*uBeam.x*lit*ds*(.012+pow(max(c,0.),3.)*.75+ph); }
    // Lamps, forge and lightning light the air around them: the exact integral of a point light along the ray, so no extra steps.
    for(int i=0;i<4;i++){ if(uLc[i].r+uLc[i].g+uLc[i].b<=0.) continue; vec3 q=uCam-uLp[i]; float b=dot(dir,q), s=inversesqrt(max(dot(q,q)-b*b,.03)); col+=uLc[i]*s*(atan((len+b)*s)-atan(b*s))*(.75+.5*n3((uCam-dir*b)*.8+uTime*.3)); }
    if(uSunScreen.z>0. && uShaft>0.){ vec2 dl=(uSunScreen.xy-vUv)/20.; vec2 q=vUv+dl*jit; float s=0.,dec=1.;
      for(int i=0;i<20;i++){ s+=step(.99999,texture2D(tDepth,clamp(q,.001,.999)).r)*dec; dec*=.95; q+=dl; }
      float r=length((uSunScreen.xy-vUv)*vec2(1.6,1.)); col+=uSunCol*s*.0125*uShaft*uSunScreen.z*exp(-r*2.1); }
    gl_FragColor=vec4(max(col,vec3(0.)),T);
  }` };

export const Grade = {
  uniforms: { tDiffuse: { value: null }, uLift: { value: new THREE.Vector3() }, uGain: { value: new THREE.Vector3(1, 1, 1) }, uSat: { value: 1.08 }, uVig: { value: .34 }, uTime: { value: 0 }, uFade: { value: 1 }, uFlash: { value: 0 }, uRipple: { value: 0 }, uNight: { value: 0 }, uPx: { value: new THREE.Vector2() }, uSrc: { value: new THREE.Vector2() }, tDepth: { value: null }, uInv: { value: new THREE.Matrix4() }, uPrev: { value: new THREE.Matrix4() }, uBlur: { value: 0 }, uKeep: { value: .9 }, uDash: { value: 0 }, uSharp: { value: .28 } },
  vertexShader: vs,
  fragmentShader: `uniform sampler2D tDiffuse; uniform vec3 uLift,uGain; uniform float uSat,uVig,uTime,uFade,uFlash,uRipple,uNight; uniform vec2 uPx,uSrc; uniform sampler2D tDepth; uniform mat4 uInv,uPrev;
  // The world is drawn on fewer pixels than the screen has; this brings it up to the screen's own. Catmull-Rom keeps edges firm where plain stretching smears them.
  vec3 pic(vec2 uv){ if(uSrc.x>=uPx.x-1.) return texture2D(tDiffuse,uv).rgb; vec2 p=uv*uSrc, c=floor(p-.5)+.5, f=p-c, w0=f*(-.5+f*(1.-.5*f)), w1=1.+f*f*(-2.5+1.5*f), w2=f*(.5+f*(2.-1.5*f)), w3=f*f*(-.5+.5*f), w12=w1+w2, a=(c-1.)/uSrc, b=(c+w2/w12)/uSrc, d=(c+2.)/uSrc;
    vec3 s=texture2D(tDiffuse,vec2(b.x,a.y)).rgb*w12.x*w0.y+texture2D(tDiffuse,vec2(a.x,b.y)).rgb*w0.x*w12.y+texture2D(tDiffuse,b).rgb*w12.x*w12.y+texture2D(tDiffuse,vec2(d.x,b.y)).rgb*w3.x*w12.y+texture2D(tDiffuse,vec2(b.x,d.y)).rgb*w12.x*w3.y; return max(s/(w12.x*w0.y+w0.x*w12.y+w12.x*w12.y+w3.x*w12.y+w12.x*w3.y),0.); }
  uniform float uSharp; uniform float uBlur,uKeep,uDash; varying vec2 vUv;
  void main(){ vec2 c=vUv-.5; float r=length(c*vec2(uPx.x/uPx.y,1.)); vec2 uv=vUv;
    if(uRipple>0.){ float w=exp(-pow(max(0.,abs(r-uRipple*1.3))*9.,2.)); uv-=c*w*.12*(1.-uRipple); }
    vec3 col=pic(uv);
    // Motion blur: where was this point one frame ago? Smear along that line. Anything nearer than uKeep (the hero, his foe) stays sharp.
    if(uBlur>.002||uDash>.002){ float d=texture2D(tDepth,uv).r; vec4 w=uInv*vec4(uv*2.-1.,d*2.-1.,1.); w/=w.w; vec4 q=uPrev*w; vec2 v=(uv-(q.xy/q.w*.5+.5))*uBlur+c*uDash*.11*smoothstep(.10,.55,r); v*=smoothstep(uKeep,mix(uKeep,1.,.45),d); float L=length(v); if(L>.0006){ v*=min(1.,.055/L); float j=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715)))); vec3 s=col; float n=1.; for(int i=0;i<6;i++){ vec2 u=uv+v*((float(i)+j)/6.-.5); float k=step(uKeep,texture2D(tDepth,u).r); s+=texture2D(tDiffuse,u).rgb*k; n+=k; } col=s/n; } }
    // Sharpening that holds back where the contrast is already high, so no edge gets a halo.
    vec2 e=1./uSrc; vec3 n=texture2D(tDiffuse,uv+vec2(0.,e.y)).rgb, s=texture2D(tDiffuse,uv-vec2(0.,e.y)).rgb, l4=texture2D(tDiffuse,uv-vec2(e.x,0.)).rgb, r4=texture2D(tDiffuse,uv+vec2(e.x,0.)).rgb, hi=max(max(n,s),max(l4,r4)), lo=min(min(n,s),min(l4,r4));
    col+=clamp((col-(n+s+l4+r4)*.25)*uSharp*(1.-.6*smoothstep(.15,.6,hi-lo)),-.12,.12); col=max(col,0.);
    float l=dot(col,vec3(.2126,.7152,.0722)); col=mix(vec3(l),col,uSat); col=mix(col,l*vec3(.62,.86,1.34),uNight*.62*(1.-smoothstep(.02,.30,l))); // in the dark the eye loses colour first, and what is left is blue
   
    col*=mix(vec3(.965,1.,1.045),vec3(1.03,1.,.955),smoothstep(.12,.70,l)); // split tone: shade leans to the sky, light to the lamp
    col=col*uGain+uLift*(1.-l); col=mix(col,col*col*(3.-2.*col),.55);
    col*=1.-uVig*smoothstep(.35,1.05,r); col+=(fract(sin(dot(vUv*uPx+uTime*60.,vec2(12.9898,78.233)))*43758.5453)-.5)*.018;
    col=mix(col,vec3(.93,.97,1.),uFlash); gl_FragColor=vec4(col*uFade,1.); }` };

export const MOODS = {
  golden: { sky: 0, skyI: .52, env: .62, sun: [1.0, .74, .48], sunI: 4.1, fog: [.40, .34, .27], fogSun: [.36, .23, .12], density: .0031, shaft: .06, exp: 1.22, lift: [.012, .004, -.002], gain: [1.05, 1.0, .94], sat: 1.16, wind: .5, rain: 0, wet: .22, storm: 0 },
  uneasy: { sky: .7, skyI: .55, env: .72, sun: [1.0, .72, .5], sunI: 2.0, fog: [.36, .37, .37], fogSun: [.42, .33, .24], density: .011, shaft: .2, exp: 1.25, lift: [.002, .006, .010], gain: [1.0, 1.0, .98], sat: 1.1, wind: 1.6, rain: 0, wet: .4, storm: .5 },
  storm: { sky: 1, skyI: .17, env: .52, sun: [.55, .72, .9], sunI: .85, fog: [.060, .080, .096], fogSun: [.05, .08, .1], density: .0165, shaft: 0, exp: 1.7, lift: [-.004, .006, .016], gain: [.94, 1.0, 1.07], sat: 1.0, wind: 3.2, rain: 1, wet: 1, storm: 1 },
  still: { sky: 1, skyI: .14, env: .34, sun: [.5, .85, .85], sunI: 1.1, fog: [.045, .10, .10], fogSun: [.05, .12, .1], density: .015, shaft: 0, exp: 1.75, lift: [-.004, .012, .012], gain: [.92, 1.03, 1.03], sat: .92, wind: 0, rain: 1, wet: 1, storm: 1 },
};
MOODS.day = { ...MOODS.golden, skyI: .62, env: .66, sun: [1.0, .84, .62], sunI: 4.2, density: .0010, shaft: .03, exp: 1.18, fog: [.30, .38, .46], fogSun: [.17, .13, .08], sat: 1.22, gain: [1.02, 1.0, .97], wet: .1 };
// The hill road on a cool morning: clear near by, blue further off, and a fog that hides everything for the rescue.
MOODS.ghat = { ...MOODS.day, sky: .45, skyI: .58, env: .64, sun: [1.0, .87, .68], sunI: 3.9, density: .0042, fog: [.36, .45, .52], fogSun: [.22, .17, .10], sat: 1.16, wet: .25, wind: .8 };
MOODS.mist = { ...MOODS.ghat, skyI: .50, env: .74, sunI: .7, density: .085, fog: [.50, .56, .60], fogSun: [.06, .05, .04], sat: .92, wet: .6 };
MOODS.night = { ...MOODS.storm, skyI: .026, env: .14, sun: [.40, .58, 1.0], sunI: .62, lift: [-.008, .003, .018], gain: [1.05, 1.0, .97], sat: 1.12, fog: [.022, .030, .046], fogSun: [.03, .05, .08], density: .010, exp: 1.4, wind: .9, rain: 0, wet: .55, storm: .35, night: 1 };
MOODS.monsoon = { ...MOODS.storm, skyI: .022, env: .13, sun: [.36, .54, 1.0], sunI: .55, fog: [.012, .019, .030], fogSun: [.02, .03, .05], density: .013, exp: 1.35, lift: [-.010, .003, .020], gain: [1.05, 1.0, .97], sat: 1.12, wind: 1.7, night: 1, storm: .75 };
// The storm seen from a hilltop at night: the same dark, but the air is clear enough to see the lamps of the valley.
MOODS.peak = { ...MOODS.monsoon, skyI: .045, env: .20, sunI: .8, density: .0032, wind: 1.9 };
MOODS.dawn = { ...MOODS.golden, sky: .4, skyI: .36, env: .5, sun: [1.0, .66, .46], sunI: 2.6, density: .009, exp: 1.3, wet: .8, night: .15 };
// The storm is over: one low sun under the cloud, and every grain of dust in the yard holding its light.
MOODS.rain = { ...MOODS.storm, skyI: .30, env: .62, sun: [.72, .84, .96], sunI: 1.1, fog: [.17, .205, .215], fogSun: [.06, .08, .09], density: .0105, exp: 1.42, lift: [-.004, .004, .010], gain: [1.02, 1.0, .99], sat: 1.10, wind: .9, rain: .8, wet: .9, storm: .35, night: 0 };
// The same rain seen from inside a house where the lamps are lit.
MOODS.lamprain = { ...MOODS.rain, skyI: .20, env: .50, sun: [.95, .84, .70], sunI: .8, gain: [1.08, 1.0, .91], lift: [.004, .002, .002], sat: 1.16 };
MOODS.ember = { ...MOODS.golden, skyI: .50, env: .46, sun: [1.0, .60, .28], sunI: 6.2, fog: [.34, .22, .13], fogSun: [1.15, .62, .24], density: .017, shaft: .55, exp: 1.12, lift: [.006, .000, .004], gain: [1.10, .99, .88], sat: 1.14, wind: .7, rain: 0, wet: .55, storm: 0 };
const SUNS = { ember: [.42, .30, .86] }, SUN0 = [-.62, .36, -.70];
for (const k in MOODS) MOODS[k].night ??= k === 'storm' ? .7 : 0;
const mixMood = (a, b, t) => { const o = {}; for (const k in a) o[k] = Array.isArray(a[k]) ? a[k].map((v, i) => lerp(v, b[k][i], t)) : lerp(a[k], b[k], t); return o; };

// The scene is drawn once, into the buffer every later pass reads.
// Solid things from near to far, in rings that double in width, so a wall behind another wall is never shaded. Inside a ring, things of one material stay together.
// Leaves and grass, full of holes, come after what hides them; the ground and the sky come last.
const ring = o => { const m = o.material; return (m.alphaTest > 0 || m.alphaToCoverage ? 64 : 0) + (o.z > 1 ? Math.log2(o.z) * 2 | 0 : 0); };
const nearFirst = (a, b) => a.groupOrder - b.groupOrder || a.renderOrder - b.renderOrder || ring(a) - ring(b) || a.material.id - b.material.id || a.z - b.z || a.id - b.id;
class Plain { constructor(R) { this.R = R; this.enabled = true; this.needsSwap = false; this.clear = false; this.renderToScreen = false; } setSize() { } dispose() { } render(r) { const old = r.autoClear; r.autoClear = true; r.setRenderTarget(this.R.ao.beautyRenderTarget); r.render(this.R.scene, this.R.camera); r.autoClear = old; } }
const m0 = m => .16 * Math.min(.018, m.density + .003 * (m.night || 0));
sparing();
export class Render {
  constructor(canvas, opt = {}) {
    const r = this.renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
    r.toneMapping = THREE.AgXToneMapping; r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFShadowMap; r.info.autoReset = false;
    if (r.shadowMap.render) { const S = r.shadowMap, draw = S.render; S.render = (...q) => S.needsUpdate || S.autoUpdate ? thin(() => draw.apply(S, q)) : draw.apply(S, q); }
    this.patient(); watch(); this.tier = detect(r.getContext(), opt.quality ?? -1); this.dev = tier; this.scene = new THREE.Scene(); this.scene.matrixWorldAutoUpdate = false; this.renderer.setOpaqueSort(nearFirst); this.camera = new THREE.PerspectiveCamera(42, 1, .08, 900);
    this.camera.layers.enable(1); // layer 1: detail the puddle reflections skip
    this.time = 0; this.flash = 0; this.fade = 1; this.ripple = 0; this.shake = 0; this.blur = this.blurTo = this.dash = 0; this.keep = 5; this.vp = new THREE.Matrix4(); this.was = new THREE.Matrix4(); this.eyeWas = new THREE.Vector3();
    this.mood = { ...MOODS.golden }; this.moodFrom = this.moodTo = MOODS.golden; this.moodT = 1; this.moodDur = 1;
    const s = this.sun = new THREE.DirectionalLight(0xffffff, 4); s.castShadow = true; s.shadow.mapSize.set(2048, 2048); s.shadow.bias = -.0004; s.shadow.normalBias = .035; s.shadow.radius = 3;
    Object.assign(s.shadow.camera, { left: -24, right: 24, top: 24, bottom: -24, near: 1, far: 160 }); s.shadow.camera.layers.enable(1);
    this.scene.add(s, s.target); this.soft = 1; this.sunDir = new THREE.Vector3(-.62, .36, -.70).normalize();
    this.lightning = new THREE.HemisphereLight(0xcfe6ff, 0x56707a, 0); this.scene.add(this.lightning);
    this.fps = 60; this.lamps = new Lamps(this.scene, 4); this.fill = new VLight(0xffd2a6, 0, 7, 1.4); this.fill.snap = true; this.scene.add(this.fill); this.fo = new THREE.Vector3();
  }
  async load(base) {
    const L = new HDRLoader(); const [a, b] = await Promise.all(['qwantani_sunset_puresky', 'wasteland_clouds_puresky'].map(f => L.loadAsync(base + (tier.i ? `lite/hdri/${f}_1k.hdr` : `hdri/${f}_2k.hdr`))));
    const p = new THREE.PMREMGenerator(this.renderer);
    this.envs = [a, b].map(t => { t.mapping = THREE.EquirectangularReflectionMapping; t.minFilter = THREE.LinearFilter; return p.fromEquirectangular(t).texture; }); p.dispose();
    this.scene.environment = this.envs[0];
    // Rotate each HDRI so its sun sits behind our key light.
    const rot = (px) => Math.atan2(this.sunDir.z, this.sunDir.x) - (px * Math.PI * 2 - Math.PI);
    this.rots = [rot(.60), rot(.60)];
    this.skyU = { a: { value: a }, b: { value: b }, k: { value: 0 }, i: { value: 1 }, r: { value: new THREE.Vector2(...this.rots) }, uTime: { value: 0 }, uStorm: { value: 0 }, uEye: { value: 0 }, sun: { value: this.sunDir } };
    this.sky = new THREE.Mesh(new THREE.SphereGeometry(700, 48, 24), new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false, uniforms: this.skyU,
      vertexShader: `varying vec3 vD; void main(){ vD=position; vec4 p=projectionMatrix*mat4(mat3(modelViewMatrix))*vec4(position,1.); gl_Position=p.xyww; }`,
      fragmentShader: `uniform sampler2D a,b; uniform float k,i,uTime,uStorm,uEye; uniform vec2 r; varying vec3 vD;
      vec2 eq(vec3 d,float ro){ return vec2(fract((atan(d.z,d.x)-ro)/6.2831853+.5),asin(clamp(d.y,-1.,1.))/3.14159265+.5); }
      float h(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }
      float n(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y); }
      float fb(vec2 p){ float s=0.,a=.5; for(int j=0;j<5;j++){ s+=a*n(p); p=mat2(1.6,1.2,-1.2,1.6)*p; a*=.5; } return s; }
      void main(){ vec3 d=normalize(vD); vec3 e=normalize(vec3(d.x,max(d.y,.012),d.z));
        vec3 A=min(textureLod(a,eq(e,r.x),0.).rgb,vec3(5.)), B=min(textureLod(b,eq(e,r.y),0.).rgb,vec3(3.)); vec3 c=mix(A,B,k);
        // storm: monsoon cloud deck projected on a plane, twisted around the vortex centre
        if(uStorm>.01 && d.y>0.){ vec2 q=d.xz/(d.y+.16)*1.5; vec2 cc=vec2(.15,-1.25); vec2 v=q-cc; float rr=length(v); float tw=uEye*2.6/(rr+.35)+uTime*.05*(1.+uEye*3./(rr+.6)); v=mat2(cos(tw),-sin(tw),sin(tw),cos(tw))*v;
          float f=fb(v*1.5+uTime*.03), g=fb(v*3.1-uTime*.05+f*1.7); float m=smoothstep(.25,.8,f*.6+g*.55);
          vec3 dk=mix(vec3(.10,.13,.16),vec3(.62,.70,.74),m); dk+=vec3(.35,.8,.7)*uEye*exp(-rr*3.2)*.9; float hz=smoothstep(0.,.35,d.y);
          c=mix(c,dk*2.2,uStorm*(.55+.45*hz)); }
        gl_FragColor=vec4(c*i,1.); }` }));
    this.sky.frustumCulled = false; this.sky.renderOrder = 20; /* after everything solid: only the sky that is really seen is worked out */ this.scene.add(this.sky);

    this.composer = new EffectComposer(this.renderer, new THREE.WebGLRenderTarget(2, 2, { type: THREE.HalfFloatType }));
    this.ao = new GTAO(); if (tier.i) this.slim = this.ao.slim(this.renderer); this.ao.camera(this.camera); this.composer.addPass(this.plain = new Plain(this)); this.composer.addPass(this.ao);
    this.atmo = new ShaderPass(Atmosphere); { const u = this.atmo.uniforms; this.haze = new Haze(vs, Atmosphere.hazeShader, u); u.tHaze.value = this.haze.texture; u.uHz.value = this.haze.size; this.composer.addPass(this.haze); } this.atmo.textureID = '_'; this.atmo.uniforms.tDiffuse.value = this.ao.beautyRenderTarget.texture; this.atmo.uniforms.tAO.value = this.ao.texture; this.composer.addPass(this.atmo);
    this.dof = new ShaderPass(Dof()); this.dof.enabled = false; this.composer.addPass(this.dof); this.ap = this.apTo = 0; this.focus = this.focusTo = 3;
    this.bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), .30, .5, 1.7); this.composer.addPass(this.bloom);
    // The sun mirrored in water is hundreds of times brighter than a lamp; unclamped it would flood the frame.
    { const m = this.bloom.materialHighPassFilter; m.fragmentShader = m.fragmentShader.replace('gl_FragColor =', 'texel.rgb *= min(1., 5. / max(1e-4, max(texel.r, max(texel.g, texel.b)))); gl_FragColor ='); m.needsUpdate = true; }
    this.composer.addPass(new OutputPass());
    this.grade = new ShaderPass(Grade); this.composer.addPass(this.grade);
    { /* A phone tells its new size late, after turning or when the address bar slides away; some tell it only once. So the page itself is watched, and a size that does not fit is noticed. */
      const fit = () => { if (innerWidth !== this.seenW || innerHeight !== this.seenH) this.resize(); }, later = () => { fit(); for (const t of [120, 400, 1000]) setTimeout(fit, t); }; for (const k of ['resize', 'orientationchange', 'fullscreenchange', 'pageshow']) addEventListener(k, later); globalThis.visualViewport?.addEventListener('resize', later); } this.resize(); this.applyMood();
  }
  // 0 high, 1 medium, 2 low. Everything that costs time scales here; what the player must read (faces, telegraphs, signs) never does.
  setTier(i) {
    const L = this.L = level(i), s = this.sun.shadow, A = this.ao.ao.uniforms, was = this.qi; this.qi = i; if (was !== i || !this.px) this.px = was < i && this.px ? Math.min(L.px, this.px * 1.1) : L.px;
    s.mapSize.setScalar(L.shadow); s.map?.dispose(); s.map = null; s.radius = L.radius;
    this.ao.enabled = true; this.atmo.uniforms.uAO.value = 1; A.uSlices.value = L.ao[0]; A.uSteps.value = L.ao[1]; this.ao.samples(L.samples);
    this.haze.scale = L.haze; this.atmo.uniforms.uSteps.value = L.fog; this.lamps.resize(L.lamps); this.gloss(i < 2); this.resize();
  }
  // The weakest phones: 1 draws the last pass on fewer pixels, 2 goes below the usual least. The level's own table is never changed.
  lean(n) { this.leaned = n; const L = this.L = { ...level(this.qi) }; if (n) { L.out = n > 1 ? .5 : .75; L.min = n > 1 ? .24 : .3; L.good = n > 1 ? .3 : .38; L.px = Math.min(L.px, n > 1 ? .32 : .42); this.px = Math.min(this.px, L.px); } this.ao.samples(n ? 4 : L.samples); /* phone chips smooth edges inside their own tiles, almost for nothing, and few pixels need it most */ this.resize(); }
  // Lacquer and cloth sheen are extra light loops in the shader. Weak devices drop them, and get the value back if the setting is raised.
  gloss(on, root = this.scene) { const seen = new Set(); root.traverse(o => { for (const m of o.material ? Array.isArray(o.material) ? o.material : [o.material] : []) { if (!m.isMeshPhysicalMaterial || seen.has(m)) continue; seen.add(m); const k = m.userData.gloss ??= [m.clearcoat, m.sheen, m.transmission, m.iridescence]; [m.clearcoat, m.sheen, m.transmission, m.iridescence] = on ? k : [0, 0, 0, 0]; m.needsUpdate = true; } }); }
  // Two sizes. The screen gets its own pixels, as far as an eye can tell them apart; the world is drawn on `px` million of them and brought up in the
  // last pass. So buttons of light, edges and grain stay crisp while the heavy part of the work is whatever this device can carry.
  resize() {
    this.seenW = innerWidth; this.seenH = innerHeight; const w = Math.max(2, innerWidth), h = Math.max(2, innerHeight), L = this.L || level(tier.start), n = w * h / 1e6, out = Math.min(devicePixelRatio || 1, Math.max(this.leaned ? .8 : 1, Math.sqrt(L.out / n))), s = this.ratio = Math.min(out, Math.sqrt(Math.max(.1, this.px || 1) / n));
    this.renderer.setPixelRatio(out); this.renderer.setSize(w, h, false); (this.inner ??= new THREE.Vector2()).set(Math.round(w * s), Math.round(h * s)); this.composer.setPixelRatio(1); this.composer.setSize(this.inner.x, this.inner.y);
    this.camera.aspect = w / h; this.camera.updateProjectionMatrix(); const g = this.grade.uniforms; this.renderer.getDrawingBufferSize(g.uPx.value); g.uSrc.value.copy(this.inner); g.uSharp.value = .28 + .5 * Math.min(1, out / s - 1); this.dof.uniforms.uPx.value.copy(this.inner); this.atmo.uniforms.uNF.value.set(this.camera.near, this.camera.far);
  }
  // ---- getting things to the graphics chip. A shader or a shape that comes into view for the first time stops the picture for a moment, so
  // what the first scene shows is made ready behind the loading screen, and all the rest afterwards, a little in each frame (parts.js).
  // One of each kind: two things with the same material and the same make share one shader.
  kinds(list) { const had = this.had ??= new Set(), out = []; for (const o of list) { if (!o.material || !(o.isMesh || o.isPoints || o.isLine || o.isSprite)) continue; const t = `${o.isSkinnedMesh ? 's' : ''}${o.isInstancedMesh ? o.instanceColor ? 'c' : 'i' : ''}${o.receiveShadow ? 'r' : ''}${o.geometry?.morphAttributes?.position ? 'm' : ''}`; let fresh = false; for (const m of Array.isArray(o.material) ? o.material : [o.material]) { const k = m.id + t; if (!had.has(k)) { had.add(k); fresh = true; } } if (fresh) out.push(o); } return out; }
  compile(list) { const r = this.renderer, t = r.getRenderTarget(); r.setRenderTarget(this.ao.beautyRenderTarget); try { return r.compileAsync({ traverse: f => list.forEach(f), traverseVisible() { } }, this.camera, this.scene); } finally { r.setRenderTarget(t); } }
  // Everything that is in view now. tell(k): how many of its shaders are ready, 0 to 1.
  async warm(tell) { const L = []; this.scene.traverseVisible(o => L.push(o)); const K = this.kinds(L), all = []; while (K.length) { all.push(this.compile(K.splice(0, 8))); await breath(); } const ready = Promise.all(all), P = this.renderer.info.programs, look = setInterval(() => tell?.(P.length ? P.filter(p => p.isReady()).length / P.length : 0), 120); await Promise.race([ready, new Promise(f => setTimeout(f, 8000))]); clearInterval(look); }
  // Draws these things into four points nobody sees, so that their shapes and pictures are on the chip. Only they are drawn (layer 31), with the lights that burn now.
  send(list) { const r = this.renderer, S = this.scene, T = this.ao.beautyRenderTarget, cam = this.camera, lit = [], was = [], open = new Map(), old = r.getRenderTarget(), auto = r.shadowMap.autoUpdate, need = r.shadowMap.needsUpdate, mask = cam.layers.mask;
    S.traverseVisible(o => { if (o.isLight) { lit.push(o, o.layers.mask); } }); for (let i = 0; i < lit.length; i += 2) lit[i].layers.enable(31);
    for (const o of list) { was.push(o, o.layers.mask, o.frustumCulled); o.layers.set(31); o.frustumCulled = false; for (let p = o; p && p !== S; p = p.parent) if (!open.has(p)) { open.set(p, p.visible); p.visible = true; } }
    cam.layers.set(31); r.shadowMap.autoUpdate = r.shadowMap.needsUpdate = false;
    try { T.scissorTest = true; T.scissor.set(0, 0, 2, 2); r.setRenderTarget(T); r.render(S, cam); }
    finally { T.scissorTest = false; r.setRenderTarget(old); cam.layers.mask = mask; r.shadowMap.autoUpdate = auto; r.shadowMap.needsUpdate = need; for (let i = 0; i < was.length; i += 3) { was[i].layers.mask = was[i + 1]; was[i].frustumCulled = was[i + 2]; } for (const [p, v] of open) p.visible = v; for (let i = 0; i < lit.length; i += 2) lit[i].layers.mask = lit[i + 1]; } }
  // A shader that the graphics chip is still putting together makes everything wait for it, up to seconds, when it is used. So whatever needs one is left out of the
  // picture until it is ready, mostly a few frames. skip: 2 = anything (behind the loading screen), 1 = things in the world and their shadows, 0 = wait, as three.js does.
  patient() {
    const r = this.renderer, P = r.info.programs, put = P.push, draw = r.renderBufferDirect, LATER = {}; this.skip = this.missed = this.spent = this.firsts = 0; let may = false;
    P.push = p => { const get = p.getUniforms; p.getUniforms = () => { if (may && !p.isReady()) throw LATER; p.getUniforms = get; this.firsts++; return get.call(p); }; return put.call(P, p); };
    r.renderBufferDirect = (cam, scene, ...q) => { if (!this.skip) return draw(cam, scene, ...q); if (this.spent > 90 && this.skip === 2) { this.missed++; return; } /* enough new shaders in one go: the rest in the next */ const n = P.length, first = this.firsts, t = performance.now(); may = this.skip === 2 || scene === null || !!cam.isPerspectiveCamera; try { draw(cam, scene, ...q); } catch (e) { if (e !== LATER) throw e; this.missed++; } finally { may = false; if (P.length !== n || this.firsts !== first) this.spent += performance.now() - t; } };
  }
  // All shaders asked for so far are there, or the time is up.
  async linked(tell, most = 12000) { const P = this.renderer.info.programs, t0 = performance.now(); for (let n; (n = P.filter(p => !p.isReady()).length) && performance.now() - t0 < most;) { tell?.(1 - n / P.length); await new Promise(f => setTimeout(f, 30)); } }
  // Times a few whole frames behind the loading screen, at two sizes, and works out how many pixels this device draws in time. So the first street already
  // has the right sharpness, instead of starting wrong and being corrected in view.
  async probe() {
    const r = this.renderer, L = this.L, gl = r.getContext(), b = new Uint8Array(4), run = async (px, n) => { this.px = px; this.resize(); let best = 1e9; for (let i = 0; i < n; i++) { await new Promise(f => setTimeout(f)); const t = performance.now(); this.render(); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, b); if (i) best = Math.min(best, performance.now() - t); } return best; };
    const a = L.min, z = L.px, ta = await run(a, 3); if (ta > 120) { this.px = a; this.resize(); return this.probed = { ta }; } const tz = await run(z, 3), k = Math.max(.1, (tz - ta) / (z - a)), fit = (ms) => a + (ms - ta) / k;
    this.px = Math.min(L.max, L.px * 1.3, Math.max(fit(13), Math.min(L.good, fit(27)), L.min)); this.resize(); return this.probed = { ta, tz, px: this.px };
  }
  // Where the sun stands. The sky picture turns with it, so the painted sun and the light agree.
  aim(d) { this.sunDir.set(...d).normalize(); const r = Math.atan2(this.sunDir.z, this.sunDir.x) - (.60 * Math.PI * 2 - Math.PI); this.rots = [r, r]; this.skyU?.r.value.set(r, r); }
  setMood(name, dur = 0) { this.aim(SUNS[name] || SUN0); this.moodFrom = { ...this.mood }; this.moodTo = MOODS[name]; this.moodDur = dur; this.moodT = dur ? 0 : 1; if (!dur) this.mood = { ...MOODS[name] }; this.applyMood(); }
  // Less glare round the sun, for scenes where a face stands against it. 1 is the full glare.
  setSoft(k) { if (this.soft !== k) { this.soft = k; this.applyMood(); } }
  applyMood() {
    const m = this.mood, S = this.skyU; if (!S) return;
    S.k.value = m.sky; S.i.value = m.skyI; S.uStorm.value = m.storm;
    const i = m.sky > .5 ? 1 : 0, dip = 1 - .5 * (1 - Math.abs(m.sky - .5) * 2);
    this.scene.environment = this.envs[i]; this.scene.environmentRotation.y = -this.rots[i]; this.scene.environmentIntensity = m.env * dip;
    this.sun.color.setRGB(...m.sun); this.sun.intensity = m.sunI; this.renderer.toneMappingExposure = m.exp;
    const u = this.atmo.uniforms; u.uFogCol.value.setRGB(...m.fog); u.uSunCol.value.setRGB(...m.fogSun).multiplyScalar(this.soft); u.uDensity.value = m.density; u.uShaft.value = m.shaft * this.soft; if (this.bloom) this.bloom.strength = .30 * (1 - (1 - this.soft * this.soft) * Math.min(1, Math.max(0, (m.sunI - 1) / 2)));
    const g = this.grade.uniforms; g.uLift.value.set(...m.lift); g.uGain.value.set(...m.gain); g.uSat.value = m.sat; g.uNight.value = m.night || 0;
  }
  update(dt, focus) {
    this.time += dt;
    if (this.moodT < 1) { this.moodT = Math.min(1, this.moodT + dt / this.moodDur); const t = this.moodT; this.mood = mixMood(this.moodFrom, this.moodTo, t * t * (3 - 2 * t)); this.applyMood(); }
    this.flash = Math.max(0, this.flash - dt * 3.2); this.lightning.intensity = this.flash * this.flash * 7;
    if (this.ripple > 0) this.ripple = this.ripple >= 1 ? 0 : Math.min(1, this.ripple + dt * .8);
    // Snap the shadow frustum to texels so shadows do not swim as the player walks.
    const q = 48 / this.sun.shadow.mapSize.x * 8, f = this.sun.target.position; f.set(Math.round(focus.x / q) * q, 0, Math.round(focus.z / q) * q);
    this.sun.position.copy(this.sunDir).multiplyScalar(70).add(f);
    this.blur = lerp(this.blur, this.qi === 2 ? 0 : this.blurTo, 1 - Math.exp(-7 * dt)); if (this.blur < .003) this.blur = 0; this.dash = Math.max(0, this.dash - dt * 2.4);
    this.ap = lerp(this.ap, this.qi === 2 ? 0 : this.apTo, 1 - Math.exp(-5 * dt)); this.focus = this.cut ? this.focusTo : lerp(this.focus, this.focusTo, 1 - Math.exp(-6 * dt)); this.cut = false;
    this.fps = lerp(this.fps, 1 / Math.max(dt, .001), .04);
  }
  // At night a soft warm light rides beside the lens, as a film crew would hold one, so a face is always skin and never a silhouette.
  light(dt, subject) { const c = this.camera, n = this.mood.night || 0, f = this.fill, d = Math.min(3, c.position.distanceTo(subject)); f.position.set(-1.1, .75, -Math.max(0, d - 1.7)).applyMatrix4(c.matrixWorld); f.intensity = n * (this.fillK ?? 1) * 5.2; this.lamps.update(dt, this.fo.copy(subject)); }
  // Called by whoever draws first in a frame: the mirror or the picture itself.
  place() { if (this.placed) return; settle(this.scene); this.placed = true; }
  render() {
    this.place(); this.placed = false;
    const c = this.camera; c.updateMatrixWorld();
    if (this.shake > 0) { const s = this.shake * .02, t = this.time * 31; c.rotateX(Math.sin(t * 1.3) * s * .5); c.rotateY(Math.sin(t) * s * .5); c.updateMatrixWorld(); }
    const u = this.atmo.uniforms; u.tDepth.value = this.ao.beautyRenderTarget.depthTexture;
    u.uInv.value.copy(c.projectionMatrixInverse).premultiply(c.matrixWorld); u.uCam.value.setFromMatrixPosition(c.matrixWorld); u.uSun.value.copy(this.sunDir); u.uTime.value = this.time;
    const s = this.sunDir.clone().multiplyScalar(400).add(u.uCam.value).applyMatrix4(c.matrixWorldInverse); const vis = s.z < 0 ? 1 : 0; s.applyMatrix4(c.projectionMatrix);
    u.uSunScreen.value.set(s.x * .5 + .5, s.y * .5 + .5, vis * Math.max(0, 1.5 - Math.max(Math.abs(s.x), Math.abs(s.y))));
    { const D = this.dof, v = D.uniforms; D.enabled = this.ap > .02; v.tDepth.value = u.tDepth.value; v.uNF.value.set(c.near, c.far); v.uFocus.value = this.focus; v.uAp.value = this.ap; }
    { const S = this.sun.shadow, t = S.map?.depthTexture, m = this.mood; u.tSm.value = t || null; u.uSm.value.copy(S.matrix); u.uBeam.value.set(t ? .014 * (1 - .8 * (m.rain || 0)) * (1 - .6 * (m.night || 0)) * (this.beam ?? 1) : 0, this.L.beam || 8); }
    this.skyU.uTime.value = this.time; const g = this.grade.uniforms; g.uTime.value = this.time % 10; g.uFade.value = this.fade; g.uSat.value = this.mood.sat + .10 * (this.gaze || 0); g.uVig.value = .34 + .22 * (this.gaze || 0); // looking at a board, print colours come up and the edges fall away
    g.uFlash.value = this.flash * .12; g.uRipple.value = this.ripple;
    { const L = u.uLc.value, P = u.uLp.value, k = m0(this.mood); for (let i = 0; i < 4; i++) { const s = this.lamps.slots[i]; if (!s || !s.src || s.src === this.fill || s.src.quiet || s.l.intensity < .05) { L[i].set(0, 0, 0); continue; } P[i].copy(s.l.position); L[i].set(s.l.color.r, s.l.color.g, s.l.color.b).multiplyScalar(Math.min(40, s.l.intensity) * k); } }
    { const far = c.far, near = c.near, d = Math.max(.3, this.keep), jump = this.eyeWas.distanceToSquared(u.uCam.value) > 9; this.vp.multiplyMatrices(c.projectionMatrix, c.matrixWorldInverse); g.tDepth.value = u.tDepth.value; g.uInv.value.copy(u.uInv.value); g.uPrev.value.copy(jump ? this.vp : this.was); g.uBlur.value = this.blur; g.uDash.value = this.qi === 2 ? 0 : this.dash; g.uKeep.value = far * (d - near) / (d * (far - near)); this.was.copy(this.vp); this.eyeWas.copy(u.uCam.value); }
    this.renderer.info.reset(); const was = this.skip; if (!was && this.going) this.skip = 1; try { this.composer.render(); } finally { this.skip = was; }
  }
}
