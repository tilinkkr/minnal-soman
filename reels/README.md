# Reels

Finished videos are in `out/`, post text is in `captions.md` (reels 1-5) and `captions_batch2.md` (reels 6-10, and the order for posting all ten) and `captions_batch3.md` (reels 11-14, where the characters talk to the viewer) and `captions_batch4.md` (reels 15-18, the fight in the sky, with the play link).

| File | What it does |
|---|---|
| `script.js` | Narration (spoken text and on-screen text), which voice reads it, and its feeling. Reels 1-5: Sarvam. Reels 6-14: Gnani, with expression tags such as `<whispers>` in `TAGS` |
| `voices.mjs` | `node reels/voices.mjs --force r1_hook` re-records a line (needs `SARVAM_API_KEY` or `GNANI_API_KEY` in `.env`) |
| `lips.py` | `python reels/lips.py` after any new recording for reels 11-18: works out the mouth shape for every frame and when each word starts (`voice/lips.json`) |
| `music/song.mp3` | The song under reels 11-18 (not in the repository). Cuts follow its beat, and each reel's drop shot lands on the song's drop |
| `timeline.js` | Shots, cameras and timing for each reel |
| `studio.js` | Films the running game frame by frame, then adds captions and effects |
| `sound.py` | Music, sound effects, voices and the final file |

To remake reel 1: run `npm run dev`, open the game, and in the browser console:
`S = await import('/reels/studio.js'); S.job(async () => { await S.shoot('r1'); await S.compose('r1') })`
When `S.st.msg` says DONE, run `python reels/sound.py r1`. Takes about 4 minutes and 1 GB of temporary files in `reels/_raw/`, which can be deleted afterwards.
