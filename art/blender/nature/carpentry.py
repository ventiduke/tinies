"""What buildings are made of: framed walls, shingles, thatch, doors, windows, ladders, barrels, domes.

Everything stands on z = 0 of where it is put, front towards -Y. Put things elsewhere with `with P.moved(...)`.
"""

import math

import kit
from kit import TAU, V, at, mix, shade

PLASTER, TIMBER, WOOD, STONE, ROOF = "#efe0c2", "#6b4630", "#9a6a42", "#9a9a9c", "#c4493a"
THATCH, IRON, RUST, CONCRETE, MOSS, GLOW = "#e3bf62", "#6d747a", "#a55a34", "#a5a196", "#739a4a", "#ffd58a"
GRASS, CLOTH, CREAM = "#7fa64c", "#c9453f", "#f3e6cc"


def rusty(color, much=0.4, scale=3.0):
    """Metal with patches of rust."""
    from mathutils import noise
    return lambda m, *_: mix(color, RUST, 0.85 if noise.noise(V(m) * scale * 0.4 + V((3, 1, 2))) > 0.35 - much * 0.6 else 0.08)


def mossy(color, level=0.75, moss=MOSS):
    return lambda m, n: moss if n.z > level and math.sin(m.x * 3.1 + m.y * 2.3) > -0.3 else color


def beam(P, a, b, w, color=TIMBER, vary=0.14, wonk=0.0):
    """A square length of wood from a to b."""
    a, b = V(a), V(b)
    d = b - a
    M = kit.Matrix.Translation(a) @ d.to_track_quat("Z", "Y").to_matrix().to_4x4()
    w = w if isinstance(w, tuple) else (w, w)
    P.box((w[0], w[1], d.length), color, M=M, vary=vary, wonk=wonk)


def slab(P, pts, thick, color, vary=0.1, under=None):
    """A flat board given by its four top corners, anticlockwise from above."""
    p = [V(q) for q in pts]
    n = (p[1] - p[0]).cross(p[2] - p[0]).normalized()
    q = [x - n * thick for x in p]
    P.poly(p, color, vary=vary)
    P.poly(q[::-1], under or shade(color, -0.3), vary=vary)
    for i in range(len(p)):
        j = (i + 1) % len(p)
        P.poly([q[i], q[j], p[j], p[i]], shade(color, -0.14), vary=vary)


def footing(P, w, d, h=0.3, color=STONE, stones=True):
    """A stone base with loose blocks round its edge."""
    P.box((w, d, h), color, vary=0.12, wonk=0.02)
    if kit.FAR or not stones:
        return
    for i in range(int((w + d) * 1.6)):
        t = P.u(0, 2 * (w + d))
        x, y = (t - w / 2, -d / 2) if t < w else (w / 2, t - w - d / 2) if t < w + d else (t - w - d - w / 2, d / 2) if t < 2 * w + d else (-w / 2, t - 2 * w - d - d / 2)
        P.box((P.u(0.22, 0.42), P.u(0.22, 0.34), h * P.u(0.6, 1.25)), shade(color, P.u(-0.16, 0.12)), M=at(x, y, 0, turn=(0, 0, P.u(-0.12, 0.12))), wonk=0.03)


def room(P, w, d, h, wall=PLASTER, timber=TIMBER, z=0.0, braces=True, floors=1):
    """Walls with a timber frame on them."""
    P.box((w, d, h), wall, M=at(0, 0, z), vary=0.05)
    t = 0.17
    for sx in (-1, 1):
        for sy in (-1, 1):
            P.box((t, t, h + 0.02), timber, M=at(sx * (w / 2 - 0.03), sy * (d / 2 - 0.03), z), wonk=0.015)
    if kit.FAR:
        return
    for f in range(floors + 1):
        zz = z + (h - 0.14) * f / floors
        for sy in (-1, 1):
            P.box((w, 0.1, 0.15), timber, M=at(0, sy * (d / 2 + 0.02), zz), wonk=0.01)
        for sx in (-1, 1):
            P.box((0.1, d, 0.15), timber, M=at(sx * (w / 2 + 0.02), 0, zz), wonk=0.01)
    if braces:
        k = min(h / floors, 0.9)
        for f in range(floors):
            z0 = z + h * f / floors
            for s in (-1, 1):
                for y in (-d / 2 - 0.02, d / 2 + 0.02):
                    beam(P, (s * (w / 2 - 0.05), y, z0 + 0.12), (s * (w / 2 - k * 0.75), y, z0 + h / floors - 0.08), (0.1, 0.07), timber)
                for x in (-w / 2 - 0.02, w / 2 + 0.02):
                    beam(P, (x, s * (d / 2 - 0.05), z0 + 0.12), (x, s * (d / 2 - k * 0.75), z0 + h / floors - 0.08), (0.07, 0.1), timber)


