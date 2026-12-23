// Keeps the game smooth on slower computers. When frames keep coming late the picture gets a little
// simpler, one step at a time. If even the last step does not help, everything goes back to full,
// because then the drawing is not what holds the frames back (a 30 Hz screen, or a laptop saving its battery).

export const STEPS = [
  { pixels: 2, shadowEvery: 1 },
  { pixels: 1, shadowEvery: 2 },
  { pixels: 0.8, shadowEvery: 2 },
  { pixels: 0.65, shadowEvery: 3 },
];
const LATE = 1 / 48, WINDOW = 90, SETTLE = 20; // seconds a frame may take, frames per measurement, frames ignored after a change

/** Feed it the time of every frame. `apply(step)` is called when the step changes. */
export function createQuality(apply) {
  let level = 0, wait = SETTLE * 4, first = null, done = false;
  const times = [];
  const go = (n) => { level = n; wait = SETTLE; times.length = 0; apply(STEPS[level]); };
  return {
    get level() { return level; },
    frame(seconds) {
      if (done || seconds > 0.25) return; // a tab left in the background says nothing
      if (wait > 0) { wait -= 1; return; }
      times.push(seconds);
      if (times.length < WINDOW) return;
      const middle = times.sort((a, b) => a - b)[WINDOW >> 1];
      times.length = 0;
      if (middle <= LATE) return;
      first ??= middle;
      if (level < STEPS.length - 1) go(level + 1);
      else { done = true; if (middle > first * 0.9) go(0); }
    },
  };
}
