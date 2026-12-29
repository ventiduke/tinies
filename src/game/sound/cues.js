// What makes which sound. It listens to the same events as the drawing and reads the same state, and changes neither.
// Recipes: recipes.js. How they are played: engine.js.

import { waterAt } from '../../core/trip/ground.js';
import { dice, clamp, drift } from './dsp.js';
import { VOICES } from './recipes.js';

const STAFF = { oak: 'strikeOak', sickle: 'strikeSickle', veil: 'strikeVeil', rod: 'strikeRod', horn: 'strikeHorn', torch: 'strikeTorch', sling: 'strikeSling', bell: 'strikeBell' };
const BURST = { wet: 'waterBurst', burning: 'fireBurst', charged: 'sparkBurst', toxic: 'poisonBurst', frozen: 'iceBurst', oiled: 'slick' };
const REACTION = { explosion: 'explosion', steam: 'steam', shockChain: 'shockChain', shatter: 'shatter', toxicCloud: 'toxicCloud' };
/** What the abilities of friends and staffs sound like (trip/abilities.js). [sound, how loud, how fast] */
const ABILITY = {
  fireRush: ['fireBurst'], storm: ['shockChain'], spit: ['poisonBurst', 0.9], challenge: ['roar', 0.6, 1.5], coldBreath: ['iceBurst'], spill: ['slick', 1.2], drag: ['gust', 0.6], gush: ['waterBurst'], bigWave: ['wave', 1.2], wash: ['mend'],
  thunder: ['thunder'], behind: ['dash'], wind: ['gust'], ram: ['stoneBurst', 0.8], water: ['waterBurst', 0.4, 1.3], mend: ['mend', 0.8], bubble: ['ward', 0.8, 1.3], swarm: ['buzz', 1.3], hive: ['buzz', 0.8, 0.8], charm: ['mend', 1, 0.8], fireLine: ['fireBurst', 1.1, 0.9],
  stoke: ['fireBurst', 0.8, 1.2], guard: ['ward'], noFear: ['strikeBell', 1.2, 0.75], hide: ['smoke', 0.7, 1.3], smoke: ['smoke', 1.1], snatch: ['stolen'], dig: ['dig'], dugUp: ['dugUp'], fetched: ['foraged', 0.6], thief: ['stolen'], thorns: ['stinger', 0.8], stand: ['stoneBurst', 0.6, 0.8], mark: ['mark'],
  double: ['throw'], bait: ['foodDrop'], iceRing: ['iceBurst', 0.8],
};
const CRY = { wolf: 'growl', ooze: 'bubbleFoe', oozelet: 'bubbleFoe', flitter: 'screech', spinner: 'skitter', burrower: 'growl', mimic: 'snap', watcher: 'hissFoe', giant: 'grind', wyvern: 'roar', guardian: 'grind', shard: 'skitter', spitter: 'bubbleFoe', brute: 'growl', howler: 'growl' };
/** What each foe is made of: heard under every blow. */
const BODY = { wolf: 'onFlesh', ooze: 'onWet', oozelet: 'onWet', flitter: 'onFlesh', spinner: 'onCrystal', burrower: 'onFlesh', mimic: 'onWood', watcher: 'onMetal', giant: 'onStone', wyvern: 'onFlesh', guardian: 'onStone', shard: 'onCrystal', spitter: 'onWet', brute: 'onFlesh', howler: 'onFlesh', nest: 'onWood' };
/** What the player rolls on, by country. Anywhere else it is earth. A road is stone in the city and earth elsewhere. */
const GROUND = { forest: 'Leaf', autumn: 'Leaf', pine: 'Leaf', snow: 'Snow', coast: 'Sand', desert: 'Sand', ash: 'Sand', marsh: 'Mud', city: 'Stone' }, FLOORS = ['', 'Leaf', 'Sand', 'Snow', 'Stone'];
const PLAIN = { stirred: 'stirred', emptied: 'emptied', stolen: 'stolen', learned: 'learned', levelLost: 'levelLost', wayOpen: 'gateOpen', waking: 'gateWaking', wakingLost: 'noRoom', noRoom: 'noRoom', noGift: 'noRoom', coldRing: 'noRoom', lookout: 'place', droneUp: 'droneUp', droneBack: 'droneBack', tagged: 'tagged', oldGate: 'gateWaking', haven: 'mend', rested: 'mend', sneaks: 'sneak', walks: 'stand', chestOpen: 'chest', opening: 'stirred', starTaken: 'heartstone', starGone: 'noRoom', leadStep: 'found', again: 'mend', treasure: 'treasure', leadDone: 'treasure', star: 'starFall' };
/** Who sings by day and by night, and how often a minute. */
const DAY = { meadow: [['birdA', 5], ['birdB', 3], ['birdD', 3], ['cuckoo', 0.6]], forest: [['birdA', 5], ['birdC', 5], ['birdD', 5], ['knock', 2], ['cuckoo', 1], ['dove', 2], ['creak', 1.4]], autumn: [['birdC', 4], ['birdB', 2], ['crow', 1.4], ['creak', 1.4]], pine: [['birdC', 3], ['knock', 1.6], ['crow', 1], ['creak', 2]], snow: [['birdC', 0.7]], coast: [['gull', 5]], desert: [['birdB', 0.5]], marsh: [['frog', 7], ['birdD', 2]], ash: [['crow', 1.6], ['farStone', 2]], city: [['dove', 4], ['crow', 1.6], ['farStone', 4], ['creak', 1.4]] };
const NIGHT = { meadow: [['owl', 1.2], ['frog', 1]], forest: [['owl', 3], ['farHowl', 0.7], ['creak', 2]], autumn: [['owl', 2], ['farHowl', 0.7]], pine: [['owl', 1.6], ['farHowl', 1.4], ['creak', 2]], snow: [['farHowl', 1.4]], coast: [], desert: [['farHowl', 0.8]], marsh: [['frog', 11], ['owl', 0.8]], ash: [['farStone', 2.4]], city: [['owl', 1.8], ['farStone', 5], ['creak', 2]] };
const TREES = { forest: 1, autumn: 0.9, pine: 0.7, meadow: 0.25, marsh: 0.3, city: 0.3 }, DARK = ['dusk', 'nightfall', 'night', 'deep', 'early'], BUGS = { meadow: 1, forest: 0.7, autumn: 0.5, marsh: 0.9, city: 0.5, coast: 0.3, desert: 0.25 };

