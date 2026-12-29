"""Bodies for the player, after art/reference/robot-tracks.jpg and robot-wheel.jpg. The third one, on a ball, is made
in code (src/game/player.js). One mesh each, and every facet follows one joint; src/game/players/motion.js moves them.

Metres, Z up, standing on the floor, front towards -Y, its own left side at +X. Joints every player has:
  root, base (what touches the ground), tilt, hips, body, head, armL elbowL armR elbowR, net
and some have: eye0.. (turn) lens0.. (blink), visor, hood, antL antR, needle.. (gauges), tank, gimbal, core, gear..
The arms hang as those of the robot on the ball do, so a staff sits in every hand alike.

Pink and purple are what the player can change (src/game/players/paint.js finds them by their hue), so use no
other colour close to them.
"""

import math
from contextlib import contextmanager
from random import Random

import kit
from beastkit import Beast
from kit import TAU, V, at, bend_line, shade

GROUND = False
PIECES = []
BLACK, IRON, PINK, DEEP, PURPLE, GOLD = "#535062", "#3b3947", "#f5418f", "#d32c74", "#8248d8", "#cf9845"
STEEL, LEAD, DARK, CREAM, INK = "#85838a", "#5d5b63", "#131219", "#f3e4c6", "#3a3336"
X, Y, Z = V((1, 0, 0)), V((0, 1, 0)), V((0, 0, 1))


def player(name, **how):
    def keep(make):
        PIECES.append((Robot(name, "player", "robot", BLACK, **how), make))
        return make
    return keep


