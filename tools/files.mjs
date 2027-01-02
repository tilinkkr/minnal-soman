// Puts the whole built game on Cloudflare: npm run files (add -- --dry-run to only look). src/core/far.js and vite.config.js ask there first.
// Always do this before publishing to Vercel: the page there asks Cloudflare for the code by its exact name. Once per computer: npx cf@1 auth login
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import { spawnSync } from 'node:child_process';
const run = (c, cwd) => { const s = spawnSync(c, { cwd, stdio: 'inherit', shell: true }).status; if (s) process.exit(s); }, at = path.join(os.tmpdir(), 'minnal-soman-files'), to = path.join(at, 'files');
run('npx vite build');
// Sent from outside the project, so nothing but the built game can be taken along: no keys, no reels.
fs.rmSync(at, { recursive: true, force: true }); fs.mkdirSync(at, { recursive: true }); fs.cpSync('dist', to, { recursive: true });
fs.writeFileSync(path.join(at, 'package.json'), JSON.stringify({ name: 'minnal-soman', private: true, type: 'module' }));
const day = fs.readdirSync(to, { withFileTypes: true }).filter(e => e.isDirectory() && e.name !== 'assets').map(e => `/${e.name}/*\n  Cache-Control: public, max-age=86400, stale-while-revalidate=604800\n`).join('');
fs.writeFileSync(path.join(to, '_headers'), '/*\n  Access-Control-Allow-Origin: *\n/assets/*\n  Cache-Control: public, max-age=31536000, immutable\n' + day);
run('npx --yes cf@1 deploy ./files ' + process.argv.slice(2).join(' '), at);
