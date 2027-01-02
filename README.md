# മിന്നൽ സോമൻ · Minnal Soman: Chapters 1 and 2

A Malayalam village superhero story in three.js. Soman is an ordinary, careful man in Nellikkavu. Then one lightning strike is split between two men.

Play it: https://minnal-soman.vercel.app

```
npm install
npm run dev
```

Then open http://localhost:5199. `npm run build` makes the finished site in `dist/`, `npm run test:all` plays the whole game by itself at laptop and phone size and lists what collides or breaks (it needs Playwright), and `npm test` checks movement, saving, the boss, the voices, the games of the play grounds and that no key leaks.

## Controls

| Key | Action |
|---|---|
| W A S D | walk, ride, steer |
| Shift | run |
| E | pick up, put down, punch |
| F | dodge |
| Space | jump, brake a vehicle |
| H | horn or bell, while driving |
| Q | lightning (Chapter 2) |
| Enter | skip a cutscene |
| Esc | pause, picture quality |
| Shift + R | record the scene to a .webm video |

In the sky fight: W flies towards him, Shift flies faster, Space and C go up and down, E dashes in and punches (or sends a fireball back), F dodges, Q throws lightning. The thin bar is energy: see `docs/movement/16_flight_and_energy.md`.

The camera follows by itself. The mouse is optional.

On phones and tablets, put a thumb anywhere on the left side for the stick; the buttons on the right change with the scene (walking, riding, fighting, flying). In a cutscene, tap anywhere when it asks for a key. Hints stay in a narrow column on the left so the view is clear.

## Scenes

Add `?scene=` and a name to the address to start there.

| Name | What happens | How it closes |
|---|---|---|
| `wake`, `home`, `palm`, `eat` | The goat steals his love letter to Meera; from the top of a palm he sees strangers measuring the land; breakfast and another letter | A scooter with no brakes |
| `cousins`, `ride` | Shaji and Unni arrive. He drives down to the junction | Half a bridge, in mid air |
| `junction` | Meera at the post office. Bullies at Raghavan's forge | He gives his name for the first time |
| `brawl`, `lucky` | The fist fight, then Vasu and the iron rod | A win he cannot explain |
| `vadam`, `vallam` | The festival: tug of war with Raghavan as anchor, then the snake boat race. The love letter stays in his pocket | "Tell me tomorrow" |
| `walk`, `cliff` | The walk home under a strange sky. He turns back with a letter for Meera, and sees her with the contractor | His face in the rain |
| `hook` | Opens the game: the last seconds before the duel | Cut to black, "three days earlier" |
| `kunnu`, `minnal_s` | Soman climbs Karimpara alone, to cry over Meera and the letter he never gave her. Half a bolt finds him | The other half falls on the town |
| `marunnu`, `minnal_r`, `after` | The same hour as Raghavan: he runs home with Lakshmi's medicine and the red half finds him in his own yard. Somebody leaves Soman's hat there | Lightning on Soman's fingers |
| `town` | Free play: five side missions, ten vehicles to drive, traffic, suits | Someone calls from the ice factory |
| `football`, `cricket`, `hall` | Play without missions: football in a harvested paddy field, two-over cricket, and an auditorium with chess, carrom and goats and tigers | The score, then once more or out |
| `badminton`, `kabaddi`, `fishing`, `balloon` | More to play without missions: singles to seven points, ten raids, six casts from a jetty, fifteen shots at a festival stall | The score, then once more or out |
| `nadu` | Open country: six panchayats, seventeen missions, three of them long ones in five or six parts, free roaming | Opened from the title, without the story |
| `garage` | Free play, starting at the garage: rent, buy, test drive | |
| `ember`, `forge` | You become Raghavan, who is told a lie. Three side missions | He goes looking for Soman |
| `bridge` | They meet, and the lightning dies when they touch | Tomorrow night, alone |
| `duel`, `bout1`, `clash`, `bout2`, `rise`, `sky`, `fall`, `outro` | The courtyard fight in two rounds, then the third in the storm above it | A third man has it too |
| `scar` | Home | The same mark on Amma's arm |
| `wardrobe` | Five suits each for both men; only the first is unlocked | |

## Characters

`/cast.html` shows every person from the concept sheets in a courtyard at dusk, one at a time; drag to turn, pinch or scroll to come closer. `?who=sajan` opens one of them. Each person is a few lines of data in `src/actors/townsfolk.js` or `src/actors/legends.js`: face, build, clothes, what they carry and how they stand. The pieces they wear are in `src/actors/outfit.js`. Creases, weave, stains and lacquer are in `src/actors/surface.js`, and `marks` on a person places the stains. Where the townspeople stand is in `src/world/residents.js`.

`src/actors/roles.js` says who plays whom in the story. `G.rag` is Raghavan as he looks in the current chapter: `G.smith` before the lightning, `G.kanal` after it.

Their faces come from Blender. `tools/people/faces.py` describes each one (age, build, face shape, skin tone, hair, beard), `tools/people/fit` holds the shape measured from the drawing (`tools/people/match` says how), `tools/people/run.sh` makes them again and writes `public/faces`, and `src/actors/people.js` loads them, about 180 KB a person. If a file does not load, the person keeps a face sculpted in code. Clothes, hands and movement are the same as for the rest of the cast.

## Saving

The game asks first. After a yes, the place in the story, points, upgrades and missions stay in the browser's local storage. After a no, nothing is written.

## Telegram

Put the username in `src/config.js`. Until then the button says the link is coming soon.

## Versions

`CHANGELOG.md` lists what changed in each version. `main` always holds the working game; try bigger things, such as a new chapter, on a branch first (`git switch -c chapter-3`). `git switch --detach v0.2.0` opens an old version and `git switch main` comes back.

## Folders

| Folder | What it holds |
|---|---|
| `docs/movement` | one file for each of the 15 movement steps, plus the camera and flight |
| `src/motion` | the 15 steps in code |
| `src/game` | camera, fight, scooter, careful carrying |
| `src/actors` | sculpted characters, layered skin, hair, clothes |
| `src/world`, `src/core` | village, weather, water, rendering |
| `src/play` | the play grounds: football, cricket, badminton, kabaddi, fishing, balloon shooting, chess, carrom, goats and tigers |
| `src/story` | lines, cutscene director, Chapters 1 and 2, story map |
| `docs/performance.md` | speed on weak devices, measured, and the test checklist |
| `docs/play-grounds.md` | all the games: rules, controls, how to add one |
| `docs/shop.md` | the other things Minnal points buy: snacks, things for the yard, fireworks, suits, paint |
| `docs/garage.md` | the garage: prices, rules, and how games pay Minnal points |
| `docs/vehicles.md` | the ten vehicles: how they are modelled and how to look at one |
| `tools` | tests, voice maker, and helpers that play the game by themselves |
| `archive/chuzhali` | the earlier game |

## Voices

`npm run voices` makes any missing line with Sarvam. It reads the key from `.env`, which must stay private. `npm run voices2` records the Chapter 2 lines with Gnani. The lines are in `src/story/script.js`.

Textures and skies: Poly Haven, CC0. Base human, skins, eyelashes and teeth for the faces: MakeHuman (Data Collection AB, Joel Palmius, Jonas Hauquier and the MakeHuman community), CC0. Ambient occlusion: n8ao. Fonts: Baloo Chettan 2, Manjari.
