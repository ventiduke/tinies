"""Trees, dead wood and mushrooms as tall as trees."""

import math

import kit
from kit import TAU, Piece, V, at, bend_line, mix, shade

BARK, GREY, RED = "#7a5237", "#6e6257", "#8a4f33"
PIECES = []


def piece(name, tags, **more):
    def keep(make):
        PIECES.append((Piece(name, tags, **more), make))
        return make
    return keep


def trunk(P, points, r, bark, sides=7, flare=1.7, roots=5, bend=0.12, wonk=0.08):
    """A trunk with a wide foot and a few roots."""
    line = bend_line(points, 3)
    n = len(line) - 1
    radii = [r[0] + (r[1] - r[0]) * i / n for i in range(n + 1)]
    foot = line[0] + (line[1] - line[0]) * 0.28
    P.tube([line[0], foot] + line[1:], [radii[0] * flare, radii[0] * 1.1] + radii[1:], lambda m, t, i: shade(bark, -0.1 + 0.12 * ((i * 7 + int(t * 9)) % 3) / 2), sides=sides, bend=(0, bend), wonk=wonk)
    for i in range(0 if kit.FAR else roots):
        a = TAU * i / roots + P.u(-0.3, 0.3)
        d = V((math.cos(a), math.sin(a), 0))
        P.tube([line[0] + d * radii[0] * 0.7 + V((0, 0, radii[0] * 1.3)), line[0] + d * radii[0] * 1.9 + V((0, 0, radii[0] * 0.35)), line[0] + d * radii[0] * P.u(2.6, 3.6) + V((0, 0, -0.05))], [radii[0] * 0.42, radii[0] * 0.34, 0.02], bark, sides=5, caps=False)
    return line


def branch(P, a, b, r, bark, lift=0.2, sides=5, bend=(0.1, 0.3)):
    a, b = V(a), V(b)
    mid = a.lerp(b, 0.5) - V((0, 0, (b - a).length * lift))
    if not kit.FAR:
        P.tube(bend_line([a, mid, b], 2), [r, r * 0.45], bark, sides=sides, bend=bend, caps=False)


def broadleaf(P, h, spread, color, clusters=8, bark=BARK, r=0.3, blob=1.0, lean=0.15, n=30, crown=0.45, squash=0.72, dome=True):
    """A trunk that splits into branches, each carrying a cluster of leaves."""
    top = V((P.u(-lean, lean), P.u(-lean, lean), h * 0.62))
    trunk(P, [(0, 0, 0), (P.u(-lean, lean) * 0.6, P.u(-lean, lean) * 0.6, h * 0.3), top], (r, r * 0.55), bark)
    if dome:
        P.leaves_blob(top + V((0, 0, h * 0.2)), (blob * 1.3, blob * 1.25, blob * 1.0), color, n=int(n * 1.3), bend=0.45)
    for i in range(clusters):
        a = TAU * i / clusters + P.u(-0.25, 0.25)
        ring = i % 2
        d = spread * (P.u(0.72, 1.0) if ring else P.u(0.45, 0.7))
        end = V((math.cos(a) * d, math.sin(a) * d, h * (crown + (0.12 if ring else 0.3) + P.u(-0.05, 0.08))))
        branch(P, V((0, 0, 0)).lerp(top, P.u(0.6, 0.95)), end, r * 0.36, bark)
        s = blob * P.u(0.62, 0.95)
        P.leaves_blob(end + V((0, 0, s * 0.25)), (s, s * P.u(0.85, 1.1), s * squash), color, n=n, bend=0.7)


for i, (h, w, k, b) in enumerate([(5.6, 2.3, 9, 1.25), (6.8, 2.7, 10, 1.35), (4.6, 2.0, 7, 1.15)], 1):
    piece(f"oak{i}", "forest meadow tree", leaves="green", wind=0.10, far=True)(lambda P, h=h, w=w, k=k, b=b: broadleaf(P, h, w, "#6c9a4a", clusters=k, blob=b, r=0.32))
for i, (h, w) in enumerate([(5.0, 1.9), (6.0, 2.2)], 1):
    piece(f"maple{i}", "forest autumn tree", leaves="autumn", wind=0.10, far=True)(lambda P, h=h, w=w: broadleaf(P, h, w, "#d9772f", clusters=11, blob=0.95, r=0.24, squash=0.85, n=24, crown=0.4))


@piece("blossom1", "meadow garden tree", leaves="blossom", wind=0.10, far=True)
def _(P, h=4.2):
    broadleaf(P, h, 1.6, "#f0a8c6", clusters=12, blob=0.8, r=0.2, bark="#6a4436", squash=0.9, n=26, crown=0.46)


@piece("blossom2", "meadow garden tree", leaves="blossom", wind=0.10, far=True)
def _(P):
    trunk(P, [(0, 0, 0), (0.35, 0.1, 1.0), (0.1, 0, 1.9), (0.75, 0.1, 2.9)], (0.22, 0.1), "#6a4436")
    for x, y, z, s in [(0.7, 0.1, 3.3, 1.0), (-0.5, 0.2, 2.6, 0.75), (1.5, -0.3, 2.8, 0.7), (0.2, -0.8, 2.9, 0.65), (0.4, 0.9, 2.8, 0.7), (-0.1, 0.1, 3.5, 0.7), (1.3, 0.6, 3.3, 0.6)]:
        branch(P, (0.2, 0, 2.1), (x, y, z - 0.2), 0.08, "#6a4436", lift=0.05)
        P.leaves_blob((x, y, z), (s, s * 0.95, s * 0.7), "#f0a8c6", n=26, bend=0.6)


