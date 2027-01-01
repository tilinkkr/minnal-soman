// Works the engine sounds out beside the game, so no frame waits for them.
import { ENGINES, engineLoop, hornSound } from './engines.js';
onmessage = e => { const k = e.data, loops = (ENGINES[k]?.at || []).map(r => engineLoop(k, r)), horn = hornSound(k); postMessage({ k, loops, horn }, [horn.buffer, ...loops.map(l => l.buffer)]); };
