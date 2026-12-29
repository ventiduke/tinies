// "Play together": invite others or come to them with a code, and who is in the party. The party itself is src/net/party.js.

import { h, button } from './parts.js';
import { icon } from './icons.js';

const KEEP = 'tinies.name';
export const readName = () => { try { return localStorage.getItem(KEEP) || ''; } catch { return ''; } };
/** What went wrong, in plain words. */
const WHY = {
  code: 'A code has five letters.', nobody: 'There is no party with this code. Has it been closed?', full: 'This party is full already.', version: 'One of you has an older page. Load the page again, both of you.',
  net: 'The others could not be reached. Check your connection and try again. Some networks, at work or at school, do not let it through.', gone: 'The connection to the party broke off.',
};

/** @param ctx { party, pictures, robot, sheet, go(kind), done(): what the panel is called, showing(), render(), tell(text, good), trip() } */
export function createPartyView({ db, party, pictures, robot, sheet, go, showing, render, tell, onGo }) {
  let waiting = false;
  // These stay the same while the panel is drawn anew, so nobody loses what they are typing.
  const field = (label, more) => { const e = h('input'); Object.assign(e, { type: 'text', autocomplete: 'off', spellcheck: false, ...more }); e.setAttribute('aria-label', label); e.addEventListener('keydown', (k) => { if (k.code !== 'Escape' && k.code !== 'Tab') k.stopPropagation(); }); return e; };
  const name = field('Your name', { maxLength: 16, placeholder: 'Your name', value: readName() }), code = field('The code', { maxLength: 9, placeholder: 'CODE', className: 'code-in' });
  name.dataset.field = 'name'; code.dataset.field = 'code'; name.addEventListener('input', () => { try { localStorage.setItem(KEEP, name.value.trim()); } catch { /* ignore */ } }); name.addEventListener('change', () => party.changed());
  const join = () => party.enter(code.value); code.addEventListener('keydown', (k) => { if (k.code === 'Enter') join(); }); code.addEventListener('input', () => { code.value = code.value.toUpperCase(); });
  const link = () => { const u = new URL(location.href); for (const k of [...u.searchParams.keys()]) if (k !== 'party') u.searchParams.delete(k); u.hash = ''; u.searchParams.set('join', party.code); return u.href; };
  const copy = (text, said) => async () => { try { await navigator.clipboard.writeText(text); tell(said); } catch { tell(text); } render(); };
  function face(m) { // the robot of whoever it is. Two of the three come from a file
    const box = h('span', 'portrait'), there = robot.ready(m.look.body), url = there ? pictures.robot(m.look) : null; if (url) { const i = h('img'); i.src = url; i.alt = ''; i.draggable = false; box.append(i); }
    if (!there && !waiting) { waiting = true; robot.load().then(() => { waiting = false; if (showing()) render(); }); } return box;
  }
  const color = (m) => db.party.colors[m.n % db.party.colors.length];
  function people() {
    const list = party.members.map((m) => { const t = h('div', 'tile robot mate', face(m), h('span', 'tile-words', h('b', '', m.name, m.id === party.me ? h('em', '', ' (you)') : null), h('span', '', m.out ? 'Out in the wild' : 'At home'))); t.style.setProperty('--c', color(m)); t.dataset.mate = m.id; return t; });
    while (list.length < db.party.most) list.push(h('div', 'tile robot mate none', h('span', 'portrait', icon('party')), h('span', 'tile-words', h('b', '', 'Room for one more'), h('span', '', 'Give them the code')))); return h('div', 'robot-tiles mates', list);
  }
  function panel() {
    const on = party.state === 'on', s = sheet('Play together', on ? 'You share one wild. Everybody keeps their own friends, sack and home.' : 'Go into the wild with up to three others, each at their own screen.', 'medium party', { mark: 'party' });
    if (party.state === 'opening') s.body.append(h('div', 'party-wait', icon('party'), h('p', '', party.code ? 'Looking for the party...' : 'Opening a party...'), button('Stop', () => party.leave(), 'quiet', { partystop: '' })));
    else if (on) {
      s.body.append(h('div', 'party-code', h('div', '', h('span', '', party.host ? 'The code of your party' : 'The code of this party'), h('b', '', party.code)), h('div', 'row', button('Copy a link', copy(link(), 'The link is copied. Send it to whoever should come.'), '', { copylink: '' }), button('Copy the code', copy(party.code, 'The code is copied.'), 'quiet', { copycode: '' }))),
        people(), h('div', 'row party-foot', party.trip ? button([icon('gate'), 'Go to them'], () => onGo(party.trip.time), 'main', { partygo: '' }) : button([icon('gate'), 'To the gate'], () => go('gate'), 'main', { togate: '' }), h('p', 'hint', party.trip ? 'They are out there now.' : 'Whoever sets out takes everybody along who is at home.'), button(party.host ? 'Close the party' : 'Leave the party', () => party.leave(), 'quiet', { partyleave: '' })));
    } else {
      s.body.append(h('label', 'party-name', h('b', '', 'Your name'), name, h('span', '', 'The others see it over your robot')), h('div', 'party-ways',
        h('section', '', icon('home'), h('h4', '', 'Invite others'), h('p', '', 'You get a code. Whoever has it comes to you, and you go out into your wild.'), button('Make a party', () => party.open(), 'main', { partyopen: '' })),
        h('section', '', icon('party'), h('h4', '', 'Come to a party'), h('p', '', 'Somebody gave you a code. You go out into their wild, and what you find is yours.'), h('div', 'row', code, button('Join', join, 'main', { partyjoin: '' })))));
      if (party.why) { const e = h('p', 'hint warn', WHY[party.why] || WHY.net); e.setAttribute('role', 'alert'); s.body.append(e); }
    }
    return s.el;
  }
  return {
    /** Drawing it anew leaves the keyboard where it was. */
    panel() { const at = [name, code].find((e) => e === document.activeElement), el = panel(); if (at) queueMicrotask(() => { if (at.isConnected) at.focus({ preventScroll: true }); }); return el; },
    /** For the gate: with whom, and in whose wild. */
    note() { if (party.state !== 'on') return null; const them = party.members.filter((m) => m.id !== party.me), home = them.filter((m) => !m.out), names = (l) => l.map((m) => m.name).join(', ').replace(/, ([^,]*)$/, ' and $1'); const e = h('div', 'party-note', icon('party'), h('span', '', party.trip ? `${names(them.filter((m) => m.out)) || 'The others'} ${them.filter((m) => m.out).length === 1 ? 'is' : 'are'} out there. Go to them` : them.length ? `${names(home) || 'Nobody'} ${home.length === 1 ? 'comes' : home.length ? 'come' : 'is at home to come'} along${party.host ? '' : `, into the wild of ${party.members[0].name}`}` : 'Nobody has come yet. You can go ahead, they can follow'), button(`Party ${party.code}`, () => go('party'), 'quiet', { toparty: '' })); return e; },
    setCode(c) { code.value = c; },
  };
}
