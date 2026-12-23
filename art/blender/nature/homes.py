"""Places to live in. Doors are 1.5 m high: made for a small robot and its friends."""

import math

import kit
from carpentry import *  # noqa: F403
from kit import TAU, V, at, mix, shade
from trees import branch, trunk

PIECES, piece = register("home building")


def cottage(P, w, d, h, rise, roof=ROOF, wall=PLASTER, style="shingle", wing=False, floors=1, rows=5):
    footing(P, w + 0.16, d + 0.16)
    room(P, w, d, h, wall, z=0.28, floors=floors)
    gable(P, w, d, h + 0.28, rise, color=roof, wall=wall, style=style, rows=rows)
    if wing:  # a small gable to the front, over the door
        with P.moved(w * 0.2, -d / 2 - 0.35, 0):
            footing(P, 1.5, 0.95)
            P.box((1.36, 0.9, h), wall, M=at(0, 0, 0.28), vary=0.05)
            for s in (-1, 1):
                P.box((0.15, 0.15, h), TIMBER, M=at(s * 0.63, -0.4, 0.28))
            with P.moved(0, 0.35, 0, turn=(0, 0, math.pi / 2)):
                gable(P, 1.65, 1.36, h + 0.2, 0.85, over=0.22, color=roof, wall=wall, style=style, rows=3)
            door(P, 0, -0.47, 0.3)


@piece("cottage1", "village", note="Plaster and timber, with a porch")
def _(P):
    cottage(P, 4.2, 3.1, 1.95, 1.75, wing=True)
    window(P, -1.25, -1.57, 0.95)
    flowers(P, -1.25, -1.72, 0.7, 0.8)
    window(P, -2.12, 0, 0.95, turn=-math.pi / 2)
    window(P, 2.12, 0.1, 0.95, turn=math.pi / 2)
    window(P, 2.12, 0, 2.45, 0.42, 0.42, turn=math.pi / 2)
    window(P, 0.9, 1.57, 0.95, turn=math.pi)
    chimney(P, -1.25, 0.6, 2.6, 1.6)
    lantern(P, 1.65, -1.72, 1.55)


@piece("cottage2", "village", note="Two floors and a blue roof")
def _(P):
    cottage(P, 3.4, 3.0, 3.5, 1.6, roof="#4f7f96", floors=2)
    door(P, -0.7, -1.54, 0.3)
    window(P, 0.75, -1.54, 0.95)
    for x in (-0.8, 0.75):
        window(P, x, -1.54, 2.6)
    flowers(P, 0.75, -1.7, 2.35, 0.8)
    for s in (-1, 1):
        window(P, s * 1.72, 0, 2.6, turn=s * math.pi / 2)
        window(P, s * 1.72, 0, 0.95, turn=s * math.pi / 2)
    chimney(P, 1.0, 0.7, 4.0, 1.7)
    awning_z = 2.05
    with P.moved(-0.7, -1.85, 0):
        gable(P, 0.9, 0.7, awning_z, 0.35, over=0.14, color="#4f7f96", rows=2, fill=False, sag=0)


@piece("cottage3", "village farm", note="Low, thatched, of field stone")
def _(P):
    P.box((3.9, 2.8, 2.05), "#b7b0a2", vary=0.06)
    if not kit.FAR:
        for i in range(46):
            s, x = P.r.choice((-1, 1)), P.u(-1.8, 1.8)
            if i % 3:
                P.box((P.u(0.3, 0.5), 0.1, P.u(0.18, 0.28)), shade("#a9a294", P.u(-0.2, 0.16)), M=at(x, s * 1.4, P.u(0, 1.45)), wonk=0.03)
            else:
                P.box((0.1, P.u(0.3, 0.5), P.u(0.18, 0.28)), shade("#a9a294", P.u(-0.2, 0.16)), M=at(s * 1.95, P.u(-1.2, 1.2), P.u(0, 1.45)), wonk=0.03)
    gable(P, 3.9, 2.8, 2.05, 1.6, over=0.42, color=THATCH, style="thatch", wall="#b7b0a2", rows=4, sag=0.12)
    door(P, 0.2, -1.45, 0.05, color="#5f8f86")
    window(P, -1.2, -1.45, 0.75)
    window(P, 1.35, -1.45, 0.75, 0.5, 0.6)
    chimney(P, 1.55, 0, 2.9, 1.3, color="#a59e90")
    P.ivy(70, ((-2, -1.5, 0), (-1.2, 1.5, 2.2)), size=0.15)


