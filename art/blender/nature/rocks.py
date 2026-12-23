"""Stones, cliffs, crystals, ice, snow and sand."""

import math

import kit
from kit import TAU, Piece, V, at, bend_line, mix, shade

STONE, SLATE, MOSS, SAND, ICE = "#8f9298", "#75828f", "#739a4a", "#dcc48e", "#a9dcf2"
PIECES = []


def piece(name, tags, **more):
    def keep(make):
        PIECES.append((Piece(name, tags, **more), make))
        return make
    return keep


piece("boulder1", "forest meadow mountain stone", far=True)(lambda P: P.rock((1.15, 0.95, 0.85), STONE, n=30, moss=MOSS, moss_at=0.55))
piece("boulder2", "forest mountain stone", far=True)(lambda P: (P.rock((0.95, 0.85, 1.25), STONE, n=30, moss=MOSS, moss_at=0.6), P.rock((0.5, 0.45, 0.4), STONE, n=20, M=at(1.05, -0.25), moss=MOSS)))
piece("boulder3", "mountain ash dry stone", far=True)(lambda P: P.rock((1.5, 1.05, 0.9), SLATE, n=28, rough=0.26))
piece("boulder4", "mountain stone", far=True, note="A leaning giant, 3 m tall")(lambda P: (P.rock((1.2, 1.0, 1.9), SLATE, n=32, M=at(0, 0, 0, turn=(0.1, 0.22, 0)), moss=MOSS, moss_at=0.62), P.rock((0.8, 0.7, 0.6), SLATE, n=22, M=at(-1.2, -0.5), moss=MOSS)))


@piece("stones1", "forest meadow mountain stone small")
def _(P):
    for i in range(6):
        a, r = i * 2.4, 0.2 * math.sqrt(i)
        P.rock((P.u(0.09, 0.2), P.u(0.08, 0.16), P.u(0.06, 0.13)), shade(STONE, P.u(-0.1, 0.12)), n=13, M=at(math.cos(a) * r, math.sin(a) * r, 0, turn=(0, 0, a)))


@piece("pebbles1", "coast water stone small")
def _(P):
    for i in range(10):
        a, r = i * 2.4, 0.13 * math.sqrt(i)
        P.rock((P.u(0.06, 0.12), P.u(0.05, 0.09), P.u(0.025, 0.05)), P.r.choice(("#c9c2b4", "#a7a9ac", "#8c9198", "#d8cdb8")), n=11, rough=0.06, M=at(math.cos(a) * r, math.sin(a) * r, 0, turn=(0, 0, a * 2)))


@piece("cairn1", "meadow mountain stone small", note="Stacked by somebody")
def _(P):
    z = 0
    for k, (r, h) in enumerate([(0.42, 0.13), (0.34, 0.11), (0.3, 0.1), (0.2, 0.09), (0.13, 0.08), (0.08, 0.06)]):
        P.add(P.hull_bm((r, r * 0.8, h), 20, 0.08), shade(STONE, 0.1 * (k % 2) - 0.03), M=at(P.u(-0.03, 0.03), P.u(-0.03, 0.03), z + h * 0.9, turn=(P.u(-0.06, 0.06), P.u(-0.06, 0.06), k)))
        z += h * 1.75


@piece("slab1", "meadow mountain stone", note="Flat on top: a place to sit")
def _(P):
    P.rock((1.4, 0.95, 0.42), STONE, n=30, rough=0.12, flat=-0.6, top=MOSS)


@piece("steps1", "garden forest stone", note="Stepping stones, 3 m long")
def _(P):
    for i in range(5):
        P.rock((P.u(0.26, 0.36), P.u(0.24, 0.32), 0.09), shade("#b3ada0", P.u(-0.1, 0.06)), n=18, rough=0.08, M=at(P.u(-0.14, 0.14), -1.3 + i * 0.66, 0, turn=(0, 0, i)), flat=-0.2)


