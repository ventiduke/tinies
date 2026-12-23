"""Great works of a time long gone: quiet, overgrown, and some of them still humming."""

import math

import kit
from carpentry import *  # noqa: F403
from kit import TAU, V, at, bend_line, mix, shade

PIECES, piece = register("relic ruin")
METAL, PALE, CYAN = "#8f9aa3", "#c2bcae", "#7ff0e0"


def ringxz(P, r0, r1, depth, n, color, start=0.0, end=TAU, glow=0, wonk=0.0, z=0.0):
    """A band standing upright: blocks round a circle in the XZ plane."""
    for i in range(n):
        a = start + (end - start) * (i + 0.5) / n
        w = (end - start) / n * (r0 + r1) / 2 * 1.04
        P.box((w, depth * P.u(1 - wonk, 1 + wonk), r1 - r0), color(i) if callable(color) else color, M=at(math.sin(a) * r0, 0, z + math.cos(a) * r0, turn=(0, a, 0)), glow=glow, wonk=wonk * 0.1, taper=-0.06)


@piece("bighead1", "robot landmark", wind=0.06, note="A giant asleep in the ground, 3.6 m")
def _(P):
    c = lambda m, n: MOSS if n.z > 0.55 and math.sin(m.x * 2.3 + m.y * 1.7) > -0.2 else mix("#9aa39a", "#7d877f", 0.5 - 0.5 * n.z)
    with P.moved(0, 0.2, -0.5, turn=(-0.16, 0.13, 0.1)):
        P.add(P.hull_bm((1.65, 1.6, 2.25), 64, 0.03, flat=-0.55, merge=0.1), c, M=at(0, 0, 1.9), vary=0.12)
        drum(P, [(2.35, 1.72), (2.6, 1.7)], "#7d877f", sides=16, top=False)
        P.box((2.3, 0.5, 0.75), "#aab2a8", M=at(0, -1.38, 0.55), taper=0.1, wonk=0.05)
        P.box((1.5, 0.12, 0.16), "#3c4442", M=at(0, -1.62, 1.38))
        for s in (-1, 1):
            P.tube([(s * 0.66, -1.3, 2.05), (s * 0.68, -1.72, 2.05)], [0.44, 0.4], "#7d877f", sides=10, cap="#3c4442")
            P.tube([(s * 0.68, -1.7, 2.05), (s * 0.68, -1.75, 2.05)], [0.27, 0.25], "#ffcf7a" if s > 0 else "#4f5956", sides=9, glow=0.65 if s > 0 else 0)
            P.tube([(s * 1.5, 0, 2.0), (s * 1.95, 0, 2.0)], [0.55, 0.45], "#8a948b", sides=9)
        P.tube([(0.5, 0.2, 4.0), (0.62, 0.25, 4.6)], [0.07, 0.05], IRON, sides=5)
        P.add(P.hull_bm((0.13,) * 3, 10, 0), "#c9453f", M=at(0.62, 0.25, 4.66))
    P.ivy(170, ((-2.2, -2.2, 0), (2.2, 2.0, 3.0)), size=0.2)
    for x, y, w in ((-1.7, -0.9, 1.5), (1.8, -0.4, 1.7), (0.6, 1.6, 2.2)):
        turf(P, x, y, w, w * 0.8, 0.6, n=20)
    for x, y in ((-1.2, -1.9), (0.9, -2.0), (2.1, -1.0)):
        P.tuft(x, y, 7, 0.4)


