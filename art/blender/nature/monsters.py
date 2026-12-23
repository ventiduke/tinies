"""Creatures to be careful of. Imposing, never gory: spikes, brows, heavier and darker shapes than the gentle ones."""

import math

import kit
from beastkit import *  # noqa: F403
from mathutils import noise

PIECES, beast = register("monster")
MOSS = "#769a48"


def mossy(color, level=0.6, much=0.0):
    return lambda m, n, *_: MOSS if n.z > level and noise.noise(V(m) * 4) > much else mix(shade(color, -0.2), color, 0.5 + 0.5 * n.z)


@beast("golem", "biped", "#8f8f88", "stone big", note="Old stones that got up. 2.3 m", stride=0.9, heavy=1, fists=1)
def _(P):
    S, G = mossy(P.main), "#ffa23c"
    P.joint("body", (0, 0, 1.0))
    with P.on("body"):
        P.ell((0, 0.05, 1.52), (0.62, 0.42, 0.46), S, n=34, rough=0.08, merge=0.24)
        P.ell((0, 0.02, 1.02), (0.4, 0.31, 0.26), S, n=26, rough=0.08, merge=0.24)
        P.tube([(0, -0.32, 1.46), (0, -0.44, 1.46)], [0.19, 0.16], shade(P.main, -0.25), sides=6)
        P.tube([(0, -0.4, 1.46), (0, -0.455, 1.46)], [0.125, 0.115], G, sides=6, glow=0.85)
    P.joint("head", (0, -0.12, 1.85), "body")
    with P.on("head"):
        P.box((0.42, 0.38, 0.4), S, M=at(0, -0.2, 1.83), bevel=0.07, wonk=0.05)
        P.box((0.48, 0.12, 0.11), shade(P.main, -0.12), M=at(0, -0.4, 2.06), wonk=0.03)
        P.box((0.3, 0.05, 0.05), shade(P.main, -0.5), M=at(0, -0.39, 1.9))
    P.eyes(0.095, -0.4, 2.02, 0.036, out=0.0, color=G, glow=0.9, shine=False, tall=0.75)
    for s, n in ((1, "L"), (-1, "R")):
        with P.part_of(f"arm{n}", (s * 0.62, 0.02, 1.68), "body"):
            P.box((0.56, 0.56, 0.5), S, M=at(s * 0.76, 0.03, 1.46, turn=(0, s * 0.2, 0)), bevel=0.1, wonk=0.05, taper=0.12)
            P.box((0.34, 0.36, 0.5), S, M=at(s * 0.86, 0.02, 1.04, turn=(0, s * -0.06, 0)), bevel=0.06, wonk=0.03)
        with P.part_of(f"fore{n}", (s * 0.87, 0.0, 1.13), f"arm{n}"):
            P.box((0.48, 0.5, 0.56), S, M=at(s * 0.9, -0.02, 0.64), bevel=0.09, wonk=0.04, taper=0.2)
            P.box((0.42, 0.44, 0.24), S, M=at(s * 0.9, -0.05, 0.47), bevel=0.06, wonk=0.03)
            for i in range(3):
                P.box((0.11, 0.14, 0.15), shade(P.main, -0.1), M=at(s * 0.89 + (i - 1) * 0.12, -0.17, 0.4), bevel=0.03, wonk=0.02)
        P.leg(s, 0, (0.25, 0.02, 0.88), (0.28, 0.0, 0.5), (0.29, 0.0, 0.14), (0.2, 0.19, 0.2), P.main)
        with P.on(f"leg{n}0"):
            P.box((0.46, 0.48, 0.42), S, M=at(s * 0.27, 0.0, 0.5), bevel=0.08, wonk=0.04, taper=-0.06)
        with P.on(f"shin{n}0"):
            P.box((0.44, 0.46, 0.36), S, M=at(s * 0.29, 0.0, 0.14), bevel=0.08, wonk=0.04, taper=0.1)
            P.box((0.4, 0.52, 0.22), S, M=at(s * 0.29, -0.06, 0), bevel=0.05, wonk=0.04)


@beast("crystalspider", "crawl", "#86708f", "cave", note="Its back is worth a fortune. 1.6 m wide", stride=0.5, rear=1.1)
def _(P):
    C, K = P.main, ("#a7f0e6", "#c5b2ff", "#f6b7e6", "#8fd0ff")
    P.joint("body", (0, 0, 0.42))
    with P.on("body"):
        P.ell((0, 0.02, 0.42), (0.17, 0.2, 0.12), C, n=26)
        P.ell((0, 0.36, 0.52), (0.29, 0.33, 0.23), C, n=36, rough=0.06)
        for x, y, L, r, d in ((0, 0.36, 0.5, 0.1, (0, 0.1, 1)), (0.13, 0.28, 0.36, 0.075, (0.5, -0.2, 1)), (-0.13, 0.32, 0.38, 0.08, (-0.5, 0, 1)), (0.09, 0.5, 0.33, 0.07, (0.4, 0.6, 1)), (-0.08, 0.52, 0.28, 0.065, (-0.4, 0.7, 0.9)), (0.0, 0.17, 0.25, 0.06, (0, -0.7, 1))):
            o, v = V((x, y, 0.64)), V(d).normalized()
            P.tube([o, o + v * L * 0.72, o + v * L], [r, r * 0.95, 0.004], lambda m, t, i: K[i % 4], sides=5, glow=0.3, vary=0.2)
    P.joint("head", (0, -0.14, 0.42), "body")
    with P.on("head"):
        P.ell((0, -0.24, 0.41), (0.15, 0.14, 0.11), C, n=28)
        for s in (1, -1):
            P.horn([(s * 0.05, -0.33, 0.36), (s * 0.07, -0.41, 0.3), (s * 0.035, -0.4, 0.22)], 0.032, "#8d7486", sides=5)
    E = "#a6e6ff"
    P.eyes(0.045, -0.365, 0.445, 0.032, out=0.25, color=E, glow=0.75, shine=False, tall=1)
    for i, (x, y, z, r) in enumerate(((0.1, -0.335, 0.46, 0.022), (0.035, -0.34, 0.5, 0.018), (0.085, -0.31, 0.51, 0.015))):
        for s in (1, -1):
            P.eye(f"eye{i}{'L' if s > 0 else 'R'}", (s * x, y, z), (s * 0.5, -1, 0.5), r, color=E, glow=0.7, shine=False, tall=1, sides=6)
    for s, n in ((1, "L"), (-1, "R")):
        for k in range(4):
            a = 0.95 - k * 0.62
            hip, d = V((s * 0.13, -0.08 + k * 0.07, 0.42)), V((s * math.cos(a), -math.sin(a), 0))
            knee, foot = hip + d * 0.36 + V((0, 0, 0.27)), hip + d * 0.76 + V((0, 0, -0.42))
            with P.part_of(f"leg{n}{k}", hip, "body"):
                P.limb([hip, knee], [0.045, 0.036], C, sides=5)
            with P.part_of(f"shin{n}{k}", knee, f"leg{n}{k}"):
                P.ell(knee, (0.046,) * 3, shade(C, 0.14), n=10)
                P.limb([knee, knee.lerp(foot, 0.55), foot], [0.036, 0.028, 0.004], shade(C, 0.05), sides=5)


