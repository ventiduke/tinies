"""Shapes for nature pieces: hulls, tubes, leaves and broken blocks, with a colour per facet and baked shade.

Metres, Z up, standing on the floor at the origin, front towards -Y. Everything is seeded by the name of the
piece, so building again gives the same shapes. Every corner has a colour and four extra numbers:
  glow   0 to 1  gives off light
  bend   0 to 1  how much the wind moves it
  paint  0, or how bright this facet is when the game gives the piece another colour (leaves, petals)
  soft   0 or 1  thin blades and petals, lit like the ground they stand on
"""

import json
import math
import struct
import zlib
from contextlib import contextmanager
from random import Random

import bmesh
from mathutils import Euler, Matrix, Vector, noise
from mathutils.bvhtree import BVHTree
from mathutils.geometry import tessellate_polygon

V = Vector
TAU = math.tau
FAR = False  # while True, shapes come out with few facets: the version for far away


def lin(code):
    if not isinstance(code, str):
        return code
    out = []
    for i in (1, 3, 5):
        c = int(code[i:i + 2], 16) / 255
        out.append(c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4)
    return tuple(out)


def shade(color, k):
    c = lin(color)
    return tuple(x + (1 - x) * k for x in c) if k >= 0 else tuple(x * (1 + k) for x in c)


def mix(a, b, k):
    a, b = lin(a), lin(b)
    return tuple(x + (y - x) * k for x, y in zip(a, b))


def at(x=0, y=0, z=0, turn=(0, 0, 0), size=1):
    s = size if isinstance(size, (tuple, list)) else (size,) * 3
    return Matrix.Translation(V((x, y, z))) @ Euler(turn).to_matrix().to_4x4() @ Matrix.Diagonal((*s, 1))


def bend_line(points, steps):
    """A smooth curve through a few points."""
    p = [V(q) for q in points]
    p = [p[0] * 2 - p[1]] + p + [p[-1] * 2 - p[-2]]
    out = []
    for i in range(1, len(p) - 2):
        for s in range(steps):
            t = s / steps
            a, b, c, d = p[i - 1:i + 3]
            out.append(0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3))
    return out + [p[-2]]


