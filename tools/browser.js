// Finds a browser for the tools that look at the page (tools/page.js, tools/shots.js).
//
// They need `playwright-core`, which is not part of this repo. Get it once, outside the repo:
//
//   npm install --prefix ~/.tinies-tools playwright-core@1.66.1
//
// SHOTS_MODULES points at another node_modules folder that has it, if you keep it elsewhere.
// Which browser: SHOTS_BROWSER or CHROME_PATH if set (the full path of a Chrome or Edge), else the
// Edge or Chrome on the computer.
// SHOTS_SOFT=1 draws without a graphics card. That is the default anywhere but Windows and macOS.

import { createRequire } from 'node:module';
import { homedir } from 'node:os';
import { join, resolve } from 'node:path';

const modules = process.env.SHOTS_MODULES || join(homedir(), '.tinies-tools', 'node_modules'), own = process.env.SHOTS_BROWSER || process.env.CHROME_PATH, windows = process.platform === 'win32';
/** No graphics card: pictures are right, but frame times mean nothing. */
export const soft = process.env.SHOTS_SOFT ? process.env.SHOTS_SOFT !== '0' : !windows && process.platform !== 'darwin';

export async function launch(extra = []) {
  const need = createRequire(join(resolve(modules), 'x.js')); let kit;
  try { kit = need('playwright-core'); } catch { console.error(`No playwright-core in ${modules}. Get it with:\n  npm install --prefix ~/.tinies-tools playwright-core@1.66.1`); process.exit(1); }
  const args = [...(soft ? ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] : ['--enable-gpu', '--ignore-gpu-blocklist', ...(windows ? ['--use-angle=d3d11'] : [])]), ...extra];
  const ways = own ? [{ executablePath: own }] : windows ? [{ channel: 'msedge' }, { channel: 'chrome' }] : [{ channel: 'chrome' }, { channel: 'msedge' }];
  const why = [];
  for (const way of ways) try { return await kit.chromium.launch({ ...way, args }); } catch (e) { why.push(e.message.split('\n')[0]); }
  console.error(`No browser could be started. Set SHOTS_BROWSER to the full path of a Chrome or Edge.\n${why.join('\n')}`); process.exit(1);
}
