# മിന്നൽ സോമൻ · Minnal Soman: Chapters 1 and 2

A Malayalam village superhero story in three.js. Soman is an ordinary, careful man in Nellikkavu. Then one lightning strike is split between two men.

```
npm install
npm run dev
```

Then open http://localhost:5199. `npm run build` makes the finished site in `dist/`, and `npm test` checks movement, saving, the boss, the voices and that no key leaks.

## Controls

| Key | Action |
|---|---|
| W A S D | walk, ride, steer |
| Shift | run (do not run with a full kettle) |
| E | pick up, put down, punch |
| F | dodge |
| Space | jump, brake a vehicle |
| Q | lightning (Chapter 2) |
| Enter | skip a cutscene |
| Esc | pause, picture quality |
| Shift + R | record the scene to a .webm video |

The camera follows by itself. The mouse is optional. On phones and tablets a stick and buttons appear; in a cutscene, tap anywhere when it asks for a key.

## Scenes

Add `?scene=` and a name to the address to start there.

| Name | What happens | How it closes |
|---|---|---|
| `wake`, `home`, `eat` | Amma calls him to eat. He carries the kettle, steadies the table, brings the plates and finds a letter | A scooter with no brakes |
| `cousins`, `ride` | Shaji and Unni arrive. He drives down to the junction | Half a bridge, in mid air |
| `junction` | Meera at the post office. Bullies at Raghavan's forge | He gives his name for the first time |
| `brawl`, `lucky` | The fist fight, then Vasu and the iron rod | A win he cannot explain |
| `walk`, `cliff` | The walk home under a strange sky. Meera gets into a black car | A spark between his fingers |
| `hook` | Opens the game: the last seconds before the duel | Cut to black, "three days earlier" |
| `follow`, `strike`, `after` | Soman follows Raghavan to the ice factory. Lightning takes both | Lightning on his fingers |
| `town` | Free play: five side missions, six vehicles, traffic, suits | Someone calls from the ice factory |
| `ember`, `forge` | You become Raghavan, who is told a lie. Three side missions | He goes looking for Soman |
| `bridge` | They meet, and the lightning dies when they touch | Tomorrow night, alone |
| `duel`, `bout1`, `clash`, `bout2`, `outro` | The courtyard fight in three cutscenes and two rounds | A third man has it too |
| `scar` | Home | The same mark on Amma's arm |
| `wardrobe` | Five suits each for both men; only the first is unlocked | |

## Saving

The game asks first. After a yes, the place in the story, points, upgrades and missions stay in the browser's local storage. After a no, nothing is written.

## Telegram

Put the username in `src/config.js`. Until then the button says the link is coming soon.

## Folders

| Folder | What it holds |
|---|---|
| `docs/movement` | one file for each of the 15 movement steps, plus the camera |
| `src/motion` | the 15 steps in code |
| `src/game` | camera, fight, scooter, careful carrying |
| `src/actors` | sculpted characters, layered skin, hair, clothes |
| `src/world`, `src/core` | village, weather, water, rendering |
| `src/story` | lines, cutscene director, Chapters 1 and 2, story map |
| `docs/performance.md` | speed on weak devices, measured, and the test checklist |
| `tools` | tests, voice maker, and helpers that play the game by themselves |
| `archive/chuzhali` | the earlier game |

## Voices

`npm run voices` makes any missing line with Sarvam. It reads the key from `.env`, which must stay private. `npm run voices2` records the Chapter 2 lines with Gnani. The lines are in `src/story/script.js`.

Textures and skies: Poly Haven, CC0. Ambient occlusion: n8ao. Fonts: Baloo Chettan 2, Manjari.
