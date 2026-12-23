# Shared steps for painting a Tripo creature in Blender. The export has no texture, so colours are
# stored on the mesh itself: one material, no image. Used by the script of each creature.
#
#   blender -b --factory-startup --python-exit-code 1 --python art/blender/NAME.py -- art/tripo/NAME.glb art/blender/NAME.glb
#
# Everything is placed in Tripo's own size (about 1 long), turned to face -Y, and scaled at the end.
import sys

import bmesh
import bpy
from mathutils import Matrix, Vector
from mathutils.bvhtree import BVHTree

DARK = "#14161C"
SHINE = "#6E727C"


def linear(code):
    parts = [int(code[i:i + 2], 16) / 255 for i in (1, 3, 5)]
    return Vector([c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4 for c in parts])


def files():
    return sys.argv[sys.argv.index("--") + 1:][:2]


def load(source):
    """The Tripo mesh, facing -Y, with its seam points joined."""
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=source)
    found = next(o for o in bpy.context.scene.objects if o.type == "MESH")
    work = bmesh.new()
    work.loops.layers.float_color.new("Color")  # adding these later would lose track of the faces
    work.faces.layers.int.new("part")
    work.from_mesh(found.data)
    work.transform(Matrix.Rotation(-1.5707963267948966, 4, "Z") @ found.matrix_world)  # Tripo faces +X
    for thing in list(bpy.context.scene.objects):
        bpy.data.objects.remove(thing)
    bmesh.ops.remove_doubles(work, verts=work.verts, dist=0.0001)
    bmesh.ops.triangulate(work, faces=work.faces)
    work.normal_update()
    return work


def islands(work):
    """Groups of faces that touch each other, largest first."""
    left, groups = set(work.faces), []
    while left:
        first = left.pop()
        group, todo = [first], [first]
        while todo:
            for edge in todo.pop().edges:
                for face in edge.link_faces:
                    if face in left:
                        left.remove(face)
                        group.append(face)
                        todo.append(face)
        groups.append(group)
    return sorted(groups, key=len, reverse=True)


def pair(work, faces):
    """Joins triangles into quads, so that a colour ends along an edge and not in a zigzag."""
    edges = {e for f in faces for e in f.edges}
    bmesh.ops.join_triangles(work, faces=list(faces), angle_face_threshold=0.7, angle_shape_threshold=1.2)
    return [f for f in work.faces if any(e in edges for e in f.edges)]


def box(faces):
    points = [v.co for f in faces for v in f.verts]
    return (Vector([min(p[i] for p in points) for i in range(3)]), Vector([max(p[i] for p in points) for i in range(3)]))


class Paint:
    """Colours for faces, and thin patches laid on the surface for details the mesh does not have."""

    def __init__(self, work):
        self.work = work
        self.layer = work.loops.layers.float_color["Color"]
        self.tree = BVHTree.FromBMesh(work)

    def fill(self, faces, code):
        shade = (*linear(code), 1)
        for face in faces:
            for loop in face.loops:
                loop[self.layer] = shade

    def _on_surface(self, at, look, lift):
        look = Vector(look).normalized()
        hit = self.tree.ray_cast(Vector(at) - look * 0.5, look, 1)[0]
        if hit is None:
            raise SystemExit(f"nothing to paint on at {tuple(at)}")
        return hit - look * lift

    def patch(self, at, look, wide, high, code, sides=8, lift=0.004, dome=0.0, turn=0.5):
        """A many-sided spot around `at`, seen along `look`. Returns its faces."""
        from math import cos, pi, sin
        look = Vector(look).normalized()
        right = look.cross(Vector((0, 0, 1))).normalized()
        up = right.cross(look)
        ring = [self.work.verts.new(self._on_surface(Vector(at) + right * wide / 2 * cos((i + turn) * 2 * pi / sides) + up * high / 2 * sin((i + turn) * 2 * pi / sides), look, lift)) for i in range(sides)]
        middle = self.work.verts.new(self._on_surface(at, look, lift + dome))
        faces = [self.work.faces.new((middle, ring[i], ring[(i + 1) % sides])) for i in range(sides)]
        return self._finish(faces, look, code)

    def smile(self, at, look, wide, drop, thick, code, steps=4, lift=0.004):
        look = Vector(look).normalized()
        right = look.cross(Vector((0, 0, 1))).normalized()
        up = right.cross(look)
        rows = []
        for i in range(steps + 1):
            t = 2 * i / steps - 1
            rows.append([self.work.verts.new(self._on_surface(Vector(at) + right * t * wide / 2 + up * (drop * t * t + side * thick / 2), look, lift)) for side in (1, -1)])
        faces = []
        for (a, b), (c, d) in zip(rows, rows[1:]):
            faces += [self.work.faces.new((a, b, c)), self.work.faces.new((c, b, d))]
        return self._finish(faces, look, code)

    def _finish(self, faces, look, code):
        self.work.normal_update()
        for face in faces:
            if face.normal.dot(look) > 0:
                face.normal_flip()
        self.fill(faces, code)
        return faces


