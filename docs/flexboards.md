# Flex boards

Eight kinds of advertising board, modelled in code from two prop sheets. `src/world/flexboards.js` holds the structures, the materials and the list of places. `src/world/flexart.js` holds what is printed on them.

| Builder | Sheet | What it is | Where |
| --- | --- | --- | --- |
| `timber` | A | Casuarina log hoarding, jewellers | west of the bridge, village |
| `stand` | B | Steel pavement stand, tailors | main street, cross street, tea shop |
| `pole` | C | Tall banner wired to a pole, cinema | main street, village |
| `roof` | D | Angle-iron rooftop board, bank | three roofs |
| `shelter` | E | Bus shelter with a roof board, footwear | village; `bare: 1` puts only the board on the town's bus stand |
| `arch` | F | Festival arch with flags | behind the bridge, village road |
| `highway` | G | Twin-pole hoarding with a catwalk, textiles | east of the bridge |
| `tree` | H | Small banner roped to a trunk, driving school | three palms |

## Changing things

- **Move, add or remove a board:** edit `PLACES`. A line is `[type, x, z, turn, options]`. `art` prints another advertisement on the same structure.
- **Change the words:** edit that board in `DRAW` in `flexart.js`.
- **Pictures:** `public/flex/pictures.jpg` is cut from the sheets. The lettering is set in code, because on the sheets it is small and partly misspelt.
- **Look at one:** `npm run dev`, then `/boards.html?b=timber`. `&night=1` lights the lamps.

## How the surfaces work

- **Bevels:** every box and post has rounded edges, and log ends have a worn rim.
- **Procedural noise:** wood grain, rust, stains on concrete and sun-fading are worked out in the shader.
- **Normal map:** the weave and creases of the vinyl are one small map made at start-up. Pull lines from the eyelets and the welded hem are added in the shader.
- **Clear coat:** on the vinyl, the painted steel and bamboo. It disappears where paint has rusted.
- **Decals:** paper bills, "Stick no bills", water streaks, moss, and soil round the posts.
- **Soft shadows:** boards cast and receive the game's own shadows.
- **Particles:** moths at lit lamps, petals under the arches.
- **Depth of field and grading:** standing still and looking at a board turns on the lens from `src/core/dof.js`, with a little more colour and a darker edge.

Low quality keeps the boards, lamps, decals and particles, and leaves out relief, clear coat and depth of field.

## Choices

- The phone numbers on the driving school banner cannot exist: Indian mobile numbers never begin with 1.
- Misspelt or unreadable lettering was corrected or replaced. The sponsors' names could not be read, so they say "Local Sponsor".
- Kurukkanmoola, Minnal and Jaison are kept as on the sheets. They come from a film, so a public release needs its owners' permission.
