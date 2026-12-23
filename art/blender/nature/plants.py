"""Grass, flowers, bushes, mushrooms, water plants, dry plants and crops."""

import math

import kit
from kit import TAU, Piece, V, at, bend_line, mix, shade
from trees import SPOTS, cap

STEM, GRASS = "#5d8a3c", "#86ad50"
PIECES = []


def piece(name, tags, **more):
    def keep(make):
        PIECES.append((Piece(name, tags, **more), make))
        return make
    return keep


# ---- Grass ------------------------------------------------------------------------------------------
# Few facets: there are thousands of these at once.
piece("tuft1", "meadow forest grass", leaves="grass", wind=0.10, leafy=True)(lambda P: P.tuft(0, 0, 6, 0.42, GRASS, 0.09, 0.08))
piece("tuft2", "meadow forest grass", leaves="grass", wind=0.10, leafy=True)(lambda P: P.tuft(0, 0, 8, 0.3, GRASS, 0.08, 0.14, lean=0.55))
piece("sprig1", "meadow forest grass", leaves="grass", wind=0.06, leafy=True)(lambda P: P.tuft(0, 0, 4, 0.2, GRASS, 0.07, 0.07, lean=0.5))
piece("tallgrass1", "meadow marsh grass", leaves="grass", wind=0.22, leafy=True)(lambda P: P.tuft(0, 0, 7, 0.95, "#6d9f47", 0.1, 0.2, lean=0.25))
piece("drygrass1", "dry coast ash grass", leaves="dry", wind=0.14, leafy=True)(lambda P: P.tuft(0, 0, 8, 0.6, "#c9b262", 0.055, 0.1, lean=0.42))
piece("frostgrass1", "snow grass", wind=0.05, leafy=True)(lambda P: P.tuft(0, 0, 7, 0.34, "#bcd3dc", 0.07, 0.1, lean=0.4))


@piece("feathergrass1", "dry coast garden grass", leaves="dry", wind=0.28, leafy=True)
def _(P):
    P.tuft(0, 0, 7, 0.7, "#a8b060", 0.05, 0.1, lean=0.4)
    for i in range(5):
        a, h = TAU * i / 5 + 0.3, P.u(0.95, 1.35)
        o, d = V((math.cos(a) * 0.05, math.sin(a) * 0.05, 0)), V((math.cos(a), math.sin(a), 0))
        P.tube([o, o + d * 0.1 + V((0, 0, h * 0.7))], [0.008, 0.006], "#b9ae72", sides=3, bend=(0, 0.6), caps=False)
        q = o + d * 0.1 + V((0, 0, h * 0.66))
        P.blade(q, q + d * 0.2 + V((0, 0, 0.42)), 0.11, "#f1e4c4", bend=1, paint=0, dark=0.1, segs=2)


@piece("wheat1", "farm grass", wind=0.18, leafy=True)
def _(P):
    for i in range(7):
        a, h, r = i * 2.4, P.u(0.72, 0.95), 0.05 + 0.022 * i
        o, d = V((math.cos(a) * r, math.sin(a) * r, 0)), V((math.cos(a), math.sin(a), 0))
        t = o + d * 0.07 + V((0, 0, h))
        P.tube([o, t], [0.009, 0.007], "#c9a84e", sides=3, bend=(0, 0.8), caps=False)
        P.add(P.hull_bm((0.032, 0.032, 0.11), 10, 0.1), "#e8c25a", bend=0.9, M=at(t.x, t.y, t.z + 0.06, turn=(P.u(-0.2, 0.2), P.u(-0.2, 0.2), 0)))
        if i % 2:
            P.blade(o + V((0, 0, h * 0.3)), o + d * 0.24 + V((0, 0, h * 0.55)), 0.04, "#d3b55c", bend=0.7, paint=0)


@piece("clover1", "meadow forest grass", leaves="grass", wind=0.03, leafy=True)
def _(P):
    for i in range(9):
        a, r = i * 2.4, 0.045 * math.sqrt(i) * 1.6
        o = V((math.cos(a) * r, math.sin(a) * r, P.u(0.05, 0.1)))
        for k in range(3):
            b = a + k * TAU / 3
            P.blade(o, o + V((math.cos(b) * 0.075, math.sin(b) * 0.075, 0.012)), 0.08, "#6fa04a", bend=0.5, fold=0.15, belly=0.65, dark=0.2)


# ---- Flowers -----------------------------------------------------------------------------------------
def stem(P, h, lean=0.03, w=0.012, a=0.0, o=(0, 0)):
    base = V((o[0], o[1], 0))
    top = base + V((math.cos(a) * lean, math.sin(a) * lean, h))
    P.tube([base, top] if kit.FAR else [base, base.lerp(top, 0.5) + V((lean * 0.4, 0, 0)), top], [w, w * 0.8], STEM, sides=3, bend=(0, 0.9), caps=False)
    return top


