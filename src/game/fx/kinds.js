// The names of everything an effect can be made of. No Three.js here, so tests can check effects without a page.

/** Flat pieces that face the camera. `puff`, `blaze` and `flame` are worked out in depth, the rest are drawn on. */
export const FLAT = { puff: 0, blaze: 1, flame: 2, lick: 3, ember: 4, flash: 5, glow: 6, drop: 7, bubble: 8, flake: 9, glint: 10, halo: 11, fleck: 12 };
/** Pieces stretched from one point to another. */
export const LINES = { spark: 20, jet: 21, beam: 22, needle: 23 };
/** Solid pieces: [shape, how many at once, casts a shadow]. */
export const SOLIDS = { shard: [160, true], rock: [220, true], spike: [80, true], ball: [160, false], stalk: [220, true], leaf: [260, false], plate: [160, false], coin: [80, true] };
/** What a solid piece is made of. */
export const STUFFS = { plain: 0, ice: 1, rock: 2, goo: 3, metal: 4, glow: 5, oil: 6, leaf: 7 };
/** Curved surfaces: the shape, and what runs over it. */
export const SHAPES = { ball: 0, tube: 1, arc: 2, disc: 3, wave: 4, wall: 5 };
export const SKINS = { energy: 0, cells: 1, fire: 2, water: 3, wind: 4, slash: 5, shaft: 6, swirl: 7, shadow: 8, ice: 9 };
/** Ribbons through a row of points. */
export const RIBBONS = { light: 0, bolt: 1, fire: 2, smoke: 3, water: 4, vine: 5, wind: 6, goo: 7 };
/** Marks on the ground made here. All kinds in effects/marks.js work too. */
export const MARKS = { rune: 0, cracks: 1, magma: 2, ripple: 3, web: 4, blot: 5, scour: 6, aim: 7, lane: 8, cone: 9, void: 10, star: 11, sun: 12, blossom: 13, track: 14, whirl: 15, char: 16 };
export const OLD_MARKS = ['ring', 'burning', 'wet', 'frozen', 'oiled', 'sticky', 'toxic', 'charged', 'glowing', 'lure', 'fear', 'mist', 'scorch', 'rime'];
/** Places where the air bends what is behind it. */
export const BENDS = { shock: 0, heat: 1, lens: 2, pull: 3 };
/** The most of each that can be drawn at once, by all effects together. */
export const CAPS = { flat: 2600, sheets: 60, ribbons: 140, points: 5200, marks: 80, bends: 16 };
