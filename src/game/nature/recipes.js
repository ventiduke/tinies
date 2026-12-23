// What the ready-made places are made of, and where every piece goes. Plain data and sums, without Three.js,
// so the tests can check it. Copy a recipe and change it to make a new place.

import { seeded, speck } from '../random.js';

/** What stands on the horizon: id, degrees round from -Z to the right, distance, size, turn. Life size at 1. */
export const HORIZONS = {
  peaks: [['ridge1', -38, 330, 1.94, 0.6], ['peak1', 4, 300, 1.86, 0], ['peak2', 34, 330, 1.94, 1], ['ridge1', 84, 340, 1.86, -1.4], ['peak3', 140, 300, 1.86, 0.4], ['ridge1', 190, 340, 1.86, 3], ['peak1', 238, 320, 1.71, 2], ['peak3', 280, 300, 1.86, 1.4], ['hills1', -12, 190, 1.1, 0], ['hills2', 52, 200, 1.1, -0.9], ['hills1', 120, 200, 1.1, -2], ['hills2', 200, 195, 1.1, 3.1], ['hills1', 262, 200, 1.1, 1.5]],
  hills: [['hills1', -26, 210, 1.5, 0.4], ['hills2', 24, 230, 1.7, -0.4], ['hills1', 78, 220, 1.6, -1.3], ['hills2', 132, 230, 1.6, -2.2], ['hills1', 186, 220, 1.6, 3.2], ['hills2', 240, 230, 1.7, 2.1], ['hills1', 292, 220, 1.6, 1.2], ['peak3', 6, 360, 1.86, 0], ['ridge1', -52, 380, 1.71, 0.9], ['peak3', 96, 370, 1.86, 0]],
  mesas: [['mesa2', -30, 220, 1.6, 0.4], ['mesa1', 12, 260, 1.9, 0], ['ridge2', 48, 320, 1.4, -0.8], ['mesa2', 104, 250, 1.5, -1.6], ['ridge2', 160, 320, 1.4, -2.8], ['mesa1', 208, 240, 1.7, 0], ['ridge2', 262, 320, 1.4, 1.6], ['mesa1', 306, 270, 1.5, 0]],
  city: [['skyline1', -14, 230, 1.5, 0.25], ['skyline1', 44, 270, 1.6, -0.8], ['hills2', 14, 200, 1.4, 0], ['hills1', 90, 220, 1.6, -1.5], ['peak3', 130, 340, 1.86, 0], ['hills2', 176, 220, 1.6, 3], ['hills1', 236, 220, 1.6, 2], ['ridge1', 292, 360, 1.86, 1.1]],
  sea: [['peak3', -58, 380, 1.24, 0], ['volcano1', 6, 380, 1.1, 0], ['hills1', 122, 230, 1.5, -2.1], ['hills2', 176, 230, 1.5, 3.1], ['hills1', 230, 230, 1.5, 2.2]],
};

/** `sky` is the sky that suits it by day. `tune` changes the sky at night. The rest are amounts from 0 to 1. */
export const WEATHERS = {
  clear: {},
  rain: { rain: 0.55, wet: 0.8, wind: 1.6, sky: 'storm', tune: { stars: 0, moon: 0, aurora: 0, cover: 1.5, far: 130 } },
  storm: { rain: 1, wet: 1, wind: 3, lightning: 1, sky: 'storm', tune: { stars: 0, moon: 0, aurora: 0, cover: 1.6, far: 110, veil: 0.7 } },
  snow: { flakes: 0.6, snow: 0.8, wind: 0.8, sky: 'snow', tune: { stars: 0.3, moon: 1, aurora: 0, cover: 1, far: 130 } },
  blizzard: { flakes: 1, gale: 1, snow: 1, mist: 0.6, wind: 3, sky: 'snow', tune: { stars: 0, moon: 0, aurora: 0, cover: 1.6, near: 10, far: 60, veil: 1.4 } },
  fog: { mist: 1, wind: 0.5, tune: { stars: 0.4, near: 8, far: 75, veil: 1.05 } },
  leaves: { leaves: 1, wind: 1.6 },
  petals: { petals: 1, wind: 1.2 },
  ash: { ash: 1, wind: 0.8, tune: { stars: 0.3, cover: 1 } },
  dust: { dust: 1, wind: 2.6, tune: { near: 16, far: 110 } },
  fireflies: { fireflies: 1, wind: 0.6 },
};

/**
 * ground: colours of the land, the second in patches. path: points of a trail. water: lake, river, sea or fall.
 * put: [id, x, z, turn, size] for what must stand at one spot.
 * layers: { ids, count, from, to, size, gap, tint, clump, cast, y }: scattered between two distances from the middle.
 * light: [x, y, z, colour, strength, reach]: one real light, such as a fire.
 * beasts: [id, x, z, reach, { wet, sleep, size, coat, high }] for who lives there and how far they walk (beasts/).
 * `gap` keeps them that far apart. `clump` from 0 to 1 gathers them in groups. The view is towards -Z.
 */
