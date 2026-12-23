"""What stands between the homes: mills, wells, stalls, bridges, fences, boats, fires."""

import math

import kit
from carpentry import *  # noqa: F403
from homes import wheel
from kit import TAU, V, at, bend_line, mix, shade

PIECES, piece = register("village building")


@piece("windmill1", "farm landmark", note="The sails turn, 8 m")
def _(P):
    drum(P, [(0, 1.75), (1.3, 1.6)], STONE, sides=10, vary=0.16)
    if not kit.FAR:
        for i in range(26):
            a = P.u(0, TAU)
            z = P.u(0, 1.05)
            P.box((P.u(0.35, 0.6), 0.12, 0.24), shade(STONE, P.u(-0.2, 0.14)), M=at(math.cos(a) * (1.7 - z * 0.12), math.sin(a) * (1.7 - z * 0.12), z, turn=(0, 0, a + math.pi / 2)), wonk=0.03)
    drum(P, [(1.3, 1.52), (4.6, 1.02)], PLASTER, sides=10, vary=0.06)
    for i in range(10 if not kit.FAR else 0):
        a = TAU * i / 10
        beam(P, (math.cos(a) * 1.53, math.sin(a) * 1.53, 1.25), (math.cos(a) * 1.04, math.sin(a) * 1.04, 4.6), 0.13)
    drum(P, [(1.2, 1.72), (1.38, 1.68)], TIMBER, sides=10)
    drum(P, [(4.5, 1.2), (4.7, 1.24)], TIMBER, sides=10)
    cone(P, 1.35, 1.6, 4.65, "#7d7470", layers=3, sides=9, zig=0.15)
    door(P, 0, -1.66, 0.05, 0.85, 1.35)
    window(P, 0, -1.3, 2.55, 0.5, 0.65)
    window(P, 1.3, 0, 2.55, 0.5, 0.65, turn=math.pi / 2)
    P.tube([(0, -1.0, 4.45), (0, -1.75, 4.5)], [0.17, 0.14], TIMBER, sides=6)
    with P.part("sails", spin=((0, 1, 0), 7), at=(0, -1.8, 4.5)):
        with P.moved(0, -1.8, 4.5):
            P.tube([(0, -0.2, 0), (0, 0.1, 0)], [0.24, 0.24], TIMBER, sides=8)
            for i in range(4):
                with P.moved(turn=(0, TAU * i / 4 + 0.6, 0)):
                    beam(P, (0, -0.05, 0), (0, -0.05, 3.3), 0.13)
                    P.box((0.72, 0.03, 2.35), CREAM, M=at(0.42, -0.02, 0.85, turn=(0, 0, 0.12)), vary=0.03)
                    for k in range(5 if not kit.FAR else 0):
                        beam(P, (0.02, -0.08, 0.9 + k * 0.57), (0.8, -0.13, 0.9 + k * 0.57), 0.05)
                    beam(P, (0.79, -0.1, 0.82), (0.79, -0.1, 3.24), 0.06)


@piece("watermill1", "water farm", note="Its wheel stands over the water on the right")
def _(P):
    footing(P, 3.2, 2.8, 0.75)
    with P.moved(0, 0, 0.72):
        room(P, 3.0, 2.6, 1.8)
        gable(P, 3.0, 2.6, 1.8, 1.5, color="#8f6242", style="plank")
        door(P, -0.6, -1.36, 0.02)
        window(P, 0.7, -1.36, 0.65)
        window(P, -1.52, 0, 0.65, turn=-math.pi / 2)
    P.box((1.3, 0.8, 0.12), WOOD, M=at(-0.6, -1.75, 0.6))
    for i in range(3):
        P.box((1.0, 0.28, 0.1), WOOD, M=at(-0.6, -2.25 - i * 0.24, 0.42 - i * 0.2))
    P.tube([(1.4, 0, 1.15), (2.9, 0, 1.15)], [0.12, 0.12], TIMBER, sides=6)
    P.box((0.35, 0.7, 1.05), STONE, M=at(2.75, 0, -0.4), wonk=0.04)
    with P.part("wheel", spin=((1, 0, 0), -6), at=(2.1, 0, 1.15)):
        with P.moved(2.1, 0, 1.15, turn=(0, 0, math.pi / 2)):
            for s in (-0.28, 0.28):
                wheel(P, 0, s, 0, 1.35, color="#7f5638", t=0.1)
            n = 12 if not kit.FAR else 6
            for i in range(n):
                with P.moved(turn=(0, TAU * i / n, 0)):
                    P.box((0.05, 0.6, 0.36), "#8f6242", M=at(0, 0, 1.08))


@piece("greenhouse1", "farm garden", note="Glass. Plants grow inside")
def _(P):
    w, d, h, r, g = 3.0, 4.0, 1.6, 1.0, "#5f9a5c"
    for s in (-1, 1):
        P.box((0.2, d + 0.2, 0.35), STONE, M=at(s * w / 2, 0, 0), wonk=0.02)
        P.box((w, 0.2, 0.35), STONE, M=at(0, s * d / 2, 0), wonk=0.02)
    n = 4 if not kit.FAR else 2
    for i in range(n + 1):
        y = -d / 2 + d * i / n
        for s in (-1, 1):
            beam(P, (s * w / 2, y, 0.3), (s * w / 2, y, h), 0.08, g)
            beam(P, (s * w / 2, y, h), (0, y, h + r), 0.08, g)
    for s in (-1, 1):
        beam(P, (s * w / 2, -d / 2 - 0.05, h), (s * w / 2, d / 2 + 0.05, h), 0.09, g)
        beam(P, (-w / 2, s * d / 2, h), (w / 2, s * d / 2, h), 0.07, g)
    beam(P, (0, -d / 2 - 0.1, h + r), (0, d / 2 + 0.1, h + r), 0.12, g)
    for x in (-0.45, 0.45):
        beam(P, (x, -d / 2, 0), (x, -d / 2, h + 0.55), 0.08, g)
    for s in (-1, 1):
        P.box((0.8, d - 0.6, 0.4), WOOD, M=at(s * 0.95, 0, 0.05))
        P.box((0.7, d - 0.7, 0.08), "#5f4433", M=at(s * 0.95, 0, 0.42))
        for i in range(7 if not kit.FAR else 3):
            y = -1.4 + i * 0.47 * (1 if not kit.FAR else 2)
            P.leaves_blob((s * 0.95 + P.u(-0.12, 0.12), y, 0.66), (0.25, 0.22, 0.25), P.r.choice(("#6c9a4a", "#7fb04f", "#5c8a4e")), n=14, bend=0.1)
            if i % 2 and not kit.FAR:
                P.add(P.hull_bm((0.09,) * 3, 9, 0.05), ("#e0503c", "#f0a03c")[s > 0], M=at(s * 0.82, y - 0.1, 0.72))
    with P.part("glass", glass=0.28):
        c = "#cfe9f2"
        for s in (-1, 1):
            P.poly([(s * w / 2, -d / 2, 0.35), (s * w / 2, d / 2, 0.35), (s * w / 2, d / 2, h), (s * w / 2, -d / 2, h)][::s], c, vary=0)
            P.poly([(s * w / 2, -d / 2, h), (s * w / 2, d / 2, h), (0, d / 2, h + r), (0, -d / 2, h + r)][::s], c, vary=0)
            q = [(-w / 2, s * d / 2, 0.35), (w / 2, s * d / 2, 0.35), (w / 2, s * d / 2, h), (0, s * d / 2, h + r), (-w / 2, s * d / 2, h)]
            P.poly(q[::-s], c, vary=0)


