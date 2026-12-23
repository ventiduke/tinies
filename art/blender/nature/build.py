"""Builds the nature library, one group at a time. All groups together take about a minute:

    blender -b --factory-startup --python-exit-code 1 --python art/blender/nature/build.py -- trees [only=oak1,oak2]

Writes art/blender/nature/out/GROUP.glb and GROUP.json (not in git). tools/art/nature.js runs this for every
group at the same time, makes the small copies in assets/nature/ and writes the list the game reads.
"""

import json
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
import importlib  # noqa: E402

import kit  # noqa: E402

args = sys.argv[sys.argv.index("--") + 1:]
group, only = args[0], next((a[5:].split(",") for a in args if a.startswith("only=")), None)
module = importlib.import_module(group)
out = HERE / "out"
out.mkdir(exist_ok=True)
pieces, notes = [], []


def add(name, piece, rays):
    """The piece, and each of its parts as a shape beside it."""
    still = piece.faces
    piece.bake(rays=rays, ground=getattr(module, "GROUND", True))
    pieces.append((name, piece))
    for part, (faces, _) in piece.parts.items():
        other = kit.Piece(name)
        other.faces = faces
        other.bake(rays=rays, ground=False)
        pieces.append((f"{name}+{part}", other))
    return len(still) + sum(len(f) for f, _ in piece.parts.values())


def how(piece):
    out = []
    for part, (_, h) in piece.parts.items():
        q = {"name": part}
        if "spin" in h:
            (x, y, z), speed = h["spin"]
            a = h.get("at", (0, 0, 0))
            q.update(axis=[x, z, -y], speed=speed, at=[round(a[0], 3), round(a[2], 3), round(-a[1], 3)])
        if "glass" in h:
            q["glass"] = h["glass"]
        out.append(q)
    return out


for piece, make in module.PIECES:
    if only and piece.name not in only:
        continue
    kit.FAR = False
    piece.reset()
    make(piece)
    if hasattr(piece, "joints"):
        piece.paint_coat()
    lo, hi = piece.size()
    total = add(piece.name, piece, 26)
    note = {"id": piece.name, "group": group, "tags": piece.tags, "size": [round(hi[0] - lo[0], 2), round(hi[2], 2), round(hi[1] - lo[1], 2)], "triangles": total}
    if piece.parts:
        note["parts"] = how(piece)
    for key, value in (("leaves", piece.leaves), ("wind", piece.wind), ("leafy", piece.leafy), ("note", piece.note)):
        if value:
            note[key] = value
    if hasattr(piece, "joints"):
        r = lambda v: round(v, 4)
        note.update(plan=piece.plan, main=piece.main, how=piece.how, joints=[[n, [r(p.x), r(p.z), r(-p.y)], -1 if k is None else k] for n, p, k in piece.joints])
    if piece.wants_far:
        far = kit.Piece(piece.name)
        kit.FAR = True
        make(far)
        kit.FAR = False
        if len(far.faces) + sum(len(f) for f, _ in far.parts.values()) < total * 0.7:  # else it is not worth a second shape
            note["far"] = add(piece.name + "_far", far, 16)
    notes.append(note)
    print(f"  {piece.name}: {note['triangles']} triangles{', far ' + str(note['far']) if 'far' in note else ''}, {note['size']}")
name = group if not only else "test"
kit.write_glb(out / f"{name}.glb", pieces)
(out / f"{name}.json").write_text(json.dumps(notes, indent=1), encoding="utf-8")
print(f"{group}: {len(notes)} pieces, {sum(n['triangles'] for n in notes)} triangles")