def birch(P, h, lean):
    line = trunk(P, [(0, 0, 0), (lean * 0.4, 0, h * 0.4), (lean, 0.1, h * 0.92)], (0.15, 0.05), "#ece7dc", flare=1.35, roots=0, bend=0.35)
    if not kit.FAR:  # dark rings and scars
        for k in range(9):
            t = 0.06 + k * 0.085
            q = line[0].lerp(line[-1], t)
            q = min(line, key=lambda p: abs(p.z - h * t)) * 1.0
            r = 0.16 * (1 - t * 0.62)
            a = P.u(0, TAU)
            P.box((r * 1.2, 0.03, 0.045), "#3a3535", M=at(q.x + math.cos(a) * r * 0.9, q.y + math.sin(a) * r * 0.9, q.z, turn=(0, 0, a + math.pi / 2)))
    for i in range(9):
        t, a = 0.42 + i * 0.062, i * 2.4 + P.u(-0.3, 0.3)
        d, s = (1.25 - t) * h * 0.24 * P.u(0.8, 1.15), 0.42 + 0.36 * (1 - abs(t - 0.62))
        o = V((lean * t, 0.05, h * t))
        e = o + V((math.cos(a) * d, math.sin(a) * d, h * 0.09))
        branch(P, o, e, 0.035, "#d8d2c6", lift=0.0, sides=4, bend=(0.2, 0.5))
        P.leaves_blob(e, (s, s * 0.9, s * 0.85), "#8fb452", n=22, bend=0.8)
    P.leaves_blob((lean, 0.1, h * 0.95), (0.62, 0.6, 0.8), "#8fb452", n=26, bend=0.7)


piece("birch1", "forest meadow tree", leaves="light", wind=0.14, far=True)(lambda P: birch(P, 5.6, 0.25))
piece("birch2", "forest meadow tree", leaves="light", wind=0.14, far=True)(lambda P: birch(P, 6.8, -0.5))


def skirt(P, z, r, h, color, sides, spin, droop=0.22, bend=0.4, tilt=0.0):
    """One layer of a fir: a jagged cone with a dark hollow underside."""
    if kit.FAR:
        sides = 5
    tip = V((tilt, tilt * 0.5, z + h))
    rim, mid = [], []
    for i in range(sides * 2):
        a, out = TAU * i / (sides * 2) + spin, i % 2 == 0
        k = r * (P.u(0.96, 1.08) if out else P.u(0.8, 0.88))
        rim.append(V((math.cos(a) * k, math.sin(a) * k, z - (droop * r if out else droop * r * 0.45))))
        mid.append(V((math.cos(a) * k * 0.5, math.sin(a) * k * 0.5, z + h * 0.44)))
    b = lambda p: bend * (0.35 + 0.65 * min(1, V((p.x, p.y, 0)).length / r))
    n = len(rim)
    for i in range(n):
        j, t = (i + 1) % n, 0.08 if i % 2 else -0.04
        P.poly([mid[i], mid[j], tip], shade(color, 0.06 + t), bend=b, paint=0.98, vary=0.08)
        P.poly([rim[i], rim[j], mid[j], mid[i]], shade(color, t), bend=b, paint=0.86 + t, vary=0.1)
        P.poly([rim[j], rim[i], V((0, 0, z + h * 0.22))], shade(color, -0.5), bend=b, paint=0.42, vary=0.05)


def fir(P, h, w, layers, color="#4f8248", bare=0.14, sides=7):
    trunk(P, [(0, 0, 0), (0, 0, h * 0.5), (0, 0, h * 0.86)], (0.17 * h / 5, 0.04), "#6b4a30", roots=4, bend=0.2, sides=6)
    for k in range(layers):
        t = k / (layers - 1)
        z = h * (bare + (0.80 - bare) * t ** 0.93)
        skirt(P, z, w * (1 - t) ** 0.85 + 0.32, h * (0.30 - 0.10 * t), shade(color, -0.1 + 0.14 * t), max(5, sides - int(t * 2)), k * 1.7 + P.u(0, 0.5), bend=0.25 + 0.4 * t)


piece("pine1", "forest snow mountain tree", leaves="needle", wind=0.09, far=True)(lambda P: fir(P, 5.6, 1.45, 5))
piece("pine2", "forest snow mountain tree", leaves="needle", wind=0.09, far=True)(lambda P: fir(P, 7.6, 1.7, 7, sides=8))
piece("pine3", "forest snow mountain tree", leaves="needle", wind=0.09, far=True)(lambda P: fir(P, 3.4, 1.05, 4, bare=0.1))


