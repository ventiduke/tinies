# Colours the Frost Snail. Its shell, crystals and pupils are separate pieces of the Tripo mesh.
# How to run it: see creature.py.
import os
import sys

import bmesh
from mathutils import Vector

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from creature import DARK, SHINE, Paint, box, files, islands, load, pair, save

BODY, FOOT, SHELL, ICE, MOUTH = "#BFE9F7", "#F4FBFF", "#2F6FB5", "#9FE3FF", "#1E4A68"
source, target = files()
work = load(source)
body, shell, *rest = islands(work)
crystals = [g for g in rest if box(g)[1].y > -0.2]
pupils = [f for g in rest if box(g)[1].y <= -0.2 for f in g]
eyes = [sum(box([f for f in body if all(v.co.x * side > 0.09 and v.co.z > 0.145 for v in f.verts)]), Vector()) / 2 for side in (-1, 1)]
# The pupils are replaced with larger ones, as in the picture.
bmesh.ops.delete(work, geom=pupils, context="FACES")
body = pair(work, body)

paint = Paint(work)


def foot(face):
    at = face.calc_center_median()
    throat = at.z < -0.115 and -at.y > 0.335 + 0.36 * (at.z + 0.26)
    return all(v.co.z < -0.222 for v in face.verts) or throat


def mouth(face):
    return all(abs(v.co.x) < 0.047 and -0.02 < v.co.z < 0.03 and v.co.y < -0.45 for v in face.verts) and face.calc_area() < 1.6e-4


def spiral(face):
    """The step between two turns of the shell, and the lip at its opening."""
    at, side = face.calc_center_median(), abs(face.normal.x)
    turns = (Vector((at.y - 0.085, at.z + 0.056)).length < 0.135) and side < 0.6 and abs(at.x) > 0.12
    lip = at.y < 0 and at.z < -0.055 and (abs(face.normal.z) > 0.5 or at.z < -0.145)
    return turns or lip


paint.fill(body, BODY)
paint.fill([f for f in body if foot(f)], FOOT)
paint.fill([f for f in body if mouth(f)], MOUTH)
paint.fill(shell, SHELL)
paint.fill([f for f in shell if spiral(f)], ICE)
for crystal in crystals:
    paint.fill(crystal, ICE)
for eye in eyes:
    look = (0, 1, 0)
    paint.patch(eye, look, 0.046, 0.05, DARK, lift=0.006, dome=0.003)
    paint.patch(eye + Vector((-0.007, 0, 0.01)), look, 0.014, 0.014, SHINE, sides=6, lift=0.0105)
save(work, "frostSnail", target, 1.25)