def _object(name, work, material):
    mesh = bpy.data.meshes.new(name)
    work.to_mesh(mesh)
    mesh.shade_flat()
    mesh.materials.append(material)
    mesh.color_attributes.active_color = mesh.color_attributes["Color"]
    thing = bpy.data.objects.new(name, mesh)
    bpy.context.scene.collection.objects.link(thing)
    return thing


def save(work, name, target, long, parts=()):
    """Scales so the longest side is `long` metres, puts it on the floor, and writes the GLB.

    `parts` are (name, faces, pivot). Each becomes an empty at its pivot with the mesh inside, because
    compression moves the origin of a mesh, but leaves the empty around it where it is.
    """
    bmesh.ops.triangulate(work, faces=work.faces)
    low, high = box(work.faces)
    size = long / max(high - low)
    middle = (low + high) / 2
    place = Matrix.Scale(size, 4) @ Matrix.Translation((-middle.x, -middle.y, -low.z))
    named = {f: part for part, faces, _ in parts for f in faces}
    tag = work.faces.layers.int["part"]
    order = [part for part, _, _ in parts]
    for face in work.faces:
        face[tag] = order.index(named[face]) + 1 if face in named else 0

    material = bpy.data.materials.new(name)
    material.use_nodes = True
    nodes = material.node_tree
    shader = nodes.nodes["Principled BSDF"]
    shader.inputs["Roughness"].default_value = 0.6
    colour = nodes.nodes.new("ShaderNodeVertexColor")
    colour.layer_name = "Color"
    nodes.links.new(colour.outputs["Color"], shader.inputs["Base Color"])

    for index, (part, pivot) in enumerate([(name, None)] + [(p, v) for p, _, v in parts]):
        piece = work.copy()
        layer = piece.faces.layers.int["part"]
        bmesh.ops.delete(piece, geom=[f for f in piece.faces if f[layer] != index], context="FACES")
        if not piece.faces:
            raise SystemExit(f"nothing is left in the part {part}")
        piece.faces.layers.int.remove(piece.faces.layers.int["part"])
        if pivot is None:
            piece.transform(place)
            _object(name, piece, material)
        else:
            hinge = place @ Vector(pivot)
            piece.transform(Matrix.Translation(-hinge) @ place)
            empty = bpy.data.objects.new(part, None)
            empty.location = hinge
            bpy.context.scene.collection.objects.link(empty)
            _object(part + "Mesh", piece, material).parent = empty
        piece.free()
    print("REPORT", name, len(work.faces), "triangles,", " x ".join(f"{(high - low)[i] * size:.2f}" for i in range(3)), "m (wide, long, high)")
    bpy.ops.export_scene.gltf(filepath=target, export_format="GLB", export_yup=True, export_vertex_color="MATERIAL")