def tallpine(P, h, lean):
    line = trunk(P, [(0, 0, 0), (lean * 0.3, 0, h * 0.45), (lean, 0, h * 0.9)], (0.24, 0.1), RED, flare=1.5, bend=0.2)
    for i in range(3 if not kit.FAR else 0):  # broken stubs
        a, t = i * 2.2 + 0.4, 0.34 + i * 0.09
        P.tube([(lean * t * 0.6, 0, h * t), (lean * t * 0.6 + math.cos(a) * 0.5, math.sin(a) * 0.5, h * t + 0.12)], [0.05, 0.02], shade(RED, -0.2), sides=4)
    for i, (d, t, s) in enumerate([(0, 1.0, 1.15), (1.3, 0.86, 0.95), (1.45, 0.78, 0.9), (1.1, 0.7, 0.75), (1.3, 0.92, 0.8), (0.9, 0.62, 0.6)]):
        a = i * 2.3
        e = V((lean * 0.9 + math.cos(a) * d, math.sin(a) * d, h * t))
        branch(P, line[-2] if i < 3 else line[-4], e, 0.09, RED, lift=0.12)
        P.leaves_blob(e, (s, s * 0.95, s * 0.42), "#47784a", n=26, bend=0.55, flat=-0.4)


piece("tallpine1", "forest coast mountain tree", leaves="needle", wind=0.12, far=True)(lambda P: tallpine(P, 8.6, 0.6))
piece("tallpine2", "forest coast mountain tree", leaves="needle", wind=0.12, far=True)(lambda P: tallpine(P, 7.0, -1.1))


def willow(P, h, w, strands):
    color = "#9db457"
    top = V((0.1, 0, h * 0.62))
    trunk(P, [(0, 0, 0), (-0.25, 0.1, h * 0.3), top], (0.36, 0.2), "#6b4d38")
    heads = [(0, 0, h * 0.86, 1.25)] + [(math.cos(a) * w * 0.55, math.sin(a) * w * 0.55, h * (0.72 + 0.05 * (i % 2)), 0.95) for i, a in enumerate(TAU * k / 5 + 0.3 for k in range(5))]
    for x, y, z, s in heads:
        branch(P, top * 0.85, (x, y, z - 0.2), 0.12, "#6b4d38")
        P.leaves_blob((x, y, z), (s, s, s * 0.6), color, n=24, bend=0.4, flat=-0.3)
    n = strands * 5 // 4 if not kit.FAR else 14
    for i in range(n):  # three curtains, the inner ones higher and longer
        a, k = TAU * i / n + P.u(-0.1, 0.1), (1, 0.8, 0.58)[i % 3]
        d = w * k * P.u(0.86, 1.05)
        z0 = h * (0.74 if k == 1 else 0.84 if k == 0.8 else 0.93) + P.u(-0.15, 0.15)
        low = (P.u(0.3, 1.7) if k == 1 else P.u(0.9, 2.0) if k == 0.8 else P.u(1.8, 2.8)) * h / 5.4
        o, out = V((math.cos(a) * d * 0.86, math.sin(a) * d * 0.86, z0)), V((math.cos(a), math.sin(a), 0))
        side, wide = V((-math.sin(a), math.cos(a), 0)), P.u(0.26, 0.44) * (1.6 if kit.FAR else 1)
        line = [o + out * d * 0.02, o + out * d * 0.14 + V((0, 0, -(z0 - low) * 0.35)), o + out * d * 0.16 + V((0, 0, -(z0 - low) * 0.7)), o + out * d * 0.13 + V((0, 0, low - z0))]
        ws = [wide * 0.7, wide, wide * 0.8, 0]
        c = mix(color, "#7f9f48", P.u(0, 0.8))
        for q in range(3):
            for s in (1, -1):
                f = lambda i2: line[i2] + side * s * ws[i2] * 0.5 - out * ws[i2] * 0.3
                quad = [line[q], f(q), f(q + 1), line[q + 1]] if ws[q + 1] else [line[q], f(q), line[q + 1]]
                P.poly(quad if s < 0 else quad[::-1], shade(c, 0.05 - 0.13 * q - (0.08 if s < 0 else 0)), bend=lambda p: 0.35 + 0.65 * (z0 - p.z) / (z0 - low), paint=0.95 - 0.1 * q, soft=1)


piece("willow1", "marsh water tree", leaves="light", wind=0.22, leafy=True, far=True)(lambda P: willow(P, 5.4, 2.4, 44))
piece("willow2", "marsh water tree", leaves="light", wind=0.22, leafy=True, far=True)(lambda P: willow(P, 4.4, 1.9, 34))


@piece("poplar1", "meadow coast tree", leaves="green", wind=0.12, far=True)
def _(P):
    trunk(P, [(0, 0, 0), (0, 0, 1.4), (0, 0, 2.6)], (0.2, 0.14), GREY)
    for z, s, t in [(2.2, 0.75, 1.5), (3.6, 0.85, 1.7), (5.1, 0.68, 1.6), (6.4, 0.42, 1.2)]:
        P.leaves_blob((P.u(-0.1, 0.1), P.u(-0.1, 0.1), z), (s, s * 0.95, t), "#6f9a4c", n=28, bend=0.2 + z * 0.09, flat=-0.8, turn=(0, 0, P.u(0, 6)))


