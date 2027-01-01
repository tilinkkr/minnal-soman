// A portrait lens: what lies behind the subject melts, and small lights back there open into discs. Nothing nearer than the subject is blurred,
// so a hand, a letter or a cup held up to the camera always stays readable. Runs before bloom, in linear light, or the discs would go grey.
import * as THREE from 'three';
export const Dof = (taps = 26) => ({
  uniforms: { tDiffuse: { value: null }, tDepth: { value: null }, uNF: { value: new THREE.Vector2(.1, 900) }, uFocus: { value: 3 }, uAp: { value: 0 }, uPx: { value: new THREE.Vector2(1, 1) } },
  vertexShader: 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }',
  fragmentShader: `uniform sampler2D tDiffuse,tDepth; uniform vec2 uNF,uPx; uniform float uFocus,uAp; varying vec2 vUv;
  float lin(vec2 u){ float d=texture2D(tDepth,u).r; return uNF.x*uNF.y/(uNF.y-d*(uNF.y-uNF.x)); }
  float coc(float z){ return uAp*clamp((z-uFocus-.28)/z*1.5,0.,1.); }
  void main(){ vec3 c0=texture2D(tDiffuse,vUv).rgb; float z0=lin(vUv), k0=coc(z0), R=uPx.y*.016, r0=k0*R;
    if(r0<.6){ gl_FragColor=vec4(c0,1.); return; }
    vec3 s=c0; float n=1., a=6.2832*fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
    for(int i=0;i<${taps};i++){ float q=sqrt((float(i)+.5)/${taps.toFixed(1)}); a+=2.39996; vec2 u=vUv+vec2(cos(a),sin(a))*q*r0/uPx; vec3 c=min(texture2D(tDiffuse,u).rgb,vec3(12.)); float z=lin(u);
      float w=z<z0-.25?smoothstep(.0,1.,coc(z)*R/max(1.,q*r0)):1.; w*=1.+min(4.,max(0.,dot(c,vec3(.333))-.9)); s+=c*w; n+=w; }
    gl_FragColor=vec4(mix(c0,s/n,smoothstep(.6,1.8,r0)),1.); }` });
