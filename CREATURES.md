# The creature library

38 bodies that move: 16 gentle creatures, 14 monsters and 8 old machines. A shelf to take from, like `NATURE.md`.
**Ten of them are foes on trips** (`body` in `data/modes.json`, drawn by `src/game/trip/foesView.js`). The rest wait. The game's own creatures are in `src/game/creatures/`.

**Look first:** https://ventiduke.github.io/tinies/creatures.html (or `npm run serve` and `/creatures.html`).
The buttons make them stand, walk, attack, get hurt, cheer, fly and sleep, and change their coat. Click one for its size and code.

![The look they follow](art/look/target-beasts-sheet.jpg)

| Group | Who |
|---|---|
| `gentle` | `fox` `bunny` `mouse` `owl` `crow` `duck` `frog` `newt` `cancrab` `stag` `tortoise` `ram` `bear` `bee` `koi` `otter` |
| `monsters` | `golem` `crystalspider` `troll` `snapper` `wyvern` `jelly` `direwolf` `scorpion` `slime` `bat` `sandworm` `mimic` `treant` `wraith` |
| `machines` | `rustbot` `mossmech` `rollbot` `drone` `guardian` `strider` `turret` `tindog` |

## Use one

```js
import { loadBeasts } from './game/beasts/library.js';
import { wander } from './game/beasts/wander.js';

const beasts = await loadBeasts(['gentle']);                        // only the groups you need
const fox = beasts.make('fox', { coat: 'snow', size: 1.2 });
scene.add(fox.group);
const life = wander(fox, { at: [4, 0, -6], reach: 5, seed: 3 });    // walks about by itself
life.update(dt, time);                                              // every frame
```

- Real sizes in metres, front towards +Z. `beasts.find('forest', 'big')` gives ids by tag.
- **Coats** (`coats.js`): `snow` `night` `ember` `moss` `sand` `sky` `rose` `gold` `stone` `plum` `teal` `rust`, or any colour. Eyes, bellies and claws stay. A coat costs no extra model.
- To move one yourself, change `fox.motion` and call `fox.pose()`. `motion` is the one from `creatures/motion.js`: `pace`, `walked`, `turning`, `untilHit`, `lead`, `sinceHit`, `sinceHurt`. Steps follow the metres in `walked`, so feet do not slide. `sleep`, `cheer` and `fly` go from 0 to 1, and birds have `swim`.
- Each is its own draw call, so keep those far away out of the scene. To let one walk only where it may, give `wander` a `free(x, z)`, and a `height(x, z)` on hills.
- In a ready-made place: `beasts: [['fox', x, z, reach, { sleep, coat, size, high, wet }]]` in a recipe (`nature/recipes.js`).

## Put one in the game

`beasts.kind('fox')` has the form in which `creatures/index.js` keeps the game's own creatures (`material`, `build`, `pose`),
so all status colours and hits work. What is needed: load its group before the game starts, add the kind to the list there, and a
species with numbers in `data/`. **New species and numbers are the designer's choice.** The hit area comes from the data: pick `size` to fit it.

**As a foe:** one entry in `foes` in `data/modes.json`: `body`, `coat`, `scaleBody`, `like` (the plain shape that stands in until the body has loaded)
and its `moves`. `TRIP.md`, "Foes with moves", lists the kinds of move. Then a line in the match-ups of `data/trip.json`, and a place to meet it in `data/lands.json`.

**As a friend on trips:** the Hum Bee is one. A line in `WEARS` of `src/game/creatures/guests.js`, a species with `tripOnly` in `data/species.json`, a friend in `data/trip.json`, and what it can do in `data/builds.json`.

## How they move

One file moves them all (`beasts/pose.js`). Each has a **plan** (`quad`, `biped`, `bird`, `hop`, `crawl`, `fly`, `swim`, `float`, `roll`,
`rooted`, `blob`), and the plan moves whichever joints it finds by their names. A new creature needs no animation, only shapes with
the right joint names. The names are at the top of `art/blender/nature/beastkit.py`.

## Make one

Needs Blender, so not in a cloud session. (A cloud session can change coats, movement, sizes and who lives where.)

1. Write a function under `@beast('name', 'plan', '#main colour', 'tags', note='…', stride=0.3)` in `gentle.py`, `monsters.py` or `machines.py`. `stride` is the ground covered while a foot is down.
2. `node tools/art/nature.js gentle` builds the group in a few seconds.
3. `node tools/nature.js shots/ new="beasts:only=name&do=walk&turn=70"` takes a picture. Look at it standing, walking and striking.
4. `npm test`.

The rules for looks are in `LOOK.md`: gentle ones have big dark eyes with one highlight, dangerous ones have brows, spikes or
glowing eyes. One draw call each, 400 to 1,500 triangles.