class Piece:
    def __init__(self, name, tags="", leaves=None, wind=0.0, leafy=False, far=False, note=""):
        self.name, self.tags, self.leaves, self.wind, self.leafy, self.wants_far, self.note = name, tags.split(), leaves, wind, leafy, far, note
        self.reset()

    def reset(self):
        self.r = Random(zlib.crc32(self.name.encode()))
        self.faces = []  # corners, colour, glow, bends, paint, soft
        self.parts = {}  # what turns or is made of glass: name -> (faces, how)

    def u(self, a=0.0, b=1.0):
        return self.r.uniform(a, b)

    @contextmanager
    def moved(self, x=0, y=0, z=0, turn=(0, 0, 0), size=1):
        """Whatever is made inside is moved, turned and scaled as one."""
        first, M = len(self.faces), at(x, y, z, turn, size)
        yield
        self.faces[first:] = [([M @ p for p in f[0]], *f[1:]) for f in self.faces[first:]]

    @contextmanager
    def part(self, name, **how):
        """A piece of its own: `spin=(axis, turns a minute), at=pivot` turns by itself, `glass=0.3` can be looked through."""
        first = len(self.faces)
        yield
        have = self.parts.setdefault(name, ([], how))[0]
        have += self.faces[first:]
        del self.faces[first:]

    # ---- adding ------------------------------------------------------------------------------------

    def poly(self, points, color, glow=0, bend=0, paint=0, soft=0, vary=0.08, M=None):
        """One flat facet, anticlockwise from outside. `bend` is a number, or a function of the corner."""
        pts = [(M @ V(p)) if M else V(p) for p in points]
        k = (self.r.random() - 0.5) * vary
        c = shade(color, k)
        bends = [max(0, min(1, bend(p) if callable(bend) else bend)) for p in pts]
        for i in range(1, len(pts) - 1):
            self.faces.append(([pts[0], pts[i], pts[i + 1]], c, glow, [bends[0], bends[i], bends[i + 1]], max(0, min(1, paint * (1 + k))) if paint else 0, soft))

    def add(self, bm, color, glow=0, bend=0, paint=0, vary=0.1, M=None, fix=True):
        """A closed shape. `color` is a colour, or a function (middle, normal) that gives a colour or (colour, paint)."""
        if M:
            bm.transform(M)
        if fix:
            bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
            if bm.calc_volume(signed=True) < 0:  # Blender sometimes turns a whole shape inside out
                bmesh.ops.reverse_faces(bm, faces=bm.faces)
        bm.normal_update()
        for f in bm.faces:
            if f.calc_area() < 1e-7:
                continue
            c, p = color, paint
            if callable(color):
                c = color(f.calc_center_median(), f.normal)
                if isinstance(c, tuple) and len(c) == 2:
                    c, p = c
            if c is None:
                continue
            pts = [v.co.copy() for v in f.verts]
            if len(pts) > 4 or not f.is_valid:
                k = (self.r.random() - 0.5) * vary  # large facets are cut without changing their colour
                for a, b, d in tessellate_polygon([pts]):
                    q = [pts[a], pts[b], pts[d]]
                    if (q[1] - q[0]).cross(q[2] - q[0]).dot(f.normal) < 0:
                        q.reverse()
                    self.poly(q, shade(c, k), glow, bend, p * (1 + k) if p else 0, vary=0)
            else:
                self.poly(pts, c, glow, bend, p, vary=vary)
        bm.free()

    # ---- shapes ------------------------------------------------------------------------------------

    def hull_bm(self, size, n=30, rough=0.12, flat=None, merge=0.16):
        """A chunky blob: the hull of points thrown on an egg shape. `flat` cuts it off below that height (share)."""
        if FAR:
            n = max(9, int(n * 0.42))
        sx, sy, sz = size if isinstance(size, (tuple, list)) else (size,) * 3
        bm, spin = bmesh.new(), self.u(0, TAU)
        for i in range(n):
            z = 1 - 2 * (i + 0.5) / n
            a, w = spin + i * 2.39996 + self.u(-0.25, 0.25), math.sqrt(max(0, 1 - z * z))
            k = 1 + self.u(-rough, rough)
            z = z * k
            if flat is not None:
                z = max(flat, z)
            bm.verts.new((math.cos(a) * w * k * sx, math.sin(a) * w * k * sy, z * sz))
        got = bmesh.ops.convex_hull(bm, input=bm.verts)
        bmesh.ops.delete(bm, geom=list({v for v in got["geom_interior"] + got["geom_unused"] if isinstance(v, bmesh.types.BMVert)}), context="VERTS")
        if merge:
            bmesh.ops.dissolve_limit(bm, angle_limit=merge, verts=bm.verts, edges=bm.edges)
        return bm

    def leaves_blob(self, c, size, color, n=30, bend=0.5, rough=0.14, flat=-0.62, paint=True, turn=None):
        """A cluster of leaves: lighter and warmer on top, darker below."""
        c = V(c)
        top, low = shade(color, 0.1), mix(shade(color, -0.42), "#2a4a5a", 0.1)

        def tone(m, nrm):
            k = 0.5 + 0.5 * nrm.z
            return (mix(low, top, k), (0.56 + 0.44 * k) if paint else 0)
        M = at(*c, turn=turn or (self.u(-0.3, 0.3), self.u(-0.3, 0.3), self.u(0, TAU)))
        self.add(self.hull_bm(size, n, rough, flat), tone, bend=bend, M=M, vary=0.12)

    def tube(self, points, radii, color, sides=6, bend=0, glow=0, paint=0, vary=0.12, caps=True, wonk=0.0, cap=None):
        """A pole, branch or pipe through `points`. `radii`: one for each point, or first and last."""
        if FAR:
            sides = max(3, min(4, sides - 2))
            if len(points) > 3:
                points = [points[0], points[len(points) // 2], points[-1]]
                if len(radii) > 2:
                    radii = [radii[0], radii[len(radii) // 2], radii[-1]]
        p = [V(q) for q in points]
        if len(radii) != len(p):
            radii = [radii[0] + (radii[-1] - radii[0]) * i / (len(p) - 1) for i in range(len(p))]
        rings, up = [], None
        for k, q in enumerate(p):
            d = (p[min(k + 1, len(p) - 1)] - p[max(k - 1, 0)]).normalized()
            if up is None:
                up = V((0, 1, 0)) if abs(d.y) < 0.9 else V((1, 0, 0))
            up = (up - d * up.dot(d)).normalized()
            side = up.cross(d)
            rings.append([q + (side * math.cos(TAU * i / sides) + up * math.sin(TAU * i / sides)) * radii[k] * (1 + self.u(-wonk, wonk)) for i in range(sides)])
        nb = len(p) - 1
        for k in range(nb):
            for i in range(sides):
                j = (i + 1) % sides
                b = (lambda q, k=k: bend[0] + (bend[1] - bend[0]) * min(1, (k + ((q - p[k]).length / max(1e-6, (p[k + 1] - p[k]).length))) / nb)) if isinstance(bend, tuple) else bend
                mid = (rings[k][i] + rings[k + 1][j]) / 2
                c = color(mid, k / nb, i) if callable(color) else color
                quad = [rings[k][i], rings[k][j], rings[k + 1][j], rings[k + 1][i]]
                if radii[k + 1] < 1e-4:
                    quad = quad[:3]
                self.poly(quad, c, glow, b, paint, vary=vary)
        if caps:
            b0, b1 = bend if isinstance(bend, tuple) else (bend, bend)
            c0 = cap or (color(p[0], 0, 0) if callable(color) else color)
            if radii[0] > 1e-3:
                self.poly(rings[0][::-1], c0, glow, b0, paint, vary=vary)
            if radii[-1] > 1e-3:
                self.poly(rings[-1], cap or (color(p[-1], 1, 0) if callable(color) else color), glow, b1, paint, vary=vary)

    def blade(self, root, tip, width, color, bend=1.0, paint=1.0, fold=0.35, belly=0.5, droop=0.0, side=None, dark=0.35, segs=1, glow=0):
        """A thin leaf: two halves along a raised rib, widest at `belly`. Dark at the root."""
        a, b = V(root), V(tip)
        d = b - a
        side = (V(side) if side else V((-d.y, d.x, 0)) if d.xy.length > 1e-3 else V((1, 0, 0))).normalized()
        up = side.cross(d).normalized()
        if up.z < 0:
            up = -up
        L = d.length
        line = [a, a + d * belly * 0.55 + up * L * droop * 0.7, a + d * belly + up * L * droop, b] if segs > 1 and not FAR else [a, a + d * belly + up * L * droop, b]
        wide = [0.25, 0.85, 1.0, 0] if segs > 1 and not FAR else [0.3, 1.0, 0]
        n = len(line) - 1
        for s in (1, -1):
            for k in range(n):
                t = (k + 0.7) / n
                c, pt = shade(color, -dark * (1 - t) - (0.12 if s < 0 else 0)), paint * (1 - dark * (1 - t)) * (0.9 if s < 0 else 1)
                e = lambda i: line[i] + side * s * width * 0.5 * wide[i] - up * width * fold * wide[i]
                q = [line[k], e(k), e(k + 1), line[k + 1]] if wide[k + 1] else [line[k], e(k), line[k + 1]]
                if s < 0:
                    q.reverse()
                self.poly(q, c, glow, (lambda p: bend * min(1, (p - a).length / max(0.01, L))), pt, soft=1, vary=0.1)

    def rock(self, size, color="#8b8f96", n=26, rough=0.2, M=None, moss=None, moss_at=0.62, top=None, flat=-0.45, vary=0.16, merge=0.2, sink=None):
        """A boulder. `moss` colours the facets that face up, in patches."""
        s = size if isinstance(size, (tuple, list)) else (size, size, size * 0.8)
        bm = self.hull_bm(s, n, rough, flat, merge)
        M = M or Matrix.Identity(4)
        lift = Matrix.Translation(V((0, 0, -(flat if flat is not None else -1) * s[2] * (0.9 if sink is None else sink))))
        seed = self.u(0, 50)

        def tone(m, nrm):
            if moss and nrm.z > moss_at + 0.35 * noise.noise(m * (1.1 / max(s)) * 2 + V((seed, 0, 0))):
                return moss
            return mix(shade(color, -0.2), shade(color, 0.08), 0.5 + 0.5 * nrm.z) if not top or nrm.z < 0.75 else top
        self.add(bm, tone, M=M @ lift, vary=vary)

    def box(self, size, color, M=None, bevel=0.0, wonk=0.0, glow=0, vary=0.08, taper=0.0, paint=0, bend=0):
        """A block standing on its own middle. `wonk` pushes the corners about."""
        bm = bmesh.new()
        bmesh.ops.create_cube(bm, size=1)
        for v in bm.verts:
            t = 1 - taper if v.co.z > 0 else 1
            v.co = V((v.co.x * size[0] * t, v.co.y * size[1] * t, (v.co.z + 0.5) * size[2]))
            v.co += V((self.u(-wonk, wonk), self.u(-wonk, wonk), self.u(-wonk, wonk) * (v.co.z > 0)))
        if bevel and not FAR:
            bmesh.ops.bevel(bm, geom=bm.edges[:], offset=bevel, segments=1, affect="EDGES")
        self.add(bm, color, glow=glow, M=M, vary=vary, paint=paint, bend=bend)

    def broken(self, size, color, M=None, cuts=(), chips=5, inside=None, slices=0, holes=(), vary=0.07, bevel=0.02):
        """A block of old concrete: planes cut off it (`cuts`: point, normal), holes through it, corners chipped."""
        bm = bmesh.new()
        bmesh.ops.create_cube(bm, size=1)
        for v in bm.verts:
            v.co = V((v.co.x * size[0], v.co.y * size[1], (v.co.z + 0.5) * size[2]))
        if bevel and not FAR:
            bmesh.ops.bevel(bm, geom=bm.edges[:], offset=bevel, segments=1, affect="EDGES")
        fresh = bm.faces.layers.int.new("fresh")

        def cut(point, normal):
            got = bmesh.ops.bisect_plane(bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:], plane_co=V(point), plane_no=V(normal), clear_outer=True)
            edges = [e for e in got["geom_cut"] if isinstance(e, bmesh.types.BMEdge)]
            for f in bmesh.ops.holes_fill(bm, edges=edges, sides=0)["faces"]:
                f[fresh] = 1
        for point, normal in cuts:
            cut(point, normal)
        for _ in range(0 if FAR else chips):
            # A corner knocked off at the top, or an upright edge worn down.
            top = self.r.random() < 0.6
            c = V((self.r.choice((-1, 1)) * size[0] / 2, self.r.choice((-1, 1)) * size[1] / 2, size[2] * (1 if top else 0.5)))
            k = min(size) * (self.u(0.15, 0.42) if top else self.u(0.05, 0.12))
            n = V((math.copysign(1, c.x) * self.u(0.5, 1), math.copysign(1, c.y) * self.u(0.5, 1), self.u(0.4, 1.1) if top else self.u(-0.04, 0.04))).normalized()
            hit = [v for v in bm.verts if (v.co - c).dot(n) > -k]
            if hit and len(hit) < len(bm.verts) - 3:
                cut(c - n * k, n)
        ins = inside or shade(color(V((0, 0, 0)), V((0, 0, -1))) if callable(color) else color, -0.16)
        # Cut only by planes, so the block is convex: every face looks away from the middle.
        middle = sum((v.co for v in bm.verts), V()) / max(1, len(bm.verts))
        for f in list(bm.faces):
            f.normal_update()
            if f.normal.dot(f.calc_center_median() - middle) < 0:
                f.normal_flip()
        fresh_mid = [(f.calc_center_median().copy(), f.normal.copy()) for f in bm.faces if f[fresh]]
        base = color

        def tone(m, nrm):
            for c, _ in fresh_mid:
                if (c - (M.inverted() @ m if M else m)).length < 1e-3:
                    return ins
            return base(m, nrm) if callable(base) else base
        self.add(bm, tone, M=M, vary=vary, fix=False)

    # ---- growth on things --------------------------------------------------------------------------

    def tree(self):
        pts, tris = [], []
        for f in self.faces:
            tris.append((len(pts), len(pts) + 1, len(pts) + 2))
            pts += f[0]
        return BVHTree.FromPolygons(pts, tris)

    def slab(self, x, y, w, d, h, stone, turf=None, n=10, bands=3, z=0.0):
        """A block of land: steep uneven sides in a few bands, and a lid of turf that hangs over the edge."""
        if FAR:
            n, bands = 6, 1
        spin, wob = self.u(0, 1), [1 + self.u(-0.13, 0.1) for _ in range(n)]
        ring = lambda k, zz, j=0.05: [V((x + math.cos(TAU * (i + spin) / n) * w / 2 * wob[i] * k * (1 + self.u(-j, j)), y + math.sin(TAU * (i + spin) / n) * d / 2 * wob[i] * k * (1 + self.u(-j, j)), zz)) for i in range(n)]
        rows = [ring(1.1, z)] + [ring(1.04 - 0.07 * (b % 2), z + h * (b + self.u(-0.15, 0.15)) / bands) for b in range(1, bands)] + [ring(0.97, z + h, 0)]
        for b, (a, c) in enumerate(zip(rows, rows[1:])):
            for i in range(n):
                j, t = (i + 1) % n, shade(stone, -0.14 + 0.1 * b / bands + 0.07 * (i % 2))
                if (i + b) % 2:
                    self.poly([a[i], a[j], c[j]], t, vary=0.12)
                    self.poly([a[i], c[j], c[i]], t, vary=0.12)
                else:
                    self.poly([a[i], a[j], c[i]], t, vary=0.12)
                    self.poly([a[j], c[j], c[i]], t, vary=0.12)
        if not turf:
            self.poly(rows[-1], shade(stone, 0.1), vary=0.05)
            return
        lip = [V((x + (p.x - x) * 1.07, y + (p.y - y) * 1.07, p.z - self.u(0.08, 0.3))) for p in rows[-1]]
        rim = [V((x + (p.x - x) * 1.05, y + (p.y - y) * 1.05, p.z + 0.07 + self.u(-0.02, 0.03))) for p in rows[-1]]
        for i in range(n):
            j = (i + 1) % n
            self.poly([lip[i], lip[j], rim[j], rim[i]], shade(turf, -0.16), paint=0.8, vary=0.1)
            self.poly([lip[j], lip[i], rows[-1][i], rows[-1][j]], shade(turf, -0.45), paint=0.5)
            self.poly([rim[i], rim[j], (x, y, z + h + 0.1)], turf, paint=0.97, vary=0.07)

    def ivy(self, n, box, color="#5c8a3e", size=0.13, low=True, reach=5):
        """Creepers over whatever is there already, in strands of overlapping leaves. They climb from the foot, or
        with `low=False` hang down from the top. `box`: (min, max) to grow in. `n` leaves in all."""
        if FAR:
            n, size = n // 7, size * 2.2
        bvh, a, b, done, tries = self.tree(), V(box[0]), V(box[1]), 0, 0
        while done < n and tries < n * 3:
            tries += 1
            z = a.z + (b.z - a.z) * (self.u(0, 0.12) if low else self.u(0.6, 1))
            p, nrm, _, _ = bvh.find_nearest(V((self.u(a.x, b.x), self.u(a.y, b.y), z)), reach)
            if p is None:
                continue
            way, wander, long = V((0, 0, 1 if low else -1)), self.u(-0.8, 0.8), int(self.u(6, 15) * (0.5 if FAR else 1))
            across, stem = V((self.u(-1, 1), self.u(-1, 1), 0)), [p + nrm * 0.02]
            for i in range(long):
                if nrm.z < -0.3 or p.z < 0.0 or p.z > b.z + 0.2:
                    break
                wander += self.u(-0.5, 0.5)
                up = way + across * wander * 0.6
                up = up - nrm * up.dot(nrm)
                if up.length < 0.15:
                    up = across - nrm * across.dot(nrm)
                up.normalize()
                side, k = nrm.cross(up), size * (1.25 - 0.55 * i / long)
                for s in (1, -1):
                    lean = (up * (0.35 if low else 0.8) + side * s * self.u(0.75, 1.1)).normalized()
                    o = p + nrm * (0.02 + 0.03 * self.r.random())
                    c = mix(color, self.r.choice(("#8fae4a", "#3f6b38", "#6f9a44")), self.u(0, 0.5))
                    w, tip = nrm.cross(lean), o + lean * k * 1.2 + nrm * k * 0.12
                    mid, L, R = o + lean * k * 0.5 + nrm * k * 0.32, o + lean * k * 0.42 + w * k * 0.56 + nrm * k * 0.08, o + lean * k * 0.42 - w * k * 0.56 + nrm * k * 0.08
                    for q, t in (([o, L, mid], -0.08), ([L, tip, mid], 0.04), ([tip, R, mid], -0.04), ([R, o, mid], -0.14)):
                        if (q[1] - q[0]).cross(q[2] - q[0]).dot(nrm) < 0:
                            q = q[::-1]
                        self.poly(q, shade(c, t), paint=0.8 + t, bend=0.12, vary=0.06)
                    done += 1
                hit, n2, _, far = bvh.find_nearest(p + up * k * 0.85 + nrm * 0.05, reach)
                if hit is None or (hit - p).length > k * 2.2 or (hit - p).length < k * 0.2:
                    break
                p, nrm = hit, n2
                stem.append(p + nrm * 0.02)
            if len(stem) > 2 and not FAR:
                self.tube(stem[::2], [0.014, 0.008], "#6a5236", sides=3, caps=False)

    def vine(self, top, length, color="#5c8a3e", leaf=0.12, sway=0.9, away=(0, 0, 0)):
        """A strand of leaves that hangs from `top`."""
        top, off = V(top), V(away)
        wig = self.u(0, 9)
        pt = lambda t: top + V((math.sin(t * 5 + wig) * 0.05 * length, math.cos(t * 4 + wig) * 0.05 * length, -t * length)) + off * t
        line = [pt(i / 4) for i in range(5)]
        self.tube(line, [0.014, 0.01], shade(color, -0.35), sides=3, bend=(0, sway), caps=False)
        n = max(2, int(length / leaf * (0.4 if FAR else 1.15)))
        for i in range(n):
            t = (i + 0.6) / n
            p, a = pt(t), self.u(0, TAU)
            out = V((math.cos(a), math.sin(a), -0.75)).normalized()
            self.blade(p, p + out * leaf * self.u(0.8, 1.35), leaf * 0.8, mix(color, "#8fae4a", self.u(0, 0.5)), bend=sway * t, paint=0.95, dark=0.18)

    def tuft(self, x, y, n=5, tall=0.35, color="#86ad50", width=0.07, spread=0.08, z=0, lean=0.35, sway=1.0):
        for i in range(n if not FAR else max(2, n // 2)):
            a, h = TAU * i / n + self.u(-0.4, 0.4), tall * self.u(0.65, 1.15)
            o = V((x + math.cos(a) * spread * self.u(0.2, 1), y + math.sin(a) * spread * self.u(0.2, 1), z))
            self.blade(o, o + V((math.cos(a) * h * lean, math.sin(a) * h * lean, h)), width * self.u(0.8, 1.2), color, bend=sway, droop=0.06, dark=0.38, belly=0.45)

    # ---- finishing ---------------------------------------------------------------------------------

    def bake(self, rays=26, strength=0.5, ground=True):
        """Soft shade in corners and near the ground, from rays sent out of every corner."""
        pts, tris = [], []
        for f in self.faces:
            tris.append((len(pts), len(pts) + 1, len(pts) + 2))
            pts += f[0]
        lo = V([min(p[i] for p in pts) for i in range(3)])
        hi = V([max(p[i] for p in pts) for i in range(3)])
        reach = max(0.06, (hi - lo).length * 0.22)
        fine = 2 if reach > 0.25 else 3
        if ground:
            g, w = len(pts), 60
            pts += [V((-w, -w, -0.002)), V((w, -w, -0.002)), V((w, w, -0.002)), V((-w, w, -0.002))]
            tris += [(g, g + 1, g + 2), (g, g + 2, g + 3)]
        bvh = BVHTree.FromPolygons(pts, tris)
        dirs = []
        for i in range(rays):
            z = math.sqrt((i + 0.5) / rays)
            a = i * 2.39996
            dirs.append(V((math.cos(a) * math.sqrt(1 - z * z), math.sin(a) * math.sqrt(1 - z * z), z)))
        self.light, seen = [], {}
        for q, c, glow, bends, paint, soft in self.faces:
            nrm = (q[1] - q[0]).cross(q[2] - q[0])
            if nrm.length < 1e-12:
                self.light.append((1, 1, 1))
                continue
            nrm.normalize()
            if soft or glow > 0.3:
                self.light.append((1, 1, 1))  # blades are dark at the root already
                continue
            mid, turn, out = (q[0] + q[1] + q[2]) / 3, nrm.to_track_quat("Z", "Y").to_matrix(), []
            for p in q:
                p = p.lerp(mid, 0.22) + nrm * 0.004
                key = (round(p.x, fine), round(p.y, fine), round(p.z, fine), round(nrm.x, 1), round(nrm.y, 1), round(nrm.z, 1))
                if key not in seen:
                    hit = 0.0
                    for d in dirs:
                        where, _, _, dist = bvh.ray_cast(p, turn @ d, reach)
                        if where is not None:
                            hit += 1 - 0.6 * dist / reach
                    seen[key] = 1 - strength * hit / rays
                out.append(seen[key])
            self.light.append(tuple(out))

    def size(self):
        pts = [p for f in self.faces + [g for faces, _ in self.parts.values() for g in faces] for p in f[0]]
        lo, hi = [min(p[i] for p in pts) for i in range(3)], [max(p[i] for p in pts) for i in range(3)]
        return lo, hi

    def buffers(self):
        """Positions, colours and extra numbers, turned to Y up and front +Z."""
        pos, col, fx = bytearray(), bytearray(), bytearray()
        b = lambda x: max(0, min(255, round(x * 255)))
        for (q, c, glow, bends, paint, soft), light in zip(self.faces, self.light):
            for p, k, l in zip(q, bends, light):
                pos += struct.pack("<3f", p.x, p.z, -p.y)
                # Shade leans to blue, like the light it is left with.
                col += struct.pack("<4B", *[b(x * (l + (1 - l) * h)) for x, h in zip(c, (0.0, 0.06, 0.16))], 255)
                fx += struct.pack("<4B", b(glow), b(k), b(paint * (0.35 + 0.65 * l)) if paint else 0, 255 if soft else 0)
        return bytes(pos), bytes(col), bytes(fx)


def write_glb(path, pieces):
    """One file with a named mesh for each piece. `_fx` holds glow, bend, paint and soft."""
    chunks, views, accessors, meshes, nodes, offset = [], [], [], [], [], 0
    for name, piece in pieces:
        pos, col, fx = piece.buffers()
        n, lo, hi = len(pos) // 12, [1e9] * 3, [-1e9] * 3
        for i in range(n):
            p = struct.unpack_from("<3f", pos, i * 12)
            lo, hi = [min(a, b) for a, b in zip(lo, p)], [max(a, b) for a, b in zip(hi, p)]
        first = len(accessors)
        for data, stride in ((pos, 12), (col, 4), (fx, 4)):
            views.append({"buffer": 0, "byteOffset": offset, "byteLength": len(data), "byteStride": stride, "target": 34962})
            chunks.append(data)
            offset += len(data)
        accessors += [{"bufferView": len(views) - 3, "componentType": 5126, "count": n, "type": "VEC3", "min": lo, "max": hi},
                      {"bufferView": len(views) - 2, "componentType": 5121, "normalized": True, "count": n, "type": "VEC4"},
                      {"bufferView": len(views) - 1, "componentType": 5121, "normalized": True, "count": n, "type": "VEC4"}]
        nodes.append({"name": name, "mesh": len(meshes)})
        meshes.append({"name": name, "primitives": [{"attributes": {"POSITION": first, "COLOR_0": first + 1, "_FX": first + 2}, "material": 0}]})
    doc = {"asset": {"version": "2.0", "generator": "tinies nature"}, "scene": 0, "scenes": [{"nodes": list(range(len(nodes)))}], "nodes": nodes, "meshes": meshes,
           "materials": [{"name": "nature", "doubleSided": True, "pbrMetallicRoughness": {"metallicFactor": 0, "roughnessFactor": 1}}],
           "accessors": accessors, "bufferViews": views, "buffers": [{"byteLength": offset}]}
    head = json.dumps(doc, separators=(",", ":")).encode()
    head += b" " * (-len(head) % 4)
    body = b"".join(chunks)
    with open(path, "wb") as f:
        f.write(struct.pack("<4sII", b"glTF", 2, 28 + len(head) + len(body)) + struct.pack("<I4s", len(head), b"JSON") + head + struct.pack("<I4s", len(body), b"BIN\0") + body)
