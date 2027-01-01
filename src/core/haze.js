// Fog, sunbeams and the light round lamps are soft, so they are worked out on fewer pixels than the picture and laid over it afterwards. Each pixel takes
// the haze of the neighbours that lie at its own depth, so nothing bleeds round an edge. On phones this is a quarter of the work for the same look.
import * as THREE from 'three'; import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js';
export class Haze {
  constructor(vertexShader, fragmentShader, uniforms) { this.enabled = true; this.needsSwap = false; this.clear = false; this.renderToScreen = false; this.scale = 1; this.size = new THREE.Vector2(2, 2);
    this.rt = new THREE.WebGLRenderTarget(2, 2, { type: THREE.HalfFloatType, depthBuffer: false, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter }); this.texture = this.rt.texture;
    this.q = new FullScreenQuad(new THREE.ShaderMaterial({ vertexShader, fragmentShader, uniforms, depthTest: false, depthWrite: false })); }
  setSize(w, h) { this.w = w; this.h = h; const a = Math.max(2, w * this.scale | 0), b = Math.max(2, h * this.scale | 0); this.rt.setSize(a, b); this.size.set(a, b); }
  render(r) { r.setRenderTarget(this.rt); this.q.render(r); }
  dispose() { this.rt.dispose(); this.q.dispose(); }
}
// GLSL: the four nearest haze samples, weighed by how close their depth is.
export const OVER = `uniform sampler2D tHaze; uniform vec2 uHz,uNF; float hz(float d){ return uNF.x*uNF.y/(uNF.y-d*(uNF.y-uNF.x)); }
  vec4 haze(vec2 uv,float d){ vec2 p=uv*uHz-.5, i=floor(p), f=p-i; float z=hz(d), w=0.; vec4 s=vec4(0.); for(int y=0;y<2;y++) for(int x=0;x<2;x++){ vec2 o=vec2(float(x),float(y)), u=(i+o+.5)/uHz; float k=(x==0?1.-f.x:f.x)*(y==0?1.-f.y:f.y)+.002; k*=1./(.01+abs(hz(texture2D(tDepth,u).r)-z)/z); s+=texture2D(tHaze,u)*k; w+=k; } return s/w; }`;
