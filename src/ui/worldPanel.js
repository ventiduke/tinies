// Debug tools for the running world: spawn anything, apply any status, drop zones,
// change time scale, and read an event log.

import { applyStatus, removeStatus, activeStatuses } from '../core/combat.js';

const h = (tag, attrs = {}, ...kids) => {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (k === 'class') e.className = v; else if (k === 'text') e.textContent = v; else e.setAttribute(k, v);
  }
  e.append(...kids);
  return e;
};
const button = (text, fn, id) => { const b = h('button', { text, ...(id ? { id } : {}) }); b.addEventListener('click', fn); return b; };
const group = (title, ...rows) => h('fieldset', {}, h('legend', { text: title }), ...rows);
const row = (...kids) => h('div', { class: 'tool-row' }, ...kids);

/**
 * @param ctx { db, getSim, game: { timeScale, godMode, showDrives, lookedAt(), resetArena(), clearCreatures() }, hud }
 */
export function createWorldPanel(container, ctx) {
  const { db, game } = ctx;
  const sim = () => ctx.getSim();
  container.classList.add('world-tools');

  // Spawn.
  const species = h('select', { id: 'spawn-species' }, ...db.speciesList.map((s) => h('option', { value: s.id, text: s.name })));
  const faction = h('select', { id: 'spawn-faction' }, h('option', { value: '', text: 'own side' }), h('option', { value: 'player', text: 'as ally' }), h('option', { value: 'wild', text: 'as enemy' }));
  const count = h('input', { type: 'number', value: '1', min: '1', max: '10', style: 'width:52px' });
  const spawn = () => {
    const s = sim(), aim = s.aimDirection(), p = s.player.pos;
    for (let i = 0; i < Number(count.value || 1); i++) {
      const side = (i - (Number(count.value) - 1) / 2) * 1.6;
      s.spawn(species.value, {
        faction: faction.value || undefined,
        pos: [p[0] + aim[0] * 7 - aim[2] * side, 0, p[2] + aim[2] * 7 + aim[0] * side],
      });
    }
  };
  container.append(group('Spawn', row(species, faction, count, button('Spawn 7 m ahead', spawn, 'spawn-go'))));

  // Statuses.
  const statusList = db.effectList.filter((e) => e.kind === 'status' || e.kind === 'control');
  const status = h('select', { id: 'status-id' }, ...statusList.map((e) => h('option', { value: e.id, text: `${e.icon} ${e.name}` })));
  const target = h('select', { id: 'status-target' },
    h('option', { value: 'look', text: 'creature under reticle' }), h('option', { value: 'player', text: 'player' }),
    h('option', { value: 'allies', text: 'all allies' }), h('option', { value: 'enemies', text: 'all enemies' }));
  const targets = () => {
    const s = sim();
    if (target.value === 'player') return [s.player];
    if (target.value === 'look') { const t = game.lookedAt(); return t ? [t] : []; }
    return s.agents.filter((a) => a.state === 'active' && a.faction === (target.value === 'allies' ? 'player' : 'wild'));
  };
  const note = h('span', { class: 'muted' });
  const apply = () => {
    const list = targets();
    for (const b of list) applyStatus(db, b.rt, status.value, 1, { full: true });
    note.textContent = list.length ? `Applied to ${list.map((b) => b.card.name).join(', ')}` : 'No target: aim the reticle at a creature first, then press ` again.';
  };
  const clear = () => { for (const b of targets()) for (const s of activeStatuses(b.rt)) removeStatus(db, b.rt, s.id); };
  const fill = () => {
    const list = targets().filter((b) => b.kind === 'agent');
    for (const b of list) sim().fillEnergy(b);
    note.textContent = list.length ? `Payoff triggered for ${list.map((b) => b.card.name).join(', ')}` : 'No creature targeted.';
  };
  container.append(group('Statuses and payoffs', row(status, target, button('Apply at full strength', apply, 'status-apply'), button('Clear', clear)),
    row(button('Fill energy and trigger payoff (same target)', fill, 'energy-fill')), row(note)));

  // Sack.
  const sackSpecies = h('select', { id: 'sack-species' }, ...db.playerSpecies.map((s) => h('option', { value: s.id, text: s.name })));
  const sackNote = h('span', { class: 'muted' });
  const addToSack = () => { sackNote.textContent = sim().pack(sackSpecies.value) ? `Packed ${db.species[sackSpecies.value].name} on top.` : 'It does not fit: the sack is at capacity.'; };
  const patchBoxes = db.patchList.map((p) => {
    const box = h('input', { type: 'checkbox', id: `patch-${p.id}` });
    box.addEventListener('change', () => {
      const list = sim().sack.patches, i = list.indexOf(p.id);
      if (box.checked && i < 0) list.push(p.id); else if (!box.checked && i >= 0) list.splice(i, 1);
    });
    const label = h('label', {}, box, ` ${p.name} patch (+${p.containment} containment, +${p.capacity} weight)`);
    label.title = p.does || '';
    return label;
  });
  container.append(group('Sack',
    row(sackSpecies, button('Pack on top', addToSack, 'sack-add'), button('Empty the sack', () => { sim().sack.items.length = 0; sackNote.textContent = 'Emptied.'; }, 'sack-clear'),
      button('Default loadout', () => { game.packDefaultSack(); sackNote.textContent = 'Default loadout packed.'; }, 'sack-default')),
    row(...patchBoxes), row(sackNote)));

  // Zones.
  const zoneStatus = h('select', { id: 'zone-status' }, ...db.effectList.filter((e) => e.kind === 'status').map((e) => h('option', { value: e.id, text: `${e.icon} ${e.name}` })));
  const dropZone = () => {
    const s = sim(), aim = s.aimDirection(), p = s.player.pos;
    s.addZone({ statusId: zoneStatus.value, pos: [p[0] + aim[0] * 6, 0, p[2] + aim[2] * 6], radius: 2, ttl: 20 });
  };
  container.append(group('Status zones', row(zoneStatus, button('Drop a zone 6 m ahead (20 s)', dropZone, 'zone-drop'))));

  // Time and toggles.
  const scale = h('input', { type: 'range', min: '0', max: '3', step: '0.1', value: '1', id: 'time-scale' });
  const scaleOut = h('span', { class: 'lab-readout', text: '1.0x' });
  scale.addEventListener('input', () => { game.timeScale = Number(scale.value); scaleOut.textContent = `${game.timeScale.toFixed(1)}x${game.timeScale === 0 ? ' (paused)' : ''}`; });
  const check = (label, get, set, id) => {
    const box = h('input', { type: 'checkbox', id });
    box.checked = get();
    box.addEventListener('change', () => set(box.checked));
    return h('label', {}, box, ` ${label}`);
  };
  container.append(group('World',
    row(h('span', { text: 'Time scale' }), scale, scaleOut),
    row(
      check('Player takes no damage', () => game.godMode, (v) => { game.godMode = v; }, 'god-mode'),
      check('Show drives on name tags', () => game.showDrives, (v) => { game.showDrives = v; ctx.hud.setShowDrives(v); }, 'show-drives'),
      check('Shake the view on big reactions', () => game.shake, (v) => { game.shake = v; }, 'screen-shake'),
      check('Slow down for big reactions', () => game.slowMoments, (v) => { game.slowMoments = v; }, 'slow-moments'),
    ),
    row(h('span', { class: 'muted', text: 'Free runs are the older game with a default sack. They do not touch your home.' })),
    row(button('Free run by day', () => game.startRun('day'), 'run-day'), button('Free run by night', () => game.startRun('night'), 'run-night'), button('Empty test arena', () => game.testArena(), 'test-arena'), button('Go home', () => game.goHome(), 'go-home')),
    row(button('Home: +6 of everything', () => game.giveMaterials(), 'give-materials'), button('Home: have everything', () => game.unlockAll(), 'unlock-all')),
    row(button('Restart this run', () => game.resetArena(), 'reset-arena'), button('Remove all creatures and enemies', () => game.clearCreatures()),
      button('Heal player', () => { const p = sim().player; p.rt.hp = p.rt.maxHp; })),
  ));

  // Event log.
  const log = h('div', { class: 'event-log', id: 'event-log' });
  container.append(group('Event log', log));
  const lines = [];

  return {
    onEvent(e) {
      let line = null;
      if (e.type === 'reaction' && e.hitIds) line = `REACTION ${e.name} on ${e.targetName} (hit ${e.hitIds.length}, intensity ${e.intensity.toFixed(2)})`;
      else if (e.type === 'death') line = `${e.name} died`;
      else if (e.type === 'hit' && (e.damage + (e.absorbed || 0)) >= 0.5) line = `${e.sourceName || 'world'} -> ${e.targetName}: ${(e.damage + e.absorbed).toFixed(1)}${e.label ? ` (${e.label})` : ` x${e.mult.toFixed(2)}`}`;
      else if (e.type === 'hit' && e.evaded) line = `${e.targetName} evaded ${e.sourceName}`;
      else if (e.type === 'status' && e.froze) line = `${e.targetName} frozen solid`;
      else if (e.type === 'scoop') line = `scooped ${db.species[e.speciesId].name}${e.units > 1 ? ` (${e.units} units)` : ''}`;
      else if (e.type === 'payoff') line = `PAYOFF ${db.effects[e.id].name} for ${e.name}`;
      else if (e.type === 'chargedAttack') line = `${e.name} spends its charged attack`;
      else if (e.type === 'eat') line = `${e.name} eats ${e.units} of ${e.preyName} (+${e.gain.toFixed(1)} energy)`;
      else if (e.type === 'journal') line = e.kind === 'reaction' ? `JOURNAL ${db.effects[e.id].name}: ${e.tier}` : `JOURNAL field note: ${e.name}`;
      else if (e.type === 'gather') line = `gathered ${e.name}`;
      else if (e.type === 'net' && e.caught) line = `netted ${e.name}`;
      else if (e.type === 'run') line = `RUN starts (${e.time})`;
      else if (e.type === 'sack') {
        if (e.kind === 'reaction') line = `SACK REACTION ${db.effects[e.id].name}: ${e.name} with ${e.other} (hurt ${e.hurt.length}${e.lost.length ? `, lost ${e.lost.join(', ')}` : ''})`;
        else if (e.kind === 'escape') line = `SACK ${e.name} escaped (${e.reason}${e.from ? ` of ${e.from}` : ''})`;
        else if (e.kind === 'eaten') line = `SACK ${e.predator} ate ${e.prey}`;
        else if (e.kind === 'payoff') line = `SACK payoff ${db.effects[e.id].name} for ${e.name}`;
        else if (e.kind === 'ate') line = `player ate ${e.name}`;
        else if (e.kind === 'died') line = `SACK ${e.name} died`;
        else if (e.kind === 'full') line = `sack full: ${e.name} left out`;
      }
      if (!line) return;
      lines.push(`${e.time.toFixed(1).padStart(6)}  ${line}`);
      if (lines.length > 60) lines.shift();
    },
    tick() { if (!container.hidden) { const t = lines.join('\n'); if (log.textContent !== t) { log.textContent = t; log.scrollTop = log.scrollHeight; } } },
  };
}