/** The sound of each spell of combat mode: [sound, how loud, how fast]. */
const SPELL = { lights: ['starFall', 0.6, 1.3], frost: ['iceBurst', 1], wave: ['wave', 1.1], roots: ['dugUp', 1.1, 0.8], mend: ['mend'], ward: ['ward', 1.2], beam: ['thunder', 0.9, 1.4], dread: ['gust', 1.2, 0.6], hole: ['smoke', 1.2, 0.5], blight: ['poisonBurst'], stars: ['starFall', 1.2, 0.8] };
const after = (s, f) => setTimeout(f, s * 1000);

export function createCues(sound, { db, sim, view }) {
  const r = dice(4211), T = db.trip, HEARTH = T.home?.stations?.find((s) => s.id === 'hearth')?.pos || [0, 1]; const blow = drift(4219, 9); let now = 0, wait = {}, beat = 0, far = 0, stepped = 0, flash = 0, seaAt = 0, water = { river: 0, sea: 0, pan: 0 }, was = 'home';
  const voice = (who, word, more = {}) => { const id = VOICES.includes(who) ? `${who}.${word}` : `any.${word}`; sound.play(id, { near: 9, gap: 0.5, ...more }); };
  const groupOf = (name) => sim.mode?.friends?.groups.find((g) => g.def.name === name || g.species === name);
  const unitKind = (id) => { const u = sim.mode?.field?.units.find((q) => q.id === id); return u?.group?.species || null; };

  function field(e) {
    const at = e.pos || null;
    switch (e.what) {
      case 'swing': case 'flame': case 'ring': case 'twirl': sound.play(STAFF[e.item || sim.mode?.item] || (e.what === 'ring' ? 'strikeBell' : 'strikeOak'), { gap: 0.09 }); return;
      case 'blow': sound.play(STAFF[e.item] || 'strikeOak', { gap: 0.05, rate: e.heavy ? 0.78 : 1 + e.n * 0.06, gain: e.heavy ? 1.35 : 1 }); return;
      case 'blowLands': if (e.id === 'slam') sound.play('slam', { near: 14, gain: 0.8 }); else if (e.heavy && e.hits) sound.play(e.id === 'cuts' ? 'strikeSickle' : 'hitDull', { gap: 0.05 }); return;
      case 'guarded': sound.play(e.perfect ? 'onMetal' : 'onWood', { gap: 0.05, gain: e.perfect ? 1.2 : 1 }); if (e.perfect) sound.play('hitGood', { after: 0.04 }); return;
      case 'drawn': sound.play('creak', { gain: 0.5, rate: 1.6, gap: 0.2 }); return;
      case 'dashed': sound.play('throw', { gap: 0.08, gain: 0.8, rate: 0.8 }); return;
      case 'ranInto': sound.play('hitGood', { pos: at, near: 14, gap: 0.05, gain: 0.8 }); return;
      case 'stomp': sound.play('hitGood', { pos: at, near: 14, gap: 0.05, rate: 0.7 }); return;
      case 'circuit': if (e.closed) sound.play('strikeRod', { gain: 1.3, rate: 0.75 }); else if (e.how === 'snapped') sound.play('strikeRod', { gain: 0.7, rate: 1.4 }); return;
      case 'phaseTag': sound.play('ward', { gap: 0.04, gain: 0.45, rate: 1 + Math.min(1, e.n * 0.12) }); return;
      case 'tagBurst': sound.play('hitGood', { pos: at, near: 20, gap: 0.05, rate: 0.85 + e.n * 0.05 }); return;
      case 'mana': sound.play('foraged', { gap: 0.03, gain: 0.5, rate: { blue: 1.2, green: 1, white: 1.45, black: 0.75 }[e.color] }); return;
      case 'wheel': sound.play(e.on ? 'open' : 'close', { gain: 0.5 }); return;
      case 'spellNot': sound.play('no', { gain: 0.8 }); return;
      case 'spell': { const [id, gain = 1, rate = 1] = SPELL[e.id] || ['ward']; sound.play(STAFF[e.item], { gap: 0.05, gain: 0.7, rate: 1 + 0.12 * (e.song || 0) + (e.again ? 0.2 : 0) }); if (e.wait) after(e.wait, () => sound.play(id, { gain, rate })); else sound.play(id, { gain, rate }); return; }
      case 'spellEnds': sound.play('explosion', { gain: 0.9, rate: 0.7 }); return;
      case 'starLands': sound.play('hitGood', { pos: at || e.at, near: 20, gap: 0.05, rate: 1.3 }); return;
      case 'lightLands': sound.play('hitGood', { pos: at, near: 16, gap: 0.04, gain: 0.7, rate: 1.5 }); return;
      case 'toll': sound.play('strikeBell', { gain: 1.2, rate: 0.6 }); return;
      case 'warded': sound.play('onCrystal', { gap: 0.05 }); return;
      case 'wardEnds': sound.play('shatter', { gain: 0.6 }); return;
      case 'flaming': sound.play('fireBurst', { gap: 0.16, gain: 0.42, rate: 0.75 }); return;
      case 'loose': sound.play(e.alt && e.item === 'sling' ? 'snap' : 'throw', { gap: 0.05, gain: e.alt ? 1.1 : 0.55 + 0.35 * e.power, rate: e.item === 'torch' ? 1.4 : 1.15 }); if (e.item === 'torch') sound.play('strikeTorch', { gap: 0.2, gain: 0.6, rate: 1.3 }); return;
      case 'arrowHit': if (e.crit) sound.play('hitGood', { pos: at, near: 20, gap: 0.04, rate: 1.15 }); return;
      case 'arrowStop': sound.play('hitDull', { pos: at, gain: 0.5, gap: 0.08 }); return;
      case 'arrowBurst': sound.play('fireBurst', { pos: at, near: 14, gap: 0.12, gain: 0.7 }); return;
      case 'drawnFull': sound.play('onCrystal', { gain: 0.8, rate: 1.5, gap: 0.2 }); return;
      case 'spiritFull': sound.play('level', { gain: 0.8, rate: 0.85 }); return;
      case 'spiritLow': sound.play('no', { gain: 0.6, rate: 0.8 }); return;
      case 'combatNot': case 'hurlNot': sound.play('no', { gain: 0.6, gap: 0.3 }); return;
      case 'hurled': sound.play('throw', { gap: 0.04, gain: 0.7, rate: { blue: 1.2, green: 1, white: 1.4, black: 0.75 }[e.color] }); return;
      case 'altReady': sound.play('level', { gain: 0.6 }); return;
      case 'alt': if (!e.quiet) sound.play(e.on ? (e.item === 'torch' ? 'fireBurst' : 'ward') : 'stand', { gain: 0.8 }); return;
      case 'guardBroken': sound.play('snap'); sound.play('hitDull'); return;
      case 'combat': if (e.now) return; sound.play(e.on ? 'ready' : 'calm'); return;
      case 'turnLands': sound.play('readyLands'); sound.play(STAFF[e.item], { gain: 1.2, rate: 0.8 }); return;
      case 'trainingUp': sound.play('mend'); return;
      case 'steps': sound.play('stomp', { pos: e.pos, near: 10, gap: 0.12, gain: 0.7, rate: e.size > 1.8 ? 0.8 : 1.15 }); return;
      case 'bolt': sound.play('strikeRod', { gap: 0.1 }); return;
      case 'splash': sound.play('waterBurst', { pos: at, gain: 0.7 }); return;
      case 'stone': sound.play('hitDull', { pos: at }); return;
      case 'hit': if (e.damage < 0.5) return; const made = BODY[e.foe]; if (e.by === 'you') { if (made) sound.play(made, { pos: at, near: 14, gain: e.glance ? 0.6 : 1, rate: e.size > 1.8 ? 0.8 : e.size > 1 ? 0.92 : 1.05, gap: 0.06 }); sound.play(e.glance ? 'hitDull' : 'hitMine', { pos: at, near: 14, rate: e.size > 1.8 ? 0.78 : e.size > 1 ? 0.9 : 1.05 }); if (e.match > 0) sound.play('hitGood', { pos: at, gap: 0.2, near: 14 }); } else { if (made && r() < 0.4) sound.play(made, { pos: at, gain: 0.3, rate: 1.1, gap: 0.2 }); sound.play(e.glance ? 'hitDull' : 'hitFriend', { pos: at, gap: 0.07, gain: e.by ? 1 : 0.7, rate: e.size > 1 ? 0.85 : 1.1 }); } return;
      case 'meHurt': sound.play(e.slow ? 'meHurtSlow' : 'meHurt', { gain: e.slow ? 1 : Math.min(1.25, 0.65 + e.share * 5), gap: 0.12 }); return;
      case 'meMissed': case 'dodged': sound.play('meMissed', { gap: 0.3 }); return;
      case 'hurt': if (r() < 0.3) voice(unitKind(e.id), 'ouch', { pos: at, gap: 0.9 }); return;
      case 'felled': { const big = db.modes.foe[e.kind || e.foe]?.size || e.size || 0.5; if ((e.kind || e.foe) === 'nest') sound.play('nestBroken', { pos: at, near: 20, wet: 0.4 }); else sound.play(big > 1.7 ? 'slam' : 'felled', { pos: at, gain: big > 1.7 ? 0.7 : 1, rate: big > 1 ? 0.8 : 1.05 }); return; }
      case 'broken': sound.play('hitDull', { pos: at, near: 12, gap: 0.3 }); sound.play('hitGood', { pos: at, near: 14, gap: 0.2 }); return; // stopped in the middle of its blow
      case 'took': { const id = BURST[e.status]; if (id) sound.play(id, { pos: at, gain: 0.3, rate: 1.35, gap: 0.2 }); return; }
      case 'bigFelled': sound.play('felledBig', { pos: at, near: 30, wet: 0.5 }); sound.play('treasure', { after: 0.9, gain: 0.8 }); return;
      case 'toppled': sound.play('slam', { pos: at, near: 20 }); sound.play('hitGood', { after: 0.1 }); return;
      case 'enraged': case 'woke': sound.play(CRY[sim.mode?.field?.foes.find((f) => f.id === e.id)?.kind] === 'grind' ? 'grind' : 'roar', { pos: at, near: 24, wet: 0.4, gap: 2 }); return;
      case 'windup': { const c = CRY[e.foe], big = db.modes.foe[e.foe]?.big; if (c) sound.play(c, { pos: at, gap: big ? 1.6 : 0.5, gain: big ? 0.8 : 0.9, near: big ? 20 : 8, rate: e.foe === 'oozelet' ? 1.5 : 1 }); return; }
      case 'foeMove': if (e.look === 'fire') sound.play('fireBurst', { pos: at, near: e.big ? 18 : 8 }); else if (e.big) sound.play(e.kind === 'beam' ? 'strikeRod' : 'gust', { pos: at, near: 18 }); else sound.play('throw', { pos: at, gap: 0.12, rate: 0.8 }); return;
      case 'foeLand': case 'slam': case 'crashed': sound.play('slam', { pos: at, near: e.big ? 26 : 12, gain: e.big ? 1 : 0.7, rate: e.big ? 0.85 : 1.1, wet: 0.3 }); return;
      case 'howl': sound.play('howl', { pos: at, near: 24, wet: 0.4, gap: 1 }); return;
      case 'burst': sound.play('poisonBurst', { pos: at, gap: 0.12, gain: 0.8 }); return;
      case 'hatched': sound.play('hatch', { pos: at, gap: 0.15 }); return;
      case 'thud': sound.play('land', { pos: at, gap: 0.15 }); return;
      case 'tossed': if (e.id && T.throwOf[e.id]) { const t = T.throwOf[e.id]; sound.play(t.food ? 'foodDrop' : t.smash ? 'stoneBurst' : BURST[t.status] || 'smoke', { pos: at, near: 14, wet: 0.25 }); } else sound.play('gust', { pos: at, gain: 0.5, rate: 1.4 }); return;
      case 'page': sound.play('place'); sound.play('found', { after: 0.15 }); return;
      case 'mixed': sound.play('waterBurst', { gain: 0.5, rate: 1.5 }); sound.play('mend', { after: 0.25, gain: 0.7 }); return;
      case 'drank': sound.play('ate'); sound.play('mend', { after: 0.12, gain: 0.8 }); return;
      case 'bounced': sound.play('hitDull', { gap: 0.1 }); return;
      case 'bigThrow': sound.play({ resinBomb: 'fireBurst', stormJar: 'waterBurst', iceStone: 'iceBurst', whirlJar: 'gust', dreamPowder: 'smoke' }[e.id] || 'smoke', { pos: at, near: 22, wet: 0.35 }); if (e.id === 'resinBomb') sound.play('slam', { pos: at, near: 24 }); return;
      case 'iceBreaks': sound.play('iceBurst', { pos: at, near: 20, rate: 0.8 }); sound.play('stoneBurst', { pos: at, near: 18, gain: 0.7 }); return;
      case 'solid': sound.play('iceBurst', { pos: at, gain: 0.8, rate: 1.2 }); return;
      case 'jump': sound.play('jumpSpark', { pos: e.to || e.from, gap: 0.08 }); return;
      case 'bigBolt': sound.play('thunder', { pos: at || e.to, gain: 0.7, gap: 0.4 }); return;
      case 'mended': sound.play('mend', { pos: at, gain: 0.45, gap: 0.8 }); return;
      case 'ability': { const [id, gain = 1, rate = 1] = ABILITY[e.id] || ['order']; sound.play(id, { pos: at, gain, rate, near: 14, gap: 0.12, wet: 0.24 }); return; }
      case 'order': { sound.play('order', { gap: 0.15 }); const g = sim.mode?.friends?.groups.find((q) => !q.out); if (g) voice(g.species, e.order === 'special' || e.id === 'special' ? 'call' : 'yes', { after: 0.12, gain: 0.8 }); return; }
      case 'sent': voice(e.species, 'yes', { after: 0.05 }); sound.play('order'); return;
      case 'ate': sound.play('ate', { pos: at, gap: 0.08 }); return;
      case 'level': sound.play('level'); voice(e.species, 'happy', { after: 0.35, gap: 0 }); return;
      case 'outCold': sound.play('outCold'); return;
      case 'awake': { const g = groupOf(e.name); if (g) voice(g.species, 'happy', { pos: at }); sound.play('mend', { gain: 0.8 }); return; }
      case 'freed': case 'rescued': sound.play('freed'); voice(e.species, 'happy', { after: 0.5 }); return;
      case 'found': sound.play(e.id === 'heartstone' ? 'heartstone' : 'found', { gap: 0.1 }); return;
      case 'starDown': sound.play('felledBig', { pos: at, near: 30, wet: 0.5, gain: 0.7 }); return;
      case 'foraged': sound.play('foraged'); return;
      case 'place': sound.play('place', { gap: 2 }); return;
      case 'raid': sound.play(e.lost ? 'raidLost' : 'raid', { wet: 0.4, gap: 2 }); return;
      case 'stage': sound.play('stage', { wet: 0.4, rate: 1 - 0.06 * (e.stage || 0) }); return;
      case 'loves': sound.play('love', { pos: at }); return;
      default: if (PLAIN[e.what]) sound.play(PLAIN[e.what], { pos: ['stirred', 'emptied', 'star'].includes(e.what) ? at : null, near: 26, gap: 0.3 });
    }
  }
  function onEvent(e) {
    if (e.guest) { const m = sim.mode?.party?.mates.get(e.mate); if (!m || Math.hypot(m.pos[0] - sim.player.pos[0], m.pos[2] - sim.player.pos[2]) > 20) return; } // what the others do is only heard close by
    if (e.type === 'field') field(e);
    else if (e.type === 'walk') { const p = sim.player, wet = sim.ground ? waterAt(sim.ground, p.pos[0], p.pos[2]) > 0.05 : false; if (e.what === 'land') sound.play(wet ? 'splash' : e.hard > 0.45 ? 'landHard' : 'land', { gain: 0.5 + 0.6 * (e.hard || 0) }); else if (e.what === 'dodge' || e.what === 'jump' || e.what === 'hop') sound.play(e.what); else if (e.what === 'gift') sound.play({ blink: 'jumpSpark', glide: 'gust', spout: 'waterBurst', burst: 'fireBurst' }[e.id] || 'dash', { gap: 0.2, gain: 0.9 }); }
    else if (e.type === 'reaction') sound.play(REACTION[e.id] || 'reaction', { pos: e.pos, near: 18, wet: 0.34, gain: Math.min(1, 0.6 + 0.4 * (e.power || 1)), gap: 0.06 });
    else if (e.type === 'fuse') sound.play('fuse', { pos: e.pos, gap: 0.2 });
    else if (e.type === 'throw') sound.play('throw');
    else if (e.type === 'land') sound.play('land', { gain: 0.8 });
    else if (e.type === 'run') sound.play('outside', { gap: 1 });
    else if (e.type === 'tripEnd') sound.play(e.outcome === 'home' || e.outcome === 'return' ? 'homeSafe' : 'fall', { gap: 1 });
    else if (e.type === 'playerDown' && !sim.mode) sound.play('fall', { gap: 1 });
    else if (e.type === 'yard') { if (e.kind === 'pet') voice(sim.agents.find((a) => a.id === e.id)?.speciesId, 'happy', { pos: e.pos }); else if (e.kind === 'built') sound.play('built', { pos: e.pos }); else if (e.kind === 'loves') sound.play('love', { pos: e.pos }); }
  }

  /** A few times a second: is there water close by, and on which side? */
  function listen(pos) {
    const G = sim.ground, R = sim.mode?.world?.regions; water = { river: 0, sea: 0, pan: 0 }; if (!G || !R) return; let best = 99, bx = 0, bz = 0;
    for (const d of [3, 8, 15, 24]) for (let i = 0; i < 10; i++) { const a = (i / 10) * 6.283 + d, x = pos[0] + Math.sin(a) * d, z = pos[2] + Math.cos(a) * d; if (d < best && waterAt(G, x, z) > 0.08) { best = d; bx = x; bz = z; } }
    const inland = R.at(pos[0], pos[2]).inland; water.sea = clamp(1 - (inland - 6) / 90) * 0.9; if (best < 99) { water.river = (inland > 60 ? 1 : 0.2) * clamp(1.15 - best / 26); water.pan = sound.hear([bx, 0, bz]).pan; }
  }
  /** `paused`: a menu is open. `mode`: home, run or carried. */
  function update(dt, { mode, paused }) {
    const p = sim.player, M = sim.mode, F = M?.field, trip = M?.id === 'trip', drone = !!M?.drone?.flying, eyes = drone ? M.drone.eyes?.() || p : p; sound.ear = { pos: eyes.pos, yaw: drone ? M.drone.yaw : p.yaw }; sound.hush(paused ? 0.45 : 1); if (was !== mode) { was = mode; wait = {}; }
    const here = trip ? M.world.regions.at(eyes.pos[0], eyes.pos[2]) : null, sky = trip ? view.weather : null, night = trip ? DARK.includes(sky?.hour) : M ? sim.wild?.time === 'night' : false, land = here ? here.list : [['meadow', 1]];
    const mix = (table) => land.reduce((n, [id, w]) => n + (table[id] || 0) * w, 0), storm = sky?.storm || 0, rain = sky?.rain || 0, calm = 1 - clamp(rain * 1.4), up = eyes.pos[1] > 6 ? 1 : 0, out = mode !== 'home';

    // The land
    if ((seaAt -= dt) <= 0) { seaAt = 0.35; if (trip) listen(eyes.pos); else water = { river: 0, sea: 0, pan: 0 }; }
    // Wind: none on a still day (0.7 to 1 in hours.js), all of it in a storm (3). It comes in gusts of several seconds, never evenly.
    now += dt; const wind = sky ? clamp((sky.wind - 1) / 2) : 0, gust = wind * (0.45 + 1.1 * blow(now)), high = up * 0.25; sound.loop('wind', 0.06 + 0.94 * gust + high, { ease: 2 }); sound.loop('gale', clamp((sky?.gale || 0) + storm * 0.6 + (sky?.dust || 0) * 0.5) * (0.5 + blow(now * 1.3 + 40)), { ease: 2.5 }); sound.loop('leaves', mix(TREES) * (0.08 + 0.92 * clamp(gust * 1.4)) * (up ? 0.3 : 1), { ease: 2 });
    sound.loop('rain', rain * (0.8 + 0.4 * blow(now * 0.6 + 90)), { ease: 2 }); sound.loop('sea', water.sea, { ease: 2 }); sound.loop('river', water.river, { pan: water.pan * 0.8, ease: 1 }); sound.loop('crickets', night ? mix(BUGS) * calm : 0, { ease: 4 }); sound.loop('cicadas', !night && sky?.hour === 'afternoon' ? mix(BUGS) * calm * 0.7 : 0, { ease: 5 }); sound.loop('gloom', trip ? clamp((M.gloom?.() || 0) * 1.25 - 0.3) : 0, { ease: 3 });
    // Fire close by: whatever burns, and the lamps of home.
    let fire = sim.yard ? sound.hear([HEARTH[0], 0, HEARTH[1]], 5).gain : 0; if (F) { for (const a of sim.zones) if (a.ttl > 0 && a.statusId === 'burning') fire = Math.max(fire, sound.hear(a.pos, 5).gain); let n = 0; for (const f of F.foes) if (f.status?.burning && !f.dead) n = Math.max(n, sound.hear(f.pos, 4).gain); fire = Math.max(fire, n * 0.6); } sound.loop('fire', fire, { ease: 0.4 });
    // Birds and others, each from somewhere around. They fall silent in a fight and in the rain.
    const fight = F ? F.sinceAttack < 4 || F.foes.some((f) => f.hunt && !f.dead && Math.hypot(f.pos[0] - p.pos[0], f.pos[2] - p.pos[2]) < 14) : false;
    if (!paused && mode !== 'carried') { const minute = new Map(); for (const [id, w] of land) for (const [who, n] of (night ? NIGHT : DAY)[id] || []) minute.set(who, (minute.get(who) || 0) + n * w); for (const [who, n] of minute) { if (wait[who] == null) wait[who] = r.range(0.1, 1) * (60 / n); wait[who] -= dt * (fight ? 0.15 : 1) * calm; if (wait[who] <= 0) { wait[who] = (-Math.log(1 - r() * 0.95) * 60) / n + 1.5; const a = r() * 6.283, d = r.range(9, 34); sound.play(who, { pos: [eyes.pos[0] + Math.sin(a) * d, 4, eyes.pos[2] + Math.cos(a) * d], near: 16, wet: 0.5, gap: 0 }); } } }
    if (sky?.lightning && (flash -= dt) <= 0) { flash = r.range(7, 17); sound.play('farThunder', { gain: r.range(0.6, 1.1), rate: r.range(0.8, 1.1) }); }

    // The player: a ball that whirs, a little higher and louder the faster it is. No beats: they were heard as thumping. Through grass and water it sounds like that.
    const v = Math.hypot(p.vel?.[0] || 0, p.vel?.[2] || 0), goes = !paused && p.state === 'active' && !drone && p.pos[1] < 0.15 ? clamp(v / 9) : 0, soft = p.sneak ? 0.3 : 1, deep = sim.ground ? waterAt(sim.ground, p.pos[0], p.pos[2]) : 0, grassy = trip && ['tallgrass', 'tallGrass', 'grass'].includes(sim.terrainAt(p.pos)?.id);
    const top = trip ? M.world.regions.at(p.pos[0], p.pos[2]).top : null, road = trip && goes ? M.world.roads.near(p.pos[0], p.pos[2], M.world.wide).road : null, under = road && top !== 'city' ? '' : GROUND[top] || '', floor = FLOORS.includes(under) ? under : '';
    for (const f of FLOORS) sound.loop(`roll${f}`, deep > 0.1 || f !== floor ? 0 : goes * soft * (grassy ? 0.4 : 1), { rate: 0.8 + 0.4 * goes, ease: 0.3 }); sound.loop('motor', goes * soft, { rate: 0.78 + 0.45 * goes, ease: 0.3 }); sound.loop('wade', deep > 0.1 ? 0.25 + goes : 0, { rate: 0.8 + 0.5 * goes, ease: 0.25 }); sound.loop('grass', grassy ? goes * soft : 0, { rate: 0.8 + 0.5 * goes, ease: 0.2 });
    sound.loop('drone', drone && !paused ? 0.7 : 0, { rate: 0.85 + 0.4 * clamp(drone ? Math.hypot(...M.drone.vel) / 30 : 0), ease: 0.4 });
    // Little health left: the heart is heard.
    const low = p.state === 'active' && out && p.rt.hp < p.rt.maxHp * 0.3; if (low && !paused && (beat -= dt) <= 0) { beat = 0.75 + (p.rt.hp / p.rt.maxHp) * 1.2; sound.play('heartbeat', { gain: 0.9 }); }
    // Steps of the big ones, and small friends who say something now and then.
    if (F && !paused) { for (const f of F.foes) if (f.size > 1.7 && !f.dead && !f.asleep && !f.def?.still && !f.aloft) { const w = Math.hypot(f.vel?.[0] || 0, f.vel?.[2] || 0); if (w > 0.6) { f.id === stepped || (stepped = f.id); far += (w * dt) / (f.size * 0.75); if (far > 1) { far = 0; sound.play('stomp', { pos: f.pos, near: f.size > 3 ? 22 : 9, rate: f.size > 3 ? 0.75 : 1.1, gap: 0.12 }); } } } }
    if (!fight && !paused && (wait.chat = (wait.chat ?? 12) - dt) <= 0) { wait.chat = r.range(14, 34); if (trip) { const g = M.friends.groups.filter((q) => !q.out), one = g.length && r.pick(g), u = one && M.friends.bodies(one)[0]; if (u) voice(one.species, p.sneak ? 'sleepy' : 'yes', { pos: u.pos, gain: p.sneak ? 0.4 : 0.6 }); } else if (sim.yard && sim.agents.length) { const a = r.pick(sim.agents); voice(a.speciesId, r.pick(['yes', 'happy', 'sleepy', 'call']), { pos: a.pos, gain: 0.7 }); } }
  }
  // Whatever goes wrong with a sound, the game goes on.
  let broken = false; const safely = (run) => (...a) => { if (broken) return; try { run(...a); } catch (e) { broken = true; console.error('The sound stops:', e); } };
  return { onEvent: safely(onEvent), update: safely(update) };
}
