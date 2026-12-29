# What comes next

The designer's list of 2026-12-23, cut into steps. In a cloud session: read `CLOUD.md`, then take **one step**, with a pull
request of its own. Numbers are starting points. When a step is done, tick it here and note what you decided in `DECISIONS.md`.

| | What | Size | Where |
|---|---|---|---|
| ~~1~~ | Drone: fly ahead and tag things. **Done**, try it with R | Small | Cloud |
| ~~2~~ | A home you build yourself. **Done**, try it at the signs along the fence | Medium | Cloud |
| ~~3~~ | A big, open wild, with a map. **Done**, walk on past the edge, wake an old gate, press Tab | Large | Speed still to be checked by the designer |
| **4** | Sky, trees, grass, clouds | Medium | Cloud, speed checked by the designer |
| **5** | The player is a robot | Medium | Cloud tries it in code first, Blender if that is not enough |
| ~~6~~ | Evolution as discovery. **Done**, at the changing stones | Design first | |
| ~~7~~ | The big review: hills and rivers, slower growth, clearer fights, careful throws. **Done**, see below | Large | |
| **8** | One creature, one staff: roles, staffs that grow, mixing. Evolution is back, see 11. **Read `COMBAT.md`.** The designer gave the go, see 9 | Large, in steps | Cloud, feel checked by the designer |

**At the same time?** 2, 5 and 6 go beside anything. 1 and 3 both change trips, and 3 and 4 both change the land: one after the other.

## 15. Playing together (2026-12-29)

From the designer: several people in one shared wild, the same mode, a party that goes out together. No balance yet, it only has to work.

1. **It works (done).** Up to four, with a code or a link, from the gate or the cottage. No server and no account. `PARTY.md`, B200 to B204.
2. **Now the designer tries it with somebody else.** What to look at: do both get in, does the other move smoothly, do hits feel right, does anything happen twice or not at all.
3. Ideas, *not planned*: helping up somebody who fell, sharing what is found, foes that grow with the party, pointing at things, visiting each other's home, a server of our own.

## 14. Three robots and their colours (2026-12-28)

From the designer: two more robots to play, after pictures of their own, and highlight colours to choose from for all of them. **Done:** on tracks and on a wheel, made in
Blender (`ASSETS.md`, "Another robot for the player"), nine colours in two places, chosen with P, with the button at home, at the gate, in the training ground, at the cottage or in the pause. Looks only. B194 to B197.
**Open:** the designer looks at them out there. Are they easy to find at night in every colour? Should a robot also play differently one day? *Not planned*

## 13. Recipes, and a fight that is more than clicking (2026-12-29)

From the designer: what we collect should mix into something stronger, and be found as recipes. Then the player's own attack: four types of staff, each with a
combat mode of its own, tried out in a place made for testing.

1. **Recipes (done).** Two kinds only: **drinks**, for 10 to 30 seconds, and **big things to throw**. Eleven of them. Pages lie in chests and with the big foes, and stay
   known after a fall. Mix with Y when nobody is after you, or at the research station at home, where any three finds can be tried together. The last step of
   each staff needs its own page and something only a big foe has. `TRIP.md`, "Recipes". B178 to B181.
2. **The training ground (done).** Different foes, every staff at every level, "nothing hurts you" on or off, up again at once after a fall. From the gate, the Test area, or
   https://ventiduke.github.io/tinies/?train. Leaves the save alone. B182 to B184.
3. **Combat mode, one type after the other,** first in that zone only: **Melee (done)** (oak, sickle; B185 and B186), **Ranged (done)** (sling, torch; B187, B188 and B198), **Movement (done)** (rod, veil; B189 and B190), **Casting (done)** (horn, bell; B191 to B193).
   **Getting ready (done)** (B199): the hood comes off, the staff does its thing, the camera goes once round.
   Now the designer tries all of it. What to look at: is it fun, is one type clearly the best, does the wheel come fast enough.
   **After the first play (done):** four staffs with two paths each (B206), combat mode is earned and runs out (B209), the caster floats and throws (B210), the slow bow shows how far it is drawn (B211).
   **On trips (done)** (B212): the designer asked for it. `onTrips` in `data/combat.json` is the switch. What to look at: is it saved up for the hard fights, and does it end too soon.

