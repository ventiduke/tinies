# Assets

One line for everything that was not made in code. Fill it in when the asset arrives.

| File in the game | Made with | Plan or licence | Prompt or link | Date |
|---|---|---|---|---|
| `assets/models/puddleSlug.glb` | Picture: Gemini. Shape: Tripo. Colours and clean-up: Blender | Tripo paid membership | `art/puddleSlug.md`, `art/blender/puddleSlug.py` | 2026-12-22 |

## Making a creature model

1. **Look at the placeholder** at `model.html?creature=puddleSlug` and note its size.
2. **Make the model.** Originals go in `art/`, uncompressed. They are also the files to give the Unity build.
3. **Prepare it:** metres, standing on the floor at the origin, facing +Z in the GLB (-Y in Blender), no skeleton needed. The game moves creatures itself and does not play animation clips yet.
4. **Give it its own clear colours,** light enough to read at night. The game adds a light wash of its dominant fundamental, which can change through evolution.
5. **Compress a copy** into `assets/models/` with Meshopt and WebP. Draco and KTX2 files will not load here.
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
