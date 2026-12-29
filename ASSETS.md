# Assets

One line for everything that was not made in code. Fill it in when the asset arrives.

| File in the game | Made with | Plan or licence | Prompt or link | Date |
|---|---|---|---|---|
| `assets/models/puddleSlug.glb` | Picture: Gemini. Shape: Tripo. Colours and clean-up: Blender | Tripo paid membership | `art/puddleSlug.md`, `art/blender/puddleSlug.py` | 2026-12-22 |
| `assets/models/emberMite.glb` | Picture: Gemini. Shape: Tripo Smart Mesh P1. Colours and clean-up: Blender | Tripo paid membership | `art/batch-1.md`, `art/blender/emberMite.py` | 2026-12-22 |
| `assets/models/sparkMoth.glb` | Picture: Gemini. Shape: Tripo Smart Mesh P1. Colours and clean-up: Blender | Tripo paid membership | `art/batch-1.md`, `art/blender/sparkMoth.py` | 2026-12-22 |
| `assets/models/frostSnail.glb` | Picture: Gemini. Shape: Tripo Smart Mesh P1. Colours and clean-up: Blender | Tripo paid membership | `art/batch-1.md`, `art/blender/frostSnail.py` | 2026-12-22 |
| `assets/nature/trees.glb` | Blender script, no outside art: 35 trees, stumps and logs | Ours | `art/blender/nature/trees.py`, `NATURE.md` | 2026-12-23 |
| `assets/nature/plants.glb` | Blender script, no outside art: 50 plants | Ours | `art/blender/nature/plants.py`, `NATURE.md` | 2026-12-23 |
| `assets/nature/rocks.glb` | Blender script, no outside art: 38 rocks, ice, snow, sand | Ours | `art/blender/nature/rocks.py`, `NATURE.md` | 2026-12-23 |
| `assets/nature/ruins.glb` | Blender script, no outside art: 26 ruins | Ours | `art/blender/nature/ruins.py`, `NATURE.md` | 2026-12-23 |
| `assets/nature/city.glb` | Blender script, no outside art: 19 buildings and street pieces | Ours | `art/blender/nature/city.py`, `NATURE.md` | 2026-12-24 |
| `assets/nature/homes.glb` | Blender script, no outside art: 17 homes | Ours | `art/blender/nature/homes.py`, `NATURE.md` | 2026-12-23 |
| `assets/nature/village.glb` | Blender script, no outside art: 34 things for a village | Ours | `art/blender/nature/village.py`, `NATURE.md` | 2026-12-23 |
| `assets/nature/relics.glb` | Blender script, no outside art: 15 works of an old time | Ours | `art/blender/nature/relics.py`, `NATURE.md` | 2026-12-23 |
| `assets/nature/lairs.glb` | Blender script, no outside art: 16 lairs and camps | Ours | `art/blender/nature/lairs.py`, `NATURE.md` | 2026-12-23 |
| `assets/beasts/gentle.glb` | Blender script, no outside art: 16 gentle creatures, with joints | Ours | `art/blender/nature/gentle.py`, `CREATURES.md` | 2026-12-23 |
| `assets/beasts/monsters.glb` | Blender script, no outside art: 14 monsters, with joints | Ours | `art/blender/nature/monsters.py`, `CREATURES.md` | 2026-12-23 |
| `assets/beasts/machines.glb` | Blender script, no outside art: 8 old robots, with joints | Ours | `art/blender/nature/machines.py`, `CREATURES.md` | 2026-12-23 |
| `assets/players/players.glb` | Pictures: Gemini, by the designer. Shapes: Blender script | Ours | `art/blender/nature/players.py`, `art/reference/robot-tracks.md`, `robot-wheel.md` | 2026-12-28 |
| `assets/nature/land.glb` | Blender script, no outside art: 12 mountains and skylines | Ours | `art/blender/nature/land.py`, `NATURE.md` | 2026-12-23 |
| `assets/nature/sky.glb` | Blender script, no outside art: 10 moons and clouds | Ours | `art/blender/nature/sky.py`, `NATURE.md` | 2026-12-23 |

