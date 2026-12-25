// Plays the sounds of recipes.js. They are made on the player's own computer when the first key is pressed: nothing is
// downloaded. Every sound has a place in the world: closer is louder, left is left, and far away it is dull.
//
//   const sound = createSound();
//   sound.play('level', { pos: [3, 0, 8] });     // once
//   sound.loop('rain', 0.6);                     // how much of it from now on; 0 lets it fade away
//
// Every recipe is already as loud as it should be (recipes.js), so 1 is the right loudness here. There are two groups, each with a
// slider of its own: `effects` (what somebody does) and `ambience` (the land). At 0.7, where all sliders begin, nothing is changed.
// What goes on for a long time is played twice at a time, at two speeds, now more of the one and now of the other: it never repeats.
// Without sound on a device, or if anything fails, all of this does nothing.

import { RECIPES, RATE, make } from './recipes.js';
import { dice, drift, empty, hiss, bits, early } from './dsp.js';

const KEEP = 'tinies.sound', MOST = 26, START = 0.7, LAYERS = [1, 0.93]; // voices at once, where the sliders begin, how fast the two of a long sound are
const curve = (v) => (v / START) ** 2, dB = (g) => 20 * Math.log10(Math.max(g, 1e-6));
/** What is needed first. The rest follows while the game runs. */
const FIRST = ['click', 'open', 'close', 'motor', 'roll', 'wind', 'hitMine', 'strikeOak', 'hitFriend', 'meHurt', 'jump', 'land', 'felled', 'dodge', 'found', 'outside', 'order', 'birdA', 'leaves'];

