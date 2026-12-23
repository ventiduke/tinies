// Repeatable numbers, so scenery always looks the same. No Three.js here, so tests can use it.

/** The same "random" number for the same place every time, 0 to 1. */
export const speck = (a, b = 0, c = 0) => { const s = Math.sin(a * 127.1 + b * 311.7 + c * 74.7) * 43758.5453; return s - Math.floor(s); };

/** A repeatable stream of numbers from 0 to 1. */
export function seeded(seed) {
  let s = seed;
  const next = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  next.range = (a, b) => a + next() * (b - a);
  next.pick = (list) => list[Math.floor(next() * list.length)];
  return next;
}
