// Switches in the address for taking the same picture twice. They change nothing in the rules.
//
//   ?hud=0         hide everything drawn over the game
//   ?freeze=300    play 300 steps of the simulation, then hold still
//   ?cam=top       a fixed camera: hero (the player's own), top, side or close
//   ?look=emberMite   which species `close` looks at (the nearest one; any species if left out)

const OFFSETS = { top: [0, 26, 0.01], side: [16, 5, 0], close: [1.3, 1.1, 2.2] };

export function readTestView(params) {
  const steps = params.has('freeze') ? Number(params.get('freeze')) : NaN;
  return {
    hud: params.get('hud') !== '0',
    freeze: Number.isFinite(steps) ? Math.max(0, Math.min(36000, Math.floor(steps))) : null,
    cam: Object.hasOwn(OFFSETS, params.get('cam') ?? '') ? params.get('cam') : null,
    look: params.get('look'),
  };
}

/** Where a fixed camera stands and what it looks at, or null for the player's own camera. */
export function fixedCamera(test, sim) {
  if (!test.cam) return null;
  const p = sim.player.pos, off = OFFSETS[test.cam];
  if (test.cam !== 'close') return { from: [p[0] + off[0], p[1] + off[1], p[2] + off[2]], to: [p[0], p[1] + 0.8, p[2]] };
  const away = (a) => Math.hypot(a.pos[0] - p[0], a.pos[2] - p[2]);
  const subject = sim.agents.filter((a) => a.state === 'active' && (!test.look || a.speciesId === test.look)).sort((a, b) => away(a) - away(b))[0];
  if (!subject) return null;
  // In front of the creature and a little to one side, whichever way it faces.
  const s = Math.sin(subject.yaw), c = Math.cos(subject.yaw), k = Math.max(0.8, subject.radius * 2);
  const at = [subject.pos[0], subject.pos[1] + subject.radius * 0.5, subject.pos[2]];
  return { from: [at[0] + (off[0] * c + off[2] * s) * k, at[1] + off[1] * k, at[2] + (off[2] * c - off[0] * s) * k], to: at };
}
