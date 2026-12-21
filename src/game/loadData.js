// Browser-side data loading: fetch the JSON in data/ and build the database.

import { createDb, DATA_FILES } from '../core/data.js';

export async function loadDb(base = new URL('../../data/', import.meta.url)) {
  const entries = await Promise.all(DATA_FILES.map(async (name) => {
    const res = await fetch(new URL(`${name}.json`, base));
    if (!res.ok) throw new Error(`Could not load data/${name}.json (${res.status})`);
    return [name, await res.json()];
  }));
  return createDb(Object.fromEntries(entries));
}
