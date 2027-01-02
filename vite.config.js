import fs from 'node:fs'; import path from 'node:path'; import { spawn } from 'node:child_process';
// Dev-only: the game can POST a rendered frame here and it lands in captures/.
const capture = {
  name: 'scene-capture', apply: 'serve',
  configureServer(s) {
    s.middlewares.use('/__capture', (req, res) => {
      const name = new URL(req.url, 'http://x').searchParams.get('name') || 'shot';
      if (req.method !== 'POST' || !/^[\w-]{1,60}$/.test(name)) { res.statusCode = 400; return res.end(); }
      const b = []; req.on('data', d => b.push(d)).on('end', () => {
        fs.mkdirSync('captures', { recursive: true });
        fs.writeFileSync(`captures/${name}.jpg`, Buffer.concat(b)); res.end('ok');
      });
    });
  },
};
// Dev-only: reels/studio.js sends rendered reel frames here. Writes only inside reels/_raw and reels/out.
const reels = {
  name: 'reel-studio', apply: 'serve',
  configureServer(s) { const enc = {}, body = q => new Promise(r => { const b = []; q.on('data', d => b.push(d)).on('end', () => r(Buffer.concat(b))); });
    s.middlewares.use('/__reel', async (req, res) => { const u = new URL(req.url, 'http://x').searchParams, p = u.get('p') || '', op = u.get('op'); if (req.method !== 'POST' || !/^[\w-]+(\/[\w-]+)*(\.\w{3,4})?$/.test(p)) { res.statusCode = 400; return res.end(); }
      const b = await body(req); if (op === 'save') { const f = 'reels/_raw/' + p; fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, b); return res.end('ok'); }
      if (op === 'start') { fs.mkdirSync('reels/_raw', { recursive: true }); enc[p] = spawn('ffmpeg', ['-v', 'error', '-y', '-f', 'image2pipe', '-c:v', 'mjpeg', '-framerate', '30', '-i', '-', '-c:v', 'libx264', '-preset', 'medium', '-crf', '16', '-pix_fmt', 'yuv420p', '-color_range', 'tv', '-vf', 'scale=out_range=tv', 'reels/_raw/' + p + '.mp4'], { stdio: ['pipe', 'ignore', 'inherit'] }); return res.end('ok'); }
      const e = enc[p]; if (!e) { res.statusCode = 409; return res.end(); } if (op === 'frame') { if (!e.stdin.write(b)) await new Promise(r => e.stdin.once('drain', r)); return res.end('ok'); }
      e.stdin.end(); e.on('close', c => { delete enc[p]; res.end(String(c)); }); }); },
};
// Published on Vercel, the page is all that comes from there: pictures, style and code are asked of Cloudflare (HOME in src/core/far.js),
// and of Vercel only if Cloudflare says no or stays silent for 6 seconds. Anywhere else the page uses the files beside it.
const boot = {
  name: 'boot', apply: 'build',
  transformIndexHtml: { order: 'post', handler(html, { path: at }) {
    if (!at.endsWith('index.html')) return html; const js = [], css = [], pre = [];
    html = html.replace(/\s*<script type="module"[^>]*src="\.\/([^"]+)"[^>]*><\/script>/g, (_, u) => (js.push(u), '')).replace(/\s*<link rel="(stylesheet|modulepreload)"[^>]*href="\.\/([^"]+)"[^>]*>/g, (_, k, u) => ((k === 'stylesheet' ? css : pre).push(u), ''))
      .replace(/\s*<link rel="preload" as="image"[^>]*>/g, '').replace(/\s*<link rel="icon"[^>]*>/, '');
    if (js.length !== 1 || !css.length) throw new Error('boot: index.html looks different, see vite.config.js');
    const home = process.env.VITE_FILES || fs.readFileSync('src/core/far.js', 'utf8').match(/HOME = '([^']+)'/)[1], on = process.env.VITE_FILES ? 'true' : '/\\.vercel\\.app$/.test(location.hostname)';
    return html.replace('<style>', () => `<script>{
const D = document, far = ${on} ? '${home}' : './', put = (t, a) => new Promise((y, n) => { const e = D.createElement(t); if (a.cors) e.crossOrigin = ''; delete a.cors; Object.assign(e, a, { onload: y, onerror: n }); D.head.append(e); });
const poster = h => { for (const k of ['wide', 'tall']) D.documentElement.style.setProperty('--' + k, 'url(' + new URL(h + 'poster/' + k + '.webp', location.href) + ')'); };
const start = async h => { await Promise.all(${JSON.stringify(css)}.map(u => put('link', { rel: 'stylesheet', cors: 1, href: h + u }))); await import(new URL(h + '${js[0]}', location.href)); };
poster(far); put('link', { rel: 'preload', as: 'image', fetchPriority: 'high', href: far + 'poster/' + (innerWidth > innerHeight ? 'wide' : 'tall') + '.webp' }).catch(() => { if (far !== './') poster('./'); });
put('link', { rel: 'icon', href: far + 'icon.svg' }).catch(() => { }); for (const u of ${JSON.stringify(pre)}) put('link', { rel: 'modulepreload', cors: 1, href: far + u }).catch(() => { });
const near = () => { if (window.gameOn) return; window.noFar = true; return start('./'); };
if (far === './') start(far); else { const stop = new AbortController(), t = setTimeout(() => stop.abort(), 6000);
  fetch(far + '${js[0]}', { signal: stop.signal }).then(r => { clearTimeout(t); if (!r.ok) throw r.status; return r.blob(); }).then(() => start(far)).catch(near); }
}</script><style>`);
  } },
};
export default { base: './', plugins: [capture, reels, boot], server: { port: 5199, strictPort: true, watch: { ignored: ['**/captures/**', '**/reels/_raw/**', '**/reels/out/**', '**/reels/voice/**'] } }, build: { chunkSizeWarningLimit: 1500, rollupOptions: { input: ['index.html', 'cast.html'] } } };
