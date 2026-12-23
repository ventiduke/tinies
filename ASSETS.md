# Assets

One line for everything that was not made in code. Fill it in when the asset arrives.

| File in the game | Made with | Plan or licence | Prompt or link | Date |
|---|---|---|---|---|
| `assets/models/puddleSlug.glb` | Picture: Gemini. Shape: Tripo. Colours and clean-up: Blender | Tripo paid membership | `art/puddleSlug.md`, `art/blender/puddleSlug.py` | 2026-12-22 |
| `assets/models/emberMite.glb` | Picture: Gemini. Shape: Tripo Smart Mesh P1. Colours and clean-up: Blender | Tripo paid membership | `art/batch-1.md`, `art/blender/emberMite.py` | 2026-12-22 |
| `assets/models/sparkMoth.glb` | Picture: Gemini. Shape: Tripo Smart Mesh P1. Colours and clean-up: Blender | Tripo paid membership | `art/batch-1.md`, `art/blender/sparkMoth.py` | 2026-12-22 |
| `assets/models/frostSnail.glb` | Picture: Gemini. Shape: Tripo Smart Mesh P1. Colours and clean-up: Blender | Tripo paid membership | `art/batch-1.md`, `art/blender/frostSnail.py` | 2026-12-22 |

## Pictures used as guides

Not loaded by the game. Made with the Gemini API (`gemini-nano-banana-2.1`, paid tier) on 2026-12-22.

| File | Prompt |
|---|---|
| `art/look/target-home.jpg`, `target-day.jpg`, `target-night.jpg` | `art/gemini/targets.json` |
| `art/reference/slickBeetle.jpg`, `art/look/other-creatures.jpg` | `art/gemini/creatures.json` |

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

The other eight creatures, the player, both places and every effect are made in code and need no file.
The player follows `art/reference/robot.jpg` (made with Gemini by the designer, added 2026-12-23; the game does not load it).
The player alone may have 9,000 triangles.
Creatures are in `src/game/creatures/`, one file each; add a new one to `index.js`. The same triangle
budget applies. `model.html?studio=slickBeetle,emberMite` shows creatures side by
side in soft light, and `&do=idle`, `walk` or `attack` plays one movement.
