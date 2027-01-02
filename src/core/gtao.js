// Ground-truth ambient occlusion (GTAO). For each half-size pixel it finds the two horizons of a few slices through the depth picture and integrates
// the visible arc exactly (Jimenez 2016). One 4 x 4 depth-aware blur removes the noise. Nothing is drawn twice: depth comes from the main picture.
import * as THREE from 'three'; import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js';
const vs = 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }';
const AO = `uniform sampler2D tDepth; uniform mat4 uInvP; uniform vec2 uPx; uniform vec3 uK; uniform float uSlices,uSteps; varying vec2 vUv; const float PI=3.14159265;
  vec3 pos(vec2 uv){ vec4 p=uInvP*vec4(uv*2.-1.,texture2D(tDepth,uv).r*2.-1.,1.); return p.xyz/p.w; }
  float ac(float x){ x=clamp(x,-1.,1.); float a=abs(x), r=(-.156583*a+1.570796)*sqrt(1.-a); return x>=0.?r:PI-r; }
  void main(){ float d=texture2D(tDepth,vUv).r; if(d>=.99999){ gl_FragColor=vec4(1.); return; } vec3 P=pos(vUv); if(-P.z>70.){ gl_FragColor=vec4(1.); return; }
    vec3 a=pos(vUv+vec2(uPx.x,0.))-P, b=P-pos(vUv-vec2(uPx.x,0.)), c=pos(vUv+vec2(0.,uPx.y))-P, e=P-pos(vUv-vec2(0.,uPx.y));
    vec3 N=normalize(cross(abs(a.z)<abs(b.z)?a:b,abs(c.z)<abs(e.z)?c:e)), V=normalize(-P); float R=uK.x, sr=min(R*uK.y/-P.z,.16); // the search circle, as a share of the screen height
    if(sr<uPx.y*1.5){ gl_FragColor=vec4(1.); return; } vec2 q=floor(gl_FragCoord.xy); float n0=fract(52.9829189*fract(dot(q,vec2(.06711056,.00583715)))), n1=mod(q.x+q.y*2.,4.)*.25+.125, vis=0.;
    for(int i=0;i<3;i++){ if(float(i)>=uSlices) break; float ph=(float(i)+n0)*PI/uSlices; vec2 dir=vec2(cos(ph),sin(ph)); vec3 D=vec3(dir,0.), o=D-dot(D,V)*V, ax=normalize(cross(o,V)), pn=N-ax*dot(N,ax); float pl=length(pn)+1e-5, cn=clamp(dot(pn,V)/pl,0.,1.), n=sign(dot(o,pn))*ac(cn);
      float l0=cos(n+PI*.5), l1=cos(n-PI*.5), h0=l0, h1=l1; vec2 st=dir*sr*vec2(uPx.x/uPx.y,1.);
      for(int j=0;j<6;j++){ if(float(j)>=uSteps) break; float t=(float(j)+n1)/uSteps; t=t*t+.02; vec3 s0=pos(vUv+st*t)-P, s1=pos(vUv-st*t)-P; float d0=length(s0)+1e-5, d1=length(s1)+1e-5; h0=max(h0,mix(l0,dot(s0/d0,V),clamp(1.4*(1.-d0/R),0.,1.))); h1=max(h1,mix(l1,dot(s1/d1,V),clamp(1.4*(1.-d1/R),0.,1.))); }
      float A=-ac(h1), B=ac(h0); A=n+max(A-n,-PI*.5); B=n+min(B-n,PI*.5); vis+=pl*.25*((cn+2.*A*sin(n)-cos(2.*A-n))+(cn+2.*B*sin(n)-cos(2.*B-n))); }
    vis=pow(clamp(vis/uSlices,0.,1.),uK.z); gl_FragColor=vec4(vec3(mix(vis,1.,smoothstep(45.,70.,-P.z))),1.); }`;
