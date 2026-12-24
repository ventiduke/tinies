// How each kind of country looks: its ground, its rock, its trees, and what grows below them. The colours and
// the plants come from the example places of the nature library (nature/recipes.js). Which country a point lies in,
// and how far one reaches into the next, comes from core/trip/regions.js.

import * as THREE from 'three';
import { GOLD, DEEP, MUD, ASH, SLATE, TINT } from './pieces.js';

/**
 * ground: the colour of the land, a second in wide patches, a third in small ones. rock: rock, dark layers, pale layers.
 * trail: roads and paths. grass: tints for the short grass, `tufts` how much of it grows in a square. season: for the leaves.
 * trees, bushes: which pieces, twelve and three to pick from. stain: what grey rocks are coloured with.
 * low: small plants of the library: { ids, n: in one square, size, clump: 0 even to 1 in patches, from, to: metres from the sea, wet: by the water }.
 * own: how much of its colour the land keeps at night, when grass turns blue.
 */
export const COUNTRY = {
  meadow: { ground: ['#93b458', '#a8c262', '#7fa34c'], rock: ['#8d8a82', '#75726f', '#a39d8f'], trail: '#c4a673', grass: ['#86ad50', '#98b957', '#79a24b', '#a5bf5e'], tufts: 1, season: 'summer', own: 0,
    trees: ['oak1', 'oak3', 'birch1', 'oak1', 'poplar1', 'oak2', 'blossom1', 'oak3', 'birch2', 'oak1', 'blossom2', 'poplar1'], bushes: ['bush1', 'bush2', 'berrybush1'],
    low: [{ ids: ['tallgrass1', 'feathergrass1'], n: 110, size: [0.7, 1.15], clump: 0.9 }, { ids: ['daisy1', 'poppy1', 'lavender1', 'flowerpatch1'], n: 250, size: [1, 1.5], clump: 0.86 }, { ids: ['clover1', 'stones1'], n: 18, size: [0.8, 1.4], clump: 0.3 }] },
  forest: { ground: ['#789c4a', '#8ba753', '#668945'], rock: ['#85877c', '#6c6f68', '#9a9a88'], trail: '#ad9264', grass: ['#79a24b', '#6d9848', '#86a551', '#628c42'], tufts: 0.7, season: 'summer', own: 0,
    trees: ['beech1', 'beech2', 'beech1', 'beech3', 'oak2', 'beech2', 'beech1', 'birch2', 'beech3', 'oak1', 'beech1', 'beech2', 'oldoak1'], bushes: ['bush1', 'sapling1', 'bush1'],
    low: [{ ids: ['fern1', 'fern2', 'fern1'], n: 210, size: [0.8, 1.6], clump: 0.35 }, { ids: ['bluebell1', 'foxglove1'], n: 130, size: [0.9, 1.4], clump: 0.88 }, { ids: ['clover1', 'moss1', 'stones1', 'sapling1', 'leafpile1'], n: 60, size: [0.8, 1.5], clump: 0.1 }, { ids: ['mushroom2', 'log2', 'stump1', 'mushroom1'], n: 14, size: [0.9, 1.4], clump: 0 }] },
  autumn: { ground: ['#b8a65a', '#c69a52', '#9f9a52'], rock: ['#8f8577', '#75695f', '#a89a84'], trail: '#c9a06a', grass: ['#b5ad55', '#a39c4b', '#c6b862', '#c09a48'], tufts: 0.75, season: 'autumn', own: 0.35,
    trees: ['maple1', 'maple2', 'birch1', 'maple2', 'maple1', 'oak1', 'maple2', 'birch2', 'maple1', 'maple2', 'pine1', 'maple1', 'oldoak1'], bushes: ['bush2', 'bush1', 'bush2'],
    low: [{ ids: ['leafpile1'], n: 84, size: [0.8, 1.7], clump: 0.55 }, { ids: ['drygrass1'], n: 80, size: [0.8, 1.3], clump: 0.7 }, { ids: ['mushroom2', 'mushroom1', 'stump2', 'log2', 'stones1'], n: 16, size: [0.8, 1.2], clump: 0 }] },
  pine: { ground: ['#6b8d50', '#7d9955', '#5c7c4a'], rock: ['#858a88', '#6b7072', '#9ba09a'], trail: '#a58a5f', grass: ['#668f49', '#5b8444', '#769b50', '#6f8c4a'], tufts: 0.6, season: 'summer', own: 0,
    trees: ['pine1', 'pine2', 'tallpine1', 'pine2', 'pine1', 'tallpine2', 'pine3', 'pine2', 'tallpine1', 'pine1', 'birch1', 'pine2'], bushes: ['sapling2', 'bush1', 'pine3'],
    low: [{ ids: ['fern1', 'sprig1', 'fern1'], n: 80, size: [0.8, 1.3], clump: 0.7 }, { ids: ['stones1', 'moss1', 'mushroom2'], n: 24, size: [0.8, 1.4], clump: 0.2 }, { ids: ['log2', 'stump1', 'sapling2'], n: 9, size: [0.8, 1.2], clump: 0 }] },
  snow: { ground: ['#f3f8fe', '#ffffff', '#e2ebf6'], rock: ['#8f97a3', '#747c8a', '#aab2bd'], trail: '#b4bccb', grass: ['#c9d6d8', '#b9c9c8', '#dbe5e8', '#c2d0cc'], tufts: 0.05, season: 'summer', own: 1,
    trees: ['pine1', 'pine2', 'pine3', 'pine2', 'pine1', 'tallpine2', 'dead1', 'pine3', 'pine2', 'pine1', 'pine1', 'pine2'], bushes: ['pine3', 'bush1', 'pine3'],
    low: [{ ids: ['frostgrass1'], n: 130, size: [0.8, 1.5], clump: 0.85 }, { ids: ['snowdrift1', 'snowdrift2'], n: 22, size: [0.8, 1.7], clump: 0.1 }, { ids: ['frostflower1'], n: 14, size: [1, 1.5], clump: 0.9 }, { ids: ['icespikes2', 'stones1'], n: 7, size: [0.8, 1.2], clump: 0 }] },
  coast: { ground: ['#efdcab', '#f5e6bd', '#e3cd98'], rock: ['#a99f8c', '#8b8274', '#c0b598'], trail: '#c7ae7c', grass: ['#b4bb68', '#a3b05c', '#c3c67a', '#9aac56'], tufts: 0.6, season: 'summer', own: 0.8, inland: '#a9b866',
    trees: ['palm1', 'palm2', 'palm1', 'palm1', 'palm2', 'palm1', 'palm2', 'palm1', 'palm1', 'palm2', 'palm1', 'palm2'], bushes: ['agave1', 'bush2', 'bush1'],
    low: [{ ids: ['drygrass1', 'feathergrass1'], n: 120, size: [0.8, 1.4], clump: 0.85, from: 26 }, { ids: ['shells1', 'pebbles1'], n: 34, size: [0.9, 1.6], clump: 0.3, to: 46 }, { ids: ['driftwood1', 'dune2', 'stones1'], n: 9, size: [0.8, 1.3], clump: 0, from: 4 }, { ids: ['poppy1', 'lavender1'], n: 80, size: [0.9, 1.3], clump: 0.95, from: 70 }] },
  desert: { ground: ['#e8b981', '#f0ca95', '#d9a870'], rock: ['#b9794f', '#9c5f40', '#d59d6c'], trail: '#ecd3a4', grass: ['#c9b06a', '#b89d58', '#d6bf7c', '#c4a35c'], tufts: 0.08, season: null, own: 0.85, stain: '#d08a5a',
    trees: ['cactus1', 'acacia1', 'cactus1', 'cactus1', 'acacia1', 'cactus1', 'dead1', 'cactus1', 'acacia1', 'cactus1', 'cactus1', 'acacia1'], bushes: ['agave1', 'cactus2', 'agave1'],
    low: [{ ids: ['drygrass1'], n: 120, size: [0.8, 1.4], clump: 0.88 }, { ids: ['cactus2', 'agave1'], n: 16, size: [0.7, 1.2], clump: 0.3 }, { ids: ['stones1', 'pebbles1', 'tumbleweed1'], n: 20, size: [0.9, 1.6], clump: 0.2 }] },
  marsh: { ground: ['#6c8a62', '#7c8a5a', '#567466'], rock: ['#7c8074', '#646a60', '#8f9382'], trail: '#94815a', grass: ['#7c944f', '#6b8648', '#8c9c56', '#5f7c46'], tufts: 0.75, season: 'summer', own: 0.15,
    trees: ['willow1', 'willow2', 'dead1', 'willow1', 'twisted1', 'willow2', 'willow1', 'dead2', 'willow2', 'willow1', 'twisted1', 'oak3'], bushes: ['bush2', 'bigleaf1', 'bush1'],
    low: [{ ids: ['cattail1', 'reeds1'], n: 260, size: [0.8, 1.3], clump: 0.2, wet: true }, { ids: ['fern2', 'bigleaf1', 'tallgrass1'], n: 70, size: [0.7, 1.2], clump: 0.6 }, { ids: ['glowshroom1', 'moss1', 'mushroom1'], n: 20, size: [0.8, 1.4], clump: 0.4 }] },
  ash: { ground: ['#88828b', '#99919a', '#716b78'], rock: ['#5d5861', '#4a4650', '#746d74'], trail: '#978d83', grass: ['#8a8276', '#777068', '#9a9184', '#827a70'], tufts: 0.05, season: null, own: 0.9, stain: '#8a8088',
    trees: ['burnt1', 'burnt1', 'dead1', 'burnt2', 'burnt1', 'dead2', 'burnt1', 'dead1', 'burnt2', 'burnt1', 'dead1', 'burnt1'], bushes: ['burnt2', 'agave1', 'stump1'],
    low: [{ ids: ['frostgrass1'], n: 60, size: [0.8, 1.3], clump: 0.9 }, { ids: ['moonrock2', 'stones1', 'pebbles1'], n: 34, size: [0.6, 1.3], clump: 0.2 }, { ids: ['crystal2', 'crystal1', 'burnt2'], n: 5, size: [0.6, 1], clump: 0 }] },
  city: { ground: ['#8f9f78', '#a6a893', '#7d9466'], rock: ['#9a978c', '#7f7d76', '#b4b0a2'], trail: '#aaa596', grass: ['#7f9e4c', '#8fae55', '#739447', '#a0b35a'], tufts: 0.55, season: 'summer', own: 0.2,
    trees: ['birch1', 'oak3', 'birch2', 'oak1', 'poplar1', 'birch1', 'oak3', 'blossom2', 'birch2', 'oak1', 'poplar1', 'oak2'], bushes: ['bush1', 'bush2', 'berrybush1'],
    low: [{ ids: ['tallgrass1', 'feathergrass1'], n: 90, size: [0.7, 1.1], clump: 0.7 }, { ids: ['poppy1', 'daisy1', 'flowerpatch1'], n: 110, size: [0.9, 1.4], clump: 0.88 }, { ids: ['stones1', 'moss1', 'fern1'], n: 44, size: [0.8, 1.5], clump: 0.1 }] },
};
/** The ground inside each of the five lands. They look the same in every country, or nobody could tell them apart. */
export const LANDS = { sunlitClearing: GOLD, tallGrass: DEEP, marsh: MUD, ashField: ASH, shadedRocks: SLATE };
/** What the ground of a town is made of. */
const FLOORS = { dirt: '#c2a474', sand: '#dcc792', trodden: '#a78d63', mud: '#8c7d58', stone: '#a3a293', grass: null, ash: '#6a6468', dark: '#66705c' };

