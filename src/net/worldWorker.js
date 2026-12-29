// The thread the shared world runs on (world.js starts it).

import { loadDb } from '../game/loadData.js';
import { createWorld, keepGoing } from './world.js';

let w = null;
self.onmessage = async ({ data }) => {
  if (w) { w.receive(data); return; }
  const db = await loadDb(); w = createWorld(db, data.kit, data.seed, (m) => self.postMessage(m)); keepGoing(w); self.postMessage(['ready']);
};
self.addEventListener('unhandledrejection', (e) => { throw e.reason; });