class Robot(Beast):
    # ---- how facets are lit --------------------------------------------------------------------------

    @contextmanager
    def even(self):
        """No baked shade: for what rolls round, or the dark side would come up on top."""
        first = len(self.faces)
        yield
        self.faces[first:] = [(*f[:5], 1) for f in self.faces[first:]]

    @contextmanager
    def lit(self, glow):
        first = len(self.faces)
        yield
        self.faces[first:] = [(q, c, max(g, glow), b, p, s) for q, c, g, b, p, s in self.faces[first:]]

    # ---- shapes --------------------------------------------------------------------------------------

    def face(self, q, out, color, vary=0.06, glow=0):
        """A facet that looks towards `out`."""
        q = [V(p) for p in q]
        n = sum(((q[i] - q[0]).cross(q[i + 1] - q[0]) for i in range(1, len(q) - 1)), V())
        self.poly(q if n.dot(out) >= 0 else q[::-1], color, vary=vary, glow=glow)

    def turned(self, profile, c, axis, color, sides=8, spin=0.5, closed=False, vary=0.1, glow=0, up=None, arc=None):
        """A lathe shape. `profile`: (radius, how far along the axis), from the back round the outside to the front.
        `color` may be a function of (step along the profile, side). `arc`: only from one share of the turn to another."""
        c, d = V(c), V(axis).normalized()
        u = V(up) if up else (Z if abs(d.z) < 0.9 else -Y)
        u = (u - d * u.dot(d)).normalized()
        w = d.cross(u)
        a0, a1 = arc or (0, 1)
        ang = lambda i: TAU * (a0 + (a1 - a0) * i / sides) if arc else TAU * (i + spin) / sides
        ray = lambda i: u * math.cos(ang(i)) + w * math.sin(ang(i))
        n = len(profile)
        for k in range(n if closed else n - 1):
            (r0, t0), (r1, t1) = profile[k], profile[(k + 1) % n]
            for i in range(sides):
                col = color(k, i) if callable(color) else color
                if col is None:
                    continue
                A, B = ray(i), ray(i + 1)
                q = [c + A * r0 + d * t0, c + B * r0 + d * t0, c + B * r1 + d * t1, c + A * r1 + d * t1]
                if r0 < 1e-5:
                    q = q[1:]
                elif r1 < 1e-5:
                    q = q[:3]
                self.face(q, (A + B) * (t1 - t0) - d * 2 * (r1 - r0), col, vary, glow)

    def rod(self, a, b, r, color, end=None, sides=8, cut=0.0, vary=0.1, glow=0, spin=0.5):
        """A round bar with closed ends, and cut edges if `cut`."""
        a, b = V(a), V(b)
        long, e = (b - a).length, r if end is None else end
        p = [(0, 0), (r - cut, 0), (r, cut), (e, long - cut), (e - cut, long), (0, long)] if cut else [(0, 0), (r, 0), (e, long), (0, long)]
        self.turned(p, a, b - a, color, sides, spin=spin, vary=vary, glow=glow)

    def bolt(self, p, n, r=0.0115, color=GOLD, high=0.008):
        p, n = V(p), V(n).normalized()
        self.turned([(r, -0.002), (r * 0.66, high), (0, high)], p, n, color, 5, vary=0.16)

    def wire(self, points, r, color, sides=5, steps=2, glow=0):
        self.tube(bend_line(points, steps), [r, r], color, sides=sides, vary=0.08, glow=glow, caps=False)

    def hose(self, points, r=0.011, color=PINK, sides=5, steps=2):
        self.wire(points, r, color, sides, steps, glow=0.2 if color == PINK else 0)

    def slab_of(self, corners, thick, n, color, side=None, cut=0.0, vary=0.05, back=False):
        """A flat plate: `corners` on its underside, `n` the way it faces. `cut` slopes its edges."""
        c, n = [V(p) for p in corners], V(n).normalized()
        mid = sum(c, V()) / len(c)
        top = [p + (mid - p).normalized() * cut + n * thick for p in c]
        rim = [p + n * max(0, thick - cut) for p in c]
        self.face(top, n, color, vary)
        for i in range(len(c)):
            j = (i + 1) % len(c)
            out = (c[i] + c[j]) / 2 - mid
            self.face([c[i], c[j], rim[j], rim[i]], out, side or shade(color, -0.12), vary)
            if cut:
                self.face([rim[i], rim[j], top[j], top[i]], out.normalized() + n, shade(color, 0.09), vary)
        if back:
            self.face(c, -n, side or color, vary)

    def hull_rows(self, rows, color, vary=0.05, glow=0):
        """A body from rings of corners, from the bottom up, closed at both ends."""
        rows = [[V(p) for p in r] for r in rows]
        self.face(rows[0], -Z, color(0, 0) if callable(color) else color, vary, glow)
        self.face(rows[-1], Z, color(len(rows), 0) if callable(color) else color, vary, glow)
        for k, (a, b) in enumerate(zip(rows, rows[1:])):
            mid = (sum(a, V()) / len(a) + sum(b, V()) / len(b)) / 2
            for i in range(len(a)):
                j = (i + 1) % len(a)
                q = [a[i], a[j], b[j], b[i]]
                self.face(q, sum(q, V()) / 4 - mid, color(k + 1, i) if callable(color) else color, vary, glow)

    # ---- cloth ---------------------------------------------------------------------------------------

    def sewn(self, spot, u, w, du, dw, color, seed, thread=None):
        """A patch with big stitches on a surface. `spot(u, w, lift)` is a point above it."""
        r = Random(seed)
        skew = [r.uniform(-0.14, 0.14) for _ in range(4)]
        p = lambda x, y, lift=0.007: V(spot(u + x * du * (1 + skew[0] * y), w + y * dw * (1 + skew[1] * x), lift))
        out = (p(0, 0, 0.05) - p(0, 0, 0)).normalized()
        n = 3
        with self.lit(0.14):
            for i in range(n):
                for k in range(n):
                    a, b, s = -1 + 2 * i / n, -1 + 2 * k / n, 2 / n
                    self.face([p(a, b), p(a + s, b), p(a + s, b + s), p(a, b + s)], out, shade(color, r.uniform(-0.05, 0.08)), 0.02)
        for i in range(n):  # the edge of the cloth
            s, a = 2 / n, -1 + 2 * i / n
            for x0, y0, x1, y1 in ((a, -1, a + s, -1), (a, 1, a + s, 1), (-1, a, -1, a + s), (1, a, 1, a + s)):
                self.face([p(x0, y0), p(x1, y1), p(x1, y1, 0), p(x0, y0, 0)], p(x0, y0) - p(0, 0), shade(color, -0.25), 0.02)
        thread = thread or (PURPLE if color == PINK else PINK)
        with self.lit(0.1):
            for t in (-0.62, 0, 0.62):
                for s in (-1, 1):
                    self.tube([p(s * 0.74, t, 0.0125), p(s * 1.26, t, 0.006)], [0.0048, 0.0048], thread, sides=3, caps=False)
                    self.tube([p(t, s * 0.74, 0.0125), p(t, s * 1.26, 0.006)], [0.0048, 0.0048], thread, sides=3, caps=False)

    def scarf(self, z, rx, ry, seed, y0=0.0, droop=0.075, thick=1.0):
        """Two folds of cloth round the neck, the lower one hanging in front. Returns the surface of the lower one."""
        r, n, m = Random(seed), 16, 7

        def loop(z, rx, ry, droop, wide, high, lean, id):
            bump = [[Random(f"{seed}{id}{i}{k}").uniform(-1, 1) for k in range(m)] for i in range(n)]

            def raw(i, k):
                a, b = TAU * i / n, TAU * k / m
                front = max(0, math.cos(a)) ** 1.6
                out = V((math.sin(a), -math.cos(a), 0))
                c = V((math.sin(a) * rx, y0 - math.cos(a) * ry, z - droop * front + 0.012 * math.cos(2 * a)))
                j = 1 + 0.09 * bump[i % n][k % m]
                x, h = math.cos(b) * wide * j * (1 + 0.25 * front), math.sin(b) * high * j
                return c + out * (x - h * lean) + Z * (h + x * -lean * 0.6)

            def spot(u, w, lift=0.0):
                i, k = math.floor(u), math.floor(w)
                fx, fy = u - i, w - k
                a, b, c, d = raw(i, k), raw(i + 1, k), raw(i, k + 1), raw(i + 1, k + 1)
                p = a.lerp(b, fx).lerp(c.lerp(d, fx), fy)
                nrm = (b - a + d - c).cross(c - a + d - b).normalized()
                mid = sum((raw(i, q) for q in range(m)), V()) / m
                return p + (nrm if nrm.dot(p - mid) > 0 else -nrm) * lift
            for i in range(n):
                mid = sum((raw(i, q) + raw(i + 1, q) for q in range(m)), V()) / (2 * m)
                for k in range(m):
                    q = [raw(i, k), raw(i + 1, k), raw(i + 1, k + 1), raw(i, k + 1)]
                    self.face(q, sum(q, V()) / 4 - mid, shade(BLACK, r.uniform(-0.1, 0.07)), 0.03)
            return spot
        loop(z + 0.05, rx * 0.86, ry * 0.86, droop * 0.35, 0.036 * thick, 0.034 * thick, 0.35, "a")
        return loop(z, rx, ry, droop, 0.05 * thick, 0.046 * thick, 0.45, "b")

    # ---- gauges, eyes, arms ----------------------------------------------------------------------------

    def gauge(self, c, d, r, needle, parent, up=None):
        """A brass dial. `needle` is the joint of its hand, which turns around `d`."""
        c, d = V(c), V(d).normalized()
        u = V(up) if up else (Z - d * d.z)
        u.normalize()
        w = u.cross(d)  # to the right as you look at it
        self.turned([(r * 0.95, -0.03), (r, 0.004), (r * 0.98, 0.016), (r * 0.8, 0.021), (r * 0.78, 0.009), (0, 0.009)], c, d, lambda k, i: CREAM if k == 4 else GOLD, 8, up=u, vary=0.1)
        ray = lambda a: u * math.cos(a) + w * math.sin(a)
        o = c + d * 0.0115
        for i in range(9):
            a = -2.2 + 4.4 * i / 8
            if i > 5:
                b = a + 0.5
                if i < 8:
                    with self.lit(0.2):
                        self.face([o + ray(a) * r * 0.56, o + ray(b) * r * 0.56, o + ray(b) * r * 0.68, o + ray(a) * r * 0.68], d, PINK, 0)
            else:
                s = ray(a + math.pi / 2) * r * 0.035
                self.face([o + ray(a) * r * 0.54 - s, o + ray(a) * r * 0.54 + s, o + ray(a) * r * 0.69 + s, o + ray(a) * r * 0.69 - s], d, INK, 0)
        self.joint(needle, o, parent)
        with self.on(needle):  # it points up; the game turns it
            q = o + d * 0.004
            self.face([q - w * r * 0.09 - u * r * 0.16, q + w * r * 0.09 - u * r * 0.16, q + u * r * 0.58], d, INK, 0)
            self.turned([(r * 0.13, -0.002), (r * 0.11, 0.007), (0, 0.007)], q, d, INK, 6)
        self.how.setdefault("needles", []).append([needle, [round(d.x, 4), round(d.z, 4), round(-d.y, 4)]])

    def lens(self, c, d, r, lid, parent, sides=8, dome=0.42, glint=1.0):
        """A dark eye in a chunky pink ring. `lid` is the joint of the dark part: squeezed flat, it blinks."""
        c, d = V(c), V(d).normalized()
        u = (Z - d * d.z).normalized()
        w = u.cross(d)
        with self.lit(0.28):
            self.turned([(r * 1.02, -r * 0.3), (r * 1.4, -r * 0.24), (r * 1.42, r * 0.2), (r * 1.32, r * 0.3), (r * 1.06, r * 0.3), (r * 0.98, r * 0.02), (0, r * 0.0)], c, d, lambda k, i: DEEP if k >= 5 else PINK, sides, up=u, vary=0.09)
        self.joint(lid, c, parent)
        with self.on(lid):
            self.turned([(r * 1.0, r * 0.01), (r * 0.9, r * dome * 0.48), (r * 0.56, r * dome * 0.88), (0, r * dome)], c, d, lambda k, i: shade("#18171f", (0.0, -0.3, 0.035, -0.15)[(i * 3 + k) % 4]), sides, up=u, vary=0.03)
            e = lambda x, y: c + w * r * x + u * r * y + d * r * (dome * (0.93 - 0.62 * (x * x + y * y)) + 0.06)
            for g, col, k in (([(-0.62, 0.18), (-0.34, 0.12), (-0.1, 0.4), (-0.24, 0.72), (-0.5, 0.6)], "#8d8fa6", 0.4), ([(-0.52, 0.27), (-0.38, 0.24), (-0.26, 0.42), (-0.32, 0.6), (-0.46, 0.53)], "#f1f1f8", 0.7), ([(0.3, -0.62), (0.56, -0.42), (0.5, -0.26), (0.24, -0.46)], "#4c4a66", 0.2)):
                with self.lit(k):  # pale windows, up and to the same side in every eye
                    self.face([c + (e(*p) - c) * (glint + 0.004 * (col[1] == "f")) for p in g], d, col, 0)

    def arms(self, x, z, y=0.0, rivets=True):
        """Both arms and the net. The hand is where a staff is held: 0.13 out, 0.36 down and 0.075 ahead of the shoulder."""
        for s, n in ((1, "L"), (-1, "R")):
            o = V((s * x, y, z))
            p = lambda a, b, c: o + V((s * a, -b, c))  # outwards, ahead, up
            self.joint(f"arm{n}", o, "body")
            with self.on(f"arm{n}"):
                self.turned([(0.05, -0.075), (0.074, -0.062), (0.078, -0.05), (0.078, 0.035), (0.062, 0.055), (0, 0.055)], o, X * s, BLACK, 8, vary=0.1)
                self.turned([(0.05, 0.045), (0.052, 0.062), (0.045, 0.07), (0, 0.07)], o, X * s, GOLD, 8, vary=0.16)
                self.face([p(0.0715, a, b) for a, b in ((-0.03, -0.036), (-0.022, -0.042), (0.032, 0.034), (0.024, 0.04))], X * s, shade(GOLD, -0.5), 0)
                if rivets:
                    for b in (0.03, -0.022):
                        self.bolt(p(0.002 + b, 0.075, -0.026), (0, -1, -0.3), 0.0115)
                for b in (-0.03, 0.036):
                    self.tube([p(0.0, b, -0.045), p(0.012, b, -0.075), p(0.085, 0.015 + b * 0.62, -0.13)], [0.017, 0.0165, 0.0145], IRON, sides=4)
                self.hose([p(0.01, 0.0, -0.06), p(0.05, 0.022, -0.09), p(0.085, 0.025, -0.13)], 0.0105)
                self.rod(p(0.004, 0.0, -0.06), p(0.016, 0.004, -0.082), 0.018, STEEL, sides=6)
            e, w = p(0.085, 0.015, -0.14), p(0.127, 0.055, -0.295)
            self.joint(f"elbow{n}", e, f"arm{n}")
            with self.on(f"elbow{n}"):
                self.rod(e - X * 0.05, e + X * 0.05, 0.034, LEAD)
                for t in (1, -1):
                    self.turned([(0.03, 0.04), (0.046, 0.044), (0.046, 0.064), (0.038, 0.072), (0.026, 0.072), (0.024, 0.066), (0, 0.066)], e, X * t, lambda k, i: LEAD if k == 5 else GOLD, 8, vary=0.14)
                side = V((1, 0, 0))
                for t in (-0.03, 0.03):
                    self.tube([e + side * t - Z * 0.012, w + side * t * 0.86], [0.0155, 0.0145], IRON, sides=4)
                self.rod(e.lerp(w, 0.52) - side * 0.03, e.lerp(w, 0.52) + side * 0.03, 0.0105, IRON, sides=4)
                self.hose([e + V((0, -0.024, -0.02)), e.lerp(w, 0.5) + V((s * 0.006, -0.03, 0)), w + V((0, -0.012, 0.01))], 0.0115)
                self.hose([e + V((s * 0.035, 0.012, -0.03)), e.lerp(w, 0.55) + V((s * 0.066, 0.018, 0)), w + V((s * 0.03, 0.012, 0.012))], 0.0105)
                d = (w - e).normalized()
                self.turned([(0.034, -0.02), (0.054, -0.014), (0.058, -0.006), (0.058, 0.016), (0.052, 0.024), (0, 0.024)], w, d, GOLD, 8, vary=0.16)
                self.rod(w + d * 0.02, w + d * 0.048, 0.033, LEAD)
                h = w + d * 0.076  # the round wrist that turns
                self.ell(h, (0.047, 0.045, 0.045), IRON, n=22, rough=0.02)
                f = V((s * 0.1, -1, 0.12)).normalized()
                self.turned([(0.033, 0.03), (0.033, 0.049), (0.026, 0.053), (0.019, 0.053), (0.017, 0.05), (0, 0.05)], h, f, lambda k, i: LEAD if k > 3 else GOLD, 8, vary=0.12)
                for a, b, k in ((0.052, 0.024, 1.16), (0.002, 0.056, 1.24), (-0.046, 0.02, 1.14)):  # three fingers, no thumb
                    q = lambda u, v, t: h + V((s * a * u, -b * v, -t * k))
                    a0, b0, c0, d0 = q(0.7, 0.7, 0.018), q(1.5, 1.5, 0.058), q(1.5, 1.6, 0.104), q(1.02, 1.16, 0.146)
                    self.finger(a0, b0, 0.0235, 0.024, STEEL)
                    self.rod(b0 - X * 0.021, b0 + X * 0.021, 0.0205, LEAD, sides=6)
                    self.finger(b0, c0, 0.0245, 0.0225, STEEL)
                    self.finger(c0, d0, 0.022, 0.0115, shade(STEEL, 0.06))
        # The net, only out while it is swung.
        self.net(V((-x - 0.13, y - 0.075, z - 0.37)))

    def finger(self, a, b, r, end, color):
        self.tube([a, a.lerp(b, 0.12), a.lerp(b, 0.88), b], [r * 0.8, r, end, end * 0.72], color, sides=4, vary=0.07)

    def net(self, h):
        self.joint("net", h, "armR")
        with self.on("net"):
            self.tube([h + V((0, 0.02, 0)), h + V((0, -0.97, 0.11))], [0.02, 0.018], IRON, sides=5)
            ring = lambda k, y, i: h + V((math.sin(TAU * i / 10) * 0.29 * k, -1.25 + math.cos(TAU * i / 10) * 0.29 * k, 0.13 - y))
            for i in range(10):
                self.tube([ring(1, 0, i), ring(1, 0, i + 1)], [0.016, 0.016], GOLD, sides=4, caps=False)
                rows = [(1, 0), (0.8, 0.2), (0.3, 0.42)]
                for k, (a, b) in enumerate(zip(rows, rows[1:])):
                    if (i + k) % 2:
                        for d in (1, -1):
                            q = [ring(*a, i), ring(*a, i + 1), ring(*b, i + 1), ring(*b, i)]
                            self.face(q, (q[0] - (h + V((0, -1.25, 0.13)))) * d, PINK, 0.05)

    def cog(self, name, c, r, wide, parent, spokes=True, sides=10, axis=X, color=GOLD, out=0):
        """A brass wheel on a joint of its own. `out`: the side one can see, 0 for both."""
        self.joint(name, c, parent)
        c, a = V(c), V(axis).normalized()
        with self.on(name), self.even():
            h = wide / 2
            for s in (1, -1):
                hidden = out and s != out  # the side towards the body is behind a plate
                if hidden or not spokes:
                    self.turned([(r, 0), (r, h * 0.8), (r * 0.9, h), (0, h)] if hidden else [(r, 0), (r, h * 0.8), (r * 0.9, h), (r * 0.6, h), (r * 0.52, h * 0.8), (0, h * 0.8)], c, a * s, lambda k, i: shade(color, -0.4) if k > 2 else color, sides, vary=0.12)
                    if not hidden:
                        self.turned([(r * 0.3, h * 0.8), (r * 0.26, h * 1.05), (0, h * 1.05)], c, a * s, color, 6, vary=0.12)
                    continue
                p = [(r, 0), (r, h * 0.8), (r * 0.94, h), (r * 0.76, h), (r * 0.7, h * 0.7), (r * 0.42, h * 0.7), (r * 0.36, h * 1.02), (0, h * 1.02)]
                self.turned(p, c, a * s, lambda k, i: shade(color, -0.42) if k in (4,) else shade(color, -0.3) if k == 3 else color, sides, vary=0.12)
                if spokes:
                    u = Y if abs(a.y) < 0.9 else X
                    w = a.cross(u)
                    for i in range(5):
                        t = TAU * i / 5
                        d, e = u * math.cos(t) + w * math.sin(t), -u * math.sin(t) + w * math.cos(t)
                        q = [c + d * r * 0.4 - e * r * 0.1, c + d * r * 0.76 - e * r * 0.08, c + d * r * 0.76 + e * r * 0.08, c + d * r * 0.4 + e * r * 0.1]
                        self.face([p + a * s * h * 0.86 for p in q], a * s, shade(color, 0.04), 0.08)

    def gear(self, name, c, axis, r, teeth, wide, parent, color=GOLD):
        self.joint(name, c, parent)
        c, a = V(c), V(axis).normalized()
        u = (Z if abs(a.z) < 0.9 else Y)
        u = (u - a * u.dot(a)).normalized()
        w, h = a.cross(u), wide / 2
        with self.on(name), self.even():
            for s in (1, -1):
                self.turned([(r * 0.86, h), (r * 0.44, h), (r * 0.36, h * 0.6), (0, h * 0.6)], c, a * s, lambda k, i: LEAD if k > 1 else shade(color, -0.3) if k == 1 else color, 9, vary=0.12)
            for i in range(teeth):
                t = TAU * i / teeth
                d, e = u * math.cos(t) + w * math.sin(t), -u * math.sin(t) + w * math.cos(t)
                q = lambda k, b, z: c + d * r * k + e * r * b + a * z
                for z in (h, -h):
                    self.face([q(0.84, -0.17, z), q(1.08, -0.1, z), q(1.08, 0.1, z), q(0.84, 0.17, z)], a * z, color, 0.1)
                self.face([q(1.08, -0.1, h), q(1.08, 0.1, h), q(1.08, 0.1, -h), q(1.08, -0.1, -h)], d, shade(color, 0.08), 0.1)
                for b in (1, -1):
                    self.face([q(0.84, 0.17 * b, h), q(1.08, 0.1 * b, h), q(1.08, 0.1 * b, -h), q(0.84, 0.17 * b, -h)], e * b, shade(color, -0.12), 0.1)

    def tread(self, p, t, n, wide, long, thick, x=0.0, tone=0.0):
        """One plate of a tread with its purple inlay. `t` along the tread, `n` away from its middle."""
        p, t, n = V(p), V(t).normalized(), V(n).normalized()
        q = lambda a, b, h: p + X * (x + a * wide / 2) + t * (b * long / 2) + n * (h * thick)
        c = shade(BLACK, tone - 0.05)
        e, f = 1 - 0.012 / (wide / 2), 1 - 0.01 / (long / 2)
        self.face([q(-e, -f, 0.5), q(e, -f, 0.5), q(e, f, 0.5), q(-e, f, 0.5)], n, c, 0.05)
        self.face([q(-1, -1, -0.5), q(1, -1, -0.5), q(1, 1, -0.5), q(-1, 1, -0.5)], -n, IRON, 0.05)
        for s in (1, -1):
            self.face([q(-1, s, -0.5), q(1, s, -0.5), q(1, s, 0.2), q(-1, s, 0.2)], t * s, shade(c, -0.3), 0.05)
            self.face([q(-1, s, 0.2), q(1, s, 0.2), q(e, s * f, 0.5), q(-e, s * f, 0.5)], t * s + n, shade(c, 0.1), 0.05)
            self.face([q(s, -1, -0.5), q(s, 1, -0.5), q(s, 1, 0.2), q(s, -1, 0.2)], X * s, shade(c, -0.12), 0.05)
            self.face([q(s, -1, 0.2), q(s, 1, 0.2), q(s * e, f, 0.5), q(s * e, -f, 0.5)], X * s + n, shade(c, 0.08), 0.05)
        with self.lit(0.03):  # wider ahead than behind, with pink ends
            k = 0.72
            self.face([q(-0.4, -0.52, k), q(0.4, -0.52, k), q(0.5, 0.52, k), q(-0.5, 0.52, k)], n, shade(PURPLE, -0.12), 0.06)
            for s in (1, -1):
                self.face([q(s * 0.4, -0.52, k), q(s * 0.5, -0.52, k), q(s * 0.63, 0.52, k), q(s * 0.5, 0.52, k)], n, PINK, 0.04)
                self.face([q(s * 0.5, -0.52, k), q(s * 0.63, 0.52, k), q(s * 0.63, 0.52, 0.5), q(s * 0.5, -0.52, 0.5)], X * s, shade(PINK, -0.3), 0.04)
            self.face([q(-0.5, -0.52, k), q(0.5, -0.52, k), q(0.5, -0.52, 0.5), q(-0.5, -0.52, 0.5)], -t, shade(PURPLE, -0.3), 0.04)
            self.face([q(-0.63, 0.52, k), q(0.63, 0.52, k), q(0.63, 0.52, 0.5), q(-0.63, 0.52, 0.5)], t, shade(PURPLE, -0.2), 0.04)


