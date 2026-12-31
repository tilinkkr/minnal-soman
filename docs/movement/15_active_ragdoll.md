# Step 15: Active ragdoll

**What the player sees.** A light hit snaps the head and the body recovers. A heavy hit drops the man, he shields himself as he falls, and he gets up again.

## How it works

1. Light hits use `Flinch`. The struck parts are pushed, and springs pull them back. For 220 ms those springs run at a quarter strength.
2. Heavy hits use `Ragdoll`. The body becomes 16 points joined by fixed lengths, with gravity and the ground.
3. The points still pull weakly toward a protective pose, so he falls like a person and not like a sack.
4. When he is still, the character is moved under the fallen body, and step 13 blends him up into a crouch.
5. Beaten men stay down.

## Numbers in the code

| Setting | Value |
|---|---|
| Flinch | stiffness 190 for the body, 260 for the neck; 25 % for 220 ms |
| Knockdown muscle strength | 15 %, rising to 40 % |
| Solver | 120 steps per second, 7 passes |
| Counts as still | under 0.45 m/s for 0.30 s, or 3.2 s in total |
| Getting up | 0.8 s |

## Where it lives

- `src/motion/ragdoll.js`: `Flinch`, `Ragdoll`
- `src/motion/rig.js`: `knock()`, `ragdoll()`, `writeRag()`

## How it is checked

`npm test`: the head snaps 28 degrees and recovers, bones stretch at most 0.1 cm, the lowest joint stays 5 cm above the ground, and the get-up has no visible jump.

## If you want to change the feel

Raise the 0.15 in `Ragdoll.update()` for tougher men. Lower it for limp ones.
