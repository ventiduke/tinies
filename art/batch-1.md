# Batch 1: Ember Mite, Spark Moth, Frost Snail

**Finished on 2026-12-22.** What was made is under "4. Result".

The Ember Mite and Spark Moth live in the yard from the start, next to the Puddle Slug. The Frost
Snail can share the slug's look.

| Creature | Save the picture as | Triangles, at most | Notes |
|---|---|---|---|
| Ember Mite | `art/reference/emberMite.jpg` | 600 | Five are drawn for one creature |
| Spark Moth | `art/reference/sparkMoth.jpg` | 3,000 | Wings open, so they can be cut free and flapped in code |
| Frost Snail | `art/reference/frostSnail.jpg` | 3,000 | |

`.png` is fine too, if that is what Gemini saves.

## 1. Pictures, in Gemini

Attach `art/reference/puddleSlug.jpg` and paste this once:

```
Make three separate pictures, one creature in each. Do not combine them into one picture, a sheet or a grid. If you can only make one picture per reply, make picture 1 now and the next one each time I say "next".

Use the attached picture only for its style: cozy low-poly game creature, soft chunky shapes, clean flat colours. Do not draw the slug itself.

Rules for all three pictures:
- One creature only, for 3D modelling, the whole body visible with space all around.
- Three-quarter front view from slightly above. Aspect ratio 1:1.
- Background: one flat light grey, no floor, no cast shadow. Soft even lighting with no strong highlights.
- Large round eyes in near-black #14161C.
- No thin, see-through or floating parts. No glow, particles, weather or effects. No text.

Picture 1, Ember Mite: a tiny round, chubby bug with a big head, a plump body like a coal, six short thick legs, two stubby feelers and a cheeky smile. Very simple shapes that still read when the creature is tiny. Standing evenly on all six legs, legs slightly apart and all visible. Colours: bright orange #FF7A1A body, deep red-brown #7A2A14 back plates, warm yellow #FFD15C belly and feeler tips. No flames or sparks.

Picture 2, Spark Moth: a small moth with a plump body made of chunky facets, a thick soft collar, four short rounded wings as thick as cushions, two short thick feelers shaped like little lightning bolts, and a gentle smile. Wings fully open and flat to the left and right, the same on both sides, all four completely visible. Tiny legs tucked in. Colours: warm yellow #FFE14A body, cream #FFF6D0 collar, violet #6A4FC4 wings with one large yellow #FFE14A spot on each, near-black #14161C feelers.

Picture 3, Frost Snail: a small snail, a cousin of the slug in the attached picture, with a low rounded body, a wide flat foot, two short thick eye stalks and a small sleepy smile. It carries a large chunky spiral shell made of big solid facets, with three short blunt crystals on top. Resting straight, head slightly raised, shell upright in the middle of the back. Colours: pale ice blue #BFE9F7 body, white #F4FBFF foot and throat, deep blue #2F6FB5 shell with a light cyan #9FE3FF spiral line and crystals. The shell is solid, not glass.
```

If one picture is not right, stay in the same chat and paste only that creature's prompt from below.

### Ember Mite

```
Use the attached picture only for its style: soft chunky low-poly shapes with clean flat colours. Draw a different creature.
A single tiny ember mite for 3D modelling: a round, chubby bug with a big head, a plump body like a glowing coal, six short thick legs, two stubby feelers, large round dark eyes and a cheeky smile. Very simple shapes that still read when the creature is tiny.
Colours: bright orange #FF7A1A body, deep red-brown #7A2A14 back plates, warm yellow #FFD15C belly and feeler tips, near-black #14161C eyes.
Pose: standing evenly on all six legs, facing forward, legs slightly apart.
View: three-quarter front view from slightly above, the whole body visible with space all around.
Background: one flat light grey, no floor, no cast shadow. Soft even lighting with no strong highlights.
One creature only. No flames, no sparks, no smoke, no glow, no thin or floating parts, no text.
Aspect ratio 1:1.
```

