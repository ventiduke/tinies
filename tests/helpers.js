// Test helper: load the JSON data from disk and build the database the same way the browser does.
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { createDb, DATA_FILES } from '../src/core/data.js';

export const ROOT = fileURLToPath(new URL('..', import.meta.url));

export function loadRaw() {
  const raw = {};
  for (const name of DATA_FILES) raw[name] = JSON.parse(readFileSync(`${ROOT}data/${name}.json`, 'utf8'));
  return raw;
}
/** A fresh database per call, so tests can change tuning without affecting each other. */
export const loadDb = () => createDb(loadRaw());
