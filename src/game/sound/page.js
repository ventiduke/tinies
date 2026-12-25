// sounds.html: every sound to listen to, the one from before next to the one of now, at the loudness the game gives them.
// The sounds from before are in before/ and nowhere else. Marks stay in this browser and can be copied as text.

import * as NOW from './recipes.js';
import * as OLD from './before/recipes.js';
import { loudness, dice, RATE } from './dsp.js';
import { nameOf } from './names.js';

const $ = (id) => document.getElementById(id), el = (tag, props = {}, ...kids) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids); return e; };
const KEEP = 'tinies.listening'; let marks = {}; try { marks = JSON.parse(localStorage.getItem(KEEP)) || {}; } catch { /* none yet */ } const save = () => { try { localStorage.setItem(KEEP, JSON.stringify(marks)); } catch { /* only for now */ } };
/** How loud the game plays some of them, next to 1: birds are far off, steps used to be turned down. The land is played as strong as it gets. */
const HOW = { old: { step: 0.6, roll: 0.7, motor: 0.55, thunder: 0.7 }, now: { roll: 0.7, motor: 0.55, thunder: 0.7 } }, FAR = ['birdA', 'birdB', 'birdC', 'birdD', 'cuckoo', 'dove', 'knock', 'gull', 'crow', 'owl', 'frog', 'farHowl', 'creak', 'dropCave', 'farStone'];
const usual = (side, id) => (FAR.includes(id) ? 0.6 : HOW[side][id] ?? 1) * (side === 'old' ? OLD.RECIPES[id]?.gain ?? 0 : 1);

// ---- Playing. Two ways out, just as the game had it before and has it now. ---------------------------------------------
let ctx = null, out = null, volume = 1, equal = false, r = dice(5); const made = new Map(), playing = new Set();
function begin() {
  if (ctx) { ctx.resume(); return; } ctx = new (globalThis.AudioContext || globalThis.webkitAudioContext)(); const all = ctx.createGain(); all.gain.value = volume; all.connect(ctx.destination);
  const press = (threshold, ratio, knee, attack, release, gain, back) => { const p = ctx.createDynamicsCompressor(), g = ctx.createGain(), b = ctx.createGain(); p.threshold.value = threshold; p.ratio.value = ratio; p.knee.value = knee; p.attack.value = attack; p.release.value = release; g.gain.value = gain; b.gain.value = back; g.connect(p); p.connect(b); b.connect(all); return g; };
  const flat = ctx.createGain(); flat.connect(all); out = { all, flat, old: press(-16, 5, 30, 0.003, 0.2, 0.735, 1), now: press(-4, 20, 0, 0.002, 0.12, 1, 0.769) };
}
const lib = { old: OLD, now: NOW };
function buffer(side, id) {
  const q = lib[side].RECIPES[id], v = Math.floor(r() * q.vary), k = `${side} ${id} ${v}`; if (!made.has(k)) { const data = lib[side].make(id, v), b = ctx.createBuffer(1, data.length, RATE); b.copyToChannel(data, 0); made.set(k, { b, db: loudness(data, !!q.loop) }); } return made.get(k);
}
/** Starts one sound. Returns what stops it. */
function one(side, id, { gain = usual(side, id), after = 0, long = 0, rate = 1, alike = equal, ease = 0.05 } = {}) {
  const q = lib[side].RECIPES[id], { b, db } = buffer(side, id), t = ctx.currentTime + after, g = ctx.createGain(), k = alike ? Math.min(6, 10 ** ((-24 - db) / 20)) : gain, end = q.loop && long ? t + long : 0, parts = [];
  g.gain.setValueAtTime(q.loop ? 0 : k, t); if (q.loop) g.gain.linearRampToValueAtTime(k, t + ease); if (end) { g.gain.setValueAtTime(k, end - 0.6); g.gain.linearRampToValueAtTime(0, end); } g.connect(alike ? out.flat : out[side]);
  for (const speed of side === 'now' && q.loop && !q.once ? [1, 0.93] : [1]) { const s = ctx.createBufferSource(), v = ctx.createGain(); s.buffer = b; s.loop = !!q.loop; s.playbackRate.value = rate * speed * (q.loop ? 1 : r.range(0.97, 1.03)); v.gain.value = side === 'now' && q.loop && !q.once ? 0.707 : 1; s.connect(v); v.connect(g); s.start(t, q.loop ? r() * b.duration : 0); if (end) s.stop(end + 0.1); parts.push(s); }
  return { ends: q.loop ? end || Infinity : t + b.duration, stop() { g.gain.cancelScheduledValues(0); g.gain.setTargetAtTime(0, ctx.currentTime, 0.04); for (const s of parts) try { s.stop(ctx.currentTime + 0.3); } catch { /* over already */ } } };
}
function quiet() { for (const p of [...playing]) p.stop(); }
/** A button that plays, and stops on a second press if it goes on. */
function player(text, cls, start) {
  const b = el('button', { type: 'button', className: `play ${cls}`, textContent: text }); let mine = null;
  b.addEventListener('click', () => {
    if (mine) { mine.stop(); return; } begin(); quiet(); b.textContent = '…';
    setTimeout(() => { const list = start(), ends = Math.max(...list.map((p) => p.ends)); let timer = 0; mine = { stop() { clearTimeout(timer); for (const p of list) p.stop(); playing.delete(mine); mine = null; b.classList.remove('on'); b.textContent = text; } }; playing.add(mine); b.classList.add('on'); b.textContent = 'Stop'; const over = mine; if (ends < Infinity) timer = setTimeout(() => over.stop(), (ends - ctx.currentTime) * 1000 + 50); }, 20);
  }); return b;
}

