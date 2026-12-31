# Step 13: Inertialization

**What the player sees.** Sitting to standing, guard to punch, lying to getting up: no pops and no mushy cross-fades.

## How it works

1. On a change, the new pose starts at once. Only the difference from the old pose is remembered.
2. That difference and its speed are faded to zero with a fifth-degree curve.
3. Only one pose is calculated per frame, so a change costs almost nothing.
4. If the body is already moving toward the new pose, the fade shortens so it cannot overshoot.

## Numbers in the code

| Setting | Value |
|---|---|
| Sit, stand, ride | 0.42 s |
| New acting pose | 0.34 s |
| Take-off / landing / roll | 0.10 / 0.12 / 0.18 s |
| Getting up after a fall | 0.50 s |
| Jolt when the rod hits the live pole | 0.08 s |

## Where it lives

- `src/motion/inertial.js`: `quintic()`, `Inertial`
- `src/motion/rig.js`: `inU` for the upper body, `inL` for the legs

## How it is checked

`npm test`: a 117 degree change moves only 0.1 degree on its first frame, and the curve never crosses zero.

## If you want to change the feel

Call `rig.inU.begin(seconds)` when you add a move of your own.