export function createSound() {
  let ctx = null, main = null, room = null, worker = null, hushed = 1, waiting = 0, live = 0, ear = { pos: [0, 0, 0], yaw: 0 }, dead = false, level = START, muted = false; const own = { effects: START, ambience: START }, bus = {};
  try { const k = JSON.parse(localStorage.getItem(KEEP)); const read = (v) => (Number.isFinite(v) ? Math.max(0, Math.min(1, v)) : START); if (k) { level = read(k.level); muted = !!k.muted; for (const id in own) own[id] = read(k[id]); } } catch { /* as it comes */ }
  const ready = new Map(), asked = new Set(), queue = [], last = new Map(), loops = new Map(), r = dice(77), log = [];
  const got = (id, v, data) => { const b = ctx.createBuffer(1, data.length, RATE); b.copyToChannel(data, 0); if (!ready.has(id)) ready.set(id, []); ready.get(id).push(b); };
  /** Two at a time in the worker. Without a worker: one now and then, right here. */
  function next() {
    while (ctx && queue.length && waiting < (worker ? 2 : 1)) {
      const [id, v] = queue.shift(); waiting += 1;
      if (worker) worker.postMessage({ id, v }); else setTimeout(() => { try { got(id, v, make(id, v)); } catch { /* this one stays silent */ } waiting -= 1; next(); }, 30);
    }
  }
  /** Have a sound made, if it is not there yet. */
  function want(id, first = false) { if (asked.has(id) || !RECIPES[id]) return; asked.add(id); const l = Array.from({ length: RECIPES[id].vary }, (_, v) => [id, v]); if (first) queue.unshift(...l); else queue.push(...l); next(); }
  const loud = () => (muted ? 0 : curve(level)), share = (id) => curve(own[id]) * hushed;
  const swell = { a: drift(5, 7), b: drift(9, 7) };
  function begin() {
    if (ctx || dead) { if (ctx?.state === 'suspended' && !document.hidden) ctx.resume(); return; }
    const Kind = globalThis.AudioContext || globalThis.webkitAudioContext; if (!Kind) { dead = true; return; }
    try {
      ctx = new Kind({ latencyHint: 'interactive' }); main = ctx.createGain(); main.gain.value = loud();
      // Only for when very much happens at once: nothing below -4 dB is touched. The browser makes everything louder to make up for it; that is taken back.
      const press = ctx.createDynamicsCompressor(), after = ctx.createGain(); press.threshold.value = -4; press.knee.value = 0; press.ratio.value = 20; press.attack.value = 0.002; press.release.value = 0.12; after.gain.value = 10 ** ((-4 * (1 - 1 / 20) * 0.6) / 20); main.connect(press); press.connect(after); after.connect(ctx.destination);
      // Outdoors little comes back: a few trees and stones, soon gone. Different left and right.
      room = ctx.createConvolver(); const rate = ctx.sampleRate, long = 1.1, b = ctx.createBuffer(2, Math.floor(rate * long), rate); for (let c = 0; c < 2; c++) { const o = empty(long), to = b.getChannelData(c); hiss(o, { from: 0.02, dur: long - 0.03, freq: [1900, 500], q: 0.5, amp: 0.4, up: 0.03, fall: 0.17, seed: 90 + c }); bits(o, { from: 0.015, dur: 0.4, count: 30, lo: 500, hi: 2600, amp: 0.5, crowd: early, seed: 95 + c }); for (let i = 0; i < to.length; i++) to[i] = o[Math.min(o.length - 1, Math.floor((i / rate) * RATE))]; } // an echo has to have the rate of the device
      room.buffer = b; const wet = ctx.createGain(); wet.gain.value = 0.3; room.connect(wet); wet.connect(main);
      for (const id of Object.keys(own)) { const dry = ctx.createGain(), send = ctx.createGain(); dry.gain.value = send.gain.value = share(id); dry.connect(main); send.connect(room); bus[id] = { dry, send }; }
      try { worker = new Worker(new URL('./worker.js', import.meta.url), { type: 'module' }); worker.onmessage = ({ data }) => { waiting -= 1; got(data.id, data.v, data.data); next(); }; worker.onerror = () => { worker = null; waiting = 0; next(); }; } catch { worker = null; }
      for (const id of FIRST) want(id); for (const [id, q] of Object.entries(RECIPES)) if (!q.who) want(id); // voices of friends are made when somebody has one
    } catch (e) { dead = true; ctx = main = room = null; console.warn('No sound:', e.message); }
  }
  for (const what of ['pointerdown', 'keydown', 'touchend']) addEventListener(what, begin, { capture: true, passive: true });
  document.addEventListener('visibilitychange', () => { if (ctx) { if (document.hidden) ctx.suspend(); else ctx.resume(); } });
  const keep = () => { try { localStorage.setItem(KEEP, JSON.stringify({ level, muted, ...own })); } catch { /* ignore */ } if (main) { main.gain.setTargetAtTime(loud(), ctx.currentTime, 0.04); mixed(0.04); } };
  const mixed = (ease) => { for (const id in bus) for (const g of Object.values(bus[id])) g.gain.setTargetAtTime(share(id), ctx.currentTime, ease); };

  /** How a place sounds from here: { gain, pan, dull }. */
  function hear(pos, near = 7) {
    const x = pos[0] - ear.pos[0], z = pos[2] - ear.pos[2], d = Math.hypot(x, z), side = d > 0.4 ? (-x * Math.cos(ear.yaw) + z * Math.sin(ear.yaw)) / d : 0;
    return { gain: near / (near + Math.max(0, d - 3)) * Math.max(0, 1 - d / (near * 13)), pan: side * 0.8 * Math.min(1, d / 6), dull: d > 14 ? Math.max(900, 15000 - (d - 14) * 260) : 0 };
  }
  return {
    begin, want, hear,
    set ear(to) { ear = to; },
    get level() { return level; }, set level(v) { level = Math.max(0, Math.min(1, v)); if (level > 0) muted = false; keep(); },
    /** The two groups: how loud each is, 0 to 1. */
    part: (id) => own[id], setPart(id, v) { own[id] = Math.max(0, Math.min(1, v)); keep(); },
    get muted() { return muted; }, set muted(on) { muted = !!on; keep(); },
    /** For checks: what was played, how many are there, and whether it runs. */
    get state() { return { on: !!ctx && ctx.state === 'running', ready: ready.size, left: queue.length + waiting, log, loops: [...loops].filter(([, l]) => l.to > 0).map(([id, l]) => [id, Math.round(l.to * 100) / 100]) }; },
    /** `gap`: seconds before the same sound may come again. `near`: how far it carries. */
    play(id, { pos = null, gain = 1, rate = 1, after = 0, gap = 0.05, near = 7, wet = 0.16 } = {}) {
      const q = RECIPES[id]; if (!q) { return; } if (log.push(id) > 400) log.shift(); if (!ctx || muted || ctx.state !== 'running') return; const list = ready.get(id); if (!list) { want(id, true); return; }
      const now = ctx.currentTime; if (now - (last.get(id) ?? -9) < gap) return; const at = pos ? hear(pos, near) : { gain: 1, pan: 0, dull: 0 }, g = gain * at.gain, heard = q.db + dB(g); if (heard < -68 || (live >= MOST && heard < -30)) return; last.set(id, now);
      const s = ctx.createBufferSource(), v = ctx.createGain(); s.buffer = list[Math.floor(r() * list.length)]; s.playbackRate.value = rate * r.range(0.96, 1.04); v.gain.value = g; let end = s;
      if (at.dull) { const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = at.dull; end.connect(f); end = f; } end.connect(v); end = v;
      if (at.pan && ctx.createStereoPanner) { const p = ctx.createStereoPanner(); p.pan.value = at.pan; end.connect(p); end = p; } end.connect(bus[q.kind].dry); if (wet) { const w = ctx.createGain(); w.gain.value = wet * (pos ? 1.6 - at.gain : 0.6); end.connect(w); w.connect(bus[q.kind].send); }
      live += 1; s.onended = () => { live -= 1; end.disconnect(); }; s.start(now + after);
    },
    /** A sound that goes on: how loud it is from now on. It gets there in about `ease` seconds. */
    loop(id, gain, { rate = 1, pan = 0, ease = 0.5 } = {}) {
      let l = loops.get(id); const to = gain > 0.004 ? gain : 0; if (!l) { if (!to) return; loops.set(id, l = { to: 0, node: null, off: 0, told: -1, was: '' }); } l.to = to; if (!ctx) return; const t = ctx.currentTime;
      if (to && !l.node) {
        const list = ready.get(id); if (!list) { want(id, true); return; } const p = ctx.createStereoPanner?.() || ctx.createGain(); p.connect(bus[RECIPES[id].kind].dry); l.told = -1; l.at = r() * 500;
        l.node = { p, layers: (RECIPES[id].once ? [1] : LAYERS).map((speed) => { const s = ctx.createBufferSource(), v = ctx.createGain(); s.buffer = list[0]; s.loop = true; v.gain.value = 0; s.connect(v); v.connect(p); s.start(0, r() * s.buffer.duration); return { s, v, speed }; }) };
      }
      if (!l.node) return; const what = `${to.toFixed(3)} ${rate.toFixed(2)} ${pan.toFixed(2)}`;
      if (what !== l.was || t - l.told > 0.25) { // four times a second is enough while nothing changes
        l.was = what; l.told = t; const two = l.node.layers.length > 1, k = two ? Math.max(0.08, Math.min(0.92, (swell.a(t + l.at) - 0.5) * 2 + 0.5)) : 1;
        l.node.layers.forEach(({ s, v, speed }, i) => { v.gain.setTargetAtTime(to * Math.sqrt(i ? 1 - k : k), t, ease / 3); s.playbackRate.setTargetAtTime(rate * speed * (two ? 0.97 + 0.06 * swell.b(t * 0.7 + l.at + i * 90) : 1), t, 0.08); }); l.node.p.pan?.setTargetAtTime(pan, t, 0.15);
      }
      if (to) l.off = 0; else if (!l.off) l.off = t + ease * 3 + 0.5; else if (t > l.off) { for (const { s, v } of l.node.layers) { s.stop(); v.disconnect(); } l.node.p.disconnect(); l.node = null; l.off = 0; }
    },
    /** While a menu is open the land is quieter. */
    hush(k) { if (k === hushed) return; hushed = k; if (ctx) mixed(0.15); },
  };
}
