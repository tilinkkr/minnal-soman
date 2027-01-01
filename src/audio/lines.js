// The name of the recording of a line that is written whole in a mission: worked out from its words, so a changed line never plays an old voice.
export const voiceId = ml => { let h = 2166136261; for (const c of ml) { h ^= c.codePointAt(0); h = Math.imul(h, 16777619); } return 'm_' + (h >>> 0).toString(36); };
