// Keyboard and mouse. Mouse look uses pointer lock; arrow keys, F or 1 to 3 (throw) and V (attack) are a
// fallback so the game is playable on a trackpad (and drivable from automated checks).

export function createInput(canvas, { isUiOpen }) {
  const keys = new Set();
  const state = {
    yaw: 0, pitch: -0.24, locked: false, lowest: -0.6, highest: 1.0, // how far the look goes down and up
    throwHeld: false, throwStart: 0, throwSlot: null, // the slot of the hand, or null for the chosen one
    throwReleased: null, // { held (seconds), slot }, set on release
    wheel: 0, // steps turned since the game last looked
    attackHeld: false, // right mouse button
    pressed: new Set(), // one-shot key presses, cleared by the game each frame
    digitsThrow: true,  // off in the test modes where the digits are commands
    rings: false,       // on where holding the right button opens the ring of commands
    looked: false,      // the player turned the camera since the game last asked
    ring: null, ringDone: null, // how far the mouse has moved in it, and the same once it is let go
  };
  const SENS = 0.0025, tilt = (v) => Math.max(state.lowest, Math.min(state.highest, v));
  const now = () => performance.now() / 1000;

  const startThrow = (slot = null) => { if (!state.throwHeld) { state.throwHeld = true; state.throwSlot = slot; state.throwStart = now(); } };
  const endThrow = (slot = null) => { if (state.throwHeld && state.throwSlot === slot) { state.throwHeld = false; state.throwReleased = { held: now() - state.throwStart, slot }; } };
  const digit = (code) => { const m = /^(?:Digit|Numpad)([1-9])$/.exec(code); return m ? Number(m[1]) - 1 : null; };

  addEventListener('keydown', (e) => {
    // The debug key works from anywhere, a focused field included (and is never typed into it).
    if (e.code === 'Backquote') { state.pressed.add('Backquote'); e.preventDefault(); if (e.target instanceof HTMLElement && e.target.matches('input, select, textarea')) e.target.blur(); return; }
    if (e.target instanceof HTMLInputElement || e.target instanceof HTMLSelectElement || e.target instanceof HTMLTextAreaElement) return;
    if (e.code === 'KeyJ' && !e.repeat) { state.pressed.add('KeyJ'); return; }
    if (isUiOpen()) return;
    if (!e.repeat) state.pressed.add(e.code);
    keys.add(e.code);
    if (e.repeat) { if (e.code === 'Space') e.preventDefault(); return; }
    if (e.code === 'KeyF') startThrow();
    if (digit(e.code) != null && state.digitsThrow) startThrow(digit(e.code));
    if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Tab'].includes(e.code)) e.preventDefault();
  });
  addEventListener('keyup', (e) => {
    keys.delete(e.code);
    if (e.code === 'KeyF') endThrow();
    if (digit(e.code) != null) endThrow(digit(e.code));
  });
  canvas.addEventListener('wheel', (e) => { if (!isUiOpen()) { state.wheel += Math.sign(e.deltaY); e.preventDefault(); } }, { passive: false });
  addEventListener('blur', () => { keys.clear(); state.throwHeld = false; state.attackHeld = false; });

  canvas.addEventListener('mousedown', (e) => {
    if (isUiOpen()) return;
    if (!state.locked) { canvas.requestPointerLock?.(); return; }
    if (e.button === 0) startThrow();
    if (e.button === 2) { if (state.rings) state.ring = { x: 0, y: 0 }; else state.attackHeld = true; }
  });
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());
  addEventListener('mouseup', (e) => { if (e.button === 0) endThrow(); if (e.button === 2) { state.attackHeld = false; if (state.ring) { state.ringDone = state.ring; state.ring = null; } } });
  document.addEventListener('pointerlockchange', () => {
    state.locked = document.pointerLockElement === canvas;
    if (!state.locked) { state.throwHeld = false; state.attackHeld = false; state.ring = null; }
  });
  document.addEventListener('mousemove', (e) => {
    if (!state.locked) return;
    if (state.ring) { state.ring.x += e.movementX; state.ring.y += e.movementY; const l = Math.hypot(state.ring.x, state.ring.y); if (l > 90) { state.ring.x *= 90 / l; state.ring.y *= 90 / l; } return; }
    if (e.movementX || e.movementY) state.looked = true;
    state.yaw -= e.movementX * SENS;
    state.pitch = tilt(state.pitch - e.movementY * SENS);
  });

  return {
    state,
    /** Advance keyboard look and return the sim input for this frame. */
    read(dt) {
      const k = (c) => keys.has(c);
      if (k('ArrowLeft') || k('ArrowRight') || k('ArrowUp') || k('ArrowDown')) state.looked = true;
      state.yaw += ((k('ArrowLeft') ? 1 : 0) - (k('ArrowRight') ? 1 : 0)) * 2.2 * dt;
      state.pitch = tilt(state.pitch + ((k('ArrowUp') ? 1 : 0) - (k('ArrowDown') ? 1 : 0)) * 1.4 * dt);
      return {
        forward: (k('KeyW') ? 1 : 0) - (k('KeyS') ? 1 : 0),
        strafe: (k('KeyD') ? 1 : 0) - (k('KeyA') ? 1 : 0),
        jump: k('Space'),
        sprint: k('ShiftLeft') || k('ShiftRight'),
        yaw: state.yaw, pitch: state.pitch,
      };
    },
    /** Is a key down right now? */
    down(code) { return keys.has(code); },
    /** Is the attack button down? (right mouse button, or V) */
    attacking() { return state.attackHeld || keys.has('KeyV'); },
    /** The throw being held: { held (seconds), slot }, or null. */
    aiming() { return state.throwHeld ? { held: now() - state.throwStart, slot: state.throwSlot } : null; },
    /** Is the main button (or F) down? */
    holding() { return state.throwHeld; },
    takeLook() { const l = state.looked; state.looked = false; return l; },
    takeRing() { const r = state.ringDone; state.ringDone = null; return r; },
    takeWheel() { const n = state.wheel; state.wheel = 0; return n; },
    takeThrow() { const t = state.throwReleased; state.throwReleased = null; return t; },
    takePressed() { const p = state.pressed; state.pressed = new Set(); return p; },
    releaseLock() { document.exitPointerLock?.(); },
  };
}
