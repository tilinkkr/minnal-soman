// Nobody goes through anybody in a scene. After the scene has moved its people, and before their bodies are drawn, whoever stands too close
// is eased apart. In play the same work is done by G.bodies and the fight; this one runs only while a scene has the camera.
// c.near = other (or true): these two are meant to touch for now. People who ride, sit, fly or have been knocked down are left alone.
const GAP = .46, loose = c => c.on && !c.rag.on && c.mode === 'stand' && !c.stay && !c.atk;
export function apart(G, dt, first) {
  const L = G.cast; for (let i = 0; i < L.length; i++) { const a = L[i]; if (!loose(a)) continue; if (G.open && a.near !== true) G.wheels.push(a.pos, .22); /* nor in a parked vehicle */ for (let j = i + 1; j < L.length; j++) { const b = L[j]; if (!loose(b) || a.near === b || b.near === a || a.near === true || b.near === true) continue; let dx = a.pos.x - b.pos.x, dz = a.pos.z - b.pos.z; const g = GAP * ((a.size || 1) + (b.size || 1)) / 2, q = dx * dx + dz * dz; if (q >= g * g || Math.abs(a.pos.y - b.pos.y) > 1.2) continue; let d = Math.sqrt(q); if (d < 1e-3) { dx = Math.cos(a.yaw); dz = -Math.sin(a.yaw); d = 1; } const need = Math.min(g - Math.sqrt(q), first ? 9 : dt * 1.4), wa = a.path && !b.path ? 1 : b.path && !a.path ? 0 : a === G.hero ? 0 : b === G.hero ? 1 : .5; move(G, a, dx / d * need * wa, dz / d * need * wa); move(G, b, -dx / d * need * (1 - wa), -dz / d * need * (1 - wa)); } }
}
function move(G, c, x, z) { if (!x && !z) return; c.pos.x += x; c.pos.z += z; if (!G.churam.on && !G.house.high?.(c.pos)) G.solids.push(c.pos, .2, c.pos.y); }