def spire(P, h, r, n, color, lean=0.12, moss=None):
    for i in range(n):
        a, d = i * 2.4, (0 if i == 0 else r * P.u(0.9, 1.3))
        k = 1 if i == 0 else P.u(0.35, 0.7)
        bm = P.hull_bm((r * (0.75 + 0.25 * k), r * 0.7, h * 0.56 * k), 26, 0.13, flat=-0.6)
        for v in bm.verts:  # narrower towards the top
            t = max(0, v.co.z / (h * 0.56 * k))
            v.co.x *= 1 - 0.45 * t
            v.co.y *= 1 - 0.45 * t
        P.add(bm, lambda m, q: moss if moss and q.z > 0.7 else shade(color, -0.12 + 0.18 * q.z), M=at(math.cos(a) * d, math.sin(a) * d, h * 0.33 * k, turn=(P.u(-lean, lean), P.u(-lean, lean), a)), vary=0.14)


piece("spire1", "mountain dry stone landmark", far=True)(lambda P: spire(P, 6.5, 1.2, 4, "#b98f6c"))
piece("spire2", "mountain ash stone", far=True)(lambda P: spire(P, 3.8, 0.75, 5, SLATE, moss=MOSS))


@piece("arch1", "mountain coast dry stone landmark", far=True, note="A natural arch. 3 m of room below")
def _(P):
    line = bend_line([(-3.5, 0.1, -0.2), (-3.0, 0, 2.4), (-1.5, 0.1, 4.2), (0.8, 0, 4.5), (2.7, 0.1, 3.0), (3.6, 0, -0.2)], 3)
    n = len(line)
    P.tube(line, [1.75 - 1.0 * math.sin(math.pi * k / (n - 1)) ** 0.7 for k in range(n)], lambda m, t, i: MOSS if i in (2, 3) and 0.3 < t < 0.75 and not kit.FAR else shade("#a59a8c", -0.12 + 0.05 * (i % 4)), sides=9, wonk=0.13, vary=0.16)
    for x, y, r in ((-4.6, -0.7, 0.7), (4.7, -0.5, 0.85), (3.0, -1.7, 0.45), (-2.6, -1.7, 0.4)):
        P.rock((r, r * 0.8, r * 0.7), "#a59a8c", n=18, M=at(x, y), moss=MOSS)


def cliff(P, w, h, steps, stone="#9a948a", turf="#86ad50"):
    """Pieces are 4 m wide and stand side by side. `steps`: x, y, width, depth, height as shares."""
    for x, y, a, b, k in steps:
        P.slab(x * w, y, a * w, b, k * h, stone, turf, n=11 if a > 0.8 else 8, bands=max(2, round(h * k / 1.5)))
    for _ in range(4 if not kit.FAR else 0):
        P.rock((P.u(0.2, 0.42), P.u(0.2, 0.36), P.u(0.14, 0.3)), stone, n=14, M=at(P.u(-w / 2, w / 2), -P.u(1.5, 2.1)))


