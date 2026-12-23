"""Old robots that go on by themselves. Rust, moss and one bright lamp each."""

import math

import kit
from beastkit import *  # noqa: F403
from mathutils import noise

PIECES, beast = register("machine")
RUST, IRON, STEEL, MOSS, LAMP = "#a65a36", "#59626a", "#93a0a8", "#769a48", "#ffc24a"


def worn(color, much=0.3, moss=0.0, scale=5):
    def tone(m, n=None, *_):
        k = noise.noise(V(m) * scale + V((3.1, 7.7, 1.3)))
        if moss and isinstance(n, V) and n.z > 0.45 and noise.noise(V(m) * 3) > 0.25 - moss:
            return MOSS
        return RUST if k > 0.5 - much else color
    return tone


@beast("rustbot", "biped", "#7f949c", "ruin", note="Still doing its rounds, though nobody remembers which. 1.7 m", stride=0.62, heavy=0.4)
def _(P):
    C = worn(P.main, 0.4)
    P.joint("body", (0, 0, 0.82))
    with P.on("body"):
        P.tube([(0, 0, 1.0), (0, 0, 1.06), (0, 0, 1.45), (0, 0, 1.55), (0, 0, 1.6)], [0.27, 0.33, 0.36, 0.34, 0.26], C, sides=11)
        P.tube([(0, 0, 0.88), (0, 0, 1.02)], [0.17, 0.2], IRON, sides=9)
        P.tube([(0, 0, 0.72), (0, 0, 0.9)], [0.2, 0.22], C, sides=9)
        for z in (1.1, 1.5):
            P.tube([(0, 0, z), (0, 0, z + 0.035)], [0.365, 0.365], shade(P.main, -0.2), sides=11)
        P.tube([(0.16, 0.12, 1.56), (0.17, 0.13, 1.84)], [0.013, 0.008], IRON, sides=4)
        P.ell((0.17, 0.13, 1.86), (0.03,) * 3, "#e0503c", n=9, glow=0.6)
        for i in range(3):
            P.box((0.05, 0.02, 0.05), ("#ff7a5c", "#ffd06a", "#8fe07a")[i], M=at(0.12 + i * 0.07, -0.335 + i * 0.018, 1.12), glow=0.6)
    P.joint("head", (0, -0.3, 1.33), "body")
    with P.on("head"):
        P.tube([(0, -0.28, 1.33), (0, -0.4, 1.33)], [0.175, 0.16], IRON, sides=11)
    P.eye("eyeL", (0, -0.4, 1.33), (0, -1, 0), 0.12, color=LAMP, glow=0.95, shine=False, tall=1, sides=11)
    for s, n in ((1, "L"), (-1, "R")):
        with P.part_of(f"arm{n}", (s * 0.42, 0, 1.4), "body"):
            P.ell((s * 0.42, 0, 1.4), (0.105, 0.11, 0.11), C, n=20, rough=0.02)
            P.limb([(s * 0.45, 0, 1.36), (s * 0.5, 0, 1.08)], [0.045, 0.045], IRON, sides=6)
        with P.part_of(f"fore{n}", (s * 0.5, 0, 1.08), f"arm{n}"):
            P.ell((s * 0.5, 0, 1.08), (0.068,) * 3, RUST, n=14, rough=0.02)
            P.limb([(s * 0.5, 0, 1.03), (s * 0.52, -0.03, 0.72)], [0.07, 0.105], C, sides=8)
            for i in range(3):
                a = TAU * i / 3 + 0.5
                o = V((s * 0.52 + math.cos(a) * 0.05, -0.035 + math.sin(a) * 0.05, 0.71))
                P.limb([o, o + V((math.cos(a) * 0.035, math.sin(a) * 0.035, -0.08)), o + V((0, 0, -0.16))], [0.024, 0.022, 0.012], IRON, sides=4)
        P.leg(s, 0, (0.16, 0, 0.74), (0.18, -0.02, 0.44), (0.18, 0.02, 0.1), (0.06, 0.05, 0.05), IRON)
        with P.on(f"leg{n}0"):
            P.ell((s * 0.17, 0, 0.74), (0.1, 0.1, 0.1), C, n=18, rough=0.02)
        with P.on(f"shin{n}0"):
            P.ell((s * 0.18, -0.02, 0.44), (0.07,) * 3, RUST, n=14, rough=0.02)
            P.limb([(s * 0.18, -0.01, 0.38), (s * 0.18, 0.02, 0.12)], [0.065, 0.1], C, sides=8)
            P.box((0.21, 0.34, 0.11), C, M=at(s * 0.18, -0.05, 0), taper=0.18, bevel=0.02)


