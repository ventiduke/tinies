# Colours the Ember Mite, and gives it the eyes and smile that Tripo left out. Five are drawn for one
# creature, so it must stay under 600 triangles. How to run it: see creature.py.
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from creature import DARK, SHINE, Paint, files, load, save

BODY, PLATES, BELLY, MOUTH = "#FF7A1A", "#8E3A20", "#FFD15C", "#5A1C0E"
source, target = files()
work = load(source)
paint = Paint(work)


LEGS = ((-0.19, 0.095), (0.065, 0.055), (0.33, 0.1))  # how far back each leg is, and half its reach


def colour(face):
    at = face.calc_center_median()
    if at.z < -0.155 and abs(at.x) > 0.165 and any(abs(at.y - middle) < reach for middle, reach in LEGS):
        return BODY
    front_edge = -0.24 < at.y < -0.19 and at.z > -0.1 and face.normal.y < -0.8  # of the plates, around the head
    if at.y < -0.2 and not front_edge and (at.z > -0.15 or at.y < -0.27):  # the head, with yellow tips on the feelers
        return BELLY if all(v.co.z > 0.275 for v in face.verts) else BODY
    rim = -0.085 + 0.06 * max(0, 0.36 - at.y) / 0.56  # the edge of the plates rises towards the head
    return PLATES if at.z > rim or front_edge else BELLY


for face in list(work.faces):
    paint.fill([face], colour(face))
for side in (-1, 1):
    look = (-side * 0.45, 1, 0)
    paint.patch((side * 0.13, -0.42, 0.02), look, 0.115, 0.13, DARK, lift=0.012, dome=0.005)
    paint.patch((side * 0.13 - 0.018, -0.42, 0.05), look, 0.03, 0.034, SHINE, sides=4, lift=0.02, turn=0)
paint.smile((0, -0.45, -0.065), (0, 1, 0), 0.13, 0.03, 0.022, MOUTH, lift=0.006)
save(work, "emberMite", target, 0.36)
