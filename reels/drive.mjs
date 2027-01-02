import { createRequire } from 'module'; const require = createRequire('/opt/node22/lib/node_modules/'); const pw = require('playwright');
import http from 'http'; import fs from 'fs'; const PORT = +process.argv[2] || 7000;
const b = await pw.chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const c = await b.newContext({ viewport: { width: 432, height: 768 }, deviceScaleFactor: 2.5, isMobile: true, hasTouch: true });
const p = await c.newPage(); p.setDefaultTimeout(0);
p.on('pageerror', e => console.log('PE', String(e).slice(0, 300))); p.on('console', m => m.type() === 'error' && console.log('CE', m.text().slice(0, 300)));
// the game's real touch interface, without the picture behind it
await p.exposeFunction('__hud', async f => { f = new URL('./_raw/' + f + '.png', import.meta.url).pathname; const x = await p.screenshot({ omitBackground: true, type: 'png' }); fs.mkdirSync(f.replace(/\/[^/]*$/, ''), { recursive: true }); fs.writeFileSync(f, x); });
await p.goto('http://localhost:5199/?q=0'); console.log('loaded');
http.createServer((q, r) => { let s = ''; q.on('data', d => s += d).on('end', async () => { try { r.end(JSON.stringify(await p.evaluate(s)) ?? 'null'); } catch (e) { r.end('ERR ' + String(e).slice(0, 900)); } }); }).listen(PORT);
