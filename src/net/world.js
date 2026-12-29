// Runs the world a party shares (core/party/shared.js) in the browser of whoever invited the others. It has a thread of its
// own (worldWorker.js), so it goes on at its pace while the page is busy, or behind another tab. Where that does not
// work it runs in the page. The same few messages would do for a server.
//
//   in:  ['join', id, who], ['leave', id], ['w', id, message]      out: ['w', id, message], ['empty']

import { createShared } from '../core/party/shared.js';

const STEP = 1 / 60;

/** The world and what it says. `run(seconds)` moves it on. */
export function createWorld(db, kit, seed, post) {
  let came = false, over = false, left = 0; const world = createShared(db, kit, { seed, send: (id, m) => post(['w', id, m]) });
  const rest = () => { if (came && world.empty && !over) { over = true; post(['empty']); } };
  return {
    world, get over() { return over; },
    receive([what, id, m]) { if (over) return; try { if (what === 'join') { came = true; world.join(id, m); } else if (what === 'leave') world.leave(id); else if (what === 'w') world.receive(id, m); } catch (err) { console.error(err); } rest(); }, // nobody can stop it with a message that makes no sense
    run(seconds) { left = Math.min(0.5, left + seconds); while (left >= STEP && !over) { left -= STEP; world.step(STEP); } },
  };
}
/** Keeps a world going by the clock. Gives back what stops it. */
export function keepGoing(w) { let last = performance.now(); const timer = setInterval(() => { const now = performance.now(); w.run((now - last) / 1000); last = now; if (w.over) clearInterval(timer); }, 1000 / 60); return () => clearInterval(timer); }

/** For the page: a world on its own thread. { send(message), stop() } */
export function startWorld(db, kit, seed, post) {
  const kept = []; let worker = null, here = null, stop = null, ready = false;
  const inside = () => { if (here) return; worker?.terminate(); worker = null; here = createWorld(db, kit, seed, post); stop = keepGoing(here); for (const m of kept.splice(0)) here.receive(m); };
  try {
    worker = new Worker(new URL('./worldWorker.js', import.meta.url), { type: 'module' });
    worker.onmessage = ({ data }) => { if (data[0] !== 'ready') { post(data); return; } ready = true; for (const m of kept.splice(0)) worker.postMessage(m); }; worker.onerror = (e) => { if (!ready) { console.warn('The shared world runs in the page:', e.message); inside(); } else console.error(e.message); };
    worker.postMessage({ kit, seed });
  } catch { inside(); }
  return { send(m) { if (here) here.receive(m); else if (ready) worker.postMessage(m); else kept.push(m); }, stop() { stop?.(); worker?.terminate(); worker = null; } };
}
