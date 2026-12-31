// npm run voices [-- --force id id]   Generates every missing line with Sarvam. The key stays in .env.
import fs from 'node:fs'; import { LINES } from '../src/story/script.js';
process.loadEnvFile('.env'); const V4 = 'bulbul:v4-flash', V3 = 'bulbul:v3';
// One voice per character: the first four are native Malayalam personas.
export const VOICES = {
  'സോമൻ': [V4, 'midhun_ml_companion', { pace: 1.05 }], 'അമ്മ': [V4, 'nimisha_ml_companion', { pace: 1.0, pitch: -.12 }], 'മീര': [V4, 'anagha_ml_companion', { pace: .98 }], 'ഉണ്ണി': [V4, 'sreejith_ml_customer', { pace: 1.2, pitch: .12 }],
  'ഷാജി': [V3, 'gokul', { pace: 1.1 }], 'രാഘവൻ': [V3, 'ratan', { pace: .88 }], 'വാസു': [V3, 'kabir', { pace: 1.0 }], 'കോൺട്രാക്ടർ': [V3, 'ashutosh', { pace: .9 }],
};
const force = process.argv.includes('--force'), only = process.argv.slice(2).filter(a => !a.startsWith('--')), dir = 'public/voices/'; fs.mkdirSync(dir, { recursive: true });
const todo = Object.keys(LINES).filter(id => (!only.length || only.includes(id)) && (force || !fs.existsSync(`${dir}${id}.mp3`))); let bad = 0;
async function one(id) { const [who, text] = LINES[id], [model, speaker, o] = VOICES[who];
  for (let k = 0; k < 4; k++) { const r = await fetch('https://api.sarvam.ai/text-to-speech', { method: 'POST', headers: { 'api-subscription-key': process.env.SARVAM_API_KEY, 'content-type': 'application/json' }, body: JSON.stringify({ text, language_code: 'ml-IN', model, speaker, output_audio_codec: 'mp3', speech_sample_rate: 24000, ...o }) });
    if (r.ok) { const b = Buffer.from((await r.json()).audios[0], 'base64'); fs.writeFileSync(`${dir}${id}.mp3`, b); console.log('ok  ', id, speaker, (b.length / 1024).toFixed(0) + ' KB'); return; }
    const t = (await r.text()).slice(0, 260); if (r.status !== 429 && r.status < 500) { console.log('FAIL', id, r.status, t); bad++; return; } await new Promise(q => setTimeout(q, 1500 * (k + 1))); } console.log('FAIL', id, 'retries used up'); bad++; }
const q = [...todo]; await Promise.all([1, 2, 3].map(async () => { while (q.length) await one(q.shift()); })); console.log(`${todo.length - bad} made, ${bad} failed`); process.exitCode = bad ? 1 : 0;
