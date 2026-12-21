// Entry point. Loads the data, builds the debug panel, and (from M2 on) starts the game.

import { loadDb } from './loadData.js';
import { createDebugPanel, createTuningEditor } from '../ui/debug.js';
import { createLab } from '../ui/lab.js';

async function boot() {
  const db = await loadDb();
  const variants = {}; // species id -> the variant currently in use for that species
  const debug = createDebugPanel(document.body);
  const lab = createLab(debug.addTab('lab', 'Lab'), { db, variants });
  createTuningEditor(debug.addTab('tuning', 'Tuning'), db, () => lab.refresh());

  document.getElementById('debug-toggle').addEventListener('click', () => debug.toggle());
  addEventListener('keydown', (e) => { if (e.code === 'Backquote') debug.toggle(); });
  debug.setOpen(true);
  document.getElementById('boot').remove();

  let last = performance.now();
  const frame = (now) => {
    const dt = Math.min(0.1, (now - last) / 1000);
    last = now;
    if (debug.open) lab.tick(dt);
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
  globalThis.tinies = { db, variants, debug, lab };
}

boot().catch((err) => {
  const el = document.getElementById('boot');
  el.classList.add('error');
  el.textContent = `Failed to start:\n${err.stack || err}`;
  console.error(err);
});