CLIFF = "mountain cliff stone"
piece("cliff1", CLIFF, leaves="grass", far=True, note="4 m wide, 4 m high. Cliffs stand side by side")(lambda P: cliff(P, 4, 4, [(0, 0.8, 1.2, 2.6, 1.0), (0.3, -0.6, 0.55, 1.6, 0.52)]))
piece("cliff2", CLIFF, leaves="grass", far=True, note="4 m wide, 4 m high, with ledges to climb")(lambda P: cliff(P, 4, 4, [(-0.05, 0.9, 1.2, 2.4, 1.0), (-0.27, -0.3, 0.6, 1.7, 0.7), (0.2, -0.6, 0.6, 1.7, 0.42), (-0.12, -1.3, 0.5, 1.2, 0.2)]))
piece("cliff3", CLIFF, leaves="grass", far=True, note="4 m wide, 7 m high")(lambda P: cliff(P, 4, 7, [(0, 1.0, 1.22, 2.8, 1.0), (0.25, -0.2, 0.65, 1.9, 0.63), (-0.28, -0.7, 0.55, 1.6, 0.3)]))
piece("clifflow1", CLIFF, leaves="grass", far=True, note="4 m wide, 1.6 m high: a bank")(lambda P: cliff(P, 4, 1.6, [(-0.05, 0.4, 1.2, 1.9, 1.0), (0.24, -0.5, 0.5, 1.1, 0.5)]))
piece("clifffjord1", "mountain cliff stone snow", far=True, note="4 m wide, 7 m high, bare rock")(lambda P: cliff(P, 4, 7, [(0, 1.0, 1.22, 2.8, 1.0), (-0.22, 0.0, 0.62, 1.9, 0.74), (0.25, -0.5, 0.55, 1.6, 0.42), (-0.1, -1.0, 0.4, 1.2, 0.17)], stone="#6f7b8c", turf=None))
piece("cliffcorner1", CLIFF, leaves="grass", far=True, note="Stands alone or ends a row, 4 m high")(lambda P: (P.slab(0, 0, 3.4, 3.2, 4, "#9a948a", "#86ad50", n=11), P.slab(1.4, -0.9, 2.2, 2.0, 2.2, "#9a948a", "#86ad50", n=9, bands=2), P.slab(-1.3, -1.2, 1.9, 1.6, 1.0, "#9a948a", "#86ad50", n=8, bands=1)))
piece("island1", "sky landmark stone", leaves="grass", far=True, note="A piece of land that floats. Hang it in the air")(lambda P: (P.slab(0, 0, 6, 5, 1.0, "#9a948a", "#86ad50", n=12, bands=1, z=3.2), [P.tube([(x, y, 3.3), (x * 0.8, y * 0.8, 3.3 - h * 0.6), (x * 0.6, y * 0.6, 3.3 - h)], [r, r * 0.66, 0.05], "#8c8880", sides=8, wonk=0.12, caps=False) for x, y, r, h in ((0, 0, 2.5, 3.2), (1.5, 0.3, 1.3, 1.9), (-1.6, -0.4, 1.3, 2.2), (0.2, -1.3, 1.1, 1.5))]))


@piece("cave1", "mountain cliff stone landmark", leaves="grass", far=True, note="A dark mouth, 2.4 m wide")
def _(P):
    for i, (x, z, s) in enumerate([(-2.3, 1.0, 1.35), (-2.0, 2.6, 1.25), (-0.8, 3.8, 1.3), (0.8, 3.9, 1.3), (2.1, 2.7, 1.25), (2.3, 1.0, 1.4)]):
        P.add(P.hull_bm((s, 1.3, s), 26, 0.12, merge=0.2), lambda m, q: MOSS if q.z > 0.72 and m.z > 3 else shade("#8c8880", -0.14 + 0.18 * q.z), M=at(x, P.u(-0.2, 0.2), z, turn=(0, 0, i)), vary=0.14)
    P.poly([(-1.9, 0.5, 0), (1.9, 0.5, 0), (1.9, 0.5, 3.4), (-1.9, 0.5, 3.4)], "#141a24", vary=0)
    P.rock((0.45, 0.4, 0.35), "#8c8880", n=16, M=at(-1.3, -1.2))
    P.rock((0.3, 0.3, 0.22), "#8c8880", n=14, M=at(1.5, -1.3))


def basalt(P, cols, color="#737b8a"):
    for q in range(-3, 4):
        for r in range(-3, 4):
            x, y = 0.44 * (q + r / 2), 0.38 * r
            d = math.hypot(x, y)
            if d > cols * 0.44:
                continue
            h = max(0.25, (1.55 - d) * P.u(1.0, 2.3)) if P.u() < 0.95 else 0.3
            P.tube([(x, y, 0), (x, y, h)], [0.245, 0.24], lambda m, t, i: shade(color, -0.1 + 0.07 * (i % 3)), sides=6, cap=shade(color, 0.14), vary=0.07)


piece("basalt1", "coast ash mountain stone", far=True)(lambda P: basalt(P, 2.4))
piece("basalt2", "coast ash mountain stone")(lambda P: basalt(P, 1.2))


# ---- Crystals and ice ---------------------------------------------------------------------------------------
def shards(P, list_, color, glow, sides=6, tip=0.34):
    for x, y, h, r, lean, a in list_:
        d = V((math.cos(a) * lean, math.sin(a) * lean, 1)).normalized()
        o = V((x, y, -0.05))
        P.tube([o, o + d * h * (1 - tip), o + d * h], [r * 0.82, r, 0], lambda m, t, i: shade(color, (-0.2, 0.05, 0.3)[(i * 2 + 1) % 3] + 0.12 * t), sides=sides, glow=glow, caps=False, vary=0.06)


