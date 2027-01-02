// Only the page itself comes from Vercel, everything else from Cloudflare (the code: see boot in vite.config.js). Every file also lies on Vercel:
// what Cloudflare does not give in time is taken from there, and after three errors, or one long silence, nothing more is asked of Cloudflare.
// `npm run files` uploads them. Import this before anything that loads.
import * as THREE from 'three';

const HOME = 'https://minnal-soman.tilinbijoykkr1.workers.dev/', WAIT = 6000, MOST = 3, DIRS = /^(textures|people|hdri|pack|voices|faces|lite|peaks|sfx|nadan|flex|relief|basis)\//;
// A background thread does not know where it came from: studio.js sends it all of this.
// Every setting is named by itself: the whole of import.meta.env would differ on Vercel, and with it the name of the built file.
export const far = { here: import.meta.env?.PROD && globalThis.document ? new URL(import.meta.env?.BASE_URL, location.href).href : '', home: import.meta.env?.VITE_FILES || (/\.vercel\.app$/.test(globalThis.location?.hostname) ? HOME : ''), lost: globalThis.noFar ? MOST : 0, got: 0 };
globalThis.gameOn = true;

// A browser starts no background thread from another address, but a thread may import from there.
if (globalThis.document && globalThis.Worker) {
  const Own = globalThis.Worker; globalThis.Worker = class extends Own {
    constructor(u, o) { const a = new URL(u, location.href); if (a.origin === location.origin || a.protocol === 'blob:') super(u, o); else { const b = URL.createObjectURL(new Blob([`import ${JSON.stringify(a.href)};`], { type: 'text/javascript' })); super(b, o); setTimeout(() => URL.revokeObjectURL(b), 60000); } }
  };
}

const there = u => { if (!far.home || !far.here || far.lost >= MOST || typeof u !== 'string') return ''; const a = new URL(u, far.here).href, p = a.startsWith(far.here) ? a.slice(far.here.length) : ''; return DIRS.test(p) ? far.home + p : ''; };

// A file that is missing in both places (a voice not recorded yet) says nothing about Cloudflare, so only silence and server errors count.
export async function grab(u, o) {
  const f = there(u); if (!f) return fetch(u, o);
  const stop = new AbortController(), off = clock(() => stop.abort());
  try { const r = await fetch(f, { ...o, signal: stop.signal }); if (r.ok) { far.got++; return r; } if (r.status !== 404) far.lost++; } catch { far.lost++; } finally { off(); }
  return fetch(u, o);
}

// A slow connection is no reason to ask twice: once Cloudflare has answered anything, a file may take four times as long.
// Silence is enough to stop asking; single errors are counted.
function clock(f) { const end = () => { far.lost = MOST; f(); }; let t = setTimeout(() => { if (far.got) t = setTimeout(end, WAIT * 3); else end(); }, WAIT); return () => clearTimeout(t); }

// And for a picture element; its own onload and onerror are called as always, at the end.
export function show(im, u) {
  const f = there(u); if (!f) { im.src = u; return; }
  const { onload, onerror } = im, put = ok => { off(); im.onload = onload; im.onerror = onerror; if (ok) { far.got++; onload?.call(im); } else { far.lost++; im.src = u; } }, off = clock(() => put(false));
  im.crossOrigin = 'anonymous'; im.onload = () => put(true); im.onerror = () => put(false); im.src = f;
}

// The same for what three.js loads: pictures, packed textures, skies.
if (far.home) for (const L of [THREE.ImageLoader, THREE.FileLoader]) {
  const load = L.prototype.load;
  L.prototype.load = function (u, done, step, fail) {
    const f = there((this.path ?? '') + u); if (!f) return load.call(this, u, done, step, fail);
    let over = false; const path = this.path, near = () => { if (over) return; over = true; off(); far.lost++; this.path = path; load.call(this, u, done, step, fail); }, off = clock(near);
    this.path = undefined; try { return load.call(this, f, x => { if (over) return; over = true; off(); far.got++; done?.(x); }, step, near); } finally { this.path = path; }
  };
}