const linear = (hex) => { const c = new THREE.Color(hex); return [c.r, c.g, c.b]; }, look = Object.fromEntries(Object.entries(COUNTRY).map(([id, c]) => [id, { ground: c.ground.map(linear).map((v) => (id === 'snow' ? v.map((n) => n * 1.24) : v)), rock: c.rock.map(linear), own: c.own, inland: c.inland && linear(c.inland) }])), LAND = Object.fromEntries(Object.entries(LANDS).map(([id, c]) => [id, linear(c)])), FLOOR = Object.fromEntries(Object.entries(FLOORS).map(([id, c]) => [id, c && linear(c)]));
const SNOW = linear('#f4f8fd').map((v) => v * 1.05), SAND = linear('#d2c08e'), WETSAND = linear('#b8a47a'), BED = linear('#5f8378'), DARKBED = linear('#4b4a52'), SEABED = linear('#79a08c'), LUSH = linear('#7dab52'), LITTER = { forest: linear('#7d7a44'), autumn: linear('#b5713a'), pine: linear('#7a7046') }, worn = new Map();
/** By night the land is tinted blue. What has a colour of its own gets that tint taken out again, or snow would shine like a lamp and rock turn black. */
const keeps = (tod) => { const a = linear(TINT[tod].patch), b = linear(TINT[tod].land); return a.map((v, i) => v / b[i]); }, KEEP = { day: keeps('day'), night: keeps('night') };
const soft = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); }, clamp = (x) => Math.max(0, Math.min(1, x));
/** Slow waves that never repeat in sight: about -1 to 1. Cheap, and the same on both sides of every border. */
export const waves = (x, z, k, s = 0) => 0.5 * Math.sin(x * k + 1.7 * Math.sin(z * k * 0.63 + s) + s) + 0.5 * Math.sin(z * k * 1.17 + 1.9 * Math.sin(x * k * 0.57 + s * 2.1) + s * 1.3);