// ---- Scenes: what the game plays in half a minute, put together. [seconds, sound, loudness before, loudness now] ------------------------------------
/** The knocks there once were while rolling. Now the ball only whirs. */
const steps = (from, to, id = 'step') => { const l = []; for (let t = from; t < to; t += 0.44) l.push([t, id, 0.6, 0, 'step']); return l; }, B = 0.55;
const SCENES = [
  ['A calm morning in the meadow', 'Rolling, birds, nearly no wind', 14, { wind: [0.48, 0.06], leaves: [0.12, 0.03] }, [...steps(1, 9), [2.2, 'birdA', B, B], [5.4, 'birdD', B, B], [9.6, 'birdC', B, B], [11.4, 'birdA', B, B]], [['roll', 0.8, 9, 0.7], ['motor', 0.8, 9, 0.6]]],
  ['Different ground', 'Earth, leaves, sand, snow, stone', 17, { wind: [0.48, 0.06] }, ['step', 'stepLeaf', 'stepSand', 'stepSnow', 'stepStone'].flatMap((id, i) => steps(0.4 + i * 3.3, 3.2 + i * 3.3, id)), ['roll', 'rollLeaf', 'rollSand', 'rollSnow', 'rollStone'].map((id, i) => [id, 0.2 + i * 3.3, 3.4 + i * 3.3, 0.7]).concat([['motor', 0.2, 16.6, 0.6]])],
  ['A fight', 'Oak staff against a brute, with a friend', 11, { wind: [0.48, 0.06] }, [[0.4, 'growl', 0.9, 0.9], [1.2, 'strikeOak', 1, 1], [1.36, 'hitMine', 1, 1], [1.36, 'onFlesh', 0, 1], [1.9, 'hitFriend', 1, 1], [2.1, 'strikeOak', 1, 1], [2.26, 'hitMine', 1, 1], [2.26, 'onFlesh', 0, 1], [2.7, 'hitFriend', 1, 1], [3.0, 'growl', 0.9, 0.9], [3.7, 'meHurt', 1, 1], [4.4, 'dodge', 1, 1], [4.7, 'throw', 1, 1], [5.3, 'waterBurst', 1, 1], [6.2, 'strikeOak', 1, 1], [6.36, 'hitMine', 1, 1], [6.36, 'onFlesh', 0, 1], [6.5, 'hitGood', 1, 1], [6.9, 'hitFriend', 1, 1], [7.4, 'strikeOak', 1, 1], [7.56, 'hitMine', 1, 1], [7.7, 'felled', 1, 1], [8.8, 'emberMite.happy', 1, 1], [9.6, 'found', 1, 1]], []],
  ['A storm in the forest', 'As bad as the weather gets', 16, { wind: [1, 0.85], leaves: [1, 0.9], gale: [0.6, 0.6], rain: [1, 1] }, [...steps(1, 12, 'stepLeaf'), [3, 'farThunder', 0.9, 0.9], [8.6, 'creak', B, B], [10.4, 'farThunder', 0.7, 0.7]], [['rollLeaf', 0.8, 12, 0.7], ['motor', 0.8, 12, 0.6]]],
  ['By the river', 'Then through it', 13, { river: [1, 1], wind: [0.48, 0.06] }, [...steps(0.8, 5), [2, 'birdC', B, B], [5.2, 'splash', 1, 1], [10.6, 'birdD', B, B]], [['roll', 0.6, 5, 0.7], ['motor', 0.6, 9.5, 0.6], ['wade', 5.2, 9.5, 1]]],
  ['Fire', 'Torch, a fire, something explodes', 11, { wind: [0.48, 0.06], fire: [0.8, 0.8] }, [[0.6, 'strikeTorch', 1, 1], [1.7, 'strikeTorch', 1, 1], [3, 'throw', 1, 1], [3.6, 'fireBurst', 1, 1], [5.6, 'fuse', 1, 1], [6.1, 'explosion', 1, 1]], []],
  ['Against the stone giant', 'Steps, its roar, the blow', 12, { wind: [0.48, 0.06], gloom: [0.6, 0.6] }, [[0.3, 'stomp', 1, 1], [1.1, 'stomp', 1, 1], [1.9, 'stomp', 1, 1], [2.6, ['roar', 'grind'], 0.8, 0.8], [5.2, 'slam', 1, 1], [5.3, 'meHurt', 1, 1], [6.6, 'strikeOak', 1, 1], [6.76, 'hitMine', 1, 1], [6.76, 'onStone', 0, 1], [7.7, 'strikeOak', 1, 1], [7.86, 'hitMine', 1, 1], [7.86, 'onStone', 0, 1], [9, 'felledBig', 1, 1]], []],
  ['Evening at home', 'The hearth, crickets, friends', 14, { wind: [0.43, 0.06], fire: [0.7, 0.7], crickets: [1, 1] }, [[1.5, 'gnasherGrub.yes', 0.7, 0.7], [4, 'owl', B, B], [6, 'emberMite.call', 0.7, 0.7], [8.2, 'fox.happy', 1, 1], [10.5, 'built', 1, 1]], []],
];
function scene(side, [, , seconds, land, events, moving]) {
  const k = side === 'old' ? 0 : 1, l = [], play = (id, more) => { if (lib[side].RECIPES[id]) l.push(one(side, id, { ...more, alike: false, gain: more.gain * (side === 'old' ? OLD.RECIPES[id].gain : 1) })); };
  for (const [id, both] of Object.entries(land)) play(id, { gain: both[k], long: seconds, ease: 1 }); for (const [id, from, to, gain] of moving) play(side === 'old' && !OLD.RECIPES[id] ? 'roll' : id, { gain, after: from, long: to - from, ease: 0.3 });
  for (const [t, what, before, now, or] of events) { const id = Array.isArray(what) ? what[k] : what, gain = k ? now : before; if (gain) play(side === 'old' && !OLD.RECIPES[id] ? or || id : id, { gain, after: t }); } return l;
}