@piece("cypress1", "garden dry tree", leaves="needle", wind=0.10, far=True)
def _(P):
    trunk(P, [(0, 0, 0), (0, 0, 0.5), (0, 0, 1.0)], (0.15, 0.1), GREY, roots=0)
    for z, s, t in [(1.5, 0.55, 1.15), (2.9, 0.52, 1.4), (4.4, 0.36, 1.3)]:
        P.leaves_blob((0, 0, z), (s, s, t), "#4a7a4c", n=26, bend=0.1 + z * 0.1, flat=-0.85, turn=(0, 0, P.u(0, 6)))


@piece("acacia1", "dry tree", leaves="dry", wind=0.08, far=True)
def _(P):
    trunk(P, [(0, 0, 0), (0.3, 0, 1.2), (0.1, 0, 2.2)], (0.22, 0.14), "#7d5f45")
    for x, y, z, s in [(0, 0, 4.0, 1.7), (1.7, 0.4, 3.5, 1.25), (-1.6, 0.6, 3.6, 1.2), (0.2, -1.5, 3.4, 1.1), (-0.3, 1.6, 3.3, 1.0)]:
        branch(P, (0.1, 0, 2.1), (x, y, z - 0.1), 0.1, "#7d5f45", lift=-0.05)
        P.leaves_blob((x, y, z), (s, s * 0.9, s * 0.3), "#93a04e", n=26, bend=0.4, flat=-0.35, turn=(0, 0, P.u(0, 6)))


def palm(P, h, lean):
    line = bend_line([(0, 0, 0), (lean * 0.25, 0, h * 0.4), (lean, 0, h)], 4)
    P.tube(line, [0.22, 0.12], lambda m, t, i: shade("#8f7150", -0.18 if int(t * 40) % 2 else 0.02), sides=7, bend=(0, 0.45), wonk=0.05)
    top = line[-1]
    n = 9 if not kit.FAR else 6
    for i in range(n):
        a, k = TAU * i / n + P.u(-0.15, 0.15), P.u(0.85, 1.1)
        d, side = V((math.cos(a), math.sin(a), 0)), V((-math.sin(a), math.cos(a), 0))
        spine = [top, top + d * 0.75 * k + V((0, 0, 0.42)), top + d * 1.6 * k + V((0, 0, 0.18)), top + d * 2.25 * k + V((0, 0, -0.62))]
        w = [0.12, 0.62, 0.52, 0.04]
        for q in range(3):
            for s in (1, -1):
                e = lambda j: spine[j] + side * s * w[j] * 0.5 + V((0, 0, -w[j] * 0.32))
                quad = [spine[q], e(q), e(q + 1), spine[q + 1]]
                P.poly(quad if s < 0 else quad[::-1], shade("#6fa052", 0.05 - 0.14 * (2 - q) * 0.5 - (0.1 if s < 0 else 0)), bend=lambda p: 0.45 + 0.55 * min(1, (p - top).length / 2.3), paint=0.9 - (0.1 if s < 0 else 0), soft=1)
    for i in range(3 if not kit.FAR else 0):
        a = i * 2.1
        P.rock((0.14, 0.14, 0.15), "#6b4a2c", n=12, M=at(top.x + math.cos(a) * 0.17, top.y + math.sin(a) * 0.17, top.z - 0.32), flat=None, sink=0)


piece("palm1", "coast tree", leaves="green", wind=0.25, leafy=True, far=True)(lambda P: palm(P, 5.2, 1.2))
piece("palm2", "coast tree", leaves="green", wind=0.25, leafy=True, far=True)(lambda P: palm(P, 3.8, -0.7))


def bare(P, a, d, r, n, bark, up=0.25, depth=0, bend=0.0):
    """A branch that keeps splitting."""
    d = d.normalized()
    L = r * 9 + 0.35
    b = a + d * L + V((P.u(-0.12, 0.12), P.u(-0.12, 0.12), up * L * 0.3))
    m = a.lerp(b, 0.5) + V((P.u(-0.1, 0.1), P.u(-0.1, 0.1), P.u(-0.05, 0.1)))
    P.tube([a, m, b], [r, r * 0.8, r * 0.6 if n else 0.0], bark, sides=6 if depth == 0 else 4, bend=(bend, bend + 0.1), caps=False)
    if n and not (kit.FAR and depth > 1):
        for s in (1, -1):
            t = V((d.x, d.y, d.z))
            axis = V((P.u(-1, 1), P.u(-1, 1), 0.3)).normalized()
            t.rotate(__import__("mathutils").Quaternion(axis, s * P.u(0.45, 0.8)))
            t.z += up
            bare(P, b, t, r * 0.62, n - 1, bark, up, depth + 1, bend + 0.12)


def dead(P, h, r, bark, seed_dirs, n=3):
    line = trunk(P, [(0, 0, 0), (P.u(-0.3, 0.3), 0.1, h * 0.5), (P.u(-0.4, 0.4), 0, h)], (r, r * 0.65), bark, flare=1.8, roots=6)
    for i, a in enumerate(seed_dirs):
        o = line[-1] if i < 2 else line[-3 if i % 2 else -2]
        bare(P, o, V((math.cos(a), math.sin(a), 0.75)), r * (0.6 if i < 2 else 0.42), n if i < 2 else n - 1, bark)


