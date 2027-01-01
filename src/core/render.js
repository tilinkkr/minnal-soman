import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { HDRLoader } from 'three/addons/loaders/HDRLoader.js';
import { N8AOPass } from 'n8ao';
import { lerp } from './util.js'; import { tier, detect } from './tier.js'; import { Lamps, VLight } from './lamps.js'; import { thin } from './passes.js';

// Shadows sharpen where they touch and soften with distance. The map can only answer "is it dark at this depth?", so ask twice, 1.5 m nearer the sun:
// if it is still dark there, the thing casting the shadow is far away, and the filter opens up.
{ const C = THREE.ShaderChunk, a = 'vec2 radius = shadowRadius * texelSize;'; if (C.shadowmap_pars_fragment.includes(a)) C.shadowmap_pars_fragment = C.shadowmap_pars_fragment.replace(a, `vec2 radius = shadowRadius * texelSize;
				if ( shadowRadius > 2.0 ) { float zz = shadowCoord.z - .0095; float nearer = texture( shadowMap, vec3( shadowCoord.xy + texelSize * vec2( 5., 3. ), zz ) ) + texture( shadowMap, vec3( shadowCoord.xy - texelSize * vec2( 3., 5. ), zz ) ); radius *= mix( 2.7, .75, nearer * .5 ); }`); }
const vs = `varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }`;

// Ray-marched height fog with a drifting noise field, lit by the sun's phase function, plus
// screen-space light shafts taken from the depth buffer (sky = light, geometry = occluder).
const Atmosphere = {
  uniforms: {
    tDiffuse: { value: null }, tDepth: { value: null }, uInv: { value: new THREE.Matrix4() }, uCam: { value: new THREE.Vector3() },
    uSun: { value: new THREE.Vector3(0, 1, 0) }, uSunScreen: { value: new THREE.Vector3() }, uSunCol: { value: new THREE.Color() }, uFogCol: { value: new THREE.Color() },
    uDensity: { value: .02 }, uFalloff: { value: .16 }, uShaft: { value: 1 }, uTime: { value: 0 }, uSteps: { value: 10 }, uLp: { value: [0, 1, 2, 3].map(() => new THREE.Vector3()) }, uLc: { value: [0, 1, 2, 3].map(() => new THREE.Vector3()) },
  },
  vertexShader: vs,
  fragmentShader: `
  uniform sampler2D tDiffuse,tDepth; uniform mat4 uInv; uniform vec3 uCam,uSun,uSunScreen,uSunCol,uFogCol; uniform float uDensity,uFalloff,uShaft,uTime,uSteps; uniform vec3 uLp[4],uLc[4]; varying vec2 vUv;
  float h31(vec3 p){ p=fract(p*.1031); p+=dot(p,p.zyx+31.32); return fract((p.x+p.y)*p.z); }
  float n3(vec3 p){ vec3 i=floor(p),f=fract(p); f=f*f*(3.-2.*f);
    return mix(mix(mix(h31(i),h31(i+vec3(1,0,0)),f.x),mix(h31(i+vec3(0,1,0)),h31(i+vec3(1,1,0)),f.x),f.y),
               mix(mix(h31(i+vec3(0,0,1)),h31(i+vec3(1,0,1)),f.x),mix(h31(i+vec3(0,1,1)),h31(i+vec3(1,1,1)),f.x),f.y),f.z); }
  float ign(vec2 p){ return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715)))); }
  void main(){
    vec4 src=texture2D(tDiffuse,vUv); float d=texture2D(tDepth,vUv).r;
    vec4 w=uInv*vec4(vUv*2.-1.,d*2.-1.,1.); vec3 wp=w.xyz/w.w; vec3 ray=wp-uCam; float len=min(length(ray),170.); vec3 dir=normalize(ray+1e-5);
    float jit=ign(gl_FragCoord.xy); float st=len/uSteps; float od=0.;
    for(int i=0;i<16;i++){ if(float(i)>=uSteps) break; vec3 p=uCam+dir*st*(float(i)+jit);
      float n=n3(p*vec3(.09,.22,.09)+vec3(uTime*.12,0.,uTime*.07)); od+=st*uDensity*exp(-max(p.y,-1.)*uFalloff)*(.35+1.3*n); }
    float T=exp(-od); float c=clamp(dot(dir,uSun),0.,1.); float ph=c*c*c*c; ph=.25*c*c+ph*ph*1.4;
    if(d>=.99999) T=mix(1.,T,.45);
    vec3 col=src.rgb*T+(uFogCol+uSunCol*ph)*(1.-T);
    // Lamps, forge and lightning light the air around them: the exact integral of a point light along the ray, so no extra steps.
    for(int i=0;i<4;i++){ if(uLc[i].r+uLc[i].g+uLc[i].b<=0.) continue; vec3 q=uCam-uLp[i]; float b=dot(dir,q), s=inversesqrt(max(dot(q,q)-b*b,.03)); col+=uLc[i]*s*(atan((len+b)*s)-atan(b*s))*(.75+.5*n3((uCam-dir*b)*.8+uTime*.3)); }
    if(uSunScreen.z>0. && uShaft>0.){ vec2 dl=(uSunScreen.xy-vUv)/20.; vec2 q=vUv+dl*jit; float s=0.,dec=1.;
      for(int i=0;i<20;i++){ s+=step(.99999,texture2D(tDepth,clamp(q,.001,.999)).r)*dec; dec*=.95; q+=dl; }
      float r=length((uSunScreen.xy-vUv)*vec2(1.6,1.)); col+=uSunCol*s*.0125*uShaft*uSunScreen.z*exp(-r*2.1); }
    gl_FragColor=vec4(max(col,vec3(0.)),1.);
  }` };