@piece("hut1", "village", note="Round, of clay, with thatch")
def _(P):
    drum(P, [(0, 1.75), (0.15, 1.7), (1.55, 1.62)], "#b5714a", sides=14)
    if not kit.FAR:
        for i in range(16):
            a = P.u(0, TAU)
            P.box((P.u(0.3, 0.5), 0.06, 0.16), shade("#a9643f", P.u(-0.12, 0.1)), M=at(math.cos(a) * 1.68, math.sin(a) * 1.68, P.u(0.1, 1.2), turn=(0, 0, a + math.pi / 2)))
        for i in range(7):
            a = TAU * i / 7 + 0.3
            beam(P, (math.cos(a) * 1.7, math.sin(a) * 1.7, 0), (math.cos(a) * 1.72, math.sin(a) * 1.72, 1.6), 0.12)
    cone(P, 2.3, 2.1, 1.35, layers=4, sides=13)
    P.box((0.85, 0.2, 1.4), "#4a3328", M=at(0, -1.62, 0))
    for s in (-1, 1):
        P.box((0.14, 0.24, 1.45), TIMBER, M=at(s * 0.48, -1.66, 0))
    window(P, 1.2, -1.14, 0.75, 0.45, 0.45, turn=0.82)
    P.tube([(-1.9, -1.1, 0), (-1.9, -1.1, 0.2), (-1.9, -1.1, 0.4), (-1.9, -1.1, 0.52)], [0.12, 0.21, 0.17, 0.12], "#a35a3c", sides=8)


@piece("treehouse1", "forest", leaves="green", wind=0.08, note="In a tree of its own")
def _(P):
    bark = "#8a5a3c"
    trunk(P, [(0, 0, 0), (0.12, 0.05, 1.1), (0, 0, 2.3)], (0.62, 0.46), bark)
    spots = [(0.2, 1.1, 5.8, 1.35), (1.85, 0.7, 4.9, 1.0), (-1.75, 0.7, 5.0, 1.05), (-2.0, -0.4, 3.5, 0.75), (1.95, -0.5, 3.3, 0.6), (0.1, 1.9, 4.5, 0.95)]
    for x, y, z, s in spots:
        branch(P, (0, 0, 2.0), (x, y, z - 0.35), 0.22, bark, lift=-0.1)
        P.leaves_blob((x, y, z), (s, s * 0.95, s * 0.85), "#6c9a4a", n=28, bend=0.5)
    P.box((2.3, 2.0, 0.14), WOOD, M=at(0, 0, 2.55), vary=0.1)
    if not kit.FAR:
        for i in range(7):
            P.box((0.32, 2.05, 0.05), shade(WOOD, P.u(-0.1, 0.15)), M=at(-0.98 + i * 0.327, 0, 2.68))
    for s in (-1, 1):
        beam(P, (0, 0, 1.7), (s * 0.95, -0.6, 2.56), 0.13)
        beam(P, (0, 0, 1.7), (s * 0.95, 0.7, 2.56), 0.13)
    with P.moved(-0.1, 0.2, 2.7):
        room(P, 1.5, 1.25, 1.25, "#c9a87c", braces=False)
        gable(P, 1.5, 1.25, 1.25, 0.75, over=0.25, color="#a5623f", wall="#c9a87c", rows=3)
        door(P, 0.36, -0.65, 0.02, 0.5, 1.0, step=False)
        window(P, -0.4, -0.65, 0.42, 0.4, 0.42)
    ladder(P, (0.75, -1.9, 0), (0.75, -1.02, 2.72))
    if not kit.FAR:
        for x in (-1.1, 1.1, -0.1):
            beam(P, (x, -0.95, 2.6), (x, -0.95, 3.15), 0.07)
        beam(P, (-1.15, -0.95, 3.1), (-0.05, -0.95, 3.1), 0.06)
    lantern(P, -1.0, -0.95, 2.05, hang=0.25)