## 12. A reason to explore (2026-12-28)

From the designer: the start should not have every resource and many nests, nobody should farm the small opening area. Farther out it gets more rewarding,
more interesting and more dangerous, and time is against you. And starting somewhere else is something to build towards.

1. **A small start (done).** One nest, two sorts of finds, a few berries. Foes and finds grow with the distance from home, in four steps. B172 to B175.
2. **Starting gates (done).** Find an old gate, wake it, then build a start there from the gate screen or the map. The farther out, the dearer. B176 and B177.
   **Open:** the designer plays it. Are the prices right (6, 9 and 14 heartstones)? Is the first gate too bare now, or still too rich?

## 11. Realistic sound, and evolution back (2026-12-24)

From the designer, after listening: "too cartoony, and too loud, above all the ambience". And evolution should come back as it was. Two releases:

1. **Sound, realistic and much quieter (done).** Every recipe made anew, each with a loudness that is measured; wind only when there is wind; sliders for effects and ambience;
   and a page to listen on: https://ventiduke.github.io/tinies/sounds.html. B157 to B160. **Open:** the designer listens there and marks what is not good yet.
   Once all is approved, `src/game/sound/before/` and the "Before" buttons can go.
2. **Evolution, the pyramid (done).** Switched on again, with a key of its own (T), choices at levels 2, 4 and 6 between the abilities, evolutions for the bee and the fox, and each pure changes one ability. B161 to B167.
   **Open:** the designer plays it. Is a choice at every second level enough? Is the change in how a friend fights clear to see? Abilities as cards (`COMBAT.md`, section 11) only after asking.

## 10. Clear fights, sound, goals, a forest and a city (2026-12-24)

From the designer, after playing: "getting better", but it is hard to see the reach of the staff, who does the damage and when one is hurt; the fox and quiet play do not work yet; there is no sound; what are we out there to find; and whole forests and ruined cities to walk through. Four releases:

1. **Clear fights and quiet play (done).** B136 to B141.
2. **Sound (done)**, made in code: `SOUND.md`. B142 to B144. Made anew as section 11 says.
3. **Goals (done):** 23 treasures with effects that last, things to set out for, chests, falling stars, and more to win the longer one stays out. B150 to B156.
4. **A whole forest and a large ruined city (done).** B145 to B149. The city lies next to home, on the side of the desert.

## 9. Light, weather, and one creature with one staff (2026-12-24)

The designer went out into the big wild: "looking better", but the example places of `nature.html` still look better. They want
slowly changing weather and light, and `COMBAT.md` built. Four releases, one after the other:

1. **The look of the examples, everywhere (done).** Side by side, the examples win by five things: every one has its own hour and coloured
   light, fine bright grass, real mountains behind it, flat-bottomed clouds in layers, and small scenes with animals in them.
   So: the day goes by during a trip, the weather drifts and depends on the country, and the wild takes grass, clouds and mountains from the library.
   Ideas for weather in the rules, not built: rain makes everybody wet and puts fires out, a storm charges the wet, snow slows, dust and mist shorten how far foes see.
2. **One creature, one staff (done)** (`COMBAT.md`, steps 1 to 3): no cards, seven creatures with roles and three abilities each, four staffs that mix, with levels and ways.
3. **More partners (done)** (steps 3 and 4): Torch, Sling, Bell and the Hum Bee.
4. **Sneaking (done)** (step 5): hiding, stealing from sleeping nests, the Fleet Fox and the Veil.

**From the designer, after playing:** is one creature with one staff the game? Which pairs are fun, which are dull? Are the big foes hard enough now? Is sneaking worth it?

## 8. Open world and ordinary fights (2026-12-24)

From the designer, after playing: big regions instead of patches, towns and paths, foes that give up, quiet country, a way home that is fought
around, a map with pins, a drone that goes far. Built and released (B102 to B116 in `DECISIONS.md`).