@beast("mossmech", "crawl", "#77807f", "ruin forest", note="Four legs, two lamps, and a meadow on its back. 1.5 m wide", stride=0.6, rear=0.7)
def _(P):
    C = worn(P.main, 0.16, moss=0.35)
    P.joint("body", (0, 0, 0.5))
    with P.on("body"):
        P.ell((0, 0.04, 0.55), (0.37, 0.42, 0.26), lambda m, n: MOSS if n.z > 0.35 and noise.noise(V(m) * 4) > -0.22 else C(m, n), n=44, rough=0.05)
        for x, y in ((0.12, 0.05), (-0.15, 0.2), (0.0, -0.12), (0.2, 0.28), (-0.2, -0.05)):
            P.ell((x, y, 0.79 - (x * x + y * y) * 0.7), (0.09, 0.09, 0.05), shade(MOSS, P.u(-0.1, 0.14)), n=12, rough=0.15)
        for x, y, c in ((0.08, 0.16, "#f6d048"), (-0.1, 0.04, "#fbf6ea"), (0.2, -0.02, "#f2a7c0")):
            P.limb([(x, y, 0.78), (x, y, 0.92)], [0.007, 0.007], MOSS, sides=3)
            P.ell((x, y, 0.93), (0.034, 0.034, 0.022), c, n=8)
    P.joint("head", (0, -0.34, 0.5), "body")
    with P.on("head"):
        P.box((0.36, 0.24, 0.2), C, M=at(0, -0.44, 0.42), bevel=0.04, taper=0.1)
        for s in (1, -1):
            P.horn([(s * 0.1, -0.54, 0.44), (s * 0.13, -0.63, 0.34), (s * 0.08, -0.62, 0.24)], 0.04, STEEL, sides=5, tip=0.015)
    P.eyes(0.095, -0.566, 0.54, 0.045, out=0.05, color="#d9f04a", glow=0.95, shine=False, tall=1)
    for s, n in ((1, "L"), (-1, "R")):
        for k, a in ((0, 0.75), (1, -0.75)):
            d = V((s * math.cos(a), -math.sin(a), 0))
            hip = V((s * 0.26, -0.2 if k == 0 else 0.28, 0.52))
            knee, foot = hip + d * 0.42 + V((0, 0, 0.2)), hip + d * 0.62 + V((0, 0, -0.5))
            with P.part_of(f"leg{n}{k}", hip, "body"):
                P.limb([hip, knee], [0.09, 0.08], IRON, sides=6)
                P.tube([hip + d * 0.1 + V((0, 0, 0.05)), knee], [0.1, 0.11], lambda m, t, i: MOSS if i in (1, 2) and t > 0.4 else P.main, sides=6)
            with P.part_of(f"shin{n}{k}", knee, f"leg{n}{k}"):
                P.ell(knee, (0.12, 0.12, 0.12), IRON, n=16, rough=0.02)
                P.tube([knee, knee.lerp(foot, 0.55), foot + V((0, 0, 0.08)), foot], [0.105, 0.11, 0.075, 0.06], lambda m, t, i: MOSS if t < 0.3 and i in (0, 3) else P.main if t < 0.75 else IRON, sides=6)