@piece("burrow1", "meadow forest", leaves="grass", note="Under a hill, with a round door")
def _(P):
    P.add(P.hull_bm((3.1, 2.4, 2.3), 46, 0.06, flat=0.0, merge=0.12), lambda m, q: (shade(GRASS, 0.1 * q.z - 0.05), 0.95) if m.y > -2.1 and q.z > -0.5 else None, M=at(0, 1.35, 0), vary=0.08)
    P.box((3.6, 0.5, 1.62), PLASTER, M=at(0, -1.15, 0), vary=0.04)
    P.poly([(-1.8, -1.4, 1.62), (1.8, -1.4, 1.62), (0, -1.4, 2.12)], PLASTER, vary=0.04)
    for s in (-1, 1):
        turf(P, s * 2.55, -0.7, 1.6, 2.2, 1.5)
        beam(P, (s * 1.85, -1.45, 0), (s * 1.75, -1.45, 1.75), 0.18)
        beam(P, (s * 1.95, -1.45, 1.65), (0, -1.45, 2.15), 0.2)
    for i in range(5 if not kit.FAR else 0):
        turf(P, -1.6 + i * 0.8, -0.35, 1.1, 0.9, 2.4 - abs(i - 2) * 0.16, n=18)
    door(P, 0.25, -1.4, 0.05, w=1.4, color="#3f8f7c", round_=True)
    window(P, -1.1, -1.4, 0.65, 0.6, 0.6, round_=True)
    window(P, 1.45, -1.4, 0.75, 0.4, 0.4, round_=True, bars=False)
    chimney(P, 1.2, 0.8, 1.9, 0.9, 0.36)
    flowers(P, -1.1, -1.6, 0.35, 0.8)
    for i in range(4):
        P.rock((0.26, 0.22, 0.06), "#b3ada0", n=14, M=at(0.25 + P.u(-0.15, 0.15), -1.9 - i * 0.5))
    for x, y, h in ((-2.2, -1.6, 0.35), (2.3, -1.7, 0.4), (0.6, 0.6, 0.35), (-1.0, 1.2, 0.3)):
        P.tuft(x, y, 7, h, GRASS, 0.08, 0.12, z=0 if y < -1 else 2.1 if x > 0 else 1.9)