- [x] 8a. Ordinary fights with guards, heavy blows and teamwork, and foes that go home or lose the trail
- [x] 8b. The way home wakes by itself while foes try to stop it, and a drone with 80 seconds and 240 m
- [x] 8c. Nine kinds of country, eleven towns and ruins, roads, footpaths, small finds
- [x] 8d. A painted map, four kinds of pins, a compass
- [ ] 8e. **From the designer, after playing:** are the regions the right size, are the quiet stretches too long or too short, can one get away when it goes wrong?
- [ ] 8f. Something to do in the towns: somebody to talk to, to trade with, a bed for the night. *Suggested, not agreed*

## 7. The big review (2026-12-23)

What was found, and what was done about it. The reasons are in `DECISIONS.md`, B67 to B81.

| Part | Found | Done |
|---|---|---|
| Expedition | Level 5 after 90 seconds, danger hardly ever past its first stage | Half the speed, danger by time and distance |
| Open world | Flat, the same view everywhere | Hills, ridges, rivers, lookouts, a map that shows them, changing company |
| Combat | Nothing said why a friend won or lost. Throws were free | Match-ups with words and colours. Throws hit friends and you |
| Evolution | 84 looked like four, high floors not worth it | Coats, gems, a star, better odds, a choice with every level |
| Effects | 125 good ones on the shelf, unused | The important moments of a trip use them |
| Menus and screen | Empty panels, small text, the list of keys always there | One frame for all, what to do next, keys on H |
| Materials | Sound: each has its own land, its own throw and several uses | Only the effects and the warnings are new |

**Still open:** sound, whether a height should help in a fight.

**Since then:** walking with weight, a calmer camera, a move for every staff, touch (B84 to B90), and ten new foes, three of them big, each with a lair (B91 to B96).

## 1. Drone

The player sends up a free-flying camera with its own screen look, sees what lies ahead, and tags it.

- About 12 seconds, 40 metres from the player, 45 seconds to charge. The picture breaks up near the edge.
- The player stands still meanwhile. A hit ends the flight.
- Tags stay for the trip: nests and who they hold, foes, finds, ways home.
- Only what was seen or tagged has a marker. Before, every nest had one from the start.

- [x] 1a. Rules and tests: `src/core/trip/drone.js`, numbers in `data/trip.json`
- [x] 1b. Flying, screen look, tags: `input.js`, `render.js`, `tripHud.js`
- [x] 1c. Markers only for what is known. A first trip must still be clear (B52 to B56 in `DECISIONS.md`)

*Done when* you can find a nest by drone, tag it, and walk there by the tag.

## 2. A home you build yourself

Materials clear land around the yard, in any order. Each piece of land has lots: choose a lot, choose a building. Moving is free.

- **Useful:** map room, food field, resting place. **For creatures:** pond, climbing rock, sand bath. **Pretty:** lamps, paths, flowers.
- **Feeling loved:** each kind likes certain things, uses them, and gets a small lasting help from them, with a limit (starting level,
  health, faster learning). The hearth helps the player, buildings help creatures.
- **Food** from a field is packed for a trip and takes a place in the sack.
- **Rest:** friends always start a trip healthy, so a resting place gives something *extra* that wears off. Do not bring tiredness back.

- [x] 2a. The frame, without pictures: `data/buildings.json`, `src/core/trip/homeland.js`, saving, older saves, tests
- [x] 2b. Clearing and placing in the yard. The fence and the land grow: `src/game/yard/homeland.js`
- [x] 2c. Six finished examples, two of each sort: `src/game/yard/buildings.js`
- [x] 2d. Creatures use what they like. Three more: resting place, sand bath, stepping stones (B61 to B66 in `DECISIONS.md`)

A new building needs an entry in `data/buildings.json` and a drawing in `buildings.js`. Menus, pictures and visits follow by themselves.

*Done when* two homes look different after ten trips, and `tools/balance.js` shows that the help is small.

## 3. A big, open wild

It was one fixed square of 120 metres, five places, one gate. It should feel endless.

