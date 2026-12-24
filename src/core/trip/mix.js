/** One number out of a few whole ones, well mixed. */
export function mix(...parts) {
  let h = 0x9e3779b9;
  for (const p of parts) { h = Math.imul(h ^ (p | 0), 0x85ebca6b); h ^= h >>> 13; h = Math.imul(h, 0xc2b2ae35); h ^= h >>> 16; }
  return h >>> 0;
}
