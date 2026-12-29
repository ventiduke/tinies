// Builds the nature library: shapes in Blender, small copies for the game, and the list of pieces.
//
//   node tools/art/nature.js               every group, at the same time (about half a minute)
//   node tools/art/nature.js trees rocks   only these
//
// Needs Blender 4.2 or newer (BLENDER=path if it is somewhere unusual) and, once, outside the repo:
//   npm install --prefix ~/.tinies-tools @gltf-transform/cli@4.5.1
// NATURE_MODULES points at another node_modules folder that has it. `players` builds the bodies of the player.

import { spawn } from 'node:child_process';
import { existsSync, readFileSync, readdirSync, statSync, writeFileSync, mkdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { homedir } from 'node:os';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..'), FROM = join(ROOT, 'art', 'blender', 'nature'), NATURE = join(ROOT, 'assets', 'nature'), BEASTS = join(ROOT, 'assets', 'beasts'), PLAYERS = join(ROOT, 'assets', 'players');
const GROUPS = ['trees', 'plants', 'rocks', 'ruins', 'city', 'homes', 'village', 'relics', 'lairs', 'land', 'sky'], ALIVE = ['gentle', 'monsters', 'machines'], ROBOTS = ['players'], ALL = [...GROUPS, ...ALIVE, ...ROBOTS], to = (group) => (ROBOTS.includes(group) ? PLAYERS : ALIVE.includes(group) ? BEASTS : NATURE);
const installed = 'C:/Program Files/Blender Foundation';
const blender = process.env.BLENDER || (existsSync(installed) ? join(installed, readdirSync(installed).sort().pop(), 'blender.exe') : 'blender');
const transform = join(process.env.NATURE_MODULES || join(homedir(), '.tinies-tools', 'node_modules'), '@gltf-transform', 'cli', 'bin', 'cli.js');
if (!existsSync(transform)) { console.error('No @gltf-transform/cli. Get it with:\n  npm install --prefix ~/.tinies-tools @gltf-transform/cli@4.5.1\nor set NATURE_MODULES to a node_modules folder that has it.'); process.exit(1); }

const run = (cmd, args) => new Promise((done, fail) => { let text = ''; const p = spawn(cmd, args); p.stdout.on('data', (d) => { text += d; }); p.stderr.on('data', (d) => { text += d; }); p.on('error', fail); p.on('close', (code) => (code ? fail(new Error(`${args.at(-1)}: ${text.slice(-1500)}`)) : done(text))); });
const wanted = process.argv.slice(2).length ? process.argv.slice(2) : ALL;
for (const d of [NATURE, BEASTS, PLAYERS]) mkdirSync(d, { recursive: true });
const results = await Promise.allSettled(wanted.map(async (group) => {
  const text = await run(blender, ['-b', '--factory-startup', '--python-exit-code', '1', '--python', join(FROM, 'build.py'), '--', group]);
  // `_fx` and the names must survive: no joining, no pruning, no simplifying.
  await run(process.execPath, [transform, 'optimize', join(FROM, 'out', `${group}.glb`), join(to(group), `${group}.glb`), '--compress', 'meshopt', '--flatten', 'false', '--join', 'false', '--palette', 'false', '--instance', 'false', '--simplify', 'false', '--prune', 'false']);
  console.log(`${text.trim().split('\n').filter((l) => /pieces/.test(l)).pop()}, ${Math.round(statSync(join(to(group), `${group}.glb`)).size / 1024)} KB`);
}));
const failed = results.filter((r) => r.status === 'rejected'); for (const r of failed) console.error(r.reason.message);
if (failed.length) process.exit(1);
// Groups that were not built keep what the list already says about them.
for (const [dir, groups] of [[NATURE, GROUPS], [BEASTS, ALIVE], [PLAYERS, ROBOTS]]) {
  const had = existsSync(join(dir, 'list.json')) ? JSON.parse(readFileSync(join(dir, 'list.json'), 'utf8')) : [];
  const list = groups.flatMap((g) => (wanted.includes(g) ? JSON.parse(readFileSync(join(FROM, 'out', `${g}.json`), 'utf8')) : had.filter((p) => p.group === g)));
  writeFileSync(join(dir, 'list.json'), `[\n${list.map((p) => `  ${JSON.stringify(p)}`).join(',\n')}\n]\n`);
  console.log(`${list.length} pieces in ${dir.slice(ROOT.length + 1).replaceAll('\\', '/')}/list.json`);
}