CLUSTER = [(0, 0, 1.5, 0.21, 0.05, 0), (0.28, 0.05, 1.0, 0.16, 0.4, 0.2), (-0.27, 0.08, 1.1, 0.16, 0.35, 2.9), (0.06, -0.27, 0.75, 0.14, 0.45, 4.8), (-0.1, 0.28, 0.85, 0.14, 0.4, 1.8), (0.36, -0.24, 0.45, 0.1, 0.6, 5.6), (-0.4, -0.2, 0.5, 0.1, 0.6, 3.7)]
piece("crystal1", "night mountain stone", note="Violet, glows")(lambda P: (shards(P, CLUSTER, "#8d6ff0", 0.35), P.rock((0.5, 0.45, 0.15), SLATE, n=18)))
piece("crystal2", "night mountain stone", note="Teal, glows")(lambda P: (shards(P, [(x * 1.2, y, h * 0.7, r * 1.1, l, a + 1) for x, y, h, r, l, a in CLUSTER], "#3fc4b8", 0.35), P.rock((0.55, 0.45, 0.13), SLATE, n=18)))
piece("crystal3", "ash dry stone small", note="Amber, glows")(lambda P: shards(P, [(x * 0.5, y * 0.5, h * 0.35, r * 0.55, l, a) for x, y, h, r, l, a in CLUSTER[:5]], "#ffae42", 0.45))
piece("icespikes1", "snow ice")(lambda P: shards(P, [(x * 1.3, y * 1.3, h * 1.35, r * 1.2, l * 0.8, a) for x, y, h, r, l, a in CLUSTER], ICE, 0.12, sides=5, tip=0.55))
piece("icespikes2", "snow ice small")(lambda P: shards(P, [(x, y, h * 0.55, r * 0.9, l, a + 2) for x, y, h, r, l, a in CLUSTER[:5]], ICE, 0.12, sides=5, tip=0.55))


@piece("iceblock1", "snow ice")
def _(P):
    for x, y, s, a in [(0, 0, 0.75, 0.3), (0.85, 0.3, 0.45, 1.1)]:
        P.broken((s * 1.5, s * 1.1, s), "#b7e2f4", M=at(x, y, -0.06, turn=(0.05, 0.08, a)), chips=7, inside="#dcf4fd", vary=0.12)


@piece("iceberg1", "snow ice water coast", far=True, note="Floats: its foot is under the water")
def _(P):
    for x, y, h, r in [(0, 0, 3.6, 1.8), (1.7, 0.6, 2.0, 1.2), (-1.5, 0.7, 1.4, 1.1)]:
        bm = P.hull_bm((r, r * 0.85, h * 0.62), 24, 0.18, flat=-0.35)
        P.add(bm, lambda m, q: "#f3fafe" if q.z > 0.35 else mix("#7fc4e4", "#c4e8f7", min(1, max(0, m.z / 2.5))), M=at(x, y, 0, turn=(0, 0, x)), vary=0.1)


@piece("icicles1", "snow ice", note="Hangs from 1 m: put it under an edge")
def _(P):
    for i in range(9):
        x, L, r = -0.8 + i * 0.2 + P.u(-0.05, 0.05), P.u(0.25, 0.95), P.u(0.035, 0.07)
        P.tube([(x, P.u(-0.05, 0.05), 1.0), (x, 0, 1.0 - L)], [r, 0], ICE, sides=5, glow=0.1, vary=0.25)


def drift(P, w, d, h, color, lump=3, tone=0.06, sparkle=None):
    for i in range(lump):
        k = 1 - i * 0.24
        P.add(P.hull_bm((w * k * 0.5, d * k * 0.5, h * (1 - i * 0.2)), 30, 0.07, flat=0.0, merge=0.12), lambda m, q: shade(color, tone * q.z - tone * 0.4) if q.z > -0.5 else None, M=at((i % 2 * 2 - 1) * w * 0.2 * i * 0.7, P.u(-0.1, 0.1) * d * i, 0, turn=(0, 0, P.u(-0.4, 0.4))), vary=0.05)


