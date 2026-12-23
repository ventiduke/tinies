# Colours the Spark Moth, adds the wing spots and smile that Tripo left out, and keeps the four wings
# as separate parts that turn at the body, for the game to flap. How to run it: see creature.py.
import os
import sys

from mathutils import Vector

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from creature import DARK, SHINE, Paint, box, files, islands, load, save

BODY, COLLAR, WING, MOUTH = "#FFE14A", "#FFF6D0", "#6A4FC4", "#6B3A20"
source, target = files()
work = load(source)
pieces = islands(work)
paint = Paint(work)
collar = pieces[0]
paint.fill([f for g in pieces for f in g], BODY)
paint.fill(collar, COLLAR)

wings, eyes = [], []
for piece in pieces[1:]:
    low, high = box(piece)
    middle, side = (low + high) / 2, 1 if low.x + high.x > 0 else -1
    if max(abs(low.x), abs(high.x)) > 0.3:
        upper = middle.z > 0
        paint.fill(piece, WING)
        spot = Vector((side * (0.31 if upper else 0.24), middle.y, 0.105 if upper else -0.173))
        size = 0.15 if upper else 0.115
        spots = [f for way in (1, -1) for f in paint.patch(spot, (0, way, 0), size, size, BODY, lift=0.005)]
        root = Vector((side * min(abs(low.x), abs(high.x)), middle.y, 0))
        near = [v.co for f in piece for v in f.verts if abs(v.co.x - root.x) < 0.05]
        root = sum(near, Vector()) / len(near)
        wings.append((f"wing{'Left' if side > 0 else 'Right'}{'Upper' if upper else 'Lower'}", piece + spots, root))
    elif low.z > 0.1:
        paint.fill(piece, DARK)  # feelers
    elif high.y < -0.12 and low.z > 0:
        paint.fill(piece, DARK)
        eyes.append(middle)
assert len(wings) == 4 and len(eyes) == 2, f"found {len(wings)} wings and {len(eyes)} eyes"

for eye in eyes:
    paint.patch(eye + Vector((-0.01, 0, 0.018)), (0, 1, 0), 0.02, 0.022, SHINE, sides=6, lift=0.003)
paint.smile((0, -0.18, 0.03), (0, 1, 0), 0.06, 0.012, 0.01, MOUTH, lift=0.004)
save(work, "sparkMoth", target, 0.65, wings)