- **From a seed, out of good pieces:** lands are spread by rules, nests and landmarks are made by hand and placed by rules.
- **Farther is harder:** distance from home sets the foes and the finds (from the nearest gate until step 12). Time still raises the danger.
- **Several gates:** old ones are found and woken. Then they are ways home and places to start. The far ring already works like this.

- [x] 3a. The rules, without pictures: `src/core/trip/world.js` and `wilds.js`, numbers in `data/lands.json`. Same seed, same world. Solids are looked up by square
- [x] 3b. Draw it in squares around the player, without a jolt: `src/game/wild/squares.js`, out of the nature library (B69 to B73 in `DECISIONS.md`)
- [x] 3c. Difficulty by distance, with near, middle and far in `tools/balance.js`
- [x] 3d. Old gates to find and wake, choosing one at home, a map that fills in (`src/core/trip/map.js`, `src/ui/mapView.js`), and the map room showing it (B74 to B76)

*Done when* you can walk two minutes in any direction and keep finding something worth stopping for.

## 4. Sky, trees, grass, clouds

It should feel alive while you stand still. The style stays (`LOOK.md`): chunky, faceted, clear colours.

**Most of the pieces exist:** `NATURE.md` has trees with leaf clusters, grass with gusts, birds and butterflies, weather,
and another night sky with a broken moon and northern lights. The big wild around the middle uses
its trees, plants and ruins since step 3. What is left is home and the hand-made middle, and checking that fights stay readable.
Since then the shelf also has homes, a village, relics, lairs (`NATURE.md`) and 38 moving creatures, monsters and machines
(`CREATURES.md`): things worth stopping for in the big wild. New species and their numbers are the designer's choice.

- [x] 4a. Sky (B67, B68): drifting clouds with volume, warm light near the sun, better stars and moon, cloud shadows on the land
- [ ] 4b. Trees: crowns of leaf clusters, branches that move, falling leaves
- [ ] 4c. Grass: denser near the player, gusts that travel, blades that bend away from whoever walks there
- [ ] 4d. Small life: birds, butterflies, seeds. Never mistaken for a creature or a find

4a can start now. Do 4b and 4c after 3b, or they are built twice. **Before merging 4b or 4c, ask the designer to run
`node tools/shots.js shots/ perf`:** leaves and grass can be slow in a way that counting does not show.

## 5. The player is a robot

- [x] 5a. **From the designer:** the picture, as `art/reference/robot.jpg`
- [x] 5b. Build it in code in `src/game/player.js` (the cape is `cape.js`), like today's traveller. Same size and joints, so that walking, throwing, the staff and
      the sack go on working. Look at the `player` pictures, by day and at night too
- [ ] 5c. Not close enough to the picture? Then Tripo and Blender, on the designer's computer

The drone can start from its back.

## 6. Evolution as discovery

Built: 84 evolutions for each kind to discover, on a map with floors, and a pack of ten. `TRIP.md`, "Evolution".

- [x] 6a. One page with the ways to do it, an example for each, and what becomes of the 14 forms: `EVOLUTION.md`. Looked at again on
      2026-12-24 beside the older system of chance: the suggestion is now F, the designer's own: a map between
      three pures to discover, and a pack of ten
- [x] 6b. The designer picked F, the mountain, with floors that are harder to reach and stronger going up. Built in full: the map, showing
      finds, the library, the pack, choosing on a trip, and the seven floors
- [ ] 6c. **From the designer, after playing:** is a new find common enough, and do the floors feel worth their price?
- [ ] 6d. Something for a team from the high floors to do: nests or lands that are too much for anybody else. *Suggested, not agreed*

## Open questions

Build on the right column until the designer says otherwise, and keep it easy to change.

| Question | Until then |
|---|---|
| Is the big wild new on every trip? | The land stays the same for each save, and the map fills in. Nests, finds and foes change |
| Can buildings stand anywhere? | On lots. Small decorations anywhere |
| What happens to forms already bought? | They are kept, always. Each became the pure on its corner, and the one a friend wore was packed three times |

**The setting:** the world has a story, and it is private. This repo is public. Do not look for it, quote it or guess: use no names and no
story in the game until the designer has written here what may be said.
