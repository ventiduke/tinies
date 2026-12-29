// "Your robot": which body the player has, and the two colours that light it up. From the cottage and from the pause.

import { h } from './parts.js';
import { ROBOTS, COLORS } from '../game/players/look.js';

/** `robot`: { look, wear(look), load(), ready(id) }, from main.js. `render` draws the panel anew, `showing()` says whether it is open. */
export function createRobotView({ pictures, robot, sheet, render, showing }) {
  let waiting = false;
  /** The other bodies come from a file: their pictures follow a moment later. */
  const fetchThem = () => { if (waiting) return; waiting = true; robot.load().then(() => { waiting = false; if (showing() && ROBOTS.every((r) => robot.ready(r.id))) render(); }); };
  const swatches = (key, name, what) => {
    const look = robot.look, row = h('div', 'swatches', COLORS.map((c) => {
      const b = h('button', `swatch ${look[key] === c.id ? 'on' : ''}`, h('i')); b.type = 'button'; b.style.setProperty('--c', c.color); b.dataset[key] = c.id; b.title = c.name; b.setAttribute('aria-label', `${name}: ${c.name}`); b.setAttribute('aria-pressed', look[key] === c.id);
      b.addEventListener('click', () => { robot.wear({ ...robot.look, [key]: c.id }); render(); }); return b;
    }));
    row.setAttribute('role', 'group'); row.setAttribute('aria-label', name); return h('div', 'swatch-row', h('span', '', h('b', '', name), what), row);
  };
  return () => {
    const look = robot.look, s = sheet('Your robot', 'How you look, at home and out there. It changes nothing else.', 'medium robots', { mark: 'robot' });
    const bodies = h('div', 'robot-tiles', ROBOTS.map((r) => {
      const there = robot.ready(r.id), url = there ? pictures.robot({ ...look, body: r.id }) : null, on = look.body === r.id, box = h('span', 'portrait'); if (url) { const i = h('img'); i.src = url; i.alt = ''; i.draggable = false; box.append(i); }
      const b = h('button', `tile robot ${on ? 'chosen' : ''}`, box, h('span', 'tile-words', h('b', '', r.name), h('span', '', r.line))); b.type = 'button'; b.dataset.robot = r.id; b.setAttribute('aria-pressed', on); b.addEventListener('click', () => { robot.wear({ ...robot.look, body: r.id }); render(); }); return b;
    }));
    if (!ROBOTS.every((r) => robot.ready(r.id))) fetchThem();
    s.body.append(bodies, h('div', 'swatch-rows', swatches('main', 'Main colour', 'Eyes, wires and lining'), swatches('second', 'Second colour', 'Patches and treads'))); return s.el;
  };
}
