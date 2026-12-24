// Pictures of the nature library, and a check that every group and every ready-made place draws without errors.
//
//   node tools/nature.js OUTDIR                               every group and place
//   node tools/nature.js OUTDIR wood="place=oakForest&weather=storm" near="only=oak1,moon1"
//                                                             your own: NAME=what comes after nature.html?
//   node tools/nature.js OUTDIR fox="beasts:only=fox&do=walk"  the same for creatures.html
//   node tools/nature.js OUTDIR bang="effects:strip=explosion"  the same for effects.html
//   node tools/nature.js OUTDIR effects                        every group of effects, by day and at night
//
// It ends with exit code 1 if something broke, or if a place costs more than 200 draw calls or 400,000 triangles.
// It starts its own server and needs `playwright-core`: see browser.js.

import { spawn } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { TITLES } from '../src/game/fx/list.js';
import { PLACES } from '../src/game/nature/recipes.js';
import { launch, soft } from './browser.js';

const [outArg, ...rest] = process.argv.slice(2), out = resolve(outArg || 'shots/nature'), PORT = 8093;
const effects = Object.keys(TITLES).flatMap((g) => [[`fx-${g}`, `effects:group=${g}&k=0.16`], [`fx-${g}-later`, `effects:group=${g}&k=0.4&time=night`]]);
const jobs = rest[0] === 'effects' ? effects : rest.length ? rest.map((a) => [a.slice(0, a.indexOf('=')), a.slice(a.indexOf('=') + 1)]) : [...['trees', 'plants', 'rocks', 'ruins', 'homes', 'village', 'relics', 'lairs', 'land', 'sky'].map((g) => [g, `group=${g}`]), ...['gentle', 'monsters', 'machines'].flatMap((g) => [[g, `beasts:group=${g}`], [`${g}-walk`, `beasts:group=${g}&do=walk`], [`${g}-attack`, `beasts:group=${g}&do=attack`]]), ...Object.keys(PLACES).map((p) => [p, `place=${p}`]), ...effects];
mkdirSync(out, { recursive: true });
const server = spawn(process.execPath, [join(dirname(fileURLToPath(import.meta.url)), 'serve.js'), String(PORT)], { stdio: 'ignore' }), browser = await launch(), bad = [];
await new Promise((r) => setTimeout(r, 600));
async function picture([name, query]) {
  const page = await browser.newPage({ viewport: { width: 1600, height: 900 } });
  page.on('console', (m) => { if (['error', 'warning'].includes(m.type()) && !/GPU stall|404/.test(m.text())) bad.push(`${name}: ${m.text().slice(0, 400)}`); }); page.on('pageerror', (e) => bad.push(`${name}: ${e.message}`));
  try {
    const sheet = query.startsWith('beasts:'), fx = query.startsWith('effects:'); await page.goto(`http://localhost:${PORT}/${fx ? `effects.html?hud=0&${query.slice(8)}` : sheet ? `creatures.html?hud=0&at=1.3&${query.slice(7)}` : `nature.html?hud=0&at=7&${query}`}`); await page.waitForFunction(() => globalThis.__nature?.ready, null, { timeout: 90000 }); await page.waitForTimeout(500);
    await page.screenshot({ path: join(out, `${name}.jpg`), type: 'jpeg', quality: 88 });
    const { calls, triangles } = await page.evaluate(() => globalThis.__nature); console.log(`${name.padEnd(16)} ${String(calls).padStart(4)} draw calls ${String(triangles).padStart(8)} triangles`);
    if (sheet) { const lost = await page.evaluate(() => globalThis.creatures.crowd.filter(({ beast }) => Object.values(beast.joints).some((b) => !b.matrixWorld.elements.every(Number.isFinite))).map(({ beast }) => beast.id)); if (lost.length) bad.push(`${name}: ${lost.join(', ')} fell apart`); }
    if (triangles < 400) bad.push(`${name} shows nothing`);
    if (fx && calls > 60) bad.push(`${name} takes ${calls} draw calls`);
    if (!fx && query.includes('place=') && (calls > 200 || triangles > 400000)) bad.push(`${name} costs too much`);
  } catch (e) { bad.push(`${name}: ${e.message.split('\n')[0]}`); }
  await page.close();
}
const line = [...jobs]; await Promise.all(Array.from({ length: soft ? 1 : 3 }, async () => { while (line.length) await picture(line.shift()); }));
await browser.close(); server.kill();
console.log(bad.length ? `\nBroken:\n${[...new Set(bad)].join('\n')}` : '\nAll fine.'); process.exit(bad.length ? 1 : 0);
