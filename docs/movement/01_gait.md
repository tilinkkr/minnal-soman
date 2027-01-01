# Step 1: Gait

**What the player sees.** Soman ambles, jogs, creeps with a hot kettle and shuffles in a fight, and his legs never scissor or skip when he changes between them.

## How it works

1. One clock drives every gait. `phase` runs 0 to 1 per full cycle: the left heel lands at 0, the right at 0.5.
2. Each gait is a row of numbers, not a clip. `gaitAt(speed, {careful, combat})` blends rows, so there is always exactly one gait.
3. Walk turns into run between 1.8 and 2.9 m/s. `careful` and `combat` are weights from 0 to 1 laid over that.
4. The clock advances by `speed / stride`, so the feet cover the same ground as the body.
5. When Soman starts walking, the foot he stands on is taken as half-way through its step, so the foot already behind swings at once.
6. In a walk the pelvis rides on the standing leg. `stanceKnee()` says how far that knee should be bent at each moment (a little to take the weight, nearly straight under the body, folding at push-off), and the pelvis is put at the height that gives it. In a run a spring and a bob carry it instead.
7. The pelvis also shifts about 2 cm over whichever foot carries the weight. Standing still, it settles on one leg and then the other.
8. `style.js` bends the gait to the person: step length, foot spacing, arm swing, hip sway, toes out, lean and bent knees. Anyone without an entry gets one from age, build and seed.

## Numbers in the code

| Setting | Value |
|---|---|
| Careful | 0.85 m/s, stride 0.86 m, foot down 70 % of the cycle, lift 5.5 cm |
| Walk | 1.5 m/s, stride 1.42 m, 62 %, lift 6.5 cm |
| Run | 4.6 m/s, stride 2.9 m, 27 %, lift 20 cm |
| Combat | 1.6 m/s, stride 0.95 m, 62 %, hips lowered to 0.85 m |
| Camera height spring | critically damped, omega 6 |

## Where it lives

- `src/motion/gait.js`: `GAITS`, `gaitAt()`, `Gait.update()`, `Gait.foot()`, `stanceKnee()`, `load()`
- `src/motion/style.js`: `styleOf()`, one row per person
- `src/motion/rig.js`: starting phase and pelvis bob

## How it is checked

`npm test` walks 10 s at 1.5 m/s and the feet cover 15.000 m. The pelvis bobs 2.2 cm careful, 5.8 cm walking, 5.8 cm running. Four people walk past: the knee stays under 20 degrees beneath the body, reaches 44 to 72 in the swing, and the pelvis never jolts more than 2 cm in a frame.

## If you want to change the feel

Edit one row of `GAITS`. Raise `duty` for a heavier, older walk; lower it for a bouncier one.
