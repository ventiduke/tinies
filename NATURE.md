# The nature library

277 pieces of scenery and everything in the air around them: trees, plants, rocks, ruins, homes, villages, relics,
lairs, mountains, skies, weather, water, and seventeen ready-made places. The 38 creatures that can live in them are in
`CREATURES.md`, effects in `EFFECTS.md`. It is a shelf to take things from. **The big wild uses it** (`src/game/wild/squares.js`): trees, plants,
rocks, ruins, homes, village things, relics and lairs. How each kind of country looks is in `src/game/wild/country.js`, its towns in `data/towns.json`.
Home does not use it yet.

**Look first:** https://ventiduke.github.io/tinies/nature.html (or `npm run serve` and `/nature.html`).
Click a piece to see its size, its cost and the line of code that places it.

![The look it follows](art/look/target-nature-night.jpg)

## Use a piece

```js
import { loadNature } from './game/nature/library.js';

const nature = await loadNature(['trees', 'rocks']);              // only the groups you need
scene.add(nature.mesh('giant1'));                                  // one
scene.add(nature.spread('oak1', [{ at: [0, 0, 0] }, { at: [6, 0, 2], turn: 1.2, size: 1.3 }], { season: 'autumn' })); // many, one draw call
nature.find('forest', 'small');                                    // ids of all pieces with these tags
```

- Metres, standing on y = 0, front towards +Z. Sky pieces have their middle at the origin.
- `far: true` gives the light version, for more than about 35 m away. Big pieces and flowers have one.
- `season`: `spring`, `summer`, `autumn`, `winter`. Only leaves and grass change. `tint` on a copy picks its own colour.
- `part: true` lets grass give way around creatures, `clear: true` lets the player show through. Both work as in `scenery/kit.js`.
- A file that does not load gives simple shapes of the right size.
- **Parts that turn or are made of glass** (sails, wheels, rings, crystals, panes) come along by themselves with `mesh` and `spread`. The turning is done on the graphics chip: nothing to update.
  The big wild (`squares.js`) joins shapes from `nature.shape(id)`, which is the still part only. Set such a piece down with `mesh` or `spread` instead.
- Doors are about 1.5 m high, for a small robot and its friends.
- What blocks the way is still `solids` in `data/`. A piece is only a drawing.

| Group | Pieces | File | For example |
|---|---|---|---|
| `trees` | 40 | 1.0 MB | `beech1-3` (10 to 14 m, for thick woods), `oldoak1`, `fallen1`, `oak1-3`, `pine1-3`, `birch1-2`, `willow1-2`, `blossom1-2`, `giant1`, `dead1-2`, `glowcap1-2`, `stump1-2`, `log1-2` |
| `plants` | 50 | 0.4 MB | grasses, flowers, bushes, ferns, ivy, mushrooms, reeds, water lilies, cactus, crops |
| `rocks` | 38 | 0.3 MB | boulders, `cliff1-3` (4 m wide, side by side), `cave1`, `arch1`, crystals, ice, snowdrifts, dunes, `crater1`, `moonrock1-2`, `island1` |
| `ruins` | 26 | 0.7 MB | `overpass1-2`, `tower1`, walls, `pylon1`, `dish1`, `car1`, lamp posts, road, rails, rubble. All overgrown |
| `city` | 19 | 1.0 MB | `block1-4`, `highrise1-2` (45 m), `shell1-2` and `hall1` to walk into, `rowhouse1-3`, `clocktower1`, `heap1-2`, `bus1`, street things. What blocks the way: `data/city.json` |
| `homes` | 17 | 0.6 MB | `cottage1-3`, `cabin1`, `hut1`, `treehouse1`, `burrow1`, `stilthouse1`, `containerhome1`, `tent1-2`, `caravan1`, `tower2`, `houseboat1` |
| `village` | 34 | 0.6 MB | `windmill1`, `watermill1`, `well1`, `stall1-2`, `bridge1-2`, `dock1`, boats, fences, `campfire1`, lamps, `greenhouse1`, `forge1`, `fountain1` |
| `relics` | 15 | 0.6 MB | `bighead1`, `hand1`, `gatering1`, `rocket1`, `biodome1`, `monorail1`, `windturbine1`, `antenna1`, `shrine1`, `obelisk1`, `vault1` |
| `lairs` | 16 | 0.4 MB | `cavemouth1`, `nest1`, `hugenest1`, `hive1`, `webarch1`, `eggs1`, `ribs1`, `skull1`, `totem1`, `altar1`, `spikes1`, `cage1` |
| `land` | 12 | 0.2 MB | `peak1-3`, `ridge1-2`, `hills1-2`, mesas, `volcano1`, `skyline1`, `forestline1` |
| `sky` | 10 | 0.1 MB | `moon1` (broken) and `moonpieces1`, `moon2` (whole), `planet1`, clouds |

