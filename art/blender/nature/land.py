"""Mountains, hills and far-off shapes for the horizon. Life size: put them 100 m away or more."""

import math

from mathutils import noise

import kit
from kit import TAU, Piece, V, at, mix, shade

ROCK, DARK, SNOW, GREEN, SAND = "#66758c", "#46566e", "#f4f9ff", "#64854f", "#c98f62"
PIECES = []


def piece(name, tags, **more):
    def keep(make):
        PIECES.append((Piece(name, "horizon " + tags, far=True, **more), make))
        return make
    return keep


def massif(P, tops, wide, deep, snow=0.62, rock=ROCK, dark=DARK, green=GREEN, step=6.5, rough=0.34):
    """Broad mountains that run into each other. `tops`: x, y, radius, height. Snow lies above `snow` of the highest."""
    if kit.FAR:
        step *= 2.1
    seed, high, nx, ny = P.u(0, 99), max(t[3] for t in tops), int(wide / step), int(deep / step)
    spin = [P.u(0, TAU) for _ in tops]

    def height(x, y):
        z = 0
        for (cx, cy, r, h), s in zip(tops, spin):
            dx, dy = x - cx, (y - cy) * 1.15
            a, d = math.atan2(dy, dx), math.hypot(dx, dy) / r
            d /= 1 + 0.2 * math.cos(3 * a + s) + 0.1 * math.cos(5 * a + 2 * s)  # ribs that run down from the top
            t = max(0, 1 - d)
            z = max(z, h * (t * 0.8 + 0.2 * math.sin(t * math.pi / 2)))
        q = V((x / high * 2.1, y / high * 2.1, seed))
        folds = 1 - 2 * abs(noise.noise(q)) + 0.5 * (1 - 2 * abs(noise.noise(q * 2.3)))
        return z * (1 + rough * (folds - 0.75)) - 1.5

    pts = [[None] * (nx + 1) for _ in range(ny + 1)]
    for j in range(ny + 1):
        for i in range(nx + 1):
            x = (i / nx - 0.5) * wide + P.u(-0.32, 0.32) * step + (0.5 * step if j % 2 else 0)
            y = (j / ny - 0.5) * deep + P.u(-0.32, 0.32) * step
            pts[j][i] = V((x, y, max(-1.5, height(x, y))))

    def face(q):
        m, nrm = sum(q, V()) / 3, (q[1] - q[0]).cross(q[2] - q[0]).normalized()
        if max(p.z for p in q) <= -1.2:
            return
        t = m.z / high
        line = snow + 0.16 * noise.noise(m * (5 / high) + V((seed, 0, 0)))
        if t > line and nrm.z > 0.28:
            c = shade(SNOW, -0.1 * (1 - nrm.z))
        elif green and t < 0.2 + 0.16 * noise.noise(m * (4 / high)):
            c = mix(green, rock, 0.1 + 0.5 * t)
        else:
            c = mix(rock, dark, min(1, 1.3 * (1 - nrm.z)))
        P.poly(q, c, vary=0.09)
    for j in range(ny):
        for i in range(nx):
            a, b, c, d = pts[j][i], pts[j][i + 1], pts[j + 1][i + 1], pts[j + 1][i]
            for q in (([a, b, c], [a, c, d]) if j % 2 == 0 else ([a, b, d], [b, c, d])):
                face(q)


piece("peak1", "mountain snow", note="150 m wide, 48 m high")(lambda P: massif(P, [(-6, 0, 46, 48), (30, -5, 40, 33), (-42, 4, 34, 28)], 160, 96))
piece("peak2", "mountain snow", note="Steep, with a double top")(lambda P: massif(P, [(-9, 0, 34, 55), (12, 3, 32, 46), (36, -2, 28, 24)], 124, 84, snow=0.58, step=5.6))
piece("peak3", "mountain", note="Low and broad, hardly any snow")(lambda P: massif(P, [(-14, 0, 48, 30), (28, -4, 46, 26), (-54, 5, 34, 19)], 190, 104, snow=0.88, step=7.5))
piece("ridge1", "mountain snow", note="A chain, 240 m long")(lambda P: massif(P, [(-92, 2, 36, 26), (-56, -4, 42, 40), (-14, 3, 46, 50), (28, -3, 42, 38), (64, 4, 44, 45), (98, 0, 32, 24)], 262, 92, step=7.4))
piece("ridge2", "mountain dry", note="Bare and warm, 200 m long")(lambda P: massif(P, [(-78, 0, 36, 20), (-40, 4, 40, 32), (2, -3, 42, 28), (42, 3, 40, 36), (80, 0, 32, 20)], 220, 88, snow=9, rock="#b9825c", dark="#8a5646", green=None, step=7))


