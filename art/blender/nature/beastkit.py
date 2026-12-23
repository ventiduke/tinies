"""Bodies with joints: creatures, monsters and machines. One mesh each, and every facet follows one joint.

Metres, Z up, standing on the floor, front towards -Y, its own left side at +X. Joints have fixed names, and
src/game/nature/beasts/pose.js moves whatever it finds by those names:
  body, chest, neck, head, jaw, eyeL eyeR, earL earR, tail0 tail1 ..., wingL wing2L wingR wing2R,
  legL0 shinL0 legR0 shinR0 legL1 ... (0 is the front pair), armL foreL armR foreR, seg0 ..., rotor0 ..., t0_0 t0_1 ...
"""

import math
from contextlib import contextmanager

import kit
from kit import TAU, Piece, V, at, bend_line, lin, mix, shade

DARK, BONE = "#16151f", "#f3ead2"


class Beast(Piece):
    def __init__(self, name, tags, plan, main, note="", **how):
        super().__init__(name, tags, note=note)
        self.plan, self.main, self.how = plan, main, how

    def reset(self):
        super().reset()
        self.joints, self.now = [], 0
        self.names = {}

    # ---- joints ------------------------------------------------------------------------------------

    def joint(self, name, p, parent=None):
        self.names[name] = len(self.joints)
        self.joints.append((name, V(p), self.names[parent] if parent else None))
        return name

    @contextmanager
    def on(self, name):
        """Whatever is made inside follows this joint."""
        before, first = self.now, len(self.faces)
        self.now = self.names[name]
        yield
        k = self.now / 255
        self.faces[first:] = [(q, c, g, b if b[0] < 0 else [k, k, k], pt, s) for q, c, g, b, pt, s in self.faces[first:]]
        self.now = before

    def part_of(self, name, p, parent):
        """A joint, and everything made inside on it."""
        self.joint(name, p, parent)
        return self.on(name)

    def paint_coat(self):
        """Facets in the main colour can take another coat later: `paint` says how bright each one is."""
        m = V(lin(self.main))
        out = []
        for q, c, g, b, pt, s in self.faces:
            v = V(c)
            k = v.dot(m) / m.dot(m)
            off = (v - m * k).length / max(1e-6, v.length)
            out.append((q, c, g, b, min(1, k * 0.6) if off < 0.17 and 0.3 < k < 1.7 and g < 0.2 else 0, s))
        self.faces = out

    # ---- shapes ------------------------------------------------------------------------------------

    def ell(self, p, size, color, n=30, rough=0.045, turn=(0, 0, 0), glow=0, flat=None, merge=0.12, vary=0.1):
        """An egg shape in chunky facets."""
        self.add(self.hull_bm(size, n, rough, flat, merge), color, M=at(*p, turn=turn), glow=glow, vary=vary)

    def loft(self, rings, color, sides=8, spin=0.5, vary=0.1, M=None, glow=0):
        """A body along the Y axis: rings of (y, z, half width, half height), from front to back."""
        rows = [[V((x, y, z))] if w < 0.004 else [V((x + math.sin(TAU * (i + spin) / sides) * w, y, z + math.cos(TAU * (i + spin) / sides) * h)) for i in range(sides)] for x, y, z, w, h in [r if len(r) == 5 else (0, *r) for r in rings]]
        if len(rows[0]) > 1:
            self.poly(rows[0][::-1], self.tone(color, rows[0][0], V((0, -1, 0)), 0), M=M, vary=vary, glow=glow)
        if len(rows[-1]) > 1:
            self.poly(rows[-1], self.tone(color, rows[-1][0], V((0, 1, 0)), 1), M=M, vary=vary, glow=glow)
        for k, (a, b) in enumerate(zip(rows, rows[1:])):
            for i in range(sides):
                j = (i + 1) % sides
                q = [a[0], b[i], b[j]] if len(a) == 1 else [a[i], b[0], a[j]] if len(b) == 1 else [a[i], b[i], b[j], a[j]]
                q = q[::-1]
                n = (q[1] - q[0]).cross(q[2] - q[0])
                n = n.normalized() if n.length else V((0, 0, 1))
                if n.dot(sum(q, V()) / len(q) - (sum(a, V()) / len(a) + sum(b, V()) / len(b)) / 2) < 0:
                    q, n = q[::-1], -n
                self.poly(q, self.tone(color, sum(q, V()) / len(q), n, (k + 0.5) / (len(rows) - 1)), M=M, vary=vary, glow=glow)

    @staticmethod
    def tone(color, m, n, t):
        return color(m, n, t) if callable(color) else color

    def tube(self, points, radii, color, **more):
        """As in kit.py, but a colour that goes by the way a facet faces works too."""
        if callable(color):
            own = color

            def color(m, t, i):
                try:
                    return own(m, t, i)
                except AttributeError:
                    return own(m, V((0, 0, 0.15)), t)
        super().tube(points, radii, color, **more)

    def limb(self, points, radii, color, sides=6, cap=None, glow=0, vary=0.1):
        self.tube(points, radii, color, sides=sides, cap=cap, glow=glow, vary=vary)

    def spike(self, p, d, length, r, color=BONE, sides=4, flat=1.0, glow=0):
        p, d = V(p), V(d).normalized()
        u = d.cross(V((1, 0, 0)) if abs(d.x) < 0.8 else V((0, 0, 1))).normalized()
        w = u.cross(d)
        ring = [p + (u * math.cos(TAU * i / sides) + w * math.sin(TAU * i / sides) * flat) * r for i in range(sides)]
        for i in range(sides):
            q = [ring[i], ring[(i + 1) % sides], p + d * length]
            if (q[1] - q[0]).cross(q[2] - q[0]).dot((q[0] + q[1]) / 2 - p) < 0:
                q = q[::-1]
            self.poly(q, color, glow=glow)

    def horn(self, points, r, color=BONE, sides=6, tip=0.006, steps=2, bands=0.0):
        p = bend_line(points, steps)
        n = len(p) - 1
        self.tube(p, [r + (tip - r) * (i / n) ** 1.2 for i in range(n + 1)], (lambda m, t, i: shade(color, -bands * (int(t * n) % 2))) if bands else color, sides=sides)

    def sheet(self, pts, color, thick=0.0, vary=0.06, under=None):
        """A thin flap seen from both sides: wings, ears, fins, leaves."""
        p = [V(q) for q in pts]
        n = (p[1] - p[0]).cross(p[2] - p[0]).normalized() * max(0.002, thick / 2)
        self.poly([q + n for q in p], color, vary=vary)
        self.poly([q - n for q in p][::-1], under or shade(color, -0.12), vary=vary)

    # ---- faces -------------------------------------------------------------------------------------

    def eye(self, name, p, d, r, parent="head", color=DARK, glow=0, shine=True, tall=1.12, ring=None, sides=9):
        """A big dark eye with one pale highlight, on a joint of its own so it can blink."""
        p, d = V(p), V(d).normalized()
        turn = d.to_track_quat("Z", "Y").to_matrix().to_4x4()
        up = (V((0, 0, 1)) - d * d.z).normalized()
        side = up.cross(d)
        self.joint(name, p, parent)
        with self.on(name):
            e = lambda k, h: [p + (side * math.cos(TAU * i / sides) + up * math.sin(TAU * i / sides) * tall) * r * k + d * r * h for i in range(sides)]
            if ring:
                a, b = e(1.32, -0.2), e(1.22, 0.14)
                for i in range(sides):
                    j = (i + 1) % sides
                    self.poly([a[i], a[j], b[j], b[i]], ring, vary=0.05)
                self.poly(b, ring, vary=0.05)
            a, b, c = e(1.0, 0.0), e(0.86, 0.36), e(0.42, 0.56)
            for u, v in ((a, b), (b, c)):
                for i in range(sides):
                    j = (i + 1) % sides
                    self.poly([u[i], u[j], v[j], v[i]], color, glow=glow, vary=0.06)
            self.poly(c, color, glow=glow, vary=0)
            if shine:  # up and to the same side in both eyes
                o = p + d * r * 0.6 + V((r * 0.26, 0, r * 0.42 * tall))
                self.poly([o + (side * math.cos(TAU * i / 5) + up * math.sin(TAU * i / 5)) * r * 0.25 + d * r * 0.05 for i in range(5)], "#ffffff", glow=0.45, vary=0)
        return turn

    def eyes(self, x, y, z, r, out=0.35, up=0.1, parent="head", **more):
        for s, n in ((1, "eyeL"), (-1, "eyeR")):
            self.eye(n, (s * x, y, z), (s * out, -1, up), r, parent, **more)

    def brow(self, x, y, z, w, color, slant=0.5, t=0.4):
        for s in (1, -1):
            self.box((w, w * t * 1.2, w * t), color, M=at(s * x, y, z, turn=(0, -s * slant, s * 0.3)), wonk=w * 0.03)

    def teeth(self, spots, length, r, color=BONE):
        for p, d in spots:
            self.spike(p, d, length, r, color)

    # ---- legs --------------------------------------------------------------------------------------

    def leg(self, s, k, hip, knee, foot, r, color, shoe=None, toe=0.0, parent="body", flat=False, paw=None):
        """A leg with a knee on side `s` (1 is left). `r`: thickness at hip, knee and ankle."""
        side = "L" if s > 0 else "R"
        m = lambda p: V((p[0] * s, p[1], p[2]))
        hip, knee, foot = m(hip), m(knee), m(foot)
        with self.part_of(f"leg{side}{k}", hip, parent):
            self.limb([hip + V((0, 0, r[0] * 0.5)), hip.lerp(knee, 0.45), knee], [r[0], r[0] * 0.92, r[1]], color)
        with self.part_of(f"shin{side}{k}", knee, f"leg{side}{k}"):
            self.limb([knee, foot], [r[1], r[2]], shoe or color)
            if paw:
                self.ell(foot + V((0, -paw * 0.35, 0)), (paw * 0.8, paw, paw * 0.7), shoe or color, n=16, flat=-0.75)
        return hip, knee, foot


def register(tags):
    pieces = []

    def beast(name, plan, main, more="", **how):
        def keep(make):
            pieces.append((Beast(name, f"{tags} {more}".strip(), plan, main, **how), make))
            return make
        return keep
    return pieces, beast