@beast("troll", "biped", "#7f8a45", "marsh big", note="Slow to wake, slow to stop. 2 m", stride=0.8, heavy=1.2)
def _(P):
    G, B = P.main, "#7a5238"
    T = lambda m, n, *_: mix(shade(G, -0.22), shade(G, 0.05), 0.5 + 0.5 * n.z)
    P.joint("body", (0, 0.05, 0.72))
    with P.on("body"):
        P.ell((0, 0.05, 1.02), (0.47, 0.4, 0.42), T, n=38, rough=0.05)
        P.ell((0, 0.16, 1.42), (0.52, 0.37, 0.33), T, n=34, rough=0.06)
        P.ell((0, -0.15, 0.98), (0.34, 0.24, 0.32), shade(G, 0.18), n=26)
        P.tube([(0, 0.04, 0.72), (0, 0.04, 0.84)], [0.43, 0.46], B, sides=10)
        for i in range(8):
            a = TAU * i / 8 + 0.2
            q = [(math.cos(a - 0.36) * 0.44, 0.04 + math.sin(a - 0.36) * 0.42, 0.76), (math.cos(a) * 0.43, 0.04 + math.sin(a) * 0.41, 0.42 + 0.06 * (i % 3)), (math.cos(a + 0.36) * 0.44, 0.04 + math.sin(a + 0.36) * 0.42, 0.76)]
            P.sheet(q, shade(B, -0.1 * (i % 2)), 0.02)
        P.tube([(0, -0.4, 0.8), (0, -0.43, 0.8)], [0.075, 0.07], BONE, sides=6)
        for x, y, z in ((0.3, 0.3, 1.66), (-0.2, 0.4, 1.6), (0.05, 0.36, 1.72)):
            P.ell((x, y, z), (0.09, 0.09, 0.05), MOSS, n=12, rough=0.15)
    P.joint("head", (0, -0.18, 1.42), "body")
    with P.on("head"):
        P.ell((0, -0.32, 1.46), (0.235, 0.22, 0.21), T, n=36, rough=0.04)
        P.ell((0, -0.41, 1.33), (0.2, 0.15, 0.1), T, n=24)
        P.ell((0, -0.545, 1.43), (0.062, 0.075, 0.062), shade(G, 0.15), n=14)
        P.box((0.34, 0.09, 0.075), shade(G, -0.25), M=at(0, -0.5, 1.545, turn=(0.15, 0, 0)), wonk=0.02)
        P.box((0.26, 0.03, 0.03), "#4a3326", M=at(0, -0.555, 1.335))
        for s in (1, -1):
            P.horn([(s * 0.17, -0.27, 1.6), (s * 0.35, -0.26, 1.68), (s * 0.4, -0.33, 1.86)], 0.075, "#d9cba6", bands=0.12)
            P.spike((s * 0.1, -0.54, 1.33), (s * 0.15, -0.25, 1), 0.105, 0.03)
    for s, n in ((1, "earL"), (-1, "earR")):
        with P.part_of(n, (s * 0.22, -0.28, 1.46), "head"):
            P.spike((s * 0.2, -0.28, 1.45), (s, 0.35, 0.1), 0.2, 0.062, G, flat=0.5, sides=5)
    P.eyes(0.09, -0.512, 1.5, 0.028, out=0.25, color="#ffe04a", glow=0.55, shine=False, tall=0.75)
    for s, n in ((1, "L"), (-1, "R")):
        with P.part_of(f"arm{n}", (s * 0.47, 0.1, 1.5), "body"):
            P.ell((s * 0.52, 0.1, 1.45), (0.19, 0.2, 0.21), T, n=20)
            P.limb([(s * 0.54, 0.1, 1.42), (s * 0.64, 0.05, 1.02)], [0.15, 0.13], T, sides=7)
        with P.part_of(f"fore{n}", (s * 0.64, 0.05, 1.02), f"arm{n}"):
            P.limb([(s * 0.64, 0.05, 1.04), (s * 0.66, -0.06, 0.74), (s * 0.66, -0.1, 0.56)], [0.135, 0.165, 0.13], T, sides=7)
            P.ell((s * 0.66, -0.13, 0.47), (0.14, 0.15, 0.13), T, n=18)
            for i in range(3):
                P.limb([(s * 0.66 + (i - 1) * 0.08, -0.21, 0.46), (s * 0.66 + (i - 1) * 0.085, -0.23, 0.33)], [0.045, 0.035], G, sides=5)
        P.leg(s, 0, (0.22, 0.05, 0.62), (0.26, 0.02, 0.38), (0.27, 0.05, 0.1), (0.21, 0.17, 0.15), T, paw=0.0)
        with P.on(f"shin{n}0"):
            P.ell((s * 0.28, -0.04, 0.08), (0.17, 0.24, 0.11), T, n=20, flat=-0.7)
            for i in range(3):
                P.ell((s * 0.28 + (i - 1) * 0.1, -0.24, 0.045), (0.05, 0.05, 0.045), shade(G, 0.2), n=9)