export const PLACES = {
  meadow: {
    title: 'Flower meadow',
    beasts: [['stag', -4, -9, 6], ['bunny', 2.6, 2.6, 2.4], ['bunny', 4.6, 0.4, 3, { coat: 'sand' }], ['bee', -1.6, 1.5, 3], ['bee', 5, -5, 4]],
    time: 'day', season: 'summer', horizon: 'peaks', ground: ['#86ad50', '#9cbb58', '#739a47'], path: [[3, 26], [1, 12], [-3, 0], [1, -14], [8, -30]], birds: true, butterflies: true, air: { pollen: 0.7 },
    put: [['oak2', -11, -13, 0.4, 1.15], ['boulder1', 8, -7, 1, 0.9], ['cairn1', 4.2, -4, 0, 1], ['slab1', -7.5, 2.5, 0.6, 0.8], ['bush1', 12, -14, 0, 1]],
    layers: [{ ids: ['tuft1', 'tuft2'], count: 2600, from: 2, to: 38, size: [0.8, 1.4], clump: 0.5 }, { ids: ['tallgrass1', 'feathergrass1'], count: 240, from: 6, to: 36, size: [0.7, 1.1], clump: 0.9 }, { ids: ['daisy1', 'poppy1', 'lavender1', 'flowerpatch1'], count: 560, from: 3, to: 32, size: [0.9, 1.4], clump: 0.85 }, { ids: ['oak1', 'oak3', 'birch1', 'poplar1'], count: 30, from: 26, to: 74, size: [0.9, 1.3], gap: 5, clump: 0.6, cast: true }, { ids: ['bush1', 'bush2'], count: 26, from: 16, to: 60, size: [0.7, 1.2], gap: 3, cast: true }, { ids: ['stones1'], count: 16, from: 5, to: 34, gap: 3 }],
  },
  oakForest: {
    title: 'Oak forest',
    beasts: [['bear', -4, -13, 6], ['fox', 2.4, 1.6, 4], ['mouse', -1.4, 5, 1.4], ['owl', 5, 0.5, 0, { sleep: true, high: 0.62 }]],
    time: 'day', season: 'summer', horizon: 'hills', ground: ['#6f9446', '#5f8440', '#86a04e'], path: [[-4, 24], [0, 10], [2, -2], [-2, -16], [-10, -34]], birds: true, air: { pollen: 1 },
    put: [['giant1', 10, -21, 0.3, 0.9], ['log1', -6, -3.5, 0.5, 1], ['stump2', 5, 0.5, 0, 0.9], ['boulder2', -9, -11, 0.4, 1], ['mushroom1', -4.2, -2.6, 0, 1.5], ['mushroom2', 6.6, 1.4, 0, 1.3]],
    layers: [{ ids: ['forestline1'], count: 8, from: 84, to: 104, size: [1, 1.3], gap: 40, round: true }, { ids: ['oak1', 'oak2', 'oak3', 'birch2'], count: 120, from: 9, to: 66, size: [0.95, 1.4], gap: 5, cast: true }, { ids: ['fern1', 'fern2'], count: 150, from: 4, to: 34, size: [0.8, 1.2], clump: 0.8 }, { ids: ['bush1', 'berrybush1'], count: 30, from: 8, to: 44, size: [0.7, 1], gap: 3, cast: true }, { ids: ['tuft1', 'clover1', 'sprig1'], count: 1700, from: 2.5, to: 34, size: [0.8, 1.4], clump: 0.5 }, { ids: ['bluebell1', 'foxglove1'], count: 210, from: 4, to: 30, size: [0.9, 1.3], clump: 0.95 }, { ids: ['moss1', 'stones1', 'sapling1'], count: 40, from: 5, to: 32, gap: 2 }],
  },
  pineForest: {
    title: 'Pine forest',
    beasts: [['owl', 5.4, -5, 0, { high: 0.5 }], ['otter', 0.6, -7, 3], ['wraith', -9, -12, 5]],
    turn: 62, time: 'night', season: 'summer', horizon: 'peaks', ground: ['#5f7f4a', '#6b8a4c', '#54703f'], path: [[6, 26], [3, 10], [0, -2], [-2, -11]], water: { lake: [-3, -21, 9, 4, 1.35] }, air: { fireflies: 0.6 },
    put: [['boulder4', 12, -10, 0.4, 0.9], ['boulder1', -10, -6, 1, 0.9], ['log2', 5.4, -5, 0.8, 1.1], ['slab1', -3.5, -9.5, 0.2, 0.8]],
    layers: [{ ids: ['pine1', 'pine2', 'pine3', 'pine2', 'tallpine1'], count: 330, from: 14, to: 74, size: [0.9, 1.5], gap: 2.4, clump: 0.55, cast: true }, { ids: ['forestline1'], count: 9, from: 84, to: 104, size: [1, 1.4], gap: 40, round: true }, { ids: ['sapling2', 'fern1'], count: 60, from: 7, to: 36, size: [0.8, 1.2], gap: 1.6 }, { ids: ['tuft1', 'sprig1'], count: 1500, from: 2.5, to: 32, size: [0.8, 1.3], clump: 0.6 }, { ids: ['reeds1'], count: 46, bank: true, size: [0.7, 1] }, { ids: ['stones1', 'mushroom2', 'moss1'], count: 34, from: 5, to: 32, gap: 2 }],
  },
  autumnWood: {
    title: 'Autumn wood',
    beasts: [['fox', 1, -4, 5], ['ram', -4, -14, 5], ['crow', 4, 2, 0, { high: 0.42 }]],
    time: 'sunset', season: 'autumn', horizon: 'hills', ground: ['#a89a4c', '#b98a42', '#8f8a45'], path: [[-5, 24], [-2, 10], [2, -3], [0, -18], [-7, -34]], weather: 'leaves', birds: true,
    put: [['maple2', -8, -8, 0.4, 1.25], ['log1', 6.4, -4, -0.4, 1], ['stump1', 4, 2, 0, 1.2], ['leafpile1', -5.6, -4.8, 0, 1.6], ['pumpkin1', 5.2, 1.6, 0.5, 1]],
    layers: [{ ids: ['maple1', 'maple2', 'birch1', 'oak1'], count: 110, from: 10, to: 68, size: [0.95, 1.4], gap: 4.4, cast: true }, { ids: ['pine1'], count: 12, from: 30, to: 70, size: [1, 1.3], gap: 5, cast: true }, { ids: ['leafpile1'], count: 80, from: 3, to: 34, size: [0.8, 1.6], clump: 0.6 }, { ids: ['tuft2', 'drygrass1'], count: 1100, from: 2.5, to: 34, size: [0.8, 1.3], clump: 0.6 }, { ids: ['bramble1', 'bush2', 'mushroom2'], count: 34, from: 7, to: 36, size: [0.8, 1.1], gap: 2.6, cast: true }],
  },
  blossomGarden: {
    title: 'Blossom garden', turn: 215, time: 'dawn', season: 'spring', horizon: 'peaks', ground: ['#94bd5a', '#a6c866', '#83ab50'], water: { river: [[[-40, -16], [-16, -9], [2, -11], [20, -5], [42, -12]], 4.2] }, weather: 'petals', butterflies: true,
    put: [['blossom1', -6, -3, 0.3, 1.2], ['blossom2', 7.5, -1.4, 1.2, 1.15], ['steps1', 1, 4.5, 0.12, 1.1], ['lamppost2', 3.4, 1.5, 0, 1], ['slab1', -2, -6, 0, 0.7], ['willow1', 10, -17, 0, 1.2]],
    layers: [{ ids: ['blossom1', 'blossom2'], count: 34, from: 15, to: 58, size: [1, 1.4], gap: 5, cast: true }, { ids: ['willow2', 'cypress1'], count: 16, from: 22, to: 60, size: [1, 1.3], gap: 6, cast: true }, { ids: ['tulip1', 'flowerpatch1', 'daisy1'], count: 420, from: 3, to: 28, size: [0.9, 1.3], clump: 0.9 }, { ids: ['tuft1', 'clover1'], count: 1700, from: 2, to: 32, size: [0.8, 1.2], clump: 0.4 }, { ids: ['reeds1', 'bigleaf1'], count: 34, bank: true, size: [0.6, 0.9] }, { ids: ['bush1', 'pebbles1'], count: 24, from: 8, to: 40, size: [0.6, 0.9], gap: 3 }],
  },
  snowfield: {
    title: 'Snowfield',
    beasts: [['ram', -2, -9, 5], ['ram', -4, -11, 4], ['fox', 2, -1, 5, { coat: 'snow' }], ['golem', -14, -22, 5, { coat: 'sky' }]],
    turn: 150, time: 'dawn', season: 'winter', horizon: 'peaks', snow: 0.8, ground: ['#dfe9f4', '#e9f0f8', '#d2deec'], path: null, water: { lake: [5, -18, 8, 2, 1.4], ice: 1 },
    put: [['snowman1', -4.4, -2.4, 0.5, 1], ['icespikes1', 9.5, -8.5, 0.4, 1.3], ['iceblock1', -8.5, -8.5, 0.3, 1.2], ['dead2', -12, -13, 0, 1.2], ['boulder3', 6.6, -3.5, 0.5, 0.8]],
    layers: [{ ids: ['pine1', 'pine2', 'pine3'], count: 170, from: 17, to: 74, size: [0.9, 1.5], gap: 2.6, clump: 0.7, cast: true }, { ids: ['snowdrift1', 'snowdrift2'], count: 44, from: 5, to: 48, size: [0.8, 1.6], gap: 2.5 }, { ids: ['frostgrass1'], count: 420, from: 3, to: 32, size: [0.8, 1.4], clump: 0.8 }, { ids: ['frostflower1'], count: 26, from: 4, to: 22, size: [1, 1.4], clump: 0.8 }, { ids: ['icespikes2', 'dead1', 'boulder1'], count: 24, from: 9, to: 44, size: [0.8, 1.2], gap: 4, cast: true }],
  },
  marsh: {
    title: 'Marsh',
    beasts: [['frog', 0.4, 1.4, 1.6], ['duck', -5, -8, 3, { wet: true }], ['duck', 8, -15, 3, { wet: true, coat: 'teal' }], ['newt', -1, 2.6, 1.6], ['troll', 1, -13, 4]],
    time: 'dawn', season: 'summer', horizon: 'hills', ground: ['#6d8450', '#7c8a50', '#5b7048'], water: { lakes: [[-6, -9, 7, 1, 1.3], [9, -16, 7, 3, 1.2], [-15, -27, 9, 5, 1.4], [14, 2, 4, 6, 1]] }, weather: 'fog', birds: true,
    put: [['willow1', -12.5, -1.4, 0, 1.2], ['twisted1', 2.5, -21.5, 0.5, 1.5], ['log2', 1.6, -3, 0.6, 1.2], ['lotus1', -5, -7, 0, 1.4], ['lilypad1', -8, -10, 0, 1.5], ['lilypad1', 7.5, -13, 2, 1.4], ['lotus1', 10, -15, 1, 1.3]],
    layers: [{ ids: ['reeds1', 'cattail1'], count: 230, bank: true, size: [0.8, 1.25] }, { ids: ['willow1', 'willow2', 'dead1'], count: 26, from: 18, to: 62, size: [1, 1.4], gap: 6, cast: true }, { ids: ['fern2', 'bigleaf1'], count: 70, from: 5, to: 34, size: [0.7, 1.1], gap: 1.6 }, { ids: ['tuft1', 'tallgrass1'], count: 1100, from: 2.5, to: 36, size: [0.7, 1.2], clump: 0.6 }, { ids: ['glowshroom1', 'moss1'], count: 40, from: 5, to: 30, size: [0.8, 1.3], gap: 2 }],
  },
  coast: {
    title: 'Coast',
    beasts: [['cancrab', 2, -1, 3], ['cancrab', -3, 1, 3], ['tortoise', -4, 2.5, 4], ['crow', 9, -9.4, 0, { high: 0.9 }]],
    time: 'day', season: 'summer', horizon: 'sea', ground: ['#e3cf9a', '#ead9a8', '#d6c08a'], grassFrom: 9, water: { sea: -9 }, birds: true,
    put: [['palm1', -8, -2, 0.3, 1.2], ['palm2', -10.4, 0.6, 2, 1.1], ['driftwood1', 3.4, -4.4, 0.4, 1], ['arch1', 17, -20, 0.5, 1.25], ['basalt1', -18, -14, 0, 1.4], ['basalt2', -14.6, -12, 1, 1.2], ['shells1', 0.6, -3, 0, 1.2], ['boulder3', 9, -9.4, 0.4, 0.9], ['spire2', 26, -30, 0, 1.6]],
    layers: [{ ids: ['drygrass1', 'feathergrass1'], count: 420, from: 5, to: 40, size: [0.8, 1.3], clump: 0.85, behind: -4 }, { ids: ['palm1', 'palm2'], count: 18, from: 16, to: 56, size: [1, 1.35], gap: 4, cast: true, behind: 0 }, { ids: ['pebbles1', 'shells1'], count: 34, from: 4, to: 28, gap: 2, behind: -8 }, { ids: ['dune1', 'dune2'], count: 12, from: 14, to: 46, gap: 6, behind: 2 }, { ids: ['bush2', 'agave1'], count: 30, from: 10, to: 44, size: [0.7, 1], gap: 3, cast: true, behind: 1 }],
  },
  canyon: {
    title: 'Dry canyon',
    beasts: [['scorpion', 3, 0, 3], ['sandworm', -2, -15, 0], ['strider', 9, -14, 8]],
    time: 'sunset', season: null, horizon: 'mesas', ground: ['#d8a76c', '#cc9860', '#e2b67c'], path: [[4, 26], [1, 10], [-2, -4], [2, -18], [-2, -36]], air: { dust: 0.35 }, birds: true,
    put: [['spire1', -11, -14, 0.4, 1.2], ['arch1', 9, -25, -0.3, 1.3], ['cactus1', 6.4, -5, 0.4, 1.1], ['cactus2', 4.6, -2, 0, 1], ['boulder3', -6.6, -4, 0.7, 0.9], ['tumbleweed1', 1, 0.6, 0, 1], ['spire1', 24, -34, 2, 1.7]],
    layers: [{ ids: ['cactus1', 'acacia1'], count: 30, from: 13, to: 60, size: [0.8, 1.3], gap: 5, cast: true }, { ids: ['drygrass1'], count: 460, from: 3, to: 38, size: [0.8, 1.3], clump: 0.85 }, { ids: ['cactus2', 'agave1'], count: 44, from: 6, to: 38, size: [0.7, 1.2], gap: 2.5, cast: true }, { ids: ['boulder3', 'spire1'], count: 24, from: 18, to: 64, size: [0.7, 1.4], gap: 6, cast: true }, { ids: ['stones1', 'tumbleweed1', 'crystal3'], count: 40, from: 4, to: 36, gap: 2 }], tintStone: '#c08a5e',
  },
  oldCity: {
    title: 'Old city',
    beasts: [['rustbot', 1.2, -4, 5], ['crow', -5.4, 2, 3], ['mossmech', -6, -13, 4], ['drone', 5, -6, 6]],
    time: 'day', season: 'summer', horizon: 'city', ground: ['#7c9a4e', '#8c8f72', '#6c8a46'], birds: true, butterflies: true,
    put: [['road1', 0, 9, Math.PI / 2, 1], ['road1', 0, 3, Math.PI / 2, 1], ['road2', 0, -3, Math.PI / 2, 1], ['road2', 0, -9, Math.PI / 2, 1], ['overpass1', -7, -19, 0, 1], ['overpass2', 1, -19, 0, 1], ['overpass1', -15, -19, 0, 1], ['tower1', 12, -13, -0.5, 1.15], ['car1', 4.6, -3.4, 0.9, 1], ['lamppost1', -3.6, -5, 0, 1], ['wall1', -9, -7, 0.4, 1], ['doorway1', -11.5, -2, 1, 1], ['dish1', 9, 1.6, -0.4, 1.1], ['pipe1', -7.6, 2.6, 0.5, 1], ['pylon1', 23, -30, 0.3, 1.5], ['tank1', -22, -14, 0, 1.2], ['stairs1', 7.6, -8, 2.6, 1], ['sign1', 3.4, 2.4, -0.3, 1], ['container1', 14, -4, 1.2, 1], ['pillar2', -4.8, -11, 0, 1]],
    layers: [{ ids: ['tower1', 'pillar1', 'wall1'], count: 16, from: 28, to: 62, size: [1, 1.5], gap: 9, cast: true }, { ids: ['oak1', 'birch1', 'birch2'], count: 40, from: 14, to: 62, size: [0.8, 1.2], gap: 5, cast: true }, { ids: ['rubble1', 'rubble2', 'wall2'], count: 24, from: 9, to: 40, size: [0.8, 1.2], gap: 4, cast: true }, { ids: ['tuft1', 'tallgrass1', 'clover1'], count: 1800, from: 3, to: 36, size: [0.8, 1.3], clump: 0.6, off: 2.3 }, { ids: ['bush1', 'bush2'], count: 34, from: 7, to: 44, size: [0.6, 1.1], gap: 3, cast: true, off: 3 }, { ids: ['daisy1', 'poppy1'], count: 200, from: 4, to: 28, size: [0.9, 1.3], clump: 0.9, off: 2.3 }],
  },
  moonfall: {
    title: 'Where the moon came down',
    beasts: [['jelly', -3, -4, 5], ['jelly', 7, -9, 5, { size: 1.4 }], ['crystalspider', 4, 0.6, 3]],
    turn: 98, time: 'night', season: null, horizon: 'peaks', ground: ['#5c5f66', '#6b6a68', '#4f5560'], air: { ash: 0.4 },
    put: [['crater1', 1, -10, 0, 1.1], ['moonrock1', -8, -3.6, 0.5, 0.8], ['burnt1', 9.5, -5, 0, 1.2], ['burnt2', -11, -12, 0, 1.3], ['crystal1', 6.4, -3, 0.4, 0.8], ['fallensat1', -6.2, -16, 0.6, 1.1], ['moonrock1', 15, -24, 2, 2.2]],
    layers: [{ ids: ['burnt1', 'burnt2', 'dead1'], count: 56, from: 13, to: 62, size: [0.9, 1.4], gap: 4, cast: true }, { ids: ['moonrock2'], count: 44, from: 5, to: 38, size: [0.6, 1.5], gap: 2, cast: true }, { ids: ['boulder3', 'basalt1', 'spire2'], count: 26, from: 14, to: 54, size: [0.7, 1.3], gap: 5, cast: true }, { ids: ['crystal1', 'crystal2'], count: 14, from: 10, to: 40, size: [0.6, 1.1], gap: 5 }, { ids: ['frostgrass1'], count: 420, from: 4, to: 32, size: [0.8, 1.3], clump: 0.9 }, { ids: ['stones1', 'frostflower1'], count: 60, from: 5, to: 30, gap: 1.6 }],
  },
  glowWood: {
    title: 'Glowing wood',
    beasts: [['jelly', 4, -8, 5], ['jelly', -5, -5, 4, { size: 0.7, coat: 'rose' }], ['treant', -7, -13, 4], ['frog', 1.6, 1, 2, { coat: 'sky' }]],
    time: 'night', season: 'summer', horizon: 'hills', ground: ['#4a6a56', '#54745a', '#405e54'], path: [[-3, 24], [0, 10], [-2, -2], [2, -16], [0, -32]], air: { fireflies: 1 }, water: { lake: [8, -14, 5, 3, 1.1] },
    put: [['glowcap1', -8, -9, 0, 1.3], ['glowcap2', 5.4, -5.4, 1, 0.9], ['twisted1', -4.6, -17, 0.4, 1.5], ['crystal2', 4.4, 0.6, 0, 0.7], ['log1', -5.4, -2.4, 0.5, 1], ['glowshroom1', -3.6, -1.8, 0, 1.6]],
    layers: [{ ids: ['twisted1', 'oak3'], count: 48, from: 12, to: 60, size: [1.1, 1.6], gap: 4.5, cast: true }, { ids: ['glowcap1', 'glowcap2'], count: 26, from: 11, to: 50, size: [0.7, 1.7], gap: 5, cast: true }, { ids: ['glowshroom1'], count: 80, from: 4, to: 32, size: [0.7, 1.5], clump: 0.8, gap: 0.8 }, { ids: ['fern1', 'fern2', 'bigleaf1'], count: 130, from: 4, to: 32, size: [0.8, 1.2], clump: 0.6 }, { ids: ['tuft1', 'clover1'], count: 1100, from: 2.5, to: 30, size: [0.8, 1.3], clump: 0.6 }, { ids: ['crystal1', 'crystal2', 'frostflower1'], count: 34, from: 6, to: 34, size: [0.5, 1], gap: 3 }],
  },
  village: {
    title: 'Village by the river', time: 'day', season: 'summer', horizon: 'hills', ground: ['#86ad50', '#98b958', '#769d49'], trail: '#cdae7a', path: [[2.5, 26], [0.6, 12], [-0.4, 2], [-0.6, -8], [-0.6, -18], [4, -34]], water: { river: [[[-46, -17], [-18, -14], [-0.6, -13], [14, -13.4], [44, -20]], 3.4] }, birds: true, butterflies: true,
    beasts: [['tindog', 1.4, 3, 3], ['duck', 3, -12.6, 5, { wet: true }], ['duck', 5, -13, 5, { wet: true }], ['rustbot', -1.2, -5, 4], ['ram', 12, -3, 3], ['ram', 14, -5, 3], ['bunny', -3.4, 4.6, 2], ['bee', -9, -1, 2.5], ['crow', 1.9, 3.4, 0, { high: 2.05 }]],
    put: [['bridge2', -0.6, -13.1, Math.PI / 2, 1], ['cottage1', -7.4, -7.4, 0.75, 1.1], ['cottage2', 6.8, -5.6, -0.7, 1.1], ['watermill1', 9.6, -10.4, Math.PI / 2, 1], ['cottage3', 13.4, -24, -0.5, 1.1], ['windmill1', -4.6, -27, 0.15, 1.35], ['belltower1', 3.6, -22, -0.2, 1.1], ['hut1', -15.4, -10, 0.8, 1], ['stall1', -7, 2, 0.9, 1], ['stall2', 7.6, 1.4, -0.8, 1], ['well1', 2.8, -8.6, 0.4, 1], ['signpost1', 1.9, 3.4, -0.4, 1], ['lamp1', -2.1, 1.9, 0, 1], ['lamp1', 1.5, -9.8, 2.6, 1], ['cart1', -3.6, -3.4, 0.5, 1], ['supplies1', 3.4, -4.4, -0.6, 1], ['beehives1', -9.8, -1.2, 0.8, 1], ['washline1', -20, -5, 0.3, 1], ['greenhouse1', -14.6, -1.6, 0.4, 0.9], ['bench1', -3.4, -9.4, 0.4, 1], ['fence1', 12.6, -1.4, 0.1, 1], ['fence1', 15.6, -1.6, 0.04, 1], ['fence1', 18.4, -2.5, 0.6, 1], ['haystack1', 15.4, -7, 0, 1], ['scarecrow1', -13, 3, 0.5, 1]],
    layers: [{ ids: ['tuft1', 'clover1'], count: 2100, from: 2, to: 38, size: [0.8, 1.3], clump: 0.5 }, { ids: ['daisy1', 'poppy1', 'flowerpatch1'], count: 300, from: 4, to: 32, size: [0.9, 1.3], clump: 0.9 }, { ids: ['oak1', 'oak3', 'birch1', 'poplar1'], count: 56, from: 22, to: 72, size: [0.9, 1.3], gap: 5, clump: 0.4, cast: true }, { ids: ['bush1', 'berrybush1'], count: 34, from: 8, to: 50, size: [0.6, 1], gap: 3, cast: true }, { ids: ['reeds1', 'cattail1'], count: 40, bank: true, size: [0.6, 0.9] }],
  },
  harbour: {
    title: 'Harbour', time: 'sunset', season: 'summer', horizon: 'sea', ground: ['#dcc792', '#e6d4a2', '#cdb982'], grassFrom: 7, water: { sea: -5 }, birds: true,
    beasts: [['cancrab', -2.4, 2.4, 3], ['cancrab', 3.4, 1.6, 3, { coat: 'sky' }], ['otter', 1, -7.6, 0, { high: 0.46 }], ['duck', -3, -11, 4, { wet: true }], ['crow', -7, 1.6, 3], ['tindog', -0.6, 4, 2.6], ['rustbot', 6, 3, 3]],
    put: [['dock1', 1, -5, 0, 1], ['dock1', 1, -9, 0, 1], ['dock1', 1, -13, 0, 1], ['rowboat1', 3, -9.6, 1.4, 1], ['rowboat1', -1.6, -6.4, 1.9, 1], ['sailboat1', -8.6, -19, 0.5, 1.2], ['sailboat1', 17, -34, -0.4, 1.3], ['houseboat1', 9.6, -13, 0.3, 1.1], ['stilthouse1', -8, -8.6, 0.5, 1.1], ['tower2', 14.6, -2.6, -0.5, 1.2], ['lamp1', 2.4, -2.6, 2.4, 1], ['supplies1', -1.5, -1.9, 0.4, 1], ['stall1', 7.4, 0.8, -0.6, 1], ['cabin1', -12.6, 3, 0.9, 1], ['barrels1', 4.4, -1, 0, 1], ['driftwood1', -5, -2.4, 0.3, 1], ['basalt1', 24, -12, 0, 1.6], ['spire2', -26, -22, 0, 1.8]],
    layers: [{ ids: ['drygrass1', 'feathergrass1'], count: 380, from: 6, to: 40, size: [0.8, 1.3], clump: 0.85, behind: 0 }, { ids: ['palm1', 'palm2'], count: 18, from: 14, to: 56, size: [1, 1.35], gap: 4, cast: true, behind: 2 }, { ids: ['pebbles1', 'shells1'], count: 40, from: 4, to: 28, gap: 2, behind: -4 }, { ids: ['bush2', 'agave1'], count: 24, from: 12, to: 44, size: [0.7, 1], gap: 3, cast: true, behind: 2 }],
  },
  camp: {
    title: 'Camp in the woods', light: [0, 1.3, -3.9, '#ff9a4c', 60, 17], time: 'dusk', season: 'summer', horizon: 'peaks', ground: ['#5f7f4a', '#6f8a4e', '#527040'], trail: '#a58a5f', path: [[4, 26], [2.4, 12], [1, 4], [0, -3]], air: { fireflies: 0.8 },
    beasts: [['fox', 1.7, -3.3, 0, { sleep: true }], ['tindog', -1.8, -2.4, 0, { sleep: true }], ['bear', 9, -13, 4], ['owl', -8.7, -9.4, 0, { high: 6.4 }], ['mouse', 3.6, 0.6, 1.2], ['otter', -2.4, 1.6, 2.4]],
    put: [['campfire1', 0, -4.4, 0, 1.2], ['campseat1', 0, -4.4, 1.57, 1.3], ['tent2', -4.6, -6.6, 0.8, 1.15], ['tent2', 4.8, -7, -0.7, 1.15], ['yurt1', 0.6, -11.6, 0, 1.1], ['caravan1', -7.6, -0.8, 0.7, 1], ['watchtower1', -9.4, -9.4, 0.4, 1.05], ['totem1', 8, -3.6, -0.6, 1], ['supplies1', 2.9, -8.6, 0.3, 1], ['cart1', 7, 0.8, -0.5, 1], ['lamp1', 2.5, 0.8, 2.7, 1], ['palisade1', -5.6, -14.6, 0.35, 1], ['palisade1', -2.7, -15.7, 0.35, 1], ['palisade1', 5, -15.4, -0.4, 1], ['palisade1', 7.7, -14.2, -0.45, 1], ['spikes1', 11, -9, -0.9, 1], ['washline1', -5, 2.8, 0.7, 1]],
    layers: [{ ids: ['pine1', 'pine2', 'pine3', 'tallpine1', 'oak1'], count: 230, from: 15, to: 72, size: [0.95, 1.5], gap: 3, clump: 0.4, cast: true }, { ids: ['forestline1'], count: 8, from: 84, to: 104, size: [1, 1.3], gap: 40, round: true }, { ids: ['tuft1', 'sprig1'], count: 1400, from: 3, to: 32, size: [0.8, 1.3], clump: 0.6 }, { ids: ['fern1', 'bush1', 'mushroom1'], count: 70, from: 8, to: 36, size: [0.7, 1.1], gap: 1.6 }],
  },
  giants: {
    title: 'Valley of the giants', time: 'dawn', season: 'summer', horizon: 'peaks', ground: ['#7da24c', '#8fb256', '#6d9044'], path: [[4, 26], [2, 10], [3, -2], [1, -14], [0, -30]], birds: true, butterflies: true, air: { pollen: 0.8 },
    beasts: [['guardian', 1.6, -15, 2.6, { size: 1.4 }], ['mossmech', 1, -7, 5], ['rollbot', 1.6, 2.4, 3], ['drone', -3, -6, 6], ['strider', 10, -14, 6], ['crow', 5.4, -3, 2], ['bunny', -2, 3, 2.4]],
    put: [['bighead1', -10.6, -14.5, 0.5, 2.6], ['gatering1', 8.4, -30, -0.2, 1.6], ['hand1', 13, -13, -0.7, 1.6], ['obelisk1', -20, -9, 0.3, 1.2], ['biodome1', 32, -26, 0, 1.4], ['rocket1', -34, -30, 0.2, 1.7], ['windturbine1', 24, -38, -0.3, 1.5], ['windturbine1', 36, -48, -0.3, 1.5], ['windturbine1', 12, -52, -0.3, 1.5], ['antenna1', -30, -38, 0.4, 1.4], ['generator1', 7.6, 1.6, -0.6, 0.9], ['capsule1', -7.4, 1.4, 0.6, 1], ['shrine1', 4.8, -8.4, -0.4, 1]],
    layers: [{ ids: ['tuft1', 'tuft2'], count: 2000, from: 2, to: 38, size: [0.8, 1.4], clump: 0.5 }, { ids: ['daisy1', 'bluebell1', 'lavender1'], count: 340, from: 4, to: 32, size: [0.9, 1.4], clump: 0.9 }, { ids: ['oak1', 'birch1', 'birch2'], count: 44, from: 18, to: 72, size: [0.9, 1.3], gap: 5, clump: 0.5, cast: true }, { ids: ['pillar2', 'rubble1', 'boulder2'], count: 22, from: 10, to: 50, size: [0.8, 1.2], gap: 5, cast: true }, { ids: ['bush1', 'fern1'], count: 60, from: 7, to: 44, size: [0.7, 1.1], gap: 2 }],
  },
  hollow: {
    title: 'Monster hollow', light: [-0.6, 1.4, -13, '#a27aff', 45, 13], turn: 40, time: 'night', season: 'summer', horizon: 'peaks', ground: ['#5a7059', '#66785f', '#4e6450'], trail: '#8d8a7a', path: [[4, 26], [2, 10], [0, 0], [-1, -9], [0, -17]], air: { fireflies: 0.3 },
    beasts: [['crystalspider', 4.6, -4.6, 3], ['direwolf', -2.4, -4.4, 3], ['direwolf', -4.6, -6, 3, { size: 1.1 }], ['golem', 2.2, -10.4, 2.4], ['bat', 0, -10, 6], ['bat', -4, -8, 7], ['bat', 5, -10, 7], ['wraith', -5.4, -2.4, 2.4], ['snapper', 4.4, 1.8, 0], ['slime', -2.9, 2.8, 1.6], ['slime', -3.4, 4.6, 1.6, { size: 0.6, coat: 'sky' }], ['wyvern', 9, -14, 4]],
    put: [['cavemouth1', -0.6, -17, 0, 1.5], ['ribs1', -13, -7, 0.9, 1.1], ['skull1', 10.4, -4.4, -0.7, 0.8], ['webarch1', 8.6, -9.6, -0.6, 1.3], ['eggs1', 7, -7.4, 0, 1.2], ['totem1', -5.4, -11.4, 0.3, 1.1], ['crystalcave1', -13.4, -14, 0.7, 1.4], ['slimepit1', -5, 0.6, 0, 1.1]],
    layers: [{ ids: ['twisted1', 'dead1', 'dead2', 'burnt2'], count: 90, from: 14, to: 64, size: [1, 1.7], gap: 4, cast: true }, { ids: ['pine2', 'pine3'], count: 90, from: 26, to: 74, size: [1, 1.5], gap: 3, cast: true }, { ids: ['boulder1', 'boulder3', 'spire2'], count: 36, from: 10, to: 50, size: [0.8, 1.5], gap: 4, cast: true }, { ids: ['bramble1', 'fern2'], count: 60, from: 6, to: 36, size: [0.7, 1.1], gap: 1.8 }, { ids: ['tuft1', 'clover1'], count: 1000, from: 5, to: 32, size: [0.7, 1.1], clump: 0.7 }, { ids: ['glowshroom1', 'crystal1'], count: 26, from: 6, to: 32, size: [0.7, 1.1], gap: 3 }],
  },
};

