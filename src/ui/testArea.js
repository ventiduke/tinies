// A tab of the debug panel: the older ways to play, kept for comparison. Only the big foes are part of a real trip.

import { h, button } from './parts.js';

const OLD = { friend: 'One friend, first version', swarm: 'Swarm', card: 'One card', line: 'The line', rounds: 'Stop and go' };

export function createTestArea(el, { db, game, onModes, onClose }) {
  el.classList.add('world-tools');
  const go = (run) => () => { onClose(); run(); };
  const set = (title, ...kids) => h('fieldset', '', h('legend', '', title), ...kids), row = (...kids) => h('div', 'tool-row', ...kids);
  el.append(
    set('Training ground', h('p', 'muted', 'Any staff against anybody. Combat mode is tried out here.'), row(button('Open it', go(() => game.trainMenu()), '', { area: 'train' }))),
    set('Other ways to fight', h('p', 'muted', 'With their own picks. Your home stays as it is.'), row(button('Choose and play', onModes, '', { area: 'modes' })), row(...db.modes.list.map((m) => button(OLD[m.id] || m.name, go(() => game.playTest(m.id)), '', { area: m.id })))),
    set('Big foes', h('p', 'muted', 'A normal trip that starts at the lair. What you win there counts.'), row(...db.modes.foes.filter((f) => f.big).map((f) => button(f.name, go(() => game.bigFight(f.id)), '', { big: f.id })))),
    set('The sack of cards', h('p', 'muted', 'The game before this one, with a default sack.'), row(button('By day', go(() => game.startRun('day')), '', { area: 'day' }), button('By night', go(() => game.startRun('night')), '', { area: 'night' }))),
    set('Home', row(button('+6 of everything', () => game.giveMaterials()), button('Have everything', () => game.unlockAll()))));
}