@beast("snapper", "rooted", "#79ac43", "plant", note="A plant with an appetite. It stays where it grew. 1.5 m", bite=52, turns=1.4)
def _(P):
    G, R, I = P.main, "#b8385e", "#8f2146"
    P.joint("body", (0, 0, 0.05))
    with P.on("body"):
        P.ell((0, 0, 0.08), (0.2, 0.2, 0.13), shade(G, -0.2), n=20, flat=-0.5)
    for i in range(5):
        a = TAU * i / 5 + 0.3
        with P.part_of(f"leaf{i}", (math.cos(a) * 0.1, math.sin(a) * 0.1, 0.1), "body"):
            d, w = V((math.cos(a), math.sin(a), 0)), V((-math.sin(a), math.cos(a), 0))
            for s in (1, -1):
                P.sheet([d * 0.08 + V((0, 0, 0.1)), d * 0.3 + w * s * 0.13 + V((0, 0, 0.17)), d * 0.52 + w * s * 0.08 + V((0, 0, 0.08)), d * 0.66 + V((0, 0, 0.02)), d * 0.34 + V((0, 0, 0.12))][::s], shade(G, -0.1 if s > 0 else -0.02))
    p = bend_line([(0, 0, 0.1), (0.06, 0.14, 0.42), (0.02, 0.22, 0.75), (0, 0.06, 1.02), (0, -0.05, 1.08)], 1)
    last = "body"
    for i in range(4):
        with P.part_of(f"stem{i}", p[i], last):
            P.limb([p[i], p[i + 1]], [0.085 - i * 0.008, 0.077 - i * 0.008], G, sides=7)
            for k in range(3):
                a = i * 2 + k * 2.1
                P.spike(p[i].lerp(p[i + 1], 0.25 + 0.27 * k), (math.cos(a), math.sin(a), 0.3), 0.13, 0.026, R)
        last = f"stem{i}"
    c = V((0, -0.05, 1.12))
    P.joint("head", c, last)
    with P.on("head"):
        P.ell(c + V((0, 0.02, 0.02)), (0.12, 0.12, 0.12), G, n=16)
    for name, up in (("jawTop", 1), ("jaw", -1)):
        with P.part_of(name, c, "head"):
            tilt = -0.3 * up
            f = lambda y, z: V((0, y * math.cos(tilt) - z * math.sin(tilt), y * math.sin(tilt) + z * math.cos(tilt)))
            rows = [(-0.52, 0.12, 0.05), (-0.42, 0.24, 0.13), (-0.24, 0.31, 0.21), (-0.04, 0.27, 0.2), (0.08, 0.12, 0.1)]
            n = 7
            shell = [[c + f(-y if False else y, 0) * 1 + V((math.cos(math.pi * i / (n - 1)) * w, 0, 0)) + f(0, up * math.sin(math.pi * i / (n - 1)) * h) for i in range(n)] for y, w, h in rows]
            for a, b in zip(shell, shell[1:]):
                for i in range(n - 1):
                    q = [a[i], a[i + 1], b[i + 1], b[i]]
                    m = sum(q, V()) / 4
                    if (q[1] - q[0]).cross(q[2] - q[0]).dot(m - c - f(-0.2, 0)) < 0:
                        q = q[::-1]
                    P.poly(q, G if (i + int(m.y * 9)) % 3 else shade(G, -0.15), vary=0.12)
            for a, b in zip(shell, shell[1:]):  # the inside of the mouth
                q = [a[0], a[-1], b[-1], b[0]]
                if (q[1] - q[0]).cross(q[2] - q[0]).z * up > 0:
                    q = q[::-1]
                P.poly(q, I, vary=0.08)
            P.poly([shell[0][i] for i in range(n)][::-up], G)
            for a, b in zip(shell, shell[1:4]):
                for e in (0, -1):
                    for k in (0.2, 0.7):
                        o = a[e].lerp(b[e], k)
                        P.spike(o + V((-0.02 if e == 0 else 0.02, 0, 0)), f(0, -up) + V((0, 0, 0)), 0.12, 0.028)
            for k in (-0.6, 0, 0.6):
                P.spike(c + f(-0.51, 0) + V((k * 0.12, 0, 0)), f(-0.1, -up), 0.13, 0.03)
            for i, (y, x) in enumerate(((-0.3, 0), (-0.12, 0.14), (-0.12, -0.14), (0.02, 0)) if up > 0 else ()):
                P.spike(c + f(y, 0.19) + V((x, 0, 0)), f(0.3, 1) + V((x * 2, 0, 0)), 0.13, 0.034, R)


