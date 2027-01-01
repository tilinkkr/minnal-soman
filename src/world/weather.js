import * as THREE from 'three';
import { rng } from '../core/util.js';

// GPU particles. The CPU only advances one clock per system, so freezing time is just "stop the clock".
export class Weather {
  constructor(scene) {
    const R = rng(3), N = 7000, g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-.5, 0, 0, .5, 0, 0, .5, 1, 0, -.5, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]); g.instanceCount = N;
    const s = new Float32Array(N * 4); for (let i = 0; i < s.length; i++) s[i] = R(); g.setAttribute('seed', new THREE.InstancedBufferAttribute(s, 4));
    this.u = { uT: { value: 0 }, uC: { value: new THREE.Vector3() }, uA: { value: 0 }, uW: { value: 0 }, uStill: { value: 0 }, uCol: { value: new THREE.Color(.55, .68, .74) }, uHero: { value: new THREE.Vector3() }, uPush: { value: 0 }, uBox: { value: new THREE.Vector4(10.4, 25.8, 14.2, 25.8) }, uHole: { value: new THREE.Vector4(15.5, 18.9, 18.3, 21.7) } }; // uBox: Soman's roof keeps the rain out, uHole: except over the courtyard
    this.rain = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: this.u, side: THREE.DoubleSide,
      vertexShader: `attribute vec4 seed; uniform float uT,uW,uStill,uPush; uniform vec3 uC,uHero; uniform vec4 uBox,uHole; varying vec2 vU; varying float vF; 
      void main(){ vec3 B=vec3(26.,14.,26.); float sp=11.+seed.w*5.; vec3 vel=vec3(uW*2.2,-sp,uW*1.1); vec3 p=vec3(seed.x*B.x,seed.y*B.y,seed.z*B.z)+vel*uT; p.xz=mod(p.xz-uC.xz+B.xz*.5,B.xz)-B.xz*.5+uC.xz; p.y=mod(p.y,B.y);
        vec3 away=p-(uHero+vec3(0.,1.2,0.)); float ad=length(away); p+=normalize(away+1e-4)*uPush*smoothstep(3.6,.4,ad)*2.0;
        vec3 dir=normalize(mix(vel,vec3(0.,-1.,0.),uStill)); vec3 view=normalize(cameraPosition-p); vec3 side=normalize(cross(dir,view)); float L=mix(.62,.050,uStill)*(.7+seed.w*.6), W=mix(.007,.034,uStill);
        vec3 w=p-dir*L*position.y+side*W*position.x; vU=vec2(position.x+.5,position.y); vF=smoothstep(.5,1.6,length(cameraPosition-p)); if(p.y<5.9&&p.x>uBox.x&&p.x<uBox.y&&p.z>uBox.z&&p.z<uBox.w&&!(p.x>uHole.x&&p.x<uHole.y&&p.z>uHole.z&&p.z<uHole.w)) vF=0.; gl_Position=projectionMatrix*viewMatrix*vec4(w,1.); }`,
      fragmentShader: `uniform float uA,uStill; uniform vec3 uCol; varying vec2 vU; varying float vF; void main(){ float x=abs(vU.x-.5)*2.; float dl=length((vU-.5)*2.); float a=mix((1.-x*x)*.30*smoothstep(0.,.3,vU.y),smoothstep(1.,.72,dl)*(.35+.6*dl*dl),uStill); vec3 c=mix(uCol,uCol*.5+vec3(.75,1.1,1.05)*pow(max(0.,1.-length(vU-vec2(.36,.62))*2.4),3.)*3.,uStill); gl_FragColor=vec4(c,a*uA*vF); }` }));
    this.rain.frustumCulled = false; this.rain.visible = false; this.rain.renderOrder = 5; scene.add(this.rain);

    const n2 = 420, lg = new THREE.InstancedBufferGeometry(); lg.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, -.5, .28, .06, 0, 0, 0, .5, -.28, .06, 0], 3)); lg.setIndex([0, 1, 2, 0, 2, 3]); lg.instanceCount = n2; const s2 = new Float32Array(n2 * 4); for (let i = 0; i < s2.length; i++) s2[i] = R(); lg.setAttribute('seed', new THREE.InstancedBufferAttribute(s2, 4));
    this.lu = { uT: { value: 0 }, uC: this.u.uC, uW: { value: .5 }, uVortex: { value: 0 }, uHero: this.u.uHero, uPush: this.u.uPush, uL: { value: new THREE.Color(1, 1, 1) }, uAmt: { value: .12 } };
    this.leaves = new THREE.Mesh(lg, new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: this.lu,
      vertexShader: `attribute vec4 seed; uniform float uT,uW,uVortex,uAmt,uPush; uniform vec3 uC,uHero; varying vec3 vC; mat3 ry(float a){float c=cos(a),s=sin(a);return mat3(c,0,-s,0,1,0,s,0,c);} mat3 rx(float a){float c=cos(a),s=sin(a);return mat3(1,0,0,0,c,s,0,-s,c);}
      void main(){ vec3 B=vec3(28.,8.,28.); vec3 p=seed.xyz*B+vec3(uT*2.4,-uT*.55,uT*1.2)*(.6+seed.w); p.xz=mod(p.xz-uC.xz+14.,28.)-14.+uC.xz; p.y=mod(p.y,B.y); p.x+=sin(uT*2.+seed.w*40.)*.3; p.y+=sin(uT*1.6+seed.x*40.)*.25;
        float a=seed.x*6.283+uT*(1.5+seed.w*1.6), r=1.5+seed.y*3.2+seed.z*1.2; vec3 v=uHero+vec3(cos(a)*r,.3+seed.z*5.+sin(uT+seed.w*9.)*.3,sin(a)*r); p=mix(p,v,uVortex);
        vec3 q=ry(seed.w*30.+uT*3.*(.4+seed.x))*rx(seed.y*20.+uT*4.*(.4+seed.z))*position*(.09+.09*seed.w)*step(seed.w,max(uAmt,uVortex))*smoothstep(.9,2.2,distance(p,cameraPosition)); vC=mix(vec3(.10,.15,.03),vec3(.34,.19,.05),step(.5,seed.x)); gl_Position=projectionMatrix*viewMatrix*vec4(p+q,1.); }`,
      fragmentShader: `uniform vec3 uL; varying vec3 vC; void main(){ gl_FragColor=vec4(vC*uL,1.); }` })); this.leaves.frustumCulled = false; this.leaves.layers.set(1); scene.add(this.leaves);

    // The vortex: nested ribbons of torn cloud, additive rim light only at the core.
    this.vu = { uT: { value: 0 }, uA: { value: 0 }, uGlow: { value: 0 } }; const vg = new THREE.CylinderGeometry(1, 1, 1, 64, 40, true).translate(0, .5, 0); this.vortex = new THREE.Group();
    for (let i = 0; i < 3; i++) { const m = new THREE.Mesh(vg, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { ...this.vu, uI: { value: i } },
      vertexShader: `uniform float uT,uI; varying vec2 vU; varying float vR; void main(){ vU=uv; float y=position.y; float r=(2.2+pow(y,1.7)*21.+uI*.9)*(1.+.12*sin(uT*2.+y*14.+uI*2.)); vec3 p=vec3(position.x*r,y*46.,position.z*r); p.x+=sin(y*4.+uT*.8)*3.*y; p.z+=cos(y*3.3+uT*.6)*2.6*y; vec4 mv=modelViewMatrix*vec4(p,1.); vec3 n=normalize(normalMatrix*vec3(position.x,0.,position.z)); vR=abs(dot(n,normalize(-mv.xyz))); gl_Position=projectionMatrix*mv; }`,
      fragmentShader: `uniform float uT,uA,uI,uGlow; varying vec2 vU; varying float vR; float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5);} float n(vec2 p,float w){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
        #define H(a) h(vec2(mod((a).x,w),(a).y))
        return mix(mix(H(i),H(i+vec2(1,0)),f.x),mix(H(i+vec2(0,1)),H(i+vec2(1,1)),f.x),f.y);} 
        void main(){ float tw=vU.x+vU.y*1.6-uT*(.32+uI*.07); float f=n(vec2(tw*12.,vU.y*9.+uI*5.),12.)*.55+n(vec2(tw*30.,vU.y*26.),30.)*.45; float a=smoothstep(.26,.62,f)*smoothstep(.02,.35,vR)*smoothstep(1.,.72,vU.y)*smoothstep(0.,.04,vU.y); vec3 c=mix(vec3(.010,.016,.020),vec3(.085,.110,.118),f*f)+vec3(.25,1.,.8)*uGlow*exp(-vU.y*12.)*.22; gl_FragColor=vec4(c,a*uA*.92); }` })); m.frustumCulled = false; m.renderOrder = 3 + i; this.vortex.add(m); }
    this.vortex.visible = false; scene.add(this.vortex); this.clock = 0; this.push = 0;
  }
  update(dt, m, cam, freeze, hero) {
    const k = dt * (1 - freeze); this.clock += k; this.u.uT.value += k; this.lu.uT.value += k * (.4 + m.wind * .8); this.vu.uT.value += k; this.u.uC.value.copy(cam); this.u.uW.value = m.wind; this.u.uA.value = m.rain; this.u.uStill.value = freeze; this.rain.visible = m.rain > .02; this.u.uHero.value.copy(hero); this.u.uPush.value = this.push;
    this.lu.uAmt.value = Math.min(1, .08 + m.wind * .25); const l = m.storm > .6 ? .55 : 1.5 - m.storm; this.lu.uL.value.setRGB(l, l, l); this.vortex.visible = this.vu.uA.value > .01;
  }
}
// Soft smoke / steam puffs: a handful of camera-facing sprites sharing one texture.
export class Steam {
  constructor(scene, x, y, z, n = 12, s = .3, rate = .35, op = .12) { const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'), r = g.createRadialGradient(32, 32, 2, 32, 32, 32); r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, 64, 64); const t = new THREE.CanvasTexture(c); this.p = []; this.o = [x, y, z]; this.s = s; this.r = rate; this.op = op; for (let i = 0; i < n; i++) { const m = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, transparent: true, depthWrite: false, color: 0xd8d0c4, opacity: 0 })); m.layers.set(1); scene.add(m); this.p.push([m, i / n]); } this.t = 0; }
  update(dt, w, cam) { this.t += dt; const on = !cam || (cam.x - this.o[0]) ** 2 + (cam.z - this.o[2]) ** 2 < 2500 && this.o[1] > -5; if (on !== this.on) { this.on = on; for (const [m] of this.p) m.visible = on; } if (!on) return; for (const [m, o] of this.p) { const a = (this.t * this.r + o) % 1; m.position.set(this.o[0] + a * a * w * .8 + Math.sin(o * 40 + this.t) * .04, this.o[1] + a * this.s * 4, this.o[2] + Math.cos(o * 30 + this.t) * .04 + a * a * w * .4); m.scale.setScalar(this.s * (.4 + a * 1.8)); m.material.opacity = this.op * Math.sin(a * Math.PI); } }
}