def round_path(circles, plates):
    """The way of a tread around wheels (y, z, radius), listed from the front along the ground: `plates` * 4 places
    at even steps, each (y, z, angle away from the middle)."""
    n, turn = len(circles), []
    for i in range(n):
        (y0, z0, r0), (y1, z1, r1) = circles[i], circles[(i + 1) % n]
        turn.append(math.atan2(z1 - z0, y1 - y0) - math.acos((r0 - r1) / math.hypot(y1 - y0, z1 - z0)))
    fine = []
    for i in range(n):
        y, z, r = circles[i]
        a, b = turn[i - 1], turn[i]
        while b < a:
            b += TAU
        fine += [(y + math.cos(a + (b - a) * k / 40) * r, z + math.sin(a + (b - a) * k / 40) * r, a + (b - a) * k / 40) for k in range(41)]
    first = min(range(len(fine)), key=lambda i: (round(fine[i][1], 4), fine[i][0]))
    line = fine[first:] + fine[:first]
    line.append(line[0])
    gone = [0]
    for p, q in zip(line, line[1:]):
        gone.append(gone[-1] + math.hypot(q[0] - p[0], q[1] - p[1]))
    out, k, total = [], 0, gone[-1]
    for i in range(plates * 4):
        s = total * i / (plates * 4)
        while gone[k + 1] < s:
            k += 1
        f = (s - gone[k]) / max(1e-9, gone[k + 1] - gone[k])
        (y0, z0, a0), (y1, z1, a1) = line[k], line[k + 1]
        d = math.atan2(math.sin(a1 - a0), math.cos(a1 - a0))
        out.append((y0 + (y1 - y0) * f, z0 + (z1 - z0) * f, a0 + d * f))
    return out, total


# ---- The one on tracks --------------------------------------------------------------------------------------


