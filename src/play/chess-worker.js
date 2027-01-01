// The chess player thinks here, away from the picture, so the game never stops while he does.
import { Chess, think } from './chess.js'; onmessage = e => { const { id, moves, level } = e.data, c = new Chess(); for (const m of moves) c.play(m); postMessage({ id, move: think(c, level) }); };