// ---- The page ------------------------------------------------------------------------------------------------------
const pressed = (b, on) => b.setAttribute('aria-pressed', String(on));
const real = el('button', { type: 'button', textContent: 'As loud as in the game' }), same = el('button', { type: 'button', textContent: 'All equally loud' }), choose = (v) => { equal = v; pressed(real, !v); pressed(same, v); quiet(); }; real.onclick = () => choose(false); same.onclick = () => choose(true); choose(false);
const slide = el('input', { type: 'range', min: 0, max: 2, step: 0.05, value: 1 }); slide.oninput = () => { volume = Number(slide.value) ** 2; if (out) out.all.gain.value = volume; };
$('bar').replaceChildren(el('div', {}, el('div', { className: 'choice' }, real, same), el('label', {}, 'Volume', slide), el('button', { type: 'button', textContent: 'Stop', onclick: quiet })));

function markers(id) {
  const good = el('button', { type: 'button', textContent: 'Good' }), bad = el('button', { type: 'button', className: 'bad', textContent: 'Not yet' }), show = () => { pressed(good, marks[id] === 'good'); pressed(bad, marks[id] === 'bad'); }, set = (v) => { if (marks[id] === v) delete marks[id]; else marks[id] = v; save(); show(); };
  good.onclick = () => set('good'); bad.onclick = () => set('bad'); show(); return el('div', { className: 'marks' }, good, bad);
}
const row = (id) => { const q = NOW.RECIPES[id], had = !!OLD.RECIPES[id], before = player('Before', '', () => [one('old', id)]); if (!had) { before.disabled = true; before.title = 'New'; } const name = nameOf(id); before.setAttribute('aria-label', `${name}, before`); const now = player('Now', 'now', () => [one('now', id)]); now.setAttribute('aria-label', `${name}, now`); return el('div', { className: 'row', id: `s-${id}` }, el('div', {}, el('b', { textContent: name }), el('small', { textContent: [id, q.loop ? 'goes on' : q.vary > 1 ? `${q.vary} versions` : '', had ? '' : 'new'].filter(Boolean).join(', ') })), before, now, markers(id)); };
const part = (title, text, body) => el('section', {}, el('h2', { textContent: title }), ...(text ? [el('p', { textContent: text })] : []), body);
const groups = new Map(); for (const [id, q] of Object.entries(NOW.RECIPES)) { if (!groups.has(q.part)) groups.set(q.part, []); groups.get(q.part).push(id); }
const TEXT = { 'Land and weather': 'Here as strong as they get. On a calm day the wind is nearly silent: listen to the first scene.', Hits: 'In the game, what a foe is made of is heard under your hit.', 'Voices of friends': 'Small animals: they chirr, flutter, grunt, squelch and breathe.' };