@piece("hand1", "robot landmark", wind=0.06, note="An open hand from the ground. Something could nest in it")
def _(P):
    c = lambda m, n: MOSS if n.z > 0.75 and math.sin(m.x * 3 + m.y * 2) > 0 else "#98a199"
    P.tube([(0, 0.35, -0.2), (0, 0.2, 0.55), (0, 0, 0.95)], [0.62, 0.5, 0.62], "#8a948b", sides=9)
    drum(P, [(0.45, 0.62), (0.62, 0.62)], "#6f7974", sides=10, top=False, M=at(0, 0.2, 0))
    P.box((1.6, 1.35, 0.42), c, M=at(0, -0.1, 0.92, turn=(0.12, 0, 0)), bevel=0.1, wonk=0.04)
    for i, x in enumerate((-0.62, -0.2, 0.22, 0.63)):
        b = (0.9, 1.05, 1.0, 0.8)[i]
        p = [V((x, -0.62, 1.2)), V((x * 1.2, -1.0, 1.35 + b * 0.45)), V((x * 1.32, -1.12, 1.35 + b)), V((x * 1.36, -0.98, 1.35 + b * 1.45))]
        for a, q in zip(p, p[1:]):
            d = (q - a).normalized() * 0.05
            P.tube([a + d, q - d], [0.19, 0.17], c if not callable(c) else "#a2aba2", sides=7)
        for q in p[1:-1]:
            P.add(P.hull_bm((0.2,) * 3, 12, 0.02), "#6f7974", M=at(*q))
    p = [V((0.8, 0.1, 1.1)), V((1.3, -0.1, 1.4)), V((1.35, -0.4, 1.95))]
    for a, q in zip(p, p[1:]):
        P.tube([a, q], [0.22, 0.18], "#a2aba2", sides=7)
    P.add(P.hull_bm((0.23,) * 3, 12, 0.02), "#6f7974", M=at(*p[1]))
    P.add(P.hull_bm((0.62, 0.5, 0.2), 20, 0.1), "#5f4433", M=at(0, -0.15, 1.28))
    for i in range(6):
        P.tuft(P.u(-0.45, 0.45), P.u(-0.45, 0.2), 5, 0.3, z=1.36)
    P.ivy(70, ((-0.9, -0.9, 0), (0.9, 0.9, 1.9)), size=0.15)
    turf(P, 0, 0.3, 2.4, 2.0, 0.35, n=20)


@piece("gatering1", "landmark light", wind=0.05, note="A ring 5 m high. The inner lights turn slowly")
def _(P):
    P.box((3.6, 1.7, 0.35), mossy("#a9a598"), wonk=0.05)
    P.box((2.6, 2.4, 0.2), mossy("#b9b4a6"), wonk=0.05)
    n = 22 if not kit.FAR else 12
    ringxz(P, 2.05, 2.55, 0.75, n, lambda i: mossy(shade("#a9a598", 0.09 * (i % 3) - 0.08)), wonk=0.05, z=2.6)
    for a in (0.0, 1.05, 2.1, 4.2, 5.25):
        P.box((0.66, 0.95, 0.5), mossy("#8d8a80"), M=at(math.sin(a) * 2.38, 0, 2.6 + math.cos(a) * 2.38, turn=(0, a, 0)), wonk=0.04)
        P.box((0.2, 1.0, 0.2), CYAN, M=at(math.sin(a) * 2.52, 0, 2.6 + math.cos(a) * 2.52, turn=(0, a, 0)), glow=0.8)
    with P.part("lights", spin=((0, 1, 0), 2.5), at=(0, 0, 2.6)):
        ringxz(P, 1.86, 2.02, 0.4, 24 if not kit.FAR else 12, lambda i: CYAN if i % 4 == 0 else METAL, glow=0.12, z=2.6)
    P.ivy(90, ((-2.8, -0.7, 0), (-0.6, 0.7, 3.2)), size=0.17)
    for x, y in ((2.0, -1.2), (-2.1, 1.1), (1.2, 1.4)):
        P.rock((0.35, 0.3, 0.25), "#a9a598", n=16, M=at(x, y, 0))


