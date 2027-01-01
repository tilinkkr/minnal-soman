// The vehicle viewer: npm run dev, then open /vehicles.html. Pick a machine, drag to turn it, scroll to come closer.
// ?v=bus&view=side (or front, rear, three) gives the flat views of the model sheets; ?far=1 shows the distant shape.
import * as THREE from 'three'; import { OrbitControls } from 'three/addons/controls/OrbitControls.js'; import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { initMaterials } from '../src/world/kit.js'; import { FLEET, vehicleDetail } from '../src/world/vehicles.js'; import { detect } from '../src/core/tier.js';
const q = new URLSearchParams(location.search), R = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true }); document.body.append(R.domElement); detect(R.getContext(), 0); initMaterials();
R.shadowMap.enabled = true; R.toneMapping = THREE.ACESFilmicToneMapping; R.toneMappingExposure = .95; const S = new THREE.Scene(); S.background = new THREE.Color(0xd8d1bf); S.environment = new THREE.PMREMGenerator(R).fromScene(new RoomEnvironment(), .03).texture; S.environmentIntensity = .55;
const sun = new THREE.DirectionalLight(0xfff0d8, 2.6); sun.position.set(6, 9, 7); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); Object.assign(sun.shadow.camera, { left: -7, right: 7, top: 7, bottom: -7 }); sun.shadow.bias = -.0004; sun.shadow.normalBias = .02; S.add(sun);
const floor = new THREE.Mesh(new THREE.PlaneGeometry(60, 60).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0xc9c0aa, roughness: 1 })); floor.receiveShadow = true; S.add(floor);
const P = new THREE.PerspectiveCamera(30, 1, .05, 200), O = new THREE.OrthographicCamera(-1, 1, 1, -1, .1, 60), C = new OrbitControls(P, R.domElement), nav = document.querySelector('nav'), made = {}; let now = null, cam = P;
const size = () => { R.setPixelRatio(Math.min(2, devicePixelRatio)); R.setSize(innerWidth, innerHeight); P.aspect = innerWidth / innerHeight; P.updateProjectionMatrix(); }; addEventListener('resize', () => { size(); draw(); }); size();
const draw = () => R.render(S, cam);
function show(name, view = 'three') {
  if (now) now.visible = false; now = made[name] ??= (() => { const t = performance.now(), g = FLEET[name](); g.ms = Math.round(performance.now() - t); S.add(g); return g; })(); now.visible = true; vehicleDetail(now, q.get('far') === '1'); for (const b of nav.children) b.setAttribute('aria-pressed', b.textContent === name);
  const L = now.len, b = new THREE.Box3().setFromObject(now), c = b.getCenter(new THREE.Vector3()), s = b.getSize(new THREE.Vector3()); now.size = s.toArray().map(v => +v.toFixed(2)); floor.visible = view === 'three';
  if (view === 'three') { cam = P; C.target.set(0, c.y * .92, c.z); const d = Math.max(L * .62 + 1, s.y * 1.6) * 2.05; P.position.set(-d * .52, c.y + d * .22, c.z + d * .78); if (q.get('back')) P.position.z = c.z - d * .78; if (q.get('left')) P.position.x *= -1; C.update(); }
  else { cam = O; const a = innerWidth / innerHeight, w = Math.max((view === 'side' ? s.z : s.x) * .54, s.y * .54 * a); O.left = -w; O.right = w; O.top = w / a; O.bottom = -w / a; O.updateProjectionMatrix(); O.position.copy(c); O.position[view === 'side' ? 'x' : 'z'] += view === 'rear' ? -20 : 20; O.lookAt(c); }
  draw(); return { ms: now.ms, size: now.size, tris: R.info.render.triangles, calls: R.info.render.calls };
}
for (const n of Object.keys(FLEET)) { const b = document.createElement('button'); b.textContent = n; b.onclick = () => show(n); nav.append(b); } C.addEventListener('change', draw);
window.garage = { show, S, R, get now() { return now; } }; await document.fonts.load('800 60px "Baloo Chettan 2"').catch(() => 0); show(q.get('v') || 'bus', q.get('view') || 'three'); window.ready = 1;
