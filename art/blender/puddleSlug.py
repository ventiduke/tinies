# Colours the Puddle Slug: flat facets in wet blues, with a pale foot and throat. The picture in
# art/reference is cream, which looked unpainted in the game.
# Tripo's export has no texture, so the colours are stored on the mesh itself: one material, no image.
#
#   blender -b --factory-startup --python-exit-code 1 --python art/blender/puddleSlug.py -- IN.glb OUT.glb
#
# IN is art/tripo/puddleSlug.glb after resizing to 0.49 m high, with all its triangles. Tripo put
# most of them inside the mouth, so only the mouth is simplified here.
import sys

import bmesh
import bpy
from mathutils import Vector

source, target = sys.argv[sys.argv.index("--") + 1:][:2]


def linear(code):
    parts = [int(code[i:i + 2], 16) / 255 for i in (1, 3, 5)]
    return Vector([c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4 for c in parts])


BODY, BACK, PALE, DARK = linear("#58B4D6"), linear("#1F6FA8"), linear("#D5F0EE"), linear("#14161C")


def step(low, high, value):
    t = min(1, max(0, (value - low) / (high - low)))
    return t * t * (3 - 2 * t)


bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=source)
slug = next(o for o in bpy.context.scene.objects if o.type == "MESH")
bpy.context.view_layer.objects.active = slug
slug.select_set(True)
bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
slug.name = slug.data.name = "puddleSlug"
mesh = slug.data


def in_smile(point):
    return abs(point.x) < 0.063 and 0.255 < point.z < 0.31 and point.y < -0.45


work = bmesh.new()
work.from_mesh(mesh)
bmesh.ops.remove_doubles(work, verts=work.verts, dist=0.0002)  # GLB files store seam points twice
bmesh.ops.remove_doubles(work, verts=[v for v in work.verts if in_smile(v.co)], dist=0.0085)
bmesh.ops.dissolve_degenerate(work, edges=work.edges, dist=0.0001)
bmesh.ops.triangulate(work, faces=work.faces)
work.to_mesh(mesh)
work.free()
print("REPORT", len(mesh.polygons), "triangles,", sum(all(in_smile(mesh.vertices[i].co) for i in f.vertices) for f in mesh.polygons), "of them in the smile")
mesh.shade_flat()

# The middle of each eyeball: everything above the stalks, on its own side.
top = max(v.co.z for v in mesh.vertices)
eyes = []
for side in (-1, 1):
    points = [v.co for v in mesh.vertices if v.co.z > top - 0.05 and v.co.x * side > 0]
    eyes.append(Vector([(min(p[i] for p in points) + max(p[i] for p in points)) / 2 for i in range(3)]))


def smile(face):
    """The smile is a narrow groove across the front of the head."""
    return face.area < 1.2e-4 and all(in_smile(mesh.vertices[i].co) for i in face.vertices)


def colour(face):
    at = face.center
    for eye in eyes:
        away = at - eye
        if away.length < 0.045:
            return DARK if away.normalized().y < -0.72 else PALE
    if smile(face):
        return DARK.lerp(BODY, 0.25)
    # The back is darker, above a line that falls towards the tail.
    line = 0.16 - 0.2 * max(0, at.y)
    side = BODY.lerp(BACK, step(-0.02, 0.03, at.z - line) * step(-0.27, -0.17, at.y))
    # The skirt of the foot, and the throat under the chin.
    pale = max(1 - step(0.03, 0.06, at.z), step(0.45, 0.75, -face.normal.y) * (1 - step(0.17, 0.21, at.z)))
    return side.lerp(PALE, pale)


layer = mesh.color_attributes.new("Color", "FLOAT_COLOR", "CORNER")
for face in mesh.polygons:
    shade = (*colour(face), 1)
    for corner in face.loop_indices:
        layer.data[corner].color = shade
mesh.color_attributes.active_color = layer

material = bpy.data.materials.new("slug")
material.use_nodes = True
nodes = material.node_tree
shader = nodes.nodes["Principled BSDF"]
shader.inputs["Roughness"].default_value = 0.55
paint = nodes.nodes.new("ShaderNodeVertexColor")
paint.layer_name = "Color"
nodes.links.new(paint.outputs["Color"], shader.inputs["Base Color"])
mesh.materials.clear()
mesh.materials.append(material)
while mesh.uv_layers:
    mesh.uv_layers.remove(mesh.uv_layers[0])

bpy.ops.export_scene.gltf(filepath=target, export_format="GLB", export_yup=True, export_vertex_color="MATERIAL")
