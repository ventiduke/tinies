// The others of a party, drawn: their robot in their colours, the staff in its hand, and what both are doing. Where they are
// comes from src/core/party/guest.js. Their friends are drawn like any creature (render.js).

import { createTraveller, needs } from '../players/index.js';
import { createStaff } from '../modes/staff.js';
import { gustOf, hoodOf } from '../modes/turnPose.js';

/** @param tools { D, floor, afloat(x, z, h), bursts } */
export function createMatesView(scene, db, { D, floor, afloat, bursts }) {
  const shown = new Map(), same = (a, b) => a.body === b.body && a.main === b.main && a.second === b.second;
  function body(m) { const traveller = createTraveller(m.look), staff = createStaff(traveller, false); if (needs(traveller.look.body)) traveller.wear(m.look); scene.add(traveller.view); return { traveller, staff, look: m.look }; }
  const drop = (id) => { const v = shown.get(id); shown.delete(id); if (v) { v.traveller.view.removeFromParent(); v.staff.hold(null); } };
  return {
    /** For checks: who is drawn now. */
    get list() { return [...shown.keys()]; },
    sync(sim, time, dt) {
      const all = sim.mode?.party?.mates; if (!all?.size) { for (const id of [...shown.keys()]) drop(id); return; }
      for (const id of [...shown.keys()]) if (!all.has(id)) { const v = shown.get(id).traveller.view; if (v.visible) bursts.twinkle([v.position.x, 0, v.position.z], '#fff0c0'); drop(id); }
      for (const m of all.values()) {
        let v = shown.get(m.id); if (!v) shown.set(m.id, v = body(m)); else if (!same(v.look, m.look)) { v.look = m.look; v.traveller.wear(m.look); }
        const { traveller, staff } = v, s = m.s, view = traveller.view, [x, y, z] = m.pos; view.visible = !!s && m.active; if (!view.visible) { staff.hold(null); continue; }
        view.position.set(x, afloat(x, z, 0.75) + y, z); view.rotation.y = m.yaw; const item = db.modes.item[m.staff] ? m.staff : null, turning = m.turning, busy = turning || m.twirl || m.since < 0.3;
        traveller.pose({ time: time + m.n * 1.7, dt, vel: m.vel, up: s.g ? 0 : y, yaw: m.yaw, charge: null, hurt: m.hurt, dash: m.dash ? { k: Math.min(1, m.dash.t / m.dash.total), back: m.dash.keep } : null, glide: !!s.gl, sneak: !!s.sn, hood: hoodOf(turning, !!s.co), gust: gustOf(turning), load: 0, upset: 0 });
        staff.hold(item); if (item) { staff.pose({ twirl: m.twirl || null, since: m.since, kind: db.modes.item[item].kind, time, glide: !!s.gl, ...(turning ? { turning, type: s.ty } : s.po || null) }); staff.draw(D, m.twirl ? '#ffffff' : db.modes.item[item].color, dt, !!busy); }
        floor.mark('ring', x, z, 0.72, m.color, { strength: 0.85 });
      }
    },
  };
}
