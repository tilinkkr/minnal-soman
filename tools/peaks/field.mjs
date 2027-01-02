// Writes the ground of each hill as numbers for Blender: node tools/peaks/field.mjs <out folder>
// For every half metre: height, distance to the path (at most 9) 1 where a person may stand, and how far out it is (1 is the foot).
import fs from 'node:fs'; import { groundY } from '../../src/world/terrain.js'; import { PEAKS, track, rho } from '../../src/world/peaks.js'; import { holds } from '../../src/world/naadu.js';
const out = process.argv[2]; fs.mkdirSync(out, { recursive: true }); const S = .5, list = [];
for (const p of PEAKS) { const hx = Math.ceil(p.rx * 1.12 / 4) * 4, hz = Math.ceil(p.rz * 1.12 / 4) * 4, x0 = Math.round(p.x / 4) * 4 - hx, z0 = Math.round(p.z / 4) * 4 - hz, nx = hx * 2 / S + 1, nz = hz * 2 / S + 1, a = new Float32Array(nx * nz * 4);
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const x = x0 + i * S, z = z0 + j * S, k = (j * nx + i) * 4; a[k] = groundY(x, z); a[k + 1] = Math.min(9, track(p, x, z).d); a[k + 2] = holds(x, z) ? 1 : 0; a[k + 3] = rho(p, x, z); }
  fs.writeFileSync(`${out}/${p.id}.f32`, Buffer.from(a.buffer)); list.push({ id: p.id, x0, z0, nx, nz, S, x: p.x, z: p.z, h: p.h, base: p.base, flat: p.flat, seed: p.seed, fall: p.fall, rx: p.rx, rz: p.rz, trail: p.trail }); }
fs.writeFileSync(out + '/peaks.json', JSON.stringify(list)); console.log(list.map(p => `${p.id} ${p.nx}x${p.nz} from ${p.x0},${p.z0}`).join('\n'));