piece("dead1", "marsh ash ruin tree", wind=0.03, far=True)(lambda P: dead(P, 2.2, 0.24, "#7b6a5c", (0.3, 3.3, 1.8)))
piece("dead2", "marsh ash ruin tree", wind=0.03, far=True)(lambda P: dead(P, 1.5, 0.28, "#6f5d50", (0.9, 3.9, 5.4, 2.4)))
piece("burnt1", "ash tree", wind=0.02, far=True)(lambda P: dead(P, 2.6, 0.24, "#443a38", (1.2, 4.1), 2))


@piece("burnt2", "ash tree", note="Ember light in the split")
def _(P):
    P.tube([(0, 0, 0), (0.02, 0, 0.3), (0.1, 0, 1.3), (0.05, 0.05, 2.1)], [0.42, 0.28, 0.22, 0.17], lambda m, t, i: "#443a38" if (i + int(t * 3)) % 3 else "#5d473d", sides=7, wonk=0.12)
    for a in (0.4, 2.2, 4.4):
        P.tube([(0.05 + math.cos(a) * 0.1, 0.05 + math.sin(a) * 0.1, 2.0), (0.05 + math.cos(a) * 0.12, 0.05 + math.sin(a) * 0.12, 2.0 + P.u(0.3, 0.7))], [0.09, 0], "#443a38", sides=3, caps=False)
    P.box((0.07, 0.04, 0.7), "#ff7a34", M=at(0.06, -0.235, 0.5, turn=(0.05, 0.12, 0)), glow=1)
    P.box((0.04, 0.04, 0.35), "#ffb04a", M=at(0.1, -0.225, 1.2, turn=(0.05, -0.2, 0)), glow=1)


@piece("twisted1", "marsh night tree", leaves="violet", wind=0.08, far=True, note="Small lights under the leaves")
def _(P):
    bark = "#5c4a5e"
    trunk(P, [(0, 0, 0), (0.7, 0.2, 0.9), (-0.3, 0.1, 1.9), (0.5, -0.1, 2.9)], (0.34, 0.16), bark, roots=6)
    for x, y, z, s in [(0.6, 0, 3.5, 1.15), (1.9, 0.3, 3.0, 0.8), (-1.0, 0.5, 3.0, 0.9), (-0.4, -1.1, 2.8, 0.75), (0.9, 1.3, 2.9, 0.75)]:
        branch(P, (0.35, 0, 2.6), (x, y, z - 0.2), 0.11, bark)
        P.leaves_blob((x, y, z), (s, s, s * 0.55), "#7a68b8", n=26, bend=0.5, flat=-0.4)
        for k in range(2 if not kit.FAR else 0):
            q = V((x + P.u(-0.4, 0.4) * s, y + P.u(-0.4, 0.4) * s, z - s * 0.3))
            L = P.u(0.3, 0.8)
            P.tube([q, q - V((0, 0, L))], [0.01, 0.01], bark, sides=3, bend=(0.5, 1), caps=False)
            P.add(P.hull_bm((0.075, 0.075, 0.1), 10, 0.05), "#ffd27a", glow=1, bend=1, M=at(q.x, q.y, q.z - L))


@piece("giant1", "forest landmark tree", leaves="green", wind=0.12, far=True, note="A landmark, 16 m tall. The roots make arches")
def _(P):
    bark = "#76563e"
    P.tube(bend_line([(0, 0, 0.8), (0.4, 0.2, 3.5), (-0.2, 0, 7), (0.3, 0, 10.5)], 3), [1.5, 1.2, 1.05, 1.0, 0.95, 0.9, 0.85, 0.78, 0.7, 0.6], lambda m, t, i: shade(bark, -0.12 + 0.16 * ((i * 5 + int(t * 9)) % 3) / 2), sides=11, wonk=0.07, bend=(0, 0.06))
    for i in range(8):
        a = TAU * i / 8 + P.u(-0.2, 0.2)
        d, k = V((math.cos(a), math.sin(a), 0)), P.u(0.85, 1.25)
        P.tube(bend_line([d * 0.7 + V((0, 0, 2.7)), d * 2.0 * k + V((0, 0, 1.7)), d * 3.1 * k + V((0, 0, 0.6)), d * 4.0 * k + V((0, 0, -0.2))], 2), [0.6, 0.42, 0.18], shade(bark, P.u(-0.12, 0.04)), sides=7, wonk=0.08)
    for i in range(11):
        a, ring = i * 2.4, i % 3
        d = [2.2, 4.1, 5.2][ring] * P.u(0.9, 1.1)
        z = [14.2, 12.2, 10.0][ring] + P.u(-0.6, 0.6)
        e = V((math.cos(a) * d, math.sin(a) * d, z))
        branch(P, (0.1, 0, 7.5 + ring * -0.4 + 1.5), e - V((0, 0, 0.5)), 0.42, bark, lift=0.12, sides=6, bend=(0.05, 0.2))
        s = [2.6, 2.3, 1.9][ring] * P.u(0.9, 1.1)
        P.leaves_blob(e, (s, s * 0.95, s * 0.62), "#5f8f4d", n=40, bend=0.4)
    P.leaves_blob((0.2, 0, 14.6), (3.2, 3.0, 1.9), "#6c9a4a", n=48, bend=0.35)
    if not kit.FAR:
        for i in range(14):
            a = i * 2.1
            P.vine((math.cos(a) * P.u(2, 4.6), math.sin(a) * P.u(2, 4.6), P.u(8.8, 9.8)), P.u(1.5, 3.4), leaf=0.26)
        P.ivy(90, ((-1.6, -1.6, 0.6), (1.6, 1.6, 6)), size=0.28, color="#6f9a44")