@beast("rollbot", "roll", "#93a4b0", "small", note="Gets about by rolling. Easily excited. 0.7 m", radius=0.33, stride=0.5)
def _(P):
    C = P.main
    P.joint("body", (0, 0, 0.33))
    P.joint("ball", (0, 0, 0.33), "body")
    with P.on("ball"):
        rows, n = 8, 12
        for k in range(rows):
            for i in range(n):
                e = lambda kk, ii: V((math.cos(math.pi * kk / rows) * 0.33, math.sin(math.pi * kk / rows) * math.cos(TAU * ii / n) * 0.33, 0.33 + math.sin(math.pi * kk / rows) * math.sin(TAU * ii / n) * 0.33))
                q = [e(k, i), e(k, i + 1), e(k + 1, i + 1), e(k + 1, i)]
                q = q[1:3] + [q[3]] if k == 0 else q[:3] if k == rows - 1 else q
                if (q[1] - q[0]).cross(q[2] - q[0]).dot(sum(q, V()) / len(q) - V((0, 0, 0.33))) < 0:
                    q = q[::-1]
                c = IRON if k in (0, 7) else "#d9853c" if i % 4 == 0 and k in (2, 3, 4, 5) else shade(C, 0.14) if k in (3, 4) else RUST if (i * 5 + k * 3) % 13 == 0 else C
                P.poly(q, c, vary=0.08)
        for s in (1, -1):
            P.tube([(s * 0.3, 0, 0.33), (s * 0.355, 0, 0.33)], [0.15, 0.12], STEEL, sides=9)
            P.tube([(s * 0.35, 0, 0.33), (s * 0.365, 0, 0.33)], [0.06, 0.055], "#6fd8ff", sides=7, glow=0.8)
    P.joint("head", (0, 0, 0.6), "body")
    with P.on("head"):
        P.ell((0, 0, 0.655), (0.2, 0.2, 0.17), C, n=36, rough=0.015, flat=-0.1)
        P.tube([(0, 0, 0.63), (0, 0, 0.665)], [0.215, 0.215], "#d9853c", sides=12)
        P.tube([(0, -0.16, 0.73), (0, -0.2, 0.735)], [0.085, 0.08], IRON, sides=9)
        P.limb([(0.09, 0.07, 0.79), (0.1, 0.08, 0.98)], [0.01, 0.007], IRON, sides=4)
        P.ell((0.1, 0.08, 0.99), (0.022,) * 3, "#e0503c", n=8, glow=0.7)
    P.eye("eyeL", (0, -0.198, 0.735), (0, -1, 0.05), 0.058, tall=1, color="#1d2a38")


@beast("drone", "fly", "#8d9ba0", "small", note="Four rotors. It is looking at you", hover=1.1, flap=1, stride=1)
def _(P):
    C = P.main
    P.joint("body", (0, 0, 0.16))
    with P.on("body"):
        P.tube([(0, 0, 0.09), (0, 0, 0.13), (0, 0, 0.19), (0, 0, 0.24), (0, 0, 0.26)], [0.13, 0.2, 0.2, 0.13, 0.05], worn(C, 0.1), sides=11)
        P.tube([(0, 0, 0.148), (0, 0, 0.172)], [0.208, 0.208], "#e8923c", sides=11)
        for x in (-0.07, 0.07):
            P.box((0.035, 0.02, 0.03), "#6fe8ff", M=at(x, -0.205, 0.145), glow=0.9)
        for sx in (1, -1):
            for sy in (1, -1):
                P.limb([(sx * 0.13, sy * 0.13, 0.17), (sx * 0.31, sy * 0.29, 0.21)], [0.026, 0.02], IRON, sides=5)
                P.limb([(sx * 0.31, sy * 0.29, 0.18), (sx * 0.31, sy * 0.29, 0.245)], [0.028, 0.022], IRON, sides=6)
                o, n = V((sx * 0.31, sy * 0.29, 0.235)), 12
                e = lambda r, z: [o + V((math.cos(TAU * i / n) * r, math.sin(TAU * i / n) * r, z)) for i in range(n)]
                a, b, c, d = e(0.155, -0.018), e(0.155, 0.018), e(0.135, 0.018), e(0.135, -0.018)
                for i in range(n):
                    j = (i + 1) % n
                    for q in ([a[i], a[j], b[j], b[i]], [b[i], b[j], c[j], c[i]], [c[i], c[j], d[j], d[i]], [d[i], d[j], a[j], a[i]]):
                        P.poly(q, shade(C, 0.1), vary=0.04)
    for k, (sx, sy) in enumerate(((1, 1), (-1, 1), (1, -1), (-1, -1))):
        o = V((sx * 0.31, sy * 0.29, 0.25))
        with P.part_of(f"rotor{k}", o, "body"):
            for a in (0.4, 0.4 + math.pi):
                d, w = V((math.cos(a), math.sin(a), 0)), V((-math.sin(a), math.cos(a), 0))
                P.sheet([o - w * 0.012, o + d * 0.125 - w * 0.02, o + d * 0.125 + w * 0.02, o + w * 0.012], "#3f464c", 0.006)
    P.joint("head", (0, -0.05, 0.09), "body")
    with P.on("head"):
        P.ell((0, -0.08, 0.06), (0.078, 0.078, 0.07), IRON, n=22, rough=0.02)
    P.eye("eyeL", (0, -0.148, 0.055), (0, -1, -0.12), 0.04, color="#ff5a8a", glow=0.95, shine=False, tall=1)


