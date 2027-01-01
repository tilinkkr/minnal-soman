// All Malayalam in the game, out to text files for correction and back in again.
//   node tools/texts.mjs out    writes docs/text/1_spoken_lines.txt and docs/text/2_screen_words.txt
//   node tools/texts.mjs in     reads them and puts every changed NEW line into the code (dry run without --yes)
// A folder after out/in keeps one complete file there instead: node tools/texts.mjs out docs/malayalam
import fs from 'node:fs'; import path from 'node:path'; import { pathToFileURL } from 'node:url';
const ONE = process.argv.slice(3).find(x => !x.startsWith('-')), DIR = ONE || 'docs/text', A = ONE ? `${DIR}/all_malayalam.txt` : `${DIR}/1_spoken_lines.txt`, B = ONE ? A : `${DIR}/2_screen_words.txt`, KEY = `${DIR}/.old.json`, ML = /[\u0d00-\u0d7f]/, SCRIPT = 'src/story/script.js';
const walk = d => fs.readdirSync(d, { withFileTypes: true }).flatMap(e => e.isDirectory() ? walk(path.join(d, e.name)) : path.join(d, e.name).replace(/\\/g, '/'));
const files = () => [...walk('src').filter(f => /\.(js|css)$/.test(f) && f !== SCRIPT && !f.endsWith('audio/audio.js')), 'index.html'];
const WHERE = [[/ui\.js|screens|index\.html|style/, 'MENUS, BUTTONS AND HINTS'], [/tasks|fight|boss|sky|vehicle|audio|traffic/, 'DURING PLAY: MISSIONS, FIGHTS, VEHICLES'], [/chapter|graph/, 'STORY: AIMS, WARNINGS, SCENE NAMES'], [/suits|character/, 'COSTUMES'], [/world|props|village|town|court/, 'BOARDS AND SIGNS IN THE WORLD'], [/./, 'OTHER']];
// Pieces of text between quotes, tags and ${...}: only what a reader sees.
const pieces = s => { const out = new Set(); for (const line of s.split('\n')) { const code = line.replace(/(^|[^:'"])\/\/.*$/, '$1'); for (const m of code.matchAll(/'(?:[^'\\]|\\.)*'|"(?:[^"\\]|\\.)*"|`(?:[^`\\]|\\.)*`|>[^<>{};]+</g)) for (const p of m[0].slice(1, -1).split(/<[^>]*>|\$\{[^}]*\}/)) { const t = p.trim(); if (ML.test(t) && !/[{}]|=>/.test(t)) out.add(t); } } return out; };
const esc = s => s.replace(/\\/g, '').replace(/'/g, "\\'");
if (process.argv[2] === 'out') {
  fs.mkdirSync(DIR, { recursive: true }); const { LINES } = await import(pathToFileURL(SCRIPT)); const src = fs.readFileSync(SCRIPT, 'utf8'); const old = { a: {}, b: {} };
  let n = 0, a = '\ufeffMINNAL SOMAN: SPOKEN LINES\n\nChange only the lines that start with NEW. Leave the [names] and OLD lines as they are.\nA changed line also needs its voice recorded again.\n';
  const head = []; for (const m of src.matchAll(/^\s*\/\/ (.+)$|^\s*(\w+): \[/gm)) head.push(m[1] ? { h: m[1] } : { id: m[2] });
  for (const q of head) { if (q.h) { a += `\n\n==== ${q.h} ====\n`; continue; } const l = LINES[q.id]; if (!l) continue; n++; old.a[q.id] = l[1]; a += `\n[${q.id}]  ${l[0]}  (${l[2]})\nOLD: ${l[1]}\nNEW: ${l[1]}\n`; }
  const who = [...new Set(Object.values(LINES).map(l => l[0]))]; old.n = {}; a += '\n\n==== NAMES OF THE SPEAKERS ====\n'; who.forEach((w, i) => { old.n['name' + (i + 1)] = w; a += `\n[name${i + 1}]\nOLD: ${w}\nNEW: ${w}\n`; });
  const seen = new Map(); for (const f of files()) for (const t of pieces(fs.readFileSync(f, 'utf8'))) { if (!seen.has(t)) seen.set(t, []); seen.get(t).push(f); }
  let b = '\ufeffMINNAL SOMAN: WORDS ON THE SCREEN\n\nChange only the lines that start with NEW. Leave the [numbers] and OLD lines as they are.\nKeep these short: they sit on buttons and small boxes.\n', k = 0;
  for (const [re, name] of WHERE) { const L = [...seen].filter(([, f]) => WHERE.find(w => w[0].test(f[0]))[1] === name); if (!L.length) continue; b += `\n\n==== ${name} ====\n`; for (const [t] of L) { k++; old.b[k] = t; b += `\n[${k}]\nOLD: ${t}\nNEW: ${t}\n`; } }
  if (ONE) fs.writeFileSync(A, a + '\n\n' + b.slice(1)); else { fs.writeFileSync(A, a); fs.writeFileSync(B, b); } fs.writeFileSync(KEY, JSON.stringify(old, null, 1)); console.log(n, 'spoken lines,', k, 'screen texts');
} else {
  const old = JSON.parse(fs.readFileSync(KEY, 'utf8')), yes = process.argv.includes('--yes'), read = f => [...fs.readFileSync(f, 'utf8').matchAll(/^\[([^\]]+)\][^\n]*\r?\n(?:OLD:[^\n]*\r?\n)?NEW:[ \t]*([^\r\n]*)/gm)].map(m => [m[1], m[2].trim()]); let ch = 0, bad = []; const voices = [], put = (f, o, t) => { const s = fs.readFileSync(f, 'utf8'); if (!s.includes(o)) return false; if (yes) fs.writeFileSync(f, s.split(o).join(t)); return true; };
  for (const [id, t] of read(A)) if (old.a[id] && t && t !== old.a[id]) { const o = `'${esc(old.a[id])}'`; if (put(SCRIPT, o, `'${esc(t)}'`)) { ch++; voices.push(id); } else bad.push(id); }
  for (const [id, t] of read(A)) if (old.n?.[id] && t && t !== old.n[id]) put(SCRIPT, `['${esc(old.n[id])}',`, `['${esc(t)}',`) ? ch++ : bad.push(id);
  // Longest first, so a short word never changes part of a longer sentence before that sentence has had its turn.
  for (const [id, t] of read(B).sort((x, y) => (old.b[y[0]] || '').length - (old.b[x[0]] || '').length)) if (old.b[id] && t && t !== old.b[id]) { let hit = 0; for (const f of files()) { const s = fs.readFileSync(f, 'utf8'), e = old.b[id].replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), r = new RegExp(`(?<![\\u0d00-\\u0d7f])${e}(?![\\u0d00-\\u0d7f])`, 'g'); if (r.test(s)) { hit++; if (yes) fs.writeFileSync(f, s.replace(r, () => t.replace(/'/g, '\u2019'))); } } hit ? ch++ : bad.push(id); }
  console.log(ch, yes ? 'texts changed' : 'texts would change (add --yes)', bad.length ? 'not found: ' + bad.join() : ''); if (voices.length) console.log('record again:', voices.join(' '));
}