def cap(P, c, r, h, color, under, glow=0.0, spots=None, tilt=(0, 0, 0), sides=10, bend=0.2):
    """A mushroom's hat, with gills below."""
    if kit.FAR:
        sides = 6
    M = at(*c, turn=tilt)
    prof = [(1.0, 0.0), (0.92, 0.34), (0.62, 0.74), (0.24, 0.96)]
    rows = [[V((math.cos(TAU * (i + 0.5 * (k % 2)) / sides) * r * w, math.sin(TAU * (i + 0.5 * (k % 2)) / sides) * r * w, h * z)) for i in range(sides)] for k, (w, z) in enumerate(prof)]
    for k in range(3):
        for i in range(sides):
            j = (i + 1) % sides
            a, b = rows[k], rows[k + 1]
            tris = ([a[i], a[j], b[i]], [a[j], b[j], b[i]]) if k % 2 == 0 else ([a[i], a[j], b[j]], [a[i], b[j], b[i]])
            for t in tris:
                P.poly(t, shade(color, -0.12 + 0.09 * k), glow=glow, bend=bend, M=M, paint=0.8 + 0.07 * k)
    P.poly(rows[3], shade(color, 0.12), glow=glow, bend=bend, M=M, paint=1)
    low = [V((p.x * 0.3, p.y * 0.3, h * 0.12)) for p in rows[0]]
    for i in range(sides):
        j = (i + 1) % sides
        P.poly([rows[0][j], rows[0][i], low[i], low[j]], shade(under, -0.12 if i % 2 else 0.04), glow=min(1, glow * 1.6), bend=bend, M=M)
    for a, k, s in spots or ():
        z = h * (0.34 + (1 - k) * 0.75)
        o = V((math.cos(a) * r * k, math.sin(a) * r * k, z))
        n = V((math.cos(a) * k, math.sin(a) * k, 1.1 - k * 0.6)).normalized()
        x = n.cross(V((0, 0, 1))).normalized()
        y = n.cross(x)
        P.poly([o + (x * math.cos(TAU * i / 6) + y * math.sin(TAU * i / 6)) * s * r + n * 0.1 * r for i in range(6)], "#f7ecd8", glow=min(1, glow * 1.5), bend=bend, M=M)


SPOTS = [(0.3, 0.72, 0.13), (1.6, 0.6, 0.17), (2.7, 0.8, 0.1), (3.6, 0.55, 0.15), (4.7, 0.76, 0.12), (5.6, 0.45, 0.12)]


@piece("glowcap1", "night marsh tree", leaves="glow", wind=0.03, far=True, note="A mushroom as tall as a tree, with a glowing underside")
def _(P):
    P.tube(bend_line([(0, 0, 0), (0.3, 0, 1.6), (0, 0, 3.3)], 3), [0.42, 0.26, 0.22, 0.22, 0.24, 0.26, 0.3], "#d9d2e6", sides=8, bend=(0, 0.2))
    cap(P, (0, 0, 3.2), 1.9, 1.25, "#5a6fd0", "#9ff0e4", glow=0.25, spots=SPOTS)
    P.tube(bend_line([(0.5, 0.4, 0), (1.1, 0.7, 0.8), (1.2, 0.8, 1.5)], 2), [0.2, 0.13], "#d9d2e6", sides=6, bend=(0, 0.2))
    cap(P, (1.2, 0.8, 1.45), 0.85, 0.6, "#6a7fe0", "#9ff0e4", glow=0.25, spots=SPOTS[:4], tilt=(0.1, 0.12, 0))


@piece("glowcap2", "night marsh tree", leaves="glow", wind=0.03, far=True)
def _(P):
    for x, y, h, r, t in [(0, 0, 2.3, 1.2, 0.05), (-0.9, 0.3, 1.5, 0.8, -0.15), (0.7, -0.6, 1.1, 0.62, 0.2), (0.4, 0.8, 0.7, 0.42, 0.1)]:
        P.tube(bend_line([(x * 0.6, y * 0.6, 0), (x * 0.9, y * 0.9, h * 0.5), (x, y, h)], 2), [0.13 * r + 0.08, 0.1 * r + 0.04], "#e3dbe9", sides=7, bend=(0, 0.2))
        cap(P, (x, y, h - 0.05), r, r * 0.8, "#b45ad0", "#ffc8f2", glow=0.25, spots=SPOTS[:5], tilt=(t, t, 0))


@piece("sapling1", "forest meadow small", leaves="green", wind=0.10)
def _(P):
    P.tube(bend_line([(0, 0, 0), (0.06, 0, 0.6), (0, 0, 1.3)], 2), [0.05, 0.025], BARK, sides=5, bend=(0, 0.5))
    for x, y, z, s in [(0, 0, 1.5, 0.42), (0.3, 0.1, 1.15, 0.28), (-0.28, 0.05, 1.05, 0.26), (0, -0.25, 1.0, 0.22)]:
        P.leaves_blob((x, y, z), (s, s, s * 0.85), "#7ba552", n=18, bend=0.8)


