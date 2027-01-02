# Changes

Version numbers: `0.chapter.fix`. The middle number goes up with each finished chapter, the last with each smaller update. Every version is a git tag, so any of them can be opened again.

## Unreleased

- Everything but the page itself comes from Cloudflare: code, pictures, faces, sky, sounds. The address of the game stays the same. If Cloudflare fails, the files are taken from Vercel (`src/core/far.js`, `boot` in `vite.config.js`). `npm run files` uploads the game; do it before every publishing to Vercel
- iPhones no longer run out of memory soon after the start, which made Safari close the game. It holds less than half of what it did: townspeople are made when the town opens, voices are unpacked when they are spoken, pictures and expressions are kept once instead of two to four times (`src/core/spare.js`)
- If a phone still closes the game in the middle, the next start uses the lightest form by itself
- The page answers while it loads. Nothing waits for a shader any more: what needs one is drawn as soon as it is ready. Vehicles are worked out in the background like the people, and the village is built in small steps
- `tools/memory.mjs` counts the memory second by second as an iPhone sees it; `tools/vitals.mjs` measures the four numbers of the speed score
- The lightning strikes the two men in two places, and each half is told through that man's own eyes, one after the other. Soman climbs Karimpara at night to cry over Meera and is struck on the top; in the same hour Raghavan runs home with Lakshmi's medicine and is struck in his own yard. It is still one bolt that splits in the cloud, so the bridge and the duel keep their meaning
- Soman now sees Meera with the contractor before he climbs, and the player sees who put his hat beside Raghavan and crushed the medicine
- The scene where both were struck together in the ice factory is gone, with four recorded lines that only fitted it. Old saves left there open on the hill. Fourteen new lines wait for a recording (`UNVOICED` in `src/story/script.js`); `npm run voices2` makes them
- Soman and Raghavan have the looks drawn for them on the concept sheets: Soman the tailor, in costume green and gold with a sun crest; Raghavan the smith, and Kanal Raghavan in ash grey once the lightning has him. The tea man is Vasu Chettan. Names and voices in the story are unchanged. The old looks are gone
- Amma, Meera, Shaji, Unni, Vasu and the contractor with his men have faces made in Blender; the townspeople, Karate Biji and Josemon appear as themselves in the missions
- Karate Biji and Josemon also stand in the town and can be talked to, and the older missions use the fuller characters
- Four more places to play: badminton against Suresh, kabaddi in teams, fishing from a jetty at Vanchikkara, and a balloon shooting stall on a festival ground. All are on the map, in the കളിസ്ഥലം list, and pay Minnal Points
- Three long missions with their own story, 17 parts together: the flood at Vellippadam, the yakshi of the palm, and the box his father hid in 1958. The game remembers every finished part, and a lost part starts again by itself (`src/story/epics.js`)
- New things to do in them: steer a boat, follow somebody unseen, pass guards with torches, dodge falling stones, turn rusted wheels, feel for iron under the ground (`src/game/feats.js`)
- The pause menu can leave a mission
- Four village missions in chapter one in place of the kettle and the plates: the goat and the love letter, climbing the palm for tender leaves, tug of war, and the snake boat race (`src/story/early.js`)
- The thirteen missions follow the story: the contractor's plan for the land runs through all of them, and in the story's town the five main ones open after the last scene. The errand of carrying tea across the town is gone.
- More to spend Minnal points on (`docs/shop.md`): a shop with snacks that help for a few minutes, things for Amma's yard and fireworks over the street; four more suits for each man; eight colours for your own vehicles
- A poster of everybody in the story behind the loading bar, one for wide and one for tall screens, about 60 KB each (`tools/poster.js`)
- Much less work per frame: lighter shapes for everything far away, in shadow or in a puddle; people and things behind the camera are left out; materials no longer change their shader again and again
- The weakest phones get two more, lighter steps before the game stutters; shadows, fog and light always stay
- Phones: no black bars over the picture in cut scenes, and nobody is left half in the picture at the side
- Upright phones show the hero on the title, and the small "loading the rest" line goes away when it is done
- `tools/phones.mjs` plays the game on eight made-up phones, from an iPhone 15 Pro to a Redmi 9A
- Vercel Speed Insights on the published site
- Cut scenes are filmed by one smooth, motion-controlled camera: it glides from shot to shot, follows whoever it films, and cuts only for a jump in time or place (`docs/movement/17_scene_camera.md`)
- Laptop, phone held sideways and phone held upright each have their own framing
- People no longer stand inside each other, walls or vehicles in the story scenes and the mission scenes
- `tools/cutscenes.js` plays any scene and lists collisions, hidden faces and cuts
- Two hills to climb, Karimpara and Pulimala, with a path to each top, a waterfall, boulders and blue mountains all round the map, carved in Blender
- Livelier villages: walled yards and bamboo fences, coloured houses, a banyan with its platform, reading rooms, washing, drying copra and fish, carts, paper flags, footpaths, and cows, goats, hens, ducks, egrets and dogs made in Blender
- Trees near the player have real branches and leaves, palms have every leaflet, and grass and wild flowers grow in the open country
- Every spoken line in the missions and town tasks has a voice (170 recordings, loaded one mission at a time)
- New mission "കനലും ഇടിവാളും" at Deepakkavu with Joy the tailor, Idival Joy, Divakaran and Kanal Divakaran. Joy, Divakaran, Karate Biji and Josemon also stand in the town and can be talked to, and the older missions use the fuller characters
- Spoken lines in the missions and town tasks have voices, loaded one mission at a time. The lines that changed with the story, and the new village missions, wait for `npm run voices3`; until then they have subtitles
- Fixed: the hero and vehicles could pass inside the hill beside the town, and vehicles sank into the country road
- A life bar: hitting things with a vehicle or being hit by one costs a little, and it comes back by itself. The river slows him, and deep water carries him back to the bank
- Fixed: his hands did not reach the kettle and plates when lifting them
- Main and side missions are numbered and led in order, one at a time, with a list on the big map (`മിഷനുകൾ`)
- Loading shows a percentage
- The title opens after a shorter load (about 5 seconds instead of 13 on phone settings, measured on one laptop): people are sculpted in background threads, and townspeople and far scenery follow in small steps while playing
- Fixed: when somebody changed pace in mid-step a foot could lose its place, and a scene aimed near it lost its picture
- Fixed: a hard line across the river where the town's water met the open country's
- People walk on nearly straight legs instead of bent knees: the heel lands first, the hips shift over the standing foot, the heel peels off and the knee folds into the next step; running no longer dips at every stride
- Starting, stopping and standing still look natural, and everyone has their own way of walking, from Amma's short steps to Vasu's wide ones
- Vehicle engines, starts, horns, skids, doors, air brakes and the wet road are now real recordings (Freesound, CC0; listed in `docs/vehicles.md`), 0.7 MB in all, fetched one vehicle at a time
- Fixed: leaving the ghat road while it was still loading left the screen black
- Film names replaced with our own: Soman, Raghavan, Karate Biji; boards and vehicles now say Nellikkavu
- Much better picture on phones: about twice the pixels, smooth edges, contact shadows on every level and full-size textures in a packed form. The sharpness now follows what each phone manages, up as well as down
- A richer level for strong desktop graphics cards: 4K, finer shadows and fog
- Wet roads no longer glitter
- Running no longer stutters: the stick holds the run, movement steps are evened out, and shadows and puddle mirrors cost about half as much.
- A typical phone downloads 10 MB of textures and skies instead of 26, and loading is about a quarter shorter.
- Lighter map on medium and low: town roofs, distant forest, palms, hedges, crowds and far vehicles.
- Fixed: wet streets and the courtyard floor caused a graphics error on every mirror frame. A font that fails to load no longer stops the game.
- Garage east of the town (`docs/garage.md`): seven vehicles to rent or buy with Minnal points, a turntable to look at them, and a free timed test drive on the ring road
- Bicycles and scooters stay free; the other parked vehicles need to be rented or bought, except during a mission, which lends them
- Minnal points for games (`G.points.award`): full for the first three results a day, a third after that
- Ten vehicles remodelled from the drawn model sheets: bus, auto, Ambassador, police jeep, scooter and bicycle have new looks; the Bullet, the hatchback, the goods carrier and the truck are new
- All but the bus can be driven
- `vehicles.html` shows any vehicle on its own; notes in `docs/vehicles.md`
- Vehicle surfaces: pressed seams and rivets in a normal map, uneven paint, road dirt, deeper lacquer, rounded edges, rain beads
- Every vehicle rides on springs: it dips, leans and takes the potholes wheel by wheel
- The town's roads are wet, with puddles that reflect, road markings and oil stains; tyres throw up spray and leave marks, exhausts smoke
- Headlamps and street lamps cast visible beams at night
- Every vehicle sounds like its own machine: the auto and the scooter as two-strokes, the Bullet's slow thump, diesel rattle in the jeep, bus and trucks, with gears, starting and stopping
- A horn for each (key H, or its button on a phone): the auto's rubber bulb, the truck's musical air horn, the bicycle bell
- Traffic is heard from where it is, and its pitch falls as it passes; tyres hiss on wet road and squeal in a slide
- Sixteen new 3D characters from the concept sheets, and a page to look at them: `/cast.html`
- Their faces are made in Blender on a realistic human base: real skin, grown hair, brows, moustaches and beards, each matched to its drawing (`tools/people`)
- Ten of them now stand in the town and look at you when you come near (seven on medium quality, three on low)
- Everyone looks more real up close: creased and woven cloth, stains and dusty hems, bevelled and lacquered hard things, a soft hairline, lashes, wet eyes, stubble, and faces that differ more from each other
- Eyes, brows and heads move a little all the time, and people rest their weight on one leg
- In close shots of a conversation the background goes out of focus, and dust floats in the sunlight (high and medium quality)
- Shirt collars no longer have torn edges
- Fixed a small dark mark on the back of everyone's neck
- Advertising flex boards from the two prop sheets: eight kinds, in 25 places around the town and the village. Their lamps come on at night and draw moths; petals fall from the festival arches
- Stand still in front of a board and the lens settles on it: the street behind goes soft and the colours come up (high and medium quality)
- `/boards.html` shows each kind of board on its own; notes in `docs/flexboards.md`
- Open country: five new panchayats round Nellikkavu, joined by a ring road, with their own shops, homes, people and traffic
- The little map now shows the whole country round Soman, his real position and the way to the goal; a tap (or M) opens the full map with every mission, play area, vehicle, bus and shop on it, and a key to hide or show each kind
- A tap on the full map sets a pin. The gold line leads there by road, with the next turn, the distance and the time beside the little map; the pin also works during a mission, with a blue line
- "നാട് ചുറ്റാം" on the title opens the country without the story
- Thirteen missions in the open country: five that tell one story (the blackout, the runaway bus, the second lightning man, the festival, Amma's scar) and eight side missions. Each has its own scenes at the start, in between and at the end
- Soman walks about in plain clothes and changes into the suit by lightning when a mission begins
- Less glare when walking or driving towards the low sun in the open country
- The Skip button sits at the top, clear of the subtitles
- Level ground kept for football, cricket and the auditorium
- Notes in `docs/open-world.md`
- Malayalam corrected in 40 places (25 spoken lines, 15 on screen); two lines recorded again
- New mission after the power arrives: the KSRTC bus over the mountain pass. Ticket, brake failure, the drop, lifting the bus in the mist, and an excuse about the gym
- New evening at home: the glove, Amma on the swing, the loft
- Twelve villagers and the conductor from the drawn sheets
- Soman's house can be walked through, loft included; the village has Kerala houses in five styles, and trees grown by a fractal rule
- Mountain road with displaced rock, flowing waterfall, mist and drifting leaves
- Soft shadows that widen with distance (PCSS) and ambient occlusion (GTAO) on stronger machines
- Phones: turn-the-phone notice, icon buttons, hold and tap actions, and a lighter picture (fewer folds, nearer reflections)
- The left corner says where Soman is and what is near
- Places to play without missions, in three parts of the map: football in a harvested paddy field (kandam), village cricket, and an auditorium with chess, carrom and aadu puli attam (goats and tigers). Open them from കളിസ്ഥലം on the first screen or from their gates in the open country; notes in `docs/play-grounds.md`
- Running straight with the thumb stick goes straight: a slight slant no longer turns the hero and leaves the camera at his side
- The camera stays further back when he runs, and no longer ends up inside a bus or a wall ahead
- Runners lean about half as much in a turn
- Townspeople walk properly: knees bend on the forward step, feet stay where they land, arms swing, mundus and skirts hang whole, and bodies face the way they move
- Trees, palms, grass and animals no longer stand on the roads and footpaths
- Ground, paths, road tar, laterite walls and bark have real depth near the player: stones stand out, cover each other and throw small shadows (`src/core/relief.js`)
- Ponds, flooded fields and the whole river mirror palms, houses and hills, and the river flows along its full length, round the piers of both bridges
- Trees, roofs and people cut the sunlight in the air into beams
- Spray at the waterfall, smoke over kitchens and tea shops, fireflies at night; windows and the lights on the festoons glow after dark

## 0.2.1 (2027-01-01)

- Leaves no longer drift right against the camera
- Reels 15 to 18 (the sky fight): scripts, shots and captions
- Notes on flight and energy, and the touch controls, in the docs

## 0.2.0 (2026-12-31)

First version online.

- Chapters 1 and 2 from start to end
- The fight in the sky, with energy
- Six vehicles, solid walls and objects
- Touch controls for phones and tablets
- On-screen words in a narrow column at the side