def gable(P, w, d, z, rise, over=0.35, color=ROOF, style="shingle", wall=PLASTER, timber=TIMBER, rows=5, sag=0.05, fill=True):
    """A pitched roof with its ridge along X, over walls `w` by `d` that end at `z`."""
    more = max(0, sag - 0.05) * 1.25  # the ridge starts higher, so a sagging middle still clears the wall
    if fill:
        for s in (-1, 1):
            p = [V((s * w / 2, -d / 2, z)), V((s * w / 2, d / 2, z)), V((s * w / 2, d / 2, z + more)), V((s * w / 2, 0, z + rise + more)), V((s * w / 2, -d / 2, z + more))]
            P.poly(p if s > 0 else p[::-1], wall, vary=0.04)
            if not kit.FAR:
                x = s * (w / 2 + 0.02)
                beam(P, (x, 0, z), (x, 0, z + rise * 0.92), 0.12, timber)
                beam(P, (x, -d * 0.25, z + rise * 0.5), (x, d * 0.25, z + rise * 0.5), 0.11, timber)
    L, slope = w / 2 + over, rise / (d / 2)
    run = d / 2 + over
    top = z + rise + 0.05 + more
    for s in (-1, 1):
        n = rows if not kit.FAR else 1
        for r in range(n):
            y0, y1 = run * (1 - r / n) + 0.04, run * (1 - (r + 1) / n) - 0.03
            cols = 1 if kit.FAR or style == "thatch" else max(3, round(2 * L / (0.42 if style == "shingle" else 0.34 if style == "tin" else 0.5)))
            if style in ("tin", "plank") and r:
                continue
            if style in ("tin", "plank"):
                y1 = 0
            if style == "thatch" and not kit.FAR:
                cols = max(5, round(2 * L / 0.4))
            for c in range(cols):
                gap = 0.012 if cols > 1 else 0
                x0, x1 = -L + 2 * L * c / cols + gap, -L + 2 * L * (c + 1) / cols - gap
                drop = P.u(-0.05, 0.06) if cols > 1 else 0
                lift = 0.07 + (P.u(0, 0.04) if cols > 1 else 0) + (0.05 * (c % 2) if style == "tin" else 0)
                low = lambda x: sag * (1 - (x / L) ** 2)
                yo = y0 + drop
                zo, zi = top - yo * slope + lift, top - max(0, y1) * slope + 0.02
                p = [V((x0, s * yo, zo - low(x0))), V((x1, s * yo, zo - low(x1))), V((x1, s * max(0, y1), zi - low(x1))), V((x0, s * max(0, y1), zi - low(x0)))]
                if s > 0:
                    p = [p[1], p[0], p[3], p[2]]
                tone = color(V(((x0 + x1) / 2, s * yo, zo))) if callable(color) else shade(color, P.u(-0.16, 0.14) if cols > 1 else 0)
                P.poly(p, tone, vary=0.04)
                e = V((0, 0, -0.1 if style != "thatch" else -0.17))
                P.poly([p[0] + e, p[1] + e, p[1], p[0]], shade(tone, -0.22), vary=0.05)  # the front edge
                if c in (0, cols - 1) or cols > 1 and P.u() < 0.5:
                    for a, b in ((p[3], p[0]), (p[1], p[2])):
                        P.poly([a + e, b + e, b, a], shade(tone, -0.3), vary=0.05)
        # below the tiles
        m = 4 if sag > 0.08 and not kit.FAR else 1
        for c in range(m):
            x0, x1 = -L + 2 * L * c / m, -L + 2 * L * (c + 1) / m
            d0, d1 = (sag * (1 - (x / L) ** 2) + (0 if m > 1 else sag) for x in (x0, x1))
            p = [V((x0, s * run, top - run * slope - 0.05 - d0)), V((x1, s * run, top - run * slope - 0.05 - d1)), V((x1, 0, top - 0.08 - d1)), V((x0, 0, top - 0.08 - d0))]
            P.poly(p if s > 0 else p[::-1], shade(timber, -0.2), vary=0.05)
    if not kit.FAR:
        beam(P, (-L - 0.06, 0, top + 0.02 - 0.02), (L + 0.06, 0, top + 0.02), (0.24, 0.17), timber if style != "thatch" else shade(THATCH, -0.2))
        for s in (-1, 1):
            for x in (-L, L):
                beam(P, (x, s * run, top - run * slope - 0.02), (x, 0, top - 0.02), (0.1, 0.13), timber)


