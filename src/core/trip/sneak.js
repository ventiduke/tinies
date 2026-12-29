// Being quiet, and what it is good for. Foes notice whoever comes close. Sneaking, they notice much later: later still from
// behind, through tall grass, and not at all past something solid. A nest sleeps until somebody notices the player, and
// from a sleeping nest something can be taken without a fight. Numbers: `sneak` in data/trip.json.
//
// On the player: `sneak` is true while it goes quietly. On a nest: `roused` is how many seconds it still stays awake.

import { inSight } from './drone.js';

const d2 = (a, b) => Math.hypot(a[0] - b[0], a[2] - b[2]);

export function createSneak(sim, mode) {
  const S = sim.db.trip.sneak, F = mode.field, p = sim.player;
  const Q = { hidden: 0, since: 0, unseen: true, watchers: 0 };
  const loud = () => F.sinceAttack < S.loud;
  /** Is the player going quietly right now? Friends do as the player does. */
  Q.quiet = () => Q.hidden > 0 || (!!p.sneak && !loud());

  /** How far a foe sees somebody, as a share of how far it sees otherwise. */
  Q.share = (f, pos) => {
    if (Q.hidden > 0) return S.hidden; if (!Q.quiet()) return 1;
    let k = S.sees; const a = Math.atan2(pos[0] - f.pos[0], pos[2] - f.pos[2]) - f.yaw; if (Math.cos(a) < S.behindFrom) k *= S.behind;
    if (S.cover.includes(sim.terrainAt(pos)?.id)) k *= S.grass; return k;
  };
  /** What the field asks before a foe turns on somebody: does it notice them? Whoever is after them already does, unless they are hidden. */
  F.notice = (f, o) => {
    if (o.bait || !Q.quiet() || ((f.hunt || f.def.big) && !(Q.hidden > 0))) return true;
    const d = d2(o.pos, f.pos); if (!o.player) return d < S.friends; // the player leads: friends only give themselves away right beside a foe
    if (d > f.def.sees * Q.share(f, o.pos)) return false;
    return Q.hidden > 0 || d < 3 || inSight(sim.solids, [f.pos[0], f.size * 0.8, f.pos[2]], [o.pos[0], 0.9, o.pos[2]], sim.ground);
  };
  F.quietTrail = S.trail;
  /** Friends leave those alone who have not noticed anybody. */
  F.spares = (f) => F.mark !== f && (Q.hidden > 0 || (Q.quiet() && !f.hunt));

  /** One that sleeps, holds something, and was not robbed yet. */
  Q.sleeping = (s) => !s.nest.dead && !(s.nest.roused > 0) && mode.wilds.awake(s);
  Q.worth = (s) => !s.robbed && (s.captive?.captive === 'held' || s.hearts > 0);
  /** Which nest is close enough to take something from it. */
  Q.within = () => mode.sites.find((s) => Q.sleeping(s) && Q.worth(s) && Q.quiet() && d2(s.nest.pos, p.pos) - s.nest.radius < S.reach) || null;
  const rouse = (s) => { s.nest.roused = S.rouse; for (const f of F.foes) if (!f.dead && !f.def.still && !f.def.big && d2(f.pos, s.nest.pos) < S.wakes) { f.hunt = true; f.weary = 0; f.think = 0; } };
  /** Take one thing: whoever it holds, or else a heartstone. A moment later it stirs. */
  Q.take = (s, by = null) => {
    if (!s) return null; const at = s.nest.pos.slice();
    if (by) { // somebody else took it, and nobody noticed: first the stones, then it leads out whoever is held
      mode.kit.link?.act('steal', mode.kit.link.siteOf(s.captive, s), true); if (s.hearts > 0) { s.hearts -= 1; s.touched = true; return 'heartstone'; }
      if (s.captive?.captive !== 'held') return null; s.captive.captive = 'free'; s.touched = true; F.say('freed', { species: s.captive.speciesId, name: s.captive.card.name, pos: s.captive.pos.slice() }); return 'creature';
    }
    mode.kit.link?.act('steal', mode.kit.link.siteOf(s.captive, s), false); s.robbed = s.touched = true; let got; if (s.captive?.captive === 'held') { s.captive.captive = 'free'; got = 'creature'; } else { s.hearts -= 1; got = 'heartstone'; }
    F.say('stolen', { pos: at, got, name: s.captive?.card.name, species: got === 'creature' ? s.captive.speciesId : null }); F.after(S.stirs, () => { if (!s.nest.dead && !mode.kit.link) { s.stirred = true; rouse(s); F.say('stirred', { pos: at }); } }); return got;
  };

  Q.toggle = (on = !p.sneak) => { p.sneak = on; F.say(on ? 'sneaks' : 'walks', { pos: p.pos.slice() }); return true; };
  Q.hide = (seconds) => { Q.hidden = seconds; Q.since = 0; for (const f of F.foes) if (!f.def.big && d2(f.pos, p.pos) > 1.5) { f.target = null; f.think = 0.2; } };
  Q.reveal = () => { if (Q.hidden > 0 && Q.since > 0.6) { // what was already flying does not count
     Q.hidden = 0; F.say('revealed', { pos: p.pos.slice() }); } };
  Q.step = (dt) => {
    Q.since += dt;
    if (Q.hidden > 0 && (Q.hidden -= dt) <= 0) { Q.hidden = 0; F.say('revealed', { pos: p.pos.slice() }); }
    Q.watchers = 0; for (const f of F.foes) if (!f.dead && !f.far && f.hunt && !f.turned && f.target && d2(f.pos, p.pos) < 30) Q.watchers += 1; Q.unseen = !Q.watchers && !mode.big();
    if (!mode.kit.link) for (const s of mode.sites) { // with several players the shared world does this
      const n = s.nest; mode.kit.shared?.stand(n.pos); if (n.dead || d2(n.pos, p.pos) > 45) continue; n.roused = Math.max(0, (n.roused || 0) - dt);
      const near = F.foes.some((f) => f.hunt && f !== n && !f.dead && !f.raider && d2(f.pos, n.pos) < S.wakes); if (near || n.hunt || (d2(n.pos, p.pos) < n.def.sees * Q.share({ pos: n.pos, yaw: Math.atan2(p.pos[0] - n.pos[0], p.pos[2] - n.pos[2]) }, p.pos) * (Q.quiet() ? S.nest : 1))) { n.roused = S.rouse; n.hunt = false; }
      if (s.robbed && s.stirred && !(n.roused > 0)) s.robbed = s.stirred = false; // it sleeps again, and can be robbed again
      if (s.touched && s.hearts <= 0 && s.captive?.captive !== 'held') { n.dead = true; mode.goal.done += 1; F.say('emptied', { pos: n.pos.slice(), size: n.size }); } // nothing left in it: it goes out, and nobody hears it
    }
  };
  return Q;
}
