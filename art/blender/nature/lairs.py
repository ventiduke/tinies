"""Where creatures and monsters live, and the camps set up near them."""

import math

import kit
from carpentry import *  # noqa: F403
from kit import TAU, V, at, bend_line, mix, shade
from trees import branch

PIECES, piece = register("lair")
BONE, WEB, PURPLE = "#e8dfc6", "#e6ebf0", "#7a5a9c"


def horn(P, points, r, color=BONE, sides=6, tip=0.01):
    p = bend_line(points, 3) if not kit.FAR else points
    P.tube(p, [r + (tip - r) * (i / (len(p) - 1)) ** 1.3 for i in range(len(p))], color, sides=sides)


@piece("cavemouth1", "stone landmark", note="A way into the dark, 2.6 m wide")
def _(P):
    P.add(P.hull_bm((3.4, 2.6, 3.6), 44, 0.12, flat=0.0), lambda m, n: (MOSS if n.z > 0.72 else mix("#6f747c", "#9a9ea4", 0.5 + 0.5 * n.z)) if m.y > -1.1 else None, M=at(0, 2.2, 0), vary=0.14)
    P.box((3.0, 0.3, 2.7), "#1d1c26", M=at(0, -0.32, 0), taper=0.25)
    for x, y, s in ((-2.0, -0.35, 1.3), (2.0, -0.3, 1.25), (-2.7, 0.5, 1.4), (2.8, 0.6, 1.45), (-1.6, -0.2, 0.8), (1.65, -0.25, 0.85)):
        P.rock((s * 0.62, s * 0.6, s * 1.15), "#858a92", n=24, M=at(x, y - 0.2, 0), moss=MOSS)
    for x, z, s in ((-1.35, 2.3, 0.9), (-0.45, 2.75, 1.0), (0.55, 2.75, 1.05), (1.4, 2.3, 0.9)):
        P.rock((s * 0.7, s * 0.75, s * 0.5), "#8d929a", n=22, M=at(x, -0.5, z), moss=MOSS)
    for x, L in ((-0.8, 0.55), (-0.3, 0.8), (0.25, 0.6), (0.8, 0.75)):
        horn(P, [(x, -0.3, 2.6), (x, -0.32, 2.6 - L * 0.5), (x, -0.3, 2.55 - L)], 0.15, "#7a7f88", sides=5)
    for x, L in ((-1.05, 0.4), (0.95, 0.5)):
        horn(P, [(x, -0.4, 0), (x, -0.42, L * 0.5), (x, -0.4, L)], 0.16, "#7a7f88", sides=5)
    for x in (-0.25, 0.1):
        P.add(P.hull_bm((0.07, 0.03, 0.06), 8, 0), "#ffd06a", glow=1, M=at(x, -0.49, 1.0))
    P.tuft(-1.4, -1.0, 7, 0.4)
    P.tuft(1.6, -1.0, 7, 0.4)


@piece("nest1", "small", far=False, note="Sticks and three eggs, 1.4 m wide")
def _(P):
    for i in range(46):
        a, k = P.u(0, TAU), i % 3
        r, z = 0.5 + 0.09 * k, 0.05 + 0.11 * k + P.u(-0.03, 0.05)
        d = a + math.pi / 2 + P.u(-0.35, 0.35)
        c, L = V((math.cos(a) * r, math.sin(a) * r, z)), P.u(0.25, 0.42)
        e = V((math.cos(d), math.sin(d), P.u(-0.12, 0.2))) * L
        P.tube([c - e, c + e], [0.03, 0.022], P.r.choice(("#8a6446", "#a3795a", "#6f4f38", "#b8946a")), sides=4)
    P.add(P.hull_bm((0.5, 0.5, 0.12), 18, 0.1), THATCH, M=at(0, 0, 0.06))
    for x, y, c in ((-0.16, 0.05, "#f3ead2"), (0.17, 0.1, "#cfe3d8"), (0.02, -0.18, "#f0d9c4")):
        P.add(P.hull_bm((0.15, 0.15, 0.21), 24, 0.01), c, M=at(x, y, 0.32, turn=(P.u(-0.3, 0.3), P.u(-0.3, 0.3), 0)))