Make it again if a leg is hidden or thin, or if there is any fire around it.

### Spark Moth

```
Same style as before. Now a different creature.
A single small spark moth for 3D modelling: a plump fluffy-looking body made of chunky facets, a thick soft collar, four short rounded wings that are thick like cushions, two short thick feelers shaped like little lightning bolts, large round dark eyes and a gentle smile.
Colours: warm yellow #FFE14A body, cream #FFF6D0 collar, violet #6A4FC4 wings with one large yellow #FFE14A spot on each, near-black #14161C eyes and feelers.
Pose: wings fully open and flat to the left and right, the same on both sides, body straight, tiny legs tucked in.
View: three-quarter front view from above, all four wings completely visible with space all around.
Background: one flat light grey, no floor, no cast shadow. Soft even lighting with no strong highlights.
One creature only. No sparks, no lightning effects, no glow, no see-through or paper-thin wings, no floating parts, no text.
Aspect ratio 1:1.
```

Make it again if the wings are folded, overlap the body or differ from side to side.

### Frost Snail

```
Same style as before. Now a different creature, a cousin of the slug in the first picture.
A single small frost snail for 3D modelling: a low rounded body with a wide flat foot, two short thick eye stalks with round dark eyes and a small sleepy smile, carrying a large chunky spiral shell made of big ice-like facets, with three short blunt ice crystals on top.
Colours: pale ice blue #BFE9F7 body, white #F4FBFF foot and throat, deep blue #2F6FB5 shell with a light cyan #9FE3FF spiral line and crystals, near-black #14161C eyes.
Pose: resting flat and straight, head slightly raised, shell upright in the middle of the back.
View: three-quarter front view from slightly above, the whole body visible with space all around.
Background: one flat light grey, no floor, no cast shadow. Soft even lighting with no strong highlights.
One creature only. No snowflakes, no mist, no icicles hanging down, no see-through parts, no thin or floating parts, no text.
Aspect ratio 1:1.
```

Make it again if the crystals are thin, or the shell looks like glass.

## 2. Models, in Tripo

One picture each, Smart Mesh with triangles, private, and no texture: the colours are painted in
Blender, as for the slug. Ask for about 500 triangles for the Ember Mite and 2,000 for the others.

Smart Mesh P1 is listed at 35 credits and P2 at 100. Try P1 on the Frost Snail first and compare it
with the slug, which was made by hand in Tripo. Agree a credit limit for the batch before spending any.

Save the exports as `art/tripo/<name>.glb`.

## 3. Into the game

1. Follow "Making a creature model" in `ASSETS.md`, with `art/blender/puddleSlug.py` as the example for colours.
2. Look at each one in the yard's orange light, in the wild by day, and at night. Colours must read in all three.
3. Open a pull request, merge it when the tests pass, check the live page, then share the plain live link.
   Links with `cam` or `look` hold the camera still and are only for taking pictures.

## 4. Result

Made through Tripo's connected tools with Smart Mesh P1, no texture, one try each: 3 x 35 = 105 credits by
Tripo's price list. Those tools have no privacy setting.

| Creature | Asked for | Tripo made | In the game | Size (wide, long, high) | File |
|---|---|---|---|---|---|
| Ember Mite | 550 | 566 | 598 | 0.26 x 0.36 x 0.25 m | 16 KB |
| Spark Moth | 2,200 | 2,100 | 2,184 | 0.65 x 0.25 x 0.39 m | 57 KB |
| Frost Snail | 2,000 | 1,980 | 1,916 | 0.50 x 1.25 x 0.72 m | 47 KB |

P1 keeps to the triangle count, and gives clean facets and separate parts (shell, crystals, wings, eyes), so
the colours could be painted by part. The snail's spiral is part of the shape. What it left out was added in
Blender as thin patches on the surface: the mite's face, and the moth's smile and wing spots.
`art/blender/creature.py` holds the shared steps, and each creature has its own short script.