def cone(P, r, h, z, color=THATCH, layers=3, sides=12, over=0.12, zig=0.3, knob=True, cx=0, cy=0):
    """A round roof in layers with a ragged edge."""
    if kit.FAR:
        layers, sides = 1, 8
    n = sides * 2
    for k in range(layers):
        t0, t1 = k / layers, (k + 1) / layers + (0.12 if k < layers - 1 else 0)
        r0, r1 = r * (1 - t0 * 0.92) + over * (1 - t0), max(0.06, r * (1 - min(1, t1) * 0.96))
        z0, z1 = z + h * t0 * 0.96, z + h * min(1, t1)
        a0 = P.u(0, 1)
        lo = [V((cx + math.cos(TAU * (i + a0) / n) * r0 * P.u(0.97, 1.03), cy + math.sin(TAU * (i + a0) / n) * r0, z0 + (h / layers * zig * P.u(0.6, 1.2) if i % 2 else 0))) for i in range(n)]
        hi = [V((cx + math.cos(TAU * (i + a0) / n) * r1, cy + math.sin(TAU * (i + a0) / n) * r1, z1)) for i in range(n)]
        for i in range(n):
            j = (i + 1) % n
            tone = shade(color, P.u(-0.12, 0.1) + 0.05 * k)
            P.poly([lo[i], lo[j], hi[j], hi[i]], tone, vary=0.05)
            P.poly([lo[j], lo[i], V((cx, cy, z0 + h * 0.18))], shade(tone, -0.4), vary=0.05)
    if knob:
        P.tube([(cx, cy, z + h - 0.12), (cx, cy, z + h + 0.12), (cx, cy, z + h + 0.3)], [0.1, 0.08, 0.17], shade(color, -0.12) if not callable(color) else TIMBER, sides=7)


