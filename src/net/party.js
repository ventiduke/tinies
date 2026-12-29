// A party: who is in it, and the trip they share. One player invites and gets a code, up to three others come with it. The
// world of a trip runs in the game of whoever invited (world.js), in their land. Everything passes through there.
//
//   const party = createParty(db, { lines, world: startWorld, who, land, onChange, onGo, onLost });
//   await party.open();  await party.enter('ABCDE');  party.start('day');  party.join();  party.leave();
//
// Between the games: hello, me, lobby, start, go, in, w (what the world and a player say to each other), no, p (still here), bye.

import { createGuest } from '../core/party/guest.js';
import { lookOf } from '../game/players/look.js';

const nameOf = (raw) => String(raw ?? '').replace(/[\u0000-\u001f<>]/g, '').trim().slice(0, 16);
/** What a player types, turned into a code: any letters, any case, and spaces do not matter. */
export const codeOf = (db, raw) => [...String(raw).toUpperCase()].filter((c) => db.party.code.letters.includes(c)).join('').slice(0, db.party.code.long);

/** @param how { lines, world(db, kit, seed, post), who(): { name, look, staff }, land(time): the kit of the land here (camp.js, sharedKit), onChange(), onGo(trip), onLost(), rand } */
export function createParty(db, { lines, world: startWorld, who, land, onChange = () => {}, onGo = () => {}, onLost = () => {}, rand = Math.random }) {
  const P = db.party, party = { state: 'off', code: '', host: false, me: null, members: [], trip: null, why: '', link: null };
  let room = null, up = null, world = null, asked = 0, ids = 0; const guests = new Map(); // id -> line, for whoever invited
  const change = () => onChange(party), mine = () => { const w = who(); return { name: nameOf(w.name) || 'Somebody', look: lookOf(w.look), staff: db.builds.staff[w.staff] ? w.staff : null }; };
  const of = (id) => party.members.find((m) => m.id === id);
  const newCode = () => Array.from({ length: P.code.long }, () => P.code.letters[Math.floor(rand() * P.code.letters.length)]).join('');
  const lobby = () => ({ t: 'lobby', list: party.members.map(({ id, n, name, look, staff, out }) => ({ id, n, name, look, staff, out })), trip: party.trip });
  const all = (m) => { for (const l of guests.values()) l.send(m); };
  const news = () => { all(lobby()); change(); };

  // ---- Whoever invited -------------------------------------------------------------------------------------------
  function member(id, m) { const w = { ...m, name: nameOf(m.name) || 'Somebody', look: lookOf(m.look), staff: db.builds.staff[m.staff] ? m.staff : null }; let n = 0; while (party.members.some((q) => q.n === n)) n += 1; const x = { id, n, name: w.name, look: w.look, staff: w.staff, out: false }; party.members.push(x); return x; }
  function came(l) {
    let id = null;
    alive(l); l.onClose = () => { if (id) gone(id); };
    l.onMessage = (m) => {
      l.heard = 0; if (!m || typeof m !== 'object') return; if (m.t === 'bye') { l.gone(); return; }
      if (m.t === 'hello' && !id) {
        const why = m.v !== P.version ? 'version' : party.members.length >= P.most ? 'full' : ''; if (why) { l.send({ t: 'no', why }); setTimeout(() => l.close(), 500); return; }
        id = `p${++ids}`; guests.set(id, l); member(id, m.who || {}); l.send({ t: 'you', id }); news();
      } else if (!id) return;
      else if (m.t === 'me') { const x = of(id); x.name = nameOf(m.who?.name) || x.name; x.look = lookOf(m.who?.look); x.staff = db.builds.staff[m.who?.staff] ? m.who.staff : x.staff; news(); }
      else if (m.t === 'start') start(m.time); else if (m.t === 'in') goesIn(id); else if (m.t === 'w') toWorld(id, m.m);
    };
  }
  function gone(id) { guests.delete(id); party.members = party.members.filter((m) => m.id !== id); world?.send(['leave', id]); news(); }
  function start(time) {
    if (world) return; const kit = land(time === 'night' ? 'night' : 'day'), seed = 1 + Math.floor(rand() * 2 ** 30); party.trip = { time: kit.time, seed: kit.seed, from: kit.from, gates: kit.gates };
    const w = world = startWorld(db, kit, seed, ([what, id, m]) => { if (w !== world) return; if (what === 'empty') { world = null; w.stop(); party.trip = null; for (const x of party.members) x.out = false; news(); } else if (id === party.me) party.link?.receive(m); else guests.get(id)?.send({ t: 'w', m }); });
    news(); all({ t: 'go' }); onGo(party.trip);
  }
  function goesIn(id) { const x = of(id); if (!world || !x) return; x.out = true; world.send(['join', id, { name: x.name, look: x.look, staff: x.staff, n: x.n }]); news(); }
  function toWorld(id, m) { world?.send(['w', id, m]); if (m?.bye) { const x = of(id); if (x?.out) { x.out = false; news(); } } }

  // ---- Whoever came --------------------------------------------------------------------------------------------------
  function heard(m) {
    if (!up) return; up.heard = 0;
    if (m.t === 'bye') up.gone(); else if (m.t === 'you') { party.me = m.id; party.state = 'on'; }
    else if (m.t === 'lobby') { party.members = m.list.map((x) => ({ ...x, name: nameOf(x.name), look: lookOf(x.look) })); party.trip = m.trip; change(); }
    else if (m.t === 'go') onGo(party.trip); else if (m.t === 'w') party.link?.receive(m.m); else if (m.t === 'no') end(m.why);
  }
  /** Says now and then that it is still here, and hangs up on somebody who has not been heard for long. */
  function alive(l) { l.heard = 0; const timer = setInterval(() => { l.send({ t: 'p' }); if ((l.heard += P.pulse) > P.lost) l.gone(); }, P.pulse * 1000); timer.unref?.(); const { close, gone: off } = l; l.close = () => { clearInterval(timer); close(); }; l.gone = () => { clearInterval(timer); off(); }; }
  function end(why = '') {
    const was = party.state !== 'off', link = party.link; for (const l of guests.values()) { l.send({ t: 'bye' }); l.close(); } guests.clear(); room?.close(); if (up) { up.onClose = null; up.send({ t: 'bye' }); up.close(); } world?.stop(); room = up = world = null;
    Object.assign(party, { state: 'off', code: '', host: false, me: null, members: [], trip: null, why, link: null }); if (was) { if (link && !link.over) onLost(link); change(); }
  }

  return Object.assign(party, {
    /** Invite: opens a room and gives it a code. */
    async open() {
      if (party.state !== 'off') return; party.state = 'opening'; party.why = ''; change(); const turn = ++asked;
      for (let i = 0; i < 4; i++) {
        const code = newCode();
        try { const r = await lines.room(code, came); if (party.state !== 'opening' || turn !== asked) { r.close(); return; } room = r; Object.assign(party, { state: 'on', code, host: true, me: 'p0', members: [] }); member('p0', mine()); change(); return; } catch (err) { if (err.why === 'taken') continue; if (turn === asked) end(err.why || 'net'); return; }
      }
      end('net');
    },
    /** Come to somebody with their code. */
    async enter(raw) {
      const code = codeOf(db, raw); if (party.state !== 'off') return; if (code.length < P.code.long) { party.why = 'code'; change(); return; } party.state = 'opening'; party.why = ''; party.code = code; change(); const turn = ++asked;
      try { const l = await lines.enter(code); if (party.state !== 'opening' || turn !== asked) { l.close(); return; } up = l; alive(l); l.onClose = () => { up = null; end('gone'); }; l.onMessage = heard; l.send({ t: 'hello', v: P.version, who: mine() }); } catch (err) { if (turn === asked) end(err.why || 'net'); }
    },
    leave() { asked += 1; end(''); },
    /** The name, the robot or the staff is another one now. */
    changed() { if (party.state !== 'on') return; const w = mine(); if (party.host) { Object.assign(of(party.me), w); news(); } else up.send({ t: 'me', who: w }); },
    /** Off into the wild, all who are at home. If they are out already this joins them. */
    start(time) { if (party.state !== 'on') return; if (party.trip) onGo(party.trip); else if (party.host) start(time); else up.send({ t: 'start', time }); },
    /** This player goes in: gives what beginTrip() needs as `shared` (camp.js). */
    join() {
      const id = party.me, send = (m) => { if (party.host) toWorld(id, m); else up?.send({ t: 'w', m }); }; party.changed(); const link = party.link = createGuest(db, { me: id, n: of(id)?.n || 0, send });
      if (party.host) goesIn(id); else up.send({ t: 'in' }); return { link, away: !party.host, ...party.trip };
    },
    /** The trip is over for this player. The others stay out. */
    back() { const l = party.link; party.link = null; l?.close(); },
    get full() { return party.members.length >= P.most; },
  });
}
