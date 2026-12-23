"""The moon and its pieces, and clouds. Not standing on anything: the middle is at the origin."""

import math

import bmesh
import bpy
from mathutils import noise

import kit
from kit import TAU, Piece, V, at, mix, shade

GROUND = False
PIECES = []


def piece(name, tags, **more):
    def keep(make):
        PIECES.append((Piece(name, "sky " + tags, **more), make))
        return make
    return keep


R = 10.0


def ball(P, r, n):
    bm = bmesh.new()
    for i in range(n):
        z = 1 - 2 * (i + 0.5) / n
        a, w = i * 2.39996 + P.u(-0.1, 0.1), math.sqrt(1 - z * z)
        bm.verts.new(V((math.cos(a) * w, math.sin(a) * w, z)) * r)
    bmesh.ops.convex_hull(bm, input=bm.verts)
    bmesh.ops.dissolve_limit(bm, angle_limit=0.12, verts=bm.verts, edges=bm.edges)
    return bm


def bite(bm, cutters):
    """Takes blobs out of a ball with Blender's boolean, which keeps the broken edge sharp."""
    scene = bpy.context.scene

    def thing(b, name):
        bmesh.ops.recalc_face_normals(b, faces=b.faces)
        mesh = bpy.data.meshes.new(name)
        b.to_mesh(mesh)
        b.free()
        o = bpy.data.objects.new(name, mesh)
        scene.collection.objects.link(o)
        return o
    body = thing(bm, "body")
    for i, c in enumerate(cutters):
        cut = thing(c, f"cut{i}")
        mod = body.modifiers.new(f"bite{i}", "BOOLEAN")
        mod.operation, mod.object, mod.solver = "DIFFERENCE", cut, "EXACT"
    done = body.evaluated_get(bpy.context.evaluated_depsgraph_get()).to_mesh()
    out = bmesh.new()
    out.from_mesh(done)
    for o in list(scene.collection.objects):
        bpy.data.objects.remove(o)
    return out


def surface(m, seas=True):
    """Pale rock with a few darker plains."""
    k = noise.noise(m * 0.17 + V((3, 1, 7)))
    return "#b9c6d2" if seas and k > 0.2 else ("#d3dee6" if k > 0.02 else "#e9f1f3")


def craters(P, spots):
    for x, z, r in spots:
        d = V((x, -math.sqrt(max(0.01, 1 - x * x - z * z)), z)).normalized()
        q = d.to_track_quat("Z", "Y")
        n = 8
        rim = [d * R * 0.985 + q @ V((math.cos(TAU * i / n) * r, math.sin(TAU * i / n) * r, 0.2)) for i in range(n)]
        low = [d * R * 0.985 + q @ V((math.cos(TAU * i / n) * r * 0.62, math.sin(TAU * i / n) * r * 0.62, 0.12)) for i in range(n)]
        for i in range(n):
            j = (i + 1) % n
            P.poly([rim[i], rim[j], low[j], low[i]], "#a9b7c5" if i < 4 else "#f3f8fa", vary=0.06)
        P.poly(low, "#b4c1ce", vary=0.02)


@piece("moon1", "night landmark", note="Broken. 20 m across: put it far off, or make it larger. Its pieces are moonpieces1")
def _(P):
    bm = ball(P, R, 90)
    cuts = []
    for c, r in ((V((7.6, -5.2, 1.4)), 6.6), (V((6.0, -4.4, 2.6)), 5.4), (V((6.6, -2.4, -1.6)), 5.2), (V((9.0, -2.0, 6.0)), 4.2)):
        b = P.hull_bm(r, 22, 0.2, merge=0)
        b.transform(at(*c))
        cuts.append(b)
    out = bite(bm, cuts)

    def tone(m, n):
        d = m.length / R
        if d > 0.955 and n.dot(m.normalized()) > 0.8:
            return surface(m)
        return "#8e9cb0" if d > 0.86 else ("#6f7d96" if d > 0.68 else ("#56637f" if d > 0.45 else "#46526f"))
    P.add(out, tone, vary=0.08, fix=False)
    craters(P, [(-0.52, 0.38, 1.5), (-0.2, -0.5, 1.1), (-0.72, -0.16, 0.9), (0.02, 0.74, 0.8), (-0.4, -0.12, 0.6)])
    for i in range(5):  # a little light deep inside
        P.add(P.hull_bm((0.5, 0.5, 0.8), 9, 0.2), "#9fe6ff", glow=0.7, M=at(1.7 + 0.7 * math.cos(i * 2.4), -1.6 - 0.4 * i / 5, 0.8 + 0.8 * math.sin(i * 2.4), turn=(i, i * 2, 0)))