@player("tracks", note="A telescope in a hood that is much too big, on two tracks", drive="tracks", reach=0.335)
def _(P):
    P.how.pop("needles", None)
    P.how.pop("gears", None)
    P.joint("root", (0, 0, 0))
    P.joint("base", (0, 0, 0), "root")
    P.joint("tilt", (0, 0, 0.26), "root")
    P.joint("hips", (0, 0, 0.36), "tilt")
    P.joint("body", (0, 0, 0.44), "hips")

    # Tracks. The circles are the middle of the plates: front, back, top.
    thick, wheels = 0.034, [(-0.29, 0.105, 0.088), (0.29, 0.115, 0.098), (0.13, 0.275, 0.092)]
    path, long = round_path(wheels, 22)
    P.how["path"] = [[round(z, 4), round(-y, 4), round(a, 4)] for y, z, a in path]
    P.how["round"] = round(long, 4)
    pitch = long / 22
    for s, n in ((1, "L"), (-1, "R")):
        x = s * 0.345
        for i in range(22):
            y, z, a = path[i * 4]
            name = f"plate{n}{i}"
            P.joint(name, (x, y, z), "base")
            with P.on(name), P.even():
                out = V((0, math.cos(a), math.sin(a)))
                P.tread((x, y, z), (0, math.sin(a), -math.cos(a)), out, 0.185, pitch * 0.9, thick, tone=0.03 * (i % 3 - 1))
        for k, (y, z, r) in enumerate(wheels):
            P.cog(f"cog{n}{k}", (x, y, z), r - thick / 2 - 0.003, 0.168, "base", out=s)
        for k, y in enumerate((-0.165, -0.055, 0.055, 0.165)):
            P.cog(f"cog{n}{k + 3}", (x, y, 0.077), 0.041, 0.16, "base", spokes=False, sides=8, out=s)
        with P.on("base"):
            X0, o = x + s * 0.05, V((s, 0, 0))
            plate = [(-0.325, 0.095), (-0.285, 0.135), (-0.14, 0.215), (0.02, 0.235), (0.215, 0.215), (0.245, 0.15), (0.2, 0.108), (-0.27, 0.072), (-0.315, 0.078)]
            P.slab_of([(X0, y, z) for y, z in plate], 0.05, o, BLACK, side=IRON, cut=0.008)
            f = X0 + s * 0.05
            for y, z, r in ((-0.29, 0.105, 0.02), (-0.125, 0.19, 0.011), (-0.1, 0.105, 0.011), (0.19, 0.195, 0.011), (0.185, 0.128, 0.011)):
                P.bolt((f, y, z), o, r, high=0.012 if r > 0.015 else 0.008)
            with P.lit(0.16):
                P.slab_of([(f, y, z) for y, z in ((-0.005, 0.108), (0.05, 0.108), (0.085, 0.14), (0.12, 0.14), (0.12, 0.152), (0.075, 0.152), (0.04, 0.125), (0.04, 0.17), (-0.005, 0.17))], 0.004, o, PURPLE)
            P.slab_of([(f, y, z) for y, z in ((0.1, 0.168), (0.155, 0.168), (0.155, 0.202), (0.1, 0.202))], 0.005, o, STEEL)
            for q in ((f - s * 0.02, -0.115, 0.215), (f, -0.055, 0.125)):
                P.rod(q, V(q) + (o * 0.016 if q[2] < 0.2 else V((s * 0.012, 0, 0.018))), 0.02, GOLD, sides=6)
            P.hose([(f - s * 0.008, -0.115, 0.23), (f + s * 0.03, -0.1, 0.235), (f + s * 0.034, -0.065, 0.19), (f + s * 0.012, -0.055, 0.128)], 0.014, sides=6)
            P.hose([(f - s * 0.02, 0.02, 0.21), (f + s * 0.012, 0.035, 0.24), (f - s * 0.02, 0.075, 0.28)], 0.012)
            # The inner side of the track, so one does not look through it.
            P.slab_of([(x - s * 0.05, y, z) for y, z in plate], 0.03, -o, IRON, side=IRON, cut=0.006)

    # The axle between them.
    with P.on("base"):
        P.turned([(0.05, -0.27), (0.088, -0.262), (0.088, -0.215), (0.112, -0.21), (0.112, -0.168), (0.098, -0.162), (0.098, 0.162), (0.112, 0.168), (0.112, 0.21), (0.088, 0.215), (0.088, 0.262), (0.05, 0.27)], (0, 0, 0.225), X, lambda k, i: STEEL if k in (0, 1, 2, 8, 9, 10) else GOLD if k in (3, 4, 6, 7) else BLACK, 10, vary=0.12)
        for x in (-0.1, 0.1):
            for a in (0.35, -0.5):
                P.bolt((x, -0.096 * math.cos(a), 0.225 + 0.096 * math.sin(a)), (0, -math.cos(a), math.sin(a)), 0.0125)
        P.turned([(0.09, 0), (0.1, 0.012), (0.1, 0.05), (0, 0.05)], (0, 0, 0.3), Z, IRON, 10)
    with P.on("hips"):
        P.turned([(0.1, 0), (0.135, 0.012), (0.14, 0.024), (0.14, 0.04), (0.118, 0.05), (0.118, 0.07), (0, 0.07)], (0, 0, 0.352), Z, lambda k, i: LEAD if k > 3 else IRON, 12, vary=0.12)

    # The box of a body.
    def ring(z, w, d0, d1, c):  # half width, how far ahead, how far back, cut corners
        return [(-w + c, -d0, z), (w - c, -d0, z), (w, -d0 + c, z), (w, d1 - c, z), (w - c, d1, z), (-w + c, d1, z), (-w, d1 - c, z), (-w, -d0 + c, z)]
    with P.on("body"):
        P.hull_rows([ring(0.408, 0.19, 0.135, 0.14, 0.035), ring(0.424, 0.215, 0.155, 0.155, 0.035), ring(0.475, 0.252, 0.186, 0.178, 0.03), ring(0.52, 0.256, 0.19, 0.18, 0.03), ring(0.845, 0.262, 0.19, 0.18, 0.035), ring(0.87, 0.25, 0.178, 0.17, 0.035), ring(0.925, 0.17, 0.12, 0.12, 0.04), ring(0.94, 0.14, 0.1, 0.1, 0.04)], lambda k, i: shade(BLACK, -0.05 + 0.02 * ((k * 3 + i) % 3)), 0.04)
        # Plates on the front, with dark gaps between them.
        front = lambda pts, c=BLACK, t=0.012: P.slab_of([(x, -0.189, z) for x, z in pts], t, -Y, c, side=IRON, cut=0.007)
        front([(-0.225, 0.69), (-0.004, 0.69), (-0.004, 0.845), (-0.225, 0.845)])
        front([(0.004, 0.735), (0.225, 0.735), (0.225, 0.845), (0.004, 0.845)])
        front([(-0.225, 0.525), (-0.135, 0.525), (-0.105, 0.585), (-0.004, 0.585), (-0.004, 0.682), (-0.225, 0.682)])
        front([(0.004, 0.585), (0.105, 0.585), (0.135, 0.525), (0.225, 0.525), (0.225, 0.727), (0.004, 0.727)])
        with P.lit(0.12):  # the purple plates below
            for pts, c in (([(-0.045, 0.575), (-0.052, 0.455), (0.052, 0.455), (0.045, 0.575)], PURPLE), ([(-0.098, 0.575), (-0.128, 0.515), (-0.118, 0.46), (-0.06, 0.455), (-0.052, 0.575)], shade(PURPLE, -0.08)), ([(0.098, 0.575), (0.128, 0.515), (0.118, 0.46), (0.06, 0.455), (0.052, 0.575)], shade(PURPLE, -0.08))):
                P.slab_of([(x, -0.19 + max(0, 0.52 - z) * 0.45, z) for x, z in pts], 0.014, (0, -1, -0.12), c, cut=0.005)
        for x, z in ((-0.2, 0.71), (-0.2, 0.825), (0.2, 0.825), (0.2, 0.755), (0.2, 0.55), (-0.2, 0.55), (0.024, 0.665), (0.03, 0.605), (-0.03, 0.605), (0.13, 0.55), (-0.13, 0.55)):
            P.bolt((x, -0.2, z), -Y, 0.0125)
        P.gauge((0.105, -0.2, 0.665), (0, -1, 0.04), 0.062, "needle0", "body")
        for s in (1, -1):  # sides: a panel, bolts, hoses to the back, and the brass ring of the shoulder
            P.slab_of([(s * 0.257, y, z) for y, z in ((-0.14, 0.54), (0.13, 0.54), (0.13, 0.68), (0.06, 0.72), (-0.14, 0.72))], 0.01, X * s, BLACK, side=IRON, cut=0.006)
            for y, z in ((-0.115, 0.7), (0.105, 0.56), (-0.115, 0.56)):
                P.bolt((s * 0.266, y, z), X * s, 0.0115)
            for z, c in ((0.655, PINK), (0.595, IRON)):
                P.rod((s * 0.262, -0.06, z), (s * 0.29, -0.06, z), 0.021, GOLD, sides=6)
                P.hose([(s * 0.285, -0.06, z), (s * 0.325, -0.03, z - 0.004), (s * 0.318, 0.05, z + 0.012), (s * 0.29, 0.13, z + 0.045), (s * 0.24, 0.17, z + 0.06)], 0.0145, c, sides=6)
                P.rod((s * 0.324, 0.0, z), (s * 0.323, 0.022, z + 0.004), 0.02, GOLD, sides=6)
            P.turned([(0.07, -0.03), (0.105, -0.02), (0.108, 0.014), (0.098, 0.022), (0.06, 0.022)], (s * 0.262, 0, 0.8), X * s, GOLD, 10, vary=0.14)
        # The back: a plate with bolts, and the block the canister hangs on.
        P.slab_of([(x, 0.178, z) for x, z in ((-0.215, 0.53), (0.215, 0.53), (0.215, 0.83), (-0.215, 0.83))], 0.012, Y, BLACK, side=IRON, cut=0.007)
        for x in (-0.19, 0.19):
            for z in (0.555, 0.805):
                P.bolt((x, 0.19, z), Y, 0.0125)
        with P.lit(0.12):
            P.slab_of([(x, 0.19, z) for x, z in ((-0.185, 0.6), (-0.12, 0.6), (-0.12, 0.76), (-0.185, 0.76))], 0.008, Y, PURPLE, cut=0.004)
        # The collar of the neck.
        P.turned([(0.115, 0), (0.13, 0.012), (0.13, 0.036), (0.112, 0.046), (0.09, 0.046), (0.088, 0.02), (0, 0.02)], (0, 0, 0.945), Z, lambda k, i: IRON if k > 3 else GOLD, 10, vary=0.14)
        cloth = P.scarf(0.945, 0.235, 0.198, 71, droop=0.1, thick=1.4)
        P.sewn(cloth, 14.75, 0.35, 0.42, 0.72, PINK, 1)
        P.sewn(cloth, 1.35, 0.45, 0.62, 0.8, PINK, 2)
        P.sewn(cloth, 3.55, 0.75, 0.5, 0.75, PURPLE, 3)
        P.sewn(cloth, 7.1, 0.6, 0.5, 0.75, PURPLE, 4)
        P.sewn(cloth, 10.2, 0.6, 0.45, 0.7, PINK, 5)
        with P.lit(0.15):  # a few loose stitches
            for u in (0.35, 15.6, 5.3, 8.7, 12.1):
                for w in (0.1, 0.62, 1.15):
                    P.tube([V(cloth(u, w, 0.004)), V(cloth(u, w + 0.3, 0.004))], [0.005, 0.005], PINK, sides=3)
    # The loose end of the scarf, in front.
    P.joint("tail", (-0.135, -0.24, 0.88), "body")
    with P.on("tail"):
        rows = [(0.9, -0.205, -0.17, 0.1), (0.8, -0.224, -0.152, 0.115), (0.7, -0.226, -0.15, 0.125), (0.585, -0.224, -0.152, 0.13)]
        pts = [[V((c - w / 2, y - 0.012 * (k % 2), z - (0.0 if k < 3 else 0.022))), V((c, y - 0.016, z)), V((c + w / 2, y - 0.004, z + (0 if k < 3 else 0.03)))] for k, (z, y, c, w) in enumerate(rows)]
        for a, b in zip(pts, pts[1:]):
            for i in range(2):
                q = [a[i], a[i + 1], b[i + 1], b[i]]
                P.face(q, -Y, shade(BLACK, 0.05 * (i - 0.4)), 0.08)
                P.face([p + Y * 0.018 for p in q], Y, shade(BLACK, -0.2), 0.05)
            for i, s in ((0, -1), (2, 1)):
                P.face([a[i], b[i], b[i] + Y * 0.018, a[i] + Y * 0.018], X * s, shade(BLACK, -0.05), 0.05)
        for i in range(2):
            P.face([pts[-1][i], pts[-1][i + 1], pts[-1][i + 1] + Y * 0.018, pts[-1][i] + Y * 0.018], -Z, shade(BLACK, -0.2), 0.05)

        def on_tail(u, w, lift=0.0):
            k = min(2, max(0, int(w)))
            f = w - k
            row = lambda r: r[0].lerp(r[1], u * 2) if u < 0.5 else r[1].lerp(r[2], u * 2 - 1)
            return row(pts[k]).lerp(row(pts[k + 1]), f) - Y * lift
        P.sewn(on_tail, 0.5, 2.2, 0.34, 0.5, PURPLE, 6)

    P.arms(0.335, 0.8)

    # The canister of compressed air, for jumps.
    P.joint("tank", (0.06, 0.2, 0.8), "body")
    with P.on("tank"):
        P.box((0.17, 0.08, 0.2), IRON, M=at(0.03, 0.225, 0.64), bevel=0.012, vary=0.06)
        P.box((0.1, 0.07, 0.08), BLACK, M=at(-0.05, 0.235, 0.82), bevel=0.012, vary=0.06)
        c = V((0.075, 0.335, 0.52))
        P.turned([(0, -0.02), (0.05, -0.02), (0.088, 0.012), (0.1, 0.05), (0.1, 0.066), (0.108, 0.068), (0.108, 0.108), (0.1, 0.11), (0.1, 0.25), (0.108, 0.252), (0.108, 0.292), (0.1, 0.294), (0.1, 0.325), (0.084, 0.365), (0.05, 0.392), (0.034, 0.398), (0.034, 0.42), (0, 0.42)], c, Z, lambda k, i: PINK if k in (5, 6, 9, 10) else PURPLE if k == 8 else LEAD if k > 14 else BLACK, 10, vary=0.08, glow=0)
        for z in (0.088, 0.272):  # the clips of the bands
            P.box((0.034, 0.02, 0.05), LEAD, M=at(c.x, c.y + 0.106, c.z + z - 0.025), bevel=0.004)
        with P.lit(0.14):
            for i in range(3):  # a scale up its side
                P.face([(c.x - 0.02, c.y + 0.1005, c.z + 0.135 + i * 0.036), (c.x + 0.02, c.y + 0.1005, c.z + 0.135 + i * 0.036), (c.x + 0.02, c.y + 0.1005, c.z + 0.147 + i * 0.036), (c.x - 0.02, c.y + 0.1005, c.z + 0.147 + i * 0.036)], Y, PINK, 0)
        v = c + Z * 0.42
        P.rod(v, v + Z * 0.075, 0.022, GOLD, sides=6)
        P.rod(v + Z * 0.02, v + Z * 0.05, 0.029, GOLD, sides=6)
        P.rod(v + V((0, 0, 0.036)), v + V((-0.06, 0, 0.036)), 0.016, GOLD, sides=6)
        P.rod(v + V((-0.055, 0, 0.036)), v + V((-0.075, 0, 0.036)), 0.021, GOLD, sides=6)
        P.hose([v + V((-0.07, 0, 0.036)), v + V((-0.115, -0.01, 0.034)), v + V((-0.135, -0.05, -0.005)), v + V((-0.13, -0.09, -0.05))], 0.015, sides=6)
        P.rod(v + Z * 0.072, v + Z * 0.085, 0.01, STEEL, sides=6)
        P.turned([(0.02, 0), (0.042, 0.004), (0.042, 0.018), (0.034, 0.022), (0, 0.022)], v + Z * 0.082, Z, IRON, 7, vary=0.12)
        with P.lit(0.2):
            P.rod(v + Z * 0.103, v + Z * 0.108, 0.012, PINK, sides=6)
        P.rod(v + V((0, 0, 0.036)), v + V((0.02, 0.045, 0.036)), 0.015, GOLD, sides=6)
        P.gauge(v + V((0.024, 0.062, 0.036)), (0.35, 1, 0.12), 0.04, "needle1", "tank")
        for x in (-0.036, 0.036):  # nozzles
            P.rod(c + V((x, 0, -0.012)), c + V((x * 1.25, 0.006, -0.04)), 0.016, GOLD, sides=6)
            P.turned([(0.016, 0), (0.028, 0.034), (0.024, 0.036), (0.012, 0.016), (0, 0.016)], c + V((x * 1.25, 0.006, -0.036)), V((x * 0.3, 0.004, -0.04)), lambda k, i: DARK if k > 1 else STEEL, 7)

    # Neck and head: a telescope with a peak like a cap.
    with P.on("body"):
        P.box((0.075, 0.07, 0.13), LEAD, M=at(0, 0.01, 0.95), bevel=0.008)
        for s in (1, -1):
            P.hose([(s * 0.066, -0.035, 0.955), (s * 0.075, -0.05, 1.0), (s * 0.062, -0.045, 1.05), (s * 0.05, -0.02, 1.09)], 0.0135)
    P.joint("head", (0, 0.01, 1.1), "body")
    H = V((0, 0, 1.285))
    with P.on("head"):
        P.rod((-0.1, 0.01, 1.095), (0.1, 0.01, 1.095), 0.046, IRON, sides=10, cut=0.008)
        for s in (1, -1):
            P.rod((s * 0.032, 0.01, 1.095), (s * 0.04, 0.01, 1.095), 0.049, DARK, sides=10)
            P.turned([(0.03, 0.095), (0.034, 0.108), (0.026, 0.116), (0, 0.116)], (0, 0.01, 1.095), X * s, GOLD, 8, vary=0.16)
        P.box((0.1, 0.11, 0.05), LEAD, M=at(0, 0.01, 1.105), bevel=0.008)
        P.turned([(0, -0.15), (0.07, -0.15), (0.125, -0.115), (0.15, -0.06), (0.153, -0.045), (0.168, -0.042), (0.168, -0.002), (0.153, 0.0), (0.15, 0.125), (0.158, 0.13), (0.172, 0.17), (0.174, 0.215), (0.15, 0.222), (0, 0.222)], H, -Y, lambda k, i: GOLD if k in (4, 5, 6, 9, 10, 11) else IRON if k < 2 else BLACK, 10, vary=0.1)
        for s in (1, -1):  # ears: a drum and a big brass nut
            P.turned([(0.066, 0.13), (0.066, 0.172), (0.054, 0.184), (0, 0.184)], H + V((0, 0.05, -0.005)), X * s, IRON, 8, vary=0.12)
            P.turned([(0.038, 0.182), (0.038, 0.202), (0.03, 0.208), (0, 0.208)], H + V((0, 0.05, -0.005)), X * s, GOLD, 6, vary=0.18)
            r = V((s * 0.1405, -0.05, 0.052))
            P.rod(H + r, H + r + V((s * 0.012, 0, 0.004)), 0.012, GOLD, sides=5)
            P.hose([H + V((s * 0.146, -0.088, 0.05)), H + V((s * 0.176, -0.084, 0.0)), H + V((s * 0.17, -0.055, -0.04)), H + V((s * 0.146, -0.026, -0.046))], 0.0088)
            for q, c in (((0.095, 0.03, -0.12), IRON), ((0.075, 0.075, -0.115), PINK)):
                P.rod(H + V((s * q[0], q[1], q[2])), H + V((s * q[0] * 1.14, q[1], q[2] * 1.14)), 0.018, GOLD, sides=6)
                P.hose([H + V((s * q[0] * 1.1, q[1], q[2] * 1.1)), H + V((s * 0.13, q[1] + 0.045, -0.165)), H + V((s * 0.1, q[1] + 0.06, -0.2))], 0.011, c)
        with P.lit(0.1):  # a pink patch on its crown
            e = lambda x, y: H + V((math.sin(x) * 0.1525, y, math.cos(x) * 0.1525))
            P.sewn(lambda u, w, lift=0: e(u, w) + V((math.sin(u), 0, math.cos(u))) * lift * 1.2, 0.35, 0.082, 0.24, 0.028, PINK, 8)
        P.lens(H + V((0, -0.225, 0)), (0, -1, 0), 0.128, "lens0", "head", dome=0.3)
    # The peak: a cap over the lens that comes down when it blinks.
    P.joint("visor", H + V((0, -0.17, 0.1)), "head")
    with P.on("visor"):
        n = 5
        row = lambda y, r, lift, wide: [H + V((math.sin(a) * r, y, math.cos(a) * r + lift)) for a in [wide * (-1 + 2 * i / n) for i in range(n + 1)]]
        a, b = row(-0.13, 0.192, 0.004, 1.12), row(-0.355, 0.222, 0.012, 1.0)
        inner = lambda r: [p - V((p.x, 0, p.z - H.z)).normalized() * 0.018 for p in r]
        ia, ib = inner(a), inner(b)
        for i in range(n):
            mid = V((a[i].x + a[i + 1].x, 0, a[i].z + a[i + 1].z - 2 * H.z))
            P.face([a[i], a[i + 1], b[i + 1], b[i]], mid, shade(BLACK, 0.03 * (i % 2)), 0.06)
            P.face([ia[i], ia[i + 1], ib[i + 1], ib[i]], -mid, shade(BLACK, -0.3), 0.04)
            P.face([a[i], a[i + 1], ia[i + 1], ia[i]], Y, IRON, 0.04)
            with P.lit(0.25):  # its pink edge
                o = lambda p, k, y=0: p + V((p.x, 0, p.z - H.z)).normalized() * k + Y * y
                P.face([o(b[i], 0.005), o(b[i + 1], 0.005), o(ib[i + 1], -0.003), o(ib[i], -0.003)], -Y, PINK, 0.05)
                P.face([o(b[i], 0.005), o(b[i + 1], 0.005), o(b[i + 1], 0.005, 0.016), o(b[i], 0.005, 0.016)], mid, PINK, 0.05)
        with P.lit(0.25):
            for i in (0, n):
                s = -1 if i == 0 else 1
                q = [a[i], b[i], ib[i], ia[i]]
                P.face(q, V((s * 0.45, 0, -0.9)), PINK, 0.05)
                P.face([o(a[i], 0.003), o(b[i], 0.005), o(b[i + s * -1], 0.005).lerp(o(b[i], 0.005), 0.86), o(a[i + s * -1], 0.003).lerp(o(a[i], 0.003), 0.86)], V((s, 0, 0.5)), PINK, 0.05)
        for s in (1, -1):
            P.bolt(H + V((s * 0.183, -0.2, 0.098)), (s * 0.88, 0, 0.47), 0.016)
    for s, n in ((1, "L"), (-1, "R")):
        o = H + V((s * 0.075, 0.02, 0.155))
        P.joint(f"ant{n}", o, "head")
        with P.on(f"ant{n}"):
            tip = o + V((s * 0.02, 0.012, 0.118))
            P.rod(o - Z * 0.012, o + Z * 0.016, 0.026, GOLD, sides=6)
            P.rod(o, tip, 0.0115, GOLD, sides=5)
            with P.lit(0.3):
                P.rod(tip, tip + V((s * 0.007, 0.004, 0.044)), 0.0195, PINK, sides=6, cut=0.004)

    # The hood, much too big, resting on the tips of the antennas like a tent.
    P.joint("hood", (0, 0.06, 1.12), "head")
    with P.on("hood"):
        n = 14
        # how far back (at the top, at the bottom), half width, bottom, top, how pointed below
        R = [(-0.175, -0.1, 0.325, 0.955, 1.655, 0.05), (-0.04, -0.02, 0.352, 0.96, 1.69, 0.03), (0.11, 0.08, 0.352, 0.975, 1.68, 0.02), (0.24, 0.17, 0.3, 1.03, 1.6, 0.0), (0.33, 0.27, 0.19, 1.13, 1.48, 0.0)]

        def hoop(row, k=0.0):
            yt, yb, w, lo, hi, point = row
            out = []
            for i in range(n):
                a = TAU * i / n
                c, s = math.cos(a), math.sin(a)
                e = 2.5
                q = 1 / (abs(c) ** e + abs(s) ** e) ** (1 / e)
                mid, high = (lo + hi) / 2, (hi - lo) / 2
                z = mid + c * q * (high - k) - (point * max(0, 1 - abs(s) * 2) if c < 0 else -0.02 * max(0, 1 - abs(s) * 2))
                f = (z - lo) / (hi - lo)
                j = 1 + 0.02 * math.sin(i * 2.4 + w * 40)
                out.append(V((s * q * (w - k) * (0.8 + 0.2 * math.sin(min(1, max(0, f) * 2.1) * 1.57)) * j, yb + (yt - yb) * f, z)))
            return out
        rows = [hoop(r) for r in R]
        tip = V((0, 0.375, 1.32))
        mids = lambda a, b: (sum(a, V()) + sum(b, V())) / (2 * n)
        r = Random(9)
        for a, b in zip(rows, rows[1:]):
            for i in range(n):
                j = (i + 1) % n
                q, mid = [a[i], a[j], b[j], b[i]], mids(a, b)
                k = r.uniform(-0.1, 0.06)
                o = sum(q, V()) / 4 - mid
                if (i + len(q)) % 2:  # two facets, so the cloth looks folded
                    P.face([q[0], q[1], q[2]], o, shade(BLACK, k), 0.02)
                    P.face([q[0], q[2], q[3]], o, shade(BLACK, k + r.uniform(-0.05, 0.05)), 0.02)
                else:
                    P.face([q[0], q[1], q[3]], o, shade(BLACK, k), 0.02)
                    P.face([q[1], q[2], q[3]], o, shade(BLACK, k + r.uniform(-0.05, 0.05)), 0.02)
        for i in range(n):
            P.face([rows[-1][i], rows[-1][(i + 1) % n], tip], Y, shade(BLACK, r.uniform(-0.1, 0.05)), 0.02)
        # Rim, and the bright lining.
        inside = [hoop(x, 0.026) for x in R]
        back = V((0, 0.345, 1.31))
        for i in range(n):
            j = (i + 1) % n
            P.face([rows[0][i], rows[0][j], inside[0][j], inside[0][i]], -Y, shade(BLACK, 0.06), 0.05)
            for k, (a, b) in enumerate(zip(inside, inside[1:])):
                q = [a[i], a[j], b[j], b[i]]
                with P.lit(0.2 - 0.05 * k):
                    P.face(q, mids(a, b) - sum(q, V()) / 4, shade(DEEP if k else PINK, -0.12 * k + r.uniform(-0.06, 0.04)), 0.02)
            P.face([inside[-1][i], inside[-1][j], back], -Y, shade(DEEP, -0.55), 0.02)

        def spot(u, w, lift=0.0):  # u: round it, 0 at the top and up towards its left; w: from the rim backwards
            i, k = math.floor(u), max(0, min(len(rows) - 2, math.floor(w)))
            fx, fy = u - i, w - k
            a, b, c, d = rows[k][i % n], rows[k][(i + 1) % n], rows[k + 1][i % n], rows[k + 1][(i + 1) % n]
            p = a.lerp(b, fx).lerp(c.lerp(d, fx), fy)
            nrm = (b - a + d - c).cross(c - a + d - b).normalized()
            return p + (nrm if nrm.dot(p - mids(rows[k], rows[k + 1])) > 0 else -nrm) * (lift * 1.3 + 0.002)
        for u, w, du, dw, c, s in ((3.2, 1.0, 0.5, 0.42, PURPLE, 11), (11.2, 1.75, 0.42, 0.5, PURPLE, 12), (1.35, 2.6, 0.42, 0.42, PINK, 13), (12.6, 3.1, 0.5, 0.36, PURPLE, 14), (4.3, 2.75, 0.45, 0.42, PURPLE, 15), (9.5, 2.6, 0.4, 0.4, PINK, 16)):
            P.sewn(spot, u, w, du, dw, c, s)


