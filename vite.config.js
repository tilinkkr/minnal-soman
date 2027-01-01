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
export default { base: './', plugins: [capture, reels], server: { port: 5199, strictPort: true, watch: { ignored: ['**/captures/**', '**/reels/_raw/**', '**/reels/out/**', '**/reels/voice/**'] } }, build: { chunkSizeWarningLimit: 1500, rollupOptions: { input: ['index.html', 'cast.html'] } } };