def drum(P, rings, color, sides=12, spin=0.0, top=True, skip=(), M=None, vary=0.1):
    """Stacked rings [z, radius]. `skip` leaves out columns, for openings."""
    if kit.FAR:
        sides = max(6, sides * 2 // 3)
        skip = ()
    ring = lambda z, r: [V((math.cos(TAU * (i + spin) / sides) * r, math.sin(TAU * (i + spin) / sides) * r, z)) for i in range(sides)]
    rows = [ring(z, r) for z, r in rings]
    for k, (a, b) in enumerate(zip(rows, rows[1:])):
        for i in range(sides):
            if (k, i) in skip or i in skip:
                continue
            j = (i + 1) % sides
            c = color((a[i] + b[j]) / 2, ((a[j] - a[i]).cross(b[i] - a[i])).normalized()) if callable(color) else color
            P.poly([a[i], a[j], b[j], b[i]] if rings[k + 1][1] > 1e-4 else [a[i], a[j], b[i]], c, M=M, vary=vary)
    if top and rings[-1][1] > 1e-4:
        c = color(V((0, 0, rings[-1][0])), V((0, 0, 1))) if callable(color) else shade(color, 0.05)
        P.poly(rows[-1], c, M=M, vary=0.04)


def dome(P, r, color, rows=4, sides=12, z=0.0, squash=1.0, slot=None, vary=0.08):
    """A half ball. `slot` = (first column, how many) stays open."""
    prof = [(z + math.sin(math.pi / 2 * k / rows) * r * squash, max(1e-5, math.cos(math.pi / 2 * k / rows) * r)) for k in range(rows + 1)]
    skip = {(k, i % sides) for k in range(rows) for i in range(slot[0], slot[0] + slot[1])} if slot and not kit.FAR else ()
    drum(P, prof, color, sides=sides, skip=skip, vary=vary)


def window(P, x, y, z, w=0.6, h=0.7, turn=0.0, lit=0.7, frame=TIMBER, sill=True, bars=True, round_=False):
    with P.moved(x, y, z, turn=(0, 0, turn)):
        pane = GLOW if lit else "#5f7c8c"
        if round_:
            n = 10 if not kit.FAR else 6
            ring = lambda r, yy: [V((math.cos(TAU * i / n) * r, yy, h / 2 + math.sin(TAU * i / n) * r)) for i in range(n)]
            P.poly(ring(w / 2, -0.03), pane, glow=lit, vary=0.03)
            a, b, c = ring(w / 2 + 0.1, -0.08), ring(w / 2 - 0.02, -0.08), ring(w / 2 + 0.1, 0.02)
            for i in range(n):
                j = (i + 1) % n
                P.poly([a[i], a[j], b[j], b[i]], frame)
                P.poly([c[i], c[j], a[j], a[i]], shade(frame, -0.15))
        else:
            P.box((w, 0.05, h), pane, M=at(0, 0, 0), glow=lit, vary=0.03)
            if not kit.FAR:
                for s in (-1, 1):
                    P.box((0.09, 0.12, h + 0.1), frame, M=at(s * w / 2, -0.01, -0.05))
                    P.box((w + 0.18, 0.12, 0.09), frame, M=at(0, -0.01, h / 2 + s * h / 2 - 0.045))
        if bars and not kit.FAR:
            P.box((0.045, 0.09, h), frame, M=at(0, -0.02, 0))
            P.box((w, 0.09, 0.045), frame, M=at(0, -0.02, h / 2 - 0.02))
        if sill and not kit.FAR and not round_:
            P.box((w + 0.3, 0.2, 0.07), shade(frame, 0.1), M=at(0, -0.08, -0.12))


def door(P, x, y, z, w=0.85, h=1.55, turn=0.0, color=WOOD, frame=TIMBER, round_=False, step=True):
    with P.moved(x, y, z, turn=(0, 0, turn)):
        if round_:
            n, r = (14 if not kit.FAR else 7), w / 2
            ring = lambda q, yy: [V((math.cos(TAU * i / n) * q, yy, r + math.sin(TAU * i / n) * q)) for i in range(n)]
            P.poly(ring(r, -0.05), color, vary=0.02)
            a, b, c = ring(r + 0.16, -0.13), ring(r - 0.01, -0.13), ring(r + 0.16, 0.05)
            for i in range(n):
                j = (i + 1) % n
                P.poly([a[i], a[j], b[j], b[i]], shade(frame, 0.08 * (i % 2)))
                P.poly([c[i], c[j], a[j], a[i]], shade(frame, -0.2))
            if not kit.FAR:
                for k in (-0.24, 0, 0.24):
                    P.box((0.03, 0.03, 2 * math.sqrt(max(0.01, r * r - (k * w) ** 2)) - 0.06), shade(color, -0.3), M=at(k * w, -0.06, r - math.sqrt(max(0.01, r * r - (k * w) ** 2)) + 0.03))
        else:
            m = 4 if not kit.FAR else 1
            for i in range(m):
                P.box((w / m - 0.015, 0.08, h), shade(color, P.u(-0.1, 0.08)), M=at(-w / 2 + w * (i + 0.5) / m, 0, 0), wonk=0.004)
            if not kit.FAR:
                for s in (-1, 1):
                    P.box((0.13, 0.16, h + 0.08), frame, M=at(s * (w / 2 + 0.05), -0.01, 0))
                P.box((w + 0.36, 0.17, 0.14), frame, M=at(0, -0.01, h))
                for zz in (0.22, 0.75):
                    P.box((w * 0.94, 0.03, 0.07), IRON, M=at(0, -0.05, h * zz))
        P.add(P.hull_bm((0.045,) * 3, 8, 0), "#e0b04a", M=at(w * 0.33, -0.1, h * 0.47))
        if step and not kit.FAR:
            P.box((w + 0.35, 0.42, 0.13), STONE, M=at(0, -0.24, -0.12), wonk=0.03)


def ladder(P, a, b, w=0.42, color=WOOD):
    a, b = V(a), V(b)
    side = V((1, 0, 0)) if abs((b - a).x) < abs((b - a).y) + 0.01 else V((0, 1, 0))
    for s in (-1, 1):
        beam(P, a + side * s * w / 2, b + side * s * w / 2, 0.07, color)
    n = int((b - a).length / (0.32 if not kit.FAR else 1.2))
    for i in range(1, n + 1):
        p = a.lerp(b, i / (n + 0.6))
        beam(P, p - side * w * 0.56, p + side * w * 0.56, 0.05, shade(color, 0.08))


def barrel(P, x, y, z=0, s=1.0, color=WOOD, lid=None):
    with P.moved(x, y, z, size=s):
        drum(P, [(0, 0.2), (0.18, 0.255), (0.36, 0.265), (0.54, 0.25), (0.7, 0.2)], lambda m, n: color if n.z < 0.9 else (lid or shade(color, 0.12)), sides=9, vary=0.2)
        if not kit.FAR:
            for zz, r in ((0.14, 0.255), (0.54, 0.262)):
                drum(P, [(zz, r), (zz + 0.06, r + 0.008)], IRON, sides=9, top=False)


def crate(P, x, y, z=0, s=0.5, turn=0.0, color=WOOD, fill=None):
    with P.moved(x, y, z, turn=(0, 0, turn), size=s):
        P.box((0.92, 0.92, 0.92), shade(color, -0.18), M=at(0, 0, 0.03), vary=0.05)
        if not kit.FAR:
            for sx in (-1, 1):
                for sy in (-1, 1):
                    P.box((0.14, 0.14, 1), color, M=at(sx * 0.44, sy * 0.44, 0))
            for zz in (0.02, 0.84):
                for s2 in (-1, 1):
                    P.box((1.0, 0.1, 0.14), color, M=at(0, s2 * 0.46, zz))
                    P.box((0.1, 1.0, 0.14), color, M=at(s2 * 0.46, 0, zz))
        if fill:
            for i in range(7 if not kit.FAR else 2):
                P.add(P.hull_bm((0.2, 0.2, 0.18), 10, 0.05), fill, M=at(P.u(-0.28, 0.28), P.u(-0.28, 0.28), 1.0))


def sack(P, x, y, z=0, s=1.0, color="#cdb184"):
    with P.moved(x, y, z, turn=(0, 0, P.u(0, 6)), size=s):
        P.add(P.hull_bm((0.24, 0.2, 0.27), 20, 0.07, flat=-0.75), color, M=at(0, 0, 0.2))
        P.tube([(0, 0, 0.42), (0, 0, 0.5), (0.02, 0, 0.58)], [0.09, 0.05, 0.1], shade(color, -0.1), sides=6)


def lantern(P, x, y, z, s=1.0, hang=0.0):
    with P.moved(x, y, z, size=s):
        if hang:
            P.tube([(0, 0, 0.38), (0, 0, 0.38 + hang)], [0.012, 0.012], IRON, sides=3)
        P.box((0.2, 0.2, 0.03), IRON)
        P.box((0.14, 0.14, 0.2), GLOW, M=at(0, 0, 0.03), glow=0.95)
        P.box((0.23, 0.23, 0.11), IRON, M=at(0, 0, 0.23), taper=0.7)


def awning(P, w, d, z, drop=0.35, a=CLOTH, b=CREAM, n=7, scallop=True):
    """A striped cloth that slopes to the front."""
    n = n if not kit.FAR else 3
    for i in range(n):
        x0, x1, c = -w / 2 + w * i / n, -w / 2 + w * (i + 1) / n, a if i % 2 == 0 else b
        p = [V((x0, -d / 2, z - drop)), V((x1, -d / 2, z - drop)), V((x1, d / 2, z)), V((x0, d / 2, z))]
        P.poly(p, c, vary=0.03)
        P.poly([q - V((0, 0, 0.03)) for q in p][::-1], shade(c, -0.25), vary=0.03)
        if scallop:
            for y, zz in ((-d / 2, z - drop), (d / 2, z)):
                q = [V((x0, y, zz)), V((x0 + (x1 - x0) * 0.15, y, zz - 0.17)), V(((x0 + x1) / 2, y, zz - 0.23)), V((x1 - (x1 - x0) * 0.15, y, zz - 0.17)), V((x1, y, zz))]
                P.poly(q, shade(c, -0.05), vary=0.03)
                P.poly([v + V((0, 0.015, 0)) for v in q][::-1], shade(c, -0.2), vary=0.03)


def chimney(P, x, y, z, h=0.9, w=0.42, color=STONE):
    P.box((w, w, h), color, M=at(x, y, z), wonk=0.03, vary=0.18)
    P.box((w + 0.14, w + 0.14, 0.13), shade(color, -0.12), M=at(x, y, z + h), wonk=0.02)
    P.box((w * 0.5, w * 0.5, 0.05), "#3a3636", M=at(x, y, z + h + 0.12))


def flag(P, x, y, z, h=1.6, w=0.8, color=CLOTH, pole=WOOD):
    """Its loose end moves in the wind."""
    P.tube([(x, y, z), (x, y, z + h)], [0.035, 0.025], pole, sides=5)
    n = 3 if not kit.FAR else 1
    for i in range(n):
        a, b = i / n, (i + 1) / n
        e = lambda t, up: V((x + 0.03 + w * t, y + 0.07 * math.sin(t * 5), z + h - 0.03 - (0 if up else 0.42 - 0.17 * t) - 0.08 * t))
        q = [e(a, 0), e(b, 0), e(b, 1), e(a, 1)]
        for r in (q, q[::-1]):
            P.poly(r, shade(color, -0.05 * i), bend=lambda p: max(0, (p.x - x) / w), vary=0.04)


def blocks(P, r, z, h, n, color=STONE, deep=0.24, vary=0.2, cx=0, cy=0, gap=0.03):
    """A ring of loose stones, for wells and towers."""
    n = n if not kit.FAR else max(6, n // 2)
    for i in range(n):
        a = TAU * (i + 0.5 * (int(z * 10) % 2)) / n
        P.box((TAU * r / n - gap, deep * P.u(0.9, 1.1), h - gap * 0.6), shade(color, P.u(-vary, vary * 0.6)), M=at(cx + math.cos(a) * r, cy + math.sin(a) * r, z, turn=(0, 0, a + math.pi / 2)), wonk=0.02)


def turf(P, x, y, w, d, h, color=GRASS, n=36):
    """A grassy mound."""
    P.add(P.hull_bm((w / 2, d / 2, h), n, 0.07, flat=0.0, merge=0.12), lambda m, q: (shade(color, 0.1 * q.z - 0.05), 0.95) if q.z > -0.5 else None, M=at(x, y, 0), vary=0.08)


def flowers(P, x, y, z, w, n=6):
    """A box of flowers under a window."""
    P.box((w, 0.2, 0.16), WOOD, M=at(x, y, z))
    for i in range(n if not kit.FAR else 2):
        px = x - w / 2 + w * (i + 0.5) / n
        P.add(P.hull_bm((0.09, 0.08, 0.07), 8, 0.1), "#6c9a4a", M=at(px, y, z + 0.18), bend=0.3)
        P.add(P.hull_bm((0.05,) * 3, 7, 0.08), P.r.choice(("#f2a7c0", "#f6d048", "#ef6a5a", "#fbf6ea")), M=at(px + P.u(-0.04, 0.04), y - 0.05, z + 0.26), bend=0.5)


def fan(P, n, r, color, w=0.5, t=0.05, twist=0.25, hub=0.12):
    """Blades round the Y axis, for windmills and turbines."""
    for i in range(n):
        with P.moved(turn=(0, TAU * i / n, 0)):
            with P.moved(turn=(0, 0, twist)):
                P.box((w, t, r - hub), color, M=at(0, 0, hub))


def register(group_tags):
    from kit import Piece
    pieces = []

    def piece(name, tags="", **more):
        def keep(make):
            pieces.append((Piece(name, f"{group_tags} {tags}", **{"far": True, "leaves": "green", "leafy": True, "wind": 0.1, **more}), make))
            return make
        return keep
    return pieces, piece