@piece("volcano1", "mountain ash landmark", note="Light in its mouth")
def _(P):
    n = 14 if not kit.FAR else 8
    rows = [(52, 0), (36, 12), (24, 27), (15, 43), (10.5, 52), (7, 47)]
    ring = [[V((math.cos(TAU * i / n) * r * (1 + (0.09 if i % 2 else -0.07)), math.sin(TAU * i / n) * r * (1 + (0.09 if i % 2 else -0.07)), z + (P.u(-1.5, 1.5) if z else 0))) for i in range(n)] for r, z in rows]
    for k, (a, b) in enumerate(zip(ring, ring[1:])):
        for i in range(n):
            j = (i + 1) % n
            hot = k in (1, 2, 3) and i % 5 == 1
            P.poly([a[i], a[j], b[j], b[i]], "#ff7a34" if k == 4 else (mix("#5a4a48", "#ff7a34", 0.55) if hot else shade("#5a4c4c", 0.05 * k - 0.08)), glow=0.9 if k == 4 else (0.4 if hot else 0))
    P.poly(ring[-1], "#ffb648", glow=1)


def mesa(P, x, y, r, h):
    n = 12 if not kit.FAR else 7
    wob = [1 + P.u(-0.16, 0.16) for _ in range(n)]
    prof = [(1.5, 0), (1.18, 0.22), (1.02, 0.3), (0.98, 0.62), (0.94, 0.66), (0.9, 1.0)]
    bands = ["#b9764e", "#c98f62", "#d9a878", "#b06a48", "#cf9466"]
    ring = [[V((x + math.cos(TAU * i / n) * r * k * wob[i], y + math.sin(TAU * i / n) * r * k * wob[i], h * z)) for i in range(n)] for k, z in prof]
    for q, (a, b) in enumerate(zip(ring, ring[1:])):
        for i in range(n):
            j = (i + 1) % n
            P.poly([a[i], a[j], b[j], b[i]], bands[q], vary=0.09)
    P.poly(ring[-1], "#c2a06a", vary=0.03)


piece("mesa1", "dry mountain")(lambda P: mesa(P, 0, 0, 20, 30))
piece("mesa2", "dry mountain")(lambda P: (mesa(P, 0, 0, 30, 24), mesa(P, 44, 8, 9, 30), mesa(P, -42, -4, 6, 19)))


def hill(P, x, y, w, d, h, color=GREEN):
    P.add(P.hull_bm((w / 2, d / 2, h), 44, 0.06, flat=0.0, merge=0.1), lambda m, q: shade(color, 0.1 * q.z - 0.06) if q.z > -0.5 else None, M=at(x, y, 0, turn=(0, 0, P.u(-0.15, 0.15))), vary=0.08, paint=0.95)


piece("hills1", "meadow forest", leaves="green", note="150 m wide")(lambda P: (hill(P, 0, 0, 90, 60, 17), hill(P, 48, 8, 70, 50, 12), hill(P, -46, -5, 74, 50, 10)))
piece("hills2", "meadow forest", leaves="green")(lambda P: (hill(P, 0, 0, 110, 50, 11), hill(P, 34, 10, 60, 44, 16)))


@piece("forestline1", "forest", leaves="needle", note="A wood seen from far off, 80 m long, one draw call")
def _(P):
    n = 46 if not kit.FAR else 16
    for i in range(n):
        x, y, h = -40 + 80 * (i + P.u(0, 1)) / n, P.u(-7, 7), P.u(5, 10)
        for z, r, t in ((0.1, 0.27, 0.62), (0.42, 0.18, 0.58)) if not kit.FAR else ((0.05, 0.3, 0.95),):
            q = 6 if not kit.FAR else 4
            s = P.u(0, 6)
            rim = [V((x + math.cos(s + TAU * k / q) * h * r, y + math.sin(s + TAU * k / q) * h * r, h * z)) for k in range(q)]
            for k in range(q):
                P.poly([rim[k], rim[(k + 1) % q], (x, y, h * (z + t))], shade("#4f7f4c", 0.1 * z), paint=0.85 + 0.2 * z, vary=0.12)


@piece("skyline1", "ruin landmark", leaves="green", note="Towers nobody lives in any more, 130 m long")
def _(P):
    for x, y, w, d, h, lean in [(-52, 4, 13, 11, 34, 0.03), (-35, -5, 9, 10, 52, -0.05), (-14, 3, 15, 12, 26, 0), (4, -3, 10, 10, 61, 0.04), (23, 5, 12, 11, 40, 0), (39, -4, 9, 9, 47, 0.1), (57, 2, 16, 12, 22, 0)]:
        M = at(x, y, -1, turn=(0, lean, P.u(-0.2, 0.2)))
        col = shade(mix("#8f979c", "#a59f92", P.u()), P.u(-0.08, 0.05))
        s = P.r.choice((-1, 1))
        P.broken((w, d, h), lambda m, n, c=col, h=h: GREEN if n.z > 0.45 else (mix(c, GREEN, 0.6) if m.z < h * 0.24 + 4 * math.sin(m.x * 0.7) else c), M=M, cuts=[((0, 0, h * 0.86), (0.16 * s, 0.1, 0.98)), ((w * 0.22 * s, 0, h * 0.72), (0.86 * s, 0.1, 0.5))], chips=3, bevel=0, inside=shade(col, -0.2))
        for q in range(1, int(h * 0.62 / 4) if not kit.FAR else 0):  # rows of empty windows
            for side in (-1, 1):
                for c in (-0.3, 0, 0.3):
                    if P.u() < 0.8:
                        P.box((w * 0.2, 0.3, 1.9), "#626d78", M=M @ at(c * w, side * (d / 2 - 0.08), q * 4 + 1), vary=0.16)
    hill(P, 0, 0, 150, 40, 5)
