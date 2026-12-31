// The chayakkada chettan. He pours from high to low, brings the cups together, swaps, pours back, and every third
// round he spins the upper tumbler in the air. The cups move on exact paths; the hands are solved onto the cups.
import * as THREE from 'three';
import { smooth, lerp, clamp } from '../core/util.js'; import { M, Batch } from '../world/kit.js';
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), PI = Math.PI, N = 14, ROUND = 4.4;
const LOW = [.02, 1.02, .46], HIGH = [-.16, 1.80, .34], MEET = [-.05, 1.22, .44], a = V(), b = V(), q = new THREE.Quaternion();
const cup = () => { const g = new THREE.Group(), B = new Batch(); B.lathe(M.metal, [[0, 0], [.036, 0], [.047, .095], [.050, .100], [.045, .100], [.034, .006], [0, .006]], 0, -.05, 0, 0xd6d8d6, 22); B.cyl(M.paint, .040, .040, .002, 0, .022, 0, 0xa5682f, { n: 18 }); g.add(B.build()); g.traverse(m => { m.castShadow = true; }); return g; };
export class TeaMan {
  constructor(G, c, at) {
    this.G = G; this.c = c; this.at = at; this.t = 0; this.on = false; this.cups = [cup(), cup()]; this.v = V(); this.spinning = false; for (const k of this.cups) { k.visible = false; G.R.scene.add(k); }
    // The falling tea: one ribbon-thin tube whose rings are rewritten every frame. It thins as it speeds up, as real liquid does.
    const g = new THREE.CylinderGeometry(1, 1, 1, 7, N, true); this.geo = g; this.base = g.attributes.position.array.slice(); this.stream = new THREE.Mesh(g, new THREE.MeshPhysicalMaterial({ color: 0xb06a32, roughness: .12, clearcoat: 1, emissive: 0x3a1a08, emissiveIntensity: .35 })); this.stream.frustumCulled = false; this.stream.visible = false; G.R.scene.add(this.stream);
  }
  show(on) { this.on = on; const c = this.c; c.on = on; c.show(on); for (const k of this.cups) k.visible = on; this.stream.visible = false; if (!on) { c.setHand(0, null); c.setHand(1, null); return; }
    c.place(this.at[0], this.G.floor(this.at[0], this.at[1]), this.at[1], this.at[2]); c.over = null; c.curl[0] = c.curl[1] = .62; this.pose(0); // 0 = left hand
    c.holdAt(0, o => this.grip(0, o), c.localDir([-.55, .10, .82], [-.80, 0, -.35]), true); c.holdAt(1, o => this.grip(1, o), c.localDir([.55, .10, .82], [.80, 0, -.35]), true); }
  // During the flip the hand lets go: it dips, then rises to meet the tumbler.
  grip(i, o) { const p = this.cups[i].position; if (this.spinning === i) { this.c.root.localToWorld(o.set(HIGH[0] * (i ? 1 : -1), 1.36 - .10 * Math.sin(this.flip * PI), .40)); return o; } o.copy(p); this.c.root.getWorldQuaternion(q); return o.add(a.set(i ? -.044 : .044, 0, -.01).applyQuaternion(q)); }
  pose(t) {
    const r = Math.floor(t / ROUND), u = t % ROUND, up = r % 2 ? 0 : 1, lo = 1 - up, C = this.c, rise = smooth(.5, 1.25, u) * (1 - smooth(2.75, 3.35, u)), trick = r % 3 === 2, s = up ? 1 : -1; this.spinning = false;
    const place = (i, P, tilt) => { const k = this.cups[i]; k.position.copy(C.root.localToWorld(a.set(...P))); k.quaternion.copy(C.root.quaternion).multiply(q.setFromAxisAngle(b.set(0, 0, 1), tilt)); };
    const hi = [0, 1, 2].map(j => lerp(MEET[j], HIGH[j], rise) * (j ? 1 : s)), lw = [0, 1, 2].map(j => lerp(j ? MEET[j] : -MEET[j], LOW[j], rise) * (j ? 1 : s)); hi[1] += .02; lw[1] -= .10 * (1 - rise); lw[0] += (lo ? -1 : 1) * .05 * (1 - rise);
    const pour = smooth(.45, .75, u) * (1 - smooth(2.85, 3.1, u)); let tilt = -s * 1.95 * pour;
    if (trick && u > 3.35 && u < 4.25) { const f = this.flip = (u - 3.35) / .9; this.spinning = up; hi[1] += 4 * f * (1 - f) * .46 + .10; hi[0] = lerp(hi[0], HIGH[0] * s, Math.sin(f * PI)); tilt = -s * f * PI * 4; }
    place(up, hi, tilt); place(lo, lw, s * .22 * rise); this.pouring = pour > .55 && u < 2.98; this.up = up; this.lo = lo; this.s = s; this.rise = rise; this.u = u;
  }
  update(dt) {
    if (!this.on || !this.c.root.visible) { this.stream.visible = false; for (const k of this.cups) k.visible = this.on && this.c.root.visible; return; } for (const k of this.cups) k.visible = true; this.t += dt; const u0 = this.u; this.pose(this.t); if (u0 > this.u) this.G.audio.clink(.12);
    this.c.look = this.cups[this.spinning !== false ? this.up : this.lo].position; this.stream.visible = this.pouring; if (!this.pouring) return;
    // From the lip of the upper tumbler, under gravity, into the middle of the lower one.
    const from = this.cups[this.up].localToWorld(a.set(this.s * .046, .046, 0)), to = this.cups[this.lo].localToWorld(b.set(0, 0, 0)), p = this.geo.attributes.position, B = this.base, H = Math.max(.02, from.y - to.y), T = this.G.R.time;
    for (let i = 0; i < p.count; i++) { const k = .5 - B[i * 3 + 1], y = k * k * .35 + k * .65, r = lerp(.0085, .0032, Math.sqrt(k)) * (1 + .16 * Math.sin(k * 34 - T * 38)), w = Math.sin(k * 9 - T * 11) * .003 * k; p.setXYZ(i, lerp(from.x, to.x, Math.sqrt(k)) + B[i * 3] * r + w, from.y - H * y, lerp(from.z, to.z, Math.sqrt(k)) + B[i * 3 + 2] * r + w); } p.needsUpdate = true;
    if (Math.random() < dt * 14) this.G.fx.d.put(to.x, to.y + .06, to.z, 0, .22, 0, .9, .86, .8, .16, .05, .9, -.05, 1);
  }
}
