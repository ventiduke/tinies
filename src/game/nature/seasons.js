// Colours for leaves, petals and land. A piece says what kind of leaves it has (`leaves` in the list),
// and the season says which colours that kind may take.

export const SEASONS = {
  spring: {
    green: ['#8dbb55', '#7cae4f', '#9cc461', '#86b45c'], light: ['#a9cc62', '#b8d56e', '#9ac45c'], needle: ['#5c8f50', '#528549', '#689a57'],
    blossom: ['#f6b3cf', '#f9c7dc', '#ef9fc2', '#fbdbe6'], autumn: ['#9cc05a', '#b5c95e', '#8bb553'], dry: ['#a8b45c', '#98a852'], grass: ['#94bf55', '#86b34e', '#a5c963'],
    violet: ['#8d7ccf', '#a08ad8'], glow: ['#6a7fe0', '#b45ad0', '#4fa8c8'],
  },
  summer: {
    green: ['#6c9a4a', '#5f8f4d', '#7ba552', '#578546'], light: ['#8fb452', '#9db457', '#84ab4e'], needle: ['#4f8248', '#47784a', '#5a8c4c'],
    blossom: ['#7ba552', '#8db45a', '#6c9a4a'], autumn: ['#7ba552', '#6c9a4a', '#8aa84c'], dry: ['#93a04e', '#a3a552'], grass: ['#86ad50', '#79a24b', '#98b957', '#6d9848'],
    violet: ['#7a68b8', '#6a5aa8'], glow: ['#5a6fd0', '#b45ad0', '#3f98b8'],
  },
  autumn: {
    green: ['#d08a34', '#c9702c', '#dfa640', '#b3853a'], light: ['#e8c14a', '#f0cf5c', '#dcae3c'], needle: ['#55804a', '#4c7548'],
    blossom: ['#d9682f', '#c4502c', '#e58a3c'], autumn: ['#d9472b', '#e0682a', '#c43a2e', '#ee9a35'], dry: ['#c0a250', '#b08c42'], grass: ['#b5ad55', '#a39c4b', '#c6b862'],
    violet: ['#9a5f9e', '#84528e'], glow: ['#5a6fd0', '#b45ad0'],
  },
  winter: {
    green: ['#8a9a6e', '#7c8c66', '#9aa57a'], light: ['#a9ad84', '#9aa078'], needle: ['#4a7a58', '#416f54', '#55845f'],
    blossom: ['#b9a7a0', '#a99690'], autumn: ['#a0714a', '#8f6644'], dry: ['#a89c70', '#988c64'], grass: ['#a8ab84', '#989c78', '#b8b792'],
    violet: ['#7a74a8', '#6c6698'], glow: ['#5a8fd8', '#7f7fe0'],
  },
};

/** A colour for one copy. `k` is any number from 0 to 1, so a place can stay the same every time. */
export function leafColor(kind, season, k) { const list = SEASONS[season]?.[kind]; return list ? list[Math.floor(k * list.length) % list.length] : undefined; }
