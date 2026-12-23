"""Remains of large old structures, overgrown. Peaceful, never grim: something green grows on nearly all of them."""

import math

import kit
from kit import TAU, Piece, V, at, bend_line, mix, shade

CONCRETE, PALE, RUST, IRON, MOSS = "#a5a196", "#c2bcae", "#a55a34", "#6d747a", "#739a4a"
PIECES = []


def piece(name, tags, **more):
    def keep(make):
        PIECES.append((Piece(name, "ruin " + tags, leaves="green", leafy=True, **{"wind": 0.05, **more}), make))
        return make
    return keep


def mossy(color, level=0.8):
    return lambda m, n: MOSS if n.z > level and math.sin(m.x * 3.1 + m.y * 2.3) > -0.35 else color


def rods(P, spots, color=RUST):
    """Bent steel sticking out of broken concrete."""
    for (x, y, z), d, L in spots if not kit.FAR else []:
        o, d = V((x, y, z)), V(d).normalized()
        P.tube([o - d * 0.1, o + d * L * 0.5, o + d * L + V((P.u(-0.15, 0.15), P.u(-0.15, 0.15), P.u(-0.12, 0.1)))], [0.022, 0.018], color, sides=4)


def rubble(P, n, x, y, w, d, color=CONCRETE, size=0.2):
    for _ in range(n if not kit.FAR else n // 3):
        s = size * P.u(0.5, 1.4)
        P.broken((s * 1.4, s, s * 0.8), shade(color, P.u(-0.1, 0.08)), M=at(x + P.u(-w, w) / 2, y + P.u(-d, d) / 2, -0.03, turn=(P.u(-0.3, 0.3), P.u(-0.3, 0.3), P.u(0, 6))), chips=2, bevel=0)


def pillar(P, h, w, broken=False, tilt=0.0):
    M = at(0, 0, 0, turn=(tilt, tilt * 0.6, 0))
    P.broken((w * 1.5, w * 1.5, 0.35), CONCRETE, chips=3)
    P.broken((w, w, h), mossy(CONCRETE), M=M, cuts=[((0, 0, h * 0.86), (0.35, 0.2, 0.9)), ((w * 0.2, 0, h * 0.8), (0.9, -0.3, 0.45))] if broken else [], chips=7)
    if broken:
        rods(P, [((w * 0.2, 0.1, h * 0.8), (0.2, 0.1, 1), 0.7), ((-w * 0.2, -0.1, h * 0.86), (-0.2, 0, 1), 0.9), ((-w * 0.1, w * 0.25, h * 0.84), (0, 0.5, 1), 0.55)])
        rubble(P, 5, w, -w * 0.8, w * 1.6, w)
    else:
        P.broken((w * 1.55, w * 1.55, 0.42), mossy(PALE), M=M @ at(0, 0, h), chips=4)
    P.ivy(int(70 * h / 4), ((-w * 0.8, -w * 0.8, 0), (w * 0.8, w * 0.8, h * 0.95)), size=0.17)


piece("pillar1", "stone", far=True)(lambda P: pillar(P, 4.2, 0.85))
piece("pillar2", "stone", far=True)(lambda P: pillar(P, 3.0, 0.85, broken=True))
piece("pillar3", "stone", far=True, note="Leaning")(lambda P: pillar(P, 3.6, 0.7, broken=True, tilt=0.16))


@piece("overpass1", "stone landmark", far=True, wind=0.12, note="8 m of an old raised road. Pieces stand end to end")
def _(P):
    for x in (-2.9, 2.9):
        P.broken((0.95, 1.2, 4.4), mossy(CONCRETE), M=at(x, 0, 0), chips=6)
        P.broken((1.2, 3.4, 0.5), CONCRETE, M=at(x, 0, 4.3), chips=3)
    P.broken((8, 4.0, 0.55), mossy(shade(CONCRETE, -0.08), 0.9), M=at(0, 0, 4.8), chips=6)
    for s in (1, -1):
        P.broken((8, 0.22, 0.55), mossy(PALE), M=at(0, s * 1.9, 5.3), chips=9)
    P.ivy(230, ((-4, -2.1, 3.4), (4, 2.1, 6.0)), size=0.24, low=False)
    P.ivy(70, ((-3.6, -0.8, 0), (-2.2, 0.8, 4)), size=0.22)
    for i in range(18 if not kit.FAR else 5):
        P.vine((P.u(-3.9, 3.9), P.r.choice((-2.04, 2.04)), P.u(4.9, 5.4)), P.u(0.8, 2.6), leaf=0.2)


@piece("overpass2", "stone landmark", far=True, wind=0.12, note="The end where the road broke off")
def _(P):
    P.broken((0.95, 1.2, 4.4), mossy(CONCRETE), M=at(-2.2, 0, 0), chips=6)
    P.broken((1.2, 3.4, 0.5), CONCRETE, M=at(-2.2, 0, 4.3), chips=3)
    P.broken((7, 4.0, 0.55), mossy(shade(CONCRETE, -0.08), 0.9), M=at(-0.5, 0, 4.8, turn=(0, 0.03, 0)), cuts=[((1.9, 0, 0), (0.9, 0.42, 0.1)), ((1.6, 0, 0), (0.85, -0.5, -0.2))], chips=4)
    P.broken((4.6, 0.22, 0.55), mossy(PALE), M=at(-1.7, 1.9, 5.3), chips=5)
    P.broken((3.4, 0.22, 0.55), mossy(PALE), M=at(-2.3, -1.9, 5.3), chips=5)
    rods(P, [((1.6 - abs(y) * 0.3, y, 5.05), (1, P.u(-0.2, 0.2), P.u(-0.5, 0.3)), P.u(0.6, 1.2)) for y in (-1.3, -0.7, 0, 0.6, 1.2)])
    P.broken((2.4, 2.2, 0.5), mossy(shade(CONCRETE, -0.08)), M=at(3.2, 0.4, 0.1, turn=(0.12, 0.42, 0.3)), chips=6)
    rubble(P, 9, 2.6, 0, 3.6, 3.4, size=0.4)
    P.ivy(150, ((-4, -2.1, 3.4), (2, 2.1, 6.0)), size=0.24, low=False)
    P.ivy(40, ((1.8, -1, 0), (4.4, 1.6, 1.4)), size=0.2)
    for i in range(11 if not kit.FAR else 3):
        P.vine((P.u(-3.9, 1.2), P.r.choice((-2.04, 2.04)), P.u(4.9, 5.3)), P.u(0.8, 2.4), leaf=0.2)


def wall(P, w, h, cuts, holes, chips=5, ivy=60, color=PALE, t=0.32):
    """A wall in upright strips, so that windows and doors are real openings."""
    xs = sorted({-w / 2, w / 2, *[x for a, b, *_ in holes for x in (a, b)]})
    for a, b in zip(xs, xs[1:]):
        mid, spans, z0 = (a + b) / 2, [], 0
        for ha, hb, lo, hi in holes:
            if ha - 1e-6 <= mid <= hb + 1e-6:
                if lo > z0:
                    spans.append((z0, lo))
                z0 = hi
        spans.append((z0, h))
        for lo, hi in spans:
            local = [((px - mid, py, pz - lo), n) for (px, py, pz), n in cuts]
            keep = [(p, n) for p, n in local if any((V((sx * (b - a) / 2, 0, z)) - V(p)).dot(V(n)) > 0 for sx in (-1, 1) for z in (0, hi - lo))]
            if any(all((V((sx * (b - a) / 2, 0, z)) - V(p)).dot(V(n)) > 0 for sx in (-1, 1) for z in (0, hi - lo)) for p, n in local):
                continue
            P.broken((b - a, t, hi - lo), mossy(color), M=at(mid, 0, lo), cuts=keep, chips=0, bevel=0)
    for ha, hb, lo, hi in holes:  # a frame round each opening
        for x in (ha, hb):
            P.box((0.09, t + 0.1, hi - lo), shade(CONCRETE, -0.15), M=at(x, 0, lo))
        P.box((hb - ha + 0.24, t + 0.14, 0.1), shade(CONCRETE, -0.1), M=at((ha + hb) / 2, 0, lo - 0.06))
    if ivy:
        P.ivy(ivy, ((-w / 2, -t, 0), (w / 2, t, h)), size=0.17)


@piece("wall1", "stone", far=True, note="With a window")
def _(P):
    wall(P, 3.4, 3.0, [((0.5, 0, 2.7), (0.55, 0, 0.83)), ((1.2, 0, 1.5), (0.8, 0, 0.6))], [(-0.95, 0.1, 1.05, 2.1)])
    rods(P, [((0.62, 0, 2.55), (0.4, 0, 1), 0.7), ((0.95, 0.05, 2.0), (0.6, 0, 0.9), 0.6), ((1.35, -0.05, 1.3), (0.8, 0.1, 0.6), 0.5)])
    rubble(P, 7, 1.3, -0.5, 1.8, 1.2)


@piece("wall2", "stone", far=True, note="Low and long")
def _(P):
    wall(P, 4.2, 1.5, [((-0.6, 0, 1.3), (-0.3, 0, 0.95)), ((1.0, 0, 1.2), (0.45, 0, 0.9))], [])
    rubble(P, 8, 0.6, -0.5, 3.4, 1.0)
    P.tuft(-1.2, -0.3, 7, 0.45, "#86ad50", 0.08, 0.12)
    P.tuft(1.3, 0.34, 6, 0.4, "#86ad50", 0.08, 0.12)


@piece("doorway1", "stone", far=True, note="A way through, 1.3 m wide")
def _(P):
    wall(P, 3.2, 3.1, [((-1.0, 0, 2.7), (-0.6, 0, 0.8)), ((1.1, 0, 2.8), (0.7, 0, 0.7))], [(-0.65, 0.65, 0.0, 2.2)], ivy=100)
    for i in range(5 if not kit.FAR else 2):
        P.vine((-0.5 + i * 0.25, -0.2, 2.25), P.u(0.3, 0.9), leaf=0.15)
    P.box((1.5, 0.8, 0.1), CONCRETE, M=at(0, -0.3, 0), wonk=0.03)


@piece("tower1", "stone landmark", far=True, wind=0.1, note="The corner of a tall building, 9 m")
def _(P):
    H = 9.0
    holes = [(-1.6, -0.5, z, z + 1.35) for z in (1.0, 3.6, 6.2)] + [(0.5, 1.6, z, z + 1.35) for z in (1.0, 3.6)]
    q = Piece(P.name + "a")
    q.r = P.r
    wall(q, 4.4, H, [((0.4, 0, 8.4), (0.62, 0, 0.78)), ((1.6, 0, 6.2), (0.92, 0, 0.4))], holes, ivy=0)
    P.faces += q.faces
    q = Piece(P.name + "b")
    q.r = P.r
    wall(q, 4.0, H, [((0.0, 0, 7.4), (0.6, 0, 0.8)), ((1.2, 0, 4.8), (0.9, 0, 0.45))], [(-1.2, -0.1, z, z + 1.35) for z in (1.0, 3.6)], ivy=0)
    turn = at(-2.2, 2.0, 0, turn=(0, 0, math.pi / 2)).to_3x3().to_4x4()
    turn.translation = V((-2.05, 1.85, 0))
    P.faces += [([turn @ p for p in f[0]], *f[1:]) for f in q.faces]
    for z in (2.85, 5.45):  # floors that broke off
        P.broken((3.4, 3.2, 0.26), mossy(shade(CONCRETE, -0.06)), M=at(-0.5, 1.6, z), cuts=[((0.7, 0.4, 0), (0.7, 0.72, 0)), ((1.2, 0, 0), (1, -0.1, 0))], chips=3, bevel=0)
        rods(P, [((0.9, 1.4, z + 0.13), (1, 0.5, 0), 0.6), ((0.2, 2.4, z + 0.13), (0.6, 0.9, -0.2), 0.7)])
    rubble(P, 14, 0.8, 0.6, 4.4, 3.6, size=0.4)
    P.ivy(260, ((-2.4, -0.4, 0), (2.2, 3.8, 7)), size=0.26)
    for i in range(10 if not kit.FAR else 3):
        P.vine((P.u(-2, 0.4), P.u(0.2, 1.4), P.r.choice((2.85, 5.45))), P.u(0.8, 1.8), leaf=0.22)
    P.leaves_blob((-1.4, 0.9, 6.1), (0.55, 0.5, 0.5), "#6c9a4a", n=22, bend=0.4)
    P.tube([(-1.4, 0.9, 5.6), (-1.4, 0.9, 6.0)], [0.05, 0.04], "#7a5237", sides=4)


@piece("stairs1", "stone", far=True, note="Leads nowhere")
def _(P):
    for i in range(7):
        P.broken((1.5, 0.36, 0.24 * (i + 1)), mossy(PALE, 0.9) if i % 2 else CONCRETE, M=at(0, -0.9 + i * 0.34, 0), chips=1, bevel=0.012, cuts=[((0.3, 0, 1.5), (0.6, 0, 0.8))] if i == 6 else [])
    rods(P, [((0.4, 1.2, 1.5), (0.2, 0.6, 0.6), 0.5), ((-0.3, 1.25, 1.55), (-0.1, 0.8, 0.5), 0.6)])
    P.ivy(60, ((-0.9, -1, 0), (0.9, 1.4, 1.7)), size=0.16)
    rubble(P, 5, 1.1, 0.6, 0.8, 1.6)


@piece("lamppost1", "metal", far=True, wind=0.12, note="Leaning, wrapped in vines. The lamp is out")
def _(P):
    line = bend_line([(0, 0, 0), (0.25, 0, 1.8), (0.55, 0, 3.6), (0.95, 0, 4.05), (1.5, 0, 4.0)], 3)
    P.tube([(0, 0, 0), (0.03, 0, 0.28)], [0.2, 0.16], IRON, sides=8)
    P.tube(line, [0.085, 0.06], lambda m, t, i: mix(IRON, RUST, 0.55 if (i + int(t * 12)) % 4 == 0 else 0.0), sides=6)
    P.box((0.62, 0.24, 0.13), "#c9c7ba", M=at(1.72, 0, 3.86, turn=(0, 0.12, 0)), bevel=0.03)
    P.box((0.44, 0.17, 0.05), "#f0e6c4", M=at(1.7, 0, 3.83, turn=(0, 0.12, 0)))
    P.ivy(75, ((-0.3, -0.3, 0), (0.8, 0.3, 3.9)), size=0.15)
    for x, L in ((0.95, 0.9), (1.2, 0.6), (0.75, 1.3)):
        P.vine((x, 0.03, 4.02), L, leaf=0.14)


@piece("lamppost2", "metal small", note="Upright, and still lit")
def _(P):
    P.tube([(0, 0, 0), (0, 0, 0.3)], [0.17, 0.12], IRON, sides=8)
    P.tube([(0, 0, 0.3), (0, 0, 2.7)], [0.06, 0.05], IRON, sides=6)
    P.box((0.34, 0.34, 0.06), IRON, M=at(0, 0, 2.68))
    P.box((0.24, 0.24, 0.36), "#ffd58a", M=at(0, 0, 2.74), glow=0.9, taper=-0.15)
    P.box((0.42, 0.42, 0.16), IRON, M=at(0, 0, 3.1), taper=0.7)
    P.ivy(34, ((-0.25, -0.25, 0), (0.25, 0.25, 2)), size=0.13)


@piece("pylon1", "metal landmark", far=True, wind=0.1, note="A lattice mast for old wires, 11 m")
def _(P):
    H, w0, w1 = 9.4, 1.35, 0.32
    corner = lambda z, i: V(((w0 + (w1 - w0) * z / H) * (1 if i in (0, 3) else -1), (w0 + (w1 - w0) * z / H) * (1 if i < 2 else -1), z))
    rust = lambda m, t, i: mix(IRON, RUST, 0.7 if (i + int(m.z * 1.7)) % 3 == 0 else 0.15)
    for i in range(4):
        P.tube([corner(0, i), corner(H * 0.5, i), corner(H, i)], [0.09, 0.07, 0.05], rust, sides=4)
    levels = [0, 2.3, 4.3, 6.0, 7.5, 8.6, 9.4] if not kit.FAR else [0, 4.3, 9.4]
    for a, b in zip(levels, levels[1:]):
        for i in range(4):
            j = (i + 1) % 4
            P.tube([corner(a, i), corner(b, j)], [0.035, 0.035], rust, sides=3, caps=False)
            P.tube([corner(b, i), corner(b, j)], [0.035, 0.035], rust, sides=3, caps=False)
    for z, L in ((6.6, 2.7), (8.4, 2.1)):
        for s in (1, -1):
            w = w0 + (w1 - w0) * z / H
            for y in (w, -w):
                P.tube([(s * w, y, z), (s * L, 0, z + 0.25)], [0.045, 0.035], rust, sides=3, caps=False)
            P.tube([(s * w, 0, z + 0.9), (s * L, 0, z + 0.25)], [0.035, 0.03], rust, sides=3, caps=False)
            P.tube([(s * L, 0, z + 0.25), (s * L, 0, z - 0.25)], [0.07, 0.05], "#8fb8b0", sides=5)
    P.tube([(0, 0, H - 0.2), (0, 0, H + 1.4)], [0.07, 0.02], rust, sides=4)
    P.ivy(150, ((-1.5, -1.5, 0), (1.5, 1.5, 4)), size=0.24)


@piece("dish1", "metal landmark", far=True, wind=0.08, note="Half buried, grass grows in it")
def _(P):
    M = at(0, 0, 0.75, turn=(-0.75, 0.25, 0))
    n, rows = 14 if not kit.FAR else 8, [(0.0, 0.0), (0.7, 0.07), (1.35, 0.3), (1.95, 0.72)]
    ring = lambda r, z: [M @ V((math.cos(TAU * i / n) * r, math.sin(TAU * i / n) * r, z)) for i in range(n)]
    for (r0, z0), (r1, z1) in zip(rows, rows[1:]):
        a, b, a2, b2 = ring(r0, z0), ring(r1, z1), ring(r0, z0 - 0.07), ring(r1, z1 - 0.07)
        for i in range(n):
            j = (i + 1) % n
            c = mix("#d9d5c6", RUST, 0.5 if (i * 5 + int(r0 * 3)) % 9 == 0 else 0)
            P.poly([a[i], b[i], b[j], a[j]] if r0 else [a[0], b[i], b[j]], c)
            P.poly([a2[j], b2[j], b2[i], a2[i]] if r0 else [a2[0], b2[j], b2[i]], shade(c, -0.2))
            if r1 > 1.9:
                P.poly([b[i], b2[i], b2[j], b[j]], shade(c, -0.05))
    tip = M @ V((0, 0, 1.75))
    for k in range(3):
        a = TAU * k / 3 + 0.4
        P.tube([M @ V((math.cos(a) * 1.7, math.sin(a) * 1.7, 0.55)), tip], [0.035, 0.03], IRON, sides=4)
    P.add(P.hull_bm((0.16, 0.16, 0.2), 12, 0.05), IRON, M=at(*tip))
    for x, y, h in [(0, -0.3, 0.6), (0.4, -0.1, 0.5), (-0.4, -0.2, 0.55), (0.15, 0.15, 0.45), (-0.2, -0.55, 0.4)]:
        P.tuft(x, y - 0.1, 7, h, "#86ad50", 0.08, 0.14, z=0.42)
    for a in (0.4, 1.5, 2.8, 3.9, 5.1):
        P.rock((0.45, 0.35, 0.25), "#8a7a62", n=14, M=at(math.cos(a) * 1.7, math.sin(a) * 1.35, -0.02), top=MOSS)
    P.ivy(50, ((-2, -1.8, 0), (2, 1.8, 1.2)), size=0.17)


@piece("car1", "metal", far=True, note="A garden now")
def _(P):
    rust = lambda m, n: mix("#7f8c84", RUST, 0.85 if math.sin(m.x * 5.1 + m.z * 7) + math.sin(m.y * 4.3) > 0.2 else 0.15)
    P.broken((3.7, 1.55, 0.52), rust, M=at(0, 0, 0.26, turn=(0, 0.035, 0)), chips=0, bevel=0.12, vary=0.1)
    P.broken((0.95, 1.4, 0.12), rust, M=at(-1.3, 0, 0.77, turn=(0, -0.05, 0)), chips=0, bevel=0.05)
    P.broken((0.7, 1.4, 0.12), rust, M=at(1.45, 0, 0.72, turn=(0, 0.12, 0)), chips=0, bevel=0.05)
    for y in (-0.66, 0.66):  # posts and roof
        for x0, x1 in ((-0.85, -0.45), (0.25, 0.25), (1.15, 0.8)):
            P.tube([(x0, y, 0.76), (x1, y * 0.88, 1.32)], [0.05, 0.04], "#8d6a52", sides=4)
    P.broken((1.5, 1.28, 0.09), rust, M=at(0.17, 0, 1.3), chips=0, bevel=0.04)
    P.box((1.9, 1.24, 0.03), "#4a4038", M=at(0.15, 0, 0.77))
    for x in (-1.2, 1.15):
        for y in (-0.72, 0.72):
            P.tube([(x, y - 0.12 * (1 if y > 0 else -1), 0.24), (x, y + 0.08 * (1 if y > 0 else -1), 0.24)], [0.31, 0.29], "#3c3d42", sides=9, cap="#77706a")
    for y in (-0.52, 0.52):
        P.tube([(-1.83, y, 0.56), (-1.9, y, 0.56)], [0.13, 0.12], "#d8d3bd", sides=7)
    P.box((0.12, 1.5, 0.12), IRON, M=at(-1.88, 0, 0.28))
    for i in range(16 if not kit.FAR else 4):  # flowers inside
        a, r = i * 2.4, 0.17 * math.sqrt(i)
        o = V((0.15 + math.cos(a) * r * 1.2, math.sin(a) * r * 0.75, 0.8))
        P.tuft(o.x, o.y, 3, 0.24, "#7ba552", 0.07, 0.05, z=0.8)
        c, q = P.r.choice(("#fbf6ea", "#f3a7c0", "#f6d048", "#b69cf0", "#ef7a4a")), o + V((0, 0, P.u(0.16, 0.34)))
        for k in range(5):
            b = TAU * k / 5
            P.blade(q, q + V((math.cos(b) * 0.09, math.sin(b) * 0.09, 0.03)), 0.09, c, bend=0.5, paint=0, belly=0.65, fold=0.1, dark=0.1)
    P.ivy(42, ((-1.9, -0.9, 0), (1.9, 0.9, 1.1)), size=0.15)


@piece("pipe1", "metal stone", far=True, note="1.6 m wide. You can look through it")
def _(P):
    L, R, n = 3.6, 0.82, 12 if not kit.FAR else 7
    ring = lambda x, r: [V((x, math.cos(TAU * i / n) * r, R * 0.9 + math.sin(TAU * i / n) * r)) for i in range(n)]
    parts = [(-L / 2, R * 1.12), (-L / 2 + 0.3, R * 1.12), (-L / 2 + 0.3, R), (0, R), (L / 2 - 0.3, R), (L / 2 - 0.3, R * 1.12), (L / 2, R * 1.12)]
    rings, inner = [ring(x, r) for x, r in parts], [ring(x, R * 0.86) for x in (-L / 2, L / 2)]
    for a, b in zip(rings, rings[1:]):
        for i in range(n):
            j, up = (i + 1) % n, math.sin(TAU * (i + 0.5) / n)
            P.poly([a[i], a[j], b[j], b[i]], MOSS if up > 0.45 and P.u() < 0.75 else shade("#8f9388", P.u(-0.1, 0.05)))
    for i in range(n):
        j = (i + 1) % n
        P.poly([inner[0][j], inner[0][i], inner[1][i], inner[1][j]], "#565c58")
        P.poly([rings[0][j], rings[0][i], inner[0][i], inner[0][j]], "#a4a79c")
        P.poly([rings[-1][i], rings[-1][j], inner[1][j], inner[1][i]], "#a4a79c")
    P.ivy(46, ((-1.8, -1, 0.1), (1.8, 1, 1.8)), size=0.17)
    P.tuft(-1.95, 0.2, 7, 0.45, "#86ad50", 0.08, 0.12)
    P.tuft(1.9, -0.4, 7, 0.4, "#86ad50", 0.08, 0.12)


@piece("tank1", "metal landmark", far=True, wind=0.1, note="A water tank on legs, 6 m")
def _(P):
    rust = lambda m, t, i: mix("#8f9a94", RUST, 0.8 if (i * 3 + int(t * 5)) % 5 < 2 else 0.1)
    for i in range(4):
        a = TAU * i / 4 + 0.785
        P.tube([(math.cos(a) * 1.5, math.sin(a) * 1.5, 0), (math.cos(a) * 1.15, math.sin(a) * 1.15, 3.4)], [0.1, 0.09], IRON, sides=5)
        b = a + TAU / 4
        P.tube([(math.cos(a) * 1.38, math.sin(a) * 1.38, 1.1), (math.cos(b) * 1.2, math.sin(b) * 1.2, 2.9)], [0.035, 0.035], RUST, sides=3)
    P.tube([(0, 0, 3.3), (0, 0, 3.45), (0, 0, 5.2), (0, 0, 5.75)], [1.35, 1.5, 1.5, 0.15], rust, sides=12)
    P.tube([(0, 0, 0), (0, 0, 3.4)], [0.12, 0.12], RUST, sides=6)
    P.ivy(90, ((-1.6, -1.6, 3.2), (1.6, 1.6, 5.4)), size=0.22, low=False)
    for i in range(9 if not kit.FAR else 3):
        a = i * 0.7
        P.vine((math.cos(a) * 1.48, math.sin(a) * 1.48, 3.5), P.u(0.6, 2.2), leaf=0.18)


@piece("rails1", "metal", note="4 m of old track. Pieces lie end to end")
def _(P):
    for i in range(7):
        P.broken((1.7, 0.24, 0.12), mix("#6e5540", MOSS, 0.5 if i % 3 == 0 else 0), M=at(P.u(-0.05, 0.05), -1.8 + i * 0.6, 0, turn=(0, 0, P.u(-0.06, 0.06))), chips=1, bevel=0)
    for x in (-0.55, 0.55):
        P.box((0.07, 4.0, 0.12), RUST, M=at(x, 0, 0.11))
        P.box((0.12, 4.0, 0.03), "#b9785a", M=at(x, 0, 0.22))
    for i in range(6):
        P.tuft(P.u(-0.4, 0.4), -1.7 + i * 0.65, 5, 0.3, "#86ad50", 0.07, 0.08)


def road(P, broken):
    for i in range(3):
        for k in range(2):
            z = -0.05 + (P.u(0, 0.14) if broken else P.u(0, 0.03))
            P.broken((1.94, 1.94, 0.16), shade("#7d7f80", P.u(-0.06, 0.06)), M=at(-2 + i * 2, -1 + k * 2, z, turn=(P.u(-0.07, 0.07) * broken, P.u(-0.07, 0.07) * broken, P.u(-0.03, 0.03) * (1 + broken))), chips=2, bevel=0.02)
    for i in range(3):
        P.box((0.85, 0.13, 0.02), "#d9cfa0", M=at(-2 + i * 2, 0.02, 0.13 if not broken else 0.17))
    for i in range(9):
        P.tuft(-2.9 + i * 0.72, P.r.choice((-0.02, -1.98, 1.95)) + P.u(-0.08, 0.08), 5, 0.28, "#86ad50", 0.07, 0.07)


piece("road1", "stone", note="6 × 4 m of cracked road. Pieces lie end to end")(lambda P: road(P, 0))
piece("road2", "stone", note="Lifted by roots")(lambda P: road(P, 1))


@piece("sign1", "metal small", note="Nothing left to read")
def _(P):
    for x in (-0.75, 0.75):
        P.tube([(x, 0, 0), (x + 0.05, 0.06, 2.1)], [0.05, 0.045], IRON, sides=5)
    P.broken((2.0, 0.07, 1.0), lambda m, n: mix("#5f8f86", RUST, 0.8 if math.sin(m.x * 4) + math.sin(m.z * 6) > 0.7 else 0.08), M=at(0.03, -0.02, 1.25, turn=(0.04, 0.05, 0)), chips=3, bevel=0.0)
    P.box((1.7, 0.03, 0.05), "#dcd8c4", M=at(0.03, -0.075, 1.35, turn=(0.04, 0.05, 0)))
    P.ivy(40, ((-1, -0.2, 0), (1, 0.2, 1.9)), size=0.15)


@piece("container1", "metal", far=True, note="A box for freight, half open")
def _(P):
    L, W, H, c = 4.4, 1.9, 2.0, "#c0703c"
    P.box((L, W, 0.12), "#6b4a36", M=at(0, 0, 0))
    ribs = 16 if not kit.FAR else 4
    for s in (1, -1):
        for i in range(ribs):
            x = -L / 2 + L * (i + 0.5) / ribs
            P.box((L / ribs, 0.08, H - 0.1), mix(c, "#7a4630", 0.55 if i % 5 == 2 else (0.12 if i % 2 else 0)), M=at(x, s * (W / 2 - (0.05 if i % 2 else 0.0)), 0.1))
    P.box((L + 0.05, W + 0.05, 0.1), lambda m, n: MOSS if n.z > 0.8 else c, M=at(0, 0, H))
    P.box((0.08, W, H - 0.1), c, M=at(-L / 2, 0, 0.1))
    P.box((0.07, W / 2, H - 0.15), shade(c, -0.1), M=at(L / 2 + 0.4, W / 2 + 0.2, 0.1, turn=(0, 0, 0.95)))
    for x in (-L / 2, L / 2):
        for y in (-W / 2, W / 2):
            P.box((0.12, 0.12, H + 0.08), shade(c, -0.22), M=at(x, y, 0))
    P.ivy(100, ((-2.3, -1.1, 0.4), (2.3, 1.1, 2.4)), size=0.2, low=False)
    P.tuft(0.6, 0, 8, 0.5, "#86ad50", 0.09, 0.2, z=2.08)
    P.tuft(-1.1, 0.3, 8, 0.4, "#86ad50", 0.09, 0.2, z=2.08)


piece("rubble1", "stone small")(lambda P: (rubble(P, 11, 0, 0, 1.6, 1.3, size=0.32), rods(P, [((0.1, 0, 0.2), (0.4, 0.2, 1), 0.7), ((-0.3, 0.2, 0.15), (-0.5, 0, 1), 0.5)]), P.tuft(0.5, -0.4, 6, 0.36, "#86ad50", 0.08, 0.1)))


@piece("rubble2", "stone", far=True, note="A hill of old blocks")
def _(P):
    for i in range(12):
        a, r = i * 2.4, 0.42 * math.sqrt(i)
        s = P.u(0.7, 1.2)
        P.broken((s * 1.5, s, s * 0.7), mossy(shade(CONCRETE, P.u(-0.1, 0.08)), 0.75), M=at(math.cos(a) * r, math.sin(a) * r, max(-0.1, 0.75 - r * 0.55), turn=(P.u(-0.4, 0.4), P.u(-0.4, 0.4), a)), chips=4)
    rods(P, [((0.3, 0, 1.0), (0.4, 0.2, 1), 0.9), ((-0.5, 0.2, 0.9), (-0.5, 0, 1), 0.8), ((0.9, -0.5, 0.5), (0.9, -0.4, 0.6), 0.7)])
    P.ivy(60, ((-1.7, -1.7, 0), (1.7, 1.7, 1.4)), size=0.2)


@piece("barrels1", "metal small")
def _(P):
    for x, y, c, t in [(0, 0, "#4f8a86", 0), (0.62, 0.18, "#c98a3a", 0)]:
        P.tube([(x, y, 0), (x, y, 0.28), (x, y, 0.3), (x, y, 0.58), (x, y, 0.6), (x, y, 0.88)], [0.27, 0.27, 0.29, 0.27, 0.29, 0.27], lambda m, q, i, c=c: mix(c, RUST, 0.75 if (i * 3 + int(q * 5)) % 7 < 2 else 0), sides=9)
    P.tube([(0.1, -0.72, 0.27), (0.95, -0.6, 0.27)], [0.27, 0.27], lambda m, q, i: mix("#4f8a86", RUST, 0.7 if i % 3 == 0 else 0.1), sides=9)
    P.ivy(18, ((-0.3, -0.9, 0), (1, 0.4, 0.8)), size=0.13)


@piece("fallensat1", "metal landmark", far=True, note="Came down from high above, long ago")
def _(P):
    M = at(0, 0, 0.35, turn=(0.35, 0.3, 0.4))
    P.box((1.0, 1.0, 1.3), lambda m, n: mix("#c9a45c", "#8f8a80", 0.7 if math.sin(m.z * 7 + m.x * 5) > 0.3 else 0), M=M, bevel=0.06)
    P.tube([M @ V((0, 0, 1.3)), M @ V((0, 0, 1.7))], [0.12, 0.12], IRON, sides=6)
    P.tube([M @ V((0, 0, 1.6)), M @ V((0, 0, 1.75)), M @ V((0, 0, 1.95))], [0.15, 0.5, 0.75], "#d9d5c6", sides=9)
    for s, L in ((1, 2), (-1, 1)):
        P.tube([M @ V((s * 0.5, 0, 0.7)), M @ V((s * 0.8, 0, 0.7))], [0.05, 0.05], IRON, sides=4)
        for k in range(L):
            for q in range(3 if not kit.FAR else 1):
                w = 0.36 if not kit.FAR else 1.1
                P.box((0.9, 0.05, w - 0.03), shade("#33508c", 0.06 * ((q + k) % 2)), M=M @ at(s * (1.27 + k * 0.95), 0, 0.15 + q * w))
            P.box((0.94, 0.03, 1.12), "#b9b6aa", M=M @ at(s * (1.27 + k * 0.95), 0.03, 0.13))
    for i in range(9):
        a = i * 0.7
        P.rock((0.5, 0.4, 0.28 * P.u(0.6, 1.3)), "#7d7060", n=14, M=at(math.cos(a) * 1.5, math.sin(a) * 1.3, -0.04), top=MOSS)
    P.ivy(50, ((-1.4, -1.2, 0), (2, 1.2, 1.4)), size=0.17)