@beast("guardian", "biped", "#a8a390", "ruin big", note="It guarded something once. It still does. 3.2 m", stride=1.2, heavy=1, fists=1)
def _(P):
    C = worn(P.main, 0.02, moss=0.12, scale=2)
    I, L_ = "#6f6a5e", "#4f8f4a"

    def ivy(p, L, n=3, w=0.3, away=(0, -0.03, 0)):
        """Strands of leaves that hang down over the stone from one place."""
        for i in range(n):
            o = V(p) + V((w * (i / max(1, n - 1) - 0.5), P.u(-0.02, 0.02), P.u(-0.03, 0.05)))
            k = int(L * P.u(0.75, 1.15) / 0.085)
            for q in range(k):
                c = o + V(away) * q + V((P.u(-0.03, 0.03), 0, -0.085 * q))
                a = P.u(-0.7, 0.7)
                r = 0.1 * (1 - 0.35 * q / k)
                d = V((math.sin(a), -0.25, -math.cos(a)))
                u = V((math.cos(a), 0, math.sin(a)))
                P.sheet([c - d * r * 0.6, c + u * r * 0.8, c + d * r, c - u * r * 0.8], shade(L_, P.u(-0.18, 0.2)))

    P.joint("body", (0, 0, 1.35))
    with P.on("body"):
        P.box((1.3, 0.86, 0.88), C, M=at(0, 0, 1.7), bevel=0.14, taper=-0.18, wonk=0.03)
        P.box((0.72, 0.55, 0.32), I, M=at(0, 0, 1.42), bevel=0.05)
        P.box((0.86, 0.66, 0.26), C, M=at(0, 0, 1.18), bevel=0.06, taper=-0.1)
        P.tube([(0, -0.38, 2.12), (0, -0.46, 2.12)], [0.2, 0.17], I, sides=8)
        P.tube([(0, -0.44, 2.12), (0, -0.475, 2.12)], [0.12, 0.11], "#7ff0e0", sides=8, glow=0.8)
        for s in (1, -1):
            for i in range(3):
                P.box((0.16, 0.05, 0.045), I, M=at(s * 0.38, -0.44 + i * 0.012, 2.22 - i * 0.11), wonk=0.01)
        P.ell((0.3, -0.12, 2.58), (0.34, 0.3, 0.09), L_, n=20, rough=0.14)
        P.ell((-0.38, 0.05, 2.58), (0.28, 0.32, 0.08), shade(L_, 0.08), n=18, rough=0.14)
        ivy((0.42, -0.48, 2.52), 0.85, 5, 0.42, (0, 0.012, 0))
        ivy((-0.45, -0.48, 2.52), 0.5, 4, 0.3, (0, 0.012, 0))
        ivy((0.0, 0.5, 2.5), 0.9, 7, 0.9, (0, -0.012, 0))
    P.joint("head", (0, -0.08, 2.58), "body")
    with P.on("head"):
        P.tube([(0, -0.08, 2.5), (0, -0.08, 2.64)], [0.2, 0.18], I, sides=8)
        P.box((0.44, 0.46, 0.48), C, M=at(0, -0.12, 2.62), bevel=0.09, taper=0.16)
        P.box((0.36, 0.04, 0.1), "#26241f", M=at(0, -0.35, 2.84))
        P.box((0.06, 0.05, 0.24), I, M=at(0, -0.355, 2.62))
        P.ell((0.04, -0.06, 3.1), (0.19, 0.2, 0.05), L_, n=14, rough=0.14)
    P.eye("eyeL", (0.1, -0.375, 2.89), (0, -1, 0), 0.042, color="#7ff0e0", glow=1, shine=False, tall=0.8)
    P.eye("eyeR", (-0.1, -0.375, 2.89), (0, -1, 0), 0.042, color="#3b423f", glow=0, shine=False, tall=0.8)
    for s, n in ((1, "L"), (-1, "R")):
        with P.part_of(f"arm{n}", (s * 0.75, 0, 2.38), "body"):
            P.ell((s * 0.9, 0, 2.36), (0.36, 0.38, 0.36), C, n=30, rough=0.04)
            P.limb([(s * 0.9, 0, 2.2), (s * 0.96, 0, 1.78)], [0.15, 0.14], I, sides=7)
            P.ell((s * 0.88, 0, 2.62), (0.24, 0.26, 0.1), shade(L_, 0.05), n=18, rough=0.14)
            ivy((s * 0.9, -0.33, 2.5), 0.55 if s > 0 else 0.35, 4, 0.36)
        with P.part_of(f"fore{n}", (s * 0.96, 0, 1.78), f"arm{n}"):
            P.ell((s * 0.96, 0, 1.78), (0.17,) * 3, I, n=16, rough=0.02)
            P.box((0.4, 0.42, 0.72), C, M=at(s * 0.98, -0.03, 1.0), bevel=0.08, taper=0.16, wonk=0.02)
            P.box((0.28, 0.3, 0.16), I, M=at(s * 0.98, -0.04, 0.88), bevel=0.03)
            for i in range(3):
                P.limb([(s * 0.98 + (i - 1) * 0.11, -0.12, 0.9), (s * 0.98 + (i - 1) * 0.13, -0.17, 0.74), (s * 0.98 + (i - 1) * 0.11, -0.1, 0.6)], [0.055, 0.055, 0.04], C, sides=5)
            P.limb([(s * 0.86, 0.06, 0.92), (s * 0.82, 0.08, 0.72)], [0.055, 0.045], C, sides=5)
            if s > 0:
                ivy((s * 0.98, -0.27, 1.68), 0.5, 3, 0.26)
        P.leg(s, 0, (0.3, 0, 1.2), (0.33, -0.04, 0.68), (0.35, 0.02, 0.2), (0.15, 0.13, 0.13), I)
        with P.on(f"leg{n}0"):
            P.box((0.38, 0.4, 0.4), C, M=at(s * 0.31, -0.01, 0.76), bevel=0.06, taper=-0.08)
        with P.on(f"shin{n}0"):
            P.box((0.42, 0.44, 0.5), C, M=at(s * 0.34, 0, 0.18), bevel=0.07, taper=0.14)
            P.box((0.5, 0.72, 0.2), C, M=at(s * 0.35, -0.08, 0), bevel=0.05, taper=0.12)


