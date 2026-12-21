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

/** Tuning editor: every value in the tuning data, editable while the game runs. */
export function createTuningEditor(container, db, onChange) {
  container.classList.add('tuning');
  container.append(h('p', { class: 'muted', text: 'Every tuning value. Changes apply immediately and last until the page reloads.' }));
  const defaults = JSON.parse(JSON.stringify(db.tuning));
  const inputs = [];

  for (const [section, values] of Object.entries(db.tuning)) {
    const box = h('fieldset', {}, h('legend', { text: section }));
    for (const [key, value] of Object.entries(values)) {
      const list = Array.isArray(value) ? value : [value];
      const row = h('label', { class: 'tuning-row' }, h('span', { text: key }));
      list.forEach((v, i) => {
        if (typeof v !== 'number') return;
        const input = h('input', { type: 'number', step: 'any', value: String(v), 'data-key': `${section}.${key}${Array.isArray(value) ? `.${i}` : ''}` });
        input.addEventListener('change', () => {
          const n = Number(input.value);
          if (!Number.isFinite(n)) return;
          if (Array.isArray(value)) db.tuning[section][key][i] = n; else db.tuning[section][key] = n;
          input.classList.toggle('changed', n !== (Array.isArray(value) ? defaults[section][key][i] : defaults[section][key]));
          onChange?.(section, key);
        });
        inputs.push({ input, section, key, i: Array.isArray(value) ? i : null });
        row.append(input);
      });
      box.append(row);
    }
    container.append(box);
  }
  const reset = h('button', { text: 'Reset all to defaults' });
  reset.addEventListener('click', () => {
    for (const { input, section, key, i } of inputs) {
      const d = i == null ? defaults[section][key] : defaults[section][key][i];
      if (i == null) db.tuning[section][key] = d; else db.tuning[section][key][i] = d;
      input.value = String(d);
      input.classList.remove('changed');
    }
    onChange?.();
  });
  container.prepend(reset);
}
