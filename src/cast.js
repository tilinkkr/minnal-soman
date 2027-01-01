// The cast viewer, /cast.html: one person at a time on plain paper, to look at from every side. ?who=<id> opens one of them.
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'; import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import '@fontsource/baloo-chettan-2/600.css';
import { Character } from './actors/character.js'; import { FOLK as TOWN } from './actors/villagers.js'; import { LEGENDS } from './actors/legends.js'; import { detect } from './core/tier.js';
const canvas = document.querySelector('#c'), R = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true }), S = new THREE.Scene(), cam = new THREE.PerspectiveCamera(26, 1, .1, 40), ctl = new OrbitControls(cam, canvas);
detect(R.getContext(), 0); R.setPixelRatio(Math.min(2, devicePixelRatio)); R.shadowMap.enabled = true; R.shadowMap.type = THREE.PCFShadowMap; R.toneMapping = THREE.ACESFilmicToneMapping; R.toneMappingExposure = .82;
S.background = new THREE.Color(0xe9dfc8); S.environment = new THREE.PMREMGenerator(R).fromScene(new RoomEnvironment(), .04).texture; S.environmentIntensity = .55;
const sun = new THREE.DirectionalLight(0xfff0d8, 2.6); sun.position.set(1.8, 3.6, 3.0); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); Object.assign(sun.shadow.camera, { left: -1.4, right: 1.4, top: 2.2, bottom: -.4, near: .5, far: 9 }); sun.shadow.bias = -.0004; sun.shadow.normalBias = .012; sun.target.position.set(0, .9, 0); const rim = new THREE.DirectionalLight(0xbfd4ff, 1.1); rim.position.set(-2.5, 2.4, -2.6); S.add(sun, sun.target, rim);
const ground = new THREE.Mesh(new THREE.CircleGeometry(6, 48).rotateX(-Math.PI / 2), new THREE.ShadowMaterial({ opacity: .28 })); ground.receiveShadow = true; S.add(ground);
const FOLK = { ...LEGENDS, ...TOWN }, made = {}, nav = document.querySelector('nav'), [nm, en] = document.querySelector('#who').children; let cur = null;
export function get(k) { if (made[k]) return made[k]; const o = FOLK[k](), c = new Character(o, () => 0); c.addTo(S); c.place(0, 0, 0, 0); c.on = true; c.mood.smile = (o.smile ?? .12) * 1.5; c.target.open = o.smile > .7 ? .16 : 0; o.pose?.(c); c.stance = { wide: .035, stagger: .03 }; c.fresh = true; for (let i = 0; i < 40; i++) c.update(1 / 30); return made[k] = c; }
function view(k) { const s = get(k).o.size || 1, tall = innerHeight > innerWidth; ctl.target.set(0, .90 * s + (tall ? -.04 : 0), 0); cam.position.set(.9, 1.25 * s + .1, tall ? 5.3 : 4.5); ctl.update(); }
export function show(k) { const c = get(k); cur?.show(false); cur = c; c.show(true); nm.textContent = c.o.name; en.textContent = c.o.en; for (const b of nav.children) b.setAttribute('aria-pressed', b.dataset.k === k); view(k); try { history.replaceState(null, '', '?who=' + k); } catch { } // not allowed inside an embedded page
  return c; }
for (const k in FOLK) { const b = document.createElement('button'); b.textContent = FOLK[k]().en.split(',')[0]; b.dataset.k = k; b.onclick = () => show(k); nav.append(b); }
ctl.enablePan = false; ctl.minDistance = .7; ctl.maxDistance = 7; ctl.maxPolarAngle = 1.62; ctl.enableDamping = true;
const size = () => { R.setSize(innerWidth, innerHeight, false); cam.aspect = innerWidth / innerHeight; cam.updateProjectionMatrix(); }; addEventListener('resize', size); size();
let last = performance.now(); const loop = now => { const dt = Math.min(.05, (now - last) / 1000); last = now; cur?.update(dt); cur?.arcs?.(cur.t); ctl.update(); R.render(S, cam); };
window.CAST = { get, show, R, S, cam, ctl, FOLK, THREE, still: () => R.setAnimationLoop(null), draw: () => R.render(S, cam) };
setTimeout(() => { const q = new URLSearchParams(location.search).get('who'); show(FOLK[q] ? q : Object.keys(FOLK)[0]); R.setAnimationLoop(loop); document.body.dataset.ready = 1; }, 30); // after the page has painted