@beast("strider", "biped", "#b3a27c", "dry coast big", note="A lamp on long legs. It lights the way for whoever follows. 3 m", stride=1.5, heavy=0.2, lift=0.6)
def _(P):
    C = worn(P.main, 0.12)
    P.joint("body", (0, 0, 2.05))
    with P.on("body"):
        P.box((0.52, 0.7, 0.34), C, M=at(0, 0.05, 2.02), bevel=0.08, taper=0.12)
        P.tube([(0, 0.35, 2.2), (0, 0.55, 2.28)], [0.12, 0.05], IRON, sides=7)
        for i in range(3):
            P.box((0.36, 0.05, 0.04), IRON, M=at(0, 0.0 + i * 0.12, 2.36))
        P.sheet([(-0.42, 0.1, 2.5), (0.42, 0.1, 2.5), (0.42, 0.5, 2.62), (-0.42, 0.5, 2.62)], "#3f5f9a", 0.03)
        P.limb([(0, 0.28, 2.34), (0, 0.3, 2.56)], [0.03, 0.03], IRON, sides=4)
    P.joint("neck", (0, -0.28, 2.2), "body")
    with P.on("neck"):
        P.limb([(0, -0.26, 2.2), (0, -0.42, 2.5), (0, -0.52, 2.72)], [0.06, 0.05, 0.05], IRON, sides=6)
        P.ell((0, -0.42, 2.5), (0.075,) * 3, RUST, n=12)
    P.joint("head", (0, -0.52, 2.74), "neck")
    with P.on("head"):
        P.tube([(0, -0.44, 2.8), (0, -0.58, 2.76), (0, -0.78, 2.7)], [0.09, 0.15, 0.22], C, sides=10, cap=IRON)
        P.sheet([(-0.2, -0.76, 2.92), (0.2, -0.76, 2.92), (0.16, -0.94, 2.9), (-0.16, -0.94, 2.9)], shade(P.main, -0.15), 0.02)
    P.eye("eyeL", (0, -0.79, 2.697), (0, -1, -0.25), 0.17, color=LAMP, glow=1, shine=False, tall=1, sides=10)
    for s, n in ((1, "L"), (-1, "R")):
        P.leg(s, 0, (0.3, 0.05, 2.05), (0.36, -0.12, 1.12), (0.36, 0.05, 0.08), (0.06, 0.05, 0.04), IRON)
        with P.on(f"leg{n}0"):
            P.tube([(s * 0.22, 0.05, 2.08), (s * 0.4, 0.05, 2.08)], [0.15, 0.13], RUST, sides=8)
            P.limb([(s * 0.315, 0.0, 1.85), (s * 0.345, -0.09, 1.3)], [0.1, 0.07], C, sides=6)
        with P.on(f"shin{n}0"):
            P.ell((s * 0.36, -0.12, 1.12), (0.09,) * 3, RUST, n=14)
            P.limb([(s * 0.36, -0.09, 0.92), (s * 0.36, 0.0, 0.4)], [0.085, 0.055], C, sides=6)
            for a in (-1.57, 0.55, 2.6):
                P.limb([(s * 0.36, 0.05, 0.1), (s * 0.36 + math.cos(a) * 0.22, 0.05 + math.sin(a) * 0.24, 0.02)], [0.05, 0.035], IRON, sides=5)