@piece("monorail1", "metal landmark", note="A carriage on its beam, 7 m. It stands on two legs")
def _(P):
    for x in (-2.4, 2.4):
        P.broken((0.7, 0.9, 1.5), mossy(CONCRETE), M=at(x, 0, 0), chips=4)
    P.broken((7.6, 0.62, 0.55), mossy(CONCRETE), M=at(0, 0, 1.5), chips=5)
    c = rusty("#9fb0b4", 0.45, 2.2)
    with P.moved(-0.2, 0, 2.08, turn=(0.05, 0, 0)):
        for s in (-1, 1):
            P.box((5.2, 0.16, 0.62), c, M=at(0, s * 0.82, 0.0), wonk=0.02)
            P.box((5.2, 0.12, 0.3), c, M=at(0, s * 0.82, 1.42), wonk=0.02)
            n = 7 if not kit.FAR else 3
            for i in range(n + 1):
                P.box((0.16, 0.12, 0.85), c, M=at(-2.6 + 5.2 * i / n, s * 0.82, 0.6))
            P.box((5.25, 0.05, 0.12), "#e0913c", M=at(0, s * 0.91, 0.42))
            for x in (-1.15, 1.15) if not kit.FAR else ():
                for k in (-0.24, 0.24):
                    P.box((0.44, 0.06, 1.4), rusty("#c9d3d0", 0.3), M=at(x + k, s * 0.9, 0.06))
                    P.box((0.28, 0.03, 0.55), "#3f5662", M=at(x + k, s * 0.935, 0.78))
        P.box((5.2, 1.6, 0.1), "#5f6a6c", M=at(0, 0, 0))
        n = 5 if not kit.FAR else 3
        for i in range(n):  # the rounded roof
            a0, a1 = math.pi * i / n, math.pi * (i + 1) / n
            q = [V((-2.7, math.cos(a0) * 0.9, 1.7 + math.sin(a0) * 0.34)), V((2.7, math.cos(a0) * 0.9, 1.7 + math.sin(a0) * 0.34)), V((2.7, math.cos(a1) * 0.9, 1.7 + math.sin(a1) * 0.34)), V((-2.7, math.cos(a1) * 0.9, 1.7 + math.sin(a1) * 0.34))]
            P.poly(q[::-1], mossy("#9fb0b4", 0.9)(sum(q, V()) / 4, V((0, 0, math.sin((a0 + a1) / 2)))), vary=0.1)
        for s in (-1, 1):  # sloping ends
            for y0, y1 in ((-0.9, 0.9),):
                q = [V((s * 2.6, y0, 0)), V((s * 2.6, y1, 0)), V((s * 3.15, y1 * 0.72, 0.62)), V((s * 3.15, y0 * 0.72, 0.62))]
                P.poly(q if s > 0 else q[::-1], "#9fb0b4")
                q = [V((s * 3.15, y0 * 0.72, 0.62)), V((s * 3.15, y1 * 0.72, 0.62)), V((s * 2.7, y1, 1.72)), V((s * 2.7, y0, 1.72))]
                P.poly(q if s > 0 else q[::-1], "#9fb0b4")
                e = lambda k, y: V((s * (3.15 - 0.45 * k + 0.015), y * (0.72 + 0.28 * k) * 0.9, 0.62 + 1.1 * k))
                for ya, yb in ((-0.92, -0.06), (0.06, 0.92)):
                    w = [e(0.12, ya), e(0.12, yb), e(0.82, yb), e(0.82, ya)]
                    P.poly(w if s > 0 else w[::-1], "#7fc3d6", glow=0.2)
                P.box((0.1, 1.3, 0.1), "#e0913c", M=at(s * 3.13, 0, 0.5))
            for y in (-1, 1):
                q = [V((s * 2.6, y * 0.9, 0)), V((s * 3.15, y * 0.65, 0.62)), V((s * 2.7, y * 0.9, 1.72)), V((s * 2.6, y * 0.9, 1.72))]
                P.poly(q if s * y < 0 else q[::-1], "#8fa0a4")
                P.add(P.hull_bm((0.05, 0.12, 0.08), 8, 0), "#e8d9a0", M=at(s * 2.98, y * 0.45, 0.42))
        for i in range(4):
            P.box((0.6, 1.4, 0.42), "#b9573f", M=at(-1.8 + i * 1.2, 0, 0.1), wonk=0.04)
        if not kit.FAR:
            P.leaves_blob((0.6, 0.2, 0.7), (0.45, 0.4, 0.4), "#6c9a4a", n=18)
            P.leaves_blob((-1.7, 0, 0.75), (0.35, 0.4, 0.35), "#7ba552", n=16)
    P.ivy(120, ((-3.6, -1.1, 0), (0.5, 1.1, 3.4)), size=0.18)


