# Puddle Slug: first model

Target: about 1.15 m long, and as wide and high as the picture suggests, at most 3,000 triangles. No skeleton.

## 1. Gemini picture

The approved picture is `art/reference/puddleSlug.jpg`, made with Gemini on 2026-12-22.

```
A single small creature for 3D modelling: a friendly puddle slug, about twice as long as it is tall, with a low rounded body, a smooth wet-looking back, a wide flat foot, two short thick eye stalks with round dark eyes, and a small smile. Style: cozy stylized low-poly game creature, soft chunky shapes, clean flat colours. Colours: very pale cream #E9E2D0 body, slightly darker beige #CFC4AC back, near-black #1B1D22 eyes.
Pose: resting flat and straight, not curled, head slightly raised.
View: three-quarter front view from slightly above, the whole body visible with space all around.
Background: one flat light grey, no floor, no puddle, no cast shadow. Soft even lighting with no strong highlights.
One creature only. No water drops, no slime trail, no thin or floating parts, no text.
Aspect ratio 1:1.
```

Make it again if the body is curled, an eye stalk is thin or hidden, or there is water around it.
The colours were pale on purpose, to take on the colour of the creature's type. That looked unpainted in
the game, so later creatures get their own clear colours in the prompt.

## 2. Tripo model

1. In 3D Workspace choose **Smart Mesh**, with **triangles** and a count of about **2,000**.
2. Upload `art/reference/puddleSlug.jpg` as a single picture.
3. Set **Privacy** to **Private**, read the credit cost, then generate.
4. Turn it round. Keep it if both eye stalks are whole, the back is smooth and the foot is flat.
5. On the **Texture** tab, add the texture from the same picture.
6. Export as **GLB** with textures, and save it as `art/tripo/puddleSlug.glb`.

## 3. What was done with it

The Tripo export (4,595 triangles) came without a texture, so `art/blender/puddleSlug.py` paints
the mesh. It is wet blue rather than the cream of the picture. The script also simplifies
the mouth, which held most of the triangles.
The result is `art/blender/puddleSlug.glb` (1,247 triangles, 1.15 m long), and the small copy the
game loads is `assets/models/puddleSlug.glb`.