/** Which groups of files a recipe needs. */
export function groupsOf(recipe, list) {
  const group = new Map(list.map((p) => [p.id, p.group])), out = new Set(['sky', 'land']);
  for (const [id] of recipe.put || []) out.add(group.get(id)); for (const l of recipe.layers) for (const id of l.ids) out.add(group.get(id));
  return [...out];
}

/** Smooth noise from 0 to 1. */
export const soft = (x, z, s) => { const i = Math.floor(x), k = Math.floor(z), f = x - i, g = z - k, a = f * f * (3 - 2 * f), b = g * g * (3 - 2 * g), h = (p, q) => speck(p, q, s), up = h(i, k) * (1 - a) + h(i + 1, k) * a; return up * (1 - b) + (h(i, k + 1) * (1 - a) + h(i + 1, k + 1) * a) * b; };

/** Where everything in a recipe goes. No drawing, so it can be tested. `area(id)` gives a piece's half width. */
export function layOut(recipe, { seed = 1, half = () => 0.5 } = {}) {
  const rand = seeded(seed * 7919 + 13), taken = [], W = recipe.water || {}, lakes = W.lakes || (W.lake ? [W.lake] : []), river = W.river?.[0], out = new Map(), add = (id, it) => (out.get(id) || out.set(id, []).get(id)).push(it);
  const toLine = (line, x, z) => { let best = 1e9; for (let i = 0; i < line.length - 1; i++) { const [ax, az] = line[i], [bx, bz] = line[i + 1], dx = bx - ax, dz = bz - az, k = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz))); best = Math.min(best, Math.hypot(x - ax - dx * k, z - az - dz * k)); } return best; };
  const wet = (x, z, room) => lakes.some(([lx, lz, r, , s = 1]) => Math.hypot((x - lx) / s, z - lz) < r * 1.18 + room) || (river && toLine(river, x, z) < W.river[1] * 0.62 + room) || (W.sea != null && z < W.sea + 3 + room);
  const open = (x, z, room) => !wet(x, z, room) && (!recipe.path || toLine(recipe.path, x, z) > 1.1 + room * 0.8);
  for (const [id, x, z, turn = 0, size = 1] of recipe.put || []) { add(id, { at: [x, 0, z], turn, size }); taken.push([x, z, half(id) * size * 0.8]); }
  recipe.layers.forEach((L, n) => {
    const [small, big] = L.size || [0.9, 1.1];
    for (let i = 0, tries = 0; i < L.count && tries < L.count * 14; tries++) {
      const id = rand.pick(L.ids), size = rand.range(small, big); let x, z;
      if (L.bank) {
        if (lakes.length) { const [lx, lz, r, , s = 1] = rand.pick(lakes), a = rand() * 6.283, q = r * rand.range(0.93, 1.16); x = lx + Math.sin(a) * q * s; z = lz + Math.cos(a) * q; if (soft(x * 0.35, z * 0.35, 40 + n) < 0.42 || lakes.some(([ax, az, ar, , as = 1]) => Math.hypot((x - ax) / as, z - az) < ar * 0.9)) continue; } else if (river) { const k = Math.floor(rand() * (river.length - 1)), t = rand(), [a, b] = [river[k], river[k + 1]], side = (rand() < 0.5 ? -1 : 1) * W.river[1] * rand.range(0.56, 0.8), l = Math.hypot(b[0] - a[0], b[1] - a[1]); x = a[0] + (b[0] - a[0]) * t - ((b[1] - a[1]) / l) * side; z = a[1] + (b[1] - a[1]) * t + ((b[0] - a[0]) / l) * side; }
      } else {
        const a = rand() * 6.283, r = L.gap ? Math.sqrt(L.from * L.from + rand() * (L.to * L.to - L.from * L.from)) : L.from + (L.to - L.from) * rand() ** 0.8, room = L.gap ? half(id) * size : 0.1; x = Math.sin(a) * r; z = Math.cos(a) * r - 6;
        if (L.clump && soft(x * 0.13, z * 0.13, 9 + n) < 0.28 + 0.36 * L.clump) continue;
        if (L.behind != null && z < L.behind) continue; if (L.off && Math.abs(x) < L.off && z > -13 && z < 13) continue;
        if (!open(x, z, Math.min(room, 2.2))) continue;
        // Tall things leave the middle of the view free.
        if (L.gap && half(id) > 0.9 && z > -4 && Math.abs(x) < 7 + z * 0.35) continue;
        if (L.gap ? taken.some(([p, q, w]) => Math.hypot(p - x, q - z) < Math.max(w + room * 0.55, L.gap * 0.5 + w * 0.4)) : taken.some(([p, q, w]) => w > 0.5 && Math.hypot(p - x, q - z) < w * 0.75)) continue;
        if (L.gap) taken.push([x, z, Math.max(room * 0.7, L.gap * 0.5)]);
      }
      add(id, { at: [x, L.y || 0, z], turn: L.round ? Math.atan2(x, z) : rand() * 6.283, size, lean: L.gap ? 0 : rand.range(-0.08, 0.08), cast: !!L.cast }); i += 1;
    }
  });
  return out;
}

