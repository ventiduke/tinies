// Pictures of the nature library, and a check that every group and every ready-made place draws without errors.
//
//   node tools/nature.js OUTDIR                               every group and place
//   node tools/nature.js OUTDIR wood="place=oakForest&weather=storm" near="only=oak1,moon1"
//                                                             your own: NAME=what comes after nature.html?
//
// It ends with exit code 1 if something broke, or if a place costs more than 200 draw calls or 400,000 triangles.
// It starts its own server and needs `playwright-core`: see browser.js.

import { spawn } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { PLACES } from '../src/game/nature/recipes.js';
import { launch, soft } from './browser.js';

const [outArg, ...rest] = process.argv.slice(2), out = resolve(outArg || 'shots/nature'), PORT = 8093;
const jobs = rest.length ? rest.map((a) => [a.slice(0, a.indexOf('=')), a.slice(a.indexOf('=') + 1)]) : [...['trees', 'plants', 'rocks', 'ruins', 'land', 'sky'].map((g) => [g, `group=${g}`]), ...Object.keys(PLACES).map((p) => [p, `place=${p}`])];
mkdirSync(out, { recursive: true });
const server = spawn(process.execPath, [join(dirname(fileURLToPath(import.meta.url)), 'serve.js'), String(PORT)], { stdio: 'ignore' }), browser = await launch(), bad = [];
await new Promise((r) => setTimeout(r, 600));
async function picture([name, query]) {
  const page = await browser.newPage({ viewport: { width: 1600, height: 900 } });
  page.on('console', (m) => { if (['error', 'warning'].includes(m.type()) && !/GPU stall|404/.test(m.text())) bad.push(`${name}: ${m.text().slice(0, 400)}`); }); page.on('pageerror', (e) => bad.push(`${name}: ${e.message}`));
  try {
    await page.goto(`http://localhost:${PORT}/nature.html?hud=0&at=7&${query}`); await page.waitForFunction(() => globalThis.__nature?.ready, null, { timeout: 90000 }); await page.waitForTimeout(500);
    await page.screenshot({ path: join(out, `${name}.jpg`), type: 'jpeg', quality: 88 });
    const { calls, triangles } = await page.evaluate(() => globalThis.__nature); console.log(`${name.padEnd(16)} ${String(calls).padStart(4)} draw calls ${String(triangles).padStart(8)} triangles`);
    if (query.includes('place=') && (calls > 200 || triangles > 400000)) bad.push(`${name} costs too much`);
  } catch (e) { bad.push(`${name}: ${e.message.split('\n')[0]}`); }
  await page.close();
}
const line = [...jobs]; await Promise.all(Array.from({ length: soft ? 1 : 3 }, async () => { while (line.length) await picture(line.shift()); }));
await browser.close(); server.kill();
console.log(bad.length ? `\nBroken:\n${[...new Set(bad)].join('\n')}` : '\nAll fine.'); process.exit(bad.length ? 1 : 0);