@beast("turret", "rooted", "#8a939c", "ruin", note="It turns to look at whatever moves. 1.2 m", turns=2.4, stride=1)
def _(P):
    C = worn(P.main, 0.24)
    P.joint("body", (0, 0, 0))
    with P.on("body"):
        P.tube([(0, 0, 0.1), (0, 0, 0.3), (0, 0, 0.42)], [0.3, 0.26, 0.16], C, sides=9)
        for i in range(3):
            a = TAU * i / 3 - math.pi / 2
            d = V((math.cos(a), math.sin(a), 0))
            P.limb([d * 0.2 + V((0, 0, 0.24)), d * 0.5 + V((0, 0, 0.05))], [0.075, 0.06], IRON, sides=5)
            P.box((0.2, 0.24, 0.08), C, M=at(d.x * 0.54, d.y * 0.54, 0, turn=(0, 0, a + math.pi / 2)), taper=0.2)
    with P.part_of("stem0", (0, 0, 0.42), "body"):
        P.limb([(0, 0, 0.38), (0, 0, 0.66)], [0.1, 0.09], IRON, sides=7)
        P.tube([(0, 0, 0.5), (0, 0, 0.56)], [0.14, 0.14], RUST, sides=9)
    P.joint("stem1", (0, 0, 0.7), "stem0")
    with P.on("stem1"):
        P.ell((0, 0.02, 0.88), (0.29, 0.3, 0.24), C, n=40, rough=0.02)
        for s in (1, -1):
            P.tube([(s * 0.27, 0.02, 0.86), (s * 0.39, 0.02, 0.86)], [0.13, 0.1], IRON, sides=8)
            P.tube([(s * 0.36, 0.02, 0.86), (s * 0.36, -0.42, 0.86)], [0.052, 0.045], IRON, sides=7)
            P.tube([(s * 0.36, -0.36, 0.86), (s * 0.36, -0.48, 0.86)], [0.068, 0.068], RUST, sides=7, cap="#ff8a4a")
        P.limb([(-0.12, 0.12, 1.08), (-0.14, 0.14, 1.3)], [0.012, 0.008], IRON, sides=4)
        P.ell((0.06, 0.1, 1.1), (0.14, 0.13, 0.05), MOSS, n=14, rough=0.14)
    P.joint("head", (0, -0.2, 0.9), "stem1")
    with P.on("head"):
        P.tube([(0, -0.22, 0.9), (0, -0.31, 0.9)], [0.14, 0.12], IRON, sides=10)
    P.eye("eyeL", (0, -0.305, 0.9), (0, -1, 0), 0.085, color="#ff5a3c", glow=0.95, shine=False, tall=1, sides=10)


