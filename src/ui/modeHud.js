// What is on screen on a trip (with tripHud.js) and while a test mode is played. Each mode shows only what its own decisions need.
// It reads the state and never changes it.

import { FUND_COLORS } from '../core/vec.js';
import { hand, pile } from '../core/sack.js';
import { findNear } from '../core/modes/map.js';
import { runsOf } from '../core/modes/line.js';
import { icon, badge } from './icons.js';
import { h, setText, portraitOf, materialPicture, baseCard } from './parts.js';
import { KEYS } from './modesView.js';
import { tripLayout, tripWords } from './tripHud.js';

const setClass = (el, name, on) => { if (el.classList.contains(name) !== !!on) el.classList.toggle(name, !!on); };
const setVar = (el, name, value) => { if (el.style.getPropertyValue(name) !== value) el.style.setProperty(name, value); };
/** Rebuild an element only when what it shows has changed. */
const when = (el, key, make) => { if (el.dataset.key !== key) { el.dataset.key = key; el.replaceChildren(...[make()].flat().filter((x) => x != null)); return true; } return false; };

export function createModeHud(root, tags, { db, sim, hud, view, picture }) {
  const M = db.modes, el = h('div'); el.id = 'mode-hud'; el.hidden = true; root.append(el);
  const goal = h('div', 'mode-goal'), keys = h('div', 'mode-keys'), low = h('div', 'mode-low'), mid = h('div', 'mode-mid'), ring = h('div', 'mode-ring'), side = h('div', 'mode-left'), marks = h('div', 'mode-marks');
  el.append(goal, keys, side, low, mid, ring, marks);
  let shown = null, parts = {}, keysOn = false;
  const bars = new Map(), points = new Map();

  // ---- Pieces -------------------------------------------------------------------------------
  /** What can be told: the calls, and on a trip what the friend and the staff can do. */
  function orders() {
    const all = sim.mode.field.orders, sign = (o) => icon(o.icon || `order-${o.id}`);
    const row = h('div', 'orders'), list = all.map((o) => { const c = h('i'), e = h('div', 'order', h('span', 'order-icon', sign(o), c), h('b', '', o.does?.name || o.name), h('kbd', '', o.key)); e.dataset.key = `Digit${o.key}`; e.style.setProperty('--c', o.color); row.append(e); return { o, e }; });
    const wheel = h('div', 'wheel', h('span', 'wheel-dot'), all.map((o, i) => { const a = (i / all.length) * Math.PI * 2, e = h('div', 'spoke', sign(o), h('b', '', o.does?.name || o.name)); e.style.setProperty('--c', o.color); e.style.left = `${50 + Math.sin(a) * 36}%`; e.style.top = `${50 - Math.cos(a) * 36}%`; return e; }));
    ring.replaceChildren(wheel);
    return { row, update(F, turn) {
      for (const { o, e } of list) { const left = F.cooldowns[o.id] || 0, on = o.id === 'brave' ? F.brave > 0 : o.id === 'wind' ? F.wind > 0 : !o.run && F.order.id === o.id; setClass(e, 'on', on); setClass(e, 'waits', left > 0.9); setVar(e, '--k', (left > 0.9 ? left / o.cooldown : 0).toFixed(3)); }
      setClass(ring, 'open', !!turn); if (turn) { const pick = spokeOf(turn); [...wheel.querySelectorAll('.spoke')].forEach((s, i) => { setClass(s, 'on', i === pick); setClass(s, 'waits', (F.cooldowns[all[i].id] || 0) > 0.9); }); const dot = wheel.firstChild; dot.style.transform = `translate(${turn.x}px, ${turn.y}px)`; }
    } };
  }
  /** A creature as a card: for the modes that throw the creatures of the main game. */
  function card(item) {
    const c = item.card, hp = h('i'), e = h('div', 'hcard', h('div', 'hcard-body', portraitOf(view.pictures.creature, item.speciesId, c), h('div', 'hcard-marks', c.hitStatuses.map((id) => badge(db, id, { size: 26 }))), h('div', 'hcard-words', h('b', '', c.name), h('span', '', c.move?.name || '')), h('div', 'hcard-hp', hp)));
    e.style.setProperty('--dom', FUND_COLORS[c.dominant]); hp.style.width = `${Math.max(0, (item.rt.hp / item.rt.maxHp) * 100)}%`;
    return e;
  }

  const LAYOUT = {
    trip: () => tripLayout({ db, sim, view, low, mid, side, orders, setClass, setVar, when, point, picture }),
    card() {
      const slot = h('div', 'warm-slot'), next = h('div', 'pile-next'), more = h('span', 'pile-more'), again = h('div', 'redraw', h('span', '', h('kbd', '', 'R'), 'Draw again'), h('i')), words = h('div', 'warm-words'), out = h('div', 'out-now');
      low.append(h('div', 'mode-cards', h('div', 'card-side', out), slot, h('div', 'card-side', h('div', 'pile-title', 'Next'), h('div', 'pile-row', next, more), again)));
      mid.append(words);
      return (mode) => {
        const it = hand(db, sim.sack)[0], below = pile(sim.sack), heat = mode.warmth();
        when(slot, it ? String(it.id) : `up ${below[0]?.id}`, () => (it ? card(it) : h('div', 'hcard empty', h('div', 'hcard-body'))));
        setVar(slot, '--k', heat.toFixed(3)); setClass(slot, 'hot', heat >= 1); setClass(slot, 'climbing', !it);
        when(next, below.slice(0, 3).map((x) => x.id).join(), () => below.slice(0, 3).map((x) => portraitOf(view.pictures.creature, x.speciesId, x.card)));
        setText(more, below.length > 3 ? `+${below.length - 3}` : '');
        setClass(again, 'waits', mode.redrawCd > 0 || !it); setVar(again, '--k', (1 - mode.redrawCd / mode.def.redraw).toFixed(3));
        const list = sim.agents.filter((a) => a.faction === 'player' && !a.homing);
        when(out, `${list.map((a) => a.id).join()}/${mode.def.out}`, () => [h('div', 'pile-title', `Out: ${Math.min(list.length, mode.def.out)} of ${mode.def.out}`), h('div', 'pile-next apart', list.map((a) => portraitOf(view.pictures.creature, a.speciesId, a.card)))]);
      };
    },
    rounds() {
      const row = h('div', 'cards'), breath = h('div', 'breath'), go = h('div', 'go', h('kbd', '', 'R'), 'Go'), banner = h('div', 'phase');
      low.append(h('div', 'mode-cards', h('div', 'card-side', breath), row, h('div', 'card-side', go))); mid.append(banner);
      return (mode, { slot }) => {
        const R = mode.rounds, plan = R.phase === 'plan', left = mode.breathLeft();
        document.body.dataset.phase = R.phase;
        when(row, R.hand.map((x) => x.id).join() || 'none', () => R.hand.map((x, i) => { const e = card(x); e.append(h('kbd', '', String(i + 1)), h('div', 'cost', Array.from({ length: mode.cost(x) }, () => h('i')))); return e; }));
        [...row.children].forEach((e, i) => { setClass(e, 'selected', plan && i === slot); setClass(e, 'dear', plan && R.hand[i] && mode.cost(R.hand[i]) > left); });
        when(breath, `${left}`, () => [h('div', 'pile-title', 'Breath'), h('div', 'dots', Array.from({ length: mode.def.breath }, (_, i) => h('i', i < left ? 'full' : '')))]);
        setClass(go, 'ready', plan); setClass(row, 'away', !plan);
        const what = plan ? (R.plan.length ? 'Time stands still. R to let it run.' : 'Time stands still. Where will they land?') : R.phase === 'act' ? '' : mode.wave >= mode.def.waves.length && !R.intents.length ? '' : 'Here they come';
        setText(banner, what);
      };
    },
    swarm() {
      const pockets = h('div', 'pockets'), bag = h('div', 'bag'), count = h('div', 'supply'), cmd = orders(); side.append(cmd.row);
      low.append(h('div', 'field-row', h('div', 'pocket-row', pockets, h('div', 'pocket-side', count, bag))));
      return (mode, { turn }) => {
        const S = mode.sack, supply = mode.supply();
        when(pockets, S.pockets.map((p) => p.kind).join(), () => S.pockets.map((p) => { const e = h('div', 'pocket', picture(p.kind), h('b', 'ready'), h('span', 'pocket-name', M.kind[p.kind].name), h('i', 'work'), h('span', 'more', 'making more')); e.style.setProperty('--c', M.kind[p.kind].color); return e; }));
        [...pockets.children].forEach((e, i) => { const p = S.pockets[i]; if (!p) return; setClass(e, 'selected', i === S.chosen); setClass(e, 'favoured', i === S.favour); setClass(e, 'none', !p.ready); setText(e.querySelector('.ready'), String(p.ready)); setVar(e, '--k', Math.min(1, p.work / M.kind[p.kind].seconds).toFixed(3)); });
        setText(count, `${supply.now} of ${supply.most} small ones`); setClass(count, 'full', supply.now >= supply.most);
        when(bag, S.bag.join() || 'none', () => S.bag.map((id) => materialPicture(view.pictures, id)));
        cmd.update(mode.field, turn);
      };
    },
    friend() {
      const food = h('i'), bar = h('div', 'food', food, h('span')), grow = h('div', 'choice', h('kbd', '', 'Z'), h('b', '', 'Grow'), h('span', '', 'Bigger and stronger')), split = h('div', 'choice', h('kbd', '', 'X'), h('b', '', 'Split'), h('span', '', 'One more of them')), pair = h('div', 'choices', grow, split), who = h('div', 'who'), tool = h('div', 'tool'), cmd = orders(); side.append(cmd.row);
      low.append(h('div', 'field-row', h('div', 'friend-row', who, bar, tool))); mid.append(pair);
      return (mode, { turn }) => {
        const G = mode.growth, F = mode.field, id = mode.picks[0][0];
        when(who, `${G.size},${G.many}`, () => [picture(id), h('b', '', `×${G.many}`), h('span', '', G.size ? `size ${G.size + 1}` : 'small')]);
        when(tool, mode.item, () => picture(mode.item, 'items')); setVar(tool, '--k', (1 - F.attackCd / M.item[mode.item].every).toFixed(2));
        setVar(bar, '--k', Math.min(1, G.food / G.need).toFixed(3)); setText(bar.lastChild, G.steps >= mode.def.steps ? 'Fully grown' : G.ready ? 'Ready' : `Food ${Math.floor(G.food)} of ${G.need}`);
        setClass(pair, 'on', G.ready); cmd.update(F, turn);
      };
    },
    line() {
      const row = h('div', 'line-row'), hint = h('div', 'pile-title', 'The first strikes first');
      low.append(h('div', 'field-row', hint, row));
      return (mode) => {
        const runs = runsOf(mode.field.units);
        when(row, runs.map((r) => r.kind + r.count).join(), () => runs.map((r) => { const e = h('div', `run ${r.count > 2 ? 'long' : ''}`, picture(r.kind), r.count > 1 ? h('b', '', `×${r.count}`) : null); e.style.setProperty('--c', M.kind[r.kind].color); return e; }));
      };
    },
  };

  // ---- Over the world -------------------------------------------------------------------------
  function overFoes(F) {
    const seen = new Set(), p = (sim.mode?.drone?.eyes() || sim.player).pos;
    for (const f of F ? F.foes : []) {
      if (f.def.big && f === sim.mode.big?.() || f.asleep || f.under) continue;
      const tiny = f.size < 1 && f !== F.mark && f !== sim.focus; if (tiny && !(sim.mode?.id === 'trip' && F.time - f.seen < 2.4 && f.hp < f.max)) continue; // small ones show their health only for a moment after a hit
      if (Math.hypot(f.pos[0] - p[0], f.pos[2] - p[2]) > 34 || (f.hp >= f.max && f !== F.sight && f !== F.mark && f !== sim.focus && !f.move)) continue;
      const at = view.project([f.pos[0], f.size * 1.08 + 0.35, f.pos[2]]); if (!at) continue;
      seen.add(f.id);
      let b = bars.get(f.id); if (!b) { const hp = h('i'), e = h('div', 'nametag wild named', h('div', 'marks'), h('div', 'tag-name', f.def.name), h('div', 'hp', hp)); tags.append(e); bars.set(f.id, b = { e, hp }); }
      b.e.style.transform = `translate(${at.x.toFixed(1)}px, ${at.y.toFixed(1)}px) translate(-50%, -100%)`; b.hp.style.width = `${Math.max(0, (f.hp / f.max) * 100)}%`;
      setClass(b.e, 'followed', f === sim.focus); setClass(b.e, 'tiny', tiny); if (tiny) continue; if (f.def.guard && sim.mode?.id === 'trip') { const through = F.openTo(f); setClass(b.e, 'guarded', through < 0.7); setClass(b.e, 'bare', through > 1); if (!b.shield) b.e.children[1].prepend(b.shield = icon('shield')); }
      const st = Object.keys(f.status).filter((id) => f.status[id].k > 0.3); when(b.e.firstChild, st.join(), () => st.map((id) => badge(db, id, { size: 18 })));
      // Whoever of ours fights it, and how well that goes.
      const T = sim.mode?.friends, at_ = T ? T.groups.filter((g) => T.bodies(g).some((u) => u.target === f)).map((g) => { const u = T.bodies(g)[0]; return [g.species, g.def.form, F.matchOf(f.kind, F.typeOf(u))]; }).filter((q) => q[2]) : [];
      when(b.who ||= b.e.appendChild(h('div', 'tag-who')), at_.join(), () => at_.map(([species, form, m]) => h('span', m > 0 ? 'good' : 'bad', portraitOf(view.pictures.creature, species, { ...baseCard(db, species), form }), icon(m > 0 ? 'better' : 'worse'))));
    }
    for (const [id, b] of bars) if (!seen.has(id)) { b.e.remove(); bars.delete(id); }
  }
  const atEdge = []; let edgeOf = null;
  /** Arrows and words that point at places: nests far away, spots in the plan, what a foe will do. */
  function point(key, pos, make, far = false) {
    const w = innerWidth, ht = innerHeight; let at = view.project(pos), out = false;
    if (far) { const p = sim.mode?.drone?.eyes() || sim.player, dx = pos[0] - p.pos[0], dz = pos[2] - p.pos[2], a = Math.atan2(dx, dz) - p.yaw, m = 70; if (!at || at.x < m || at.x > w - m || at.y < m) { out = true; const s = -Math.sin(a), c = Math.cos(a); at = { x: c > 0 ? Math.max(m, Math.min(w - m, w / 2 + s * w * 0.6)) : s > 0 ? w - m : m, y: c > 0 ? 96 : ht * 0.36 }; if (at.x < 260) at.y = Math.max(at.y, 150); } }
    if (!at) return;
    if (edgeOf !== sim.frameMark) { edgeOf = sim.frameMark; atEdge.length = 0; }
    if (out) { while (atEdge.some((o) => Math.abs(o.x - at.x) < 46 && Math.abs(o.y - at.y) < 60)) at.y += 62; atEdge.push(at); } // two behind the player stand under each other
    let e = points.get(key); if (!e) { e = { el: make(), seen: 0 }; marks.append(e.el); points.set(key, e); }
    e.seen = sim.frameMark; setClass(e.el, 'out', out); e.el.style.transform = `translate(${at.x.toFixed(1)}px, ${at.y.toFixed(1)}px) translate(-50%, -50%)`;
    return e.el;
  }

  /** The colour of a friend's numbers: its own, light enough to read. */
  const colors = new Map(); const friendColor = (who) => { if (!colors.has(who)) { const g = sim.mode?.friends?.groups.find((q) => q.def.name === who), c = g ? FUND_COLORS[baseCard(db, g.species).dominant] : '#9cf0c0'; colors.set(who, `color-mix(in srgb, ${c} 62%, white)`); } return colors.get(who); };
  const near = (pos) => { const p = (sim.mode?.drone?.eyes() || sim.player).pos; return Math.hypot(pos[0] - p[0], pos[2] - p[2]) < 24; };
  const spokeOf = (turn) => { if (Math.hypot(turn.x, turn.y) < 22) return -1; let a = Math.atan2(turn.x, -turn.y); if (a < 0) a += Math.PI * 2; const n = sim.mode?.field?.orders.length || 5; return Math.round((a / (Math.PI * 2)) * n) % n; };

  return {
    /** Show the list of keys, or put it away. */
    toggleKeys() { keysOn = keys.classList.contains('away'); if (!keysOn && sim.mode) sim.mode.keysSeen = true; },
    /** Which command the ring points at, or null. */
    orderOf(turn) { const i = spokeOf(turn); return i < 0 ? null : sim.mode.field.orders[i].id; },
    update({ turn = null, slot = 0, quiet = false } = {}) {
      const mode = sim.mode; el.hidden = !mode || quiet;
      if (mode !== shown) {
        shown = mode; document.body.dataset.rules = mode ? mode.id : ''; document.body.dataset.training = mode?.arena ? 'on' : ''; document.body.dataset.combat = document.body.dataset.scope = document.body.dataset.sight = document.body.dataset.phase = document.body.dataset.wheel = document.body.dataset.turning = ''; delete document.body.dataset.phase; delete document.body.dataset.drone;
        for (const box of [side, low, mid, ring, marks]) box.replaceChildren(); ring.classList.remove('open'); points.clear(); parts = {};
        if (mode) { parts.update = LAYOUT[mode.id](); parts.tagged = parts.update.tagged; keys.replaceChildren(...[...KEYS[mode.id], ['M', mode.id === 'trip' ? 'pause' : 'menu'], ...(mode.id === 'trip' ? [['H', 'keys']] : [])].map(([k, what]) => h('div', '', h('kbd', '', k), what))); }
      }
      if (!mode) { overFoes(null); return; }
      sim.frameMark = (sim.frameMark || 0) + 1;
      const away = mode.id === 'trip' && !keysOn && (mode.time > 25 || mode.keysSeen); setClass(keys, 'away', away); // the list of keys goes once they had a look at it
      const g = mode.goal, s = Math.floor(mode.time);
      when(goal, `${g.done}/${g.all}`, () => [icon(g.what === 'nests' ? 'nest' : 'stun'), h('b', '', g.what === 'nests' ? (g.all ? `Nests ${g.done} of ${g.all}` : `Nests broken: ${g.done}`) : `Wave ${Math.min(g.all, g.done + 1)} of ${g.all}`), h('span', 'clock')]);
      setText(goal.lastChild, `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`);
      parts.update(mode, { turn, slot });
      overFoes(mode.field);
      const F = mode.field, p = sim.player.pos;
      if (g.what === 'nests' && mode.id !== 'trip') F.foes.filter((f) => f.kind === 'nest').forEach((f) => { const d = Math.hypot(f.pos[0] - p[0], f.pos[2] - p[2]); if (d > 16) { const e = point(`n${f.id}`, [f.pos[0], 3.4, f.pos[2]], () => h('div', 'far', icon('nest'), h('span')), true); if (e) setText(e.lastChild, `${Math.round(d)} m`); } });
      if (F?.finds.length && mode.id !== 'trip') { const near = findNear(sim, F); if (near) point('find', [near.pos[0], 1.5, near.pos[2]], () => h('div', 'do', h('kbd', '', 'E'), h('span'))).lastChild.textContent = db.materials[near.id].name; }
      const R = mode.rounds;
      if (R) {
        R.plan.forEach((x, i) => { if (R.phase === 'plan' || i >= R.sent) point(`p${x.item.id}`, [x.at[0], 0.9, x.at[2]], () => h('div', 'spot', portraitOf(view.pictures.creature, x.item.speciesId, x.item.card), h('b', '', String(i + 1)))); });
        if (R.phase === 'plan') for (const it of R.intents) { const a = sim.byId(it.id); if (a) point(`i${R.round}/${it.id}`, [a.pos[0], a.radius * 2 + 1.5, a.pos[2]], () => h('div', `intent ${it.what}`, h('b', '', it.what === 'move' ? it.name : it.what === 'dazed' ? 'Dazed' : 'Comes closer'), it.what === 'move' ? h('span', '', String(it.damage)) : null)); }
      }
      for (const [k, e] of points) if (e.seen !== sim.frameMark) { e.el.remove(); points.delete(k); }
    },
    /** Words for the things that happen. */
    onEvent(e) {
      if (e.type !== 'field' || e.guest) return; // the others have words of their own
      if (e.what === 'tagged') { parts.tagged?.(e); return; }
      // Numbers on a trip: gold where a friend does well, grey where it hardly gets through, red where it is one of ours.
      // Yours are large and white, on the right. A friend's are smaller, in its own colour, with a paw, on the left.
      if (e.what === 'hit') { if (sim.mode?.id === 'trip' && e.damage > 0.5 && near(e.pos)) { const mine = e.by === 'you'; hud.number(`${e.id}${e.by || ''}`, e.pos, e.damage, { big: !!e.crit, color: mine ? (e.crit ? '#ffd84a' : e.glance ? '#c3cbd0' : '#ffffff') : e.by ? friendColor(e.who) : '#ffb04a', mark: e.match > 0 ? 'better' : e.match < 0 ? 'worse' : e.by === 'friend' ? 'paw' : null, look: mine ? 'mine' : 'theirs', aside: mine ? 36 : e.by ? -36 : 0 }); } return; }
      if (e.what === 'meHurt') { hud.hurt(e); if (sim.mode?.id === 'trip') hud.number('me', [sim.player.pos[0], 1.5, sim.player.pos[2]], e.damage, { color: '#ff4a34', mark: 'heal', look: 'ouch', aside: 0 }); return; }
      if (e.what === 'mended' && e.why) { hud.number('mend', [sim.player.pos[0], 1.5, sim.player.pos[2]], e.much, { color: '#9cf0c0', mark: 'heal', look: 'mine', aside: 0, plus: '+' }); return; }
      if (e.what === 'meMissed') { if (sim.mode?.id === 'trip') hud.word([sim.player.pos[0], 1.4, sim.player.pos[2]], 'Missed you', '#bfeaff'); return; }
      if (e.what === 'hurt') { if (near(e.pos)) hud.number(`o${e.id}`, e.pos, e.damage, { color: '#ff8a72', mark: db.effects[e.why]?.kind === 'status' || db.effects[e.why]?.kind === 'control' ? e.why : null }); return; }
      if (e.what === 'gaveUp') { if (near(e.pos)) hud.word(e.pos, '?', '#cfe0e6'); return; }
      const say = (text, s = 1.8) => hud.toast(text, s);
      if (sim.mode?.id === 'trip' && (tripWords(e, db, say, sim) || e.what === 'found')) return;
      if (e.what === 'newKind') say(`Two things fit together. The sack makes a new kind: ${M.kind[e.kind].name}`, 3.6);
      else if (e.what === 'found') { if (!e.fits) say(sim.mode?.id === 'swarm' ? `${db.materials[e.id].name}. Into the bag, it might fit with something` : `${db.materials[e.id].name}: a feast`, 2); }
      else if (e.what === 'raid') say('Shards are coming', 1.6);
      else if (e.what === 'wave') say(`Wave ${e.n}`, 1.4);
      else if (e.what === 'favour') say(`The sack works on ${M.kind[e.kind].name}s`, 1.3);
      else if (e.what === 'cut') say(`The line is cut. ${e.count} left behind`, 1.8);
      else if (e.what === 'broken') say('Interrupted', 1);
      else if (e.what === 'full') say('Full. Bigger, or one more?', 2);
    },
  };
}