piece("snowdrift1", "snow ice", far=True)(lambda P: drift(P, 3.4, 2.0, 0.55, "#eaf2fb"))
piece("snowdrift2", "snow ice small")(lambda P: drift(P, 1.6, 1.1, 0.32, "#eaf2fb", 2))
piece("dune1", "dry coast sand", far=True, note="6 m wide")(lambda P: drift(P, 6.5, 3.6, 0.95, SAND, 3, 0.1))
piece("dune2", "dry coast sand small")(lambda P: drift(P, 2.4, 1.5, 0.35, SAND, 2, 0.1))


@piece("snowman1", "snow small", note="Somebody was here")
def _(P):
    for z, r in ((0.36, 0.42), (0.95, 0.3), (1.38, 0.21)):
        P.add(P.hull_bm((r, r, r * 0.94), 30, 0.04), "#f1f6fd", M=at(0, 0, z), vary=0.05)
    for x in (-0.07, 0.07):
        P.add(P.hull_bm((0.026,) * 3, 8, 0), "#23272f", M=at(x, -0.19, 1.44))
    P.tube([(0, -0.19, 1.37), (0.02, -0.42, 1.34)], [0.035, 0], "#ee7a2c", sides=5)
    for s in (1, -1):
        P.tube([(s * 0.26, 0, 1.0), (s * 0.52, -0.05, 1.18), (s * 0.7, -0.06, 1.42)], [0.022, 0.012], "#6b4a30", sides=4)


# ---- From above ---------------------------------------------------------------------------------------------
def moonstone(P, r, glow=True):
    P.add(P.hull_bm((r, r * 0.9, r * 0.8), 26, 0.18, merge=0.24), lambda m, q: shade("#d8dde6", -0.16 + 0.16 * q.z), M=at(0, 0, r * 0.45, turn=(0.3, 0.2, 0)), vary=0.14)
    if glow:
        for i in range(5):
            a = i * 1.35
            p = V((math.cos(a) * r * 0.92, math.sin(a) * r * 0.82, r * (0.35 + 0.35 * (i % 2))))
            P.add(P.hull_bm((r * 0.14, r * 0.14, r * 0.2), 9, 0.15), "#a8e4ff", glow=0.8, M=at(*p, turn=(a, 0.4, 0)))


piece("moonrock1", "night landmark stone", far=True, note="A piece of the moon, glows a little")(lambda P: moonstone(P, 1.1))
piece("moonrock2", "night stone small")(lambda P: moonstone(P, 0.4))


@piece("crater1", "night landmark stone", far=True, note="A bowl with a raised rim and a moon rock in it, 9 m wide")
def _(P):
    n = 20 if not kit.FAR else 9
    wob = [1 + P.u(-0.07, 0.07) for _ in range(n)]
    prof = [(4.9, 0.0), (4.2, 0.5), (3.6, 0.95), (3.2, 0.72), (2.4, 0.22), (1.3, 0.06)]
    tones = ["#6b665f", "#7d776d", "#8b8478", "#6f6a68", "#5c5a60"]
    rings = [[V((math.cos(TAU * i / n) * r * wob[i], math.sin(TAU * i / n) * r * wob[i], max(0, z * P.u(0.75, 1.3) if 0.3 < z else z))) for i in range(n)] for r, z in prof]
    for k, (a, b) in enumerate(zip(rings, rings[1:])):
        for i in range(n):
            j = (i + 1) % n
            q = ([a[i], a[j], b[j]], [a[i], b[j], b[i]]) if (i + k) % 2 else ([a[i], a[j], b[i]], [a[j], b[j], b[i]])
            for t in q:
                P.poly(t, tones[k], vary=0.14)
    for i in range(n):
        P.poly([rings[-1][i], rings[-1][(i + 1) % n], (0, 0, 0.04)], "#56555e", vary=0.1)
    for i in range(9):
        a, r = i * 2.4, P.u(4.4, 5.6)
        P.rock((P.u(0.25, 0.6), P.u(0.25, 0.45), P.u(0.2, 0.4)), "#7d766c", n=14, M=at(math.cos(a) * r, math.sin(a) * r))
    moonstone(P, 1.0)
