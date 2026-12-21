// Keyboard and mouse. Mouse look uses pointer lock; arrow keys, F (throw) and V (attack) are a
// fallback so the game is playable on a trackpad (and drivable from automated checks).

export function createInput(canvas, { isUiOpen }) {
  const keys = new Set();
  const state = {
    yaw: 0, pitch: -0.16, locked: false,
    throwHeld: false, throwStart: 0, throwReleased: null, // seconds held, set on release
    attackHeld: false, // right mouse button
    pressed: new Set(), // one-shot key presses, cleared by the game each frame
  };
  const SENS = 0.0025, PITCH_MIN = -0.6, PITCH_MAX = 1.0;
  const now = () => performance.now() / 1000;

  const startThrow = () => { if (!state.throwHeld) { state.throwHeld = true; state.throwStart = now(); } };
  const endThrow = () => { if (state.throwHeld) { state.throwHeld = false; state.throwReleased = now() - state.throwStart; } };

  addEventListener('keydown', (e) => {
    // The debug key works from anywhere, a focused field included (and is never typed into it).
    if (e.code === 'Backquote') { state.pressed.add('Backquote'); e.preventDefault(); if (e.target instanceof HTMLElement && e.target.matches('input, select, textarea')) e.target.blur(); return; }
    if (e.target instanceof HTMLInputElement || e.target instanceof HTMLSelectElement || e.target instanceof HTMLTextAreaElement) return;
    if (e.code === 'KeyJ' && !e.repeat) { state.pressed.add('KeyJ'); return; }
    if (isUiOpen()) return;
    if (!e.repeat) state.pressed.add(e.code);
    keys.add(e.code);
    if (e.code === 'KeyF') startThrow();
    if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Tab'].includes(e.code)) e.preventDefault();
  });
  addEventListener('keyup', (e) => {
    keys.delete(e.code);
    if (e.code === 'KeyF') endThrow();
  });
  addEventListener('blur', () => { keys.clear(); state.throwHeld = false; state.attackHeld = false; });

  canvas.addEventListener('mousedown', (e) => {
    if (isUiOpen()) return;
    if (!state.locked) { canvas.requestPointerLock?.(); return; }
    if (e.button === 0) startThrow();
    if (e.button === 2) state.attackHeld = true;
  });
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());
  addEventListener('mouseup', (e) => { if (e.button === 0) endThrow(); if (e.button === 2) state.attackHeld = false; });
  document.addEventListener('pointerlockchange', () => {
    state.locked = document.pointerLockElement === canvas;
    if (!state.locked) { state.throwHeld = false; state.attackHeld = false; }
  });
  document.addEventListener('mousemove', (e) => {
    if (!state.locked) return;
    state.yaw -= e.movementX * SENS;
    state.pitch = Math.max(PITCH_MIN, Math.min(PITCH_MAX, state.pitch - e.movementY * SENS));
  });

  return {
    state,
    /** Advance keyboard look and return the sim input for this frame. */
    read(dt) {
      const k = (c) => keys.has(c);
      state.yaw += ((k('ArrowLeft') ? 1 : 0) - (k('ArrowRight') ? 1 : 0)) * 2.2 * dt;
      state.pitch = Math.max(PITCH_MIN, Math.min(PITCH_MAX, state.pitch + ((k('ArrowUp') ? 1 : 0) - (k('ArrowDown') ? 1 : 0)) * 1.4 * dt));
      return {
        forward: (k('KeyW') ? 1 : 0) - (k('KeyS') ? 1 : 0),
        strafe: (k('KeyD') ? 1 : 0) - (k('KeyA') ? 1 : 0),
        jump: k('Space'),
        sprint: k('ShiftLeft') || k('ShiftRight'),
        yaw: state.yaw, pitch: state.pitch,
      };
    },
    /** Is the attack button down? (right mouse button, or V) */
    attacking() { return state.attackHeld || keys.has('KeyV'); },
    /** Seconds the throw has been held, or null. */
    chargeHeld() { return state.throwHeld ? now() - state.throwStart : null; },
    takeThrow() { const t = state.throwReleased; state.throwReleased = null; return t; },
    takePressed() { const p = state.pressed; state.pressed = new Set(); return p; },
    releaseLock() { document.exitPointerLock?.(); },
  };
}