@piece("rocket1", "metal landmark", wind=0.08, note="Never left. 8 m, leaning")
def _(P):
    turf(P, 0, 0, 3.6, 3.2, 0.5, n=26)
    c = rusty("#b3b7b0", 0.42, 1.4)
    with P.moved(0, 0, 0.35, turn=(0, 0.3, 0.3)):
        drum(P, [(0, 0.5), (0.5, 0.95), (2.0, 1.08), (3.9, 0.98), (5.0, 0.72)], c, sides=11, vary=0.12)
        drum(P, [(5.0, 0.72), (6.1, 0.42), (6.9, 0.0)], rusty("#c9553f", 0.3, 1.4), sides=11)
        drum(P, [(1.9, 1.12), (2.15, 1.12)], "#c9553f", sides=11, top=False)
        drum(P, [(4.9, 0.78), (5.05, 0.76)], IRON, sides=11, top=False)
        for i in range(3):
            a = TAU * i / 3 + 0.5
            with P.moved(turn=(0, 0, a)):
                for y in (-0.06, 0.06):
                    q = [V((0.85, y, 0.4)), V((1.95, y, -0.45)), V((1.95, y, 0.35)), V((1.05, y, 2.0))]
                    P.poly(q if y < 0 else q[::-1], "#c9553f")
                for a0, b0 in ((V((0.85, 0, 0.4)), V((1.95, 0, -0.45))), (V((1.95, 0, -0.45)), V((1.95, 0, 0.35))), (V((1.95, 0, 0.35)), V((1.05, 0, 2.0)))):
                    beam(P, a0, b0, 0.13, "#a5452f")
        with P.moved(0, -1.0, 3.2):
            window(P, 0, 0, -0.35, 0.7, 0.7, round_=True, lit=0.25, frame=IRON)
        window(P, 0, -0.8, 4.3, 0.42, 0.42, round_=True, lit=0, frame=IRON, bars=False)
    P.ivy(170, ((-1.4, -1.6, 0), (3.2, 1.6, 5.0)), size=0.18)


@piece("biodome1", "landmark glass garden", wind=0.06, note="A garden under broken glass, 7 m wide")
def _(P):
    R, m, rows = 3.4, 14 if not kit.FAR else 8, 4 if not kit.FAR else 2
    drum(P, [(0, R + 0.35), (0.3, R + 0.25)], "#c2bcae", sides=m * 1, vary=0.14)
    drum(P, [(0.3, R - 0.1), (0.33, R - 0.12)], GRASS, sides=m)
    e = lambda k, i: V((math.cos(TAU * i / m) * R * math.cos(math.pi / 2 * k / (rows + 0.4)), math.sin(TAU * i / m) * R * math.cos(math.pi / 2 * k / (rows + 0.4)), 0.3 + R * 0.92 * math.sin(math.pi / 2 * k / (rows + 0.4))))
    gone = {(1, 9), (2, 9), (2, 10), (3, 10), (3, 9), (1, 3), (3, 2), (0, 11)}
    panes = []
    for k in range(rows):
        for i in range(m):
            a, b, c, d = e(k, i), e(k, i + 1), e(k + 1, i + 1), e(k + 1, i)
            for p, q in ((a, d), (d, c)) if (k, i) not in {(2, 9), (3, 9)} else ():
                beam(P, p, q, 0.09, "#8f9a94")
            if (k, i) not in gone or kit.FAR:
                panes.append([a, b, c, d])
    if not kit.FAR:
        P.poly([e(rows, i) for i in range(m)], "#8f9a94")
    with P.part("glass", glass=0.24):
        for q in panes:
            P.poly(q, "#cdeaf2", vary=0.12)
    from trees import trunk
    trunk(P, [(0.3, 0.2, 0.3), (0.45, 0.2, 2.0), (0.3, 0.3, 3.4)], (0.2, 0.1), "#7f5a40", roots=0)
    for x, y, z, s in ((0.3, 0.3, 4.2, 0.95), (1.05, 0.0, 3.3, 0.7), (-0.4, 0.7, 3.2, 0.65)):
        P.leaves_blob((x, y, z), (s, s, s * 0.8), "#6c9a4a", n=26)
    for x, y, s in ((-1.7, -0.9, 0.75), (1.9, 1.0, 0.65), (-1.2, 1.5, 0.8), (1.5, -1.5, 0.55)):
        P.tube([(x, y, 0.3), (x, y, 0.3 + s * 1.3)], [0.08, 0.06], "#7f5a40", sides=5)
        P.leaves_blob((x, y, 0.4 + s * 1.7), (s, s, s * 0.85), P.r.choice(("#7ba552", "#5f8f4d", "#8db45a")), n=22)
    for i in range(16 if not kit.FAR else 5):
        a, r = P.u(0, TAU), P.u(0.6, 2.8)
        P.tuft(math.cos(a) * r, math.sin(a) * r, 6, 0.45, z=0.32)


