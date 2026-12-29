// Spirit: what combat mode is paid with. It fills while the player fights the plain way (harm, healing, what the staff
// and the friend can do on command) and is counted in seconds of steady striking, so a quick staff and a slow one fill
// it alike. Full, B leads into combat mode; there it runs out, and fighting well gives a little of it back, less and
// less, so that no fight can go on for ever. Numbers are in data/combat.json, "spirit".

export function createSpirit(sim, mode, F, C) {
  const R = sim.db.combat.spirit, p = sim.player, A = () => mode.abilities, free = () => !!mode.arena?.set.free;
  const S = { k: free() ? 1 : mode.arena ? R.training : 0, given: 0, room: R.pace, low: false, get ready() { return free() || S.k >= 1; }, get seconds() { return R.seconds[C.type] || 25; }, get left() { return S.k * S.seconds; } };
  let hp = p.rt.hp, told = null; const health = new Map();

  /** Something was done the plain way that was worth so many seconds of striking. */
  function fill(n) { if (C.on || C.turning || !(n > 0)) return; const was = S.k; n = Math.min(n, S.room); S.room -= n; S.k = Math.min(1, S.k + n / R.need); if (was < 1 && S.k >= 1) F.say('spiritFull', { pos: p.pos.slice(), item: C.def.id }); }
  /** Something was done well in combat mode (`extend` in the data): a little more time, less the more was given. */
  S.gain = (what, times = 1) => { if (!C.on || C.turning) return; const n = Math.min(S.seconds - S.left, (R.extend[what] || 0) * times * Math.max(0, 1 - S.given / (R.most * S.seconds))); S.given += n; S.k += n / S.seconds; };

  const dealt = F.onDealt; F.onDealt = (f, n, who, quiet) => {
    dealt?.(f, n, who, quiet); if (!C.can) return;
    if (C.on || quiet || !(n > 0)) return; const it = A()?.staff.strike; if (!it) return; // what only burns on is nobody's work
    const share = who === it.name ? 1 : mode.friends.groups.some((g) => g.def.name === who) ? R.friend : R.other; fill(((n * it.every) / (it.damage * A().mine())) * share);
  };
  /** Somebody has fallen (trip.js, and party/guest.js for who plays with others). */
  S.felled = (f) => S.gain(f.def.size >= 1 ? 'large' : 'small');
  /** Healing is seen from the outside: somebody has more health than a moment ago. */
  function healed() {
    let n = 0; if (!mode.arena?.set.immune && p.state === 'active' && p.rt.hp > hp) n += (p.rt.hp - hp) / p.rt.maxHp; hp = p.rt.hp;
    for (const u of F.units) { const was = health.get(u); if (was && !u.dead && was.max === u.max && u.hp > was.hp) n += ((u.hp - was.hp) / u.max) * 0.5; if (u.dead) health.delete(u); else health.set(u, { hp: u.hp, max: u.max }); } return n;
  }
  S.step = (dt) => {
    if (!C.can) return; const n = healed();
    if (F.twirl?.done && F.twirl !== told) { told = F.twirl; if (F.orders.some((o) => o.id === told.id && (o.staff || o.id === 'special'))) fill(R.ability); }
    if (!C.on) { S.room = Math.min(R.pace * 2, S.room + R.pace * dt); if (n && !mode.haven) fill(n * R.heal); if (free()) S.k = 1; return; } // a safe town mends for nothing
    if (C.turning) return; if (free()) { S.k = 1; return; }
    S.k = Math.max(0, S.k - dt / S.seconds); const low = S.left < R.warn; if (low && !S.low) F.say('spiritLow', { pos: p.pos.slice() }); S.low = low;
    if (S.k <= 0 && !C.way.busy?.()) C.toggle(false, false, true); // what Shift has begun may end first
  };
  /** Combat mode begins with all of it. Whoever leaves early keeps a part. */
  S.begin = () => { S.k = 1; S.given = 0; S.low = false; };
  S.stop = () => { S.k = free() ? 1 : S.k * R.keep; S.low = false; };
  return S;
}