piece("sapling2", "forest snow small", leaves="needle", wind=0.08)(lambda P: fir(P, 1.7, 0.5, 3, bare=0.12, sides=6))


def stump(P, r, h, moss):
    n = 9
    rows = [[V((math.cos(TAU * i / n) * r * k * P.u(0.93, 1.07), math.sin(TAU * i / n) * r * k * P.u(0.93, 1.07), z + (P.u(-0.05, 0.12) if z == h else 0))) for i in range(n)] for z, k in ((0, 1.35), (h * 0.35, 1.0), (h, 0.92))]
    for a, b in zip(rows, rows[1:]):
        for i in range(n):
            j = (i + 1) % n
            P.poly([a[i], a[j], b[j], b[i]], shade(BARK, P.u(-0.12, 0.05)))
    c = V((0, 0, h * 0.97))
    for k, col in ((1.0, "#caa273"), (0.62, "#b98c5c"), (0.28, "#caa273")):
        ring = [c.lerp(p, k) + V((0, 0, 0.012 * (1 - k))) for p in rows[-1]]
        for i in range(n):
            P.poly([c + V((0, 0, 0.012 * (1 - k))), ring[i], ring[(i + 1) % n]], col, vary=0.05)
    for i in range(6):
        a = TAU * i / 6 + P.u(-0.2, 0.2)
        d = V((math.cos(a), math.sin(a), 0))
        P.tube([d * r * 0.95 + V((0, 0, h * 0.4)), d * r * 1.35 + V((0, 0, h * 0.14)), d * r * P.u(1.6, 1.95) + V((0, 0, -0.05))], [r * 0.34, r * 0.26, 0.03], BARK, sides=5, caps=False)
    if moss:
        P.ivy(26, ((-r * 1.6, -r * 1.6, 0), (r * 1.6, r * 1.6, h)), size=0.13, color="#6f9a44")


piece("stump1", "forest meadow small wood")(lambda P: stump(P, 0.34, 0.5, False))
piece("stump2", "forest small wood", leafy=True)(lambda P: stump(P, 0.55, 0.42, True))


def log(P, L, r, moss, shrooms):
    """A hollow trunk lying down."""
    n = 9
    ring = lambda x, k, w: [V((x + P.u(-0.07, 0.07) * (w > 0), math.cos(TAU * i / n) * r * k, r * 0.92 + math.sin(TAU * i / n) * r * k)) for i in range(n)]
    xs = [-L / 2, -L / 6, L / 6, L / 2]
    out, ins = [ring(x, 1 + 0.06 * (k % 2), 1) for k, x in enumerate(xs)], [ring(x, 0.72, 0) for x in (xs[0] + 0.02, xs[-1] - 0.02)]
    for a, b in zip(out, out[1:]):
        for i in range(n):
            j = (i + 1) % n
            up = math.sin(TAU * (i + 0.5) / n)
            P.poly([a[j], a[i], b[i], b[j]][::-1], "#6f9a44" if moss and up > 0.55 and P.u() < 0.8 else shade(BARK, P.u(-0.12, 0.06)))
    for i in range(n):
        j = (i + 1) % n
        P.poly([ins[0][i], ins[0][j], ins[1][j], ins[1][i]], shade(BARK, -0.45))
        P.poly([out[0][i], out[0][j], ins[0][j], ins[0][i]], "#caa273")
        P.poly([out[-1][j], out[-1][i], ins[1][i], ins[1][j]], "#caa273")
    P.tube([(L * 0.12, 0.1, r * 1.7), (L * 0.2, 0.18, r * 2.7)], [0.1, 0.07], BARK, sides=5, cap="#caa273")
    for x, y, z, s in shrooms:
        P.tube([(x, y, z), (x, y - 0.02, z + s * 0.7)], [s * 0.16, s * 0.13], "#efe4cf", sides=5)
        cap(P, (x, y - 0.02, z + s * 0.6), s * 0.55, s * 0.4, "#c8402f", "#efe4cf", spots=SPOTS[:4], sides=7, bend=0)
    if moss:
        P.ivy(22, ((-L / 2, -r, 0.1), (L / 2, r, r * 2)), size=0.14, color="#6f9a44")


piece("log1", "forest small wood", leafy=True)(lambda P: log(P, 2.6, 0.38, True, [(-0.8, -0.3, 0.55, 0.3), (-0.55, -0.32, 0.45, 0.2), (0.75, -0.25, 0.62, 0.26), (0.2, 0.28, 0.6, 0.24)]))
piece("log2", "forest marsh small wood", leafy=True)(lambda P: log(P, 1.7, 0.28, False, []))


