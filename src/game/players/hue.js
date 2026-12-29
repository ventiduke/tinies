// Finds the two highlights of a robot by their hue, and gives them another colour. Sums only, so it can be tested.
// Light goes from 0 to 1 as it is, not as a screen writes it.

/** '#f5418f' as light. */
export const light = (code) => [1, 3, 5].map((i) => { const c = parseInt(code.slice(i, i + 2), 16) / 255; return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; });

/** Which highlight a colour is: 1 the main one (drawn in pink), 2 the second (drawn in purple), 0 neither: cloth, iron, brass, cream. */
export function highlight(r, g, b) {
  const most = Math.max(r, g, b), least = Math.min(r, g, b);
  if (most < 0.004 || (most - least) / most < 0.55 || g > least + (most - least) * 0.12) return 0; // grey, or anything from yellow to blue
  const blue = (b - g) / (r - g + b - g); return blue < 0.42 ? 1 : blue > 0.6 ? 2 : 0;
}

/** A shade of `from`, lighter, darker or in a shadow, as the same shade of `to`. */
export function shift([r, g, b], from, to) {
  const ff = from[0] ** 2 + from[1] ** 2 + from[2] ** 2, f1 = from[0] + from[1] + from[2], cf = r * from[0] + g * from[1] + b * from[2], c1 = r + g + b;
  const white = Math.max(0, (ff * c1 - f1 * cf) / (ff * 3 - f1 * f1)), k = Math.max(0, (cf - white * f1) / ff); // how much of the colour, and how much white, it was mixed from
  return to.map((x) => Math.min(1, x * k + white));
}