@piece("hugenest1", "landmark", note="Of whole branches, with one great egg. 4 m wide")
def _(P):
    for i in range(70 if not kit.FAR else 26):
        a, k = P.u(0, TAU), i % 4
        r, z = 1.35 + 0.18 * k, 0.12 + 0.24 * k + P.u(-0.05, 0.1)
        d = a + math.pi / 2 + P.u(-0.4, 0.4)
        c, L = V((math.cos(a) * r, math.sin(a) * r, z)), P.u(0.6, 1.05)
        e = V((math.cos(d), math.sin(d), P.u(-0.15, 0.25))) * L
        P.tube([c - e, c, c + e], [0.085, 0.08, 0.04], P.r.choice(("#7f5a40", "#94694b", "#66493a")), sides=5)
    P.add(P.hull_bm((1.3, 1.3, 0.3), 22, 0.12), THATCH, M=at(0, 0, 0.2))
    spots = lambda m, n: "#7f6fb0" if math.sin(m.x * 9 + 1) * math.sin(m.z * 8) * math.cos(m.y * 7) > 0.32 else "#d9d2ec"
    P.add(P.hull_bm((0.62, 0.62, 0.86), 70, 0.01, merge=0), spots, M=at(0.05, 0, 1.1, turn=(0.1, 0.16, 0)))
    horn(P, [(-1.4, -1.0, 0.8), (-1.6, -1.2, 1.4), (-1.4, -1.3, 2.0)], 0.13)


@piece("hive1", "hanging landmark", note="A paper hive on a branch post, 3 m, with golden drips")
def _(P):
    P.tube([(0.9, 0.2, 0), (1.0, 0.15, 1.6), (0.7, 0.1, 2.9)], [0.24, 0.17, 0.12], "#7f5a40", sides=6)
    branch(P, (0.85, 0.1, 2.5), (-0.6, 0, 3.05), 0.13, "#7f5a40")
    drum(P, [(0.85, 0.12), (1.0, 0.4), (1.25, 0.6), (1.45, 0.62), (1.6, 0.72), (1.85, 0.74), (2.0, 0.66), (2.2, 0.62), (2.45, 0.4), (2.8, 0.14), (3.0, 0.1)], lambda m, n: shade("#d9a24a", -0.14 if int(m.z * 6) % 2 else 0.08), sides=11, M=at(-0.25, 0, 0))
    for x, z, s in ((-0.45, 1.5, 0.17), (0.05, 1.95, 0.12), (-0.1, 1.2, 0.1)):
        P.tube([(x, -0.5, z), (x, -0.78, z)], [s * 1.3, s], "#a5702f", sides=8, cap="#3b2415")
    for x, L in ((-0.5, 0.5), (-0.2, 0.35), (0.15, 0.42)):
        horn(P, [(x, -0.2, 1.1), (x, -0.22, 1.1 - L * 0.5), (x, -0.2, 1.05 - L)], 0.09, "#ffbf3f", sides=6)
    P.add(P.hull_bm((0.6, 0.5, 0.07), 16, 0.1, flat=0.0), "#ffbf3f", glow=0.1, M=at(-0.3, -0.1, 0))