@piece("well1", "stone small", note="With a bucket")
def _(P):
    for k in range(3):
        blocks(P, 0.72, k * 0.24, 0.25, 11)
    drum(P, [(0.3, 0.62), (0.31, 0.6)], "#3f7f9a", sides=11)
    drum(P, [(0.72, 0.86), (0.82, 0.84)], shade(STONE, 0.1), sides=11, top=False)
    P.poly([(math.cos(TAU * i / 11) * 0.84, math.sin(TAU * i / 11) * 0.84, 0.5) for i in range(11)], "#2f5f78")
    for s in (-1, 1):
        beam(P, (s * 0.8, 0, 0.1), (s * 0.8, 0, 2.0), 0.13)
    P.tube([(-0.9, 0, 1.55), (1.05, 0, 1.55)], [0.08, 0.08], WOOD, sides=6)
    beam(P, (1.05, 0, 1.55), (1.05, 0, 1.3), 0.05, IRON)
    P.tube([(0.1, 0, 1.5), (0.1, 0, 1.05)], [0.015, 0.015], "#d9c9a0", sides=3)
    drum(P, [(0.78, 0.13), (1.04, 0.17)], WOOD, sides=8, M=at(0.1, 0, 0))
    with P.moved(0, 0, 0):
        gable(P, 1.7, 1.3, 1.95, 0.6, over=0.16, color="#8f6242", rows=3, fill=False, sag=0.02)


def stall(P, a, goods):
    for x in (-1.25, 1.25):
        for y, h in ((-0.7, 1.95), (0.7, 2.35)):
            beam(P, (x, y, 0), (x, y, h), 0.1, WOOD)
    with P.moved(0, 0, 0):
        awning(P, 2.9, 1.85, 2.45, 0.5, a=a, n=9)
    P.box((2.5, 0.75, 0.1), WOOD, M=at(0, -0.4, 0.78))
    P.box((2.4, 0.06, 0.72), shade(WOOD, -0.12), M=at(0, -0.7, 0.08))
    goods()


