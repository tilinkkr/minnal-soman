// What vehicles and lamps do to the street: exhaust smoke, spray from wet asphalt, tyre marks, painted road markings, and beams of light in the night air.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { Pool } from './fx.js'; import { VLight } from '../core/lamps.js'; import { canvasTex, wind } from '../world/kit.js'; import { NOISE } from '../actors/surface.js'; import { smooth } from '../core/util.js';
const PI = Math.PI, r = (a = 1) => (Math.random() - .5) * 2 * a, MARKS = 420;
const tag = (g, kind, t) => { const n = g.attributes.position.count, q = new Float32Array(n * 2); for (let i = 0; i < n; i++) { q[i * 2] = t(i); q[i * 2 + 1] = kind; } g.setAttribute('q', new THREE.BufferAttribute(q, 2)); return g; };
// An open cone from a lamp, seen as lit air. t runs from the lamp to the far end.
function cone(r0, r1, len) { const g = new THREE.CylinderGeometry(r0, r1, len, 20, 1, true), uv = g.attributes.uv; return tag(g, 0, i => 1 - uv.getY(i)); }
// The light lying on the road in front of a vehicle.
function pool(w, l) { const g = new THREE.PlaneGeometry(w, l).rotateX(-PI / 2).rotateY(PI); return tag(g, 1, () => 0); }
export class RoadFX {
  constructor(G) {
    this.G = G; const S = G.R.scene; this.smoke = new Pool(S, 140, false); this.spray = new Pool(S, 220, false); this.u = { uK: { value: 0 }, uTime: wind.uTime };
    this.beam = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, uniforms: this.u, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4,
      vertexShader: 'attribute vec2 q; varying vec2 vQ,vU; varying vec3 vN,vV,vW; void main(){ vQ=q; vU=uv; mat4 m=modelMatrix;\n#ifdef USE_INSTANCING\n m=m*instanceMatrix;\n#endif\n vec4 w=m*vec4(position,1.); vW=w.xyz; vec4 p=viewMatrix*w; vV=-p.xyz; vN=mat3(viewMatrix)*mat3(m)*normal; gl_Position=projectionMatrix*p; }',
      fragmentShader: `${NOISE} uniform float uK,uTime; varying vec2 vQ,vU; varying vec3 vN,vV,vW; void main(){ float a; if(vQ.y<.5){ float f=abs(dot(normalize(vN),normalize(vV))); float d=.55+.9*ns(vW*1.3+vec3(uTime*.22,-uTime*.1,0.)); a=pow(f,2.2)*pow(1.-vQ.x,1.7)*.15*d*smoothstep(.4,4.,length(vV)); }
        else { vec2 c=vU-vec2(.5,.0); float y=vU.y, x=c.x*2.; a=smoothstep(0.,.10,y)*pow(1.-y,1.6)*exp(-x*x*(2.2/(.18+y)))*.34; } gl_FragColor=vec4(vec3(1.,.74,.42)*a*uK,1.); }` });
    this.fleet = [...G.traffic.list, ...G.wheels.list]; const shop = {};
    for (const o of this.fleet) { const g = o.g; if (!g.spots?.length) continue; const k = g.kind, big = g.spots.length > 1, s = g.spots, y = s[0][1]; const geo = shop[k] ??= mergeGeometries([...s.map(([x, h, z, R]) => cone(R * .8, k === 'cycle' ? .5 : 1.25, 8).rotateX(-PI / 2 + .07).translate(x, h - Math.sin(.07) * 4, z + 4)), pool(big ? 4.6 : 2.4, 10).translate(0, .035, s[0][2] + 5.4)]); const m = o.beam = new THREE.Mesh(geo, this.beam); m.layers.set(1); m.visible = false; m.renderOrder = 3; g.add(m); }
    // Street lamps: one instanced cone under each.
    { const L = G.town.lamps, im = this.posts = new THREE.InstancedMesh(cone(.16, 1.9, 4.5), this.beam, L.length); im.layers.set(1); im.frustumCulled = false; im.visible = false; this.lit = L.map(() => -1); S.add(im); }
    this.head = new VLight(0xffd9a0, 0, 17, 1.5); this.head.quiet = true; this.head.snap = true; S.add(this.head);
    // Tyre marks: a ring of quads, the oldest is drawn over.
    { const g = this.mg = new THREE.BufferGeometry(), I = new Uint16Array(MARKS * 6); for (let i = 0; i < MARKS; i++) I.set([0, 2, 1, 1, 2, 3].map(k => k + i * 4), i * 6); g.setAttribute('position', this.mp = new THREE.BufferAttribute(new Float32Array(MARKS * 12), 3)); g.setAttribute('color', this.mc = new THREE.BufferAttribute(new Float32Array(MARKS * 16), 4)); g.setIndex(new THREE.BufferAttribute(I, 1)); const m = this.marks = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 })); m.frustumCulled = false; m.visible = false; m.layers.set(1); S.add(m); this.mi = 0; }
    this.paint(S); this.v = new THREE.Vector3();
  }
  // Worn paint, oil and iron covers, all one mesh with one picture.
  paint(S) {
    const t = canvasTex(1024, 512, (c, w, h) => { c.clearRect(0, 0, w, h); const R = (() => { let s = 5; return () => (s = s * 16807 % 2147483647) / 2147483647; })(); c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = '#d8d3c2'; c.font = '900 150px "Baloo Chettan 2", sans-serif'; c.fillText('പതുക്കെ', 256, 128, 480); c.font = '900 190px Arial, sans-serif'; c.fillText('STOP', 768, 128, 440); c.globalCompositeOperation = 'destination-out'; for (let i = 0; i < 2600; i++) { c.globalAlpha = R() * .8; c.beginPath(); c.ellipse(R() * w, R() * 256, 1 + R() * 6, 1 + R() * 3, R() * 3, 0, 7); c.fill(); } c.globalCompositeOperation = 'source-over';
      for (let k = 0; k < 2; k++) for (let i = 0; i < 46; i++) { const a = R() * 7, d = R() * R() * 95; c.globalAlpha = .16; c.fillStyle = k ? '#0a0908' : '#100c08'; c.beginPath(); c.ellipse(128 + k * 256 + Math.cos(a) * d, 384 + Math.sin(a) * d * .8, 8 + R() * 34, 6 + R() * 24, R() * 3, 0, 7); c.fill(); } c.globalAlpha = 1;
      c.fillStyle = '#35322e'; c.beginPath(); c.arc(640, 384, 112, 0, 7); c.fill(); c.strokeStyle = '#141210'; c.lineWidth = 9; c.beginPath(); c.arc(640, 384, 104, 0, 7); c.stroke(); c.fillStyle = '#5a554c'; for (let i = -5; i <= 5; i++) for (let j = -5; j <= 5; j++) if (i * i + j * j < 24) c.fillRect(640 + i * 17 - 5, 384 + j * 17 - 5, 10, 10);
      c.fillStyle = '#d8d3c2'; c.fillRect(878, 350, 36, 130); c.beginPath(); c.moveTo(896, 280); c.lineTo(846, 364); c.lineTo(946, 364); c.fill(); });
    const L = [], put = (u0, v0, u1, v1, w, l, x, z, a, y = .12) => { const g = new THREE.PlaneGeometry(w, l).rotateX(-PI / 2).rotateY(a).translate(x, y, z), uv = g.attributes.uv; for (let i = 0; i < 4; i++) uv.setXY(i, u0 + (u1 - u0) * uv.getX(i), v0 + (v1 - v0) * uv.getY(i)); L.push(g); };
    const slow = [0, .5, .5, 1], stop = [.5, .5, 1, 1], oil = [0, 0, .25, .5], oil2 = [.25, 0, .5, .5], lid = [.5, 0, .75, .5], arrow = [.75, 0, 1, .5];
    put(...slow, 2.9, 2.2, -2.2, -92, 0); put(...stop, 2.9, 2.2, 2.2, -130.5, PI); put(...stop, 2.9, 2.2, -2.2, -113.5, 0); put(...arrow, 1.3, 2.6, 2.2, -98, PI); put(...arrow, 1.3, 2.6, -2.2, -103, 0); put(...arrow, 1.3, 2.6, 24, -124, -PI / 2); put(...arrow, 1.3, 2.6, -24, -120, PI / 2);
    for (const [x, z, s] of [[1.6, -86, 1.7], [-2.6, -97, 1.3], [2.5, -108, 2], [-1.9, -139, 1.8], [12, -119.4, 1.9], [-14, -124.3, 1.6], [30, -120, 1.5], [-31, -124, 2]]) put(...(s > 1.7 ? oil : oil2), s, s * 1.2, x, z, x); for (const [x, z] of [[.9, -101], [-.8, -134], [17, -122.8], [-20, -121.3]]) put(...lid, .78, .78, x, z, 0);
    const m = this.decals = new THREE.Mesh(mergeGeometries(L), new THREE.MeshStandardMaterial({ map: t, transparent: true, depthWrite: false, roughness: .38, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 })); m.receiveShadow = true; S.add(m);
  }
  mark(x, z, yaw, w, l, a) { const i = this.mi = (this.mi + 1) % MARKS, s = Math.sin(yaw), c = Math.cos(yaw), y = this.G.ground(x, z) + .006; [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([p, q], k) => { this.mp.setXYZ(i * 4 + k, x + c * p * w / 2 + s * q * l / 2, y, z - s * p * w / 2 + c * q * l / 2); this.mc.setXYZW(i * 4 + k, .012, .011, .010, a); }); this.mp.needsUpdate = this.mc.needsUpdate = true; this.marks.visible = true; }
  // wet: how much water the tyres can lift.
  vehicle(o, dt, v, near) {
    const g = o.g, P = g.position, s = Math.sin(o.yaw), c = Math.cos(o.yaw), two = g.two, at = (x, z) => this.v.set(P.x + c * x + s * z, P.y, P.z - s * x + c * z), q = this.G.qi || 0, few = [1, .6, .3][q];
    if (g.kind !== 'cycle' && Math.random() < dt * (3 + 16 * (o.gas || 0)) * few * (g.kind === 'lorry' || g.kind === 'bus' ? 1.7 : 1)) { const e = at(two ? -.16 : -g.wid * .3, -g.len / 2 + .05), d = g.kind === 'lorry' || g.kind === 'bus' ? .16 : .40, k = .3 + .5 * (o.gas || 0); this.smoke.put(e.x, e.y + .30, e.z, -s * .7 + r(.12), .22 + Math.random() * .2, -c * .7 + r(.12), d, d, d * 1.04, .22 * k + .05, .10, 1.1 + Math.random() * .7, -.15, 1.2); }
    const wet = this.wet; if (v > 3.5 && wet > .2 && near < 26) { const n = dt * smooth(3.5, 12, v) * wet * (two ? 34 : 66) * few; for (let i = n; i > 0; i--) { if (i < 1 && Math.random() > i) break; for (const w of g.wheels) { const e = at(two ? 0 : w.position.x, w.position.z - w.userData.r); const k = .5 + Math.random() * .5; this.spray.put(e.x + r(.06), e.y + .05, e.z + r(.06), s * v * .22 + r(.5) + c * Math.sign(w.position.x) * .7, (.5 + v * .11) * k, c * v * .22 + r(.5) - s * Math.sign(w.position.x) * .7, .66, .72, .76, .16 + .12 * k, .05 + .04 * k, .28 + .25 * k, 6, 1.1); } } }
  }
  update(dt, cam, mood) {
    const G = this.G, N = smooth(.1, .8, mood.night || 0), H = G.R.renderer.domElement.height, W = G.wheels, T = G.traffic; this.wet = Math.max(wind.uWet.value, G.open && cam.z < -75 && !G.land?.out(cam.x, cam.z) ? wind.uRoad.value : 0); this.u.uK.value = N * (.8 + 2.2 * Math.min(1, mood.density * 60));
    for (const o of this.fleet) if (o.beam) { const tr = o.r instanceof Object; o.beam.visible = N > .02 && (tr ? o.live : o === W.cur) && o.g.visible; }
    this.posts.visible = N > .02 && cam.z < -44; if (this.posts.visible) { const m = this.m4 ??= new THREE.Matrix4(); G.town.lamps.forEach((l, i) => { const on = l.on ? 1 : 0; if (this.lit[i] === on) return; this.lit[i] = on; m.makeScale(on, on, on).setPosition(l.bx, 4.78 - 2.25, l.bz); this.posts.setMatrixAt(i, m); this.posts.instanceMatrix.needsUpdate = true; }); }
    const cur = W.on ? W.cur : null; if (cur) { const g = cur.g, s = Math.sin(cur.yaw), c = Math.cos(cur.yaw), d = g.len / 2 + 2.6; this.head.position.set(g.position.x + s * d, g.position.y + 1.05, g.position.z + c * d); } this.head.intensity = cur && cur.g.spots?.length ? N * (cur.g.two ? 9 : 15) : 0;
    // While driving, the lens lets the far end of the street go soft. The road ahead stays sharp.
    if (cur && !G.dir.shot && G.R.dof) { G.R.apTo = .20; G.R.focusTo = 17 + (W.speed || 0); }
    if (dt > 0) {
      if (T.on) for (const o of T.list) { if (!o.live || !o.g.visible) continue; const d = Math.hypot(o.g.position.x - cam.x, o.g.position.z - cam.z); if (d < 34) this.vehicle(o, dt, o.v, d); }
      if (cur) { const v = W.speed || 0; this.vehicle(cur, dt, v, 0); const g = cur.g; this.run = (this.run || 0) + v * dt; if (cur.slide && v > 1.5 && this.run > .22) { const s = Math.sin(cur.yaw), c = Math.cos(cur.yaw), l = Math.min(.6, this.run) + .06; for (const w of g.wheels) { if (g.front.includes(w)) continue; const x = w.position.x, z = w.position.z; this.mark(g.position.x + c * x + s * z, g.position.z - s * x + c * z, Math.atan2(s * cur.v + c * cur.vl, c * cur.v - s * cur.vl), g.two ? .07 : .13, l, .42); } } if (this.run > .22) this.run = 0; }
      const R = G.ride; if (R.on && R.g.visible) this.vehicle(this.rs ??= { g: R.g, gas: .5, yaw: 0 }, dt, (this.rs.yaw = R.yaw, R.v), 0);
    }
    this.smoke.update(dt, H, .42); this.spray.update(dt, H, .12);
  }
}
