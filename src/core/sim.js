// The world simulation: a headless, seeded, fixed-step model of the player, creatures,
// enemies, projectiles and status zones. The renderer only reads this state; tests step it
// directly. Positions are [x, y, z] with y up and the ground at y = 0.

import { decode, baseVariant, playerCard, typeMultiplier } from './decoder.js';
import {
  createRuntime, setCard, makeHit, statusHit, resolveHit, tickRuntime, speedMultiplier, canAct,
  statusStrength, activeStatuses, dealDamage, removeStatus,
} from './combat.js';
import { scoreDrives, chooseDrive } from './drives.js';
import { proximity, addEnergy, applyPayoff, applyBuff, tickBuffs, empowerHit, multiplySwarm, sizeMultiplier, isCloaked } from './energy.js';
import { createSack, makeItem, addItem, tuckItem, removeItem, whyNot, addMaterial, shuffle, hand, stow, feedSack, bestFuel, speedFactor, stepSack } from './sack.js';
import { createMoves } from './moves.js';
import { startRun, stepWild, gather, feedSources, sourceSimilarity, terrainAt } from './wild.js';
import { stepYard } from './yard.js';
import { witnessReaction } from './journal.js';
import { keepOut, floorUnder, inside, wayOut } from './solids.js';
import { goingAt, heldBySlope } from './trip/ground.js';
import { createRng } from './rng.js';

export const FIXED_DT = 1 / 60;

const d2 = (a, b) => Math.hypot(a[0] - b[0], a[2] - b[2]);
const d3 = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);

