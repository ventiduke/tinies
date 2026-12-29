// Keyboard and mouse, and what touch.js presses for a thumb. Mouse look uses pointer lock; arrow keys, F or 1 to 3
// (throw) and V (attack, where no staff has a move of its own) are a fallback for a trackpad and for automated checks.

const LOOK = 'tinies.look'; // how fast the camera turns, and whether up is down: kept apart from the save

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
    gifts: false,       // V is the staff's own move here, and Shift dodges
    stick: null,        // a thumb on the screen: { x, y, run }, right and ahead are 1
    speed: 1, invert: false,
    spells: null,       // the same on the wheel of spells (combat mode), while it is open
    ring: null, ringDone: null, // how far the mouse has moved in it, and the same once it is let go
  };
  try { const l = JSON.parse(localStorage.getItem(LOOK)); if (l) { state.speed = Math.max(0.3, Math.min(3, Number(l.speed) || 1)); state.invert = !!l.invert; } } catch { /* as it comes */ }
  const taps = new Set(); // keys let go again before the rules took a step
  const SENS = 0.0025, tilt = (v) => Math.max(state.lowest, Math.min(state.highest, v));
  const now = () => performance.now() / 1000;

  const startThrow = (slot = null) => { if (!state.throwHeld) { state.throwHeld = true; state.throwSlot = slot; state.throwStart = now(); } };
  const endThrow = (slot = null) => { if (state.throwHeld && state.throwSlot === slot) { state.throwHeld = false; state.throwReleased = { held: now() - state.throwStart, slot }; } };
  const digit = (code) => { const m = /^(?:Digit|Numpad)([1-9])$/.exec(code); return m ? Number(m[1]) - 1 : null; };

  const press = (code) => { state.pressed.add(code); keys.add(code); taps.add(code); if (code === 'KeyF') startThrow(); if (digit(code) != null && state.digitsThrow) startThrow(digit(code)); };
  const release = (code) => { keys.delete(code); if (code === 'KeyF') endThrow(); if (digit(code) != null) endThrow(digit(code)); };
  const look = (dx, dy) => { if (dx || dy) state.looked = true; state.yaw -= dx * SENS * state.speed * (state.fine || 1); state.pitch = tilt(state.pitch - dy * SENS * state.speed * (state.fine || 1) * (state.invert ? -1 : 1)); };

  addEventListener('keydown', (e) => {
    // The debug key works from anywhere, a focused field included (and is never typed into it).
    if (e.code === 'Backquote') { state.pressed.add('Backquote'); e.preventDefault(); if (e.target instanceof HTMLElement && e.target.matches('input, select, textarea')) e.target.blur(); return; }
    if (e.target instanceof HTMLInputElement || e.target instanceof HTMLSelectElement || e.target instanceof HTMLTextAreaElement) return;
    if (e.code === 'KeyJ' && !e.repeat) { state.pressed.add('KeyJ'); return; }
    if (isUiOpen()) return;
    if (e.repeat) { keys.add(e.code); if (e.code === 'Space') e.preventDefault(); return; }
    press(e.code);
    if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Tab'].includes(e.code)) e.preventDefault();
  });
  addEventListener('keyup', (e) => release(e.code));
  canvas.addEventListener('wheel', (e) => { if (!isUiOpen()) { state.wheel += Math.sign(e.deltaY); e.preventDefault(); } }, { passive: false });
  addEventListener('blur', () => { keys.clear(); state.stick = null; state.throwHeld = false; state.attackHeld = false; });

  canvas.addEventListener('mousedown', (e) => {
    if (isUiOpen()) return;
    if (!state.locked) { // the mouse as it moves, without the system speeding it up, where the browser can
      try { canvas.requestPointerLock?.({ unadjustedMovement: true })?.catch?.(() => canvas.requestPointerLock()?.catch?.(() => {})); } catch { canvas.requestPointerLock?.(); }
      return;
    }
    if (e.button === 1) { state.pressed.add('KeyZ'); e.preventDefault(); }
    if (e.button === 0) { startThrow(); taps.add('Mouse0'); }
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
    if (state.spells) { const q = state.spells; q.x += e.movementX; q.y += e.movementY; const l = Math.hypot(q.x, q.y); if (l > 90) { q.x *= 90 / l; q.y *= 90 / l; } return; }
    if (state.ring) { state.ring.x += e.movementX; state.ring.y += e.movementY; const l = Math.hypot(state.ring.x, state.ring.y); if (l > 90) { state.ring.x *= 90 / l; state.ring.y *= 90 / l; } return; }
    if (Math.abs(e.movementX) > 400 || Math.abs(e.movementY) > 400) return; // now and then a browser sends one wild jump
    look(e.movementX, e.movementY);
  });

  return {
    state,
    /** Advance keyboard look and return the sim input for this frame. */
    read(dt) {
      const k = (c) => keys.has(c);
      if (k('ArrowLeft') || k('ArrowRight') || k('ArrowUp') || k('ArrowDown')) state.looked = true;
      state.yaw += ((k('ArrowLeft') ? 1 : 0) - (k('ArrowRight') ? 1 : 0)) * 2.2 * dt;
      state.pitch = tilt(state.pitch + ((k('ArrowUp') ? 1 : 0) - (k('ArrowDown') ? 1 : 0)) * 1.4 * dt);
      const thumb = state.stick, hit = (c) => keys.has(c) || taps.has(c), shift = hit('ShiftLeft') || hit('ShiftRight');
      return {
        forward: thumb ? thumb.y : (k('KeyW') ? 1 : 0) - (k('KeyS') ? 1 : 0),
        strafe: thumb ? thumb.x : (k('KeyD') ? 1 : 0) - (k('KeyA') ? 1 : 0),
        jump: hit('Space'), dodge: shift, gift: state.gifts && hit('KeyV'),
        sprint: shift || !!thumb?.run,
        strike: state.throwHeld || taps.has('Mouse0') || taps.has('KeyF'), alt: shift, guard: hit('KeyC'), // what combat mode reads
        yaw: state.yaw, pitch: state.pitch,
      };
    },
    /** Is a key down right now? */
    down(code) { return keys.has(code); },
    /** Is the attack button down? (right mouse button, or V) */
    attacking() { return state.attackHeld || (keys.has('KeyV') && !state.gifts); },
    /** The rules took a step: short taps have been seen. */
    stepped() { taps.clear(); },
    press, release, look,
    /** Keep how fast the camera turns, and which way is up. */
    keep({ speed = state.speed, invert = state.invert }) { state.speed = speed; state.invert = invert; try { localStorage.setItem(LOOK, JSON.stringify({ speed, invert })); } catch { /* ignore */ } },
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