@beast("tindog", "quad", "#c9a24a", "small village", note="Somebody built it to be good company. 0.6 m", stride=0.32, tailUp=20)
def _(P):
    C, S = P.main, "#8fa3ad"
    P.joint("body", (0, 0.03, 0.3))
    with P.on("body"):
        P.tube([(0, -0.2, 0.33), (0, -0.17, 0.33), (0, 0.2, 0.33), (0, 0.23, 0.33)], [0.1, 0.13, 0.13, 0.1], C, sides=9)
        for y in (-0.12, 0.13):
            P.tube([(0, y, 0.33), (0, y + 0.035, 0.33)], [0.138, 0.138], S, sides=9)
        P.box((0.1, 0.16, 0.05), S, M=at(0, 0.02, 0.45))
        P.box((0.03, 0.03, 0.03), "#8fe07a", M=at(0, -0.02, 0.5), glow=0.9)
        P.tube([(0, -0.19, 0.4), (0, -0.21, 0.41)], [0.115, 0.115], "#e0503c", sides=9)
    P.joint("neck", (0, -0.18, 0.4), "body")
    P.joint("head", (0, -0.22, 0.47), "neck")
    with P.on("head"):
        P.limb([(0, -0.17, 0.38), (0, -0.24, 0.5)], [0.05, 0.05], S, sides=6)
        P.box((0.23, 0.22, 0.2), C, M=at(0, -0.29, 0.46), bevel=0.035)
        P.box((0.15, 0.14, 0.1), S, M=at(0, -0.44, 0.475), bevel=0.02)
        P.ell((0, -0.515, 0.56), (0.028, 0.02, 0.022), "#2a2026", n=9)
    with P.part_of("jaw", (0, -0.37, 0.47), "head"):
        P.box((0.13, 0.13, 0.035), shade(C, -0.15), M=at(0, -0.435, 0.435))
    for s, n in ((1, "earL"), (-1, "earR")):
        with P.part_of(n, (s * 0.1, -0.26, 0.66), "head"):
            P.sheet([(s * 0.06, -0.27, 0.65), (s * 0.13, -0.27, 0.65), (s * 0.19, -0.29, 0.53), (s * 0.13, -0.3, 0.51)][::-s], S, 0.018)
    P.eyes(0.062, -0.4, 0.6, 0.034, out=0.05, color="#6fe8ff", glow=0.85, shine=True, tall=1.05)
    for s, n in ((1, "L"), (-1, "R")):
        for k, y in ((0, -0.13), (1, 0.16)):
            P.leg(s, k, (0.1, y, 0.27), (0.11, y, 0.15), (0.11, y, 0.045), (0.034, 0.028, 0.03), S)
            with P.on(f"leg{n}{k}"):
                P.tube([(s * 0.08, y, 0.28), (s * 0.135, y, 0.28)], [0.056, 0.05], C, sides=8)
            with P.on(f"shin{n}{k}"):
                P.ell((s * 0.11, y - 0.01, 0.035), (0.048, 0.06, 0.042), C, n=14, flat=-0.8)
    last = "body"
    p = bend_line([(0, 0.22, 0.37), (0, 0.32, 0.46), (0, 0.35, 0.6)], 2)
    for i in range(3):
        with P.part_of(f"tail{i}", p[i], last):
            P.limb([p[i], p[i + 1]], [0.017, 0.015], S, sides=5)
            if i == 2:
                P.ell(p[4], (0.032,) * 3, "#e0503c", n=9, glow=0.4)
                P.limb([p[3], p[4]], [0.015, 0.013], S, sides=5)
        last = f"tail{i}"
