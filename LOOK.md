# How Tinies should look

A handmade toy diorama: chunky low-poly shapes, flat facets, clear flat colours, soft light. The four
finished creatures set the style. Everything else is built to stand beside them.

**Targets:** [home](art/look/target-home.jpg), [day](art/look/target-day.jpg), [night](art/look/target-night.jpg).
**Before:** [art/look/before/](art/look/before/). **Other creatures:** [sheet](art/look/other-creatures.jpg).

The targets show the mood, not the plan. Where they and the data disagree, the data wins. Do not copy
these from them: the green marsh pools at night (green means Toxic), the wild's boulders standing in
the middle at night, the missing red ring under the toad, the round shadow away from the player's feet.

## Checks

Judge a screenshot against these. Numbers are for the pictures from `tools/shots.js`.

### Everywhere
1. **Creatures and the player are the most colourful, most contrasting things in view.** Ground is
   calmer: less saturated, middle brightness.
2. **One clear light direction.** Everything that stands on the ground has a soft-edged shadow touching it.
3. **Shadows are tinted** (violet at home, blue-green by day, navy at night). Nothing is pure black.
4. **Facets are visible** on anything larger than a hand, and there is no fine noise or photo texture.
5. **The sky is a gradient** with chunky, slowly drifting clouds or stars, and layered hills fade into the horizon colour.
   There is no visible edge where the ground stops.
6. **No two plants or rocks side by side look like copies:** size, turn and tint vary.

### Home: late afternoon
7. Low warm sun from the left as seen from the gate, with long shadows. Peach low in the sky, soft blue above.
8. Windows, lamps, string lights and the fire are the warmest, brightest spots. The purple breeding
   station is the only cool glow.
9. The cottage reads as a home: plaster, timber, chunky shingles, chimney smoke, flower boxes.
10. Each station can be told apart by its outline from the middle of the yard.

### Day
11. High sun, short shadows, blue sky to cream horizon.
12. The five terrains differ in **colour, height and shape**, so each is known at 40 m:

| Terrain | Ground | What stands on it | At night |
|---|---|---|---|
| Sunlit clearing | Pale gold | Short golden grass, yellow flowers, light shafts by day | Grey-gold, flowers closed |
| Tall grass | Deep green | Dense waving blades to the player's waist | Amber resin drops, fireflies |
| Marsh | Teal mud, flat bright pools | Reeds, cattails, lily pads | Pools reflect pale moonlight |
| Ash field | Warm charcoal | Burnt stumps, cracks with ember light | Embers easier to see |
| Shaded rocks | Slate blue | Tall mossy boulders | Violet moss glows softly |

### Night
13. **Bright enough to play.** The ground is mid blue-teal, never near black. Moonlight gives every
    creature a pale rim.
14. Creatures keep their own colours. Orange still looks orange.
15. Warm light comes only from the lantern, resin, embers, fireflies and fire.

### Reading a fight
16. **Friend or foe in half a second:** a smooth cyan ring for friends, a red ring with outward points
    for enemies, a thin broken white ring for neutral. Shape as well as colour, so it works for
    people who do not see red and green apart.
17. **Enemies look like enemies without the ring:** spikes, brows, heavier and darker shapes.
18. **Where a throw lands** is a bright ring with a centre dot, clear on every terrain, day and night.
19. **No effect hides a creature.** Clouds are see-through in the middle and strongest at the edge, in uneven banks, never an even ring.
    **No words hide an effect:** a reaction is named once, above the scene, and each target has one number.
    Judge effects from where the player stands, not close up.

## Palette

| | Home | Day | Night |
|---|---|---|---|
| Sky, top | `#9CB5D1` | `#85CBFE` | `#1D2868` |
| Sky, horizon and haze | `#FEC996` | `#FBF5DB` | `#308698` |
| Hills | `#77A2A5` | `#A2CCE5` | `#357790` |
| Grass, lit | `#868935` | `#83A355` | `#164F6D` |
| Grass, in shade | `#3D503A` | `#3A5A3A` | `#13334D` |
| Light | `#FFC98A` | `#FFF2D8` | `#B8D4FF` |

These are colours as seen on screen, after light. Materials are set to whatever gives them.
Wood `#8A5A34`, dark timber `#5A3B26`, plaster `#F3E3C3`, roof `#B4492F`, stone `#8D8F9A`, path
`#D9B98A`. Player, a robot (`art/reference/robot.jpg`): charcoal cloth `#535062`, pack `#625E70`, hot pink lining, stitches and
bedroll `#F5418F`, purple patches `#8248D8` (the player can change these two; judge pictures in pink and purple), gold fittings `#CF9845`, cream face `#F3E4C6`. The pink is what finds it at night.

Colours with a meaning stay with that meaning: cyan and red rings, and the status colours in `data/effects.json`.

| Creature | Colours |
|---|---|
| Slick Beetle | Bottle-green shell with a few oil-coloured facets, gold rim, honey body |
| Glowworm | Cream, amber bulb |
| Gnasher Grub | Leaf green |
| Pebbleback | Warm grey stone, moss |
| Gloomwisp | Indigo, lilac face |
| Bristleback (enemy) | Rust plates, brown body |
| Puddler (enemy) | Dark teal jelly, pale belly |
| Nibbler (enemy) | Magenta-purple, white teeth |

