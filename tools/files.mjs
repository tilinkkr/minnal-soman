// Puts the heavy files of public/ on Cloudflare, where src/core/far.js looks for them first: npm run files (add -- --dry-run to only look).
// Do this before publishing to Vercel whenever one of them changed. Once per computer: npx cf@1 auth login
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import { spawnSync } from 'node:child_process';
const dirs = fs.readFileSync('src/core/far.js', 'utf8').match(/DIRS = \/\^\(([\w|]+)\)/)[1].split('|'), at = path.join(os.tmpdir(), 'minnal-soman-files'), to = path.join(at, 'files');
// Built outside the project, so nothing else can be taken along: no keys, no reels.
fs.rmSync(at, { recursive: true, force: true }); fs.mkdirSync(to, { recursive: true }); for (const d of dirs) fs.cpSync('public/' + d, path.join(to, d), { recursive: true });
fs.writeFileSync(path.join(at, 'package.json'), JSON.stringify({ name: 'minnal-soman', private: true, type: 'module' }));
fs.writeFileSync(path.join(to, '_headers'), '/*\n  Access-Control-Allow-Origin: *\n  Cache-Control: public, max-age=86400, stale-while-revalidate=604800\n');
process.exit(spawnSync('npx --yes cf@1 deploy ./files ' + process.argv.slice(2).join(' '), { cwd: at, stdio: 'inherit', shell: true }).status ?? 1);
