// Dev helper, run in the page: await (await import('/tools/bake-people.js')).bake(['dasan'])  -> captures/people_dasan.jpg, really a gzip;
// `node tools/take-people.mjs` then moves them into public/people/<name>.bin.
export async function bake(keys) { const V = await import('/src/actors/villagers.js'), out = []; for (const k of keys) { const b = await V.bakeOne(k); await fetch('/__capture?name=people_' + k, { method: 'POST', body: b }); out.push(k + ' ' + Math.round(b.size / 1024) + 'kB'); } return out; }