## Shapes and materials

- Build from a few big forms. Round things use 8 to 12 sides. Taper and bend straight things a little:
  nothing in the yard is a perfect box.
- Colour is per facet, in the vertex colours. One matt material for nearly everything. Shine only
  where it says something: eyes, water, jelly, oil, ice.
- Eyes are big, dark and faceted, with one pale highlight, and they blink.
- Repeated scenery is instanced. A creature or a building is one draw call, or close to it.
- One sun with one shadow map. Tone mapping is on. No bloom pass: glows are soft see-through discs.

## Movement

- **Everything alive moves a little,** out of step with its neighbours: breath, blink, a look around.
- **Feet follow the ground.** Steps are driven by distance covered, not by time, so nothing slides.
- **Attacks have three parts:** a short lean back, a fast strike, a slower return. The strike lands on
  the frame the rules say it hits.
- **A hit shows within one frame:** flash, squash, a small push of the drawing only.
- Weight shows: Pebbleback and Bristleback move slowly and land hard, moths and wisps drift.
- Grass, reeds and flags sway from one shared wind.
- The player balances on one ball: it leans into a start, tips back to brake, and the ball turns with the ground covered
  (held back at a sprint, or it would seem to stand still). The cape is a small cloth moved by speed, wind and gravity.
- The robot on tracks hardly leans, its plates run and turn against each other on the spot, and the hood stays a little behind its head. The one on a wheel leans
  with all of it, while its gyroscope stays level and its six eyes look where they like. Neither has a sack: their gauges show how full it is, and tremble when it is upset.
- The sack swings as the player runs, grows with its load, and bulges and wriggles when what is in it is upset.
- Screen shake is small, only for big reactions near the player, and can be turned off.

## Effects

**The world is low-poly and flat; the effects are not.** Fire, water, ice and light look like the real
thing, clear and crisp, so whatever is happening stands out from the scenery. No outlines, no flat
coloured shapes, no cartoon stars or puffs. 125 ready ones are in `EFFECTS.md`.

- One noise picture and one set of light colours (`effects/air.js`) feed every effect, so smoke has a
  lit side and a shaded side, and water, ice, honey and oil reflect the sky they are under.
- Fire and lightning light up the ground and creatures around them, a lot at night and a little by day.
- Hard edges, small pieces, thin lines. Detail comes from many small sparks and drops, not from big shapes.
- Smoke-like pieces fade out where they meet the ground.

Statuses sit **on** the creature. Each has its own shape and movement, so it can be told apart without
colour. More strength means more or larger pieces.

| Status | Looks like |
|---|---|
| Burning | Flames licking up from the back, embers, a little dark smoke |
| Wet | Beads that run down, fall and splash, a puddle that mirrors the sky, a darker shiny body |
| Charged | Thin white-hot arcs jumping over the body and into the ground |
| Frozen | Clear ice shards on the body, frost creeping over the ground, then a block of ice when frozen solid |
| Oiled | Black glossy drips and a slick with a thin film of colour |
| Sticky | Glossy honey with strands to the ground |
| Toxic | Thin-skinned bubbles that rise and pop in green vapour |
| Glowing | A soft halo and slow motes |
| Lure | Fine pink rings closing inwards, motes spiralling in |
| Fear | Dark violet tongues and wisps reaching outwards |

Reactions are bigger, one-off events, each with its own outline: a forked bolt, billowing steam with an
open middle, a fireball that cools into smoke over scorched ground, a burst of ice shards, a low rolling
haze. They are never named or explained in the scene.

Areas have real surfaces: charred ground with glowing cracks, water, cracked ice, oil, honey, scum,
crawling arcs. A thin line marks the true edge where the surface alone does not.

Particles are pooled and instanced: no new objects during play. All camera-facing pieces are one draw
call, all ground marks another.

## Budgets

Measured with `node tools/shots.js OUTDIR perf` at 1920×1080 on Intel Arc integrated graphics.
"Slow" is with the processor slowed four times.

| | Before | After | Limit |
|---|---|---|---|
| Frame, home / day / night / fight | 4.9 / 2.9 / 2.9 / 3.6 ms | 7.2 / 6.3 / 7.1 / 11.3 ms | 8 ms |
| Slow frame, same order | 9.8 / 7.3 / 7.9 / 10.2 ms | 15.2 / 11.2 / 10.9 / 16.6 ms | 14 ms |
| Draw calls, same order | 240 / 338 / 339 / 476 | 141 / 137 / 145 / 296 | 200 |
| First load | 3.0 MB, uncompressed | 3.1 MB, 0.8 MB sent | 8 MB |

The "fight" here has 24 extra creatures at once, more than a real one. It is over the limits, but still under
the 16.7 ms that 60 frames a second need. Slow frames differ by 2 to 7 ms from one run to the next.

If a computer cannot keep up, `src/game/quality.js` lowers the number of pixels and redraws shadows less often.
