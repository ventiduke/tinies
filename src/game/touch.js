// Playing with two thumbs. The left half of the screen is a stick that appears where the thumb comes down, and
// pushed past its rim the player sprints. Anywhere else a finger turns the camera. The buttons sit in an arc around the
// right thumb and press the same keys as the keyboard does, so there is one set of rules. A finger that starts on a button may
// go on to turn the camera: that is how a throw is aimed. Parts of the HUD with `data-key` can be tapped as well.
// It appears with the first touch, or at once where there is no mouse.

import { h, setText } from '../ui/parts.js';
import { icon } from '../ui/icons.js';

const RIM = 72, WIDE = 1100, DEAD = 0.14, RUN = 1.28, TURN = 2.4; // pixels; how wide the page is on a phone; share of the rim; past the rim it runs; how much faster a finger turns than a mouse
const cls = (e, name, on) => { if (e.classList.contains(name) !== !!on) e.classList.toggle(name, !!on); };

export function createTouch(root, { input, canvas, onSlot, lookable }) {
  const button = (id, key, ic, words = '') => { const e = h('button', `tb ${id}`, icon(ic), h('i')); e.type = 'button'; e.dataset.press = key; e.setAttribute('aria-label', words); return e; };
  const B = { attack: button('attack', 'KeyF', 'smash', 'Attack'), jump: button('jump', 'Space', 'jump', 'Jump'), dodge: button('dodge', 'ShiftLeft', 'dodge', 'Dodge, hold to sprint'), gift: button('gift', 'KeyV', 'rush', 'The move of your staff'), toss: button('toss', 'KeyQ', 'sack', 'Throw: hold, drag to aim, let go'), focus: button('focus', 'KeyZ', 'eye', 'Keep a foe in view') };
  const use = h('button', 'tb-use'), pet = h('button', 'tb-use pet', icon('paw'), 'Pet'), change = h('button', 'tb-use change', icon('grow'), 'Change'), menu = h('div', 'tb-menu'); use.dataset.press = 'KeyE'; pet.dataset.press = 'KeyT'; change.dataset.press = 'KeyT';
  const small = (key, ic, words) => { const e = button('small', key, ic, words); menu.append(e); return e; }, map = small('Tab', 'map', 'Map'), pin = small('KeyG', 'flag', 'Pin where you look'), book = small('KeyJ', 'book', 'Journal'), pause = small('KeyM', 'menu', 'Pause'), full = h('button', 'tb small', icon('full')); full.setAttribute('aria-label', 'Full screen'); if (document.documentElement.requestFullscreen) menu.append(full);
  const air = [button('up', 'Space', 'jump', 'Up'), button('tag', 'KeyE', 'order-attack', 'Tag'), button('home', 'KeyR', 'home', 'Come back')], turnIt = h('button', 'tb-use turn', 'Turn'), back = h('button', 'tb-use back', 'Put it back'); back.dataset.press = 'KeyX';
  const knob = h('i'), stick = h('div', 'stick', knob), arc = h('div', 'tb-arc', Object.values(B)), sky = h('div', 'tb-arc sky', air), uses = h('div', 'tb-uses', change, pet, turnIt, back, use), el = h('div'); el.id = 'touch'; el.hidden = true;
  el.append(stick, arc, sky, uses, menu, h('div', 'tb-turn', icon('full'), 'Turn your phone on its side')); root.append(el);
  let on = false; const fingers = new Map(); // id of the finger: { kind: 'stick' | 'look' | 'press', key, x, y, at }

  function start() { if (on) return; on = true; el.hidden = false; root.dataset.touch = 'on';
    if (Math.min(screen.width, screen.height) < 600) document.querySelector('meta[name=viewport]')?.setAttribute('content', `width=${WIDE}, user-scalable=no, viewport-fit=cover`); // a phone shows the whole screen of a small laptop, only smaller
  }
  if (matchMedia('(pointer: coarse)').matches && !matchMedia('(any-pointer: fine)').matches) start();

  function thumb(f, x, y) {
    let dx = x - f.x, dy = y - f.y; const l = Math.hypot(dx, dy), far = l / RIM;
    if (far > RUN + 0.25) { const k = (l - RIM * (RUN + 0.25)) / l; f.x += dx * k; f.y += dy * k; dx = x - f.x; dy = y - f.y; } // dragged on, it comes along
    const k = Math.min(1, Math.max(0, (far - DEAD) / (1 - DEAD))), n = Math.max(l, 1e-6); input.state.stick = k ? { x: (dx / n) * k, y: (-dy / n) * k, run: far > RUN } : { x: 0, y: 0, run: false };
    stick.style.transform = `translate(${f.x}px, ${f.y}px)`; const m = Math.min(1, RIM / n); knob.style.transform = `translate(${dx * m}px, ${dy * m}px)`; cls(stick, 'run', far > RUN);
  }
  const held = (kind) => [...fingers.values()].some((f) => f.kind === kind);

  addEventListener('pointerdown', (e) => {
    if (e.pointerType !== 'touch') return; start();
    const key = e.target.closest?.('[data-press], [data-key]'), slot = e.target.closest?.('[data-slot]');
    if (slot) onSlot(Number(slot.dataset.slot));
    if (key) { const code = key.dataset.press || key.dataset.key; fingers.set(e.pointerId, { kind: 'press', key: code, el: key, x: e.clientX, y: e.clientY }); key.classList.add('down'); input.press(code); e.preventDefault(); navigator.vibrate?.(8); return; }
    if (slot || e.target !== canvas || !lookable()) return;
    e.preventDefault();
    if (e.clientX < innerWidth * 0.45 && !held('stick')) { const f = { kind: 'stick', x: e.clientX, y: e.clientY }; fingers.set(e.pointerId, f); stick.classList.add('on'); thumb(f, f.x, f.y); } else fingers.set(e.pointerId, { kind: 'look', x: e.clientX, y: e.clientY });
  }, { passive: false });
  addEventListener('pointermove', (e) => {
    const f = fingers.get(e.pointerId); if (!f) return;
    if (f.kind === 'stick') { thumb(f, e.clientX, e.clientY); return; }
    const dx = e.clientX - f.x, dy = e.clientY - f.y; if (f.kind === 'press' && !f.drags) { if (Math.hypot(dx, dy) < 9 || !['KeyQ', 'KeyF', 'KeyZ'].includes(f.key)) return; f.drags = true; }
    f.x = e.clientX; f.y = e.clientY; if (lookable()) input.look(dx * TURN, dy * TURN);
  });
  const end = (e) => { const f = fingers.get(e.pointerId); if (!f) return; fingers.delete(e.pointerId); if (f.kind === 'stick') { input.state.stick = null; stick.classList.remove('on', 'run'); } else if (f.kind === 'press') { f.el.classList.remove('down'); input.release(f.key); } };
  addEventListener('pointerup', end); addEventListener('pointercancel', end);
  // The page itself must not scroll, zoom or turn a touch on the field into a click.
  canvas.addEventListener('touchstart', (e) => e.preventDefault(), { passive: false }); for (const box of [el]) box.addEventListener('contextmenu', (e) => e.preventDefault());
  document.addEventListener('gesturestart', (e) => e.preventDefault());
  full.addEventListener('click', async () => { try { if (document.fullscreenElement) await document.exitFullscreen(); else { await document.documentElement.requestFullscreen({ navigationUI: 'hide' }); await screen.orientation?.lock?.('landscape'); } } catch { /* not every browser lets it turn */ } });
  turnIt.addEventListener('click', () => { input.state.wheel += 1; });

  let gift = null;
  return {
    get on() { return on; }, start,
    /** What can be pressed right now. */
    update(s) {
      el.dataset.on = s.on ? 'play' : s.drone ? 'drone' : 'off'; if (!s.on && !s.drone && fingers.size) { for (const [id, f] of fingers) { if (f.kind === 'press') { input.release(f.key); f.el.classList.remove('down'); } fingers.delete(id); } input.state.stick = null; stick.classList.remove('on', 'run'); }
      cls(B.attack, 'none', !s.trip); cls(B.toss, 'none', !s.item); cls(B.focus, 'none', !s.foe); cls(B.focus, 'lit', s.focus); cls(map, 'none', !s.trip); cls(pause, 'none', !s.trip); cls(change, 'on', s.change); cls(pet, 'on', s.pet); cls(turnIt, 'on', s.carry); cls(back, 'on', s.carry);
      if (gift !== (s.gift?.id || null)) { gift = s.gift?.id || null; if (gift) B.gift.replaceChild(icon(gift), B.gift.firstChild); cls(B.gift, 'none', !gift); }
      const g = s.player.gift; if (g && s.gift) { B.gift.style.setProperty('--k', g.left ? '0' : Math.max(0, g.wait / s.gift.every).toFixed(3)); cls(B.gift, 'waits', !g.left); }
      const n = s.near, words = s.carry ? 'Put it down' : s.home ? (s.hint.match(/^E ([^·]*)/)?.[1] || '').trim() : n ? (n.creature ? 'Take it along' : n.find ? 'Pick it up' : n.nest ? 'Take it quietly' : 'Wake it') : ''; setText(use, words); cls(use, 'on', !!words);
    },
  };
}