@piece("shrine1", "stone small light", note="A crystal that floats and turns, 2.4 m")
def _(P):
    for r, z in ((1.35, 0), (1.05, 0.2), (0.78, 0.4)):
        drum(P, [(z, r), (z + 0.21, r * 0.97)], mossy("#b5b0a3", 0.9), sides=8, spin=0.5, vary=0.14)
    for s in (-1, 1):
        P.broken((0.36, 0.5, 1.35), mossy("#a9a598"), M=at(s * 0.62, 0.12, 0.6), chips=3)
    n = 7 if not kit.FAR else 4
    for i in range(n):
        a = -math.pi / 2 + math.pi * (i + 0.5) / n
        P.box((0.4, 0.52, 0.34), mossy(shade("#b5b0a3", 0.08 * (i % 2))), M=at(math.sin(a) * 0.6, 0.12, 1.92 + math.cos(a) * 0.5, turn=(0, a, 0)), wonk=0.03)
    P.box((0.5, 0.42, 0.32), "#a9a598", M=at(0, 0.1, 0.6), wonk=0.03)
    with P.part("crystal", spin=((0, 0, 1), 5), at=(0, 0.1, 1.45)):
        with P.moved(0, 0.1, 1.45):
            drum(P, [(-0.36, 0.0001), (0.02, 0.19), (0.1, 0.18), (0.44, 0.0)], lambda m, q: shade("#6fe8c8", 0.3 * q.x), sides=6, vary=0.2)
    for i, f in enumerate(P.parts["crystal"][0]):
        P.parts["crystal"][0][i] = (*f[:2], 0.75, *f[3:])
    P.ivy(46, ((-1.3, -0.8, 0), (-0.3, 0.8, 1.8)), size=0.13)


@piece("obelisk1", "stone light landmark", note="5 m of dark stone with lines of light")
def _(P):
    P.box((1.7, 1.7, 0.3), mossy("#8d8a80"), wonk=0.05)
    c = "#4c5560"
    P.broken((0.95, 0.95, 4.4), c, M=at(0, 0, 0.3), cuts=[((0, 0, 4.1), (0.5, 0, 0.85)), ((0, 0, 4.1), (-0.5, 0, 0.85)), ((0, 0, 4.1), (0, 0.5, 0.85)), ((0, 0, 4.1), (0, -0.5, 0.85))], chips=2)
    for k in range(4):
        with P.moved(turn=(0, 0, TAU * k / 4)):
            y = -0.485
            for x, z, w, h in ((0, 0.8, 0.07, 1.3), (0.16, 1.5, 0.07, 1.5), (-0.17, 2.3, 0.07, 1.2), (0.08, 2.06, 0.23, 0.07), (-0.08, 2.3, 0.22, 0.07), (0, 3.6, 0.2, 0.2))[: 6 if not kit.FAR else 2]:
                P.box((w, 0.03, h), CYAN, M=at(x, y, z), glow=0.8)
    for i in range(5):
        a = P.u(0, TAU)
        P.tuft(math.cos(a) * 1.0, math.sin(a) * 1.0, 6, 0.4)
    P.rock((0.4, 0.35, 0.3), "#8d8a80", n=16, M=at(1.0, 0.6, 0), moss=MOSS)


@piece("windturbine1", "metal landmark", note="Three blades, still turning. 9 m")
def _(P):
    drum(P, [(0, 0.75), (0.3, 0.7)], CONCRETE, sides=9)
    P.tube([(0, 0, 0.2), (0, 0, 7.6)], [0.36, 0.2], rusty("#d5d8d2", 0.15, 1), sides=9)
    P.box((0.5, 1.2, 0.5), "#c5cac6", M=at(0, 0.1, 7.45), bevel=0.08)
    P.box((0.52, 0.2, 0.12), "#c9553f", M=at(0, 0.6, 7.95))
    with P.part("blades", spin=((0, 1, 0), 9), at=(0, -0.65, 7.7)):
        with P.moved(0, -0.65, 7.7):
            P.add(P.hull_bm((0.26, 0.3, 0.26), 18, 0.02), "#e0dfd6")
            for i in range(3):
                with P.moved(turn=(0, TAU * i / 3 + 0.4, 0)):
                    for s in (-1, 1):
                        q = [V((-0.09, 0, 0.15)), V((0.12, 0, 0.15)), V((0.36, 0.06, 0.9)), V((0.05, 0.02, 3.5)), V((-0.06, 0, 3.5))]
                        P.poly([p + V((0, s * 0.03, 0)) for p in (q if s < 0 else q[::-1])], "#e6e5dc" if i else "#d9b8a0", vary=0.03)
    P.ivy(60, ((-0.5, -0.5, 0), (0.5, 0.5, 3.2)), size=0.16)