Code by others: `vendor/three*.js` (three.js 0.188, MIT) and `vendor/peerjs.min.js` (PeerJS 1.5.5 from npm, unchanged, MIT, `vendor/PEERJS-LICENSE`), 2026-12-29.

## Pictures used as guides

Not loaded by the game. Made with the Gemini API (`gemini-nano-banana-2.1`, paid tier) on 2026-12-22.

| File | Prompt |
|---|---|
| `art/look/target-home.jpg`, `target-day.jpg`, `target-night.jpg` | `art/gemini/targets.json` |
| `art/reference/slickBeetle.jpg`, `art/look/other-creatures.jpg` | `art/gemini/creatures.json` |
| `art/look/target-nature-night.jpg`, `art/look/target-nature-sheet.jpg` | `art/gemini/nature.json` |
| `art/look/target-beasts-sheet.jpg`, `art/look/target-structures-sheet.jpg` | `art/gemini/bestiary.json` |

## Making a creature model

1. **Look at the placeholder** at `model.html?creature=puddleSlug` and note its size.
2. **Make the model.** Originals go in `art/`, uncompressed. They are also the files to give the Unity build.
3. **Prepare it:** metres, standing on the floor at the origin, facing +Z in the GLB (-Y in Blender), no skeleton needed. The game moves creatures itself and does not play animation clips yet. Wings flap in code: make each one an empty called `wing...` at the point where it meets the body, with its mesh inside. Compression moves the origin of a mesh, but not of the empty around it.
4. **Give it its own clear colours,** light enough to read at night. The game adds a light wash of its dominant fundamental, which can change through evolution.
5. **Compress a copy** into `assets/models/` with Meshopt and WebP. Draco and KTX2 files will not load here. With `@gltf-transform/cli`: `gltf-transform optimize IN.glb OUT.glb --compress meshopt --texture-compress webp --flatten false --join false --palette false --instance false --simplify false --prune false`.
6. **List it** in `data/models.json`:

   ```json
   { "creatures": { "puddleSlug": { "file": "assets/models/puddleSlug.glb", "tint": 0.15 } } }
   ```

7. **Add its line to the table above,** then run `npm test` and look at the model page and the game.

| Budget | Triangles | File |
|---|---|---|
| One creature | 3,000 | 300 KB |
| One member of a swarm (up to 12 are drawn for one creature) | 600 | 100 KB |

Take out the entry in `data/models.json` to go back to the placeholder.

The other eight creatures, the player's first robot, both places and every effect are made in code and need no file.
The player's robots follow `art/reference/robot.jpg`, `robot-tracks.jpg` and `robot-wheel.jpg` (made with Gemini by the designer; the game does not load them).
The one in code may have 9,000 triangles, those from Blender 14,500 each: they are never drawn more than once. See "Another robot for the player" below.
Creatures are in `src/game/creatures/`, one file each; add a new one to `index.js`. The same triangle
budget applies. `model.html?studio=slickBeetle,emberMite` shows creatures side by
side in soft light, and `&do=idle`, `walk` or `attack` plays one movement.

## Another robot for the player

1. A function under `@player('name', ...)` in `art/blender/nature/players.py`. `arms()`, `scarf()`, `gauge()`, `lens()`, `cog()`, `gear()` and `tread()` are there already.
   Draw what lights up in pink and purple, and nothing else in colours near them: that is how the game finds what the player may recolour (`src/game/players/hue.js`).
2. `node tools/art/nature.js players` (about 20 seconds, needs Blender).
3. A line in `ROBOTS` in `src/game/players/look.js`, and how it stands and drives in `KINDS` of `src/game/players/motion.js`. The rest (throwing, staffs, sneaking, menus, pictures) follows.
4. Look at `model.html?player&robot=name` (all movements), `&one=still&view=left` (close by), and `node tools/shots.js shots/ only=robots`. Then `npm test` and `node tools/page.js only=robots`.
