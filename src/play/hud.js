// What the play grounds show on the screen: the choice of games, a score line, one message, the buttons for a thumb, and the end of a game.
// It is made before the input layer starts, so its buttons are found with the others (any element with data-key acts as that key).
import football from '@tabler/icons/outline/ball-football.svg?raw'; import cricket from '@tabler/icons/outline/cricket.svg?raw'; import chess from '@tabler/icons/outline/chess-knight.svg?raw'; import trophy from '@tabler/icons/outline/trophy.svg?raw'; import leave from '@tabler/icons/outline/door-exit.svg?raw'; import shoe from '@tabler/icons/outline/shoe.svg?raw'; import users from '@tabler/icons/outline/users.svg?raw'; import up from '@tabler/icons/outline/arrow-up-right.svg?raw'; import flat from '@tabler/icons/outline/arrow-bar-right.svg?raw'; import swap from '@tabler/icons/outline/refresh.svg?raw'; import target from '@tabler/icons/outline/target.svg?raw'; import disc from '@tabler/icons/outline/circle-dot.svg?raw'; import paw from '@tabler/icons/outline/paw.svg?raw'; import undo from '@tabler/icons/outline/rotate.svg?raw'; import hand from '@tabler/icons/outline/hand-finger.svg?raw';
const svg = v => '<svg class="ic" aria-hidden="true"' + v.slice(v.indexOf('<svg') + 4).replace(/<!--[^]*?-->/g, '').replace(/ (class|width|height|xmlns)="[^"]*"/g, '').replace(/\s*\n\s*/g, ' ');
export const PI = Object.fromEntries(Object.entries({ football, cricket, chess, trophy, leave, shoe, users, up, flat, swap, target, disc, paw, undo, hand }).map(([k, v]) => [k, svg(v)]));
const $ = s => document.querySelector(s), touch = () => matchMedia('(pointer:coarse)').matches;
export class HUD {
  constructor(spots) { const d = this.d = document.createElement('div'); d.id = 'pl'; d.innerHTML = `
    <div id="plmenu"><header><h2>കളിസ്ഥലം</h2><button class="x" aria-label="Close">✕</button></header><p>കഥ വേണ്ടെങ്കിൽ വെറുതെ കളിക്കാം · Just play, no missions</p><div>${spots.map(s => `<button data-id="${s.id}">${PI[s.icon]}<b>${s.name}</b><em>${s.en}</em><small>${s.note}</small></button>`).join('')}</div></div>
    <div id="plload"><div class="ring"></div><b></b><em></em></div>
    <div id="plscore"><section><i></i><b></b><u></u></section><time></time><section><u></u><b></b><i></i></section></div><div id="plline"></div>
    <div id="plmsg"><b></b><span></span></div><div id="plhelp"></div><div id="plbar"><i></i><u></u></div>
    <button id="plquit" aria-label="Leave">${PI.leave}<span>പുറത്തേക്ക്</span></button>
    <div id="plbtn">${[['KeyE', 'a'], ['KeyF', 'b'], ['Space', 'c']].map(([k, c]) => `<button data-key="${k}" class="${c}"><em></em><span></span></button>`).join('')}</div>
    <div id="pltools"></div><div id="pltap"></div>
    <div id="plend"><div><h2></h2><p></p><strong></strong><nav></nav></div></div>`; document.body.append(d); this.w = {};
    const b = document.createElement('button'); b.id = 'bplay'; b.innerHTML = PI.football + '<span>കളിസ്ഥലം</span>'; b.onclick = () => this.menu(true); $('#title .menu.sm')?.prepend(b); $('#plmenu .x').onclick = () => this.menu(false); $('#plmenu>div').onclick = e => { const q = e.target.closest('button'); if (q) this.onPick(q.dataset.id); }; $('#plquit').onclick = () => this.onQuit(); }
  on(id, v = true) { if (this.w[id] === v) return; this.w[id] = v; $('#' + id).classList.toggle('on', v); }
  text(k, el, v) { if (this.w[k] !== v) { this.w[k] = v; el.textContent = v; } }
  menu(v) { this.on('plmenu', v); }
  loading(s) { this.on('plload', !!s); if (s) { $('#plload b').textContent = s.name; $('#plload em').textContent = s.en; } this.on('plquit', !s); }
  // a, b: [name, colour, score]
  score(a, b, mid) { this.on('plscore', !!a); if (!a) return; const S = this.S ??= [...document.querySelectorAll('#plscore section')]; [a, b].forEach((t, i) => { if (!t) return; this.text('n' + i, S[i].querySelector('b'), t[0]); this.text('s' + i, S[i].querySelector('u'), String(t[2])); if (this.w['c' + i] !== t[1]) { this.w['c' + i] = t[1]; S[i].querySelector('i').style.background = t[1]; } }); this.text('mid', this.M ??= $('#plscore time'), mid); }
  line(t) { this.on('plline', !!t); if (t && this.w.ln !== t) { this.w.ln = t; $('#plline').innerHTML = t; } }
  msg(t, s = '', sec = 1.6) { clearTimeout(this.mt); this.on('plmsg', !!t); if (!t) return; $('#plmsg b').textContent = t; $('#plmsg span').textContent = s; const e = $('#plmsg b'); e.style.animation = 'none'; void e.offsetWidth; e.style.animation = ''; this.mt = setTimeout(() => this.on('plmsg', false), sec * 1000); }
  // One line of help: [key, words]... On a phone the buttons carry their own words, so only the plain words are shown.
  help(list) { this.on('plhelp', !!list); if (!list) return; const h = list.filter(q => !touch() || !q[0]).map(([k, t, p]) => k ? `<span><kbd>${k}</kbd>${t}</span>` : `<span>${touch() && p ? p : t}</span>`).join(''); if (this.w.h !== h) { this.w.h = h; $('#plhelp').innerHTML = h; } if (!h) this.on('plhelp', false); }
  // list: [icon, word] for the big button, the second and the third; null hides one.
  buttons(list) { const k = JSON.stringify(list); if (this.w.b === k) return; this.w.b = k; this.on('plbtn', !!list); [...document.querySelectorAll('#plbtn button')].forEach((b, i) => { const q = list?.[i]; b.classList.toggle('on', !!q); if (q) { b.children[0].innerHTML = PI[q[0]]; b.children[1].textContent = q[1]; b.setAttribute('aria-label', q[1]); } }); }
  // v: how full; a, b: the good part.
  bar(v, a = .8, b = .95) { this.on('plbar', v !== null && v !== undefined); if (v == null) return; const e = this.B ??= $('#plbar'); e.style.setProperty('--v', v.toFixed(3)); if (this.w.ba !== a) { this.w.ba = a; e.style.setProperty('--a', a); e.style.setProperty('--z', b); } }
  // Small buttons at the left: [id, icon, word, fn]
  tools(list) { const e = $('#pltools'); e.innerHTML = ''; this.on('pltools', !!list); for (const [id, ic, t, f] of list || []) { const b = document.createElement('button'); b.id = 'pt-' + id; b.innerHTML = (PI[ic] || '') + `<span>${t}</span>`; b.onclick = f; e.append(b); } }
  // The end of a game, or a choice before one. opts: [word, fn, main]
  end(h, p, pay, opts) { this.on('plend', !!h); if (!h) return; $('#plend h2').textContent = h; $('#plend p').innerHTML = p; $('#plend strong').textContent = pay ? '+' + pay + ' മിന്നൽ പോയിന്റ്' : ''; const n = $('#plend nav'); n.innerHTML = ''; for (const [t, f, m] of opts) { const b = document.createElement('button'); if (m) b.className = 'main'; b.innerHTML = '<span></span>'; b.firstChild.textContent = t; b.onclick = () => { this.end(null); f(); }; n.append(b); } }
  // A clear sheet over the picture, for games played with a finger on a board.
  tap(fn) { const e = $('#pltap'); this.on('pltap', !!fn); e.onpointerdown = e.onpointermove = e.onpointerup = e.onpointercancel = null; if (!fn) return; let id = null; e.onpointerdown = q => { if (id !== null) return; id = q.pointerId; try { e.setPointerCapture(id); } catch { } fn('down', q.clientX, q.clientY); }; e.onpointermove = q => { if (id === null ? q.pointerType === 'mouse' : q.pointerId === id) fn(id === null ? 'hover' : 'move', q.clientX, q.clientY); }; e.onpointerup = q => { if (q.pointerId === id) { id = null; fn('up', q.clientX, q.clientY); } }; e.onpointercancel = q => { if (q.pointerId === id) { id = null; fn('cancel', q.clientX, q.clientY); } }; }
  clear() { this.score(null); this.line(null); this.msg(null); this.help(null); this.buttons(null); this.bar(null); this.tools(null); this.end(null); this.tap(null); this.on('plquit', false); this.on('plload', false); }
}
