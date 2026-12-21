// The journal: what cards do not show. Reactions reveal in tiers, field notes record where
// things were found, and the latent map opens up as reactions and pockets are discovered.
// Plain data so it can be saved; the UI never shows a raw number from it.

export const TIERS = ['unknown', 'glimpse', 'observed', 'understood'];

export function createJournal() {
  return { reactions: {}, species: {}, materials: {}, pockets: [] };
}

const pairKey = (a, b) => [a || 'unknown', b || 'unknown'].sort().join(' + ');

export function reactionTier(db, journal, id) {
  const r = journal.reactions[id];
  if (!r || r.seen < 1) return 'unknown';
  const J = db.tuning.journal;
  if (r.seen < J.observedSightings) return 'glimpse';
  return r.pairings.length >= J.understoodPairings ? 'understood' : 'observed';
}

/**
 * Record a witnessed reaction between two parties (species names, or a description such as
 * "a fire patch"). Returns the tier after recording and whether it went up.
 */
export function witnessReaction(db, journal, id, a, b) {
  const before = reactionTier(db, journal, id);
  const r = (journal.reactions[id] ||= { seen: 0, pairings: [] });
  r.seen += 1;
  const key = pairKey(a, b);
  if (!r.pairings.includes(key)) r.pairings.push(key);
  const tier = reactionTier(db, journal, id);
  return { tier, changed: tier !== before };
}

function addNote(book, id, note) {
  const list = (book[id] ||= []);
  const same = (n) => n.terrain === note.terrain && n.time === note.time && n.condition === note.condition;
  if (list.some(same)) return false;
  list.push({ terrain: note.terrain || null, time: note.time || null, condition: note.condition || null });
  return true;
}
/** Field notes: where a species or material was found, and under what conditions. Returns true if new. */
export const noteSpecies = (journal, speciesId, note) => addNote(journal.species, speciesId, note);
export const noteMaterial = (journal, materialId, note) => addNote(journal.materials, materialId, note);

/** An acquired-trait pocket found through evolution. */
export function notePocket(journal, effectId) {
  if (journal.pockets.includes(effectId)) return false;
  journal.pockets.push(effectId);
  return true;
}

/** What a journal page says about a reaction at its current tier. No numbers. */
export function reactionEntry(db, journal, id) {
  const effect = db.effects[id], tier = reactionTier(db, journal, id);
  if (tier === 'unknown') return { id, tier, title: '???', text: 'Not seen yet.', icon: '❔' };
  if (tier === 'glimpse') return { id, tier, title: 'Something happened', text: effect.journal.glimpse, icon: '❔' };
  return { id, tier, title: effect.name, text: tier === 'understood' ? effect.journal.understood : effect.journal.observed, icon: effect.icon };
}

/** Regions of the latent map that are no longer fogged. */
export function revealedRegions(db, journal) {
  const out = [];
  for (const r of db.reactions) {
    const tier = reactionTier(db, journal, r.id);
    if (tier === 'observed' || tier === 'understood') out.push({ id: r.id, kind: 'reaction', name: r.name, anchor: r.anchor, radius: r.radius, color: r.color, tier });
  }
  for (const id of journal.pockets) {
    const e = db.effects[id];
    if (e) out.push({ id, kind: 'pocket', name: e.name, anchor: e.anchor, radius: e.radius, color: e.color, tier: 'observed' });
  }
  return out;
}

/** Understood reactions unlock things at home (plot types, exposure options). */
export const understoodReactions = (db, journal) => db.reactions.filter((r) => reactionTier(db, journal, r.id) === 'understood').map((r) => r.id);
