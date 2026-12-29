// How the games of a party reach each other. A line carries plain objects between two games, in order and whole. Whoever
// invites opens a room under a short code, the others enter it with that code.
//
//   peerLines(broker)   straight from browser to browser (WebRTC, vendor/peerjs.min.js). A small public server only
//                       introduces them to each other: it sees the code and nothing of the game
//   tabLines()          between two tabs of one browser, for trying things out and for the checks
//   memoryLines()       inside one program, for the tests
//
// Each gives: room(code, onLine) -> { close() }, and enter(code) -> a line { send(object), close(), onMessage, onClose }.
// Both fail with an Error whose `why` is one of 'taken', 'nobody', 'net'.

const no = (why, more = why) => Object.assign(new Error(String(more)), { why });
const later = (ms, why) => new Promise((_, fail) => { setTimeout(() => fail(no(why)), ms); });
/** `send` and `close` do the work, `got` and `gone` are for whoever hears the other end. What comes before somebody listens is kept. */
function line({ send, close }) {
  let open = true, hear = null; const kept = [], l = { onClose: null, send(m) { if (open) send(m); }, close() { if (!open) return; open = false; close(); } };
  Object.defineProperty(l, 'onMessage', { get: () => hear, set: (f) => { hear = f; if (f) for (const m of kept.splice(0)) f(m); } });
  l.got = (m) => { if (!open) return; if (hear) hear(m); else kept.push(m); }; l.gone = () => { if (!open) return; open = false; close(); l.onClose?.(); };
  return l;
}

// ---- Inside one program ------------------------------------------------------------------------------------------------
/** `lag` puts off a message: lag(run). At once if it is left out. */
export function memoryLines(lag = (run) => run()) {
  const rooms = new Map();
  return {
    async room(code, onLine) { if (rooms.has(code)) throw no('taken'); rooms.set(code, onLine); return { close() { rooms.delete(code); } }; },
    async enter(code) {
      const at = rooms.get(code); if (!at) throw no('nobody'); let a = null, b = null; const over = (to) => (m) => { const text = JSON.stringify(m); lag(() => to().got(JSON.parse(text))); };
      a = line({ send: over(() => b), close: () => lag(() => b.gone()) }); b = line({ send: over(() => a), close: () => lag(() => a.gone()) }); at(b); return a;
    },
  };
}

// ---- Between two tabs --------------------------------------------------------------------------------------------------
export function tabLines() {
  const name = (code) => `tinies-party-${code}`;
  return {
    async room(code, onLine) {
      const c = new BroadcastChannel(name(code)), all = new Map();
      c.onmessage = ({ data: { from, to, m, hi, bye } }) => { if (to !== 'room') return; if (hi) { const l = line({ send: (x) => c.postMessage({ to: from, m: x }), close: () => { all.delete(from); c.postMessage({ to: from, bye: 1 }); } }); all.set(from, l); c.postMessage({ to: from, ok: 1 }); onLine(l); } else if (bye) all.get(from)?.gone(); else all.get(from)?.got(m); };
      return { close() { for (const l of [...all.values()]) l.close(); setTimeout(() => c.close(), 200); } };
    },
    enter(code) {
      const c = new BroadcastChannel(name(code)), me = Math.random().toString(36).slice(2), l = line({ send: (m) => c.postMessage({ to: 'room', from: me, m }), close: () => { c.postMessage({ to: 'room', from: me, bye: 1 }); setTimeout(() => c.close(), 200); } });
      const there = new Promise((done) => { c.onmessage = ({ data }) => { if (data.to !== me) return; if (data.ok) done(l); else if (data.bye) l.gone(); else l.got(data.m); }; }); c.postMessage({ to: 'room', from: me, hi: 1 });
      return Promise.race([there, later(2500, 'nobody')]);
    },
  };
}

// ---- Straight from browser to browser -------------------------------------------------------------------------------------
const PIECE = 15000, LONG = 14000; // letters in one message, and how long getting through may take
/** A long text goes in pieces: all but the last begin with '+'. */
export const cut = (text) => { const out = []; let i = 0; for (; text.length - i > PIECE; i += PIECE) out.push(`+${text.slice(i, i + PIECE)}`); out.push(`.${text.slice(i)}`); return out; };
export const join = (whole) => { let had = ''; return (piece) => { had += piece.slice(1); if (piece[0] === '+') return; const text = had; had = ''; whole(text); }; };
const WHY = { 'unavailable-id': 'taken', 'peer-unavailable': 'nobody' };

export function peerLines(broker = {}) {
  const { prefix = 'tinies-', ...options } = broker, load = async () => { await import('../../vendor/peerjs.min.js'); return globalThis.Peer; };
  const over = (c) => { const l = line({ send: (m) => { for (const p of cut(JSON.stringify(m))) c.send(p); }, close: () => setTimeout(() => c.close(), 150) }), read = join((text) => l.got(JSON.parse(text))); c.on('data', (p) => { try { read(p); } catch (err) { console.error(err); } }); c.on('close', () => l.gone()); c.on('error', () => l.gone()); return l; };
  const start = async (id) => { const Peer = await load().catch((err) => { throw no('net', err); }), peer = id ? new Peer(id, options) : new Peer(options); return peer; };
  return {
    async room(code, onLine) {
      const peer = await start(prefix + code); peer.on('connection', (c) => { c.on('open', () => onLine(over(c))); });
      try { await Promise.race([new Promise((ok, fail) => { peer.on('open', ok); peer.on('error', (e) => fail(no(WHY[e.type] || 'net', e.type))); }), later(LONG, 'net')]); } catch (err) { peer.destroy(); throw err; }
      let closed = false; peer.on('disconnected', () => { if (!closed) setTimeout(() => { if (!closed && !peer.destroyed) peer.reconnect(); }, 3000); }); // so that more people can come later. Lines that are open do not need the server
      return { close() { closed = true; setTimeout(() => peer.destroy(), 300); } };
    },
    async enter(code) {
      const peer = await start();
      try {
        const l = await Promise.race([new Promise((ok, fail) => { peer.on('error', (e) => fail(no(WHY[e.type] || 'net', e.type))); peer.on('open', () => { const c = peer.connect(prefix + code, { serialization: 'raw', reliable: true }); c.on('open', () => ok(over(c))); }); }), later(LONG, 'net')]);
        const close = l.close; l.close = () => { close(); setTimeout(() => peer.destroy(), 400); }; return l;
      } catch (err) { peer.destroy(); throw err; }
    },
  };
}