## Sky

```js
const nature = await loadNature(['sky', 'land']);
const sky = createSky(scene, renderer, nature, { horizon: HORIZONS.peaks });
sky.set('night');                     // dawn, day, sunset, dusk, night, storm, snow
sky.between('sunset', 'night', 0.4);  // part of the way
sky.tune({ aurora: 1, cover: 0 });    // change single values
sky.follow(camera, focus, time);      // every frame
```

Stars, a milky band, northern lights, the broken moon with its pieces, drifting clouds, mountains, the sun or moon
light and the fog. It has the calls of `scenery/atmosphere.js` that a scene needs most (`set`, `follow`, `toSun`,
`shadowEvery`), so it can take its place. It does not have `gloom`, the light when the player stays out too long. `createShootingStars` and `createRainbow` are in the same file.

## Weather, water, small life

- `createWeather()` then `set('storm', sky)`: `clear`, `rain`, `storm`, `snow`, `blizzard`, `fog`, `leaves`, `petals`, `ash`, `dust`, `fireflies`, or your own amounts. One draw call for each kind.
- **Snow, wet and wind reach every piece at once** through `climate` in `material.js`. Ground made with `scenery/ground.js` joins in after `settle(mesh)` (`places.js`).
- `createWater(sky)` makes lakes, rivers, a sea and waterfalls. `water.ice = 1` freezes them. `mirror: 1` is for calm lakes. The land under still water must be flat.
- `createBirds`, `createButterflies` in `life.js`.

## Places

`buildPlace('pineForest', scene, renderer, { time, weather, season, seed })` puts up a whole place. The recipes are plain
data in `recipes.js`: copy one, change the ids and amounts, and open `nature.html?place=yourName`. The same seed always
gives the same place.

`meadow`, `oakForest`, `pineForest`, `autumnWood`, `blossomGarden`, `snowfield`, `marsh`, `coast`, `canyon`, `oldCity`,
`moonfall`, `glowWood`, and with buildings: `village`, `harbour`, `camp`, `giants`, `hollow`. `beasts` in a recipe says who lives there.

## Budget

A place: at most 200 draw calls and 400,000 triangles in view. They use 35 to 110 calls, and up to 380,000 triangles.
A group of pieces: under 1 MB. Load only the groups a place needs; `groupsOf(recipe, list)` says which.
**Speed on an ordinary laptop has not been measured.** Ask the designer to try a place before putting it in the game.

## Make or change a piece

The shapes are Python scripts for Blender in `art/blender/nature/`, one file for each group, built with the small kit in
`kit.py`. A cloud session has no Blender: it can use the pieces, and change sky, weather, water and recipes, but not shapes.

1. Write a function under `@piece('name1', 'tags')`. Tags are what `find` looks for.
2. `node tools/art/nature.js plants` builds that group, makes it small and updates `assets/nature/list.json`. All of them take about half a minute.
   Walls, roofs, doors, windows, barrels and the like are in `carpentry.py`: a new house is a few lines. `with P.part('sails', spin=((0, 1, 0), 7), at=(0, -1.8, 4.5)):` makes a part that turns, `glass=0.3` one you can look through.
3. `node tools/nature.js shots/ new="only=name1"` takes a picture. Without a query it checks every group and place.
4. `npm test`.

Each corner of a piece also has four values (`fx`): how much it glows, how much the wind bends it, how bright it is
once it takes another leaf colour, and whether it is a thin blade.