def petals(P, c, n, r, color, w=0.6, up=0.15, belly=0.62, spin=0.0, tilt=V((0, 0, 1)), dark=0.16, paint=0.0):
    if kit.FAR:
        n, w = max(3, n // 2), w * 1.7
    q = tilt.to_track_quat("Z", "Y")
    for i in range(n):
        a = TAU * i / n + spin
        d = q @ V((math.cos(a), math.sin(a), up))
        side = q @ V((-math.sin(a), math.cos(a), 0))
        P.blade(c, c + d * r, r * w, color, bend=0.9, paint=paint, fold=0.12, belly=belly, side=side, dark=dark)


def leaves_low(P, n, L, color=STEM, w=0.3, o=(0, 0), up=0.6):
    n = 2 if kit.FAR else n
    for i in range(n):
        a = TAU * i / n + P.u(-0.4, 0.4)
        P.blade((o[0], o[1], 0.01), (o[0] + math.cos(a) * L, o[1] + math.sin(a) * L, L * up), L * w, color, bend=0.4, paint=0, droop=0.12)


@piece("daisy1", "meadow garden flower", far=True, wind=0.05, leafy=True)
def _(P):
    for x, y, h, k in [(0, 0, 0.36, 1), (0.13, 0.07, 0.27, 0.85), (-0.1, 0.1, 0.22, 0.75)]:
        t = stem(P, h, a=x * 9, o=(x, y))
        n = V((0.2 + x, -0.35, 1)).normalized()
        petals(P, t, 8, 0.085 * k, "#fbf6ea", w=0.55, tilt=n)
        P.add(P.hull_bm((0.028 * k, 0.028 * k, 0.018 * k), 9, 0.05), "#f2b632", bend=0.9, M=at(t.x, t.y, t.z + 0.012))
    leaves_low(P, 4, 0.13)


@piece("poppy1", "meadow flower", far=True, wind=0.06, leafy=True)
def _(P):
    for x, y, h, k in [(0, 0, 0.44, 1), (0.14, -0.05, 0.33, 0.85), (-0.1, 0.09, 0.27, 0.6)]:
        t = stem(P, h, lean=0.05, a=y * 20, o=(x, y))
        petals(P, t, 5, 0.1 * k, "#e2452f", w=1.05, up=0.65, belly=0.75, spin=x * 9)
        P.add(P.hull_bm((0.024 * k,) * 3, 8, 0.05), "#33292e", bend=0.9, M=at(t.x, t.y, t.z + 0.028))
    leaves_low(P, 5, 0.16, w=0.22)


@piece("tulip1", "garden flower", far=True, wind=0.05, leafy=True)
def _(P):
    for x, y, h, c in [(0, 0, 0.42, "#f08a3c"), (0.13, 0.06, 0.36, "#f2c23e"), (-0.12, 0.05, 0.33, "#d95a86")]:
        t = stem(P, h, lean=0.015, w=0.015, o=(x, y))
        P.add(P.hull_bm((0.05, 0.05, 0.075), 14, 0.04, flat=-0.7), c, bend=0.9, M=at(t.x, t.y, t.z + 0.045))
        petals(P, t + V((0, 0, 0.03)), 5, 0.12, shade(c, 0.08), w=0.6, up=2.6, belly=0.55)
        for s in (0.5, 3.6):
            P.blade((x, y, 0), (x + math.cos(s) * 0.1, y + math.sin(s) * 0.1, 0.3), 0.06, "#5f9350", bend=0.5, paint=0)


@piece("sunflower1", "garden farm flower", wind=0.08, leafy=True)
def _(P):
    t = stem(P, 1.35, lean=0.06, w=0.026, a=-1.57)
    n = V((0.1, -1, 0.35)).normalized()
    c = t + n * 0.03
    petals(P, c, 13, 0.25, "#f5bd2f", w=0.42, up=0.08, tilt=n)
    petals(P, c + n * 0.015, 11, 0.19, "#ffd44a", w=0.4, up=0.2, tilt=n, spin=0.2)
    q = n.to_track_quat("Z", "Y").to_euler()
    P.add(P.hull_bm((0.105, 0.105, 0.045), 18, 0.04), "#6d4527", bend=0.9, M=at(*(c + n * 0.03), turn=q))
    for i in range(6):
        a, z = i * 2.4, 0.25 + i * 0.15
        P.blade((0, 0, z), (math.cos(a) * 0.32, math.sin(a) * 0.32, z + 0.1), 0.2, "#6a9a45", bend=0.6, paint=0, droop=0.12)


@piece("lavender1", "garden dry flower", far=True, wind=0.07, leafy=True)
def _(P):
    P.tuft(0, 0, 6, 0.26, "#7d9a72", 0.03, 0.08, lean=0.5)
    for i in range(0, 9, 2 if kit.FAR else 1):
        a, h = i * 2.4, P.u(0.36, 0.5)
        r = 0.05 + 0.012 * i
        o, t = V((math.cos(a) * 0.03, math.sin(a) * 0.03, 0)), V((math.cos(a) * r * 1.3, math.sin(a) * r * 1.3, h))
        P.tube([o, t], [0.006, 0.005], "#7d9a72", sides=3, bend=(0, 0.9), caps=False)
        for k in range(3):
            P.add(P.hull_bm((0.024 - 0.004 * k,) * 2 + (0.03,), 7, 0.1), ("#8d6fd0", "#a184de", "#b79cea")[k], bend=0.95, M=at(t.x, t.y, t.z - 0.06 + k * 0.045))


@piece("foxglove1", "forest garden flower", far=True, wind=0.08, leafy=True)
def _(P):
    t = stem(P, 0.95, lean=0.05, w=0.018)
    for i in range(0, 13, 2 if kit.FAR else 1):
        k = i / 12
        a, z = i * 2.4, 0.38 + k * 0.56
        s = 0.062 * (1 - k * 0.62)
        d = V((math.cos(a), math.sin(a), 0))
        p = V((0.05 * z, 0, z)) + d * s * 0.6
        P.tube([p, p + d * s * 1.5 + V((0, 0, -s * 1.1))], [s * 0.35, s * 0.72], mix("#d06ab4", "#f0b8dc", k), sides=5, bend=0.8, cap="#f9e3f0")
    leaves_low(P, 6, 0.24, w=0.42, up=0.5)


@piece("bluebell1", "forest flower", far=True, wind=0.05, leafy=True)
def _(P):
    for x, y, h, a in [(0, 0, 0.36, 0.2), (0.1, 0.08, 0.3, 2.2), (-0.09, 0.06, 0.28, 4.2)]:
        d = V((math.cos(a), math.sin(a), 0))
        o = V((x, y, 0))
        line = bend_line([o, o + V((0, 0, h * 0.75)) + d * 0.02, o + d * 0.13 + V((0, 0, h))], 2)
        P.tube(line, [0.01, 0.007], STEM, sides=3, bend=(0, 0.8), caps=False)
        for k in range(1, 4, 2) if kit.FAR else range(4):
            q = line[2 + (k + 1) // 2] + d * 0.012 * k
            P.tube([q, q + d * 0.02 + V((0, 0, -0.03)), q + d * 0.03 + V((0, 0, -0.065))], [0.008, 0.022, 0.03], "#6f86e6", sides=5, bend=0.9, cap="#dfe6ff")
    leaves_low(P, 6, 0.2, w=0.16, up=0.9)


@piece("flowerpatch1", "meadow garden flower", far=True, wind=0.05, leafy=True, note="A round bed of small flowers, for filling space")
def _(P):
    for i in range(0, 11, 2 if kit.FAR else 1):
        a, r = i * 2.4, 0.14 * math.sqrt(i)
        o = (math.cos(a) * r, math.sin(a) * r)
        t = stem(P, P.u(0.12, 0.24), lean=0.02, w=0.009, o=o)
        petals(P, t, 5, P.u(0.05, 0.07), P.r.choice(("#fbf6ea", "#f3b7ca", "#f6d860", "#c3b2ec")), w=0.85, up=0.25, spin=i)
        if not kit.FAR:
            P.tuft(o[0], o[1], 3, 0.13, GRASS, 0.05, 0.05)


@piece("frostflower1", "snow night flower", wind=0.03, leafy=True, note="Glows softly")
def _(P):
    t = stem(P, 0.3, lean=0.02, w=0.014)
    for k, (r, u) in enumerate([(0.15, 0.25), (0.11, 0.7), (0.07, 1.6)]):
        q = 6
        for i in range(q):
            a = TAU * i / q + k * 0.5
            P.blade(t + V((0, 0, k * 0.012)), t + V((math.cos(a) * r, math.sin(a) * r, r * u)), r * 0.5, ("#9fd8f4", "#c6ecff", "#f2fdff")[k], bend=0.6, paint=0, glow=0.25 + 0.2 * k, dark=0.1)
    leaves_low(P, 5, 0.16, "#8fb6c4", w=0.3)


# ---- Bushes, ferns, creepers -----------------------------------------------------------------------------
def bush(P, blobs, color, n=24):
    for x, y, z, s in blobs:
        P.leaves_blob((x, y, z), (s, s * 0.95, s * 0.82), color, n=n, bend=0.25, flat=-0.75, turn=(0, 0, P.u(0, 6)))


piece("bush1", "forest meadow garden small", leaves="green", wind=0.08, far=True)(lambda P: bush(P, [(0, 0, 0.5, 0.66), (0.62, 0.1, 0.36, 0.48), (-0.55, -0.12, 0.4, 0.52), (0.1, -0.42, 0.3, 0.38)], "#6c9a4a"))
def leafbush(P, blobs, color):
    """Clusters with loose leaves that break the outline."""
    bush(P, blobs, color, n=16)
    bvh = P.tree()
    for i in range(70 if not kit.FAR else 0):
        a, z = i * 2.4, P.u(0.1, 1.5)
        hit, n, _, _ = bvh.find_nearest(V((math.cos(a) * 1.5, math.sin(a) * 1.5, z)))
        if hit.z < 0.06:
            continue
        d = (n + V((P.u(-0.7, 0.7), P.u(-0.7, 0.7), P.u(0, 0.8)))).normalized()
        P.blade(hit - n * 0.04, hit + d * P.u(0.16, 0.26), 0.13, mix(color, "#a9cc62", P.u(0, 0.5)), bend=0.5, dark=0.2)


piece("bush2", "forest meadow small", leaves="green", wind=0.08, far=True, leafy=True)(lambda P: leafbush(P, [(0, 0, 0.78, 0.4), (0.38, 0.12, 0.5, 0.37), (-0.36, 0.1, 0.52, 0.38), (0.1, -0.36, 0.42, 0.36), (-0.12, 0.38, 0.4, 0.34), (0.6, -0.12, 0.25, 0.28), (-0.6, -0.14, 0.24, 0.29)], "#7ba552"))


@piece("berrybush1", "forest garden small", leaves="green", wind=0.06)
def _(P):
    bush(P, [(0, 0, 0.45, 0.58), (0.42, 0.1, 0.33, 0.42), (-0.4, 0.02, 0.35, 0.45)], "#5f8f4d")
    bvh = P.tree()
    for i in range(26):
        a, z = i * 2.4, P.u(0.2, 0.95)
        hit, n, _, _ = bvh.find_nearest(V((math.cos(a) * 1.2, math.sin(a) * 0.9, z)))
        P.add(P.hull_bm((0.042,) * 3, 8, 0.03), "#d8324a" if i % 4 else "#ef6a62", bend=0.25, M=at(*(hit + n * 0.012)))


@piece("hedge1", "garden ruin small", leaves="green", wind=0.03, far=True, note="2 m long. Stands end to end")
def _(P):
    for k, x in enumerate((-0.72, -0.24, 0.24, 0.72)):
        P.leaves_blob((x, P.u(-0.03, 0.03), 0.45), (0.42, 0.36, 0.52 + 0.03 * (k % 2)), "#5f8f4d", n=24, bend=0.2, flat=-0.85, turn=(0, 0, P.u(-0.4, 0.4)))


def fern(P, n, L, color):
    for i in range(n):
        a, k = TAU * i / n + P.u(-0.2, 0.2), P.u(0.8, 1.12)
        d, s = V((math.cos(a), math.sin(a), 0)), V((-math.sin(a), math.cos(a), 0))
        line = [d * 0.03, d * L * 0.4 * k + V((0, 0, L * 0.62 * k)), d * L * 0.85 * k + V((0, 0, L * 0.62 * k)), d * L * 1.2 * k + V((0, 0, L * 0.3 * k))]
        line = bend_line(line, 3)
        m = len(line) - 1
        for q in range(1, m + 1):  # pairs of small leaves along a bent rib
            t = q / m
            w = L * 0.36 * math.sin(math.pi * min(1, t * 0.9 + 0.12)) ** 0.8
            f = (line[q] - line[q - 1]).normalized()
            for e in (1, -1):
                tip = line[q - 1] + s * e * w + f * w * 0.55 - V((0, 0, w * 0.22))
                P.poly([line[q - 1], line[q], tip][::e], shade(color, -0.18 + 0.24 * t - (0.1 if e < 0 else 0)), bend=0.2 + 0.7 * t, paint=0.72 + 0.26 * t, soft=1, vary=0.08)


piece("fern1", "forest marsh small", leaves="green", wind=0.09, leafy=True)(lambda P: fern(P, 9, 0.55, "#6fa04a"))
piece("fern2", "forest marsh small", leaves="green", wind=0.12, leafy=True)(lambda P: fern(P, 7, 0.95, "#5f9446"))


@piece("bigleaf1", "forest marsh small", leaves="green", wind=0.08, leafy=True)
def _(P):
    for i in range(7):
        a, L = i * 2.4, P.u(0.5, 0.85)
        d = V((math.cos(a), math.sin(a), 0))
        k = d * L * 0.45 + V((0, 0, L * 0.75))
        P.tube([d * 0.03, k], [0.016, 0.01], "#5f8a44", sides=3, bend=(0, 0.4), caps=False)
        P.blade(k, k + d * L * 0.7 - V((0, 0, L * 0.12)), L * 0.62, "#5f9a52", bend=0.8, belly=0.38, droop=0.1, segs=2, dark=0.2, fold=0.2)


@piece("bramble1", "forest ash small", leaves="autumn", wind=0.04, leafy=True, note="Thorns")
def _(P):
    for i in range(12 if not kit.FAR else 5):  # canes that arch over each other and root again
        a, r, h = i * 2.4, P.u(0.35, 0.75), P.u(0.35, 0.75)
        c, d = V((math.cos(a) * 0.25, math.sin(a) * 0.25, 0)), V((math.cos(a + 1.1), math.sin(a + 1.1), 0))
        s = V((-d.y, d.x, 0)) * P.u(-0.3, 0.3)
        line = bend_line([c - d * r, c - d * r * 0.62 + V((0, 0, h * 0.8)), c + s + V((0, 0, h)), c + d * r * 0.7 + V((0, 0, h * 0.62)), c + d * r * 1.1], 2)
        P.tube(line, [0.026, 0.012], "#7a4a4c", sides=4, bend=0.1, caps=False)
        for k in range(1, len(line) - 1):
            o = V((P.u(-1, 1), P.u(-1, 1), P.u(-0.2, 1))).normalized()
            P.tube([line[k], line[k] + o * 0.07], [0.014, 0], "#c49a84", sides=3, caps=False)
            for e in (1, -1):
                o = V((P.u(-1, 1), P.u(-1, 1), P.u(0, 0.8))).normalized()
                P.blade(line[k], line[k] + o * 0.17, 0.12, mix("#8f5a3c", "#6f7a3c", P.u(0, 0.8)), bend=0.5, paint=0.85)


def curtain(P, w, h, strands, color, leaf=0.12):
    for i in range(strands):
        x = -w / 2 + w * (i + 0.5) / strands + P.u(-0.05, 0.05)
        P.vine((x, P.u(-0.04, 0.04), h), h * P.u(0.45, 0.95), color=color, leaf=leaf)


piece("ivycurtain1", "ruin forest vine", leaves="green", wind=0.16, leafy=True, note="Hangs from 2.2 m: put it over an edge or a gap")(lambda P: curtain(P, 1.6, 2.2, 9, "#5c8a3e"))
piece("vine1", "ruin forest vine", leaves="green", wind=0.2, leafy=True, note="One strand, 2.5 m")(lambda P: curtain(P, 0.05, 2.5, 1, "#5c8a3e"))


@piece("ivypatch1", "ruin forest vine", leaves="green", wind=0.02, leafy=True, note="Lies flat. Lean it to put it on a wall")
def _(P):
    for i in range(90):  # an uneven mat: some arms reach further than others
        a = i * 2.4
        r = 0.075 * math.sqrt(i) * (1 + 0.32 * math.sin(a * 3 + 1) + 0.18 * math.sin(a * 5))
        o = V((math.cos(a) * r * 1.2, math.sin(a) * r, 0.05 - 0.04 * r + P.u(0, 0.04)))
        b = a + P.u(-0.6, 0.6)
        P.blade(o, o + V((math.cos(b), math.sin(b), 0.18)) * P.u(0.17, 0.25), P.u(0.16, 0.22), mix("#4f7f3a", "#8fae4a", P.u(0, 0.7)), bend=0.3, belly=0.36, fold=0.2, dark=0.12)


@piece("moss1", "forest marsh ruin small", leaves="green")
def _(P):
    for i in range(6):
        a, r = i * 2.4, 0.16 * math.sqrt(i)
        s = P.u(0.14, 0.26)
        P.leaves_blob((math.cos(a) * r, math.sin(a) * r, 0.0), (s, s, s * 0.45), "#7aa848", n=18, bend=0, flat=-0.1)


@piece("leafpile1", "forest autumn small", leaves="autumn", wind=0.01, leafy=True)
def _(P):
    for i in range(40):
        a, r = i * 2.4, 0.085 * math.sqrt(i)
        z = 0.2 * (1 - (r / 0.6) ** 2) + P.u(0, 0.04)
        b = P.u(0, TAU)
        o = V((math.cos(a) * r, math.sin(a) * r, max(0.01, z)))
        P.blade(o, o + V((math.cos(b), math.sin(b), P.u(-0.15, 0.5))) * 0.16, 0.12, P.r.choice(("#d9772f", "#e8a83a", "#c4502c", "#b3743a")), bend=0.1, paint=0.95, dark=0.1)


# ---- Mushrooms ----------------------------------------------------------------------------------------
def shroom(P, x, y, h, r, color, under="#efe4cf", stalk="#efe4cf", glow=0.0, spots=None, tall=0.75, tilt=0.0):
    P.tube([(x * 0.8, y * 0.8, 0), (x, y, h)], [r * 0.32, r * 0.22], stalk, sides=6)
    cap(P, (x, y, h - r * 0.05), r, r * tall, color, under, glow=glow, spots=spots, sides=8, bend=0, tilt=(tilt, -tilt, 0))


@piece("mushroom1", "forest small")
def _(P):
    for x, y, h, r, t in [(0, 0, 0.26, 0.17, 0.05), (0.2, 0.08, 0.16, 0.11, 0.2), (-0.15, 0.12, 0.12, 0.085, -0.2)]:
        shroom(P, x, y, h, r, "#c8402f", spots=SPOTS, tilt=t)


@piece("mushroom2", "forest small")
def _(P):
    for x, y, h, r, t in [(0, 0, 0.17, 0.15, 0.1), (0.19, -0.04, 0.11, 0.11, 0.1), (-0.17, 0.05, 0.13, 0.12, -0.1), (0.05, 0.18, 0.09, 0.08, 0), (-0.05, -0.17, 0.07, 0.07, 0.2)]:
        shroom(P, x, y, h, r, "#b98a58", stalk="#e3d2b4", tall=0.6, tilt=t)


@piece("shelfmushroom1", "forest small", note="Grows on a trunk: the flat side is at the back")
def _(P):
    for x, z, r in [(0, 0.1, 0.2), (0.12, 0.3, 0.15), (-0.08, 0.48, 0.12)]:
        n = 7
        rim = [V((x + math.cos(math.pi * i / n) * r, -math.sin(math.pi * i / n) * r * 0.9, z)) for i in range(n + 1)]
        top, low = V((x, 0, z + r * 0.3)), V((x, 0, z - r * 0.18))
        for i in range(n):
            P.poly([rim[i + 1], rim[i], top], shade("#d08a44", 0.1 if i % 2 else 0))
            P.poly([rim[i], rim[i + 1], low], "#f0dfba")


@piece("glowshroom1", "night marsh small", note="Glows")
def _(P):
    for x, y, h, r, t in [(0, 0, 0.42, 0.16, 0.06), (0.2, 0.06, 0.28, 0.12, 0.2), (-0.17, 0.08, 0.32, 0.11, -0.15), (0.03, -0.17, 0.18, 0.08, 0.1)]:
        shroom(P, x, y, h, r, "#3fb8c8", under="#c4fff2", stalk="#cfe6ee", glow=0.45, spots=SPOTS[:3], tall=1.0, tilt=t)


# ---- Near and in water ------------------------------------------------------------------------------------
@piece("reeds1", "marsh water grass", leaves="light", wind=0.2, leafy=True)
def _(P):
    P.tuft(0, 0, 9, 1.25, "#7fa05c", 0.06, 0.2, lean=0.16)


@piece("cattail1", "marsh water grass", leaves="light", wind=0.18, leafy=True)
def _(P):
    P.tuft(0, 0, 6, 1.0, "#7fa05c", 0.055, 0.14, lean=0.2)
    for i in range(4):
        a, h = i * 1.9, P.u(1.0, 1.4)
        o, t = V((math.cos(a) * 0.1, math.sin(a) * 0.1, 0)), V((math.cos(a) * 0.17, math.sin(a) * 0.17, h))
        P.tube([o, t], [0.014, 0.01], "#7f9a5c", sides=3, bend=(0, 0.9), caps=False)
        P.tube([o.lerp(t, 0.74), o.lerp(t, 0.94)], [0.042, 0.038], "#7a4c2c", sides=6, bend=(0.7, 0.85))


def pad(P, x, y, r, a, color="#62a068"):
    n = 9
    rim = [V((x + math.cos(a + 0.25 + (TAU - 0.5) * i / n) * r, y + math.sin(a + 0.25 + (TAU - 0.5) * i / n) * r, 0.022 if i % 2 else 0.035)) for i in range(n + 1)]
    for i in range(n):
        P.poly([(x, y, 0.012), rim[i], rim[i + 1]], shade(color, 0.08 if i % 2 else -0.06), paint=0.95 if i % 2 else 0.8, soft=1)


@piece("lilypad1", "water marsh", leaves="light", leafy=True)
def _(P):
    pad(P, 0, 0, 0.34, 0.5)
    pad(P, 0.5, 0.22, 0.22, 2.4)
    pad(P, 0.12, 0.52, 0.17, 4.0)


@piece("lotus1", "water marsh flower", leafy=True)
def _(P):
    pad(P, 0.1, 0.05, 0.36, 0.9)
    c = V((-0.05, -0.05, 0.05))
    for n, r, u, col in ((8, 0.2, 0.35, "#f2a6c4"), (7, 0.16, 0.9, "#f8c6d8"), (5, 0.11, 2.0, "#fde4ec")):
        petals(P, c, n, r, col, w=0.5, up=u, belly=0.55, spin=n)
    P.add(P.hull_bm((0.035, 0.035, 0.05), 9, 0.05), "#f2c23e", M=at(c.x, c.y, c.z + 0.05))


@piece("seaweed1", "coast water", wind=0.12, leafy=True)
def _(P):
    for i in range(6):
        a = i * 1.1
        line = [V((math.cos(a) * 0.06, math.sin(a) * 0.06, 0))]
        for k in range(1, 5):
            line.append(line[0] + V((math.cos(a) * 0.05 * k + math.sin(k * 2 + i) * 0.07, math.sin(a) * 0.05 * k + math.cos(k * 2 + i) * 0.07, k * P.u(0.15, 0.21))))
        s = V((-math.sin(a), math.cos(a), 0))
        for k in range(4):
            w0, w1 = 0.055 * (k > 0), 0.055 * (k < 3)
            P.poly([line[k] - s * w0, line[k] + s * w0, line[k + 1] + s * w1, line[k + 1] - s * w1], mix("#3f6b4a", "#7fae5a", k / 4), bend=lambda p: p.z, soft=1)


@piece("driftwood1", "coast small wood")
def _(P):
    P.tube(bend_line([(-1.1, 0.1, 0.08), (-0.3, -0.05, 0.2), (0.5, 0.1, 0.16), (1.2, -0.1, 0.42)], 2), [0.06, 0.13, 0.15, 0.14, 0.12, 0.08, 0.03], "#b8a892", sides=6, wonk=0.12)
    P.tube([(0.35, 0.08, 0.2), (0.62, 0.42, 0.36), (0.75, 0.62, 0.7)], [0.08, 0.05, 0.0], "#c4b6a2", sides=5, caps=False)
    P.tube([(-0.35, -0.05, 0.2), (-0.5, -0.4, 0.3)], [0.06, 0.02], "#b0a08a", sides=5)


@piece("shells1", "coast small")
def _(P):
    for x, y, r, c, a in [(0, 0, 0.1, "#f3c9b4", 0.3), (0.24, 0.1, 0.07, "#f5e6d2", 2.0), (-0.18, 0.13, 0.06, "#d9a0a8", 4.0)]:
        n = 7
        o, top = V((x - math.cos(a) * r, y - math.sin(a) * r, 0.01)), V((x, y, r * 0.55))
        rim = [V((x - math.cos(a) * r * 0.6 + math.cos(a + math.pi * (i / n - 0.5)) * r * 1.6, y - math.sin(a) * r * 0.6 + math.sin(a + math.pi * (i / n - 0.5)) * r * 1.6, 0.01)) for i in range(n + 1)]
        for i in range(n):
            P.poly([o, rim[i], rim[i + 1].lerp(top, 0.25)], shade(c, -0.14 if i % 2 else 0.08))


# ---- Dry places --------------------------------------------------------------------------------------------
def cactus(P, trunk_h, r, arms, color="#5f9a5c"):
    ribs = lambda m, t, i: shade(color, 0.08 if i % 2 else -0.14)
    P.tube([(0, 0, 0), (0, 0, trunk_h * 0.5), (0, 0, trunk_h * 0.92), (0, 0, trunk_h)], [r * 0.92, r, r * 0.92, r * 0.4], ribs, sides=10, bend=(0, 0.1))
    for a, z, out, up in arms:
        d = V((math.cos(a), math.sin(a), 0))
        k = r * 0.68
        P.tube([V((0, 0, z)) + d * r * 0.5, V((0, 0, z + 0.05)) + d * out, V((0, 0, z + up * 0.5)) + d * (out + 0.06), V((0, 0, z + up * 0.92)) + d * (out + 0.06), V((0, 0, z + up)) + d * (out + 0.06)], [k * 0.8, k, k, k * 0.9, k * 0.35], ribs, sides=8, bend=(0, 0.1))


piece("cactus1", "dry tree", far=True)(lambda P: cactus(P, 2.6, 0.24, [(0.2, 1.1, 0.55, 1.0), (3.3, 0.8, 0.6, 1.1)]))


@piece("cactus2", "dry small", leafy=True)
def _(P):
    for x, y, r in [(0, 0, 0.3), (0.42, 0.12, 0.2), (-0.32, 0.2, 0.17)]:
        P.tube([(x, y, 0), (x, y, r * 0.8), (x, y, r * 1.45), (x, y, r * 1.62)], [r * 0.75, r, r * 0.7, r * 0.2], lambda m, t, i: shade("#6aa35e", 0.1 if i % 2 else -0.14), sides=12)
        petals(P, V((x, y, r * 1.68)), 7, r * 0.42, "#f27ba8", w=0.6, up=0.8)


@piece("agave1", "dry garden small", leafy=True, wind=0.01)
def _(P):
    for ring, (n, L, u) in enumerate([(9, 0.62, 0.45), (8, 0.55, 1.0), (6, 0.45, 2.2)]):
        for i in range(n):
            a = TAU * i / n + ring * 0.4
            P.blade((math.cos(a) * 0.05, math.sin(a) * 0.05, 0.03), V((math.cos(a), math.sin(a), u)).normalized() * L * P.u(0.9, 1.1), 0.15, "#7fa88c", bend=0.3, paint=0, belly=0.4, fold=0.5, dark=0.25)


@piece("tumbleweed1", "dry small", wind=0.02)
def _(P):
    for i in range(16):
        a, b = i * 2.4, i * 0.9
        n = V((math.cos(a) * math.sin(b), math.sin(a) * math.sin(b), math.cos(b)))
        x = n.orthogonal().normalized()
        y = n.cross(x)
        P.tube([V((0, 0, 0.42)) + n * 0.12 + (x * math.cos(TAU * k / 6) + y * math.sin(TAU * k / 6)) * P.u(0.32, 0.42) for k in range(5)], [0.014, 0.01], "#b08c58", sides=3, caps=False)


# ---- Crops --------------------------------------------------------------------------------------------------
@piece("pumpkin1", "farm small", leafy=True, wind=0.02)
def _(P):
    for x, y, r in [(0, 0, 0.26), (0.46, 0.14, 0.16)]:
        P.tube([(x, y, 0.0), (x, y, r * 0.35), (x, y, r * 1.0), (x, y, r * 1.42), (x, y, r * 1.36)], [r * 0.6, r * 1.02, r * 1.05, r * 0.62, r * 0.12], lambda m, t, i: shade("#e8842c", 0.08 if i % 2 else -0.13), sides=12, caps=False)
        P.tube([(x, y, r * 1.3), (x + 0.03, y, r * 1.62)], [r * 0.14, r * 0.1], "#6a7f3c", sides=5)
    for a in (1.8, 3.2, 4.6, 5.5):
        P.blade((math.cos(a) * 0.2, math.sin(a) * 0.2, 0.1), (math.cos(a) * 0.52, math.sin(a) * 0.52, 0.16), 0.3, "#6a9a45", bend=0.4, paint=0, belly=0.45)


@piece("cabbage1", "farm small", leafy=True, wind=0.01)
def _(P):
    P.add(P.hull_bm((0.15, 0.15, 0.14), 20, 0.05), "#b8d47c", M=at(0, 0, 0.16))
    for ring, (n, L, u) in enumerate([(7, 0.33, 0.35), (6, 0.27, 1.0)]):
        for i in range(n):
            a = TAU * i / n + ring * 0.5
            P.blade((math.cos(a) * 0.04, math.sin(a) * 0.04, 0.03), V((math.cos(a), math.sin(a), u)).normalized() * L, 0.27, "#7fb35c" if ring == 0 else "#9cc870", bend=0.2, paint=0, belly=0.62, fold=0.3, dark=0.15)


@piece("carrot1", "farm small", leafy=True, wind=0.04)
def _(P):
    P.add(P.hull_bm((0.055, 0.055, 0.05), 10, 0.04), "#ee7a2c", M=at(0, 0, 0.035))
    P.tuft(0, 0, 7, 0.3, "#6fae4a", 0.06, 0.02, z=0.06, lean=0.35)


@piece("corn1", "farm grass", leafy=True, wind=0.1)
def _(P):
    stem(P, 1.6, lean=0.03, w=0.026)
    for i in range(7):
        a, z = (i % 2) * math.pi + P.u(-0.4, 0.4), 0.2 + i * 0.19
        d = V((math.cos(a), math.sin(a), 0))
        P.blade((0, 0, z), d * 0.52 + V((0, 0, z + 0.12)), 0.09, "#6fa048", bend=0.7, paint=0, droop=0.28, segs=2)
    P.add(P.hull_bm((0.05, 0.05, 0.14), 14, 0.04), "#f2c84a", bend=0.5, M=at(0.08, 0, 0.92, turn=(0, 0.35, 0)))
    P.tuft(0.03, 0, 5, 0.26, "#d9c07a", 0.03, 0.01, z=1.55, lean=0.5)