const bars = el('div', { className: 'loud' }), MEASURE = [['A calm day: wind', 'wind', 0.48, 0.06], ['A calm day: leaves', 'leaves', 0.35, 0.05], ['Bird', 'birdA', 0.6, 0.6], ['River', 'river', 1, 1], ['Storm wind', 'wind', 1, 1], ['Rain', 'rain', 1, 1], ['Your ball rolling', 'motor', 0.55, 1], ['Your hit', 'hitMine', 1, 1], ['Being hit', 'meHurt', 1, 1], ['Explosion', 'explosion', 1, 1]];
function measure(i = 0) { // one after the other, so that the page stays quick
  const m = MEASURE[i]; if (!m) return; const [name, id, before, now] = m, wide = (db) => `${Math.max(1, Math.min(100, ((db + 66) / 60) * 100)).toFixed(1)}%`, level = (side, k) => loudness(lib[side].make(id), !!lib[side].RECIPES[id].loop) + 20 * Math.log10(k);
  const a = level('old', before * OLD.RECIPES[id].gain * 0.735) + 0.9, b = level('now', now), one = el('i'), two = el('i', { className: 'now' }); one.style.width = wide(a); two.style.width = wide(b); const both = el('div', { className: 'bars', title: `${a.toFixed(0)} dB before, ${b.toFixed(0)} dB now` }, one, two); both.setAttribute('role', 'img'); both.setAttribute('aria-label', both.title); bars.append(el('span', { textContent: name }), both); setTimeout(() => measure(i + 1), 10);
}
const words = el('textarea', { placeholder: 'What else you noticed', value: marks.text || '' }); words.setAttribute('aria-label', 'Your own words'); words.oninput = () => { marks.text = words.value; save(); };
const copied = el('span'), notes = () => { const of = (v) => Object.keys(marks).filter((id) => marks[id] === v && NOW.RECIPES[id]).map((id) => `${nameOf(id)} (${id})`).join(', ') || 'none'; return `Sounds of Tinies\nNot yet: ${of('bad')}\nGood: ${of('good')}${marks.text ? `\n${marks.text}` : ''}`; };
const copy = el('button', { type: 'button', textContent: 'Copy my notes', onclick: async () => { try { await navigator.clipboard.writeText(notes()); copied.textContent = 'Copied.'; } catch { words.value = notes(); copied.textContent = 'Could not copy. Your notes are in the box.'; } } });

$('list').replaceChildren(
  part('Scenes', 'Start here: a few moments of the game, put together, at the loudness of the game.', el('div', { className: 'rows scenes' }, ...SCENES.map((s) => { const b = player('Before', '', () => scene('old', s)), n = player('Now', 'now', () => scene('now', s)); b.setAttribute('aria-label', `${s[0]}, before`); n.setAttribute('aria-label', `${s[0]}, now`); return el('div', { className: 'row' }, el('div', {}, el('b', { textContent: s[0] }), el('small', { textContent: s[1] })), b, n); }))),
  part('How loud', 'Measured the way an ear hears it. Longer is louder.', el('div', {}, bars, el('div', { className: 'key' }, el('span', {}, el('i'), 'Before'), el('span', {}, el('i', { className: 'now' }), 'Now')))),
  ...[...groups].map(([title, ids]) => part(title, TEXT[title], el('div', { className: 'rows' }, ...ids.map(row)))),
  el('section', { className: 'foot' }, el('h2', { textContent: 'Your notes' }), words, el('div', {}, copy, copied)));
setTimeout(measure, 60);
globalThis.listening = { scenes: SCENES, groups, state: () => ({ playing: playing.size, on: ctx?.state }) }; // for checks
