// The world moves in steps of a sixtieth of a second, and a screen may draw more often, or at other
// moments. So what is drawn lies between the last two steps. This moves everything to that place for
// the drawing, and puts it back afterwards. The rules never see it.

const FAR = 1.6; // further than anything moves in one step: it was put somewhere else, so do not slide

export function createBetween(sim) {
  const was = new Map(); let body = null; const held = [];
  const each = (run) => {
    const F = sim.mode?.field; run(sim.player); if (sim.mode?.drone?.pos) run(sim.mode.drone);
    for (const list of [sim.agents, sim.projectiles, F?.units, F?.foes, F?.shots, sim.mode?.party ? [...sim.mode.party.mates.values()] : null]) if (list) for (const o of list) if (o.pos) run(o);
  };
  return {
    /** Before a step: remember where everything is. */
    mark() { was.clear(); each((o) => was.set(o, o.pos.slice())); body = { of: sim.player, face: sim.player.face }; },
    /** Move everything to `k` of the way (0 to 1) from the step before to the last one. */
    shift(k) {
      held.length = 0; if (k >= 1 || !was.size) return;
      each((o) => {
        const a = was.get(o), b = o.pos; if (!a || Math.abs(a[0] - b[0]) + Math.abs(a[2] - b[2]) + Math.abs(a[1] - b[1]) > FAR) return;
        held.push(o, b); o.pos = [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];
      });
      const p = sim.player; if (body?.of === p && p.face != null && body.face != null) { held.push(p, null, p.face); p.face = body.face + Math.atan2(Math.sin(p.face - body.face), Math.cos(p.face - body.face)) * k; }
    },
    back() { for (let i = 0; i < held.length;) { const o = held[i], pos = held[i + 1]; if (pos) { o.pos = pos; i += 2; } else { o.face = held[i + 2]; i += 3; } } held.length = 0; },
  };
}