@piece("webarch1", "web forest", leaves=None, wind=0.05, note="Two dead trunks and a web between them")
def _(P):
    for s in (-1, 1):
        P.tube(bend_line([(s * 1.7, 0, 0), (s * 1.75, 0.1, 1.2), (s * 1.35, 0, 2.5), (s * 0.7, 0, 3.2)], 2), [0.27, 0.24, 0.21, 0.18, 0.14, 0.1, 0.05], "#5a4a52", sides=6)
        horn(P, [(s * 1.6, 0, 1.8), (s * 2.2, 0.1, 2.3), (s * 2.3, 0.1, 2.9)], 0.1, "#5a4a52")
    c = V((0.05, 0, 1.75))
    n = 9
    ends = []
    for i in range(n):
        a = TAU * i / n + 0.2
        L = 1.5 if abs(math.cos(a)) > 0.5 else 1.3
        ends.append(c + V((math.cos(a) * L, 0, math.sin(a) * L)))
        P.tube([c, ends[-1]], [0.013, 0.02], WEB, sides=3, bend=0.2)
    for k in (0.25, 0.45, 0.65, 0.85) if not kit.FAR else (0.5, 0.85):
        for i in range(n):
            a, b = c.lerp(ends[i], k), c.lerp(ends[(i + 1) % n], k)
            m = (a + b) / 2 + (c - (a + b) / 2) * 0.12
            P.tube([a, m, b], [0.012] * 3, WEB, sides=3, bend=0.25)
    P.add(P.hull_bm((0.16, 0.14, 0.26), 18, 0.05), WEB, M=at(0.7, 0, 1.35))
    P.add(P.hull_bm((0.3, 0.28, 0.42), 20, 0.05), shade(WEB, -0.1), M=at(-1.35, -0.25, 0.35))


@piece("eggs1", "small web", far=False, leaves=None, note="A clutch that glows a little")
def _(P):
    for x, y, s in ((0, 0.1, 0.36), (-0.42, -0.05, 0.27), (0.4, -0.08, 0.3), (-0.1, -0.4, 0.23), (0.25, 0.4, 0.25), (-0.36, 0.38, 0.22)):
        P.add(P.hull_bm((s, s, s * 1.3), 26, 0.03), lambda m, n: mix("#5f8f6a", "#c8f09a", 0.5 + 0.5 * n.z), glow=0.28, M=at(x, y, s * 1.05))
        for i in range(3):
            a = P.u(0, TAU)
            P.tube([(x + math.cos(a) * s * 0.7, y + math.sin(a) * s * 0.7, s * 1.5), (x + math.cos(a) * (s + 0.25), y + math.sin(a) * (s + 0.25), 0.01)], [0.03, 0.05], "#a9b8a0", sides=4)


@piece("ribs1", "bone landmark", leaves=None, note="Old bones, 5 m long. You can walk through")
def _(P):
    for i in range(6):
        y, k = -2.1 + i * 0.85, 1 - abs(i - 2.2) * 0.13
        for s in (-1, 1):
            if (i, s) == (4, 1):
                horn(P, [(s * 1.25 * k, y, -0.05), (s * 1.5 * k, y, 0.6), (s * 1.42 * k, y, 1.0)], 0.13, tip=0.09)
                continue
            horn(P, [(s * 1.15 * k, y, -0.05), (s * 1.6 * k, y - 0.05, 1.0 * k), (s * 1.15 * k, y, 2.0 * k), (s * 0.15, y + 0.1, 2.35 * k)], 0.15, tip=0.07)
        P.add(P.hull_bm((0.19, 0.3, 0.17), 14, 0.1), BONE, M=at(0, y + 0.1, 2.4 * k))
    P.add(P.hull_bm((0.62, 0.8, 0.5), 34, 0.06, flat=-0.4), BONE, M=at(0.1, -3.2, 0.32))
    for s in (-1, 1):
        P.add(P.hull_bm((0.15, 0.17, 0.15), 12, 0), "#5a4d44", M=at(0.1 + s * 0.36, -3.55, 0.5))
        horn(P, [(0.1 + s * 0.45, -3.0, 0.6), (0.1 + s * 0.95, -2.8, 0.85), (0.1 + s * 1.15, -3.1, 1.2)], 0.11)
    for i in range(6):
        P.tuft(P.u(-1.6, 1.6), P.u(-3, 2), 6, 0.35)