@piece("cabin1", "forest snow", note="Of logs")
def _(P):
    w, d, n, r = 3.6, 2.8, 9 if not kit.FAR else 3, 0.13 if not kit.FAR else 0.34
    P.box((w - 0.2, d - 0.2, 2.4), "#7a5237")
    for k in range(n):
        z = r + k * 2 * r * 0.95
        for s in (-1, 1):
            P.tube([(-w / 2 - 0.25, s * d / 2, z), (w / 2 + 0.25, s * d / 2, z)], [r, r], shade("#9a6a44", P.u(-0.12, 0.1)), sides=6, cap="#d2a874")
            P.tube([(s * w / 2, -d / 2 - 0.25, z + r * 0.9), (s * w / 2, d / 2 + 0.25, z + r * 0.9)], [r, r], shade("#9a6a44", P.u(-0.12, 0.1)), sides=6, cap="#d2a874")
    gable(P, w, d, 2.46, 1.45, color="#5f7f5c", wall="#9a6a44", over=0.45)
    door(P, 0.6, -d / 2 - 0.12, 0.05)
    window(P, -0.8, -d / 2 - 0.13, 0.75, 0.7, 0.65)
    window(P, -w / 2 - 0.13, 0, 0.8, turn=-math.pi / 2)
    chimney(P, -1.1, 0.5, 3.0, 1.3)
    for i in range(9 if not kit.FAR else 3):  # firewood
        P.tube([(2.0, -0.8 + (i % 5) * 0.24 + (i // 5) * 0.12, 0.12 + (i // 5) * 0.21), (2.55, -0.8 + (i % 5) * 0.24 + (i // 5) * 0.12, 0.12 + (i // 5) * 0.21)], [0.11, 0.11], "#8a5a3a", sides=6, cap="#dcb684")


@piece("stilthouse1", "marsh water coast", note="Stands in water: its feet reach 0.8 m down")
def _(P):
    for x in (-1.5, 0, 1.5):
        for y in (-1.6, 0, 1.3):
            P.tube([(x * 1.04, y * 1.04, -0.8), (x, y, 1.55)], [0.12, 0.1], TIMBER, sides=6)
    if not kit.FAR:
        for s in (-1, 1):
            beam(P, (-1.5, s * 1.45, 0.4), (1.5, s * 1.45, 1.4), 0.08)
            beam(P, (s * 1.5, -1.5, 1.4), (s * 1.5, 1.3, 0.4), 0.08)
    for i in range(10 if not kit.FAR else 1):
        n = 10 if not kit.FAR else 1
        P.box((3.7 / n - 0.02, 3.9, 0.12), shade(WOOD, P.u(-0.1, 0.12)), M=at(-1.85 + 3.7 * (i + 0.5) / n, -0.25, 1.52))
    with P.moved(0, 0.35, 1.64):
        room(P, 2.7, 2.1, 2.0, "#a8c0b4")
        gable(P, 2.7, 2.1, 2.0, 1.1, color="#8a6f9c", wall="#a8c0b4")
        door(P, 0.55, -1.1, 0.02, step=False)
        window(P, -0.65, -1.1, 0.65)
        for s in (-1, 1):
            window(P, s * 1.38, 0, 0.65, turn=s * math.pi / 2)
    if not kit.FAR:
        for x in (-1.75, -0.6, 1.75):
            beam(P, (x, -2.1, 1.6), (x, -2.1, 2.3), 0.08)
        beam(P, (-1.8, -2.1, 2.25), (-0.55, -2.1, 2.25), 0.07)
    ladder(P, (0.6, -2.5, -0.6), (0.6, -2.2, 1.7))
    lantern(P, -1.75, -2.1, 2.32)


@piece("containerhome1", "ruin", wind=0.05, note="An old freight box, made into a home")
def _(P):
    L, W, H, c = 4.4, 2.1, 2.05, "#5f7f96"
    ribs = 15 if not kit.FAR else 3
    P.box((L - 0.1, W - 0.16, H), shade(c, -0.25), M=at(0, 0, 0.08))
    for s in (1, -1):
        for i in range(ribs):
            P.box((L / ribs - 0.005, 0.09, H - 0.2), mix(c, RUST, 0.75 if i in (3, 9) else 0.08 * (i % 2)), M=at(-L / 2 + L * (i + 0.5) / ribs, s * (W / 2 - (0.05 if i % 2 else 0)), 0.18))
        P.box((0.09, W - 0.1, H - 0.2), c, M=at(s * (L / 2 - 0.04), 0, 0.18))
        for zz in (0.06, H - 0.02):
            P.box((L + 0.06, 0.13, 0.15), shade(c, -0.18), M=at(0, s * W / 2, zz))
    for x in (-L / 2, L / 2):
        for y in (-W / 2, W / 2):
            P.box((0.15, 0.15, H + 0.12), shade(c, -0.25), M=at(x, y, 0.04))
    P.box((L, W, 0.06), rusty(c, 0.3, 1.5), M=at(0, 0, H + 0.08))
    door(P, -0.55, -W / 2 - 0.05, 0.12, 0.8, 1.5, color="#d9d2be")
    window(P, 0.85, -W / 2 - 0.05, 0.85, 0.9, 0.65)
    window(P, L / 2 + 0.03, 0, 0.85, turn=math.pi / 2)
    with P.moved(0.1, -W / 2 - 0.55, 0):
        awning(P, 3.2, 1.0, H + 0.1, a="#e0a33c", n=6)
    barrel(P, 2.0, -1.5, color="#5f9a5c")
    crate(P, 1.45, -1.45, s=0.42, fill="#8fb45a")
    for x, y in ((-1.4, 0.3), (-0.9, -0.2), (-1.7, -0.3)):  # a garden on the roof
        P.leaves_blob((x, y, H + 0.25), (0.3, 0.28, 0.25), "#7ba552", n=14, bend=0.2)
    P.box((0.9, 0.6, 0.05), "#3f5f9a", M=at(1.2, 0.2, H + 0.3, turn=(0.5, 0, 0)))
    P.tube([(1.9, 0.7, H), (1.9, 0.7, H + 1.3)], [0.02, 0.012], IRON, sides=3)
    P.ivy(60, ((-2.3, -1.2, 0), (-1.2, 1.2, 1.8)), size=0.15)


@piece("tent1", "camp village", leaves=None, note="Striped, for fairs")
def _(P):
    n = 12 if not kit.FAR else 8
    ring = lambda r, z, k=0: [V((math.cos(TAU * i / n) * r, math.sin(TAU * i / n) * r, z)) for i in range(n)]
    a, b, top = ring(1.6, 0), ring(1.75, 1.25), V((0, 0, 2.75))
    e = ring(1.95, 1.18)
    for i in range(n):
        j, c = (i + 1) % n, CLOTH if i % 2 else CREAM
        front = abs((TAU * (i + 0.5) / n) - 1.5 * math.pi) < 0.3
        if front:
            P.poly([a[i], a[i].lerp(a[j], 0.22), b[i].lerp(b[j], 0.4), b[i]], c)
            P.poly([a[i].lerp(a[j], 0.8), a[j], b[j], b[i].lerp(b[j], 0.6)], c)
            P.poly([p * 0.9 for p in (a[i], a[j], b[j], b[i])], "#4a2f38")
        else:
            P.poly([a[i], a[j], b[j], b[i]], c, vary=0.03)
        P.poly([e[i], e[j], top], c, vary=0.03)
        P.poly([e[j], e[i], b[i], b[j]], shade(c, -0.3), vary=0.03)
        P.poly([e[i], V((e[i] + e[j]) / 2) - V((0, 0, 0.24)), e[j]], shade(c, -0.06), vary=0.03)
        if i % 3 == 0:
            d = e[i].normalized()
            P.tube([e[i], V((d.x * 2.7, d.y * 2.7, 0.05))], [0.015, 0.015], "#d9c9a0", sides=3)
            beam(P, (d.x * 2.66, d.y * 2.66, 0), (d.x * 2.74, d.y * 2.74, 0.2), 0.05)
    P.tube([(0, 0, 2.6), (0, 0, 3.0)], [0.05, 0.035], WOOD, sides=5)
    flag(P, 0, 0, 2.7, 0.75, 0.6, "#e8b33c")


@piece("tent2", "camp small", leaves=None, note="For one traveller")
def _(P):
    c = "#7f8f5c"
    for s in (-1, 1):
        p = [V((s * 1.0, -1.2, 0)), V((s * 1.0, 1.2, 0)), V((0, 1.2, 1.35)), V((0, -1.2, 1.35))]
        P.poly(p if s > 0 else p[::-1], c, vary=0.04)
        P.poly([q * 0.97 for q in (p[::-1] if s > 0 else p)], shade(c, -0.35))
        q = [V((s * 1.0, -1.2, 0)), V((0, -1.2, 1.35)), V((s * 0.32, -1.25, 0))]  # the flaps
        for r in (q, q[::-1]):
            P.poly(r, shade(c, 0.12))
        P.tube([(s * 0.52, 0, 0.7), (s * 1.55, 0, 0.05)], [0.012, 0.012], "#d9c9a0", sides=3)
        beam(P, (s * 1.5, 0, 0), (s * 1.6, 0, 0.16), 0.04)
    P.poly([(-1.0, 1.2, 0), (0, 1.2, 1.35), (1.0, 1.2, 0)], shade(c, -0.1))
    for y in (-1.2, 1.2):
        beam(P, (0, y, 0), (0, y, 1.42), 0.05)
    P.box((0.7, 1.7, 0.08), "#b9573f", M=at(0, 0, 0.01))
    P.add(P.hull_bm((0.26, 0.15, 0.09), 12, 0.05), CREAM, M=at(0, 0.7, 0.14))
    lantern(P, 0.6, -1.5, 0)


@piece("yurt1", "camp snow dry", leaves=None, note="Felt and rope")
def _(P):
    drum(P, [(0, 1.85), (1.35, 1.8)], CREAM, sides=16, vary=0.05)
    drum(P, [(1.3, 2.0), (1.95, 1.2), (2.4, 0.45), (2.42, 0.4)], lambda m, n: shade(CREAM, -0.08), sides=16, vary=0.06)
    drum(P, [(2.38, 0.46), (2.55, 0.4)], CLOTH, sides=10)
    if not kit.FAR:
        for z, c in ((0.25, "#c9703c"), (1.12, "#4f7f96")):
            drum(P, [(z, 1.87), (z + 0.16, 1.86)], c, sides=16, top=False)
        for i in range(16):
            a = TAU * (i + 0.5) / 16
            P.poly([(math.cos(a - 0.1) * 1.84, math.sin(a - 0.1) * 1.84, 0.72), (math.cos(a) * 1.86, math.sin(a) * 1.86, 0.55), (math.cos(a + 0.1) * 1.84, math.sin(a + 0.1) * 1.84, 0.72), (math.cos(a) * 1.85, math.sin(a) * 1.85, 0.89)], "#d99a3c")
    door(P, 0, -1.82, 0, 0.9, 1.35, color="#c9703c")


@piece("caravan1", "camp village", leaves=None, note="A home on wheels")
def _(P):
    P.box((2.9, 1.5, 0.14), WOOD, M=at(0, 0, 0.72))
    P.box((2.7, 1.4, 1.35), "#4f8a7c", M=at(0, 0, 0.86), taper=-0.08)
    n = 6 if not kit.FAR else 3
    arc = [V((0, math.cos(math.pi * i / n) * 0.92, 2.18 + math.sin(math.pi * i / n) * 0.55)) for i in range(n + 1)]
    for i in range(n):
        a, b = arc[i], arc[i + 1]
        for k in range(4 if not kit.FAR else 1):
            m = 4 if not kit.FAR else 1
            x0, x1 = -1.65 + 3.3 * k / m, -1.65 + 3.3 * (k + 1) / m
            P.poly([V((x0, *a.yz)), V((x0, *b.yz)), V((x1, *b.yz)), V((x1, *a.yz))], shade("#d9a441", P.u(-0.1, 0.08)))
    for s in (-1, 1):
        q = [V((s * 1.62, *p.yz)) for p in arc]
        P.poly(q if s > 0 else q[::-1], "#b9573f")
    P.box((3.3, 1.84, 0.08), "#b9573f", M=at(0, 0, 2.12))
    for x in (-0.95, 0.95):
        for y in (-0.78, 0.78):
            wheel(P, x, y, 0.45, 0.45)
    door(P, 0.1, -0.75, 0.9, 0.7, 1.15, color="#e8c56a", step=False)
    window(P, -0.85, -0.78, 1.25, 0.6, 0.55)
    window(P, 0, 0.78, 1.25, 0.8, 0.55, turn=math.pi)
    for i in range(3):
        P.box((0.7, 0.24, 0.05), WOOD, M=at(0.1, -0.95 - i * 0.2, 0.6 - i * 0.2))
    for x in (-0.24, 0.44):
        beam(P, (x, -0.8, 0.74), (x, -1.5, 0.04), (0.05, 0.12))
    chimney(P, -0.9, 0.3, 2.45, 0.55, 0.18, IRON)
    beam(P, (-1.45, 0.25, 0.7), (-2.6, 0.12, 0.45), 0.08)
    beam(P, (-1.45, -0.25, 0.7), (-2.6, -0.12, 0.45), 0.08)
    lantern(P, 1.35, -0.86, 1.6)


def wheel(P, x, y, z, r, turn=0.0, color=WOOD, t=0.09, spokes=8):
    """A cart wheel in the XZ plane."""
    n = 12 if not kit.FAR else 7
    with P.moved(x, y, z, turn=(0, 0, turn)):
        ring = lambda q, yy: [V((math.cos(TAU * i / n) * q, yy, math.sin(TAU * i / n) * q)) for i in range(n)]
        a, b, c, d = ring(r, -t / 2), ring(r * 0.8, -t / 2), ring(r, t / 2), ring(r * 0.8, t / 2)
        for i in range(n):
            j = (i + 1) % n
            P.poly([a[i], a[j], b[j], b[i]], color)
            P.poly([c[j], c[i], d[i], d[j]], color)
            P.poly([c[i], c[j], a[j], a[i]], IRON)
            P.poly([b[i], b[j], d[j], d[i]], shade(color, -0.2))
        for i in range(spokes // 2 if not kit.FAR else 2):
            aa = math.pi * i / (spokes // 2 if not kit.FAR else 2)
            e = V((math.cos(aa) * r * 0.82, 0, math.sin(aa) * r * 0.82))
            beam(P, -e, e, t * 0.55, shade(color, 0.1))
        P.tube([(0, -t, 0), (0, t, 0)], [r * 0.18, r * 0.18], IRON, sides=6)


@piece("tower2", "village stone", note="A round tower with a red hat, 7 m")
def _(P):
    drum(P, [(0, 1.5), (0.3, 1.35), (3.8, 1.12), (4.0, 1.4), (4.9, 1.4)], "#c9bfae", sides=12)
    if not kit.FAR:
        for i in range(44):
            a, z = P.u(0, TAU), P.u(0.1, 3.5)
            r = 1.36 - 0.24 * z / 3.8
            P.box((P.u(0.3, 0.5), 0.1, P.u(0.18, 0.26)), shade("#b5ab9a", P.u(-0.18, 0.14)), M=at(math.cos(a) * r, math.sin(a) * r, z, turn=(0, 0, a + math.pi / 2)), wonk=0.02)
        for i in range(12):
            a = TAU * i / 12
            beam(P, (math.cos(a) * 1.15, math.sin(a) * 1.15, 3.5), (math.cos(a) * 1.38, math.sin(a) * 1.38, 4.0), 0.14)
    cone(P, 1.65, 2.2, 4.8, ROOF, layers=4, sides=11, zig=0.18)
    door(P, 0, -1.38, 0.05, 0.85, 1.5)
    for k, a in enumerate((-0.9, 0.4, 1.9, 3.4)):
        window(P, math.cos(a) * 1.41, math.sin(a) * 1.41, 4.15, 0.42, 0.5, turn=a + math.pi / 2)
    window(P, 0.1, -1.2, 2.5, 0.4, 0.55)
    flag(P, 0, 0, 6.9, 0.9, 0.7)
    P.ivy(90, ((-1.6, -1.5, 0), (1.6, 1.5, 3.4)), size=0.17)


@piece("longhouse1", "village snow", note="A hall for many, 8 m")
def _(P):
    footing(P, 7.6, 3.6, 0.25)
    room(P, 7.4, 3.4, 2.05, "#a87b52", z=0.24)
    gable(P, 7.4, 3.4, 2.29, 2.3, over=0.55, color=THATCH, style="thatch", wall="#a87b52", rows=5, sag=0.2)
    for s in (-1, 1):  # crossed ends
        x = s * 4.2
        beam(P, (x, -0.5, 4.15), (x, 0.55, 5.25), (0.12, 0.16))
        beam(P, (x, 0.5, 4.15), (x, -0.55, 5.25), (0.12, 0.16))
        window(P, s * 2.3, -1.74, 0.7, 0.55, 0.55)
        window(P, s * 3.74, 0, 2.9, 0.5, 0.5, turn=s * math.pi / 2)
    door(P, 0, -1.74, 0.25, 1.3, 1.35, color="#7f4a34")
    for s in (-1, 1):
        P.add(P.hull_bm((0.32, 0.07, 0.32), 14, 0.02), ("#c9453f", "#4f7f96")[s > 0], M=at(s * 1.25, -1.8, 1.0))
        lantern(P, s * 0.95, -1.9, 1.1)


@piece("houseboat1", "water coast", leaves=None, note="Floats: its keel is under the water")
def _(P):
    L = 5.0
    ends = [(-L / 2, 0.35), (-L * 0.38, 0.8), (0, 1.0), (L * 0.32, 0.9), (L / 2, 0.12)]
    for (x0, w0), (x1, w1) in zip(ends, ends[1:]):
        for s in (-1, 1):
            p = [V((x0, s * w0 * 0.6, -0.4)), V((x1, s * w1 * 0.6, -0.4)), V((x1, s * w1, 0.5 + (0.3 if x1 > 2 else 0))), V((x0, s * w0, 0.5))]
            P.poly(p if s < 0 else p[::-1], "#a5563c")
            q = [V((x0, s * w0, 0.5)), V((x1, s * w1, 0.5 + (0.3 if x1 > 2 else 0)))]
            beam(P, q[0], q[1], 0.12, CREAM)
        P.poly([(x0, -w0, 0.42), (x1, -w1, 0.42), (x1, w1, 0.42), (x0, w0, 0.42)], WOOD)
    P.poly([(-L / 2, -0.21, -0.4), (-L / 2, -0.35, 0.5), (-L / 2, 0.35, 0.5), (-L / 2, 0.21, -0.4)][::-1], "#a5563c")
    with P.moved(-0.5, 0, 0.42):
        room(P, 2.2, 1.35, 1.15, "#8fb8b8", braces=False)
        gable(P, 2.2, 1.35, 1.15, 0.5, over=0.2, color="#4f6f8a", style="plank", wall="#8fb8b8", sag=0)
        door(P, 0.65, -0.7, 0.02, 0.6, 1.0, step=False)
        window(P, -0.4, -0.7, 0.45, 0.75, 0.42)
    P.tube([(1.4, 0, 0.4), (1.4, 0, 3.0)], [0.07, 0.05], WOOD, sides=6)
    flag(P, 1.4, 0, 2.2, 0.85, 0.7, "#e8b33c")
    chimney(P, -1.1, 0.2, 1.9, 0.5, 0.2, IRON)
    lantern(P, 2.0, 0, 0.45)
    barrel(P, 1.0, 0.5, 0.42, 0.7)


@piece("shed1", "farm village small", note="For tools")
def _(P):
    for i in range(8 if not kit.FAR else 1):
        n = 8 if not kit.FAR else 1
        for s in (-1, 1):
            P.box((1.9 / n - 0.01, 0.08, 1.75 if s < 0 else 1.5), shade("#b5875a", P.u(-0.16, 0.1)), M=at(-0.95 + 1.9 * (i + 0.5) / n, s * 0.7, 0), wonk=0.01)
    for s in (-1, 1):
        P.box((0.08, 1.4, 1.55), "#a87b52", M=at(s * 0.95, 0, 0))
    P.box((2.3, 1.9, 0.09), rusty("#8f9a94", 0.35, 2), M=at(0, 0, 1.68, turn=(-0.13, 0, 0)))
    door(P, -0.3, -0.75, 0.03, 0.75, 1.24, color="#7f8f5c")
    beam(P, (0.6, -0.85, 0), (0.7, -0.76, 1.3), 0.045)
    P.box((0.2, 0.05, 0.28), IRON, M=at(0.6, -0.87, 0.02))
    barrel(P, 1.2, -0.3, s=0.8)