@beast("wyvern", "biped", "#8f8a55", "mountain big fire", note="Walks on two legs, and flies. 2.6 m from tip to tip", stride=0.55, spread=1, flap=5, bite=34)
def _(P):
    G, W, M = P.main, "#d9c294", "#b98a63"
    P.joint("body", (0, 0.05, 0.62))
    with P.on("body"):
        P.limb([(0, 0.24, 0.55), (0, 0.06, 0.66), (0, -0.12, 0.84), (0, -0.2, 0.97)], [0.13, 0.21, 0.2, 0.12], lambda m, t, i: W if m.y < -0.02 - (m.z - 0.6) * 0.4 and abs(m.x) < 0.15 else G, sides=9)
        for y, z in ((0.0, 0.9), (0.14, 0.78), (0.25, 0.66)):
            P.spike((0, y, z - 0.02), (0, 0.6, 1), 0.13, 0.04, shade(G, -0.3), flat=0.4)
    P.joint("neck", (0, -0.17, 0.93), "body")
    with P.on("neck"):
        P.limb([(0, -0.15, 0.9), (0, -0.24, 1.08), (0, -0.29, 1.24)], [0.13, 0.095, 0.09], lambda m, t, i: W if m.y < -0.24 - (m.z - 1.08) * 0.35 and abs(m.x) < 0.06 else G, sides=8)
    P.joint("head", (0, -0.29, 1.25), "neck")
    with P.on("head"):
        P.loft([(-0.65, 1.265, 0.035, 0.026), (-0.6, 1.275, 0.062, 0.045), (-0.48, 1.3, 0.085, 0.065), (-0.36, 1.32, 0.13, 0.1), (-0.25, 1.31, 0.09, 0.08), (-0.2, 1.3, 0.02, 0.02)], G, sides=8)
        for s in (1, -1):
            P.horn([(s * 0.08, -0.26, 1.39), (s * 0.12, -0.14, 1.47), (s * 0.13, -0.05, 1.6)], 0.038)
            P.spike((s * 0.11, -0.28, 1.31), (s, 0.7, 0.1), 0.12, 0.035, shade(G, -0.2), flat=0.5)
            P.ell((s * 0.025, -0.645, 1.29), (0.013,) * 3, "#3b3026", n=6)
        for i in range(3):
            for s in (1, -1):
                P.spike((s * 0.05, -0.6 + i * 0.07, 1.25), (0, 0, -1), 0.045, 0.013)
    with P.part_of("jaw", (0, -0.33, 1.25), "head"):
        P.loft([(-0.61, 1.215, 0.03, 0.014), (-0.5, 1.215, 0.066, 0.026), (-0.34, 1.23, 0.085, 0.035)], W, sides=7)
    P.eyes(0.094, -0.44, 1.345, 0.026, out=0.75, color="#ffb52e", glow=0.4, ring=None)
    with P.on("eyeL"):
        P.box((0.012, 0.012, 0.046), DARK, M=at(0.108, -0.462, 1.322))
    with P.on("eyeR"):
        P.box((0.012, 0.012, 0.046), DARK, M=at(-0.108, -0.462, 1.322))
    for s, n in ((1, "L"), (-1, "R")):
        a, b, tips = V((s * 0.17, 0.02, 0.92)), V((s * 0.62, -0.06, 1.3)), [V((s * 1.3, 0.12, 1.36)), V((s * 1.12, 0.38, 1.08)), V((s * 0.74, 0.46, 0.92))]
        with P.part_of(f"wing{n}", a, "body"):
            P.limb([a, a.lerp(b, 0.5) + V((0, 0, 0.03)), b], [0.055, 0.04, 0.036], G, sides=6)
            P.sheet([a, b, tips[2], V((s * 0.2, 0.3, 0.74))][::s], M)
            P.limb([b, tips[2]], [0.022, 0.006], G, sides=4)
        with P.part_of(f"tip{n}", b, f"wing{n}"):
            P.spike(b, (s * 0.2, -0.6, 1), 0.12, 0.028)
            for t in tips[:2]:
                P.limb([b, b.lerp(t, 0.5) + V((0, 0, 0.03)), t], [0.028, 0.02, 0.005], G, sides=4)
            P.sheet([b, tips[0], (tips[0] + tips[1]) / 2 + V((s * -0.07, -0.06, 0.02)), tips[1]][::s], M)
            P.sheet([b, tips[1], (tips[1] + tips[2]) / 2 + V((0, -0.08, 0.03)), tips[2]][::s], shade(M, -0.06))
        P.leg(s, 0, (0.14, 0.12, 0.54), (0.17, 0.02, 0.29), (0.17, 0.1, 0.06), (0.12, 0.058, 0.045), G)
        with P.on(f"shin{n}0"):
            for t in (-0.5, 0, 0.5):
                P.limb([(s * 0.17, 0.09, 0.045), (s * 0.17 + t * 0.14, -0.07, 0.035)], [0.035, 0.026], G, sides=5)
                P.spike((s * 0.17 + t * 0.14, -0.07, 0.035), (t * 0.4, -1, -0.35), 0.06, 0.02)
    last, p = "body", [V((0, 0.22, 0.56)), V((0, 0.5, 0.42)), V((0, 0.78, 0.34)), V((0.02, 1.04, 0.4)), V((0.04, 1.22, 0.52))]
    for i in range(4):
        with P.part_of(f"tail{i}", p[i], last):
            P.limb([p[i], p[i + 1]], [0.125 - i * 0.027, 0.098 - i * 0.027], G, sides=7)
            P.spike(p[i].lerp(p[i + 1], 0.5) + V((0, 0, 0.07 - i * 0.012)), (0, 0.5, 1), 0.09, 0.03, shade(G, -0.3), flat=0.4)
        last = f"tail{i}"
    with P.on("tail3"):
        for s in (1, -1):
            P.sheet([p[4] - V((0, 0.05, 0.06)), p[4] + V((s * 0.12, 0.02, 0.05)), p[4] + V((0, 0.12, 0.17))][::s], shade(G, -0.3))


@beast("jelly", "float", "#a9d6e6", "water night light", note="Drifts through the air as if it were water. 1.2 m", hover=0.55, pulse=1, glass=0.82, stride=1)
def _(P):
    B, V2 = P.main, "#c9b8ee"
    P.joint("body", (0, 0, 0.85))
    P.joint("bell", (0, 0, 0.8), "body")
    with P.on("bell"):
        P.ell((0, 0, 0.8), (0.4, 0.4, 0.36), lambda m, n: mix(V2, B, 0.5 + 0.7 * n.z), n=54, rough=0.02, flat=-0.12, merge=0.05, glow=0.16)
        P.ell((0, 0, 0.84), (0.21, 0.21, 0.2), "#f3c9ee", n=24, glow=0.5)
        for i in range(10):
            a = TAU * i / 10
            P.ell((math.cos(a) * 0.385, math.sin(a) * 0.385, 0.755), (0.05, 0.05, 0.045), V2, n=10, glow=0.25)
    P.joint("head", (0, -0.3, 0.86), "bell")
    P.eyes(0.13, -0.375, 0.88, 0.036, out=0.35)
    for i in range(8):
        a = TAU * i / 8 + 0.2
        r = 0.3 if i % 2 else 0.17
        last, o = "body", V((math.cos(a) * r, math.sin(a) * r, 0.74))
        L = 0.62 if i % 2 else 0.78
        for k in range(3):
            q = o + V((math.cos(a) * 0.012, math.sin(a) * 0.012, -L / 3))
            with P.part_of(f"t{i}_{k}", o, last):
                P.limb([o, q], [0.036 - k * 0.01, 0.028 - k * 0.011], V2 if i % 2 else "#f0c4e6", sides=5, glow=0.18)
            last, o = f"t{i}_{k}", q