@piece("moonpieces1", "night", note="What broke off, in a long arc. The middle is the moon's middle")
def _(P):
    for i in range(46):
        t = (i + P.u(0, 0.8)) / 46
        a = -0.75 + 2.0 * t
        d = 13.5 + 14 * math.sin(t * math.pi) ** 0.8 + P.u(-2.4, 2.4)
        big = [3.3, 2.4, 2.0, 1.7, 1.5][i // 8] if i % 8 == 3 and i // 8 < 5 else P.u(0.16, 0.75)
        p = V((math.cos(a) * d, P.u(-3, 3) - 3, math.sin(a) * d * 0.72))
        P.add(P.hull_bm((big, big * P.u(0.7, 0.95), big * P.u(0.6, 1.0)), 20 if big > 1 else 10, 0.18, merge=0.2), lambda m, n: "#dbe5ec" if n.x < -0.15 or n.z > 0.45 else ("#8492a8" if n.x > 0.4 else "#a9b6c6"), M=at(*p, turn=(P.u(0, 6), P.u(0, 6), P.u(0, 6))), vary=0.12)


@piece("moon2", "night", note="Whole, as it was before")
def _(P):
    P.add(ball(P, R, 90), lambda m, n: surface(m), vary=0.07)
    craters(P, [(-0.52, 0.38, 1.5), (0.3, -0.5, 1.3), (-0.72, -0.16, 0.9), (0.42, 0.44, 1.8), (0.02, 0.74, 0.8), (0.7, 0.0, 0.8), (-0.2, -0.5, 1.1)])


@piece("planet1", "night", note="A neighbour with a ring")
def _(P):
    P.add(ball(P, 6, 60), lambda m, n: ("#e0a070", "#d08a62", "#ecb98a", "#c67c5a")[int((m.z + 0.15 * m.x + 6.5) / 1.7) % 4], vary=0.06)
    n = 28
    for r0, r1, c in ((7.6, 8.8, "#d9c2a0"), (9.0, 9.7, "#b89c84"), (10.0, 11.4, "#e8d6b8")):
        for i in range(n):
            a, b = TAU * i / n, TAU * (i + 1) / n
            q = [V((math.cos(a) * r0, math.sin(a) * r0, math.cos(a) * r0 * 0.32)), V((math.cos(a) * r1, math.sin(a) * r1, math.cos(a) * r1 * 0.32)), V((math.cos(b) * r1, math.sin(b) * r1, math.cos(b) * r1 * 0.32)), V((math.cos(b) * r0, math.sin(b) * r0, math.cos(b) * r0 * 0.32))]
            P.poly(q, c, vary=0.08)
            P.poly(q[::-1], shade(c, -0.1), vary=0.08)


def cloud(P, puffs, squash=0.72, flat=-0.28, n=26):
    for x, y, z, s in puffs:
        P.add(P.hull_bm((s, s * 0.8, s * squash), n, 0.08, flat=flat, merge=0.14), "#ffffff", M=at(x, y, z, turn=(0, 0, P.u(0, 6))), vary=0.03)


piece("cloud1", "cloud day", note="Clouds are about 10 m wide: make them as large as you like")(lambda P: cloud(P, [(0, 0, 0.9, 2.7), (2.6, 0.2, 0.3, 1.9), (-2.5, -0.1, 0.4, 2.0), (4.5, 0, 0, 1.1), (-4.4, 0.2, 0, 1.15), (0.9, -1.0, 0.2, 1.7)]))
piece("cloud2", "cloud day")(lambda P: cloud(P, [(-1.4, 0, 1.0, 2.4), (1.5, 0.2, 1.5, 2.5), (3.7, -0.2, 0.4, 1.8), (-3.8, 0.1, 0.2, 1.6), (0.2, -1.1, 0.1, 1.9), (5.5, 0, 0, 1.0)]))
piece("cloud3", "cloud day", note="Small")(lambda P: cloud(P, [(0, 0, 0.3, 1.6), (1.6, 0.1, 0, 1.1), (-1.5, 0, 0.05, 1.05)]))
piece("cloudbank1", "cloud day", note="Long and low, 26 m")(lambda P: cloud(P, [(-11 + i * 2.2, P.u(-0.8, 0.8), 0.5 * (i % 2), 2.2 + 0.9 * math.sin(i * 1.7)) for i in range(11)], squash=0.5))
piece("cloudtower1", "cloud storm", note="A thunderhead, 18 m high")(lambda P: cloud(P, [(0, 0, 0.8, 4.6), (3.6, 0.3, 0.4, 3.2), (-3.8, -0.2, 0.4, 3.4), (0.8, 0, 4.4, 4.2), (-2.0, 0.3, 5.0, 3.0), (-0.3, 0, 8.4, 3.9), (2.4, 0.2, 8.0, 2.7), (0.2, 0, 11.6, 3.7), (3.6, 0, 12.6, 3.2), (-3.4, 0, 12.4, 3.2), (6.0, 0, 12.8, 1.9), (-5.9, 0, 12.6, 1.9)], squash=0.7, flat=-0.4))
piece("wisp1", "cloud day", note="High and thin")(lambda P: [P.add(P.hull_bm((P.u(2.5, 5), 0.5, 0.2), 16, 0.1), "#ffffff", M=at(x, y, z, turn=(0, 0, P.u(-0.08, 0.08))), vary=0.02) for x, y, z in ((0, 0, 0), (4.5, 1.2, 0.5), (-4.8, -0.8, -0.3), (1.8, -1.8, 0.9), (-2.4, 1.9, 0.6))])
