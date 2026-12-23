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
for piece, make in module.PIECES:
    if only and piece.name not in only:
        continue
    kit.FAR = False
    piece.reset()
    make(piece)
    lo, hi = piece.size()
    piece.bake(ground=getattr(module, "GROUND", True))
    note = {"id": piece.name, "group": group, "tags": piece.tags, "size": [round(hi[0] - lo[0], 2), round(hi[2], 2), round(hi[1] - lo[1], 2)], "triangles": len(piece.faces)}
    for key, value in (("leaves", piece.leaves), ("wind", piece.wind), ("leafy", piece.leafy), ("note", piece.note)):
        if value:
            note[key] = value
    pieces.append((piece.name, piece))
    if piece.wants_far:
        far = kit.Piece(piece.name)
        kit.FAR = True
        make(far)
        kit.FAR = False
        if len(far.faces) < len(piece.faces) * 0.7:  # else it is not worth a second shape
            far.bake(rays=16, ground=getattr(module, "GROUND", True))
            note["far"] = len(far.faces)
            pieces.append((piece.name + "_far", far))
    notes.append(note)
    print(f"  {piece.name}: {note['triangles']} triangles{', far ' + str(note['far']) if 'far' in note else ''}, {note['size']}")
name = group if not only else "test"
kit.write_glb(out / f"{name}.glb", pieces)
(out / f"{name}.json").write_text(json.dumps(notes, indent=1), encoding="utf-8")
print(f"{group}: {len(notes)} pieces, {sum(n['triangles'] for n in notes)} triangles")