const Grade = {
  uniforms: { tDiffuse: { value: null }, uLift: { value: new THREE.Vector3() }, uGain: { value: new THREE.Vector3(1, 1, 1) }, uSat: { value: 1.08 }, uVig: { value: .34 }, uTime: { value: 0 }, uFade: { value: 1 }, uFlash: { value: 0 }, uRipple: { value: 0 }, uNight: { value: 0 }, uPx: { value: new THREE.Vector2() }, tDepth: { value: null }, uInv: { value: new THREE.Matrix4() }, uPrev: { value: new THREE.Matrix4() }, uBlur: { value: 0 }, uKeep: { value: .9 }, uDash: { value: 0 } },
  vertexShader: vs,
  fragmentShader: `uniform sampler2D tDiffuse; uniform vec3 uLift,uGain; uniform float uSat,uVig,uTime,uFade,uFlash,uRipple,uNight; uniform vec2 uPx; uniform sampler2D tDepth; uniform mat4 uInv,uPrev; uniform float uBlur,uKeep,uDash; varying vec2 vUv;
  void main(){ vec2 c=vUv-.5; float r=length(c*vec2(uPx.x/uPx.y,1.)); vec2 uv=vUv;
    if(uRipple>0.){ float w=exp(-pow(max(0.,abs(r-uRipple*1.3))*9.,2.)); uv-=c*w*.12*(1.-uRipple); }
    vec3 col=texture2D(tDiffuse,uv).rgb; 
    // Motion blur: where was this point one frame ago? Smear along that line. Anything nearer than uKeep (the hero, his foe) stays sharp.
    if(uBlur>.002||uDash>.002){ float d=texture2D(tDepth,uv).r; vec4 w=uInv*vec4(uv*2.-1.,d*2.-1.,1.); w/=w.w; vec4 q=uPrev*w; vec2 v=(uv-(q.xy/q.w*.5+.5))*uBlur+c*uDash*.11*smoothstep(.10,.55,r); v*=smoothstep(uKeep,mix(uKeep,1.,.45),d); float L=length(v); if(L>.0006){ v*=min(1.,.055/L); float j=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715)))); vec3 s=col; float n=1.; for(int i=0;i<6;i++){ vec2 u=uv+v*((float(i)+j)/6.-.5); float k=step(uKeep,texture2D(tDepth,u).r); s+=texture2D(tDiffuse,u).rgb*k; n+=k; } col=s/n; } }
    vec3 bl=(texture2D(tDiffuse,uv+vec2(uPx.x,0.)*0.+vec2(1./uPx.x,0.)).rgb+texture2D(tDiffuse,uv-vec2(1./uPx.x,0.)).rgb+texture2D(tDiffuse,uv+vec2(0.,1./uPx.y)).rgb+texture2D(tDiffuse,uv-vec2(0.,1./uPx.y)).rgb)*.25;
    col+=(col-bl)*.28; col=max(col,0.);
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
MOODS.night = { ...MOODS.storm, skyI: .026, env: .14, sun: [.40, .58, 1.0], sunI: .62, lift: [-.008, .003, .018], gain: [1.05, 1.0, .97], sat: 1.12, fog: [.022, .030, .046], fogSun: [.03, .05, .08], density: .010, exp: 1.4, wind: .9, rain: 0, wet: .55, storm: .35, night: 1 };
MOODS.monsoon = { ...MOODS.storm, skyI: .022, env: .13, sun: [.36, .54, 1.0], sunI: .55, fog: [.012, .019, .030], fogSun: [.02, .03, .05], density: .013, exp: 1.35, lift: [-.010, .003, .020], gain: [1.05, 1.0, .97], sat: 1.12, wind: 1.7, night: 1, storm: .75 };
MOODS.dawn = { ...MOODS.golden, sky: .4, skyI: .36, env: .5, sun: [1.0, .66, .46], sunI: 2.6, density: .009, exp: 1.3, wet: .8, night: .15 };
for (const k in MOODS) MOODS[k].night ??= k === 'storm' ? .7 : 0;
const mixMood = (a, b, t) => { const o = {}; for (const k in a) o[k] = Array.isArray(a[k]) ? a[k].map((v, i) => lerp(v, b[k][i], t)) : lerp(a[k], b[k], t); return o; };

// On weak devices the scene is drawn straight into the buffer the later passes read; the ambient occlusion pass is skipped altogether.
class Plain { constructor(R) { this.R = R; this.enabled = false; this.needsSwap = false; this.clear = false; this.renderToScreen = false; } setSize() { } dispose() { } render(r) { const old = r.autoClear; r.autoClear = true; r.setRenderTarget(this.R.ao.beautyRenderTarget); r.render(this.R.scene, this.R.camera); r.autoClear = old; } }
const m0 = m => .16 * Math.min(.018, m.density + .003 * (m.night || 0));
export class Render {
  constructor(canvas, opt = {}) {
    const r = this.renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
    r.toneMapping = THREE.AgXToneMapping; r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFShadowMap; r.info.autoReset = false;
    if (r.shadowMap.render) { const S = r.shadowMap, draw = S.render; S.render = (...q) => S.needsUpdate || S.autoUpdate ? thin(() => draw.apply(S, q)) : draw.apply(S, q); }
    this.tier = detect(r.getContext(), opt.quality ?? -1); this.scene = new THREE.Scene(); this.camera = new THREE.PerspectiveCamera(42, 1, .08, 900);
    this.camera.layers.enable(1); // layer 1: detail the puddle reflections skip
    this.time = 0; this.flash = 0; this.fade = 1; this.ripple = 0; this.quality = 1; this.shake = 0; this.blur = this.blurTo = this.dash = 0; this.keep = 5; this.vp = new THREE.Matrix4(); this.was = new THREE.Matrix4(); this.eyeWas = new THREE.Vector3();
    this.mood = { ...MOODS.golden }; this.moodFrom = this.moodTo = MOODS.golden; this.moodT = 1; this.moodDur = 1;
    const s = this.sun = new THREE.DirectionalLight(0xffffff, 4); s.castShadow = true; s.shadow.mapSize.set(2048, 2048); s.shadow.bias = -.0004; s.shadow.normalBias = .035; s.shadow.radius = 3;
    Object.assign(s.shadow.camera, { left: -24, right: 24, top: 24, bottom: -24, near: 1, far: 160 }); s.shadow.camera.layers.enable(1);
    this.scene.add(s, s.target); this.sunDir = new THREE.Vector3(-.62, .36, -.70).normalize();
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
    this.sky.frustumCulled = false; this.sky.renderOrder = -10; this.scene.add(this.sky);

    this.composer = new EffectComposer(this.renderer, new THREE.WebGLRenderTarget(2, 2, { type: THREE.HalfFloatType }));
    this.ao = new N8AOPass(this.scene, this.camera, 2, 2);
    Object.assign(this.ao.configuration, { aoRadius: 1.1, distanceFalloff: 1, intensity: 2.6, halfRes: true, gammaCorrection: false, transparencyAware: false });
    this.ao.setQualityMode('Low'); this.composer.addPass(this.ao); this.composer.addPass(this.plain = new Plain(this));
    this.atmo = new ShaderPass(Atmosphere); this.composer.addPass(this.atmo);
    this.bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), .30, .5, 1.7); this.composer.addPass(this.bloom);
    // The sun mirrored in water is hundreds of times brighter than a lamp; unclamped it would flood the frame.
    { const m = this.bloom.materialHighPassFilter; m.fragmentShader = m.fragmentShader.replace('gl_FragColor =', 'texel.rgb *= min(1., 5. / max(1e-4, max(texel.r, max(texel.g, texel.b)))); gl_FragColor ='); m.needsUpdate = true; }
    this.composer.addPass(new OutputPass());
    this.grade = new ShaderPass(Grade); this.composer.addPass(this.grade);
    addEventListener('resize', () => this.resize()); this.resize(); this.applyMood();
  }
  // 0 high, 1 medium, 2 low. Everything that costs time scales here; what the player must read (faces, telegraphs, signs) never does.
  setTier(i) {
    this.qi = i; this.quality = [1, .8, .66][i]; const low = i === 2, s = this.sun.shadow; s.mapSize.setScalar([2048, 1536, 1024][i]); s.map?.dispose(); s.map = null;
    this.ao.enabled = !low; this.plain.enabled = low; this.atmo.textureID = low ? '_' : 'tDiffuse'; if (low) this.atmo.uniforms.tDiffuse.value = this.ao.beautyRenderTarget.texture; Object.assign(this.ao.configuration, { aoSamples: [8, 6, 4][i], denoiseSamples: [4, 3, 2][i], denoiseIterations: 1 });
    this.sun.shadow.radius = [3, 2.6, 1.6][i]; this.atmo.uniforms.uSteps.value = [10, 6, 3][i]; this.lamps.resize([4, 3, 2][i]); this.gloss(!low); this.resize();
  }
  // Lacquer and cloth sheen are extra light loops in the shader. Weak devices drop them, and get the value back if the setting is raised.
  gloss(on) { const seen = new Set(); this.scene.traverse(o => { for (const m of o.material ? Array.isArray(o.material) ? o.material : [o.material] : []) { if (!m.isMeshPhysicalMaterial || seen.has(m)) continue; seen.add(m); const k = m.userData.gloss ??= [m.clearcoat, m.sheen, m.transmission, m.iridescence]; [m.clearcoat, m.sheen, m.transmission, m.iridescence] = on ? k : [0, 0, 0, 0]; m.needsUpdate = true; } }); }
  resize() {
    const w = Math.max(2, innerWidth), h = Math.max(2, innerHeight), dpr = Math.min(devicePixelRatio, 1.5) * this.quality;
    this.renderer.setPixelRatio(dpr); this.renderer.setSize(w, h, false); this.composer.setPixelRatio(dpr); this.composer.setSize(w, h); if (this.plain.enabled) this.atmo.uniforms.tDiffuse.value = this.ao.beautyRenderTarget.texture;
    this.camera.aspect = w / h; this.camera.updateProjectionMatrix(); this.grade.uniforms.uPx.value.set(w * dpr, h * dpr);
  }
  // Everything the story will need goes to the graphics chip while the loading screen is up. Otherwise each new street, face or shader stops
  // the picture for a moment the first time it comes into view, which is mostly while running.
  async warm() {
    const r = this.renderer, S = this.scene, was = []; const into = on => r.setRenderTarget(on ? this.ao.beautyRenderTarget : null);
    into(true); const ready = r.compileAsync(S, this.camera); into(false); await Promise.race([ready, new Promise(f => setTimeout(f, 8000))]);
    S.traverse(o => { if (o.isLight) return; was.push(o, o.visible, o.frustumCulled); o.visible = true; o.frustumCulled = false; }); const c = this.camera.layers.mask, k = r.info.render.frame; this.camera.layers.enableAll();
    try { r.shadowMap.needsUpdate = true; into(true); r.setScissorTest(true); r.setScissor(0, 0, 2, 2); this.ao.beautyRenderTarget.scissorTest = true; this.ao.beautyRenderTarget.scissor.set(0, 0, 2, 2); into(true); r.render(S, this.camera); }
    finally { this.ao.beautyRenderTarget.scissorTest = false; r.setScissorTest(false); into(false); this.camera.layers.mask = c; for (let i = 0; i < was.length; i += 3) { was[i].visible = was[i + 1]; was[i].frustumCulled = was[i + 2]; } }
  }
  setMood(name, dur = 0) { this.moodFrom = { ...this.mood }; this.moodTo = MOODS[name]; this.moodDur = dur; this.moodT = dur ? 0 : 1; if (!dur) this.mood = { ...MOODS[name] }; this.applyMood(); }
  applyMood() {
    const m = this.mood, S = this.skyU; if (!S) return;
    S.k.value = m.sky; S.i.value = m.skyI; S.uStorm.value = m.storm;
    const i = m.sky > .5 ? 1 : 0, dip = 1 - .5 * (1 - Math.abs(m.sky - .5) * 2);
    this.scene.environment = this.envs[i]; this.scene.environmentRotation.y = -this.rots[i]; this.scene.environmentIntensity = m.env * dip;
    this.sun.color.setRGB(...m.sun); this.sun.intensity = m.sunI; this.renderer.toneMappingExposure = m.exp;
    const u = this.atmo.uniforms; u.uFogCol.value.setRGB(...m.fog); u.uSunCol.value.setRGB(...m.fogSun); u.uDensity.value = m.density; u.uShaft.value = m.shaft;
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
    this.fps = lerp(this.fps, 1 / Math.max(dt, .001), .04);
  }
  // At night a soft warm light rides beside the lens, as a film crew would hold one, so a face is always skin and never a silhouette.
  light(dt, subject) { const c = this.camera, n = this.mood.night || 0, f = this.fill, d = Math.min(3, c.position.distanceTo(subject)); f.position.set(-1.1, .75, -Math.max(0, d - 1.7)).applyMatrix4(c.matrixWorld); f.intensity = n * (this.fillK ?? 1) * 5.2; this.lamps.update(dt, this.fo.copy(subject)); }
  render() {
    const c = this.camera; c.updateMatrixWorld();
    if (this.shake > 0) { const s = this.shake * .02, t = this.time * 31; c.rotateX(Math.sin(t * 1.3) * s * .5); c.rotateY(Math.sin(t) * s * .5); c.updateMatrixWorld(); }
    const u = this.atmo.uniforms; u.tDepth.value = this.ao.beautyRenderTarget.depthTexture;
    u.uInv.value.copy(c.projectionMatrixInverse).premultiply(c.matrixWorld); u.uCam.value.setFromMatrixPosition(c.matrixWorld); u.uSun.value.copy(this.sunDir); u.uTime.value = this.time;
    const s = this.sunDir.clone().multiplyScalar(400).add(u.uCam.value).applyMatrix4(c.matrixWorldInverse); const vis = s.z < 0 ? 1 : 0; s.applyMatrix4(c.projectionMatrix);
    u.uSunScreen.value.set(s.x * .5 + .5, s.y * .5 + .5, vis * Math.max(0, 1.5 - Math.max(Math.abs(s.x), Math.abs(s.y))));
    this.skyU.uTime.value = this.time; const g = this.grade.uniforms; g.uTime.value = this.time % 10; g.uFade.value = this.fade; g.uFlash.value = this.flash * .12; g.uRipple.value = this.ripple;
    { const L = u.uLc.value, P = u.uLp.value, k = m0(this.mood); for (let i = 0; i < 4; i++) { const s = this.lamps.slots[i]; if (!s || !s.src || s.src === this.fill || s.src.quiet || s.l.intensity < .05) { L[i].set(0, 0, 0); continue; } P[i].copy(s.l.position); L[i].set(s.l.color.r, s.l.color.g, s.l.color.b).multiplyScalar(Math.min(40, s.l.intensity) * k); } }
    { const far = c.far, near = c.near, d = Math.max(.3, this.keep), jump = this.eyeWas.distanceToSquared(u.uCam.value) > 9; this.vp.multiplyMatrices(c.projectionMatrix, c.matrixWorldInverse); g.tDepth.value = u.tDepth.value; g.uInv.value.copy(u.uInv.value); g.uPrev.value.copy(jump ? this.vp : this.was); g.uBlur.value = this.blur; g.uDash.value = this.qi === 2 ? 0 : this.dash; g.uKeep.value = far * (d - near) / (d * (far - near)); this.was.copy(this.vp); this.eyeWas.copy(u.uCam.value); }
    this.renderer.info.reset(); this.composer.render();
  }
}