@piece("stall1", "market", note="Fruit")
def _(P):
    def goods():
        for i, c in enumerate(("#e0503c", "#f0b03c", "#8fbf4a", "#c04f8a")):
            x = -0.9 + i * 0.6
            P.box((0.52, 0.55, 0.16), "#b98a55", M=at(x, -0.42, 0.88, turn=(0.2, 0, 0)))
            for k in range(8 if not kit.FAR else 2):
                P.add(P.hull_bm((0.095,) * 3, 9, 0.05), c, M=at(x + (k % 3 - 1) * 0.15, -0.55 + (k // 3) * 0.14, 1.06 + (k // 3) * 0.035))
        crate(P, 1.0, 0.4, s=0.5, fill="#f0b03c")
        sack(P, -0.9, 0.45)
        sack(P, -0.45, 0.5, s=0.85)
    stall(P, CLOTH, goods)


@piece("stall2", "market", note="Pots, lamps and odds and ends")
def _(P):
    def goods():
        for i, (c, h) in enumerate((("#a35a3c", 0.36), ("#4f8a9c", 0.5), ("#d99a3c", 0.3), ("#7f6f9c", 0.44))):
            P.tube([(-0.95 + i * 0.33, -0.4, 0.88 + h * k) for k in (0, 0.35, 0.75, 1)], [0.08, 0.14, 0.1, 0.07], c, sides=8)
        for i in range(3):
            lantern(P, 0.55 + i * 0.3, -0.45, 0.88, 0.8)
        for i in range(4):
            lantern(P, -0.9 + i * 0.6, -0.55, 1.5, 0.6, hang=0.2)
        barrel(P, 0.95, 0.4)
        P.tube([(-0.9, 0.3, 0.14), (-0.1, 0.35, 0.14)], [0.13, 0.13], "#b9573f", sides=7)
        P.tube([(-0.85, 0.55, 0.13), (-0.1, 0.6, 0.13)], [0.12, 0.12], "#4f7f96", sides=7)
    stall(P, "#4f8a9c", goods)


@piece("observatory1", "landmark stone", note="The dome is open to the sky")
def _(P):
    drum(P, [(0, 1.85), (0.25, 1.7), (2.2, 1.62), (2.25, 1.85), (2.5, 1.85)], "#cfc3ac", sides=12, vary=0.07)
    with P.moved(0, 0, 2.5):
        dome(P, 1.7, "#bcae94", rows=5, sides=14, slot=(10, 1))
        dome(P, 1.55, "#6f6658", rows=3, sides=12, slot=(8, 2))
        for a in (TAU * 10 / 14, TAU * 11 / 14) if not kit.FAR else ():
            for k in range(5):
                b, c = math.pi / 2 * k / 5, math.pi / 2 * (k + 1) / 5
                e = lambda q: V((math.cos(a) * math.cos(q) * 1.74, math.sin(a) * math.cos(q) * 1.74, math.sin(q) * 1.74))
                beam(P, e(b), e(c), 0.14, "#8f8370")
        dr = V((math.cos(TAU * 10.5 / 14), math.sin(TAU * 10.5 / 14), 0.75)).normalized()
        o = V((0, 0, 0.55))
        P.tube([o, o + dr * 1.3, o + dr * 1.32, o + dr * 2.25], [0.17, 0.19, 0.24, 0.26], "#5f6f86", sides=9)
        P.tube([o + dr * 2.24, o + dr * 2.28], [0.21, 0.21], "#bfe6f5", sides=9, glow=0.4)
        P.tube([o + dr * 0.9, o + dr * 1.0], [0.25, 0.25], "#d9a441", sides=9)
    door(P, 0, -1.72, 0.05, 0.85, 1.45, color="#5f4a3a")
    for a in (-0.2, 1.4, 3.0):
        window(P, math.cos(a) * 1.65, math.sin(a) * 1.65, 1.0, 0.45, 0.6, turn=a + math.pi / 2)


@piece("watchtower1", "camp wood landmark", note="Of wood, 6 m, with a ladder")
def _(P):
    H, b, t = 3.9, 1.15, 0.8
    k = lambda z: b + (t - b) * z / H
    for sx in (-1, 1):
        for sy in (-1, 1):
            beam(P, (sx * b, sy * b, 0), (sx * t, sy * t, H), 0.16, WOOD)
            beam(P, (sx * 0.92, sy * 0.92, H + 0.1), (sx * 0.92, sy * 0.92, H + 1.65), 0.12, WOOD)
    for i in range(3 if not kit.FAR else 1):
        z0, z1 = 0.2 + i * 1.2, 1.4 + i * 1.2
        for s in (-1, 1):
            beam(P, (-k(z0), s * k(z0), z0), (k(z1), s * k(z1), z1), 0.08)
            beam(P, (k(z0), s * k(z0), z0), (-k(z1), s * k(z1), z1), 0.08)
            beam(P, (s * k(z0), -k(z0), z0), (s * k(z1), k(z1), z1), 0.08)
            beam(P, (s * k(z0), k(z0), z0), (s * k(z1), -k(z1), z1), 0.08)
    P.box((2.2, 2.2, 0.14), WOOD, M=at(0, 0, H))
    for s in (-1, 1):
        for i in range(6 if not kit.FAR else 1):
            m = 6 if not kit.FAR else 1
            x = -1 + 2 * (i + 0.5) / m
            for q in ((x, s * 1.0, 0), (s * 1.0, x, math.pi / 2)):
                if s < 0 and q[2] == 0 and 1 < i < 4:
                    continue
                P.box((1.92 / m, 0.07, 0.72), shade(WOOD, P.u(-0.16, 0.1)), M=at(q[0], q[1], H + 0.12, turn=(0, 0, q[2])), wonk=0.01)
    for a, c in ((0, 0), (1, 1), (2, 2), (3, 3)):
        r0, z0 = 1.35, H + 1.6
        p = [V((math.cos(TAU * (a + 0.5) / 4) * r0 * 1.414, math.sin(TAU * (a + 0.5) / 4) * r0 * 1.414, z0)), V((math.cos(TAU * (a + 1.5) / 4) * r0 * 1.414, math.sin(TAU * (a + 1.5) / 4) * r0 * 1.414, z0)), V((0, 0, z0 + 0.85))]
        P.poly(p, shade("#9a6242", 0.06 * (a % 2)), vary=0.1)
        P.poly([p[1], p[0], V((0, 0, z0 + 0.1))], "#4a3328")
    ladder(P, (0, -1.75, 0), (0, -1.08, H + 0.35), 0.5)
    lantern(P, 0, 0, H + 1.15, hang=0.3)


@piece("bridge1", "water wood", note="Arched, 6 m. Its ends stand on the banks")
def _(P):
    n = 14 if not kit.FAR else 5
    z = lambda t: 0.12 + math.sin(math.pi * t) * 0.85
    for i in range(n):
        t = (i + 0.5) / n
        s = math.cos(math.pi * t) * 0.85 * math.pi / 6
        P.box((6 / n * 0.92, 1.7, 0.1), shade(WOOD, P.u(-0.14, 0.12)), M=at(-3 + 6 * t, 0, z(t), turn=(0, -math.atan(s), P.u(-0.02, 0.02))))
    for y in (-0.8, 0.8):
        m = 6 if not kit.FAR else 3
        for i in range(m):
            a, b = i / m, (i + 1) / m
            beam(P, (-3 + 6 * a, y, z(a) - 0.12), (-3 + 6 * b, y, z(b) - 0.12), (0.14, 0.2))
            beam(P, (-3 + 6 * a, y, z(a) + 0.75), (-3 + 6 * b, y, z(b) + 0.75), 0.09, "#b9573f")
        for i in range(m + 1):
            t = i / m
            beam(P, (-3 + 6 * t, y, z(t) - 0.1), (-3 + 6 * t, y, z(t) + (0.8 if 0 < i < m else 1.0)), 0.13, "#b9573f")


@piece("bridge2", "water stone", note="Of stone, 7 m, with one arch")
def _(P):
    n = 12 if not kit.FAR else 6
    top = lambda x: 1.5 - 0.1 * (x / 1.2) ** 2 if abs(x) < 3.6 else 0
    for i in range(n):
        x0, x1 = -3.5 + 7 * i / n, -3.5 + 7 * (i + 1) / n
        arch = lambda x: math.sqrt(max(0, 1.9 ** 2 - x * x)) * 0.62 if abs(x) < 1.9 else -0.3
        for s in (-1, 1):
            y = s * 1.05
            q = [V((x0, y, arch(x0))), V((x1, y, arch(x1))), V((x1, y, top(x1))), V((x0, y, top(x0)))]
            P.poly(q if s < 0 else q[::-1], "#a9a294", vary=0.2)
            P.box(((x1 - x0) * 0.97, 0.26, 0.42), shade("#b5ae9f", P.u(-0.12, 0.1)), M=at((x0 + x1) / 2, s * 0.98, (top(x0) + top(x1)) / 2 - 0.05, turn=(0, -math.atan2(top(x1) - top(x0), x1 - x0), 0)), wonk=0.02)
        P.poly([(x0, -1.05, top(x0)), (x1, -1.05, top(x1)), (x1, 1.05, top(x1)), (x0, 1.05, top(x0))], "#c4bca8", vary=0.14)
        if abs(x0 + x1) < 3.8:
            P.poly([(x0, 1.05, arch(x0)), (x1, 1.05, arch(x1)), (x1, -1.05, arch(x1)), (x0, -1.05, arch(x0))], "#7f796e")
    if not kit.FAR:
        for i in range(9):
            a = math.pi * (i + 0.5) / 9
            for s in (-1, 1):
                P.box((0.5, 0.12, 0.3), shade("#c2baa8", P.u(-0.12, 0.06)), M=at(math.cos(a) * 2.0, s * 1.07, math.sin(a) * 1.28 - 0.12, turn=(0, -a + math.pi / 2, 0)), wonk=0.02)
    P.ivy(80, ((-3.5, -1.3, 0), (-1.6, 1.3, 1.4)), size=0.16)


@piece("dock1", "water coast", note="4 m. Pieces stand end to end, feet under water")
def _(P):
    n = 9 if not kit.FAR else 2
    for i in range(n):
        P.box((1.5, 4 / n * 0.93, 0.09), shade("#a8825c", P.u(-0.16, 0.12)), M=at(P.u(-0.03, 0.03), -2 + 4 * (i + 0.5) / n, 0.42, turn=(0, 0, P.u(-0.02, 0.02))))
    for x in (-0.68, 0.68):
        beam(P, (x, -2, 0.36), (x, 2, 0.36), 0.12)
        for y in (-1.6, 1.6):
            P.tube([(x, y, -1.0), (x, y, 0.85)], [0.11, 0.1], "#7a5a44", sides=7, cap="#b8946a")
    if not kit.FAR:
        P.tube([(0.68, -1.6, 0.72), (0.72, -0.6, 0.5), (0.7, 0.4, 0.5), (0.68, 1.6, 0.72)], [0.025] * 4, "#d9c9a0", sides=4)
        P.tube([(math.cos(a / 2) * 0.17 - 0.4, math.sin(a / 2) * 0.17 + 1.2, 0.51 + a * 0.004) for a in range(26)], [0.028] * 26, "#d9c9a0", sides=3)


@piece("rowboat1", "water small coast", note="Floats")
def _(P):
    ends = [(-1.35, 0.3, 0.42), (-0.7, 0.55, 0.36), (0.3, 0.55, 0.36), (1.0, 0.34, 0.42), (1.45, 0.03, 0.56)]
    c = "#4f8a9c"
    for (x0, w0, h0), (x1, w1, h1) in zip(ends, ends[1:]):
        for s in (-1, 1):
            p = [V((x0, s * w0 * 0.55, -0.12)), V((x1, s * w1 * 0.55, -0.12)), V((x1, s * w1, h1)), V((x0, s * w0, h0))]
            P.poly(p[::-s], c)
            q = [V((v.x, v.y * 0.93, v.z)) for v in p]
            P.poly(q[::s], WOOD)
            beam(P, p[3], p[2], 0.07, CREAM)
        P.poly([(x0, -w0 * 0.6, -0.05), (x1, -w1 * 0.6, -0.05), (x1, w1 * 0.6, -0.05), (x0, w0 * 0.6, -0.05)], WOOD)
    P.box((0.07, 0.6, 0.5), c, M=at(-1.35, 0, -0.1))
    for x in (-0.7, 0.25):
        P.box((0.26, 1.02, 0.06), WOOD, M=at(x, 0, 0.18))
    for s in (-1, 1):
        beam(P, (-0.9, s * 0.2, 0.3), (0.9, s * 0.36, 0.38), 0.05, "#c9a06a")
        P.box((0.34, 0.16, 0.03), "#c9a06a", M=at(1.0, s * 0.37, 0.37))


@piece("sailboat1", "water coast", leaves=None, note="Floats, 5 m high")
def _(P):
    ends = [(-1.9, 0.45, 0.6), (-0.9, 0.8, 0.5), (0.5, 0.75, 0.52), (1.4, 0.42, 0.62), (2.1, 0.03, 0.85)]
    for (x0, w0, h0), (x1, w1, h1) in zip(ends, ends[1:]):
        for s in (-1, 1):
            p = [V((x0, s * w0 * 0.5, -0.35)), V((x1, s * w1 * 0.5, -0.35)), V((x1, s * w1, h1)), V((x0, s * w0, h0))]
            P.poly(p[::-s], "#b9573f")
            beam(P, p[3], p[2], 0.1, CREAM)
        P.poly([(x0, -w0, h0 - 0.12), (x1, -w1, h1 - 0.12), (x1, w1, h1 - 0.12), (x0, w0, h0 - 0.12)], WOOD)
    P.box((0.08, 0.9, 0.95), "#b9573f", M=at(-1.9, 0, -0.33))
    P.tube([(0.35, 0, 0.3), (0.35, 0, 4.9)], [0.08, 0.05], TIMBER, sides=6)
    beam(P, (0.35, 0, 1.0), (-1.8, 0.3, 1.05), 0.08)
    n = 5 if not kit.FAR else 2
    for i in range(n):  # a sail that bellies out
        for k in range(2):
            e = lambda t, u: V((0.3 - 2.0 * u * (1 - t * 0.92), 0.28 * u + 0.55 * math.sin(math.pi * u * 0.8) * math.sin(math.pi * (t * 0.8 + 0.15)), 1.1 + 3.6 * t))
            t0, t1, u0, u1 = i / n, (i + 1) / n, k / 2, (k + 1) / 2
            q = [e(t0, u0), e(t0, u1), e(t1, u1), e(t1, u0)]
            c = CREAM if i % 2 == 0 else "#e8a33c"
            for r in (q, q[::-1]):
                P.poly(r, c, vary=0.03, bend=0.12)
    flag(P, 0.35, 0, 4.4, 0.75, 0.5)


@piece("cart1", "farm market", note="Hay and a pumpkin")
def _(P):
    P.box((1.7, 1.0, 0.1), WOOD, M=at(0, 0, 0.62))
    for s in (-1, 1):
        for i in range(2):
            beam(P, (-0.85, s * 0.52, 0.8 + i * 0.2), (0.85, s * 0.52, 0.8 + i * 0.2), (0.05, 0.13), WOOD)
        for x in (-0.8, 0, 0.8):
            beam(P, (x, s * 0.49, 0.6), (x, s * 0.53, 1.12), 0.07)
        wheel(P, 0, s * 0.68, 0.5, 0.5)
        beam(P, (0.8, s * 0.35, 0.62), (2.0, s * 0.3, 0.45), 0.07, WOOD)
    P.box((0.05, 1.0, 0.4), WOOD, M=at(-0.85, 0, 0.68))
    P.add(P.hull_bm((0.8, 0.48, 0.42), 34, 0.12, flat=-0.4), THATCH, M=at(-0.05, 0, 0.85), vary=0.2)
    P.add(P.hull_bm((0.24, 0.24, 0.19), 16, 0.05), "#e58a35", M=at(0.45, -0.1, 1.28))
    P.tube([(0.45, -0.1, 1.42), (0.5, -0.1, 1.56)], [0.04, 0.03], "#6c8a3e", sides=5)


def fence(P, L, n, rails=2, gate=False):
    for i in range(n + 1):
        x = -L / 2 + L * i / n
        P.tube([(x, 0, 0), (x + P.u(-0.03, 0.03), P.u(-0.03, 0.03), P.u(0.85, 1.0))], [0.07, 0.06], TIMBER, sides=5, cap="#b8946a")
    for i in range(n):
        for k in range(rails):
            x0, x1, z = -L / 2 + L * i / n - 0.08, -L / 2 + L * (i + 1) / n + 0.08, 0.35 + 0.32 * k
            beam(P, (x0, -0.07, z + P.u(-0.05, 0.05)), (x1, -0.07, z + P.u(-0.05, 0.05)), (0.05, 0.11), shade(WOOD, P.u(-0.12, 0.1)))


piece("fence1", "wood farm small", far=False, note="3 m. Pieces stand end to end")(lambda P: fence(P, 3, 2))


@piece("fence2", "garden small", far=False, note="White pickets, 2 m")
def _(P):
    for z in (0.22, 0.58):
        beam(P, (-1, 0.05, z), (1, 0.05, z), (0.05, 0.08), "#e6dfcf")
    for i in range(9):
        x, h = -0.96 + i * 0.24, 0.82 + 0.05 * (i % 2)
        P.box((0.13, 0.045, h - 0.1), "#f3eee0", M=at(x, 0, 0.03))
        for y in (-0.022, 0.022):
            q = [V((x - 0.065, y, h - 0.07)), V((x + 0.065, y, h - 0.07)), V((x, y, h + 0.03))]
            P.poly(q if y < 0 else q[::-1], "#f3eee0")


@piece("gate1", "wood", note="A way in, 2.2 m wide, with a lantern")
def _(P):
    for s in (-1, 1):
        P.box((0.26, 0.26, 2.7), TIMBER, M=at(s * 1.25, 0, 0), wonk=0.04)
        P.rock((0.32, 0.3, 0.2), STONE, n=16, M=at(s * 1.25, -0.05, 0))
        beam(P, (s * 1.25, 0, 2.05), (s * 0.7, 0, 2.62), 0.13)
    P.box((3.3, 0.24, 0.24), TIMBER, M=at(0, 0, 2.6), wonk=0.03)
    gable(P, 3.1, 0.75, 2.8, 0.45, over=0.14, color="#8f6242", rows=2, fill=False, sag=0.02)
    P.box((1.3, 0.09, 0.42), "#c9a06a", M=at(0, -0.1, 2.12))
    for x in (-0.5, 0.5):
        P.tube([(x, -0.06, 2.5), (x, -0.06, 2.62)], [0.015, 0.015], IRON, sides=3)
    lantern(P, 0.95, -0.02, 2.05, hang=0.2)


@piece("palisade1", "camp wood", note="3 m of sharp logs. Pieces stand end to end")
def _(P):
    n = 12 if not kit.FAR else 5
    for i in range(n):
        x, h, r = -1.5 + 3 * (i + 0.5) / n, P.u(1.9, 2.25), 1.5 / n * 1.04
        P.tube([(x, P.u(-0.03, 0.03), 0), (x, 0, h - 0.35), (x, 0, h)], [r, r * 0.95, 0.02], shade("#8a5f42", P.u(-0.16, 0.12)), sides=6)
    for z in (0.6, 1.4):
        beam(P, (-1.55, 0.16, z), (1.55, 0.16, z), 0.1)
        if not kit.FAR:
            beam(P, (-1.5, -0.13, z), (1.5, -0.13, z), (0.03, 0.08), "#d9c9a0")


@piece("signpost1", "small wood", far=False, note="Three arms, nothing written on them")
def _(P):
    P.tube([(0, 0, 0), (0.03, 0, 2.1)], [0.08, 0.065], TIMBER, sides=6)
    for z, a, c in ((1.75, 0.3, "#c9a06a"), (1.42, 2.7, "#b98a55"), (1.1, -0.7, "#c9a06a")):
        with P.moved(0, 0, z, turn=(0, 0, a)):
            for y in (-0.1, -0.05):
                q = [V((-0.18, y, 0)), V((0.62, y, 0)), V((0.8, y, 0.12)), V((0.62, y, 0.24)), V((-0.18, y, 0.24))]
                P.poly(q if y < -0.07 else q[::-1], c)
            for k, e in enumerate([((-0.18, 0), (0.62, 0)), ((0.62, 0), (0.8, 0.12)), ((0.8, 0.12), (0.62, 0.24)), ((0.62, 0.24), (-0.18, 0.24)), ((-0.18, 0.24), (-0.18, 0))]):
                (x0, z0), (x1, z1) = e
                P.poly([(x0, -0.05, z0), (x1, -0.05, z1), (x1, -0.1, z1), (x0, -0.1, z0)][::-1], shade(c, -0.2))
    P.tuft(0.1, -0.05, 6, 0.3)


@piece("bench1", "small garden", far=False)
def _(P):
    for y in (-0.16, 0.0, 0.16):
        P.box((1.5, 0.13, 0.06), shade(WOOD, P.u(-0.08, 0.12)), M=at(0, y, 0.42))
    for z in (0.62, 0.8):
        P.box((1.5, 0.05, 0.12), WOOD, M=at(0, 0.27 + (z - 0.6) * 0.2, z))
    for s in (-1, 1):
        P.box((0.1, 0.42, 0.42), TIMBER, M=at(s * 0.6, 0, 0))
        beam(P, (s * 0.6, 0.2, 0.3), (s * 0.6, 0.32, 0.95), 0.08)


@piece("campfire1", "camp small light", far=False, wind=0.12, note="Burning. effects/sprites.js has realistic flames for the game itself")
def _(P):
    for i in range(9):
        a = TAU * i / 9
        P.rock((0.14, 0.12, 0.11), "#8b8f96", n=12, M=at(math.cos(a) * 0.52, math.sin(a) * 0.52, 0, turn=(0, 0, a)))
    P.add(P.hull_bm((0.4, 0.4, 0.09), 18, 0.12, flat=0.0), lambda m, n: "#4a4040" if m.length > 0.26 else "#ff8a3c", glow=0.45)
    for i in range(5):
        a = TAU * i / 5 + 0.3
        P.tube([(math.cos(a) * 0.42, math.sin(a) * 0.42, 0.05), (math.cos(a) * -0.05, math.sin(a) * -0.05, 0.46)], [0.06, 0.05], "#5f4032", sides=5, cap="#ff9a4c")
    for i in range(9):
        a, k = TAU * i / 9 * 2, i / 9
        r, h, w = 0.2 * (1 - k), 0.42 + 0.5 * k + P.u(-0.05, 0.08), 0.11 + 0.05 * k
        o = V((math.cos(a) * r, math.sin(a) * r, 0.1))
        P.tube([o, o + V((0, 0, h * 0.35)), o + V((math.cos(a) * -0.03, 0, h))], [w * 0.7, w, 0.004], ("#ff7a2c", "#ffa63c", "#ffd86a")[i % 3], sides=5, glow=0.95, bend=(0, 1), vary=0.12)


@piece("campseat1", "camp small", far=False, note="Two logs to sit on, 2 m apart")
def _(P):
    for s in (-1, 1):
        with P.moved(0, s * 1.0, 0, turn=(0, 0, 0.15 * s)):
            P.tube([(-0.7, 0, 0.2), (0.7, 0, 0.2)], [0.21, 0.2], "#8a5f42", sides=8, cap="#d2a874")
            for x in (-0.45, 0.45):
                P.tube([(x, -0.17, 0.07), (x, 0.17, 0.07)], [0.07, 0.07], TIMBER, sides=5)


@piece("supplies1", "camp small market", note="Crates, a barrel and sacks")
def _(P):
    crate(P, -0.35, 0.1, s=0.62, turn=0.1)
    crate(P, -0.3, 0.12, 0.62, 0.45, turn=0.5)
    crate(P, 0.36, 0.25, s=0.5, turn=-0.2, fill="#8fb45a")
    barrel(P, 0.35, -0.42)
    sack(P, -0.25, -0.55)
    sack(P, -0.62, -0.42, s=0.8)


@piece("lamp1", "small light", far=False, note="A post with a hanging lantern, 2.4 m")
def _(P):
    P.tube([(0, 0, 0), (0.02, 0, 2.3)], [0.08, 0.06], TIMBER, sides=6)
    beam(P, (-0.1, 0, 2.18), (0.6, 0, 2.3), 0.08)
    beam(P, (0.02, 0, 1.85), (0.4, 0, 2.25), 0.05)
    lantern(P, 0.5, 0, 1.75, 1.15, hang=0.1)
    P.rock((0.2, 0.18, 0.12), STONE, n=12, M=at(-0.05, -0.05, 0))


@piece("lampline1", "small light", far=False, wind=0.05, leaves=None, note="Lights on a line, 6 m between two posts")
def _(P):
    for s in (-1, 1):
        P.tube([(s * 3, 0, 0), (s * 3.05, 0, 2.7)], [0.07, 0.05], TIMBER, sides=5)
    e = lambda t: V((-3 + 6 * t, 0, 2.62 - 2.6 * t * (1 - t)))
    n = 12
    for i in range(n):
        P.tube([e(i / n), e((i + 1) / n)], [0.012, 0.012], "#4a3b33", sides=3, bend=0.5)
        if 0 < i:
            p = e(i / n)
            P.add(P.hull_bm((0.075, 0.075, 0.09), 10, 0.03), P.r.choice(("#ffd58a", "#ffb46a", "#ffe6a8")), glow=0.95, M=at(*p) @ at(0, 0, -0.1), bend=0.5)


@piece("washline1", "small", far=False, wind=0.25, leaves=None, note="Washing in the wind")
def _(P):
    for s in (-1, 1):
        beam(P, (s * 1.6, 0, 0), (s * 1.6, 0, 1.75), 0.08)
        beam(P, (s * 1.6, -0.25, 1.65), (s * 1.6, 0.25, 1.65), 0.06)
    P.tube([(-1.6, 0, 1.66), (0, 0, 1.56), (1.6, 0, 1.66)], [0.01] * 3, "#d9c9a0", sides=3)
    for x, w, h, c in ((-1.15, 0.5, 0.72, "#f3eee0"), (-0.5, 0.42, 0.5, "#4f8a9c"), (0.12, 0.55, 0.8, "#e8a33c"), (0.78, 0.4, 0.45, "#c9453f"), (1.25, 0.24, 0.3, "#f3eee0")):
        z = 1.6
        for a, b in ((0, 0.5), (0.5, 1)):
            q = [V((x - w / 2, 0.04 * math.sin(b * 4), z - h * b)), V((x + w / 2, -0.04 * math.sin(b * 4), z - h * b)), V((x + w / 2, -0.04 * math.sin(a * 4), z - h * a)), V((x - w / 2, 0.04 * math.sin(a * 4), z - h * a))]
            P.poly(q, c, bend=lambda p, h=h: (z - p.z) / 0.8, vary=0.03)
            P.poly(q[::-1], shade(c, -0.1), bend=lambda p, h=h: (z - p.z) / 0.8, vary=0.03)


@piece("scarecrow1", "farm small", far=False)
def _(P):
    beam(P, (0, 0, 0), (0, 0, 1.6), 0.08)
    beam(P, (-0.7, 0, 1.15), (0.7, 0, 1.2), 0.06)
    P.box((0.5, 0.26, 0.6), "#4f7f96", M=at(0, 0, 0.72), taper=-0.1, wonk=0.03)
    for s in (-1, 1):
        P.tube([(s * 0.2, 0, 1.18), (s * 0.58, 0, 1.16)], [0.11, 0.1], "#4f7f96", sides=6)
        for i in range(4):
            P.tube([(s * 0.56, 0, 1.17), (s * 0.78, P.u(-0.1, 0.1), 1.17 + P.u(-0.12, 0.08))], [0.02, 0.008], THATCH, sides=3)
    P.box((0.16, 0.03, 0.16), "#e8c56a", M=at(0.1, -0.15, 0.85, turn=(0, 0.2, 0)))
    P.add(P.hull_bm((0.21, 0.2, 0.22), 24, 0.04), "#e3cb92", M=at(0, 0, 1.52))
    for s in (-1, 1):
        P.add(P.hull_bm((0.03, 0.02, 0.035), 8, 0), "#3b2a20", M=at(s * 0.08, -0.19, 1.55))
    cone(P, 0.4, 0.4, 1.64, "#a8713f", layers=1, sides=8, over=0, zig=0.1, knob=False)


@piece("beehives1", "farm garden small", far=False, note="Three hives on a bench")
def _(P):
    P.box((1.9, 0.6, 0.09), WOOD, M=at(0, 0, 0.32))
    for x in (-0.8, 0.8):
        P.box((0.1, 0.5, 0.33), TIMBER, M=at(x, 0, 0))
    for i in range(3):
        c = shade("#e3b84f", 0.05 * i)
        drum(P, [(0.4, 0.24), (0.5, 0.27), (0.6, 0.25), (0.7, 0.26), (0.8, 0.2), (0.88, 0.19), (0.96, 0.08), (0.99, 0.04)], lambda m, n, c=c: shade(c, -0.1 if int(m.z * 10) % 2 else 0.05), sides=10, M=at(-0.62 + i * 0.62, 0, 0))
        P.box((0.12, 0.05, 0.07), "#3b2a20", M=at(-0.62 + i * 0.62, -0.26, 0.45))


@piece("haystack1", "farm", note="1.8 m")
def _(P):
    P.add(P.hull_bm((0.95, 0.95, 1.6), 44, 0.07, flat=0.0), lambda m, n: shade(THATCH, 0.1 * n.z - 0.05), M=at(0, 0, 0), vary=0.2)
    for i in range(30 if not kit.FAR else 6):
        a, z = P.u(0, TAU), P.u(0.1, 1.2)
        r = 0.95 * math.sqrt(1 - (z / 1.6) ** 2)
        P.blade((math.cos(a) * r, math.sin(a) * r, z), (math.cos(a) * (r + 0.16), math.sin(a) * (r + 0.16), z - 0.2), 0.05, "#f0d27a", bend=0.3, paint=0)
    beam(P, (0.7, -0.75, 0), (0.45, -0.5, 1.6), 0.05, TIMBER)


@piece("forge1", "stone light", note="A smith's hearth, anvil and tools under a roof")
def _(P):
    for x in (-1.5, 1.5):
        for y in (-1.1, 1.1):
            beam(P, (x, y, 0), (x, y, 2.1), 0.15)
    gable(P, 3.2, 2.4, 2.1, 1.0, over=0.25, color="#77706c", rows=4, fill=False)
    P.box((1.3, 0.95, 0.85), STONE, M=at(-0.6, 0.55, 0), wonk=0.04, vary=0.16)
    P.box((0.95, 0.6, 0.06), "#ff8a3c", M=at(-0.6, 0.5, 0.86), glow=0.9)
    for i in range(9 if not kit.FAR else 2):
        P.add(P.hull_bm((0.09, 0.09, 0.07), 9, 0.1), P.r.choice(("#4a3a38", "#ffb04c")), glow=0.35, M=at(-0.6 + P.u(-0.4, 0.4), 0.5 + P.u(-0.22, 0.22), 0.94))
    P.box((0.75, 0.6, 1.0), STONE, M=at(-0.6, 0.85, 1.3), taper=0.35)
    chimney(P, -0.6, 0.85, 2.3, 1.4, 0.45)
    P.tube([(0.65, -0.2, 0), (0.65, -0.2, 0.55)], [0.24, 0.22], "#8a5f42", sides=8, cap="#d2a874")
    P.box((0.5, 0.2, 0.13), "#55606a", M=at(0.65, -0.2, 0.68))
    P.box((0.26, 0.16, 0.14), "#55606a", M=at(0.65, -0.2, 0.55))
    P.tube([(0.88, -0.2, 0.75), (1.1, -0.2, 0.77)], [0.08, 0.01], "#55606a", sides=6)
    barrel(P, 1.15, 0.7, s=0.9, lid="#4f8aa0")
    if not kit.FAR:
        beam(P, (0.2, 1.05, 1.5), (1.4, 1.05, 1.5), 0.05)
        for i in range(4):
            beam(P, (0.35 + i * 0.28, 1.0, 1.5), (0.35 + i * 0.28, 1.0, 1.05), 0.04)
            P.box((0.16, 0.07, 0.1), IRON, M=at(0.35 + i * 0.28, 1.0, 0.98))


@piece("belltower1", "landmark stone", note="6 m, with a golden bell")
def _(P):
    P.box((1.9, 1.9, 0.3), STONE, wonk=0.04)
    P.box((1.55, 1.55, 3.3), "#cfc3ac", M=at(0, 0, 0.3), taper=0.1)
    if not kit.FAR:
        for i in range(24):
            z, k = P.u(0.4, 3.2), P.r.randrange(4)
            r = 0.78 - 0.024 * z
            x = P.u(-0.5, 0.5)
            q = [(x, -r), (r, x), (x, r), (-r, x)][k]
            P.box((P.u(0.3, 0.45) if k % 2 == 0 else 0.08, 0.08 if k % 2 == 0 else P.u(0.3, 0.45), 0.2), shade("#b9ad97", P.u(-0.14, 0.12)), M=at(*q, z), wonk=0.02)
    P.box((1.75, 1.75, 0.16), TIMBER, M=at(0, 0, 3.6))
    for sx in (-1, 1):
        for sy in (-1, 1):
            P.box((0.18, 0.18, 1.25), TIMBER, M=at(sx * 0.66, sy * 0.66, 3.75))
    drum(P, [(4.0, 0.4), (4.1, 0.33), (4.4, 0.24), (4.6, 0.12), (4.62, 0.1)], "#e0a83c", sides=10)
    P.add(P.hull_bm((0.08,) * 3, 8, 0), "#a5752c", M=at(0, 0, 3.97))
    beam(P, (-0.7, 0, 4.7), (0.7, 0, 4.7), 0.12)
    for a in range(4):
        z0 = 5.0
        p = [V((math.cos(TAU * (a + k) / 4 + math.pi / 4) * 1.5, math.sin(TAU * (a + k) / 4 + math.pi / 4) * 1.5, z0)) for k in (0, 1)]
        P.poly([p[0], p[1], V((0, 0, z0 + 1.35))], shade(ROOF, 0.06 * (a % 2)))
        P.poly([p[1], p[0], V((0, 0, z0 + 0.08))], "#4a3328")
    P.tube([(0, 0, 6.2), (0, 0, 6.75)], [0.035, 0.02], "#d9a441", sides=4)
    door(P, 0, -0.8, 0.3, 0.7, 1.3)


@piece("statue1", "garden small stone", note="A robot and a small friend, in stone")
def _(P):
    P.box((1.2, 1.2, 0.32), STONE, wonk=0.03)
    P.box((0.95, 0.95, 0.4), shade(STONE, 0.1), M=at(0, 0, 0.32), wonk=0.02)
    s = mossy("#b5b2aa", 0.85)
    with P.moved(0, 0, 0.72):
        P.add(P.hull_bm((0.24, 0.24, 0.24), 26, 0.02), s, M=at(0, 0, 0.22))
        P.add(P.hull_bm((0.3, 0.22, 0.36), 26, 0.04), s, M=at(0, 0, 0.74))
        P.add(P.hull_bm((0.29, 0.26, 0.25), 28, 0.03), s, M=at(0, -0.02, 1.26))
        for x in (-0.1, 0.1):
            P.add(P.hull_bm((0.06, 0.03, 0.06), 10, 0), "#77746e", M=at(x, -0.26, 1.28))
        P.tube([(0.28, 0, 0.9), (0.46, -0.1, 0.7), (0.4, -0.3, 0.62)], [0.09, 0.08, 0.08], "#b5b2aa", sides=6)
        P.tube([(-0.28, 0, 0.9), (-0.5, 0, 1.15), (-0.52, -0.05, 1.5)], [0.09, 0.08, 0.08], "#b5b2aa", sides=6)
        P.add(P.hull_bm((0.13, 0.16, 0.12), 18, 0.05), s, M=at(0.4, -0.38, 0.78))
    P.ivy(26, ((-0.6, -0.6, 0), (0.6, 0.6, 0.8)), size=0.12)


@piece("arbor1", "garden", wind=0.15, note="A green arch with roses")
def _(P):
    for s in (-1, 1):
        for y in (-0.35, 0.35):
            beam(P, (s * 0.85, y, 0), (s * 0.85, y, 1.9), 0.09, "#e6dfcf")
        for z in (0.5, 1.0, 1.5):
            beam(P, (s * 0.85, -0.35, z), (s * 0.85, 0.35, z), 0.05, "#e6dfcf")
    n = 5
    for y in (-0.35, 0.35):
        p = [V((math.cos(math.pi * i / n) * 0.85, y, 1.9 + math.sin(math.pi * i / n) * 0.6)) for i in range(n + 1)]
        for a, b in zip(p, p[1:]):
            beam(P, a, b, 0.09, "#e6dfcf")
    for i in range(11 if not kit.FAR else 6):
        a = math.pi * (i + 0.5) / (11 if not kit.FAR else 6)
        P.leaves_blob((math.cos(a) * 0.9, 0, 1.9 + math.sin(a) * 0.64), (0.3, 0.46, 0.2), "#6c9a4a", n=16, bend=0.3)
    for i in range(24 if not kit.FAR else 6):
        a = P.u(0, math.pi)
        P.add(P.hull_bm((0.075,) * 3, 8, 0.1), "#f08aa8", M=at(math.cos(a) * 1.08, P.u(-0.46, 0.46), 1.92 + math.sin(a) * 0.84), bend=0.4)
    for s in (-1, 1):
        P.leaves_blob((s * 0.9, 0, 0.3), (0.32, 0.5, 0.36), "#6c9a4a", n=18, bend=0.2)


@piece("fountain1", "garden stone water", note="Two bowls. The water stands still: add drops with water.js")
def _(P):
    drum(P, [(0, 1.5), (0.4, 1.55), (0.5, 1.62)], "#c4bca8", sides=12, top=False)
    drum(P, [(0.5, 1.62), (0.5, 1.4), (0.34, 1.38)], "#d3cbb8", sides=12, top=False)
    P.poly([(math.cos(TAU * i / 12) * 1.42, math.sin(TAU * i / 12) * 1.42, 0.38) for i in range(12)], "#5fb3cf", vary=0)
    P.poly([(math.cos(TAU * i / 9) * 0.8, math.sin(TAU * i / 9) * 0.8, 0.39) for i in range(9)], "#83cfe2", vary=0)
    P.tube([(0, 0, 0.3), (0, 0, 0.6), (0, 0, 1.0), (0, 0, 1.2)], [0.34, 0.2, 0.16, 0.3], "#c4bca8", sides=8)
    drum(P, [(1.15, 0.25), (1.35, 0.72), (1.42, 0.74)], "#d3cbb8", sides=10, top=False)
    P.poly([(math.cos(TAU * i / 10) * 0.7, math.sin(TAU * i / 10) * 0.7, 1.37) for i in range(10)], "#83cfe2", vary=0)
    P.tube([(0, 0, 1.3), (0, 0, 1.6), (0, 0, 1.75), (0, 0, 1.95)], [0.12, 0.09, 0.15, 0.02], "#c4bca8", sides=7)