def canopy(P, h, spread, color, bare=0.5, bark=GREY, r=0.42, blob=1.7, clusters=7, lean=0.3):
    """A tree of the deep forest: a tall bare trunk, and all its leaves high up, where the light is."""
    top = V((P.u(-lean, lean), P.u(-lean, lean), h * 0.74))
    line = trunk(P, [(0, 0, 0), (P.u(-lean, lean) * 0.5, P.u(-lean, lean) * 0.5, h * 0.36), top], (r, r * 0.5), bark, roots=6, flare=1.8, bend=0.1)
    for i in range(3 if not kit.FAR else 0):  # a few dead stubs on the way up
        a, q = i * 2.3 + P.u(0, 1), line[2 + i]
        P.tube([q, q + V((math.cos(a) * 0.9, math.sin(a) * 0.9, 0.3))], [0.07, 0.03], shade(bark, -0.15), sides=4)
    P.leaves_blob(top + V((0, 0, h * 0.14)), (blob * 1.35, blob * 1.3, blob * 0.85), color, n=34, bend=0.4)
    for i in range(clusters):
        a = TAU * i / clusters + P.u(-0.25, 0.25)
        d, z = spread * (P.u(0.8, 1.0) if i % 2 else P.u(0.5, 0.72)), h * (bare + (0.14 if i % 2 else 0.24) + P.u(-0.03, 0.05))
        end = V((math.cos(a) * d, math.sin(a) * d, z))
        branch(P, V((0, 0, 0)).lerp(top, P.u(0.66, 0.92)), end, r * 0.34, bark, lift=0.1)
        s = blob * P.u(0.66, 0.92)
        P.leaves_blob(end + V((0, 0, s * 0.2)), (s, s * P.u(0.88, 1.1), s * 0.58), color, n=26, bend=0.6, flat=-0.4)


piece("beech1", "forest tall tree", leaves="green", wind=0.12, far=True, note="12 m, bare for the first six")(lambda P: canopy(P, 12.0, 3.1, "#6c9a4a"))
piece("beech2", "forest tall tree", leaves="green", wind=0.12, far=True, note="14 m")(lambda P: canopy(P, 14.0, 3.5, "#5f8f4d", clusters=8, r=0.5, bark="#75695c"))
piece("beech3", "forest tall tree", leaves="light", wind=0.13, far=True, note="10 m, slender")(lambda P: canopy(P, 10.2, 2.2, "#8fb452", clusters=6, r=0.26, blob=1.35, bark="#cfc8ba"))


@piece("oldoak1", "forest tall tree landmark", leaves="green", wind=0.1, far=True, note="Older than the city: 13 m high, and as wide")
def _(P):
    line = trunk(P, [(0, 0, 0), (0.25, 0, 2.2), (-0.1, 0.2, 5.0)], (1.05, 0.7), "#6b4d38", roots=8, flare=1.7, sides=9, bend=0.05)
    P.leaves_blob((0, 0, 11.0), (3.4, 3.3, 2.1), "#5f8f4d", n=44, bend=0.4)
    for i in range(8):
        a = TAU * i / 8 + P.u(-0.2, 0.2)
        d, z = (P.u(4.6, 5.8), P.u(6.6, 7.6)) if i % 2 else (P.u(3.0, 3.8), P.u(8.6, 9.6))
        end = V((math.cos(a) * d, math.sin(a) * d, z))
        P.tube(bend_line([line[-1] * 0.9, line[-1].lerp(end, 0.55) + V((0, 0, 0.4)), end], 2), [0.42, 0.14], "#6b4d38", sides=6, bend=(0.05, 0.2), caps=False)
        P.leaves_blob(end + V((0, 0, 0.4)), (2.1, 2.0, 1.25), "#6c9a4a", n=30, bend=0.55, flat=-0.4)
    for x in range(10 if not kit.FAR else 0):
        a = x * 0.63
        P.vine((math.cos(a) * 4.2, math.sin(a) * 4.2, P.u(6.6, 7.6)), P.u(1.2, 2.8), leaf=0.24)
    P.ivy(90, ((-1.6, -1.6, 0), (1.6, 1.6, 4.6)), size=0.3)


@piece("fallen1", "forest dead landmark", leaves="green", far=True, note="A giant that fell, 9 m long, with a garden on it")
def _(P):
    P.tube([(-4.6, 0, 0.75), (-1.5, 0.15, 0.85), (1.8, 0, 0.72), (4.4, -0.3, 0.5)], [1.0, 0.86, 0.72, 0.5], lambda m, t, i: "#739a4a" if m.z > 1.15 else shade("#6b4d38", -0.1 + 0.05 * (i % 3)), sides=9, cap="#c39a6a", wonk=0.05)
    for i in range(9):  # the torn roots
        a = TAU * i / 9
        P.tube([(-4.5, math.cos(a) * 0.5, 0.85 + math.sin(a) * 0.5), (-5.0, math.cos(a) * 1.3, 0.95 + math.sin(a) * 1.2), (-5.3, math.cos(a) * 1.8, 1.0 + math.sin(a) * 1.7)], [0.22, 0.13, 0.03], "#5a4030", sides=4)
    for x in (-2.6, -0.6, 1.2, 2.9):
        P.tuft(x, P.u(-0.2, 0.2), 6, 0.5, "#7ba552", 0.12, 0.12, z=1.45 - 0.09 * x)
    P.leaves_blob((0.4, 0.1, 1.9), (0.6, 0.5, 0.4), "#7ba552", n=14)
    P.ivy(60, ((-3.4, -1, 0), (3.6, 1, 1.6)), size=0.24)