# ---- The one on a wheel ---------------------------------------------------------------------------------------


@player("wheel", note="Two old tyres full of eyes, a gyroscope, and one big wheel", drive="wheel", radius=0.285)
def _(P):
    P.how.pop("needles", None)
    P.how.pop("gears", None)
    W, R = V((0, 0, 0.285)), 0.285
    P.joint("root", (0, 0, 0))
    P.joint("base", (0, 0, 0), "root")
    P.joint("wheel", W, "base")
    P.joint("carriage", W, "base")
    n = 22
    with P.on("wheel"), P.even():
        for i in range(n):
            a = TAU * i / n
            out = V((0, math.cos(a), math.sin(a)))
            P.tread(W + out * (R - 0.018), (0, math.sin(a), -math.cos(a)), out, 0.175, TAU * (R - 0.018) / n * 0.88, 0.036, tone=0.03 * (i % 3 - 1))
        # The brass rim inside, and the row of teeth along its middle.
        ring = lambda p, c, sides=22, v=0.1: P.turned(p, W, X, c, sides, closed=True, vary=v)
        for s in (1, -1):
            x = s * 0.066
            ring([(0.212, x - 0.022), (0.253, x - 0.022), (0.253, x + 0.022), (0.212, x + 0.022)], lambda k, i: None if k == 1 else shade(GOLD, -0.1 if k == 3 else 0))
            for i in range(0, n, 4):
                a = TAU * (i + 0.5) / n
                d, t = V((0, math.cos(a), math.sin(a))), V((0, -math.sin(a), math.cos(a)))
                o = W + d * 0.243 + X * s * 0.088
                with P.lit(0.2):
                    P.slab_of([o + d * u - t * v for u, v in ((-0.022, -0.014), (0.022, -0.014), (0.022, 0.014), (-0.022, 0.014))], 0.01, X * s, PINK, cut=0.003)
        P.turned([(0.2525, -0.082), (0.2525, 0.082)], W, X, shade(IRON, -0.2), 22, vary=0.04)  # so no light falls between the plates
        ring([(0.236, -0.046), (0.248, -0.046), (0.248, 0.046), (0.236, 0.046)], lambda k, i: IRON if k == 3 else None)
        for i in range(44):
            a = TAU * i / 44
            d, t = V((0, math.cos(a), math.sin(a))), V((0, -math.sin(a), math.cos(a)))
            q = lambda u, h, x: W + d * h + t * u + X * x
            P.face([q(-0.006, 0.214, -0.026), q(0.006, 0.214, -0.026), q(0.006, 0.214, 0.026), q(-0.006, 0.214, 0.026)], -d, GOLD, 0.1)
            for s in (1, -1):
                P.face([q(s * 0.006, 0.214, -0.026), q(s * 0.006, 0.214, 0.026), q(s * 0.011, 0.236, 0.026), q(s * 0.011, 0.236, -0.026)], t * s, shade(GOLD, -0.2), 0.08)
                P.face([q(-0.006, 0.214, s * 0.026), q(0.006, 0.214, s * 0.026), q(0.011, 0.236, s * 0.026), q(-0.011, 0.236, s * 0.026)], X * s, shade(GOLD, -0.12), 0.08)
    # What holds the body on it: arms around the tread, a bogie of rollers inside, and a big hub on each side.
    with P.on("carriage"):
        P.turned([(0.07, 0), (0.115, 0.004), (0.118, 0.012), (0.118, 0.04), (0.1, 0.05), (0.085, 0.05), (0.085, 0.062), (0, 0.062)], (0, 0, 0.576), Z, lambda k, i: IRON if k > 4 else GOLD, 10, vary=0.12)
        for s in (1, -1):
            x = s * 0.1
            P.slab_of([(x, y, z) for y, z in ((-0.05, 0.59), (0.05, 0.59), (0.055, 0.53), (0.035, 0.445), (-0.035, 0.445), (-0.055, 0.53))], 0.02, X * s, BLACK, side=IRON, cut=0.006, back=True)
            P.turned([(0.03, -0.045), (0.052, -0.035), (0.052, 0.018), (0.043, 0.026), (0.032, 0.026), (0.028, 0.016), (0, 0.016)], (x, 0, 0.46), X * s, lambda k, i: DARK if k > 4 else IRON if k == 4 else GOLD, 8, vary=0.14)
            for y, z in ((-0.03, 0.56), (0.03, 0.56)):
                P.bolt((x + s * 0.02, y, z), X * s, 0.012)
        P.box((0.13, 0.05, 0.03), IRON, M=at(0, 0, 0.445), bevel=0.006)
    for k, a in enumerate((0.3, -0.3)):
        y, z = math.sin(a) * 0.176, 0.285 + math.cos(a) * 0.176
        for s, m in ((1, "L"), (-1, "R")):
            P.cog(f"cog{m}{k}", (s * 0.052, y, z), 0.034, 0.034, "carriage", spokes=False, sides=8, out=s)
        with P.on("carriage"):
            P.rod((-0.07, y, z), (0.07, y, z), 0.011, STEEL, sides=5)
            P.tube([(0, y, z), (0, 0, 0.46)], [0.014, 0.014], IRON, sides=4)

    P.joint("tilt", (0, 0, 0.285), "root")
    P.joint("hips", (0, 0, 0.64), "tilt")
    P.joint("body", (0, 0, 0.7), "hips")
    C, G = V((0, 0, 0.9)), 0.25
    with P.on("hips"):
        P.turned([(0.05, 0), (0.05, 0.03), (0.062, 0.034), (0.062, 0.05), (0, 0.05)], (0, 0, 0.622), Z, LEAD, 8)
    # The gyroscope: one ring stands still, the other two stay level while the body leans.
    band = lambda r, w, t: [(r - t, -w), (r, -w), (r + 0.004, 0), (r, w), (r - t, w)]
    with P.on("body"):
        P.turned(band(G, 0.026, 0.02), C, Y, GOLD, 20, closed=True, vary=0.1)
        P.turned([(0.03, -0.008), (0.05, 0.004), (0.05, 0.026), (0, 0.026)], C - Z * (G + 0.022), Z, IRON, 8)
        P.rod(C - Z * (G + 0.004), C - Z * 0.15, 0.014, STEEL, sides=6)
        P.rod(C + Z * 0.15, C + Z * (G + 0.03), 0.018, STEEL, sides=6)
        for i in range(6):
            a = TAU * (i + 0.5) / 6
            if abs(math.cos(a)) < 0.95:
                P.bolt(C + V((math.sin(a), 0, math.cos(a))) * 0.243 - Y * 0.026, -Y, 0.012)
    P.joint("gimbal", C, "body")
    with P.on("gimbal"):
        P.turned(band(G + 0.022, 0.028, 0.018), C, Z, GOLD, 20, closed=True, vary=0.1)
        P.turned(band(G - 0.024, 0.024, 0.016), C, X, shade(GOLD, 0.03), 18, closed=True, vary=0.1)
        for i in range(12):
            a = TAU * (i + 0.5) / 12
            d = V((math.sin(a), -math.cos(a), 0))
            if abs(a - TAU * 0.965) > 0.3:
                P.bolt(C + d * (G + 0.025), d, 0.0125)
        P.gauge(C + V((-0.066, -0.266, 0)), (-0.24, -1, 0.04), 0.06, "needle0", "gimbal")
    P.joint("core", C, "gimbal")
    with P.on("core"), P.even():
        import bmesh
        bm = bmesh.new()
        bmesh.ops.create_icosphere(bm, subdivisions=2, radius=0.178)
        for f in bm.faces:
            q = [v.co.copy() for v in f.verts]
            m = sum(q, V()) / 3
            k = Random(f"{m.x:.2f}{m.y:.2f}{m.z:.2f}").uniform(-0.18, 0.04)
            P.face([C + p for p in q], m, shade(BLACK, k), 0.0)
        bm.free()
        with P.lit(0.25):  # two pink studs, so one sees it turn
            for d in ((0, -0.5, 0.86), (0.2, 0.75, -0.62), (0.86, 0.3, 0.42), (-0.8, 0.45, 0.4), (-0.3, -0.7, -0.65)):
                d = V(d).normalized()
                P.turned([(0.02, -0.006), (0.016, 0.004), (0, 0.004)], C + d * 0.175, d, PINK, 6)
    for i, (x, y, z, ax, r, t) in enumerate(((0.245, 0.05, 0.03, X, 0.056, 10), (-0.245, 0.05, 0.04, X, 0.05, 9), (0.155, -0.02, -0.19, Y, 0.042, 9), (-0.18, 0.03, -0.165, Y, 0.038, 8), (0.09, 0.045, -0.215, Y, 0.032, 8), (0.0, 0.225, 0.0, Y, 0.06, 11), (0.082, 0.232, 0.052, Y, 0.04, 8), (-0.07, 0.232, -0.06, Y, 0.036, 8))):
        P.gear(f"gear{i}", C + V((x, y, z)), ax, r, t, 0.024, "body")
        P.how.setdefault("gears", []).append(["x" if ax is X else "z", round(0.05 / r * (1 if i % 2 else -1), 3)])
    with P.on("body"):
        for s in (1, -1):
            P.rod(C + V((s * 0.2, 0.05, 0.035)), C + V((s * 0.262, 0.05, 0.035)), 0.012, STEEL, sides=5)
            P.hose([C + V((s * 0.115, -0.125, 0.19)), C + V((s * 0.165, -0.2, 0.13)), C + V((s * 0.19, -0.215, 0.06)), C + V((s * 0.19, -0.212, 0.0))], 0.0145, sides=6)
            P.hose([C + V((s * 0.19, -0.205, -0.02)), C + V((s * 0.19, -0.175, -0.09)), C + V((s * 0.165, -0.12, -0.14)), C + V((s * 0.125, -0.04, -0.17))], 0.0145, sides=6)
            P.rod(C + V((s * 0.11, -0.12, 0.205)), C + V((s * 0.125, -0.145, 0.178)), 0.021, GOLD, sides=6)
            P.box((0.034, 0.03, 0.04), LEAD, M=at(*(C + V((s * 0.19, -0.212, -0.035)))), bevel=0.004)
            P.hose([C + V((s * 0.13, 0.12, 0.2)), C + V((s * 0.2, 0.18, 0.12)), C + V((s * 0.215, 0.165, -0.02)), C + V((s * 0.13, 0.12, -0.16))], 0.0135, PINK if s > 0 else IRON, sides=6)
            # The shoulders: a brass plate and a bridge to the ring.
            P.turned([(0.06, -0.03), (0.098, -0.02), (0.1, 0.012), (0.09, 0.02), (0.05, 0.02)], (s * 0.268, 0, 1.02), X * s, GOLD, 10, vary=0.14)
            P.rod((s * 0.17, 0, 1.02), (s * 0.29, 0, 1.02), 0.052, IRON, sides=8)
        P.turned([(0.15, -0.015), (0.17, 0.0), (0.17, 0.03), (0.14, 0.04), (0, 0.04)], (0, 0, 1.11), Z, IRON, 12)
        P.turned([(0.1, 0), (0.115, 0.01), (0.115, 0.035), (0.1, 0.045), (0.078, 0.045), (0.075, 0.02), (0, 0.02)], (0, 0, 1.155), Z, lambda k, i: IRON if k > 3 else GOLD, 10, vary=0.14)
        cloth = P.scarf(1.155, 0.225, 0.195, 88, droop=0.085, thick=1.3)
        P.sewn(cloth, 14.6, 0.35, 0.45, 0.75, PINK, 21)
        P.sewn(cloth, 1.3, 0.4, 0.6, 0.8, PINK, 22)
        P.sewn(cloth, 3.6, 0.75, 0.5, 0.75, PURPLE, 23)
        P.sewn(cloth, 7.2, 0.6, 0.55, 0.78, PURPLE, 24)
        P.sewn(cloth, 9.6, 0.65, 0.45, 0.7, PINK, 25)
        P.sewn(cloth, 12.0, 0.7, 0.45, 0.7, PURPLE, 26)
        with P.lit(0.15):
            for u in (0.3, 15.5, 5.4, 8.45, 10.8):
                for w in (0.1, 0.62, 1.15):
                    P.tube([V(cloth(u, w, 0.004)), V(cloth(u, w + 0.3, 0.004))], [0.005, 0.005], PINK, sides=3)

    P.arms(0.35, 1.02)

    # The neck, and a head of two tyres with a cluster of eyes between them.
    with P.on("body"):
        P.rod((0, 0, 1.16), (0, 0, 1.25), 0.042, LEAD, sides=8)
        for s in (1, -1):
            P.hose([(s * 0.06, -0.05, 1.18), (s * 0.072, -0.06, 1.21), (s * 0.055, -0.05, 1.26)], 0.0135)

    def tyre(c, axis, r, high, inner):
        c, d = V(c), V(axis).normalized()
        h, m = high / 2, 18
        P.turned([(inner + 0.02, -h * 0.86), (r * 0.93, -h * 0.86), (r * 0.955, -h * 0.5), (r * 0.955, h * 0.5), (r * 0.93, h * 0.86), (inner + 0.02, h * 0.86)], c, d, lambda k, i: IRON if k in (1, 2, 3) else shade(BLACK, -0.12), m, vary=0.06)
        P.turned([(inner - 0.018, -h * 0.98), (inner + 0.024, -h), (inner + 0.024, h), (inner - 0.018, h * 0.98)], c, d, lambda k, i: None if k == 1 else shade(GOLD, -0.25) if k == 3 else GOLD, m, closed=True, vary=0.1)
        u = (Y - d * d.y).normalized()
        w = d.cross(u)
        for i in range(m):  # chunky blocks of rubber with gaps between them
            a0, a1 = TAU * (i + 0.06) / m, TAU * (i + 0.94) / m
            ray = lambda a: u * math.cos(a) + w * math.sin(a)
            A, B, M = ray(a0), ray(a1), ray((a0 + a1) / 2)
            prof = [(r * 0.9, -h * 0.92), (r * 0.965, -h * 0.9), (r, -h * 0.52), (r, h * 0.52), (r * 0.965, h * 0.9), (r * 0.9, h * 0.92)]
            tone = Random(f"{c.z}{i}").uniform(-0.05, 0.06)
            for (r0, t0), (r1, t1) in zip(prof, prof[1:]):
                P.face([c + A * r0 + d * t0, c + B * r0 + d * t0, c + B * r1 + d * t1, c + A * r1 + d * t1], M * (t1 - t0) - d * (r1 - r0), shade(BLACK, tone), 0.03)
            for q, o in ((A, A - B), (B, B - A)):
                P.face([c + q * a + d * b for a, b in prof], o, shade(BLACK, -0.25), 0.02)

    P.joint("head", (0, 0, 1.24), "body")
    with P.on("head"):
        tyre((0, 0, 1.318), (0, 0, 1), 0.3, 0.128, 0.2)
        P.turned([(0, -0.03), (0.19, -0.03), (0.19, 0.03), (0, 0.03)], (0, 0, 1.32), Z, lambda k, i: shade(IRON, -0.15), 12)
        P.turned([(0.075, 0), (0.09, 0.012), (0.09, 0.035), (0, 0.035)], (0, 0, 1.235), Z, GOLD, 8)
        P.rod((0, 0.03, 1.345), (0, 0.04, 1.515), 0.05, IRON, sides=8)
        P.rod((0, 0.034, 1.405), (0, 0.036, 1.43), 0.062, GOLD, sides=8)
        for a, c in ((2.4, PINK), (3.5, PURPLE), (3.05, PINK), (4.2, IRON), (1.8, IRON)):  # wires at the back
            d = V((math.sin(a), -math.cos(a), 0))
            P.hose([V((0, 0.03, 1.345)) + d * 0.13, V((0, 0.03, 1.405)) + d * 0.172, V((0, 0.03, 1.465)) + d * 0.15, V((0, 0.03, 1.52)) + d * 0.1], 0.012, c)
    # The upper tyre leans down towards the back, so the eyes look out from under it.
    P.joint("lid", (0, 0.17, 1.465), "head")
    axis = V((0.05, 0.17, 1)).normalized()
    T = V((0.0, 0.0, 1.597))
    with P.on("lid"):
        tyre(T, axis, 0.305, 0.128, 0.205)
        P.turned([(0, -0.03), (0.195, -0.03), (0.195, 0.022), (0, 0.022)], T, axis, lambda k, i: shade(IRON, -0.2), 12)
        P.turned([(0.1, 0.02), (0.1, 0.045), (0.085, 0.055), (0.055, 0.055), (0.05, 0.04), (0, 0.04)], T, axis, lambda k, i: DARK if k > 3 else BLACK, 8)
        for i in range(4):
            a = TAU * i / 4 + 0.6
            u, w = X, axis.cross(X).normalized()
            d = u * math.cos(a) + w * math.sin(a)
            P.hose([T + axis * 0.035 + d * 0.095, T + axis * 0.05 + d * 0.13, T + axis * 0.024 + d * 0.175], 0.012, PINK if i % 2 else PURPLE)
            P.bolt(T + axis * 0.055 + d * 0.07, axis, 0.01)
    for s, m in ((1, "L"), (-1, "R")):
        o = T + V((s * 0.3, 0.0, -0.016 * s))
        with P.on("lid"):
            P.turned([(0.034, -0.02), (0.038, 0.0), (0.038, 0.026), (0.03, 0.034), (0, 0.034)], o, X * s, IRON, 8, vary=0.12)
            P.rod(o + X * s * 0.03, o + X * s * 0.048, 0.022, GOLD, sides=7)
        P.joint(f"ant{m}", o + V((s * 0.012, 0, 0.03)), "lid")
        with P.on(f"ant{m}"):
            q = o + V((s * 0.012, 0, 0.026))
            tip = q + V((s * 0.012, 0.004, 0.118))
            P.rod(q, tip, 0.0115, GOLD, sides=5)
            with P.lit(0.3):
                P.rod(tip, tip + V((s * 0.004, 0, 0.044)), 0.0185, PINK, sides=6, cut=0.004)
    # Eyes: two big ones ahead, small ones tucked in at the sides. (x, y, z, size, looks to)
    EYES = [(-0.1, -0.19, 1.472, 0.086, -0.16), (0.085, -0.196, 1.456, 0.073, 0.14), (0.208, -0.128, 1.436, 0.056, 0.62), (0.246, -0.012, 1.458, 0.051, 1.15), (-0.226, -0.112, 1.432, 0.05, -0.66), (-0.246, 0.0, 1.482, 0.055, -1.1)]
    P.how["eyes"] = [round(e[4], 3) for e in EYES]
    for i, (x, y, z, r, a) in enumerate(EYES):
        c = V((x, y, z))
        P.joint(f"eye{i}", c, "head")
        d = V((math.sin(a), -math.cos(a), -0.02)).normalized()
        with P.on(f"eye{i}"):
            P.turned([(r * math.sin(t), -r * math.cos(t)) for t in (0.0, 0.45, 0.9, 1.395, 1.8, 2.2)], c, d, BLACK, 9, vary=0.1)
            P.lens(c + d * r * 0.68, d, r * 0.53, f"lens{i}", f"eye{i}", dome=0.5)
        with P.on("head"):  # its stalk
            b = V((x * 0.35, y * 0.3 + 0.02, z - 0.005))
            P.tube([c.lerp(b, 0.3), b], [r * 0.3, r * 0.24], GOLD if i % 2 else IRON, sides=5)
            P.hose([c.lerp(b, 0.25) + Z * r * 0.4, c.lerp(b, 0.6) + Z * r * 0.75, b + Z * 0.012], 0.009)