const BLUR = `uniform sampler2D tAO,tDepth; uniform vec2 uPx,uNF; varying vec2 vUv; float lin(vec2 u){ float z=texture2D(tDepth,u).r*2.-1.; return 2.*uNF.x*uNF.y/(uNF.y+uNF.x-z*(uNF.y-uNF.x)); }
  void main(){ float z=lin(vUv), s=0., w=0.; for(int y=0;y<4;y++) for(int x=0;x<4;x++){ vec2 u=vUv+(vec2(float(x),float(y))-1.5)*uPx; float k=exp(-abs(lin(u)-z)/(z*.02+.02)); s+=texture2D(tAO,u).r*k; w+=k; } gl_FragColor=vec4(vec3(s/max(w,1e-4)),1.); }`;
export class GTAO {
  constructor() { const rt = () => new THREE.WebGLRenderTarget(2, 2, { format: THREE.RedFormat, type: THREE.UnsignedByteType, depthBuffer: false }); this.enabled = true; this.needsSwap = false; this.clear = false; this.renderToScreen = false; this.a = rt(); this.b = rt(); this.texture = this.b.texture;
    // The one picture of the world that every later pass reads, with its depth.
    this.beautyRenderTarget = new THREE.WebGLRenderTarget(2, 2, { type: THREE.HalfFloatType, depthTexture: new THREE.DepthTexture(2, 2, THREE.UnsignedIntType) }); const D = { value: this.beautyRenderTarget.depthTexture }; this.px = new THREE.Vector2();
    this.ao = new THREE.ShaderMaterial({ vertexShader: vs, fragmentShader: AO, depthTest: false, depthWrite: false, uniforms: { tDepth: D, uInvP: { value: null }, uPx: { value: this.px }, uK: { value: new THREE.Vector3(1.15, 1, 1.5) }, uSlices: { value: 2 }, uSteps: { value: 5 } } });
    this.bl = new THREE.ShaderMaterial({ vertexShader: vs, fragmentShader: BLUR, depthTest: false, depthWrite: false, uniforms: { tAO: { value: this.a.texture }, tDepth: D, uPx: { value: this.px }, uNF: { value: new THREE.Vector2() } } }); this.q = new FullScreenQuad(); }
  // Light in 32 bits a pixel instead of 64. With smooth edges the full one does not fit into the little memory inside a phone's chip, and everything then goes
  // through the slow main memory. Not every phone can draw into it, so it is tried first.
  slim(r) { const gl = r.getContext(); gl.getExtension('EXT_color_buffer_float'); const t = gl.createTexture(), f = gl.createFramebuffer(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.R11F_G11F_B10F, 4, 4); gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0); const ok = gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE; gl.deleteFramebuffer(f); gl.deleteTexture(t); r.resetState(); if (!ok) return false; const x = this.beautyRenderTarget.texture; x.format = THREE.RGBFormat; x.type = THREE.UnsignedInt101111Type; this.beautyRenderTarget.dispose(); return true; }
  setSize(w, h) { this.beautyRenderTarget.setSize(w, h); const a = Math.max(2, w >> 1), b = Math.max(2, h >> 1); this.a.setSize(a, b); this.b.setSize(a, b); this.px.set(1 / a, 1 / b); }
  samples(n) { const t = this.beautyRenderTarget; if (t.samples !== n) { t.samples = n; t.dispose(); } }
  camera(c) { this.c = c; }
  render(r) { const c = this.c, u = this.ao.uniforms; u.uInvP.value = c.projectionMatrixInverse; u.uK.value.y = c.projectionMatrix.elements[5] * .5; this.bl.uniforms.uNF.value.set(c.near, c.far); this.q.material = this.ao; r.setRenderTarget(this.a); this.q.render(r); this.q.material = this.bl; r.setRenderTarget(this.b); this.q.render(r); }
  dispose() { for (const t of [this.a, this.b, this.beautyRenderTarget]) t.dispose(); }
}
