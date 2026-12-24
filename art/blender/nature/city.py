"""A large city, long empty: frames of tall buildings with torn corners, brick rows, halls and the things of a street.
Green grows on all of it. Floors are 3.2 m high. Footprints fit the lots of core/trip/city.js, and data/city.json says what
blocks the way."""

import math

import kit
from kit import TAU, Piece, V, at, mix, shade
from ruins import CONCRETE, IRON, MOSS, PALE, RUST, rods, rubble

BRICK, SAND, TEAL, ROSE, DARK, GLASS = "#b3674a", "#cdb78e", "#7ba396", "#c98f7c", "#4c5157", "#9cc4cc"
UP = 3.2  # one floor
PIECES = []


def piece(name, tags, **more):
    def keep(make):
        PIECES.append((Piece(name, "city ruin " + tags, leaves="green", leafy=True, **{"wind": 0.06, "far": True, **more}), make))
        return make
    return keep


def panel(P, w, t, h, color, M, low=False, vary=0.05):
    """A stretch of wall between two pillars: only the sides one can see. `low` closes it from below, for what hangs."""
    a, b, q = w / 2, t / 2, P.r.random() - 0.5
    c = shade(color, q * vary)
    P.poly([(-a, -b, 0), (a, -b, 0), (a, -b, h), (-a, -b, h)], c, M=M, vary=0)
    P.poly([(a, b, 0), (-a, b, 0), (-a, b, h), (a, b, h)], c, M=M, vary=0)
    P.poly([(-a, b, 0), (a, b, 0), (a, -b, 0), (-a, -b, 0)] if low else [(-a, -b, h), (a, -b, h), (a, b, h), (-a, b, h)], shade(c, -0.2 if low else 0.05), M=M, vary=0)


def green(color, level=0.8, much=0.0):
    """Moss lies on whatever faces up."""
    return lambda m, n: MOSS if n.z > level and math.sin(m.x * 1.7 + m.y * 1.3) + 0.6 * math.sin(m.x * 0.7 - m.y * 1.9) > -much else color