@piece("antenna1", "metal landmark light", note="A great dish on a tower, 7 m. It still listens")
def _(P):
    P.broken((2.4, 2.4, 1.6), mossy(CONCRETE), chips=5)
    door(P, 0, -1.22, 0.05, 0.8, 1.3, color="#6f7d84", frame=IRON)
    P.tube([(0, 0, 1.6), (0, 0, 3.6)], [0.5, 0.36], rusty(METAL, 0.3), sides=9)
    with P.moved(0, 0, 4.2, turn=(0.72, 0, 0.3)):
        P.box((0.7, 0.5, 0.9), IRON, M=at(0, 0, -0.6))
        n = 14 if not kit.FAR else 9
        R = [(0, 0.0), (0.12, 0.8), (0.45, 1.6), (0.95, 2.3)]
        for side in (1, -1):
            for (z0, r0), (z1, r1) in zip(R, R[1:]):
                for i in range(n):
                    a, b = TAU * i / n, TAU * (i + 1) / n
                    if (i, r1) in ((3, 2.3), (4, 2.3), (9, 2.3)) and not kit.FAR:
                        continue
                    q = [V((math.cos(t) * r, math.sin(t) * r, z)) for t, r, z in ((a, r1, z1), (b, r1, z1), (b, r0, z0), (a, r0, z0))]
                    if r0 == 0:
                        q = q[:3]
                    P.poly(q if side > 0 else [v - V((0, 0, 0.05)) for v in q][::-1], shade("#dcdcd2", -0.12 * (i % 2)) if side > 0 else "#8f9a94", vary=0.06)
        for i in range(3):
            a = TAU * i / 3
            beam(P, (math.cos(a) * 1.7, math.sin(a) * 1.7, 0.55), (0, 0, 1.95), 0.06, IRON)
        P.add(P.hull_bm((0.2, 0.2, 0.26), 14, 0.02), "#c9553f", M=at(0, 0, 1.95))
        P.add(P.hull_bm((0.08,) * 3, 8, 0), "#ff7a5c", glow=1, M=at(0, 0, 2.25))
    P.ivy(110, ((-1.4, -1.4, 0), (1.4, 1.4, 2.4)), size=0.17)


@piece("generator1", "metal light", note="A machine that still hums, with a turning ring")
def _(P):
    P.broken((2.6, 2.2, 0.4), mossy(CONCRETE), chips=4)
    drum(P, [(0.4, 0.85), (0.7, 0.8), (0.75, 0.62), (2.0, 0.62), (2.05, 0.8), (2.3, 0.75), (2.55, 0.4)], rusty("#7f8f98", 0.3), sides=10)
    drum(P, [(0.8, 0.66), (1.95, 0.66)], lambda m, n: "#ffb04c" if int(m.z * 8) % 2 else "#6a767e", sides=10, top=False)
    for f, face in enumerate(P.faces):
        if abs(face[1][0] - kit.lin("#ffb04c")[0]) < 0.12 and face[1][1] > 0.3 and face[1][2] < 0.12:
            P.faces[f] = (*face[:2], 0.75, *face[3:])
    with P.part("ring", spin=((0, 0, 1), 12), at=(0, 0, 1.35)):
        with P.moved(0, 0, 1.35):
            n = 12 if not kit.FAR else 8
            for i in range(n):
                a = TAU * i / n
                P.box((0.5, 0.16, 0.22), "#c9553f" if i % 3 == 0 else "#aeb8ba", M=at(math.cos(a) * 0.95, math.sin(a) * 0.95, -0.11, turn=(0, 0, a + math.pi / 2)))
    for s in (-1, 1):
        P.tube(bend_line([(s * 0.6, 0.2, 2.2), (s * 1.15, 0.3, 2.0), (s * 1.2, 0.3, 0.9), (s * 1.6, 0.35, 0.15), (s * 2.2, 0.3, 0.12)], 3), [0.11] * 13, "#a5673f", sides=6)
    P.box((0.6, 0.35, 0.9), "#6f7d84", M=at(0.2, -1.05, 0.4), taper=0.1)
    P.box((0.42, 0.04, 0.28), CYAN, M=at(0.2, -1.22, 0.85), glow=0.7)
    for i, c in enumerate(("#ff7a5c", "#ffd06a", "#8fe07a")):
        P.box((0.07, 0.04, 0.07), c, M=at(0.06 + i * 0.14, -1.23, 0.68), glow=0.9)
    P.ivy(60, ((-1.4, -1.2, 0), (-0.3, 1.2, 2.0)), size=0.15)


