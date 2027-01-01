// A thumb never points exactly up. On foot, anything close to straight ahead counts as straight ahead, and the angle grows back to its
// true value by the time the stick points sideways; otherwise a small slant would keep the hero turning and the camera beside him. Angles in radians from "up".
const AHEAD = .24, TRUE = 1.3;
export function steer(x, y) { const a = Math.atan2(x, y), b = Math.abs(a); if (b >= TRUE || !x) return { x, y }; const t = Math.max(0, (b - AHEAD) / (TRUE - AHEAD)), k = a * t * t * (3 - 2 * t), l = Math.hypot(x, y); return { x: Math.sin(k) * l, y: Math.cos(k) * l }; }
// Keyboard, mouse and touch all reduce to the same intents.
export class Input {
  constructor(el) {
    this.px = this.py = 0; this.sx = this.sy = 0; this.sens = 1;
    this.keys = new Set(); this.hit = new Set(); this.yaw = 0; this.pitch = .12; this.touch = { x: 0, y: 0 }; this.el = el; this.lookEnabled = false; this.moved = false; this.pedals = false; const buzz = () => { try { navigator.vibrate?.(9); } catch { } };
    addEventListener('keydown', e => { if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) e.preventDefault(); if (!e.repeat) this.hit.add(e.code); this.keys.add(e.code); });
    addEventListener('keyup', e => this.keys.delete(e.code));
    for (const t of ['gesturestart', 'dblclick']) document.addEventListener(t, e => e.preventDefault()); document.addEventListener('touchmove', e => { if (e.cancelable && !e.target.closest?.('.page,.wp')) e.preventDefault(); }, { passive: false }); // no pinch zoom, no page pull
    let drag = null; const clear = () => { this.keys.clear(); this.touch.x = this.touch.y = 0; drag = null; };
    addEventListener('blur', clear); document.addEventListener('visibilitychange', clear);
    addEventListener('contextmenu', e => { if (matchMedia('(pointer:coarse)').matches) e.preventDefault(); });
    el.addEventListener('pointerdown', e => { if (!drag || e.pointerType === 'mouse') drag = [e.pointerId, e.clientX, e.clientY]; const B = document.body, P = document.querySelector('#prompt.on'), T = B.dataset.tap || P?.dataset.key; if (e.pointerType !== 'mouse' && B.classList.contains('cine') && T) { this.hit.add(T); buzz(); } // cutscenes hide the buttons, so a tap anywhere is the key they ask for
      if (e.pointerType === 'mouse' && e.button === 0 && document.pointerLockElement === el) this.hit.add('Mouse0'); if (this.lookEnabled && e.pointerType === 'mouse') el.requestPointerLock?.()?.catch?.(() => {}); });
    addEventListener('pointermove', e => {
      if (!this.lookEnabled) return;
      if (document.pointerLockElement === el) this.look(e.movementX, e.movementY);
      else if (drag && e.pointerId === drag[0]) { this.swipe(e, drag); drag[1] = e.clientX; drag[2] = e.clientY; }
    });
    for (const t of ['pointerup', 'pointercancel']) addEventListener(t, e => { if (drag?.[0] === e.pointerId) drag = null; });
    // The stick comes to the thumb: it appears wherever the left side is touched, and follows if the thumb slides past its edge.
    const pad = document.querySelector('#pad'), stick = document.querySelector('#stick');
    if (pad) {
      const R = 54, DEAD = .16; let id = null, cx = 0, cy = 0;
      const show = (x, y) => { stick.style.setProperty('--x', x); stick.style.setProperty('--y', y); };
      const off = e => { if (e && e.pointerId !== id) return; id = null; this.touch.x = this.touch.y = 0; show(0, 0); pad.classList.remove('live'); stick.style.left = stick.style.top = stick.style.bottom = ''; };
      const mv = e => { let x = (e.clientX - cx) / R, y = (e.clientY - cy) / R, l = Math.hypot(x, y); if (l > 1.25) { const q = (l - 1.25) * R / l; cx += x * q; cy += y * q; place(); x *= 1.25 / l; y *= 1.25 / l; l = 1.25; } const m = Math.min(1, l), k = m <= DEAD ? 0 : (m - DEAD) / (1 - DEAD) / l; this.touch.x = x * k; this.touch.y = y * k; show(x / Math.max(1, l), y / Math.max(1, l)); };
      const place = () => { stick.style.left = cx - 62 + 'px'; stick.style.top = cy - 62 + 'px'; stick.style.bottom = 'auto'; };
      pad.addEventListener('pointerdown', e => { if (id !== null) return; id = e.pointerId; try { pad.setPointerCapture(id); } catch { } cx = Math.max(66, e.clientX); cy = Math.min(innerHeight - 66, e.clientY); place(); pad.classList.add('live'); mv(e); });
      pad.addEventListener('pointermove', e => { if (e.pointerId === id) mv(e); });
      for (const t of ['pointerup', 'pointercancel', 'lostpointercapture']) pad.addEventListener(t, off);
      addEventListener('blur', () => off());
    }
    // Buttons answer on touch, not on release. A finger that presses and then slides also turns the view, so nothing has to be let go to look around.
    for (const b of document.querySelectorAll('[data-key]')) {
      let at = null, far = false; const key = () => b.dataset.key; let held = null;
      b.addEventListener('pointerdown', e => { if (held) return; try { b.setPointerCapture(e.pointerId); } catch { } held = key(); this.hit.add(held); this.keys.add(held); b.classList.add('dn'); at = [e.pointerId, e.clientX, e.clientY]; far = false; if (e.pointerType !== 'mouse') buzz(); });
      b.addEventListener('pointermove', e => { if (!at || e.pointerId !== at[0] || e.pointerType === 'mouse' || !this.lookEnabled) return; if (!far && Math.hypot(e.clientX - at[1], e.clientY - at[2]) < 14) return; if (far) this.swipe(e, at); far = true; at[1] = e.clientX; at[2] = e.clientY; });
      for (const t of ['pointerup', 'pointercancel', 'lostpointercapture']) b.addEventListener(t, e => { if (!at || e.pointerId !== at[0]) return; this.keys.delete(held); held = at = null; b.classList.remove('dn'); });
    }
  }
  // A thumb has far less room than a mouse: half a phone's width turns the view a quarter circle, whatever the phone.
  swipe(e, d) { const k = e.pointerType === 'mouse' ? 1 : 1.25 / (Math.min(innerWidth, 900) * .5 * .0026); if (k === 1) return this.look(e.clientX - d[1], (e.clientY - d[2]) * .8); this.px += (e.clientX - d[1]) * k * this.sens; this.py += (e.clientY - d[2]) * k * .8 * this.sens; this.moved = true; }
  // Fingers report in uneven jumps. The view takes up what they moved over about 40 ms, and the stick glides to where the thumb is, so neither ever steps.
  tick(dt) { const q = 1 - Math.exp(-dt / .04), x = this.px * q, y = this.py * q; if (Math.abs(this.px) + Math.abs(this.py) > .01) { this.px -= x; this.py -= y; this.look(x, y); this.moved = true; } const T = this.touch, k = T.x || T.y ? 1 - Math.exp(-dt / .035) : 1; this.sx += (T.x - this.sx) * k; this.sy += (T.y - this.sy) * k; }
  look(dx, dy) { if (Math.abs(dx) + Math.abs(dy) > 1) this.moved = true; this.yaw -= dx * .0026; this.pitch = Math.min(.7, Math.max(-.25, this.pitch + dy * .0022)); }
  pressed(c) { return this.hit.has(c); }
  held(c) { return this.keys.has(c); }
  axis() {
    const k = c => this.keys.has(c) ? 1 : 0;
const c = v => Math.max(-1, Math.min(1, v)), T = { x: this.sx, y: this.sy }; // with pedals on screen the stick only steers
    return { x: c(k('KeyD') + k('ArrowRight') - k('KeyA') - k('ArrowLeft') + T.x), y: c(k('KeyW') + k('ArrowUp') - k('KeyS') - k('ArrowDown') - (this.pedals ? 0 : T.y)), run: k('ShiftLeft') || k('ShiftRight') || this.fast() };
  }
  // A thumb never holds the very edge. Once he runs he keeps running until it clearly comes back, or he would stutter between a run and a walk.
  fast() { const m = Math.hypot(this.touch.x, this.touch.y); return this.ran = m > (this.ran ? .62 : .90); }
  // The same, for somebody on foot: only the thumb stick is straightened, keys already point where they say.
  walk() { const a = this.axis(), T = this.touch; return T.x || T.y ? Object.assign(a, steer(a.x, a.y)) : a; }
  endFrame() { this.hit.clear(); }
}