@beast("direwolf", "quad", "#7d86a3", "forest night", note="Hunts by night, never alone. 0.9 m at the shoulder", stride=0.75, tailUp=12)
def _(P):
    C, D = P.main, "#4d5470"
    P.joint("body", (0, 0.05, 0.62))
    with P.on("body"):
        P.loft([(-0.42, 0.75, 0.1, 0.13), (-0.32, 0.72, 0.21, 0.25), (-0.05, 0.68, 0.2, 0.23), (0.25, 0.68, 0.155, 0.165), (0.45, 0.7, 0.13, 0.14), (0.52, 0.71, 0.05, 0.06)], belly_dark(C), sides=9)
        for i in range(16):
            y = -0.46 + (i // 2) * 0.095
            s = 1 if i % 2 else -1
            P.spike((s * 0.06, y, 0.92 - abs(y + 0.22) * 0.2), (s * 0.35, 0.95, 0.62), 0.22 - 0.012 * (i // 2), 0.075, shade(D, 0.04 * (i % 3)), flat=0.55)
    P.joint("neck", (0, -0.36, 0.8), "body")
    with P.on("neck"):
        P.limb([(0, -0.3, 0.76), (0, -0.5, 0.92)], [0.21, 0.15], C, sides=8)
        for s in (1, -1):
            for i in range(3):
                P.spike((s * 0.13, -0.4 - i * 0.04, 0.74 + i * 0.085), (s * 0.55, 0.45, -0.7), 0.19, 0.068, shade(C, -0.12), flat=0.5)
    P.joint("head", (0, -0.5, 0.94), "neck")
    with P.on("head"):
        P.loft([(-0.95, 0.875, 0.035, 0.035), (-0.92, 0.885, 0.058, 0.048), (-0.76, 0.91, 0.08, 0.066), (-0.65, 0.95, 0.14, 0.12), (-0.52, 0.96, 0.145, 0.13), (-0.44, 0.95, 0.06, 0.06)], C, sides=8)
        P.ell((0, -0.955, 0.895), (0.036, 0.024, 0.026), "#16151f", n=9)
        for s in (1, -1):
            P.spike((s * 0.12, -0.55, 0.92), (s, 0.5, -0.35), 0.16, 0.065, shade(C, -0.1), flat=0.5)
            P.spike((s * 0.04, -0.9, 0.855), (0, -0.05, -1), 0.075, 0.018)
            P.spike((s * 0.055, -0.81, 0.86), (0, 0, -1), 0.045, 0.014)
        P.brow(0.07, -0.735, 0.985, 0.11, D, slant=0.45, t=0.32)
    with P.part_of("jaw", (0, -0.6, 0.865), "head"):
        P.loft([(-0.9, 0.823, 0.032, 0.017), (-0.76, 0.828, 0.062, 0.028), (-0.6, 0.85, 0.09, 0.045)], D, sides=6)
        for s in (1, -1):
            P.spike((s * 0.035, -0.875, 0.832), (0, -0.05, 1), 0.055, 0.014)
    for s, n in ((1, "earL"), (-1, "earR")):
        with P.part_of(n, (s * 0.085, -0.52, 1.06), "head"):
            P.spike((s * 0.085, -0.52, 1.04), (s * 0.3, 0.3, 1), 0.19, 0.06, D, flat=0.5, sides=5)
    P.eyes(0.074, -0.738, 0.955, 0.023, out=0.35, color="#8fe8ff", glow=0.85, shine=False, tall=0.7)
    for s in (1, -1):
        P.leg(s, 0, (0.14, -0.24, 0.62), (0.15, -0.21, 0.33), (0.15, -0.24, 0.05), (0.1, 0.06, 0.048), C, shoe=D, paw=0.075)
        P.leg(s, 1, (0.12, 0.36, 0.64), (0.14, 0.42, 0.33), (0.14, 0.36, 0.05), (0.12, 0.055, 0.046), C, shoe=D, paw=0.075)
    last, p = "body", [V((0, 0.48, 0.72)), V((0, 0.68, 0.66)), V((0, 0.86, 0.56)), V((0, 1.0, 0.5))]
    for i in range(3):
        with P.part_of(f"tail{i}", p[i], last):
            P.limb([p[i], p[i + 1]], [(0.06, 0.09, 0.075)[i], (0.09, 0.075, 0.004)[i]], C if i < 2 else D, sides=6)
        last = f"tail{i}"


def belly_dark(c):
    return lambda m, n, *_: shade(c, -0.25 if n.z < -0.4 else 0.06 if n.z > 0.6 else 0)


@beast("scorpion", "crawl", "#a3432f", "dry", note="Watch the tail, not the claws. 1.4 m long", stride=0.4, rear=0.3)
def _(P):
    R, D = P.main, "#6f2c26"
    P.joint("body", (0, 0, 0.24))
    with P.on("body"):
        for i, (y, w) in enumerate(((-0.2, 0.17), (-0.08, 0.2), (0.05, 0.21), (0.17, 0.18), (0.28, 0.13))):
            P.ell((0, y, 0.25 + 0.01 * i), (w, 0.095, 0.105), shade(R, -0.08 * (i % 2)), n=20, rough=0.03)
    P.joint("head", (0, -0.24, 0.26), "body")
    with P.on("head"):
        P.ell((0, -0.31, 0.26), (0.13, 0.1, 0.085), R, n=22)
        for s in (1, -1):
            P.horn([(s * 0.04, -0.39, 0.24), (s * 0.06, -0.46, 0.2), (s * 0.02, -0.47, 0.15)], 0.025, D, sides=5)
    P.eyes(0.05, -0.385, 0.31, 0.022, out=0.3, up=0.4, color="#ffd84a", glow=0.6, shine=False)
    for s, n in ((1, "L"), (-1, "R")):
        a, b = V((s * 0.13, -0.24, 0.25)), V((s * 0.38, -0.42, 0.27))
        with P.part_of(f"arm{n}", a, "body"):
            P.limb([a, V((s * 0.3, -0.24, 0.31)), b], [0.045, 0.045, 0.05], R, sides=6)
        with P.part_of(f"fore{n}", b, f"arm{n}"):
            P.ell(b + V((s * 0.0, -0.12, 0)), (0.1, 0.15, 0.085), R, n=22)
            P.horn([b + V((s * 0.06, -0.2, 0.02)), b + V((s * 0.08, -0.34, 0.03)), b + V((-s * 0.03, -0.42, 0.02))], 0.055, D, sides=5)
            P.horn([b + V((-s * 0.05, -0.2, 0)), b + V((-s * 0.09, -0.3, 0)), b + V((-s * 0.05, -0.39, 0.0))], 0.04, D, sides=5)
        for k in range(4):
            y = -0.14 + k * 0.12
            hip, knee, foot = V((s * 0.14, y, 0.22)), V((s * 0.33, y + (k - 1.2) * 0.07, 0.36)), V((s * 0.5, y + (k - 1.2) * 0.14, 0))
            with P.part_of(f"leg{n}{k}", hip, "body"):
                P.limb([hip, knee], [0.034, 0.028], R, sides=5)
            with P.part_of(f"shin{n}{k}", knee, f"leg{n}{k}"):
                P.limb([knee, foot], [0.028, 0.004], D, sides=5)
    p = [V((0, 0.34, 0.29)), V((0, 0.52, 0.38)), V((0, 0.62, 0.55)), V((0, 0.58, 0.74)), V((0, 0.42, 0.86)), V((0, 0.26, 0.86))]
    last = "body"
    for i in range(5):
        with P.part_of(f"tail{i}", p[i], last):
            w = 0.085 - i * 0.006
            P.limb([p[i].lerp(p[i + 1], t) for t in (-0.12, 0.2, 0.75, 1.1)], [w * 0.72, w, w, w * 0.62], shade(R, -0.08 * (i % 2)), sides=7)
        last = f"tail{i}"
    with P.on("tail4"):
        P.horn([p[5] + V((0, 0.03, 0)), p[5] + V((0, -0.1, -0.02)), p[5] + V((0, -0.17, -0.15))], 0.055, "#ffb03c", sides=6)


@beast("slime", "blob", "#7fcf4a", "marsh cave small", note="Wobbles. Bones and a spoon float in it", stride=0.55, glass=0.86)
def _(P):
    G = P.main
    P.joint("body", (0, 0, 0.0))
    with P.on("body"):
        P.ell((0, 0, 0.2), (0.32, 0.3, 0.3), lambda m, n: mix(shade(G, -0.15), shade(G, 0.18), 0.5 + 0.5 * n.z), n=46, rough=0.04, flat=-0.62, merge=0.06, glow=0.08)
        for x, y, r in ((0.3, -0.1, 0.09), (-0.28, 0.12, 0.11), (0.1, 0.29, 0.09), (-0.2, -0.22, 0.07)):
            P.ell((x, y, 0.045), (r, r, 0.07), shade(G, 0.06), n=14, flat=-0.55)
        for x, y, z, r in ((0.12, -0.16, 0.42, 0.04), (-0.15, -0.05, 0.45, 0.03), (0.18, 0.1, 0.38, 0.035)):
            P.ell((x, y, z), (r, r, r), "#d9ffb0", n=12, glow=0.4)
    P.joint("head", (0, -0.2, 0.25), "body")
    with P.on("head"):
        P.sheet([(-0.07, -0.303, 0.175), (0, -0.308, 0.145), (0.07, -0.303, 0.175), (0, -0.306, 0.165)], "#3f7024")
    P.eyes(0.1, -0.27, 0.27, 0.04, out=0.25)


@beast("bat", "fly", "#8a62a0", "cave night small", note="Comes in clouds. 1 m from tip to tip", hover=1.0, flap=11, stride=1)
def _(P):
    C, M = P.main, "#a0628c"
    P.joint("body", (0, 0, 0.16))
    with P.on("body"):
        P.ell((0, 0.02, 0.15), (0.095, 0.085, 0.12), C, n=28, rough=0.06)
        for s in (1, -1):
            P.limb([(s * 0.04, 0.03, 0.06), (s * 0.045, 0.02, 0.01)], [0.014, 0.008], shade(C, -0.25), sides=4)
    P.joint("head", (0, -0.02, 0.24), "body")
    with P.on("head"):
        P.ell((0, -0.05, 0.28), (0.092, 0.08, 0.078), C, n=30, rough=0.04)
        P.spike((0, -0.125, 0.29), (0, -0.4, 1), 0.035, 0.016, M, flat=0.5)
        for s in (1, -1):
            P.spike((s * 0.025, -0.12, 0.253), (0, -0.15, -1), 0.042, 0.011)
    for s, n in ((1, "earL"), (-1, "earR")):
        with P.part_of(n, (s * 0.05, -0.03, 0.34), "head"):
            P.spike((s * 0.055, -0.03, 0.33), (s * 0.45, 0.1, 1), 0.15, 0.045, C, flat=0.45, sides=5)
            P.spike((s * 0.057, -0.045, 0.335), (s * 0.45, 0.06, 1), 0.1, 0.027, M, flat=0.4)
    P.eyes(0.04, -0.118, 0.297, 0.018, out=0.4, color="#ffd84a", glow=0.55, shine=False)
    for s, n in ((1, "L"), (-1, "R")):
        a, b, t = V((s * 0.07, 0.02, 0.21)), V((s * 0.26, -0.03, 0.31)), [V((s * 0.52, 0.04, 0.25)), V((s * 0.4, 0.13, 0.12)), V((s * 0.22, 0.14, 0.09))]
        with P.part_of(f"wing{n}", a, "body"):
            P.limb([a, b], [0.02, 0.013], C, sides=5)
            P.spike(b, (0, -0.3, 1), 0.045, 0.01)
            for q in t:
                P.limb([b, q], [0.01, 0.003], C, sides=4)
            P.sheet([a, b, t[2], V((s * 0.07, 0.08, 0.1))][::s], M)
            P.sheet([b, t[1], (t[1] + t[2]) / 2 + V((0, 0, 0.03)), t[2]][::s], M)
            P.sheet([b, t[0], (t[0] + t[1]) / 2 + V((s * -0.02, 0, 0.03)), t[1]][::s], shade(M, -0.08))


@beast("sandworm", "rooted", "#c28a5a", "dry big", note="Rises out of the ground. 2 m of it can be seen", bite=0, turns=2, rears=0.4)
def _(P):
    S, D = P.main, "#8a5a3e"
    P.joint("body", (0, 0, 0))
    with P.on("body"):
        for i in range(11):
            a = TAU * i / 11
            P.ell((math.cos(a) * 0.5, math.sin(a) * 0.5, 0.0), (0.24, 0.22, P.u(0.12, 0.22)), "#c9a06c", n=14, rough=0.14)
    p = bend_line([(0, 0.05, -0.15), (0, 0.18, 0.55), (0, 0.16, 1.15), (0, -0.08, 1.6), (0, -0.42, 1.72)], 1)
    last = "body"
    for i in range(4):
        r0, r1 = 0.38 - i * 0.015, 0.365 - i * 0.015
        with P.part_of(f"stem{i}", p[i], last):
            for k in range(2):
                a, b = p[i].lerp(p[i + 1], k / 2), p[i].lerp(p[i + 1], (k + 1.12) / 2)
                P.limb([a, a.lerp(b, 0.7), b], [r0 * 0.9, r0, r1 * 0.86], lambda m, t, j: shade("#e3bf8f", -0.06) if (m - (a + b) / 2).y < -0.16 else shade(S, 0.08 * (t > 0.4)), sides=10)
            for s in (1, -1):
                P.spike(p[i].lerp(p[i + 1], 0.5) + V((s * 0.2, 0.28, 0.05)), (s * 0.5, 1, 0.5), 0.2, 0.06, D)
        last = f"stem{i}"
    d = (p[4] - p[3]).normalized()
    P.joint("head", p[4], last)
    with P.on("head"):
        u = d.cross(V((1, 0, 0))).normalized()
        P.tube([p[4] - d * 0.05, p[4] + d * 0.16, p[4] + d * 0.24], [0.33, 0.36, 0.3], S, sides=10, cap="#5a2430")
        P.tube([p[4] + d * 0.24, p[4] + d * 0.245], [0.27, 0.25], "#8f2f46", sides=10, cap="#3a1622")
        for r, n, L in ((0.27, 12, 0.19), (0.17, 8, 0.13)):
            for i in range(n):
                a = TAU * i / n
                o = V((1, 0, 0)) * math.cos(a) + u * math.sin(a)
                P.spike(p[4] + d * 0.235 + o * r, d - o * 0.55, L, 0.036)
        for i in range(5):
            a = TAU * i / 5 + 0.3
            o = V((1, 0, 0)) * math.cos(a) + u * math.sin(a)
            P.horn([p[4] + d * 0.1 + o * 0.32, p[4] + d * 0.3 + o * 0.47, p[4] + d * 0.5 + o * 0.4], 0.07, D, sides=5)


@beast("mimic", "blob", "#9a6238", "cave", note="Not a chest", stride=0.6, bite=30)
def _(P):
    W, I, T = P.main, "#d9a441", "#c93f6a"
    P.joint("body", (0, 0, 0.06))
    with P.on("body"):
        P.box((0.74, 0.5, 0.36), W, M=at(0, 0, 0.09), wonk=0.015, taper=-0.05)
        P.box((0.68, 0.44, 0.03), "#5a1f38", M=at(0, 0, 0.445))
        for x in (-0.3, 0.3):
            P.box((0.09, 0.55, 0.38), I, M=at(x, 0, 0.08), taper=-0.04)
        P.box((0.79, 0.55, 0.06), I, M=at(0, 0, 0.41))
        for i in range(7):
            P.spike((-0.3 + i * 0.1, -0.245, 0.46), (0, -0.12, 1), 0.105, 0.035)
        for s in (1, -1):
            for i in range(3):
                P.spike((s * 0.355, -0.14 + i * 0.13, 0.46), (s * 0.1, 0, 1), 0.085, 0.03)
        P.tube(bend_line([(0.02, 0.05, 0.47), (0.0, -0.2, 0.56), (0.06, -0.4, 0.42), (0.12, -0.47, 0.18)], 2), [0.09, 0.1, 0.105, 0.105, 0.09, 0.075, 0.03], T, sides=6)
    for s, n in ((1, "L"), (-1, "R")):
        for k, y in ((0, -0.18), (1, 0.18)):
            with P.part_of(f"leg{n}{k}", (s * 0.27, y, 0.12), "body"):
                P.limb([(s * 0.27, y, 0.12), (s * 0.29, y - 0.02, 0.03)], [0.06, 0.05], shade(W, -0.3), sides=5)
                P.ell((s * 0.29, y - 0.05, 0.03), (0.065, 0.085, 0.04), shade(W, -0.3), n=12, flat=-0.7)
    P.joint("head", (0, 0.24, 0.5), "body")
    with P.on("head"):  # the lid, always a little open
        with P.moved(0, 0.24, 0.5, turn=(-0.42, 0, 0)):
            n = 6
            prof = [(-0.26 - math.cos(math.pi * i / n) * 0.27, math.sin(math.pi * i / n) * 0.2 + 0.02) for i in range(n + 1)]
            for i in range(n):
                (y0, z0), (y1, z1) = prof[i], prof[i + 1]
                for x0, x1, c in ((-0.39, -0.345, W), (-0.345, -0.255, I), (-0.255, 0.255, W), (0.255, 0.345, I), (0.345, 0.39, W)):
                    k = 1.0 if c == W else 1.03
                    P.poly([(x0, y0, z0 * k), (x1, y0, z0 * k), (x1, y1, z1 * k), (x0, y1, z1 * k)], c, vary=0.08)
            for s in (1, -1):
                q = [(s * 0.39, y, z) for y, z in prof]
                P.poly(q[::-s], shade(W, -0.12))
            P.poly([(-0.37, prof[0][0], 0.02), (-0.37, prof[-1][0], 0.02), (0.37, prof[-1][0], 0.02), (0.37, prof[0][0], 0.02)], "#5a1f38")
            P.box((0.8, 0.06, 0.06), I, M=at(0, -0.52, 0.0))
            for i in range(6):
                P.spike((-0.25 + i * 0.1, -0.5, 0.02), (0, -0.05, -1), 0.11, 0.036)
            P.box((0.13, 0.05, 0.13), I, M=at(0, -0.56, -0.05))
    e = kit.Euler((-0.42, 0, 0)).to_matrix()
    f = lambda p: e @ V(p) + V((0, 0.24, 0.5))
    for s, n in ((1, "eyeL"), (-1, "eyeR")):
        P.eye(n, f((s * 0.13, -0.47, 0.13)), (s * 0.1, -1, 0.25), 0.05, color="#ffd84a", glow=0.6, shine=False, tall=0.9)
        with P.on(n):
            P.box((0.018, 0.018, 0.07), DARK, M=at(*(f((s * 0.13, -0.47, 0.13)) + V((s * 0.003, -0.03, -0.03)))))


@beast("treant", "biped", "#75543e", "forest plant big", note="You thought it was a tree. 3 m", stride=1.0, heavy=0.8)
def _(P):
    B, L = P.main, "#6c9a4a"
    bark = lambda m, t=0, i=0: MOSS if noise.noise(V(m) * 2.6) > 0.32 else shade(B, 0.1 * math.sin(i * 2.4))
    P.joint("body", (0, 0, 0.95))
    with P.on("body"):
        P.tube([(0, 0.05, 0.85), (0.02, 0.05, 1.2), (0, 0.02, 1.7), (0, 0.0, 2.15), (0, 0.03, 2.4)], [0.33, 0.36, 0.38, 0.34, 0.2], bark, sides=9, wonk=0.08)
        for a, z, h in ((0.3, 2.15, 0.42), (2.8, 2.15, 0.42), (1.5, 2.2, 0.45), (4.4, 2.2, 0.36)):
            d = V((math.cos(a), math.sin(a) * 0.7, 0))
            P.horn([d * 0.15 + V((0, 0, z)), d * 0.38 + V((0, 0, z + h * 0.5)), d * 0.5 + V((0, 0, z + h))], 0.1, B, sides=5)
            P.ell(d * 0.52 + V((0, 0, z + h * 0.95)), (0.42, 0.4, 0.3), lambda m, n: shade(L, 0.16 * n.z - 0.08), n=26, rough=0.12)
        P.ell((0, 0.05, 2.72), (0.62, 0.55, 0.42), lambda m, n: shade(L, 0.16 * n.z - 0.05), n=30, rough=0.12)
    P.joint("head", (0, -0.25, 1.85), "body")
    with P.on("head"):
        P.brow(0.16, -0.4, 2.02, 0.26, shade(B, -0.12), slant=0.3, t=0.3)
        P.horn([(0, -0.36, 1.92), (0, -0.52, 1.84), (0.02, -0.6, 1.72)], 0.075, shade(B, 0.12), sides=6, tip=0.03)
        P.box((0.42, 0.1, 0.13), "#2f2320", M=at(0, -0.355, 1.5), wonk=0.03)
        for s in (1, -1):
            for i in range(3):
                P.horn([(s * (0.05 + i * 0.075), -0.37, 1.55), (s * (0.05 + i * 0.07), -0.44, 1.42), (s * (0.03 + i * 0.05), -0.42, 1.24 + i * 0.05)], 0.035, MOSS, sides=4)
    P.eyes(0.15, -0.385, 1.88, 0.075, out=0.15, color="#ffcf5a", glow=0.8, shine=False, tall=0.85)
    for s, n in ((1, "L"), (-1, "R")):
        with P.part_of(f"arm{n}", (s * 0.34, 0.02, 2.05), "body"):
            P.tube([(s * 0.28, 0.02, 2.05), (s * 0.55, 0.03, 1.9), (s * 0.66, 0.0, 1.45)], [0.15, 0.13, 0.11], bark, sides=6, wonk=0.08)
            P.ell((s * 0.5, 0.05, 2.08), (0.22, 0.2, 0.13), L, n=18, rough=0.14)
        with P.part_of(f"fore{n}", (s * 0.66, 0.0, 1.45), f"arm{n}"):
            P.tube([(s * 0.66, 0.0, 1.47), (s * 0.72, -0.06, 1.1), (s * 0.7, -0.12, 0.8)], [0.115, 0.14, 0.12], bark, sides=6, wonk=0.08)
            for i in range(4):
                P.horn([(s * 0.7 + (i - 1.5) * 0.07, -0.13, 0.84), (s * 0.7 + (i - 1.5) * 0.1, -0.2, 0.66), (s * 0.7 + (i - 1.5) * 0.08, -0.17, 0.5)], 0.045, B, sides=5, tip=0.012)
        P.leg(s, 0, (0.2, 0.05, 0.95), (0.25, 0.0, 0.52), (0.27, 0.05, 0.12), (0.19, 0.15, 0.17), bark)
        with P.on(f"shin{n}0"):
            for a in (-2.3, -1.5, -0.7, 0.8, 2.2):
                P.horn([(s * 0.27, 0.05, 0.16), (s * 0.27 + math.cos(a) * 0.22, 0.05 + math.sin(a) * 0.24, 0.07), (s * 0.27 + math.cos(a) * 0.36, 0.05 + math.sin(a) * 0.38, 0.0)], 0.085, B, sides=5, tip=0.015)


@beast("wraith", "float", "#625a9c", "night ruin", note="Carries a light so you will follow. 1.7 m", hover=0.18, stride=1)
def _(P):
    C, D = P.main, "#17142a"
    P.joint("body", (0, 0, 1.0))
    with P.on("body"):
        n = 11
        rings = [(1.42, 0.17, 0.02), (1.2, 0.27, 0.02), (0.9, 0.25, 0.03), (0.6, 0.3, 0.06), (0.36, 0.36, 0.1)]
        rows = [[V((math.cos(TAU * i / n) * r, y + math.sin(TAU * i / n) * r * 0.85, z)) for i in range(n)] for z, r, y in rings]
        for a, b in zip(rows, rows[1:]):
            for i in range(n):
                j = (i + 1) % n
                P.poly([b[i], b[j], a[j], a[i]], shade(C, 0.08 * (i % 2)), vary=0.08)
        for i in range(n):  # a torn hem
            j = (i + 1) % n
            a, b = rows[-1][i], rows[-1][j]
            m = (a + b) / 2
            t = V((m.x * 1.15, 0.1 + (m.y - 0.1) * 1.2, 0.02 + 0.13 * (i % 3)))
            P.sheet([a, t, b], shade(C, -0.1 + 0.08 * (i % 2)))
    P.joint("head", (0, -0.02, 1.4), "body")
    with P.on("head"):
        P.ell((0, 0.0, 1.55), (0.2, 0.21, 0.23), C, n=34, rough=0.04)
        P.horn([(0, 0.08, 1.7), (0, 0.2, 1.8), (0.02, 0.34, 1.78)], 0.12, C, sides=6)
        P.ell((0, -0.13, 1.53), (0.135, 0.09, 0.165), D, n=24)
        n = 9
        ring = lambda r, y: [V((math.cos(TAU * i / n) * r * 0.82, y, 1.54 + math.sin(TAU * i / n) * r)) for i in range(n)]
        a, b = ring(0.215, -0.13), ring(0.165, -0.2)
        for i in range(n):
            P.sheet([a[i], a[(i + 1) % n], b[(i + 1) % n], b[i]], shade(C, 0.12), 0.02)
    P.eyes(0.055, -0.21, 1.56, 0.028, out=0.1, color="#9ff0ff", glow=1, shine=False, tall=1.3)
    for s, n in ((1, "L"), (-1, "R")):
        with P.part_of(f"arm{n}", (s * 0.2, 0.0, 1.3), "body"):
            P.limb([(s * 0.18, 0, 1.3), (s * 0.3, -0.05, 1.12), (s * 0.33, -0.13, 0.95)], [0.085, 0.09, 0.115], C, sides=7, cap=D)
            for i in range(3):
                P.horn([(s * 0.33 + (i - 1) * 0.035, -0.15, 0.96), (s * 0.34 + (i - 1) * 0.05, -0.21, 0.88), (s * 0.33 + (i - 1) * 0.045, -0.2, 0.8)], 0.02, "#b9b4d6", sides=4)
            if s < 0:
                P.limb([(-0.33, -0.2, 0.84), (-0.33, -0.2, 0.7)], [0.007, 0.007], "#5a5f6a", sides=3)
                P.box((0.17, 0.17, 0.03), "#5a5f6a", M=at(-0.33, -0.2, 0.44))
                P.box((0.115, 0.115, 0.17), "#8ff0d8", M=at(-0.33, -0.2, 0.47), glow=1)
                P.box((0.19, 0.19, 0.09), "#5a5f6a", M=at(-0.33, -0.2, 0.64), taper=0.7)