@piece("capsule1", "metal small", note="Came down by parachute. The hatch is open")
def _(P):
    with P.moved(0, 0, -0.12, turn=(0.1, 0.12, 0)):
        drum(P, [(0, 0.7), (0.18, 1.0), (0.32, 1.02), (1.35, 0.5), (1.5, 0.32)], lambda m, n: "#5a4a44" if m.z < 0.2 else rusty("#d8d5c8", 0.2)(m), sides=11)
        window(P, 0.62, -0.62, 0.62, 0.34, 0.34, turn=0.8, round_=True, bars=False, lit=0.4, frame=IRON)
        P.box((0.55, 0.06, 0.62), "#3a3f44", M=at(-0.2, -0.84, 0.42, turn=(-0.46, 0, -0.25)))
        P.box((0.6, 0.62, 0.07), "#c9553f", M=at(-0.55, -1.5, 0.14, turn=(0.05, 0.05, 0.4)))
        drum(P, [(0.34, 1.04), (0.5, 0.98)], "#4f6a78", sides=11, top=False)
        drum(P, [(1.5, 0.3), (1.66, 0.2)], "#c9553f", sides=9)
    for i in range(5):  # the cloth, long since grown over
        P.tube([(0, 0, 1.35), (P.u(0.6, 1.2), 0.6 + i * 0.3, 0.6), (1.8 + P.u(0, 0.4), 0.6 + i * 0.42, 0.1)], [0.012] * 3, "#d9c9a0", sides=3)
    n, c = 14, V((2.5, 1.5, 0))  # one striped canopy, fallen in on itself
    ring = lambda r, z, w: [c + V((math.cos(TAU * i / n) * r * 1.25, math.sin(TAU * i / n) * r, z + w * math.sin(i * 2.6))) for i in range(n)]
    rows = [ring(1.25, 0.02, 0.0), ring(1.08, 0.24, 0.07), ring(0.72, 0.36, 0.08), ring(0.34, 0.24, 0.05)]
    for a, b in zip(rows, rows[1:]):
        for i in range(n):
            j = (i + 1) % n
            P.poly([a[i], a[j], b[j], b[i]], "#e07a3c" if i % 2 else CREAM, vary=0.05)
    P.poly(rows[-1], "#e07a3c")
    P.ivy(34, ((-1.0, 0.0, 0), (1.0, 1.0, 1.1)), size=0.13)
    P.tuft(-0.9, -0.5, 7, 0.35)
    P.tuft(1.0, -0.3, 7, 0.3)


@piece("vault1", "metal stone landmark light", note="A round door in a hillside. Shut")
def _(P):
    turf(P, 0, 1.6, 6.4, 4.4, 3.3, n=44)
    P.broken((3.9, 1.3, 3.1), mossy(CONCRETE), M=at(0, -0.25, 0), chips=5)
    for s in (-1, 1):
        P.broken((0.7, 2.2, 2.2), mossy(PALE), M=at(s * 2.2, -0.9, 0, turn=(0, 0, s * 0.2)), chips=4)
    with P.moved(0, -0.95, 1.4):
        P.tube([(0, 0.1, 0), (0, -0.12, 0)], [1.35, 1.35], "#6f7d84", sides=14)
        P.tube([(0, -0.1, 0), (0, -0.26, 0)], [1.12, 1.08], rusty("#93a0a6", 0.35, 2), sides=14)
        for i in range(8 if not kit.FAR else 4):
            a = TAU * i / (8 if not kit.FAR else 4)
            P.box((0.24, 0.2, 0.34), "#55606a", M=at(math.sin(a) * 1.05, -0.2, math.cos(a) * 1.05, turn=(0, a, 0)))
        with P.moved(0, -0.36, 0):
            for i in range(3):
                a = math.pi * i / 3
                beam(P, (math.sin(a) * -0.55, 0, math.cos(a) * -0.55), (math.sin(a) * 0.55, 0, math.cos(a) * 0.55), 0.08, "#d9a441")
            P.tube([(0, 0.1, 0), (0, -0.08, 0)], [0.17, 0.15], "#d9a441", sides=8)
    P.box((0.3, 0.06, 0.4), CYAN, M=at(1.62, -0.93, 1.3), glow=0.7)
    for s in (-1, 1):
        P.box((0.35, 0.1, 0.14), "#ffb04c", M=at(s * 1.2, -0.93, 2.75), glow=0.6)
    P.ivy(150, ((-2.6, -1.9, 0), (2.6, 0.4, 3.3)), size=0.18, low=False)
    for i in range(7):
        P.tuft(P.u(-2.4, 2.4), P.u(-2.2, -1.6), 6, 0.4)