export function createSim(db, { seed = 1, variants = {}, journal = null } = {}) {
  const T = db.tuning;
  const sim = {
    db, variants, rng: createRng(seed), time: 0, nextId: 1,
    player: null, agents: [], zones: [], projectiles: [], events: [],
    contactTimer: 0, pending: [],
    sack: null, pendingShuffles: 0,
    solids: [], // what nobody can walk through, set by the place
    journal, wild: null, yard: null, mode: null, eye: null, lantern: null, netCd: 0, listeners: [],
  };

  const newSack = () => Object.assign(createSack(), { fuel: T.sack.fuelStart });
  sim.sack = newSack();

  // ---- Construction -----------------------------------------------------------------------

  function makePlayer() {
    const card = playerCard(db);
    return {
      id: 0, kind: 'player', faction: 'player', speciesId: 'player', card, rt: createRuntime(db, card),
      pos: [0, 0, 0], vel: [0, 0, 0], yaw: 0, pitch: 0, onGround: true, radius: T.player.radius,
      state: 'active', respawn: 0, burrowed: false, zapCd: 0,
      attackCd: 0, nature: null, // nature: what the player took on by eating a creature
    };
  }
  sim.player = makePlayer();

  // A strain is looked up by its variant id; a species' base strain has the species id.
  // The list of strains belongs to the save. A test mode may use kinds that are not in it, and does not add them.
  const variantFor = (species, variantId) => (variantId && variants[variantId]) || (sim.mode ? baseVariant(species) : (variants[species.id] ||= baseVariant(species)));
  const bodyRadius = (card) => (card.body.swarmSize > 1 ? card.stats.size * (0.8 + 0.9 * Math.sqrt(card.body.swarmSize)) : card.stats.size);

  /** Add a creature or enemy to the world. `faction` defaults to the species' own. */
  sim.spawn = (speciesId, { faction, pos = [0, 0, 0], home = null, state = 'active', card: givenCard = null, rt = null, variantId = null } = {}) => {
    const species = db.species[speciesId];
    const card = givenCard || decode(db, species, variantFor(species, variantId));
    const a = {
      id: sim.nextId++, kind: 'agent', speciesId, variantId: variantId || speciesId, faction: faction || species.faction, card,
      rt: rt || createRuntime(db, card), pos: pos.slice(), vel: [0, 0, 0], yaw: 0, radius: bodyRadius(card),
      state, home: home ? home.slice() : pos.slice(),
      drive: 'idle', driveTarget: null, scores: null, driveTimer: sim.rng.range(0, T.drives.tick),
      attackCd: 0, lastAttack: -99, burrowed: false, trailTimer: sim.rng.range(0, T.combat.puddleInterval),
      throwCharge: 1, zapCd: 0, feedRate: 0,
      windup: null,        // an attack on its way: { t, total, target }
      move: null, moveCd: sim.rng.range(0.3, 1) * (card.move ? card.move.cooldown : 0), // its signature move (moves.js)
      out: null, homing: false, // seconds since it left the sack, and whether it is on its way back
    };
    sim.agents.push(a);
    return a;
  };

  /** Re-decode every creature of a species after its variant changed (debug lab). */
  sim.refreshSpecies = (speciesId) => {
    const species = db.species[speciesId];
    for (const a of sim.agents) {
      if (a.speciesId !== speciesId) continue;
      setCard(a.rt, decode(db, species, variantFor(species, a.variantId)));
      a.card = a.rt.card;
      a.radius = bodyRadius(a.card);
    }
    for (const it of sim.sack.items) {
      if (it.speciesId !== speciesId) continue;
      setCard(it.rt, decode(db, species, variantFor(species, it.variantId)));
      it.card = it.rt.card;
    }
  };

  // ---- Queries ----------------------------------------------------------------------------

  const alive = (b) => b.state === 'active' && !b.rt.dead;
  sim.bodies = () => [sim.player, ...sim.agents].filter(alive);
  sim.byId = (id) => (id === 0 ? sim.player : sim.agents.find((a) => a.id === id));
  // Three sides: the player's, the wild's enemies, and neutral wild creatures that fight no one.
  const hostile = (a, b) => a.faction !== b.faction && a.faction !== 'neutral' && b.faction !== 'neutral';
  const grounded = (b) => (b.kind === 'player' ? b.pos[1] < 0.5 : b.card.body.locomotion !== 'fly' && !b.burrowed);
  const center = (b) => [b.pos[0], b.pos[1] + (b.kind === 'player' ? 0.9 : b.radius), b.pos[2]];
  // A swarm's stats describe the whole group; one unit is worth an equal share of its health.
  const unitHealth = (a) => a.card.stats.health / a.card.body.swarmSize;
  sim.unitsAlive = (a) => (a.card.body.swarmSize > 1 ? Math.max(1, Math.ceil(a.rt.hp / unitHealth(a) - 1e-9)) : 1);
  const sizeOf = (b) => b.card.stats.size * sizeMultiplier(b.rt);
  const unitsFraction = (a) => (a.card.body.swarmSize > 1 ? sim.unitsAlive(a) / a.card.body.swarmSize : 1);

  const inMist = (b) => sim.zones.some((z) => z.kind === 'mist' && d2(z.pos, b.pos) <= z.radius);
  function revealed(b) {
    for (const o of sim.bodies()) {
      if (o !== b && statusStrength(o.rt, 'glowing') > 0 && d2(o.pos, b.pos) <= T.combat.glowRevealRange) return true;
    }
    return !!sim.lantern && d2(sim.lantern.pos, b.pos) <= T.combat.glowRevealRange;
  }
  /** Can `a` pick `b` as a target right now? */
  function targetable(a, b) {
    if (!alive(b) || b === a) return false;
    if ((b.burrowed || (isCloaked(b.rt) && hostile(a, b))) && !revealed(b)) return false;
    if ((inMist(a) || inMist(b)) && d2(a.pos, b.pos) > T.combat.mistSightRange) return false;
    return true;
  }
  sim.targetable = targetable;

  // ---- Events and damage ------------------------------------------------------------------

  const emit = (e) => { e.time = sim.time; sim.events.push(e); for (const f of sim.listeners) f(e); return e; };
  sim.emit = emit;

  /** The journal records reactions the player was close enough to see. */
  function witness(effectId, a, b, pos) {
    if (!sim.journal || sim.mode) return; // the test modes leave the save alone
    if (pos && d2(pos, sim.player.pos) > T.journal.witnessRange) return;
    const res = witnessReaction(db, sim.journal, effectId, a, b);
    if (res.changed) emit({ type: 'journal', kind: 'reaction', id: effectId, tier: res.tier });
  }
  sim.drainEvents = () => { const e = sim.events; sim.events = []; return e; };

  function kill(body, source) {
    if (body.state === 'dead') return;
    emit({ type: 'death', id: body.id, name: body.card.name, speciesId: body.speciesId, pos: body.pos.slice(), faction: body.faction, by: source ? source.id : null });
    if (body.kind === 'player') {
      body.state = 'down';
      body.respawn = T.player.respawnSeconds;
      emit({ type: 'playerDown' });
      // In a run, going down ends it: the sack drops where the player fell.
      if (sim.wild && !sim.wild.ended) {
        sim.wild.ended = 'death';
        sim.droppedSack = { pos: [body.pos[0], 0, body.pos[2]] };
        emit({ type: 'runEnd', outcome: 'death', pos: body.pos.slice() });
      }
    } else {
      body.state = 'dead';
    }
  }

  /** Damage that is not a hit (reaction bursts, chains): no type multiplier, no status. */
  function flatDamage(body, full, source, label, side = null) {
    if (!alive(body)) return;
    // A reaction hurts everyone it reaches, but the side that set it off, and bystanders, get less of it.
    const amount = full * (side === body.faction || body.faction === 'neutral' ? T.combat.ownReaction : 1);
    const res = dealDamage(body.rt, amount);
    if (body === sim.player && res.taken + res.absorbed > 0) sim.pendingShuffles += T.sack.hitShuffles;
    emit({ type: 'hit', targetId: body.id, targetName: body.card.name, sourceId: source ? source.id : null, sourceName: source ? source.card.name : null, damage: res.taken, absorbed: res.absorbed, mult: 1, pos: center(body), label });
    if (res.killed) kill(body, source);
  }

  /** Resolve a hit on a body, then apply everything that follows from it in the world. */
  function applyHit(target, hit, source) {
    if (!alive(target)) return null;
    const unitsBefore = target.kind === 'agent' ? sim.unitsAlive(target) : 0;
    const res = resolveHit(db, target.rt, hit, sim.rng);
    if (target === sim.player && res.damage + res.absorbed > 0) sim.pendingShuffles += T.sack.hitShuffles;
    if (hit.damage > 0 || res.evaded) {
      emit({ type: 'hit', targetId: target.id, targetName: target.card.name, sourceId: source ? source.id : null, sourceName: source ? source.card.name : null, damage: res.damage, absorbed: res.absorbed, mult: res.mult, evaded: res.evaded, kind: hit.kind, label: hit.label, pos: center(target) });
    }
    for (const a of res.applied) emit({ type: 'status', targetId: target.id, targetName: target.card.name, id: a.id, strength: a.strength, froze: a.froze, pos: center(target) });
    if (res.reactionPoint) emit({ type: 'check', composition: res.reactionPoint.composition, intensity: res.reactionPoint.intensity, fired: res.reaction ? res.reaction.id : null });
    if (res.reaction) lightFuse(res.reaction, target, hit, source, res.reactionPoint);

    // Charged: the next contact zaps. A melee hit is a contact in both directions.
    if (hit.kind === 'melee' && source && alive(source) && !res.evaded) {
      zap(target, source);
      if (!hit.statusIds.includes('charged')) zap(source, target);
    }
    // Predators gain energy from eating smaller creatures: each unit their bite finishes off.
    if (source && alive(source) && source.card.isPredator && target.kind === 'agent' && (hit.kind === 'melee' || hit.kind === 'impact')
      && sizeOf(target) < sizeOf(source)) {
      const eaten = unitsBefore - (res.killed ? 0 : sim.unitsAlive(target));
      if (eaten > 0) {
        const gain = T.energy.predationPerIntensity * target.card.intensity * (eaten / target.card.body.swarmSize);
        emit({ type: 'eat', id: source.id, name: source.card.name, preyName: target.card.name, units: eaten, gain, pos: center(source) });
        if (addEnergy(db, source.rt, gain)) firePayoff(source);
      }
    }
    if (res.killed) kill(target, source);
    return res;
  }
  sim.applyHit = applyHit;

  // ---- Energy and payoffs -----------------------------------------------------------------

  function firePayoff(a) {
    const id = applyPayoff(db, a.rt);
    emit({ type: 'payoff', id, agentId: a.id, name: a.card.name, pos: center(a) });
    if (id !== 'multiply' || a.kind !== 'agent') return;
    const n = a.card.body.swarmSize;
    if (n > 1) {
      multiplySwarm(db, a.rt); // swarms add units, up to a cap
    } else {
      // Single creatures split into two: a full member of the same variant.
      const copy = sim.spawn(a.speciesId, { faction: a.faction, variantId: a.variantId, pos: [a.pos[0] + a.radius * 2, a.pos[1], a.pos[2]], home: a.home });
      copy.rt.hp = copy.rt.maxHp * (a.rt.hp / a.rt.maxHp);
      copy.isCopy = true;
    }
  }
  /** Debug: fill a creature's energy and fire its payoff now. */
  sim.fillEnergy = (a) => { if (alive(a) && a.kind === 'agent' && a.card.payoff) { a.rt.energy = a.card.energyCapacity; firePayoff(a); } };

  function zap(carrier, victim) {
    const s = statusStrength(carrier.rt, 'charged');
    if (s <= 0 || carrier.zapCd > 0 || !alive(victim)) return;
    const innate = carrier.card.permanentStatuses.includes('charged');
    if (innate) carrier.zapCd = 1; else removeStatus(db, carrier.rt, 'charged');
    const anchor = db.effects.charged.anchor;
    applyHit(victim, {
      kind: 'contact', sourceId: carrier.id, damage: db.effects.charged.params.zapDamage * s, attackerComp: null,
      statusIds: [], aspect: anchor, strength: s, statusGain: 0, full: false, label: 'zap',
    }, carrier);
  }

  /** Do something a little later. Reactions happen in beats, so that cause and effect can be seen. */
  const later = (seconds, run) => sim.pending.push({ at: sim.time + seconds, run });
  function stepPending() {
    const due = sim.pending.filter((x) => x.at <= sim.time);
    if (!due.length) return;
    sim.pending = sim.pending.filter((x) => x.at > sim.time);
    for (const x of due) x.run();
  }

  /** A reaction first builds up on its target, which is held in place, and then goes off. */
  function lightFuse(effect, target, hit, source, point) {
    const seconds = T.combat.reactionFuse;
    if (target.kind === 'agent') target.rt.stun = Math.max(target.rt.stun, seconds);
    // The patch that set it off is used up if the reaction consumes its status.
    const zone = hit.zoneId != null ? sim.zones.find((x) => x.id === hit.zoneId) : null;
    if (zone && effect.removes.includes(zone.statusId)) zone.ttl = Math.min(zone.ttl, seconds);
    emit({ type: 'fuse', id: effect.id, power: point.power, seconds, pos: center(target), targetId: target.id, sourceId: source ? source.id : null });
    const with_ = source ? source.card.speciesName : zone ? `a patch of ${db.effects[zone.statusId].name}` : null;
    const side = source ? source.faction : zone ? zone.side : null;
    later(seconds, () => applyReaction(effect, target, source, point, with_, side));
  }

  /** World effects of a reaction, read from its data. No species or reaction ids in here. */
  function applyReaction(effect, target, source, point, partner, side) {
    const P = effect.params;
    const pos = target.pos.slice(), power = point.power;
    const ev = { type: 'reaction', power, id: effect.id, name: effect.name, pos: center(target), targetId: target.id, targetName: target.card.name, sourceId: source ? source.id : null, composition: point.composition, intensity: point.intensity, chain: [], hitIds: [] };
    emit(ev);
    witness(effect.id, target.card.speciesName, partner, pos);

    if (P.chain) {
      // Jump to every target carrying one of the chain statuses within range; zones carrying
      // them conduct, so a chain runs through puddles to whatever stands in them.
      const carries = (b) => P.chain.statuses.some((id) => statusStrength(b.rt, id) > 0);
      const seenBodies = new Set([target]);
      const seenZones = new Set();
      const queue = [{ pos: center(target), flat: pos, r: target.radius, depth: 0 }];
      const struck = [{ body: target, wait: 0 }];
      while (queue.length) {
        const node = queue.shift();
        for (const z of sim.zones) {
          if (seenZones.has(z) || z.kind !== 'status' || !P.chain.statuses.includes(z.statusId)) continue;
          if (d2(node.flat, z.pos) - node.r - z.radius > P.chain.range) continue;
          seenZones.add(z);
          ev.chain.push([node.pos, [z.pos[0], 0.1, z.pos[2]], node.depth * T.combat.chainStep]);
          queue.push({ pos: [z.pos[0], 0.1, z.pos[2]], flat: z.pos, r: z.radius, depth: node.depth + 1 });
        }
        for (const b of sim.bodies()) {
          if (seenBodies.has(b) || b === source) continue;
          const inZone = node.r > 0 && grounded(b) && [...seenZones].some((z) => d2(z.pos, b.pos) <= z.radius + b.radius * 0.5);
          if (!(carries(b) || inZone)) continue;
          if (d2(node.flat, b.pos) - node.r - b.radius > P.chain.range) continue;
          seenBodies.add(b);
          ev.chain.push([node.pos, center(b), node.depth * T.combat.chainStep]);
          struck.push({ body: b, wait: (node.depth + 0.5) * T.combat.chainStep });
          queue.push({ pos: center(b), flat: b.pos, r: b.radius, depth: node.depth + 1 });
        }
      }
      // It arrives at each one in turn.
      for (const { body: b, wait } of struck) {
        ev.hitIds.push(b.id);
        const strike = () => { if (!alive(b)) return; b.rt.stun = Math.max(b.rt.stun, P.chain.stun); flatDamage(b, P.chain.damage * power, source, effect.name, side); };
        if (wait > 0) later(wait, strike); else strike();
      }
    }
    if (P.blast) {
      for (const b of sim.bodies()) {
        const d = d2(pos, b.pos) - b.radius;
        if (d > P.blast.radius) continue;
        ev.hitIds.push(b.id);
        if (b !== target) knock(b, pos, P.blast.knockback);
        flatDamage(b, P.blast.damage * power, source, effect.name, side);
      }
    }
    if (P.bonusDamage) { ev.hitIds.push(target.id); flatDamage(target, P.bonusDamage * power, source, effect.name, side); }
    if (P.mist) sim.addZone({ kind: 'mist', pos, radius: P.mist.radius, ttl: P.mist.seconds, airborne: true });
    if (P.cloud) sim.addZone({ kind: 'status', statusId: P.cloud.status, pos, radius: P.cloud.radius, ttl: P.cloud.seconds, strength: P.cloud.strength, airborne: true, side });
  }

  /** Throw a body back from a point, unless it is too solid for that. */
  function knock(b, from, speed) {
    if (b.card.innateTraits.some((t) => db.traits[t]?.noKnockback)) return;
    const dx = b.pos[0] - from[0], dz = b.pos[2] - from[2], l = Math.hypot(dx, dz) || 1;
    b.vel[0] += (dx / l) * speed; b.vel[2] += (dz / l) * speed;
    if (b.kind === 'player') { b.vel[1] = Math.max(b.vel[1], 3); b.onGround = false; } else b.rt.stun = Math.max(b.rt.stun, T.combat.knockStun);
  }

  // ---- Zones ------------------------------------------------------------------------------

  /** A status zone (fire patch, puddle, toxic cloud) or a mist cloud. */
  sim.addZone = ({ kind = 'status', statusId = null, pos, radius = 1.5, strength = 1, ttl = 10, airborne = false, ownerSpecies = null, side = null }) => {
    const z = { id: sim.nextId++, kind, statusId, pos: [pos[0], 0, pos[2]], radius, strength, ttl, life: ttl, airborne, ownerSpecies, side, hitTimer: 0 };
    sim.zones.push(z);
    return z;
  };

  function stepZones(dt) {
    for (const z of sim.zones) {
      z.ttl -= dt;
      if (z.kind !== 'status' || z.ttl <= 0) continue;
      z.hitTimer -= dt;
      if (z.hitTimer > 0) continue;
      z.hitTimer = T.combat.zoneHitInterval;
      for (const b of sim.bodies()) {
        if (z.ttl <= 0) break;
        if (!(z.airborne || grounded(b))) continue;
        if (d2(z.pos, b.pos) > z.radius + b.radius * 0.5) continue;
        // Touching a zone counts as a hit with no damage, using the zone's status and strength.
        applyHit(b, { ...statusHit(db, z.statusId, z.strength), zoneId: z.id }, null);
      }
    }
    sim.zones = sim.zones.filter((z) => z.ttl > 0);
  }

  /** Things that happen when two bodies touch: statuses spreading, cold bodies draining Light. */
  function stepContacts(dt) {
    sim.contactTimer -= dt;
    if (sim.contactTimer > 0) return;
    sim.contactTimer = T.combat.contactInterval;
    const bodies = sim.bodies();
    for (const a of bodies) {
      for (const b of bodies) {
        if (a === b || !alive(a) || !alive(b) || a.burrowed || b.burrowed) continue;
        if (Math.abs(a.pos[1] - b.pos[1]) > 1) continue;
        if (d2(a.pos, b.pos) > a.radius + b.radius + T.combat.contactRange) continue;
        for (const s of activeStatuses(a.rt)) {
          const P = db.effects[s.id].params || {};
          const spreads = (P.spreadsToStatus || []).some((id) => statusStrength(b.rt, id) > 0)
            || (P.spreadsToTrait || []).some((t) => b.card.innateTraits.includes(t))
            || (P.sticksToSmaller && b.card.stats.size < a.card.stats.size * P.sticksToSmaller);
          if (spreads && statusStrength(b.rt, s.id) < 0.99) {
            applyHit(b, statusHit(db, s.id, s.strength, { kind: 'contact', sourceId: a.id }), a);
          }
        }
        // Cold body: slowly drains Light from what it touches (Light-heavy statuses fade faster).
        for (const t of a.card.innateTraits) {
          const drain = db.traits[t]?.drainsLight;
          if (!drain) continue;
          for (const id of Object.keys(b.rt.statuses)) {
            if (db.effects[id].anchor[1] < 0.5) continue;
            b.rt.statuses[id].strength -= drain * T.combat.contactInterval;
            if (b.rt.statuses[id].strength <= 0) delete b.rt.statuses[id];
          }
          if (b.card.dominant === 'L') b.rt.energy = Math.max(0, b.rt.energy - drain * T.combat.contactInterval * 4);
        }
      }
    }
  }

  // ---- Player -----------------------------------------------------------------------------

  /** Unit aim vector from the player's yaw and pitch. Yaw 0 looks along +z. */
  sim.aimDirection = () => {
    const p = sim.player, cp = Math.cos(p.pitch);
    return [Math.sin(p.yaw) * cp, Math.sin(p.pitch), Math.cos(p.yaw) * cp];
  };

  function stepPlayer(dt, input) {
    const p = sim.player, P = T.player;
    if (p.state === 'down') {
      p.respawn -= dt;
      if (p.respawn <= 0 && !sim.wild) { // Outside a run (test arena) the player simply gets back up.
        const fresh = makePlayer();
        fresh.yaw = p.yaw; fresh.pitch = p.pitch;
        sim.player = fresh;
        emit({ type: 'playerRespawn' });
      }
      return;
    }
    p.zapCd = Math.max(0, p.zapCd - dt);
    p.attackCd = Math.max(0, p.attackCd - dt);
    if (p.nature && (p.nature.time -= dt) <= 0) endNature(p);
    tickRuntime(db, p.rt, dt);
    tickBuffs(db, p.rt, dt);
    if (p.rt.dead) { kill(p, null); return; }
    if (input.yaw != null) p.yaw = input.yaw;
    if (input.pitch != null) p.pitch = input.pitch;

    const fx = Math.sin(p.yaw), fz = Math.cos(p.yaw);
    let mx = fx * (input.forward || 0) + -fz * (input.strafe || 0);
    let mz = fz * (input.forward || 0) + fx * (input.strafe || 0);
    const ml = Math.hypot(mx, mz);
    if (ml > 1) { mx /= ml; mz /= ml; }
    const sm = speedMultiplier(db, p.rt);
    const speed = (input.sprint ? P.sprintSpeed : P.walkSpeed) * sm * speedFactor(db, sim.sack);
    const slides = statusStrength(p.rt, 'oiled') > 0;
    const k = Math.min(1, (slides ? T.world.oiledAccel : 30) * dt);
    // With the free camera the body turns to where it walks, or for a moment to what it strikes or aims at.
    if (sim.yard || sim.mode?.free) {
      p.face ??= p.yaw; p.hold = Math.max(0, (p.hold || 0) - dt);
      const want = p.aiming ? p.yaw : p.hold > 0 ? p.holdYaw : ml > 0.1 ? Math.atan2(mx, mz) : p.face, off = Math.atan2(Math.sin(want - p.face), Math.cos(want - p.face));
      p.face += off * Math.min(1, P.turnRate * dt);
    } else p.face = null;
    // Out on a trip the land goes up and down (trip/ground.js). Heights count from the ground, so on the way up a slope `pos[1]` stays 0.
    const land = sim.ground, C = land && db.lands.relief, going = land && ml > 0.05 ? goingAt(land, C.climb, p.pos[0], p.pos[2], mx / Math.max(ml, 0.05), mz / Math.max(ml, 0.05)) : 1;
    p.vel[0] += (mx * speed * going - p.vel[0]) * k;
    p.vel[2] += (mz * speed * going - p.vel[2]) * k;
    if (land) heldBySlope(land, C.steep, p.pos[0], p.pos[2], p.vel);
    const stood = land ? land.heightAt(p.pos[0], p.pos[2]) : 0, x0 = p.pos[0], z0 = p.pos[2];
    if (input.jump && p.onGround && sm > 0) { p.vel[1] = P.jumpSpeed; p.onGround = false; }
    p.vel[1] -= P.gravity * dt;
    const from = p.pos[1];
    for (let i = 0; i < 3; i++) p.pos[i] += p.vel[i] * dt;
    if (land) { const fell = stood - land.heightAt(p.pos[0], p.pos[2]), way = Math.hypot(p.pos[0] - x0, p.pos[2] - z0); if (!p.onGround || fell > way * C.steep * 1.15 + 0.002) p.pos[1] += fell; } // over an edge, or in the air: the ground falls away
    const floor = floorUnder(sim.solids, p.pos, from);
    if (p.pos[1] <= floor) { p.pos[1] = floor; p.vel[1] = 0; p.onGround = true; } else if (p.pos[1] > floor + 0.1) p.onGround = false;
    keepOut(sim.solids, p.pos, p.radius, { vel: p.vel, bed: true });
    clampToArena(p);
  }

  /** Turn the body to a side for a moment, whichever way it walks. */
  sim.facePlayer = (yaw, seconds = 0.45) => { sim.player.holdYaw = yaw; sim.player.hold = seconds; };

  function clampToArena(b) {
    if (sim.mode?.world) return; // the big wild has no edge
    const h = T.world.arenaHalfSize;
    b.pos[0] = Math.max(-h, Math.min(h, b.pos[0]));
    b.pos[2] = Math.max(-h, Math.min(h, b.pos[2]));
  }

  /** Throw a creature of a species from the player's hand along the aim. charge is 0.5 to 1. */
  sim.throwCreature = (speciesId, charge = 1, from = {}) => {
    const p = sim.player, P = T.player, C = T.combat;
    if (p.state !== 'active' || !canAct(p.rt)) return null;
    const c = Math.max(C.throwChargeMin, Math.min(C.throwChargeMax, charge));
    const aim = sim.aimDirection();
    let dir = [aim[0], aim[1] + P.throwLift, aim[2]];
    const l = Math.hypot(...dir);
    dir = dir.map((x) => x / l);
    const speed = P.throwSpeedMin + (P.throwSpeedMax - P.throwSpeedMin) * ((c - C.throwChargeMin) / (C.throwChargeMax - C.throwChargeMin));
    const a = sim.spawn(speciesId, {
      faction: 'player', state: 'thrown', card: from.card, rt: from.rt, variantId: from.variantId,
      pos: [p.pos[0] + aim[0] * 0.6, p.pos[1] + 1.4, p.pos[2] + aim[2] * 0.6],
    });
    if (from.isCopy) a.isCopy = true;
    a.vel = sim.eye ? tossSpeed(a.pos, sim.throwLanding(), 0) : dir.map((x) => x * speed);
    a.throwCharge = c * (from.warm || 1);
    a.warm = from.warm || 1;
    a.out = 0;
    emit({ type: 'throw', id: a.id, speciesId });
    return a;
  };

  /** The speed that carries something from `from` to a spot in `seconds` (0: as long as suits the distance). */
  const tossSpeed = (from, at, seconds) => { const s = seconds || 0.42 + 0.02 * d2(from, at); return [(at[0] - from[0]) / s, -from[1] / s + 0.5 * T.player.gravity * s, (at[2] - from[2]) / s]; };
  /** Toss a creature so that it lands on a spot after `seconds` in the air. */
  sim.tossTo = (item, at, seconds) => {
    const p = sim.player, from = [p.pos[0], p.pos[1] + 1.4, p.pos[2]];
    if (p.state !== 'active') return null;
    const a = sim.spawn(item.speciesId, { faction: 'player', state: 'thrown', card: item.card, rt: item.rt, variantId: item.variantId, pos: from });
    a.vel = tossSpeed(from, at, seconds);
    a.throwCharge = 1; a.out = 0;
    emit({ type: 'throw', id: a.id, speciesId: item.speciesId });
    return a;
  };

  /** Where a throw at this charge would land, for the aim marker. */
  sim.throwLanding = (charge = 1) => {
    const p = sim.player, P = T.player, C = T.combat;
    const aim = sim.aimDirection();
    if (sim.eye) { // seen from higher up, a throw goes to the spot under the reticle
      if (sim.ground) { // down along the look until it meets the land
        const E = sim.eye, G = sim.ground, h0 = G.heightAt(p.pos[0], p.pos[2]) + p.pos[1], from = [p.pos[0] - Math.cos(p.yaw) * E.side, h0 + E.height, p.pos[2] + Math.sin(p.yaw) * E.side], flat = Math.hypot(aim[0], aim[2]) || 1; let d = 0.3; const most = E.far / flat;
        while (d < most && from[1] + aim[1] * d > G.heightAt(from[0] + aim[0] * d, from[2] + aim[2] * d)) d += 0.35;
        d = Math.max(E.near / flat, Math.min(d, most)); const q = [from[0] + aim[0] * d, 0, from[2] + aim[2] * d]; keepOut(sim.solids, q, 0.4); q[1] = 0; return q;
      }
      const E = sim.eye, d = Math.min(E.far, aim[1] < -0.01 ? (E.height * Math.cos(p.pitch)) / -aim[1] : E.far), s = E.side;
      const v = [Math.sin(p.yaw) * d - Math.cos(p.yaw) * s, Math.cos(p.yaw) * d + Math.sin(p.yaw) * s], k = Math.max(1, E.near / Math.hypot(...v));
      const q = [p.pos[0] + v[0] * k, 0, p.pos[2] + v[1] * k]; keepOut(sim.solids, q, 0.4); q[1] = 0; return q;
    }
    let dir = [aim[0], aim[1] + P.throwLift, aim[2]];
    const l = Math.hypot(...dir);
    dir = dir.map((x) => x / l);
    const c = Math.max(C.throwChargeMin, Math.min(C.throwChargeMax, charge));
    const speed = P.throwSpeedMin + (P.throwSpeedMax - P.throwSpeedMin) * ((c - C.throwChargeMin) / (C.throwChargeMax - C.throwChargeMin));
    const vy = dir[1] * speed, y0 = p.pos[1] + 1.4;
    const t = (vy + Math.sqrt(vy * vy + 2 * P.gravity * y0)) / P.gravity;
    const at = (s) => [p.pos[0] + aim[0] * 0.6 + dir[0] * speed * s, y0 + vy * s - 0.5 * P.gravity * s * s, p.pos[2] + aim[2] * 0.6 + dir[2] * speed * s];
    // Something solid in the way: it drops down in front of it.
    for (let s = 0; sim.solids.length && s < t; s += 0.03) { const q = at(s); if (inside(sim.solids, q, 0.2)) { q[1] = 0; keepOut(sim.solids, q, 0.4); return q; } }
    const end = at(t);
    return [end[0], 0, end[2]];
  };

  /** The kinds that are out of the sack but still belong to it: their pocket stays theirs. */
  const outKinds = () => sim.agents.filter((a) => a.faction === 'player' && a.out != null && !a.rt.dead).map((a) => a.speciesId);
  /** Put a creature under the pile. Says why if there is no room. */
  function takeIn(item) {
    const no = whyNot(db, sim.sack, item, outKinds());
    if (no) { emit({ type: 'sack', kind: 'full', name: item.card.name, why: no }); return false; }
    return tuckItem(db, sim.sack, item, outKinds());
  }
  function comeBack(a, self) {
    if (!takeIn(makeItem(sim.sack, a.speciesId, a.card, a.rt, { isCopy: !!a.isCopy, variantId: a.variantId }))) return false;
    a.state = 'scooped'; a.move = null; a.windup = null;
    const units = sim.unitsAlive(a);
    emit({ type: 'scoop', id: a.id, speciesId: a.speciesId, name: a.card.name, units, members: Math.max(1, Math.floor(units / a.card.body.swarmSize)), isCopy: !!a.isCopy, pos: a.pos.slice(), self });
    return true;
  }

  /** Scoop up the player's creatures within reach. Returns the creatures taken out of the world. */
  sim.scoop = () => {
    const p = sim.player, taken = [];
    if (p.state !== 'active') return taken;
    for (const a of sim.agents) {
      if (a.faction !== 'player' || a.state !== 'active' || a.rt.dead) continue;
      if (d2(a.pos, p.pos) > T.player.scoopRange + a.radius) continue;
      if (comeBack(a, false)) taken.push(a);
    }
    return taken;
  };
  /** The way home: whoever is out and not too far behind hops into the sack at the gate. */
  sim.gatherIn = (range) => { for (const a of sim.agents) if (a.faction === 'player' && a.state === 'active' && !a.rt.dead && d2(a.pos, sim.player.pos) <= range) comeBack(a, true); };
  /** Whistle: every creature that is out runs back to the player. Returns how many heard it. */
  sim.recall = () => {
    let n = 0;
    for (const a of sim.agents) if (a.faction === 'player' && a.state === 'active' && !a.rt.dead && !a.homing) { a.homing = true; a.homeTime = 0; if (a.out == null) a.out = 0; n++; }
    emit({ type: 'recall', count: n });
    return n;
  };

  // ---- The sack --------------------------------------------------------------------------

  /** Pack a fresh creature of a species into the sack (home packing arrives in M7). */
  sim.pack = (id) => {
    const speciesId = variants[id] ? variants[id].speciesId : id;
    const species = db.species[speciesId];
    const card = decode(db, species, variantFor(species, id));
    const item = makeItem(sim.sack, speciesId, card, createRuntime(db, card), { variantId: id });
    return addItem(db, sim.sack, item) ? item : null;
  };
  /**
   * Throw the creature in one slot of the hand along the aim. The next one then climbs up into
   * that slot. Returns the creature, or null if the slot is empty or it is too soon.
   */
  sim.deployOne = (slot, charge = 0.75) => {
    const p = sim.player, item = hand(db, sim.sack)[slot];
    if (!item || p.state !== 'active' || !canAct(p.rt) || sim.sack.deployCd > 0) return null;
    sim.sack.deployCd = T.sack.deployCooldown;
    removeItem(sim.sack, item);
    return sim.throwCreature(item.speciesId, charge, item);
  };
  /** Swap a creature in the hand for the next one: it goes back under the pile. */
  sim.stow = (slot) => { const item = stow(db, sim.sack, slot); if (item) emit({ type: 'sack', kind: 'stowed', name: item.card.name }); return item; };
  /** Feed the sack a portion of what has been gathered (whatever it likes best, if none is named). */
  sim.feed = (materialId = bestFuel(db, sim.sack)) => {
    const res = materialId ? feedSack(db, sim.sack, materialId) : null;
    if (!res) return null;
    emit({ type: 'sack', kind: 'fed', id: materialId, name: db.materials[materialId].name });
    for (const it of res.charged) {
      const id = applyPayoff(db, it.rt);
      emit({ type: 'sack', kind: 'payoff', id, name: it.card.name });
      if (id === 'multiply') copyInSack(it);
    }
    return materialId;
  };

  function endNature(p) {
    p.nature = null;
    p.card.permanentStatuses = [];
    p.rt.suppressed = {};
  }
  /**
   * Eat one of the creatures in the hand. For a while the player takes on its
   * nature: its eat effect, its status carried as if innate (so it does no harm to the player,
   * but joins reactions), and its flavour on the player's attack.
   */
  sim.eat = (slot = 0) => {
    const item = hand(db, sim.sack)[slot], p = sim.player;
    if (!item || p.state !== 'active') return null;
    removeItem(sim.sack, item);
    if (p.nature) endNature(p);
    if (item.card.eatEffect) applyBuff(db, p.rt, item.card.eatEffect);
    const status = item.card.eatStatus;
    if (status) { delete p.rt.statuses[status]; p.card.permanentStatuses = [status]; }
    p.nature = { name: item.card.name, speciesId: item.speciesId, card: item.card, status, time: T.sack.eatSeconds, seconds: T.sack.eatSeconds };
    emit({ type: 'sack', kind: 'ate', name: item.card.name, effect: item.card.eatEffect, status, pos: center(p) });
    return item;
  };

  /**
   * The player's own attack: a quick shot along the aim. Plain, it does a little damage. While
   * the player carries statuses (from an eaten creature's nature, or picked up in the world) the
   * shot carries them too, counts in reactions, and hits harder.
   */
  sim.playerAttack = () => {
    const p = sim.player, A = T.player.attack, C = T.combat;
    if (p.state !== 'active' || !canAct(p.rt) || p.attackCd > 0) return null;
    p.attackCd = 1 / (A.rate * (p.rt.buffs.haste > 0 ? db.effects.haste.params.speedMult : 1));
    const carried = activeStatuses(p.rt).filter((s) => ['status', 'control'].includes(db.effects[s.id].kind));
    let hit;
    if (carried.length) {
      let sumV = [0, 0, 0, 0], strongest = 0;
      for (const s of carried) { sumV = sumV.map((x, i) => x + db.effects[s.id].anchor[i] * s.strength); strongest = Math.max(strongest, s.strength); }
      const total = sumV[0] + sumV[1] + sumV[2] + sumV[3];
      const aspect = sumV.map((x) => x / total);
      hit = {
        kind: 'ranged', sourceId: 0, damage: A.damage * A.natureDamageMult,
        attackerComp: p.nature ? p.nature.card.composition : aspect,
        statusIds: carried.map((s) => s.id), aspect,
        strength: Math.min(C.hitStrengthMax, C.hitStrengthPerIntensity * (p.nature ? p.nature.card.intensity : p.card.intensity) * strongest),
        statusGain: C.statusGainPerHit * strongest, full: false, label: null,
      };
    } else {
      hit = { kind: 'ranged', sourceId: 0, damage: A.damage, attackerComp: null, statusIds: [], aspect: p.card.composition, strength: 0, statusGain: 0, full: false, noReaction: true };
    }
    empowerHit(db, p.rt, hit);
    // A little aim help: if something hostile is close to the line of fire, the shot goes at it.
    const from = [p.pos[0], p.pos[1] + 1.3, p.pos[2]];
    let dir = sim.aimDirection(), best = A.cone;
    for (const b of sim.agents) {
      if (!hostile(p, b) || !targetable(p, b)) continue;
      const c = center(b), v = [c[0] - from[0], c[1] - from[1], c[2] - from[2]], d = Math.hypot(...v);
      if (d > A.range || d < 1e-6) continue;
      const aim = sim.aimDirection();
      const angle = Math.acos(Math.max(-1, Math.min(1, (v[0] * aim[0] + v[1] * aim[1] + v[2] * aim[2]) / d)));
      if (angle < best) { best = angle; dir = v.map((x) => x / d); }
    }
    const first = hit.statusIds[0];
    const shot = { id: sim.nextId++, pos: from, dir, speed: A.speed, left: A.range, sourceId: 0, hit, color: first ? db.effects[first].color : '#e8ecf4', free: true };
    sim.projectiles.push(shot);
    emit({ type: 'playerAttack', statusIds: hit.statusIds.slice(), pos: from.slice() });
    return shot;
  };

  function tumbleOut(item) {
    const p = sim.player, ang = sim.rng.range(0, Math.PI * 2);
    const a = sim.spawn(item.speciesId, { faction: 'player', card: item.card, rt: item.rt, variantId: item.variantId, pos: [p.pos[0] + Math.cos(ang) * 1.2, 0, p.pos[2] + Math.sin(ang) * 1.2] });
    if (item.isCopy) a.isCopy = true;
  }
  /** Multiply inside the sack: swarms add units; a single creature's copy needs room. */
  function copyInSack(item) {
    if (item.card.body.swarmSize > 1) { multiplySwarm(db, item.rt); return; }
    const copy = makeItem(sim.sack, item.speciesId, item.card, createRuntime(db, item.card), { isCopy: true, variantId: item.variantId });
    if (!tuckItem(db, sim.sack, copy, outKinds())) { tumbleOut(copy); emit({ type: 'sack', kind: 'escape', name: copy.card.name, reason: 'no room' }); }
  }

  function stepSackInWorld(dt) {
    if (sim.pendingShuffles > 0) { hand(db, sim.sack); shuffle(sim.sack, sim.rng, sim.pendingShuffles); sim.pendingShuffles = 0; }
    for (const o of stepSack(db, sim.sack, dt, sim.rng)) {
      if (o.type === 'escape') {
        tumbleOut(o.item);
        emit({ type: 'sack', kind: 'escape', name: o.item.card.name, reason: o.reason, from: o.from });
      } else if (o.type === 'copy') {
        copyInSack(o.item);
      } else if (o.type === 'reaction') {
        emit({ type: 'sack', kind: 'reaction', id: o.effect.id, name: o.name, other: o.other, hurt: o.hurt, lost: o.lost });
        witness(o.effect.id, o.species, o.otherSpecies, null);
      } else {
        emit({ ...o, type: 'sack', kind: o.type });
      }
    }
  }

  // ---- The wild: runs, tools and foraging -------------------------------------------------

  /** Begin a run in the wild area by day or by night (chosen at the gate). */
  sim.startRun = (opts) => startRun(sim, opts);
  /** A fresh player and an empty sack, for the start of a run. */
  sim.resetPlayer = () => { sim.ground = null; sim.player = makePlayer(); sim.sack = newSack(); sim.pendingShuffles = 0; sim.pending = []; sim.droppedSack = null; };
  /** Empty the sack in place (at home it mirrors the packed loadout). */
  sim.clearSack = () => { sim.sack = newSack(); };
  sim.terrainAt = (pos) => (sim.mode?.world ? sim.mode.world.landAt(pos) : terrainAt(db, pos));
  sim.addMaterial = (materialId, count = 1) => addMaterial(db, sim.sack, materialId, count);
  /** Pick up the nearest material node in reach. */
  sim.gather = () => gather(sim);

  /**
   * Swing the net: catch the nearest creature in reach that can be caught, if the sack has room.
   * That is a neutral creature, or a hostile one that has just been defeated and lies dazed.
   */
  sim.useNet = () => {
    const p = sim.player;
    if (p.state !== 'active' || sim.netCd > 0) return null;
    sim.netCd = T.tools.netCooldown;
    let best = null, bestD = Infinity, husk = null;
    for (const a of sim.agents) {
      if (a.faction !== 'neutral' || a.state !== 'active' || a.rt.dead) continue;
      const d = d2(a.pos, p.pos) - a.radius;
      if (d <= T.tools.netRange && d < bestD) { best = a; bestD = d; }
    }
    for (const h of sim.wild ? sim.wild.husks : []) {
      if (h.taken || h.dazed <= 0) continue;
      const d = d2(h.pos, p.pos) - h.radius;
      if (d <= T.tools.netRange && d < bestD) { best = null; husk = h; bestD = d; }
    }
    if (husk) {
      const species = db.species[husk.speciesId];
      const card = decode(db, species, variantFor(species, species.id));
      const rt = createRuntime(db, card);
      rt.hp = Math.max(1, rt.maxHp * T.wild.captureHealth);
      const item = makeItem(sim.sack, species.id, card, rt, { variantId: species.id });
      if (!takeIn(item)) return null;
      husk.taken = true;
      emit({ type: 'net', caught: true, captured: true, speciesId: species.id, name: card.name, pos: husk.pos.slice() });
      return item;
    }
    if (!best) { emit({ type: 'net', caught: false, pos: center(p) }); return null; }
    const item = makeItem(sim.sack, best.speciesId, best.card, best.rt, { variantId: best.variantId });
    if (!takeIn(item)) return null;
    best.state = 'scooped';
    emit({ type: 'net', caught: true, id: best.id, speciesId: best.speciesId, name: best.card.name, pos: best.pos.slice() });
    return best;
  };

  /** Set the lantern down here, or pick it up if it is in reach. A light source feeds and draws creatures like any other. */
  sim.toggleLantern = () => {
    const p = sim.player;
    if (p.state !== 'active') return null;
    if (sim.lantern && d2(sim.lantern.pos, p.pos) <= T.tools.lanternPickupRange) { sim.lantern = null; emit({ type: 'lantern', placed: false }); return null; }
    sim.lantern = { pos: [p.pos[0], 0, p.pos[2]], radius: T.tools.lanternRadius };
    emit({ type: 'lantern', placed: true, pos: sim.lantern.pos.slice() });
    return sim.lantern;
  };

  // ---- Creatures and enemies --------------------------------------------------------------

  // A creature that was thrown holds the spot it landed on until it tires; one that came loose stays by the player.
  const anchorPos = (a) => (a.faction === 'player' && a.out == null ? sim.player.pos : a.home);

  /** Gather what a creature perceives and score its drives (every drive tick). */
  function think(a) {
    const D = T.drives, card = a.card;
    const seen = { hostiles: [], anchorDistance: d2(a.pos, anchorPos(a)), attractors: [], threats: [] };
    const aGrounded = card.body.locomotion !== 'fly';
    let feedRate = 0;
    for (const b of sim.bodies()) {
      if (b === a) continue;
      const d = Math.max(0, d2(a.pos, b.pos) - a.radius - b.radius);
      const visible = targetable(a, b);
      if (hostile(a, b) && visible) {
        const glow = statusStrength(b.rt, 'glowing') > 0 ? db.effects.glowing.params.visibilityMult : 1;
        seen.hostiles.push({ ref: b, d, visibility: glow });
        if (b.card.stats.damage > 0) {
          const mult = typeMultiplier(db, b.card.composition, card.composition);
          if (mult >= D.threatMultiplier) seen.threats.push({ ref: b, d, strength: mult });
        }
      }
      if (!visible) continue;
      // Like feeds like: carriers of statuses it can feed on (never its own kind).
      if (b.speciesId !== a.speciesId) {
        let feed = 0;
        for (const id of card.feedsOn) {
          const s = statusStrength(b.rt, id);
          feed = Math.max(feed, s);
          feedRate = Math.max(feedRate, s * card.feedSimilarity[id] * proximity(db, d));
        }
        if (feed > 0) seen.attractors.push({ ref: b, d, strength: feed });
        // Predators are drawn to prey.
        if (card.isPredator && hostile(a, b) && b.kind === 'agent' && sizeOf(b) < sizeOf(a)) seen.attractors.push({ ref: b, d, strength: 1 });
      }
      // Control statuses turn their carrier into a Lure or Fear source for everyone nearby.
      for (const s of activeStatuses(b.rt)) {
        const e = db.effects[s.id];
        if (e.kind !== 'control') continue;
        const entry = { ref: b, d, strength: s.strength * D.controlBoost, range: D.controlRange };
        if (e.params.control === 'attract') seen.attractors.push(entry); else seen.threats.push({ ...entry, range: D.repelRange });
      }
    }
    for (const z of sim.zones) {
      if (z.kind !== 'status' || !(z.airborne || aGrounded)) continue;
      // Never its own kind: a Puddler is not drawn to (or fed by) puddles its own species left.
      if (z.ownerSpecies === a.speciesId) continue;
      if (card.feedsOn.includes(z.statusId)) {
        const dz = Math.max(0, d2(a.pos, z.pos) - z.radius - a.radius);
        seen.attractors.push({ ref: z, d: dz, strength: z.strength });
        feedRate = Math.max(feedRate, z.strength * card.feedSimilarity[z.statusId] * proximity(db, dz));
      }
    }
    for (const src of feedSources(sim)) {
      const like = sourceSimilarity(db, card, src.composition);
      if (like <= 0) continue;
      const ds = Math.max(0, d2(a.pos, src.pos) - src.radius - a.radius);
      feedRate = Math.max(feedRate, src.strength * like * proximity(db, ds));
      // Already inside a terrain that feeds it: content. Outside: drawn toward it.
      if (ds > 0 || src.kind !== 'terrain') seen.attractors.push({ ref: src, d: ds, strength: src.strength });
    }
    a.feedRate = feedRate;
    const scores = scoreDrives(db, card.drives, seen);
    a.scores = scores;
    a.drive = chooseDrive(db, a.drive, scores);
    a.driveTarget = a.drive === 'idle' || a.drive === 'anchor' ? null : scores[a.drive].target;
  }

  /** Every attack is announced: the creature leans back first, longer the bigger it is. */
  function startAttack(a, t) {
    const seconds = T.combat.windupBase + T.combat.windupPerSize * a.card.stats.size;
    a.attackCd = 1 / a.card.stats.attackRate;
    a.windup = { t: seconds, total: seconds, target: t };
    a.burrowed = false;
  }
  function stepWindup(a, dt) {
    const w = a.windup, t = w.target;
    if (!canAct(a.rt) || !alive(t)) { a.windup = null; return; } // a stun or a freeze breaks it off
    w.t -= dt;
    if (w.t > 0) return;
    a.windup = null;
    if (d2(a.pos, t.pos) <= a.card.stats.range + a.radius + t.radius + T.combat.reachSlack) attack(a, t);
    else { a.lastAttack = sim.time; emit({ type: 'whiff', id: a.id, pos: center(a) }); }
  }

  function attack(a, t) {
    const card = a.card;
    a.lastAttack = sim.time;
    a.burrowed = false;
    const scaleBy = unitsFraction(a);
    const style = card.body.attackStyle;
    emit({ type: 'attack', id: a.id, targetId: t.id, style, pos: center(a) });
    const hit = empowerHit(db, a.rt, makeHit(db, card, { kind: style, damageScale: scaleBy * T.combat.plainDamage, sourceId: a.id }));
    // An ordinary attack only prepares a target. Landings, moves, patches and contact set reactions off.
    if (!hit.charged) hit.noReaction = true;
    if (hit.charged) emit({ type: 'chargedAttack', id: a.id, name: card.name, pos: center(a) });
    if (style === 'ranged') {
      sim.projectiles.push({
        id: sim.nextId++, pos: center(a), targetId: t.id, sourceId: a.id, speed: T.combat.projectileSpeed,
        hit,
        color: card.hitStatus ? db.effects[card.hitStatus].color : '#ffffff',
      });
    } else if (style === 'pulse') {
      for (const b of sim.bodies()) {
        if (!hostile(a, b) || !targetable(a, b)) continue;
        if (d2(a.pos, b.pos) - b.radius > card.stats.range) continue;
        applyHit(b, { ...hit }, a);
      }
    } else {
      applyHit(t, hit, a);
    }
  }

  function act(a, dt) {
    const card = a.card;
    const speed = card.stats.speed * speedMultiplier(db, a.rt) * (a.windup ? T.combat.windupSpeed : 1);
    let wx = 0, wz = 0;
    const toward = (pos, stop) => {
      const dx = pos[0] - a.pos[0], dz = pos[2] - a.pos[2], d = Math.hypot(dx, dz);
      if (d > stop && d > 1e-6) { wx = (dx / d) * speed; wz = (dz / d) * speed; }
      return d;
    };
    let t = a.driveTarget;
    if (t && t.rt && !alive(t)) t = a.driveTarget = null;
    if (t && t.ttl != null && t.ttl <= 0) t = a.driveTarget = null;

    if (a.homing) {
      // Tired or called: straight back to the player, and in under the pile.
      const run = Math.max(speed, T.sack.returnSpeed * speedMultiplier(db, a.rt)), p = sim.player;
      const dx = p.pos[0] - a.pos[0], dz = p.pos[2] - a.pos[2], d = Math.hypot(dx, dz);
      a.homeTime += dt;
      if (p.state === 'active' && (d <= T.sack.returnRange + a.radius || a.homeTime > T.sack.returnGiveUp)) {
        if (comeBack(a, true)) return;
        a.homing = false; a.out = null; // no room: it stays close by until it is scooped up
      } else if (d > 1e-6) { wx = (dx / d) * run; wz = (dz / d) * run; }
    } else if (a.drive === 'attack' && t) {
      // With its signature move ready it goes as close as that needs.
      const own = card.move && a.moveCd <= 0 ? Math.min(card.stats.range, card.move.range) : card.stats.range;
      const reach = own + a.radius + t.radius;
      const d = toward(t.pos, reach * 0.85);
      if (d <= reach && a.attackCd <= 0 && !a.windup && canAct(a.rt)) startAttack(a, t);
      if (d > 1e-6) a.yaw = Math.atan2(t.pos[0] - a.pos[0], t.pos[2] - a.pos[2]);
    } else if (a.drive === 'anchor') {
      toward(anchorPos(a), T.drives.leashInner * 0.6);
    } else if (a.drive === 'attract' && t) {
      toward(t.pos, t.rt ? a.radius + t.radius : Math.max(0.2, t.radius * 0.4));
    } else if (a.drive === 'repel' && t) {
      const dx = a.pos[0] - t.pos[0], dz = a.pos[2] - t.pos[2], d = Math.hypot(dx, dz) || 1;
      wx = (dx / d) * speed; wz = (dz / d) * speed;
    }

    const slides = statusStrength(a.rt, 'oiled') > 0 && !card.permanentStatuses.includes('oiled');
    const k = Math.min(1, (slides ? T.world.oiledAccel : T.world.agentAccel) * dt);
    a.vel[0] += (wx - a.vel[0]) * k;
    a.vel[2] += (wz - a.vel[2]) * k;
    a.pos[0] += a.vel[0] * dt;
    a.pos[2] += a.vel[2] * dt;
    const targetY = card.body.locomotion === 'fly' ? T.world.flyHeight : 0;
    a.pos[1] += (targetY - a.pos[1]) * Math.min(1, 6 * dt);
    if (Math.hypot(a.vel[0], a.vel[2]) > 0.3 && !(a.drive === 'attack' && t)) a.yaw = Math.atan2(a.vel[0], a.vel[2]);
    keepOut(sim.solids, a.pos, a.radius, { vel: a.vel, around: true });
    clampToArena(a);
  }

  function stepThrown(a, dt) {
    a.vel[1] -= T.player.gravity * dt;
    const from = a.pos[1];
    for (let i = 0; i < 3; i++) a.pos[i] += a.vel[i] * dt;
    // Against a rock it drops down; on top of one it rolls off.
    const under = floorUnder(sim.solids, a.pos, from);
    if (under > 0 && a.pos[1] <= under) {
      const s = inside(sim.solids, [a.pos[0], under - 0.01, a.pos[2]]), out = s ? wayOut(s, a.pos[0], a.pos[2]) : { nx: 1, nz: 0 };
      a.pos[1] = under; a.vel = [out.nx * 5, 0, out.nz * 5];
    } else if (keepOut(sim.solids, a.pos, a.radius)) a.vel[0] = a.vel[2] = 0;
    const land = (at = null) => {
      a.state = 'active'; a.vel = [0, 0, 0]; a.driveTimer = 0; a.home = a.pos.slice();
      if (a.pos[1] < 0) a.pos[1] = 0;
      emit({ type: 'land', id: a.id, pos: a.pos.slice() });
      // It makes its entrance: its signature move, at what it hit or at whatever is close.
      const range = a.card.move ? a.card.move.range : 0;
      let near = at, best = range;
      if (!near) for (const b of sim.bodies()) { if (!hostile(a, b) || !targetable(a, b)) continue; const d = d2(a.pos, b.pos) - a.radius - b.radius; if (d <= best) { near = b; best = d; } }
      moves.begin(a, near && alive(near) ? near : null);
    };
    const impact = (b) => {
      a.attackCd = 0.4;
      const hit = empowerHit(db, a.rt, makeHit(db, a.card, { kind: 'impact', damageScale: a.throwCharge * unitsFraction(a), sourceId: a.id }));
      applyHit(b, hit, a);
    };
    // Hitting something hostile in flight.
    for (const b of sim.bodies()) {
      if (!hostile(a, b) || b.burrowed) continue;
      if (d3(a.pos, center(b)) <= a.radius + b.radius + 0.2) { impact(b); land(b); return; }
    }
    if (a.pos[1] <= 0) {
      let best = null, bestD = Infinity;
      for (const b of sim.bodies()) {
        if (!hostile(a, b) || b.burrowed) continue;
        const d = d2(a.pos, b.pos) - b.radius - a.radius;
        if (d <= T.player.impactRadius && d < bestD) { best = b; bestD = d; }
      }
      if (best) impact(best);
      land(best);
    }
  }

  const moves = createMoves(sim, { emit, hostile, targetable, alive, center, applyHit, unitsFraction, knock });

  sim.beginMove = (a, at) => moves.begin(a, at);
  /** For the test modes, whose foes are not creatures with a card. */
  sim.hurtPlayer = (amount) => flatDamage(sim.player, amount, null, null);
  sim.knockPlayer = (from, speed) => knock(sim.player, from, speed);

  function stepAgent(a, dt) {
    if (a.state === 'thrown') { stepThrown(a, dt); return; }
    if (a.state !== 'active') return;
    tickRuntime(db, a.rt, dt);
    tickBuffs(db, a.rt, dt);
    if (a.rt.dead) { kill(a, null); return; }
    // Like feeds like: charge from the best nearby source (found on the last drive tick).
    if (a.feedRate > 0 && addEnergy(db, a.rt, a.feedRate * T.energy.ratePerSecond * dt)) firePayoff(a);
    a.attackCd = Math.max(0, a.attackCd - dt);
    a.zapCd = Math.max(0, a.zapCd - dt);
    a.driveTimer -= dt;
    a.moveCd = Math.max(0, a.moveCd - dt);
    if (a.out != null && !a.homing && !a.move && ((a.out += dt) > T.sack.outSeconds || a.rt.hp < a.rt.maxHp * T.sack.hurtHome)) { a.homing = true; a.homeTime = 0; emit({ type: 'tired', id: a.id, hurt: a.rt.hp < a.rt.maxHp * T.sack.hurtHome, name: a.card.name, pos: center(a) }); }
    if (a.move) {
      moves.step(a, dt); clampToArena(a);
      const hit = keepOut(sim.solids, a.pos, a.radius), m = a.move;
      if (hit && m?.phase === 'go' && m.def.kind === 'dash' && hit.nx * m.dir[0] + hit.nz * m.dir[2] < -0.5) moves.crash(a);
      return;
    }
    if (a.driveTimer <= 0) { a.driveTimer += T.drives.tick; think(a); }
    if (a.windup) { if (a.homing) a.windup = null; else stepWindup(a, dt); }
    if (!a.homing) { const at = moves.wants(a); if (at) { moves.begin(a, at); return; } }
    act(a, dt);
    if (a.state !== 'active') return;
    a.burrowed = a.card.body.locomotion === 'burrow' && sim.time - a.lastAttack > 1.2;

    // Trails: Always wet leaves puddles.
    for (const id of a.card.innateTraits) {
      const zoneStatus = db.traits[id].leavesZone;
      if (!zoneStatus || statusStrength(a.rt, zoneStatus) <= 0) continue;
      a.trailTimer -= dt;
      if (a.trailTimer <= 0) {
        a.trailTimer = T.combat.puddleInterval;
        const near = sim.zones.some((z) => z.statusId === zoneStatus && d2(z.pos, a.pos) < z.radius * 0.5 && z.ttl > T.combat.puddleLife * 0.5);
        if (!near) sim.addZone({ statusId: zoneStatus, pos: a.pos, radius: T.combat.puddleRadius, strength: T.combat.puddleStrength, ttl: T.combat.puddleLife, ownerSpecies: a.speciesId, side: a.faction });
      }
    }
  }

  function stepProjectiles(dt) {
    for (const p of sim.projectiles) {
      if (p.free) {
        // A straight shot: it hits the first hostile body its path passes through.
        const stepLen = Math.min(p.left, p.speed * dt), src = sim.byId(p.sourceId);
        let hitBody = null, hitAt = Infinity;
        for (const b of sim.bodies()) {
          if (!src || !hostile(src, b) || b.burrowed) continue;
          const c = center(b), v = [c[0] - p.pos[0], c[1] - p.pos[1], c[2] - p.pos[2]];
          const along = Math.max(0, Math.min(stepLen, v[0] * p.dir[0] + v[1] * p.dir[1] + v[2] * p.dir[2]));
          const off = Math.hypot(v[0] - p.dir[0] * along, v[1] - p.dir[1] * along, v[2] - p.dir[2] * along);
          if (off <= b.radius + 0.3 && along < hitAt) { hitBody = b; hitAt = along; }
        }
        if (hitBody) { applyHit(hitBody, p.hit, src); p.dead = true; continue; }
        for (let i = 0; i < 3; i++) p.pos[i] += p.dir[i] * stepLen;
        p.left -= stepLen;
        if (p.left <= 1e-6 || p.pos[1] <= 0 || inside(sim.solids, p.pos)) p.dead = true;
        continue;
      }
      const t = sim.byId(p.targetId);
      if (!t || !alive(t)) { p.dead = true; continue; }
      const c = center(t);
      const dx = c[0] - p.pos[0], dy = c[1] - p.pos[1], dz = c[2] - p.pos[2];
      const d = Math.hypot(dx, dy, dz), stepLen = p.speed * dt;
      if (d <= stepLen + t.radius) {
        applyHit(t, p.hit, sim.byId(p.sourceId) || null);
        p.dead = true;
      } else {
        p.pos[0] += (dx / d) * stepLen; p.pos[1] += (dy / d) * stepLen; p.pos[2] += (dz / d) * stepLen;
        if (inside(sim.solids, p.pos)) p.dead = true;
      }
    }
    sim.projectiles = sim.projectiles.filter((p) => !p.dead);
  }

  /** Keep bodies from stacking on top of each other. */
  function separate() {
    const list = sim.agents.filter((a) => a.state === 'active' && !a.rt.dead);
    const k = T.world.separation;
    for (let i = 0; i < list.length; i++) {
      const a = list[i];
      for (let j = i + 1; j < list.length; j++) {
        const b = list[j];
        if (Math.abs(a.pos[1] - b.pos[1]) > 1) continue;
        const dx = b.pos[0] - a.pos[0], dz = b.pos[2] - a.pos[2];
        const d = Math.hypot(dx, dz), min = (a.radius + b.radius) * 0.9;
        if (d >= min) continue;
        const nx = d > 1e-6 ? dx / d : 1, nz = d > 1e-6 ? dz / d : 0, push = (min - d) * 0.5 * k;
        a.pos[0] -= nx * push; a.pos[2] -= nz * push; b.pos[0] += nx * push; b.pos[2] += nz * push;
      }
      const p = sim.player;
      if (p.state === 'active' && Math.abs(a.pos[1] - p.pos[1]) < 1) {
        const dx = a.pos[0] - p.pos[0], dz = a.pos[2] - p.pos[2];
        const d = Math.hypot(dx, dz), min = a.radius + p.radius;
        if (d < min && d > 1e-6) { a.pos[0] += (dx / d) * (min - d) * k; a.pos[2] += (dz / d) * (min - d) * k; }
      }
    }
  }

  // ---- Stepping ---------------------------------------------------------------------------

  /** One fixed step. `input`: { forward, strafe, jump, sprint, yaw, pitch }. */
  sim.step = (dt = FIXED_DT, input = {}) => {
    sim.time += dt;
    if (sim.yard) {
      // Home is peaceful: the player walks, creatures amble, and nothing else is simulated.
      stepPlayer(dt, input);
      stepYard(sim, dt);
      separate();
      sim.pendingShuffles = 0;
      return;
    }
    if (sim.mode) { sim.mode.step(dt, input); return; } // a test mode has its own rules (modes/)
    stepPlayer(dt, input);
    sim.stepWorld(dt);
    if (sim.wild) stepWild(sim, dt);
  };
  sim.stepPlayer = stepPlayer;
  /** Everything but the player and the life of the wild. */
  sim.stepWorld = (dt) => {
    stepPending();
    for (const a of sim.agents.slice()) stepAgent(a, dt);
    stepProjectiles(dt);
    stepZones(dt);
    stepContacts(dt);
    separate();
    stepSackInWorld(dt);
    sim.netCd = Math.max(0, sim.netCd - dt);
    sim.agents = sim.agents.filter((a) => a.state === 'active' || a.state === 'thrown');
  };

  /** Step for a number of seconds at the fixed rate (tests and fast-forward). */
  sim.run = (seconds, input = {}) => {
    const n = Math.round(seconds / FIXED_DT);
    for (let i = 0; i < n; i++) sim.step(FIXED_DT, input);
  };

  return sim;
}