/**
 * The colour of the ground at a point, into `out` (linear). By country, and by the lie of the land: layered stone where it is
 * steep, snow on what is high, sand and mud by the water. `places` are those nearby with a floor of their own: { at, r } with
 * `land` (one of the five lands), `floor` (a town) or `worn` (a colour, `k` how strong).
 */
export function groundColor(world, out, x, z, h, steep, chance, dark, places = null) {
  const q = (chance - 0.5) * 2, here = world.regions.at(x, z), list = here.list, sea = here.inland, wide = waves(x, z, 0.058, 2), small = waves(x, z, 0.21, 5); let r = 0, g = 0, b = 0, all = 0, own = 0, r0 = 0, g0 = 0, b0 = 0, r1 = 0, g1 = 0, b1 = 0, r2 = 0, g2 = 0, b2 = 0, cold = 0, ashen = 0;
  for (let k = 0; k < list.length; k++) { // one country reaches into the next in tongues, not in a straight line
    const [id, w] = list[k], c = look[id], v = list.length > 1 ? clamp(w + 0.34 * waves(x, z, 0.075, id.length * 3 + id.charCodeAt(0)) * (1 - Math.abs(w * 2 - 1)) + q * 0.05) ** 2 : 1, t = wide + q * 0.22 > 0.34 ? c.ground[1] : small + q * 0.3 > 0.52 ? c.ground[2] : c.ground[0]; if (v <= 0) continue;
    let [u, m, n] = t; if (c.inland) { const k2 = soft(40, 92, sea + 26 * wide + q * 4); u += (c.inland[0] - u) * k2; m += (c.inland[1] - m) * k2; n += (c.inland[2] - n) * k2; own += v * c.own * (1 - k2); } else own += v * c.own;
    r += u * v; g += m * v; b += n * v; all += v; const R = c.rock; r0 += R[0][0] * v; g0 += R[0][1] * v; b0 += R[0][2] * v; r1 += R[1][0] * v; g1 += R[1][1] * v; b1 += R[1][2] * v; r2 += R[2][0] * v; g2 += R[2][1] * v; b2 += R[2][2] * v; if (id === 'snow') cold = v; if (id === 'ash') ashen = v;
  }
  r /= all; g /= all; b /= all; own /= all; cold /= all; ashen /= all;
  const to = (c, k, keeps = 1) => { if (k <= 0) return; k = Math.min(1, k); r += (c[0] - r) * k; g += (c[1] - g) * k; b += (c[2] - b) * k; own += (keeps - own) * k; };
  const leafy = world.canopyAt?.(x, z) || 0; if (leafy > 0.12) { const k = soft(0.12, 0.8, leafy + small * 0.12), c = LITTER[here.top]; if (c) to(c, k * (small + q * 0.4 > 0.1 ? 0.5 : 0.24), own); r *= 1 - 0.2 * k; g *= 1 - 0.18 * k; b *= 1 - 0.12 * k; } // under thick leaves it is darker, and brown with old ones
  if (own < 0.4) to(LUSH, (1 - soft(1, 4.5, h)) * 0.35, 0);
  // Places with a floor of their own. Their edge wanders, as a meadow's does.
  if (places) for (const l of places) {
    const d = Math.hypot(x - l.at[0], z - l.at[1]); if (d > l.r + 6) continue;
    if (l.land) { const e = d + 1.7 * waves(x, z, 0.42, 3) + q * 0.7; to(LAND[l.land], Math.max(1 - soft(l.r - 1.2, l.r + 0.9, e), (1 - soft(l.r, l.r + 6.5, d)) * soft(0.05, 0.5, waves(x, z, 0.33, 9) + q * 0.3) * 0.62) * (0.93 + 0.07 * small), 1); } // it frays out into the country around it
    else { const e = d + 3.2 * wide + 2 * small, c = l.worn ? (worn.get(l.worn) || worn.set(l.worn, linear(l.worn)).get(l.worn)) : FLOOR[l.floor]; if (c) to(c, (1 - soft(l.r * 0.42, l.r * 0.86, e)) * (l.k || 0.85) * (0.8 + 0.2 * small), 0.7); }
  }
  // Steep rock lies in layers, so a wall is never one flat colour.
  const bare = soft(0.68, 0.95, steep + q * 0.05); if (bare > 0) { const layer = Math.sin(h * 1.55 + wide * 2.2 + q * 0.5), c = layer > 0.45 ? [r2, g2, b2] : layer < -0.5 ? [r1, g1, b1] : [r0, g0, b0]; to([c[0] / all, c[1] / all, c[2] / all], bare); }
  if (h > 30 && cold < 0.98) to(SNOW, soft(34, 40, h + wide * 3 + q * 0.6) * (1 - soft(0.75, 1.05, steep)));
  const flat = 1 - soft(0.7, 1, steep); if (h < 1 && sea > 30) { const shore = (1 - soft(0.2, 0.62, h + q * 0.12)) * 0.95 * flat; to(cold > 0.5 ? look.snow.rock[2] : ashen > 0.5 ? look.ash.ground[2] : own > 0.7 ? WETSAND : SAND, shore); to(ashen > 0.5 ? DARKBED : BED, 1 - soft(-0.5, 0.06, h)); } else if (h < 1) { to(WETSAND, (1 - soft(0.12, 0.6, h + q * 0.08)) * 0.75); to(SEABED, 1 - soft(-1.1, -0.1, h)); }
  const K = dark ? KEEP.night : KEEP.day, much = Math.max(0, own) * (dark ? 0.86 : 1), up = 1 + 0.24 * (1 - Math.min(1, own)); r *= up * (1 + (K[0] - 1) * much); g *= up * (1 + (K[1] - 1) * much); b *= up * (1 + (K[2] - 1) * much);
  out[0] = r; out[1] = g; out[2] = b; return out;
}

