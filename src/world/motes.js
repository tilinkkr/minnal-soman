// Dust in the air: a few hundred soft specks that drift round the camera and light up when they cross the sun. One draw call, no work on the CPU.
import * as THREE from 'three';
export class Motes {
  constructor(scene, n = 260, size = 7) {
    const p = new Float32Array(n * 3), s = new Float32Array(n); let q = 7; const R = () => (q = q * 16807 % 2147483647) / 2147483647; for (let i = 0; i < n * 3; i++) p[i] = R(); for (let i = 0; i < n; i++) s[i] = R();
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('seed', new THREE.BufferAttribute(s, 1));
    this.u = { uT: { value: 0 }, uC: { value: new THREE.Vector3() }, uB: { value: size }, uSun: { value: new THREE.Vector3(0, 1, 0) }, uCol: { value: new THREE.Color(1, .82, .58) }, uA: { value: 1 }, uH: { value: 700 } };
    this.m = new THREE.Points(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: this.u,
      vertexShader: `attribute float seed; uniform float uT,uB,uH,uA; uniform vec3 uC,uSun; varying float vA; void main(){ vec3 p=position*uB+vec3(sin(uT*.21+seed*40.)*.35+uT*.05,sin(uT*.17+seed*70.)*.25-uT*.012,cos(uT*.19+seed*55.)*.35+uT*.03); p=mod(p-uC+uB*.5,uB)-uB*.5+uC; vec4 v=viewMatrix*vec4(p,1.); float d=-v.z; vec3 e=normalize(p-cameraPosition);
        float edge=smoothstep(.5,.34,length(p-uC)/uB), glint=.35+.65*pow(.5+.5*sin(uT*(.6+seed)+seed*90.),3.); vA=uA*edge*glint*smoothstep(.35,1.1,d)*(.35+.95*pow(max(0.,dot(e,uSun)),3.)); gl_Position=projectionMatrix*v; gl_PointSize=clamp((.0035+.006*seed*seed)*uH/max(.3,d),1.5,14.); }`,
      fragmentShader: 'uniform vec3 uCol; varying float vA; void main(){ float d=length(gl_PointCoord-.5)*2.; gl_FragColor=vec4(uCol*vA*smoothstep(1.,.0,d)*.55,1.); }' }));
    this.m.frustumCulled = false; this.m.layers.set(1); this.m.renderOrder = 6; scene.add(this.m);
  }
  update(dt, cam, sun, a, h) { const u = this.u; u.uT.value += dt; u.uC.value.copy(cam); u.uSun.value.copy(sun); u.uA.value = a; u.uH.value = h; this.m.visible = a > .02; }
}
