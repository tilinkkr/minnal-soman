# Step 1: Gait

**What the player sees.** Soman ambles, jogs, creeps with a hot kettle and shuffles in a fight, and his legs never scissor or skip when he changes between them.

## How it works

1. One clock drives every gait. `phase` runs 0 to 1 per full cycle: the left heel lands at 0, the right at 0.5.
2. Each gait is a row of numbers, not a clip. `gaitAt(speed, {careful, combat})` blends rows, so there is always exactly one gait.
3. Walk turns into run between 2.0 and 3.8 m/s. `careful` and `combat` are weights from 0 to 1 laid over that.
4. The clock advances by `speed / stride`, so the feet cover the same ground as the body.
5. When Soman starts walking, the phase is set so the foot that is already behind lifts first.
6. Pelvis height follows a critically damped spring, then a small bob is added on top.

## Numbers in the code

| Setting | Value |
|---|---|
| Careful | 0.85 m/s, stride 0.86 m, foot down 70 % of the cycle, lift 5.5 cm |
| Walk | 1.5 m/s, stride 1.28 m, 62 %, lift 7.5 cm |
| Run | 4.6 m/s, stride 2.9 m, 29 %, lift 20 cm |
| Combat | 1.6 m/s, stride 0.95 m, 62 %, hips lowered to 0.85 m |
| Camera height spring | critically damped, omega 6 |

## Where it lives

- `src/motion/gait.js`: `GAITS`, `gaitAt()`, `Gait.update()`, `Gait.foot()`
- `src/motion/rig.js`: starting phase and pelvis bob

## How it is checked

`npm test` walks 10 s at 1.5 m/s and the feet cover 15.000 m. The pelvis bobs 1.9 cm careful, 5.0 cm walking, 11.2 cm running.

## If you want to change the feel

Edit one row of `GAITS`. Raise `duty` for a heavier, older walk; lower it for a bouncier one.