@piece("skull1", "bone", leaves=None, note="Of something large. A good place to hide in")
def _(P):
    P.add(P.hull_bm((0.95, 1.05, 0.85), 50, 0.05, flat=-0.5), BONE, M=at(0, 0.25, 0.68), vary=0.08)
    P.add(P.hull_bm((0.6, 0.8, 0.42), 30, 0.05, flat=-0.6), shade(BONE, 0.05), M=at(0, -0.75, 0.42), vary=0.08)
    for s in (-1, 1):
        P.add(P.hull_bm((0.26, 0.16, 0.28), 14, 0.03), "#4a3d3a", M=at(s * 0.45, -0.52, 0.86, turn=(0.2, 0, s * 0.4)))
        P.add(P.hull_bm((0.07, 0.06, 0.1), 8, 0), "#4a3d3a", M=at(s * 0.14, -1.48, 0.56))
        horn(P, [(s * 0.75, 0.3, 1.05), (s * 1.45, 0.4, 1.25), (s * 1.75, 0.0, 1.75), (s * 1.6, -0.35, 2.2)], 0.24)
        for i in range(4):
            horn(P, [(s * (0.2 + 0.1 * i), -1.4 + i * 0.22, 0.3), (s * (0.2 + 0.1 * i), -1.42 + i * 0.22, 0.12), (s * (0.2 + 0.1 * i), -1.38 + i * 0.22, -0.06)], 0.07, "#f6efda", sides=5)
    P.ivy(30, ((0.0, -0.4, 0), (1.0, 1.2, 1.6)), size=0.13)
    P.tuft(-1.0, -0.4, 7, 0.4)


@piece("thorns1", "plant", wind=0.05, note="A wall of thorns, 3 m. Pieces stand end to end")
def _(P):
    for i in range(7 if not kit.FAR else 4):
        x0, x1 = -1.6 + P.u(0, 0.7) + 0.25 * i, -0.4 + P.u(0.4, 1.6) + 0.1 * i
        h = P.u(0.9, 1.7)
        y = P.u(-0.35, 0.35)
        p = bend_line([(x0, y, -0.1), (x0 + 0.2, y - 0.15, h * 0.8), ((x0 + x1) / 2, y + 0.15, h), (x1, y, h * 0.5), (x1 + 0.2, y - 0.1, -0.1)], 3 if not kit.FAR else 1)
        P.tube(p, [0.11] * len(p), P.r.choice(("#5a4a5f", "#4f5a4a", "#6a4f5a")), sides=5)
        if kit.FAR:
            continue
        for q in p[1:-1]:
            d = V((P.u(-1, 1), P.u(-1, 1), P.u(-0.2, 1))).normalized()
            P.tube([q + d * 0.06, q + d * 0.36], [0.055, 0.004], "#c98a9a", sides=4)
    for i in range(6 if not kit.FAR else 2):
        P.leaves_blob((P.u(-1.4, 1.4), P.u(-0.3, 0.3), P.u(0.25, 0.8)), (0.3, 0.26, 0.2), "#5a7a4f", n=14, bend=0.2)


@piece("spikes1", "camp wood small", leaves=None, note="Sharpened stakes, crossed. 2.4 m")
def _(P):
    beam(P, (-1.2, 0, 0.62), (1.2, 0, 0.62), 0.13)
    for i in range(7 if not kit.FAR else 4):
        x = -1.05 + i * 2.1 / (6 if not kit.FAR else 3)
        for s in (-1, 1):
            a, b = V((x, s * 0.62, 0)), V((x + 0.05, -s * 0.72, 1.4))
            P.tube([a, a.lerp(b, 0.82), b], [0.065, 0.06, 0.004], shade("#a5794f", P.u(-0.15, 0.1)), sides=5)