@piece("hoverpad1", "metal light", note="3 m wide. Its rim still glows")
def _(P):
    drum(P, [(0, 1.75), (0.22, 1.6)], mossy("#7f8a90", 0.95), sides=12)
    drum(P, [(0.22, 1.34), (0.26, 1.3)], "#5f6a70", sides=12)
    n = 12
    for i in range(n):
        a = TAU * (i + 0.5) / n
        if i not in (4, 9):
            P.box((0.5, 0.12, 0.05), CYAN, M=at(math.cos(a) * 1.45, math.sin(a) * 1.45, 0.215, turn=(0, 0, a + math.pi / 2)), glow=0.75)
    for a in (0.5, 2.6, 4.7):
        P.box((0.5, 0.5, 0.75), rusty("#93a0a6", 0.3), M=at(math.cos(a) * 1.75, math.sin(a) * 1.75, 0, turn=(0, 0, a)), taper=0.3)
    P.box((0.9, 0.16, 0.02), "#e0a83c", M=at(0, 0, 0.26))
    P.box((0.16, 0.9, 0.02), "#e0a83c", M=at(0, 0, 0.265))
    P.tuft(1.5, -1.1, 7, 0.35)
    P.tuft(-1.6, 0.7, 7, 0.4)


@piece("arcade1", "stone landmark", wind=0.1, note="Three arches of an old aqueduct, 9 m long. Pieces stand end to end")
def _(P):
    c = "#c2b69c"
    n = 9 if not kit.FAR else 5
    for i in range(4):
        P.broken((0.75, 1.2, 2.9), mossy(c), M=at(-4.5 + i * 3, 0, 0), chips=5)
        P.box((0.95, 1.4, 0.2), shade(c, 0.1), M=at(-4.5 + i * 3, 0, 2.75), wonk=0.03)
    for i in range(3):
        cx = -3 + i * 3
        for k in range(n):
            if i == 2 and 5 <= k <= 6 and not kit.FAR:
                continue
            a = -math.pi / 2 + math.pi * (k + 0.5) / n
            P.box((0.45 * 9 / n, 1.05, 0.42), shade(c, P.u(-0.12, 0.08)), M=at(cx + math.sin(a) * 1.13, 0, 2.95 + math.cos(a) * 1.13, turn=(0, a, 0)), wonk=0.03)
    P.broken((5.9, 1.25, 0.9), mossy(c), M=at(-1.95, 0, 4.42), chips=6)
    P.broken((1.7, 1.25, 0.9), mossy(c), M=at(3.95, 0, 4.42), chips=3, cuts=[((-0.5, 0, 0.5), (-0.9, 0.1, 0.4))])
    for s in (-1, 1):
        P.broken((5.9, 0.25, 0.35), mossy(shade(c, 0.08)), M=at(-1.95, s * 0.5, 5.3), chips=4)
    P.ivy(190, ((-4.9, -0.8, 0), (-1.0, 0.8, 5.4)), size=0.19)
    if not kit.FAR:
        for x in (-2.6, -0.4, 0.8):
            P.vine((x, -0.64, 5.0), P.u(1.0, 1.8))
    for x, y in ((2.3, -1.2), (3.2, -0.9), (2.8, 1.0)):
        P.rock((0.5, 0.4, 0.35), c, n=16, M=at(x, y, 0), moss=MOSS)
