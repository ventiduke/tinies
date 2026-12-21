// Debug panel shell: a tabbed overlay that the lab, world tools and tuning editor plug into.
// Toggle with the backquote key (`) or the button in the corner.

const h = (tag, attrs = {}, ...kids) => {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (k === 'class') e.className = v; else if (k === 'text') e.textContent = v; else e.setAttribute(k, v);
  }
  e.append(...kids);
  return e;
};

export function createDebugPanel(root, { onToggle } = {}) {
  const tabs = h('div', { class: 'debug-tabs' });
  const body = h('div', { class: 'debug-body' });
  const close = h('button', { class: 'debug-close', text: 'Close (`)', id: 'debug-close' });
  const panel = h('div', { class: 'debug-panel', id: 'debug-panel' }, h('div', { class: 'debug-head' }, tabs, close), body);
  root.append(panel);

  const pages = new Map();
  let active = null;

  function show(name) {
    active = name;
    panel.dataset.tab = name;
    for (const [n, p] of pages) {
      p.el.hidden = n !== name;
      p.tab.classList.toggle('active', n === name);
    }
  }
  function setOpen(open) {
    panel.classList.toggle('open', open);
    onToggle?.(open);
  }
  close.addEventListener('click', () => setOpen(false));

  return {
    /** Add a tab; returns the element to fill. */
    addTab(name, label) {
      const el = h('div', { class: 'debug-page' });
      const tab = h('button', { class: 'debug-tab', text: label, 'data-tab': name });
      tab.addEventListener('click', () => show(name));
      tabs.append(tab);
      body.append(el);
      pages.set(name, { el, tab });
      if (!active) show(name); else el.hidden = true;
      return el;
    },
    show,
    get open() { return panel.classList.contains('open'); },
    get activeTab() { return active; },
    setOpen,
    toggle() { setOpen(!panel.classList.contains('open')); },
  };
}

// ---- Tuning -----------------------------------------------------------------------------------

const TUNING_KEY = 'tinies.tuning.v1';

/** Every editable value in the tuning data as { path: ['section', 'key', ...], value }, numbers and text alike. */
export function tuningLeaves(tuning) {
  const out = [];
  const walk = (node, path) => {
    if (node !== null && typeof node === 'object') { for (const [k, v] of Object.entries(node)) walk(v, [...path, k]); return; }
    if (typeof node === 'number' || typeof node === 'string') out.push({ path, value: node });
  };
  walk(tuning, []);
  return out;
}
const getAt = (obj, path) => path.reduce((o, k) => (o == null ? undefined : o[k]), obj);
const setAt = (obj, path, value) => { const parent = getAt(obj, path.slice(0, -1)); if (parent != null && path[path.length - 1] in parent) parent[path[path.length - 1]] = value; };

/**
 * Apply tuning changes kept from an earlier session. Call once, before anything reads the
 * tuning. Returns how many values differ from the shipped data.
 */
export function loadSavedTuning(db, storage = globalThis.localStorage) {
  db.tuningDefaults = JSON.parse(JSON.stringify(db.tuning));
  let saved = {};
  try { saved = JSON.parse(storage.getItem(TUNING_KEY) || '{}') || {}; } catch { saved = {}; }
  let n = 0;
  for (const [key, value] of Object.entries(saved)) {
    const path = key.split('.'), was = getAt(db.tuning, path);
    if (was === undefined || typeof was !== typeof value || was === value) continue; // the data moved on: drop it
    setAt(db.tuning, path, value);
    n++;
  }
  return n;
}

/**
 * Tuning editor: every value in the tuning data, editable while the game runs. Changes apply at
 * once and are kept in this browser until reset, so a tuned build survives a reload.
 * @param onChange (section, key) => void, called after every change; onCount (n) => void with the number of changed values.
 */
export function createTuningEditor(container, db, onChange, { onCount, storage = globalThis.localStorage } = {}) {
  container.classList.add('tuning');
  const defaults = db.tuningDefaults || (db.tuningDefaults = JSON.parse(JSON.stringify(db.tuning)));
  const inputs = [];
  const changed = () => inputs.filter(({ path }) => getAt(db.tuning, path) !== getAt(defaults, path));
  const changes = () => Object.fromEntries(changed().map(({ path }) => [path.join('.'), getAt(db.tuning, path)]));
  const status = h('span', { class: 'muted', id: 'tuning-status' });
  const save = () => {
    const c = changes(), n = Object.keys(c).length;
    try { if (n) storage.setItem(TUNING_KEY, JSON.stringify(c)); else storage.removeItem(TUNING_KEY); } catch { /* ignore */ }
    status.textContent = n ? `${n} value${n === 1 ? '' : 's'} changed from the shipped data.` : 'All values are as shipped.';
    onCount?.(n);
  };
  const copy = (text, button) => {
    const done = () => { const was = button.textContent; button.textContent = 'Copied'; setTimeout(() => { button.textContent = was; }, 1200); };
    out.value = text; out.hidden = false; out.select();
    if (navigator.clipboard) navigator.clipboard.writeText(text).then(done, () => {}); else done();
  };

  const reset = h('button', { text: 'Reset all to shipped values', id: 'tuning-reset' });
  const copyChanges = h('button', { text: 'Copy the changes', id: 'tuning-copy-changes' });
  const copyAll = h('button', { text: 'Copy all as tuning.json', id: 'tuning-copy-all' });
  const out = h('textarea', { class: 'tuning-out', id: 'tuning-out', rows: '6', readonly: '' });
  out.hidden = true;
  container.append(
    h('p', { class: 'muted', text: 'Every tuning value. Changes apply immediately and are kept in this browser until you reset them. Copy them out to make them the shipped values in data/tuning.json.' }),
    h('div', { class: 'tool-row' }, reset, copyChanges, copyAll, status), out);

  for (const [section, values] of Object.entries(db.tuning)) {
    const box = h('fieldset', {}, h('legend', { text: section }));
    for (const leaf of tuningLeaves(values)) {
      const path = [section, ...leaf.path];
      const isNumber = typeof leaf.value === 'number';
      // Label: the key, with any position inside a list or nested object ("sizes 1 chance").
      const row = h('label', { class: 'tuning-row' }, h('span', { text: leaf.path.join(' '), title: path.join('.') }));
      const input = h('input', { type: isNumber ? 'number' : 'text', step: 'any', value: String(leaf.value), 'data-key': path.join('.') });
      if (!isNumber) input.classList.add('text');
      const mark = () => input.classList.toggle('changed', getAt(db.tuning, path) !== getAt(defaults, path));
      input.addEventListener('change', () => {
        const v = isNumber ? Number(input.value) : input.value;
        if (isNumber && (input.value.trim() === '' || !Number.isFinite(v))) { input.value = String(getAt(db.tuning, path)); return; }
        setAt(db.tuning, path, v);
        mark(); save();
        onChange?.(section, leaf.path[0]);
      });
      mark();
      inputs.push({ input, path });
      row.append(input);
      box.append(row);
    }
    container.append(box);
  }

  reset.addEventListener('click', () => {
    for (const { input, path } of inputs) {
      setAt(db.tuning, path, getAt(defaults, path));
      input.value = String(getAt(defaults, path));
      input.classList.remove('changed');
    }
    save();
    onChange?.();
  });
  copyChanges.addEventListener('click', () => copy(JSON.stringify(changes(), null, 2), copyChanges));
  copyAll.addEventListener('click', () => copy(JSON.stringify(db.tuning, null, 2), copyAll));
  save();
  return { changes, count: () => changed().length };
}
