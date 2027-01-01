# 17. The scene camera

`src/game/cine.js` films every cut scene, in the chapters and in the missions. It behaves like one motion-controlled arm on a film set: a scene says
where it would like the lens to be, and the arm works out how to get there without cutting, without touching anybody, and with the right people in the
picture on the screen that is in front of the player.

## What a scene may ask for

`S.shot({ from, to, look, dur, fov })` is written for a 16:9 laptop. These are optional:

| Option | Meaning |
|---|---|
| `cut: 1` | Start with a hard cut. For a jump in time or place, or when somebody has to be moved in view. |
| `move: s` | Seconds the arm takes to reach this shot. Normally worked out from the distance and the turn. |
| `follow: 0..1` | How much the lens travels with the person in `look`. 1 when one person is filmed alone and no path is given. |
| `keep: [a, b]` | People or points that must stay in the picture. Normally found from the 16:9 framing. |
| `near: person` or `true` | An intended close shot over a shoulder: the lens does not back away from that person. |
| `eyes: 1` | Through somebody's own eyes. The arm leaves it alone, and the shot after it starts with a cut. |

`person.near = other` (or `true`) says that two people are meant to touch; otherwise `src/game/apart.js` keeps standing people 46 cm apart, and out
of parked vehicles, for as long as a shot runs.

## Rules of the arm

1. **Travel, not cut.** Within 9 m, with a clear way, the lens swings round the person it films. It starts and stops with no jerk (a minimum-jerk curve).
2. **A limit on turning.** 2.7 rad/s. A faster turn takes longer instead.
3. **A clear way.** Fifteen points of the way are tested against walls, ground, vehicles and people. A wider or higher arc is tried next, and a cut is the last choice.
4. **A leash.** Filming somebody who walks, the lens goes along sideways, and towards or away keeps 72 to 122 % of the distance it began with.
5. **A steady head.** The nod of a walking head is taken out of the picture.
6. **Nobody walks through the lens.** It gives way at 40 cm.
7. **A moved person is not chased.** If the scene puts the filmed person somewhere else for the next shot, the old view holds until that shot comes.

`G.dir.cine.jumped` is true in a frame that began with a cut. Depth of field and shadows use it to start afresh, and glide with the lens otherwise.

## One row for each kind of screen

`SCREENS` in `cine.js`. The row is chosen again every frame, so turning the phone works in the middle of a scene.

| | laptop | phone held sideways | phone held upright |
|---|---|---|---|
| Lens | as written | 10 % closer on a face | wider, then the arm backs off, until everybody fits |
| Height of the face | as written | raised 5.5 % over the subtitles | raised 13 % |
| Sway of a held camera | full | 60 % | 60 % |

## Checking

Open the game with `?audit=1` and run `tools/cutscenes.js` in the page; its header says how. It plays a scene and lists people inside people or things, a
lens inside something, a face that is covered or out of the picture, hard cuts, and turns faster than 200 degrees a second. Things it reports that are meant:
hands on a handlebar or on the sewing table, and Raghavan's iron rings. Vehicles and walkers that move are read where they stood when the scene came near.