def frame(P, nx, ny, left, color, trim, bx=4.0, by=4.0, open_=0.34, base=0.8, panes=0.0, lean=(0, 0)):
    """A building as a frame. `left(i, j)`: how many floors of a bay still stand. Outer bays have walls, sills or nothing."""
    X, Y = lambda i: (i - nx / 2) * bx, lambda j: (j - ny / 2) * by
    top = max(left(i, j) for i in range(nx) for j in range(ny))
    has = lambda i, j, k: 0 <= i < nx and 0 <= j < ny and left(i, j) > k
    with P.moved(turn=(lean[0], lean[1], 0)):
        for k in range(1, top + 1):  # the floors, one block for each run of bays
            for j in range(ny):
                i = 0
                while i < nx:
                    if not has(i, j, k - 1):
                        i += 1
                        continue
                    a = i
                    while i < nx and has(i, j, k - 1):
                        i += 1
                    torn = i < nx or a > 0
                    w = (i - a) * bx + 0.3
                    P.broken((w, by + 0.3, 0.34), green(trim, 0.8, 0.3 if not has(a, j, k) else -9), M=at((X(a) + X(i)) / 2, (Y(j) + Y(j + 1)) / 2, k * UP - 0.34), chips=3 if torn else 0, bevel=0)
                    if torn and not kit.FAR:
                        e = X(i) if i < nx else X(a)
                        rods(P, [((e, Y(j) + by * q, k * UP - 0.17), (1 if i < nx else -1, P.u(-0.3, 0.3), P.u(-0.6, 0.2)), P.u(0.5, 1.2)) for q in (0.25, 0.7)])
        for i in range(nx + 1):  # the pillars
            for j in range(ny + 1):
                near = [left(a, b) for a in (i - 1, i) for b in (j - 1, j) if 0 <= a < nx and 0 <= b < ny]
                h, rim = max(near), i in (0, nx) or j in (0, ny)
                if h <= 0 or (kit.FAR and not rim):
                    continue
                stub = P.u(0.3, 1.5) if min(near) < h else 0.0
                P.box((0.55, 0.55, h * UP + stub), color, M=at(X(i), Y(j), 0), vary=0.05) if rim or h < 7 else None
        for k in range(top):  # what is left of the walls
            for i in range(nx):
                for j in range(ny):
                    if not has(i, j, k):
                        continue
                    for side, (di, dj) in enumerate(((0, -1), (1, 0), (0, 1), (-1, 0))):
                        if 0 <= i + di < nx and 0 <= j + dj < ny:
                            continue
                        along = bx if dj else by
                        x, y = (X(i) + X(i + 1)) / 2 + di * bx / 2, (Y(j) + Y(j + 1)) / 2 + dj * by / 2
                        M, q = at(x, y, k * UP, turn=(0, 0, 0 if dj else math.pi / 2)), P.r.random()
                        if k == 0 and P.r.random() < base:
                            q = 0
                        if kit.FAR or k > 4:  # from far away, or high up, a wall is one facet
                            z, c = (UP - 0.3, -0.04) if q < 0.2 else (1.0, 0) if q < 1 - open_ else (0, 0)
                            out = -1 if (dj < 0 or di > 0) else 1
                            if z:
                                w, face = along / 2, [(-1, 0), (1, 0), (1, z), (-1, z)]
                                P.poly([(a * w, 0.13 * out, b) for a, b in (face if out < 0 else face[::-1])], shade(color, c), M=M)
                            continue
                        if q < 0.2:
                            panel(P, along - 0.5, 0.26, UP - 0.34, shade(color, P.u(-0.1, 0.04)), M)
                            if not kit.FAR:  # a window that was bricked up, or is only dark
                                panel(P, along * 0.42, 0.34, 1.3, shade(DARK, 0.05), M @ at(0, 0, 0.95))
                        elif q < 1 - open_:
                            panel(P, along - 0.5, 0.24, 1.0, shade(color, P.u(-0.08, 0.06)), M)
                            panel(P, along - 0.5, 0.24, 0.42, shade(color, -0.1), M @ at(0, 0, UP - 0.76), low=True)
                            if P.r.random() < 0.6:
                                P.box((0.2, 0.2, 1.6), trim, M=M @ at(0, 0, 0.9), vary=0.04)
                            if P.r.random() < panes and not kit.FAR:
                                P.poly([(-along * 0.42, 0, 1.0), (-0.1, 0, 1.0), (-0.1, 0, 2.4), (-along * 0.42, 0, 1.9)], GLASS, M=M)
        # The dark inside, so that one does not look right through.
        inner = [(i, j) for i in range(nx) for j in range(ny) if min((left(a, b) if 0 <= a < nx and 0 <= b < ny else 0) for a, b in ((i, j), (i + 1, j), (i - 1, j), (i, j + 1), (i, j - 1))) > 0 or nx * ny < 5]
        for i, j in inner or [(nx // 2, ny // 2)]:
            P.box((bx * 0.86, by * 0.86, max(1, left(i, j) - 0.3) * UP), DARK, M=at((X(i) + X(i + 1)) / 2, (Y(j) + Y(j + 1)) / 2, 0), vary=0.04)


def grown(P, spots):
    """Bushes and small trees up there: (x, y, z, size)."""
    for x, y, z, s in spots:
        if s > 0.8:
            P.tube([(x, y, z - 0.1), (x + P.u(-0.2, 0.2), y, z + s * 0.9)], [0.1 * s, 0.05 * s], "#6e5440", sides=5)
            P.leaves_blob((x, y, z + s * 1.5), (s, s * 0.95, s * 0.85), "#6c9a4a", n=22, bend=0.5)
        else:
            P.leaves_blob((x, y, z + s * 0.3), (s, s * 0.9, s * 0.6), "#7ba552", n=16, bend=0.4)


def hang(P, n, spots, long=(1.5, 4)):
    for i in range(n if not kit.FAR else n // 4):
        x0, y0, x1, y1, z = P.r.choice(spots)
        t = P.r.random()
        first = len(P.faces)
        P.vine((x0 + (x1 - x0) * t, y0 + (y1 - y0) * t, z), P.u(*long), leaf=0.46, sway=0.5)
        P.faces[first:] = [(*f[:5], 0) for f in P.faces[first:]]  # leaves this large are lit like walls, or they shine at night


@piece("block1", "building", note="12 x 12 m, a corner has come down")
def _(P):
    frame(P, 3, 3, lambda i, j: max(1, 5 - max(0, i + (2 - j) - 1) * 2 + (1 if i == 0 and j == 2 else 0)), CONCRETE, PALE)
    rubble(P, 12, 4.6, -4.6, 6, 6, size=0.8)
    grown(P, [(4, -4, UP, 0.7), (0.5, -4.2, UP * 3, 0.6), (4, 4, UP * 3, 1.2), (-4, 4, UP * 5, 1.0), (-4.4, -3.6, UP * 3, 0.5)])
    P.ivy(79, ((-6.3, -6.3, 0), (6.3, 6.3, 7)), size=0.5)
    hang(P, 14, [(-6.2, -6.2, 0, -6.2, UP * 3), (6.2, 0, 6.2, 6, UP * 3), (-6.2, 0, -6.2, 6, UP * 4), (-2, 6.2, 2, 6.2, UP * 4)])


@piece("block2", "building", note="12 x 12 m of red brick")
def _(P):
    frame(P, 3, 3, lambda i, j: (3, 4, 4)[j] if i != 1 else (1, 3, 4)[j], BRICK, SAND, open_=0.2)
    for i in range(3):  # shop signs, unreadable
        P.box((3.2, 0.5, 0.7), (TEAL, ROSE, SAND)[i], M=at(-4 + i * 4, -6.3, 2.75), vary=0.1)
    rubble(P, 9, 0, -4, 3.6, 4, size=0.7)
    grown(P, [(0, -4, UP, 0.7), (4.2, 3.8, UP * 4, 1.1), (-4.2, 0, UP * 4, 0.6)])
    P.ivy(85, ((-6.3, -6.3, 0), (6.3, 6.3, 8)), size=0.5)
    hang(P, 12, [(-6.2, -4, -6.2, 6, UP * 4), (2, -6.2, 6, -6.2, UP * 3), (-6, -6.2, -2, -6.2, UP * 3), (-6, 6.2, 6, 6.2, UP * 4)])


@piece("block3", "building tall", note="12 x 8 m and seven floors")
def _(P):
    frame(P, 3, 2, lambda i, j: 7 - (2 - i) * (2 - j), shade(PALE, 0.05), TEAL, open_=0.3, panes=0.35)
    rubble(P, 8, -5, -4.4, 4, 3, size=0.7)
    P.tube([(4.6, 2.4, UP * 7), (4.7, 2.5, UP * 7 + 3.4)], [0.09, 0.05], IRON, sides=4)
    grown(P, [(-4, -2, UP * 3, 1.0), (0, -2, UP * 5, 0.6), (4, 1.5, UP * 7, 0.7), (-4, 2, UP * 5, 0.6)])
    P.ivy(72, ((-6.3, -4.3, 0), (6.3, 4.3, 9)), size=0.5)
    hang(P, 16, [(-6.2, -4.2, -2, -4.2, UP * 3), (-6.2, 0, -6.2, 4, UP * 5), (2, -4.2, 6, -4.2, UP * 6), (-2, -4.2, 2, -4.2, UP * 5)])


@piece("block4", "building", note="12 x 12 m, two floors and a garden on top")
def _(P):
    frame(P, 3, 3, lambda i, j: 2 if (i, j) != (2, 0) else 1, SAND, CONCRETE, open_=0.25, panes=0.3)
    P.box((12.7, 0.3, 0.7), SAND, M=at(0, 6, UP * 2))
    P.box((0.3, 12.7, 0.7), SAND, M=at(-6, 0, UP * 2))
    P.tube([(-3, 3.4, UP * 2), (-3, 3.4, UP * 2 + 2.6)], [1.3, 1.3], RUST, sides=9)  # an old tank
    P.tube([(-3, 3.4, UP * 2 + 2.6), (-3, 3.4, UP * 2 + 3.3)], [1.45, 0.1], shade(RUST, -0.15), sides=9)
    grown(P, [(3.5, 3.2, UP * 2, 1.5), (0.6, 0.6, UP * 2, 0.7), (-4, -3, UP * 2, 1.1), (4, -4, UP, 0.7), (1.8, 4.6, UP * 2, 0.6)])
    P.ivy(99, ((-6.3, -6.3, 0), (6.3, 6.3, 6.4)), size=0.5)
    hang(P, 18, [(-6.2, -6.2, 2, -6.2, UP * 2), (6.2, -2, 6.2, 6, UP * 2), (-6.3, -6, -6.3, 6, UP * 2 + 0.6)])


@piece("highrise1", "building tall landmark", wind=0.05, note="16 x 16 m, 45 m high, and it leans")
def _(P):
    frame(P, 4, 4, lambda i, j: 14 - (i + j) - (3 if i + j > 4 else 0) + (j == 0 and i < 2), CONCRETE, PALE, open_=0.3, panes=0.25, lean=(0.012, 0.045))
    rubble(P, 16, 7.4, 6.4, 6, 8, size=1.0)
    grown(P, [(6, 6, 9.4, 1.4), (2, 6, UP * 7, 1.0), (-2, 2, UP * 11, 0.9), (6, -2, UP * 10, 0.7)])
    P.ivy(72, ((-8.4, -8.4, 0), (8.4, 8.4, 10)), size=0.71)
    hang(P, 26, [(4, 8.2, 8, 8.2, UP * 3), (8.4, 0, 8.4, 8, UP * 6), (0, 8.3, 4, 8.3, UP * 7), (-8, -8.2, 8, -8.2, UP * 8), (-8.2, -8, -8.2, 8, UP * 6)], (2, 6))


@piece("highrise2", "building tall landmark", wind=0.05, note="12 x 12 m and 34 m high, with a mast")
def _(P):
    frame(P, 3, 3, lambda i, j: 11 - (3 if (i, j) in ((0, 0), (1, 0)) else 0) - (2 if (i, j) == (0, 1) else 0), TEAL, PALE, open_=0.24, panes=0.5)
    for z, r in ((UP * 11, 0.5), (UP * 11 + 3, 0.32), (UP * 11 + 6, 0.18)):
        P.tube([(3, 3, z), (3.1, 3, z + 3)], [r, r * 0.7], RUST, sides=5)
    rubble(P, 10, -5.4, -5.6, 5, 4, size=0.9)
    grown(P, [(-4, -4, UP * 8, 1.1), (0.5, -4, UP * 8, 0.6), (-4, 0, UP * 9, 0.7), (0, 3.6, UP * 11, 0.6)])
    P.ivy(85, ((-6.4, -6.4, 0), (6.4, 6.4, 12)), size=0.59)
    hang(P, 20, [(-6.2, -6.2, 2, -6.2, UP * 8), (-6.2, -6, -6.2, 0, UP * 7), (6.2, -6, 6.2, 6, UP * 6), (-6, 6.2, 6, 6.2, UP * 5)], (2, 6))


def walls(P, w, d, color, trim, gaps, tall):
    """Outer walls without a roof, which would hide whoever is inside. `gaps`: which two-metre strips of each side are open."""
    for k, (x0, y0, x1, y1) in enumerate(((-w, -d, w, -d), (w, -d, w, d), (w, d, -w, d), (-w, d, -w, -d))):
        a, b = V((x0, y0, 0)) / 2, V((x1, y1, 0)) / 2
        n = round((b - a).length / 2)
        way = (b - a).normalized()
        for i in range(n):
            mid, hole = a + way * (2 * i + 1), any(abs(i - g) < 0.6 for g in gaps.get(k, ()))
            h = tall * (0.72 + 0.28 * math.sin(i * 1.9 + k * 2.3)) * P.u(0.85, 1.1)
            M = at(mid.x, mid.y, 0, turn=(0, 0, math.atan2(way.y, way.x)))
            if hole:
                if h > 3.2:
                    P.broken((2.06, 0.42, h - 2.6), green(color, 0.8, 0.4), M=M @ at(0, 0, 2.6), chips=3, bevel=0)
                continue
            window = i % 2 == 1 and h > 2.6
            if window:
                P.box((2.04, 0.42, 1.0), color, M=M, vary=0.06)
                P.box((0.5, 0.42, 1.3), color, M=M @ at(-0.77, 0, 1.0))
                P.box((0.5, 0.42, 1.3), color, M=M @ at(0.77, 0, 1.0))
                P.broken((2.04, 0.42, max(0.3, h - 2.3)), green(color, 0.8, 0.4), M=M @ at(0, 0, 2.3), chips=3, bevel=0)
                P.box((1.3, 0.6, 0.14), trim, M=M @ at(0, 0, 0.98))
            else:
                P.broken((2.06, 0.42, h), green(color, 0.8, 0.4), M=M, chips=4, bevel=0)
        P.box((0.7, 0.7, tall * P.u(0.95, 1.25)), trim, M=at(a.x, a.y, 0), vary=0.06)
    P.box((w - 0.3, d - 0.3, 0.06), shade(PALE, -0.12), M=at(0, 0, 0), vary=0.02)  # the floor, in worn tiles
    for _ in range(26 if not kit.FAR else 0):
        x, y = round(P.u(-w, w) * 0.44), round(P.u(-d, d) * 0.44)
        P.box((0.94, 0.94, 0.03), shade(trim, P.u(-0.25, 0.05)), M=at(x, y, 0.06))


@piece("shell1", "building open", note="12 x 12 m without a roof. One can walk in at the front and out at the back")
def _(P):
    walls(P, 12, 12, BRICK, SAND, {0: (2.5,), 2: (2.5,), 3: (3.5,)}, 4.2)
    rubble(P, 9, 4, 4, 3, 3, size=0.55)
    P.broken((2.6, 1.6, 0.3), PALE, M=at(-3.4, -3.2, 0.1, turn=(0.1, 0.25, 0.5)), chips=5)
    grown(P, [(-4.3, 4.2, 0, 1.5), (4.6, -4.4, 0, 0.6)])
    for i in range(9):
        P.tuft(P.u(-5, 5), P.u(-5, 5), 6, 0.42, "#86ad50", 0.09, 0.14)
    P.ivy(112, ((-6.3, -6.3, 0), (6.3, 6.3, 4.2)), size=0.47)


@piece("shell2", "building open", note="12 x 8 m: a row of shops, open at the front")
def _(P):
    walls(P, 12, 8, ROSE, PALE, {0: (0.5, 2.5, 4.5), 1: (2,)}, 3.9)
    for i, c in enumerate((TEAL, SAND, BRICK)):  # torn awnings
        P.poly([(-5.6 + i * 4, -4.2, 2.9), (-2.4 + i * 4, -4.2, 2.9), (-2.5 + i * 4, -5.7, 2.35 - 0.3 * (i == 1)), (-5.5 + i * 4, -5.5, 2.4)], c, bend=0.1)
        P.poly([(-5.5 + i * 4, -5.5, 2.38), (-2.5 + i * 4, -5.7, 2.33 - 0.3 * (i == 1)), (-2.4 + i * 4, -4.2, 2.88), (-5.6 + i * 4, -4.2, 2.88)], shade(c, -0.3), bend=0.1)
        P.box((2.4, 0.8, 1.0), shade(c, -0.15), M=at(-4 + i * 4, 2.2, 0), vary=0.1)
    rubble(P, 8, -3, 0, 5, 3, size=0.45)
    grown(P, [(4.6, 2.8, 0, 1.3)])
    for i in range(7):
        P.tuft(P.u(-5, 5), P.u(-3, 3), 6, 0.4, "#86ad50", 0.09, 0.14)
    P.ivy(92, ((-6.3, -4.3, 0), (6.3, 4.3, 4)), size=0.47)


def rowhouse(P, color, roof, floors=2, torn=1):
    w, d, h = 8.0, 9.0, floors * 2.9
    P.box((w, d, h), color, vary=0.03)
    P.box((w + 0.3, d + 0.3, 0.5), PALE)
    for k in range(floors):
        for x in (-2.4, 0, 2.4):
            for s in (-1, 1):
                if k == 0 and x == 0 and s == -1:
                    P.box((1.4, 0.24, 2.3), shade(TEAL, -0.35), M=at(x, s * d / 2, 0.4))
                    P.box((2.0, 1.0, 0.4), PALE, M=at(x, s * (d / 2 + 0.4), 0))
                    continue
                P.box((1.3, 0.2, 1.5), DARK, M=at(x, s * d / 2, k * 2.9 + 0.95), vary=0.02)
                P.box((1.6, 0.36, 0.16), PALE, M=at(x, s * d / 2, k * 2.9 + 0.8))
    ridge = h + 2.7  # the roof: whole at the back, bare beams where it is torn
    for s in (-1, 1):
        q = [(-w / 2 - 0.3, s * (d / 2 + 0.4), h - 0.1), (w / 2 + 0.3, s * (d / 2 + 0.4), h - 0.1), (w / 2 + 0.3, 0, ridge), (-w / 2 - 0.3, 0, ridge)]
        if s == -1 and torn:
            q = [(-w / 2 - 0.3, -d / 2 - 0.4, h - 0.1), (-0.6, -d / 2 - 0.4, h - 0.1), (0.8, 0, ridge), (-w / 2 - 0.3, 0, ridge)]
            for i in range(4):
                P.tube([(1.0 + i, -d / 2, h - 0.1), (1.0 + i, 0, ridge - 0.1)], [0.1, 0.1], "#6b4e39", sides=4)
        for o, k in ((0, 1), (-0.14, -1)):
            r = [(x, y, z + o) for x, y, z in q]
            P.poly(r if (s == -1) == (k == 1) else r[::-1], roof if k == 1 else shade(roof, -0.4))
    for x in (-w / 2, w / 2):
        t = [(x, -d / 2, h), (x, d / 2, h), (x, 0, ridge - 0.1)]
        P.poly(t if x > 0 else t[::-1], color)
        P.poly(t[::-1] if x > 0 else t, shade(color, -0.4))
    P.box((0.9, 0.9, 2.4), shade(BRICK, -0.15), M=at(-2.4, 1.4, ridge - 1.5))
    grown(P, [(2.6, -2.4, h, 0.9)] if torn else [(1.2, 0.8, ridge - 0.4, 0.5)])
    P.ivy(99, ((-4.3, -4.8, 0), (4.3, 4.8, h + 1)), size=0.45)
    rubble(P, 5, 3.4, -5.0, 2.4, 1.2, size=0.45)


piece("rowhouse1", "building house", note="8 x 9 m, brick, the roof half gone")(lambda P: rowhouse(P, BRICK, "#7a5a58", 2, 1))
piece("rowhouse2", "building house", note="8 x 9 m, three floors")(lambda P: rowhouse(P, SAND, "#8a5148", 3, 0))
piece("rowhouse3", "building house", note="8 x 9 m, plaster")(lambda P: rowhouse(P, TEAL, "#6c5660", 2, 0))


@piece("hall1", "building open landmark", note="A hall of iron arches, 13 x 22 m. One walks through it")
def _(P):
    n, w, tall = 7, 13.0, 8.4
    arc = lambda t, k=1.0: (-math.cos(math.pi * t) * w / 2 * k, 3.4 + math.sin(math.pi * t) * (tall - 3.4) * k)
    for i in range(n):
        y = -11 + i * 22 / (n - 1)
        for x in (-w / 2, w / 2):
            P.box((0.6, 0.6, 3.5), CONCRETE, M=at(x, y, 0), vary=0.05)
        steps = 10 if not kit.FAR else 6
        gone = i == 4
        line = [V((arc(t / steps)[0], y, arc(t / steps)[1])) for t in range(steps + 1)]
        P.tube(line[:4 if not kit.FAR else 2] if gone else line, [0.2, 0.2], shade(TEAL, -0.3), sides=4)
        if gone:
            P.tube(line[-4:] if not kit.FAR else line[-2:], [0.2, 0.2], shade(TEAL, -0.3), sides=4)
    for i in range(n - 1):  # glass that is left
        y0, y1 = -11 + i * 22 / (n - 1), -11 + (i + 1) * 22 / (n - 1)
        for s in range(6):
            a, b = arc(s / 6), arc((s + 1) / 6)
            if P.r.random() < (0.3 if i in (3, 4) else 0.66):
                q = [(a[0], y0, a[1]), (a[0], y1, a[1]), (b[0], y1, b[1]), (b[0], y0, b[1])]
                P.poly(q, mix(GLASS, "#7fa0a0", P.u(0, 0.6)))
                P.poly(q[::-1], shade(GLASS, -0.3))
        for x in (-w / 2, w / 2):
            if i not in (2, 3):
                P.box((0.3, 22 / (n - 1) - 0.6, P.u(1.0, 1.7)), BRICK, M=at(x, (y0 + y1) / 2, 0), vary=0.08)
    for x in (-3, 3):  # benches and beds down the middle
        for y in (-6, 2, 8):
            P.box((1.6, 3.2, 0.6), PALE, M=at(x, y, 0))
            grown(P, [(x, y + 0.6, 0.5, 0.6), (x, y - 0.8, 0.5, 0.55)])
    P.ivy(99, ((-6.9, -11.3, 0), (6.9, 11.3, 6)), size=0.5)
    hang(P, 18, [(-4, -11, 4, -11, 7.6), (-5, 0, 5, 0, 7.2), (-5, 11, 5, 11, 7.2)], (1.2, 3.4))


@piece("clocktower1", "building tall landmark", note="20 m. The clock stopped")
def _(P):
    P.box((6.2, 6.2, 1.2), CONCRETE, vary=0.05)
    P.broken((4.8, 4.8, 13.6), green(SAND, 0.8), M=at(0, 0, 1.0), chips=3)
    for x in (-1, 1):
        for y in (-1, 1):
            P.box((0.8, 0.8, 14.8), PALE, M=at(x * 2.3, y * 2.3, 0.6), vary=0.05)
    for z in (5, 9.4):
        P.box((5.5, 5.5, 0.4), PALE, M=at(0, 0, z))
    for a in range(4):
        with P.moved(turn=(0, 0, a * math.pi / 2)):
            disc = [(math.cos(TAU * i / 12) * 1.5, -2.62, 12.2 + math.sin(TAU * i / 12) * 1.5) for i in range(12)]
            P.poly(disc, "#efe6cf", glow=0.12, vary=0.01)
            for ang, L, wd in ((1.1, 1.2, 0.09), (2.5, 0.8, 0.12)):
                d = V((math.cos(ang), 0, math.sin(ang)))
                e = V((-d.z, 0, d.x)) * wd
                o = V((0, -2.68, 12.2))
                P.poly([o - e, o + d * L - e * 0.4, o + d * L + e * 0.4, o + e][::-1], DARK, vary=0)
            P.box((1.1, 0.3, 2.2), DARK, M=at(0, -2.4, 6.2))
            P.box((1.5, 0.3, 2.6), DARK, M=at(0, -2.45, 0.9))
    top = [(-3, -3, 15.4), (3, -3, 15.4), (3, 3, 15.4), (-3, 3, 15.4)]
    P.box((6, 6, 0.4), PALE, M=at(0, 0, 15.0))
    for i in range(4):
        P.poly([top[i], top[(i + 1) % 4], (0.2, 0, 20)], shade(TEAL, -0.18 + 0.06 * i))
    P.ivy(112, ((-2.8, -2.8, 0), (2.8, 2.8, 10)), size=0.47)
    hang(P, 8, [(-2.8, -2.9, 2.8, -2.9, 9.4), (2.9, -2.8, 2.9, 2.8, 15)], (1.2, 3))


@piece("heap1", "rubble", note="A building that came down: 11 x 10 m, 3 m high")
def _(P):
    P.rock((5.2, 4.6, 2.4), shade(CONCRETE, -0.14), n=30, rough=0.24, moss=MOSS, moss_at=0.7, sink=0.7)
    for i in range(9 if not kit.FAR else 5):
        a, d = i * 2.4, P.u(1.4, 4.6)
        P.broken((P.u(2, 3.8), P.u(1.4, 2.6), 0.34), green(P.r.choice((PALE, CONCRETE, BRICK, SAND)), 0.6), M=at(math.cos(a) * d, math.sin(a) * d * 0.85, max(0.05, 2.3 - d * 0.52), turn=(P.u(-0.5, 0.5), P.u(-0.5, 0.5), P.u(0, 6))), chips=5, bevel=0)
    rubble(P, 16, 0, 0, 10.4, 9.4, size=0.8)
    rods(P, [((P.u(-2, 2), P.u(-2, 2), 1.6), (P.u(-0.6, 0.6), P.u(-0.6, 0.6), 1), P.u(0.9, 2)) for _ in range(6)])
    grown(P, [(0.4, 0.8, 2.2, 1.2), (-3, -1.6, 0.9, 0.6), (3.2, 1.8, 0.8, 0.5)])


@piece("heap2", "rubble", note="A low heap with a wall left standing")
def _(P):
    P.broken((8, 0.5, 5.4), green(BRICK, 0.8, 0.4), M=at(0, 2.6, 0), cuts=[((1.2, 0, 3.4), (0.55, 0, 0.8)), ((-3, 0, 4), (-0.7, 0, 0.7))], chips=5)
    for x in (-2.4, 0.2):
        P.box((1.2, 0.6, 1.5), DARK, M=at(x, 2.6, 1.2))
    P.rock((4.0, 2.6, 1.0), shade(CONCRETE, -0.12), n=22, rough=0.26, moss=MOSS, moss_at=0.6, sink=0.6)
    rubble(P, 16, 0, -0.2, 8, 5, color=BRICK, size=0.6)
    grown(P, [(2.6, 0.4, 0.4, 0.8), (-2.8, -0.6, 0.4, 0.5)])
    P.ivy(59, ((-4.2, 2, 0), (4.2, 3, 5)), size=0.45)


@piece("bus1", "metal street", note="Its last stop")
def _(P):
    body = "#d9a441"
    P.box((8.6, 2.5, 2.3), body, M=at(0, 0, 0.5, turn=(0.03, 0, 0)), bevel=0.14, vary=0.05)
    P.box((8.7, 2.56, 0.9), DARK, M=at(0, 0, 1.6, turn=(0.03, 0, 0)), vary=0.03)
    for i in range(7):
        P.box((0.18, 2.62, 1.0), body, M=at(-4.0 + i * 1.33, 0, 1.55, turn=(0.03, 0, 0)))
    P.box((8.4, 2.3, 0.2), green(PALE, 0.7, 0.5), M=at(0, 0, 2.78, turn=(0.03, 0, 0)))
    for x in (-2.8, 2.6):
        for y in (-1.2, 1.2):
            P.tube([(x, y - 0.18, 0.5), (x, y + 0.18, 0.5)], [0.5, 0.5], "#33363a", sides=9)
    grown(P, [(1.6, 0, 2.9, 0.6), (-2.6, 0.2, 2.9, 0.5)])
    P.ivy(59, ((-4.4, -1.4, 0), (4.4, 1.4, 3)), size=0.35)


@piece("billboard1", "metal street", note="Bleached by the sun")
def _(P):
    for x in (-2, 2):
        P.tube([(x, 0, 0), (x, 0, 5.4)], [0.16, 0.13], IRON, sides=5)
    P.box((6, 0.2, 2.8), PALE, M=at(0, 0, 3.0, turn=(0, 0.04, 0)), vary=0.04)
    for x, z, w, h, c in ((-1.6, 3.3, 2, 1.7, ROSE), (0.9, 3.9, 2.6, 0.5, TEAL), (0.7, 3.3, 2.2, 0.35, SAND)):
        P.box((w, 0.26, h), c, M=at(x, 0, z), vary=0.12)
    P.ivy(46, ((-3, -0.2, 0), (3, 0.2, 5.5)), size=0.38)


@piece("planter1", "street", far=False, note="A flower bed that won")
def _(P):
    P.broken((3.2, 1.4, 0.7), green(PALE, 0.8), chips=4)
    grown(P, [(-0.9, 0, 0.6, 0.6), (0.1, 0.1, 0.6, 0.7), (1.0, -0.1, 0.6, 0.55)])


@piece("trafficlight1", "metal street", far=False)
def _(P):
    P.tube([(0, 0, 0), (0, 0, 3.6), (0.2, 0, 4.1), (1.6, 0, 4.2)], [0.1, 0.09, 0.08, 0.07], IRON, sides=5)
    P.box((0.42, 0.36, 1.1), DARK, M=at(1.6, 0, 3.1))
    for z, c in ((3.95, "#8a3a30"), (3.6, "#8f7a35"), (3.28, "#4a7a55")):
        P.box((0.24, 0.1, 0.24), c, M=at(1.6, -0.2, z - 0.12))
    P.vine((0.9, 0, 4.15), 1.6, leaf=0.16)