@piece("totem1", "wood landmark", note="Three carved faces, 3.6 m")
def _(P):
    z = 0
    for k, (h, r, c, eye) in enumerate(((1.15, 0.55, "#a5633f", "#f0d27a"), (1.1, 0.5, "#4f8a80", "#f3eee0"), (1.0, 0.45, "#c98a3c", "#f3eee0"))):
        drum(P, [(z, r * 0.92), (z + 0.1, r), (z + h - 0.12, r * 0.95), (z + h, r * 0.86)], c, sides=8, spin=0.5, vary=0.12)
        y = -r * 0.92
        for s in (-1, 1):
            P.box((0.24, 0.1, 0.2), eye, M=at(s * 0.2, y, z + h * 0.56), wonk=0.01)
            P.box((0.1, 0.06, 0.12), "#2c2230", M=at(s * 0.18, y - 0.05, z + h * 0.59))
            P.box((0.3, 0.14, 0.08), shade(c, -0.3), M=at(s * 0.2, y - 0.02, z + h * 0.78, turn=(0, s * 0.25 * (1 if k != 1 else -1), 0)))
        P.box((0.17, 0.26, 0.28), shade(c, 0.12), M=at(0, y - 0.03, z + h * 0.36), taper=0.4)
        P.box((0.52, 0.08, 0.13), "#3b2230", M=at(0, y + 0.01, z + h * 0.14))
        for i in range(4):
            P.box((0.08, 0.05, 0.08), "#f6efda", M=at(-0.17 + i * 0.113, y - 0.03, z + h * 0.18))
        z += h
    for s in (-1, 1):
        for i in range(3):
            with P.moved(s * 0.42, 0, 1.72 + i * 0.03, turn=(0, s * (-0.3 + i * 0.32), 0)):
                P.box((0.95 - i * 0.12, 0.07, 0.2), shade("#4f8a80", 0.1 * i), M=at(s * 0.45, 0, i * 0.02))
        horn(P, [(s * 0.25, 0, 3.2), (s * 0.6, 0, 3.4), (s * 0.62, 0, 3.85)], 0.11)


@piece("altar1", "stone light", note="Two bowls of light. For something important")
def _(P):
    for i in range(3):
        P.box((3.0 - i * 0.55, 2.2 - i * 0.45, 0.2), shade("#8f8c94", 0.05 * i), M=at(0, i * 0.1, i * 0.2), wonk=0.04)
    P.box((1.3, 0.7, 0.75), "#a09ca6", M=at(0, 0.3, 0.6), taper=-0.12, wonk=0.03)
    P.box((1.6, 0.9, 0.14), "#b3afb8", M=at(0, 0.3, 1.34), wonk=0.02)
    for s in (-1, 1):
        P.tube([(s * 1.05, 0.1, 0.4), (s * 1.05, 0.1, 1.2), (s * 1.05, 0.1, 1.35)], [0.13, 0.1, 0.28], "#8f8c94", sides=7)
        for i in range(4):
            horn(P, [(s * 1.05 + P.u(-0.12, 0.12), 0.1 + P.u(-0.12, 0.12), 1.32), (s * 1.05 + P.u(-0.08, 0.08), 0.1, 1.55), (s * 1.05, 0.1, 1.68 + P.u(0, 0.2))], 0.1, "#b98aff", sides=5)
        horn(P, [(s * 0.7, 0.9, 0.3), (s * 0.95, 1.0, 1.6), (s * 0.35, 0.95, 2.6)], 0.2, "#6f6b78")
    for f, face in enumerate(P.faces):
        if face[1][2] > 0.8 and face[1][0] < face[1][2] * 0.75:
            P.faces[f] = (*face[:2], 0.8, *face[3:])


@piece("slimepit1", "slime small light", far=False, leaves=None, note="Do not step in it. 2 m")
def _(P):
    drum(P, [(0, 1.15), (0.1, 1.05), (0.12, 0.95)], "#5a5f4a", sides=13, vary=0.2)
    drum(P, [(0.1, 0.93), (0.13, 0.9)], "#8fd84a", sides=13, vary=0.08)
    for i in range(9):
        a, r, s = P.u(0, TAU), P.u(0, 0.75), P.u(0.06, 0.2)
        P.add(P.hull_bm((s, s, s), 20, 0.01, flat=-0.1), "#a8ec5c", glow=0.3, M=at(math.cos(a) * r, math.sin(a) * r, 0.13))
    for i in range(7):
        a = TAU * i / 7 + 0.2
        P.rock((0.24, 0.2, 0.17), "#6f7466", n=13, M=at(math.cos(a) * 1.12, math.sin(a) * 1.12, 0))