/** The country a plant at a point belongs to, by chance `k` from 0 to 1 and the share of each. */
export function countryAt(world, x, z, k) { const list = world.regions.at(x, z).list; for (const [id, w] of list) if ((k -= w) < 0) return id; return list[0][0]; }

/** What shows of a tree from far away: [how high, how wide, its colour, how low its leaves start, round or a cone]. */
export const FAR_TREE = {
  oak1: [6, 2.7, '#6c9a4a', 0.24, 1], oak2: [6.8, 3, '#5f8f4d', 0.24, 1], oak3: [4.9, 2.4, '#7ba552', 0.24, 1], birch1: [6.2, 1.7, '#8fb452', 0.26, 1], birch2: [7.4, 1.8, '#9db457', 0.26, 1], poplar1: [7.6, 0.9, '#7ba552', 0.1, 1], blossom1: [4.2, 2, '#f0a9c6', 0.3, 1], blossom2: [4, 1.7, '#f6b3cf', 0.3, 1],
  beech1: [12.1, 3.7, '#6c9a4a', 0.48, 1], beech2: [13.6, 3.9, '#5f8f4d', 0.48, 1], beech3: [10.2, 2.8, '#8fb452', 0.46, 1], oldoak1: [13.2, 5.6, '#668f48', 0.42, 1],
  maple1: [5, 2.1, '#d9592b', 0.26, 1], maple2: [5.8, 2.6, '#e08a34', 0.26, 1], pine1: [5.6, 1.8, '#4f8248', 0.1, 0], pine2: [7.6, 2, '#47784a', 0.1, 0], pine3: [3.4, 1.4, '#5a8c4c', 0.06, 0], tallpine1: [9.1, 1.9, '#47784a', 0.3, 0], tallpine2: [7.6, 2, '#4f8248', 0.3, 0],
  palm1: [5.6, 2.1, '#7ba552', 0.72, 1], palm2: [4.2, 2.1, '#7ba552', 0.66, 1], cactus1: [2.6, 0.5, '#6f9a55', 0, 1], acacia1: [4.5, 2.7, '#93a04e', 0.6, 1], willow1: [5.4, 2.3, '#8fae52', 0.14, 1], willow2: [4.4, 1.9, '#84ab4e', 0.14, 1], twisted1: [4.2, 2, '#6a5aa8', 0.4, 1],
  dead1: [5.8, 0.7, '#8b7b6b', 0, 0], dead2: [5.7, 0.8, '#7d6d60', 0, 0], burnt1: [5.5, 0.7, '#4c403c', 0, 0], burnt2: [2.5, 0.3, '#4c403c', 0, 0],
};