@piece("cage1", "metal wood small camp", leaves=None, note="The door hangs open. 1.5 m")
def _(P):
    P.box((1.4, 1.4, 0.13), TIMBER, wonk=0.02)
    P.box((1.4, 1.4, 0.12), TIMBER, M=at(0, 0, 1.45), wonk=0.02)
    n = 5 if not kit.FAR else 3
    for i in range(n):
        t = -0.6 + 1.2 * i / (n - 1)
        for q in ((t, 0.6), (-0.6, t), (0.6, t)):
            P.tube([(*q, 0.1), (*q, 1.47)], [0.035, 0.035], IRON, sides=5)
    with P.moved(-0.6, -0.6, 0.13, turn=(0, 0, -1.1)):
        for i in range(n):
            P.tube([(1.2 * i / (n - 1), 0, 0.05), (1.2 * i / (n - 1), 0, 1.25)], [0.035, 0.035], IRON, sides=5)
        for z in (0.08, 1.2):
            beam(P, (0, 0, z), (1.2, 0, z), 0.06, IRON)
    P.tube([(0, 0, 1.55), (0, 0, 1.72)], [0.05, 0.05], IRON, sides=6)
    P.add(P.hull_bm((0.5, 0.45, 0.08), 14, 0.1), THATCH, M=at(0, 0.1, 0.16))


@piece("burrows1", "small", far=False, note="Three holes in a mound. Someone lives here")
def _(P):
    turf(P, 0, 0.25, 2.6, 2.0, 0.85, n=30)
    for x, y, z, a, s in ((-0.55, -0.72, 0.14, -0.3, 0.24), (0.5, -0.74, 0.16, 0.35, 0.2), (0.1, -0.42, 0.52, 0.1, 0.16)):
        with P.moved(x, y, z, turn=(0, 0, a)):
            P.tube([(0, 0.2, 0.08), (0, -0.16, 0.05)], [s * 1.3, s * 1.2], "#7f5a40", sides=9)
            P.tube([(0, -0.1, 0.05), (0, -0.185, 0.05)], [s * 0.9, s * 0.9], "#241a1c", sides=9)
            if s > 0.18:
                for e in (-0.055, 0.055):
                    P.add(P.hull_bm((0.026, 0.012, 0.032), 7, 0), "#fff0c0", glow=0.9, M=at(e, -0.19, 0.06))
    for i in range(7):
        a = P.u(0, TAU)
        P.tuft(math.cos(a) * 1.1, 0.2 + math.sin(a) * 0.85, 6, 0.3)


@piece("crystalcave1", "stone light landmark", leaves=None, note="Split open, full of crystals, 3 m")
def _(P):
    stone = lambda m, n: mix("#5a5668", "#8a8698", 0.5 + 0.5 * n.z)
    n = 9 if not kit.FAR else 5  # an arch of boulders round a deep hollow
    for i in range(n):
        a = math.pi * (i + 0.5) / n
        k = 1.05 + 0.18 * math.sin(i * 2.3)
        P.add(P.hull_bm((0.72 * k, 0.95, 0.75 * k), 22, 0.14), stone, M=at(math.cos(a) * 1.55, 0.35, math.sin(a) * 1.9 + 0.15), vary=0.16)
    P.add(P.hull_bm((2.1, 1.3, 2.5), 30, 0.1, flat=0.0), stone, M=at(0, 1.5, 0), vary=0.14)
    P.add(P.hull_bm((1.25, 0.3, 1.75), 26, 0.04, flat=0.0), "#33284f", M=at(0, 0.35, 0))
    for i in range(17 if not kit.FAR else 8):
        x, z = P.u(-0.65, 0.65), P.u(0, 1.5)
        d = V((x * 0.7 + P.u(-0.25, 0.25), -1, P.u(-0.1, 0.9))).normalized()
        a, L, r = V((x, 0.15, z * 0.9)), P.u(0.5, 1.05), P.u(0.09, 0.18)
        c = P.r.choice(("#b98aff", "#8fb4ff", "#f09ae0"))
        P.tube([a, a + d * L * 0.75, a + d * L], [r, r, 0.005], c, sides=5, glow=0.42, vary=0.25)
    for s in (-1, 1):
        P.tube([(s * 0.95, -0.95, -0.05), (s * 1.05, -1.1, 0.45), (s * 1.08, -1.14, 0.62)], [0.15, 0.15, 0.005], "#b98aff", sides=5, glow=0.42)
