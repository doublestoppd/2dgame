// Small plain-DOM helpers for the editor UI (no framework).

export const $ = <T extends HTMLElement>(id: string): T => document.getElementById(id) as T;

type Child = Node | string | null | undefined | false;

/** Create an element: h('button', { class: 'primary', title: '...' }, 'OK') */
export function h<K extends keyof HTMLElementTagNameMap>(tag: K, attrs: Record<string, string | boolean | number> = {}, ...children: Child[]): HTMLElementTagNameMap[K] {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (k === 'class') el.className = String(v);
    else if (typeof v === 'boolean') {
      if (v) el.setAttribute(k, '');
    } else el.setAttribute(k, String(v));
  }
  // Text is wrapped in a real text node and added with appendChild: some
  // browser add-ons and in-app browsers replace append() with a version
  // that crashes when it is given plain text.
  for (const c of children) if (c !== null && c !== undefined && c !== false) el.appendChild(typeof c === 'string' ? document.createTextNode(c) : c);
  return el;
}

/** Append children with plain appendChild (see the note in h()). */
export function put(parent: Node, ...children: Child[]): void {
  for (const c of children) if (c !== null && c !== undefined && c !== false) parent.appendChild(typeof c === 'string' ? document.createTextNode(c) : c);
}

// ------------------------------------------------------------------ icons
// Line icons drawn in code (24 x 24, stroke = text colour). No image files.
const ICONS = {
  brush: ['M4 20l1-4L16 5l3 3L8 19z', 'M14 7l3 3'],
  eraser: ['M4 15l9-9 6 6-7 7H8z', 'M9 10l5 5', 'M12 19h8'],
  rect: ['M4 6h16v12H4z', 'M8 12h.01M12 12h.01M16 12h.01'],
  fill: ['M11 4l8 8-6 6a2 2 0 0 1-3 0l-5-5a2 2 0 0 1 0-3z', 'M5.5 12H18', 'M20 16c1 1.5 1.5 2.3 1.5 3a1.5 1.5 0 0 1-3 0c0-.7.5-1.5 1.5-3z'],
  pick: ['M17.5 3.5a2.1 2.1 0 0 1 3 3L18 9l-3-3z', 'M16 8l-8 8-4 4', 'M14 6l4 4', 'M6.5 17.5l-2 .5.5-2'],
  select: ['M6 3l12 9-5.5 1.2L16 20l-2.5 1.2-3.3-6.6L6 18z'],
  pan: ['M12 3v18M3 12h18', 'M9 6l3-3 3 3M9 18l3 3 3-3M6 9l-3 3 3 3M18 9l3 3-3 3'],
  playhere: ['M12 21s-6-5.5-6-10a6 6 0 0 1 12 0c0 4.5-6 10-6 10z', 'M10.5 8.5l4 2.5-4 2.5z'],
  place: ['M12 21s-6-5.5-6-10a6 6 0 0 1 12 0c0 4.5-6 10-6 10z', 'M12 8.5v5M9.5 11h5'],
  undo: ['M7 6l-4 4 4 4', 'M3 10h11a4.5 4.5 0 0 1 0 9h-3'],
  redo: ['M17 6l4 4-4 4', 'M21 10H10a4.5 4.5 0 0 0 0 9h3'],
  play: ['M8 5v14l11-7z'],
  close: ['M6 6l12 12M18 6L6 18'],
  layers: ['M12 4l9 5-9 5-9-5z', 'M3 14l9 5 9-5'],
  maps: ['M3 6l6-2 6 2 6-2v14l-6 2-6-2-6 2z', 'M9 4v14M15 6v14'],
  settings: ['M4 7h9M17 7h3M4 17h3M11 17h9', 'M15 5a2 2 0 1 0 0 4 2 2 0 0 0 0-4z', 'M9 15a2 2 0 1 0 0 4 2 2 0 0 0 0-4z'],
  warn: ['M12 4l9.5 16h-19z', 'M12 10v4.5M12 17.4v.2'],
  grid: ['M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z'],
  more: ['M5 12h.01M12 12h.01M19 12h.01'],
  plus: ['M12 5v14M5 12h14'],
  minus: ['M5 12h14'],
  fit: ['M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5'],
  bag: ['M5 8h14l-1 12H6z', 'M9 8V6a3 3 0 0 1 6 0v2'],
  help: ['M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18z', 'M9.5 9.5a2.5 2.5 0 1 1 3.5 2.3c-.7.4-1 .9-1 1.7', 'M12 17v.2'],
  import: ['M12 4v10M8 10l4 4 4-4', 'M4 16v4h16v-4'],
  export: ['M12 14V4M8 8l4-4 4 4', 'M4 16v4h16v-4'],
  trash: ['M5 7h14M9 7V4h6v3', 'M7 7l1 13h8l1-13'],
  revert: ['M4 5v5h5', 'M4.6 10a8 8 0 1 1 1.3 7'],
  chevron: ['M6 9l6 6 6-6'],
  resize: ['M4 4h16v16H4z', 'M9 15l6-6M15 13V9h-4'],
  newmap: ['M6 3h9l4 4v14H6z', 'M12 10v6M9 13h6'],
  open: ['M14 4h6v6M20 4l-9 9', 'M18 14v6H4V6h6'],
  thing: ['M12 3l8 4.5v9L12 21l-8-4.5v-9z', 'M4 7.5l8 4.5 8-4.5M12 12v9'],
} as const;
export type IconName = keyof typeof ICONS;

const SVG_NS = 'http://www.w3.org/2000/svg';

/** An inline SVG icon. Decorative: the button around it carries the name. */
export function icon(name: IconName): SVGSVGElement {
  const svg = document.createElementNS(SVG_NS, 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('class', `icon icon-${name}`);
  svg.setAttribute('aria-hidden', 'true');
  svg.setAttribute('focusable', 'false');
  for (const d of ICONS[name]) {
    const path = document.createElementNS(SVG_NS, 'path');
    path.setAttribute('d', d);
    svg.appendChild(path);
  }
  return svg;
}

/** A button with an icon and (optionally hidden by CSS) a text label. */
export function iconButton(name: IconName, label: string, title: string, onClick: () => void, cls = ''): HTMLButtonElement {
  const b = h('button', { type: 'button', title, class: `ib ${cls}`.trim(), 'aria-label': label }, icon(name), h('span', { class: 'lbl' }, label));
  b.onclick = onClick;
  return b;
}

export function button(label: string, title: string, onClick: () => void, cls = ''): HTMLButtonElement {
  const b = h('button', { type: 'button', title, class: cls }, label);
  b.onclick = onClick;
  return b;
}

/** A labelled form row: [label] [control]. */
export function row(label: string, control: HTMLElement, title = ''): HTMLElement {
  return h('label', { class: 'row', title }, h('span', {}, label), control);
}

export function hint(text: string): HTMLElement {
  return h('p', { class: 'hint' }, text);
}

export function textInput(value: string, onCommit: (v: string) => void, placeholder = ''): HTMLInputElement {
  const el = h('input', { type: 'text', placeholder, spellcheck: 'false', autocomplete: 'off' });
  el.value = value;
  el.onchange = () => onCommit(el.value);
  return el;
}

export function textArea(value: string, onCommit: (v: string) => void): HTMLTextAreaElement {
  const el = h('textarea', { rows: 3 });
  el.value = value;
  el.onchange = () => onCommit(el.value);
  return el;
}

/** Number box. Bad input snaps back to the previous value. */
export function numberInput(value: number, onCommit: (v: number) => void, opts: { min?: number; max?: number; integer?: boolean } = {}): HTMLInputElement {
  const el = h('input', { type: 'number', step: opts.integer === false ? 'any' : '1' });
  if (opts.min !== undefined) el.min = String(opts.min);
  if (opts.max !== undefined) el.max = String(opts.max);
  el.value = String(value);
  el.onchange = () => {
    let v = Number(el.value);
    if (el.value.trim() === '' || !Number.isFinite(v)) {
      el.value = String(value);
      return;
    }
    if (opts.integer !== false) v = Math.round(v);
    if (opts.min !== undefined) v = Math.max(opts.min, v);
    if (opts.max !== undefined) v = Math.min(opts.max, v);
    el.value = String(v);
    onCommit(v);
  };
  return el;
}

export function checkbox(value: boolean, onCommit: (v: boolean) => void): HTMLInputElement {
  const el = h('input', { type: 'checkbox' });
  el.checked = value;
  el.onchange = () => onCommit(el.checked);
  return el;
}

/** A checkbox with its label on the right. */
export function check(label: string, value: boolean, onCommit: (v: boolean) => void, title = ''): HTMLElement {
  return h('label', { class: 'check', title }, checkbox(value, onCommit), label);
}

export function selectInput(options: readonly (readonly [value: string, label: string])[], value: string, onCommit: (v: string) => void): HTMLSelectElement {
  const el = h('select');
  let list = options;
  // Keep a value that is not in the list visible instead of silently changing it.
  if (!list.some(([v]) => v === value)) list = [[value, value === '' ? '(choose)' : `${value} (not found)`], ...list];
  for (const [v, l] of list) el.add(new Option(l, v));
  el.value = value;
  el.onchange = () => onCommit(el.value);
  return el;
}

const OTHER = '\u0000other';

/** A select of known choices plus "Other..." to type any value. */
export function comboInput(options: readonly (readonly [string, string])[], value: string, onCommit: (v: string) => void, askText: string): HTMLSelectElement {
  const el = selectInput([...options, [OTHER, 'Other (type it in)...']], value, (picked) => {
    if (picked !== OTHER) {
      value = picked;
      return onCommit(picked);
    }
    const typed = prompt(askText, value);
    if (typed === null) {
      el.value = value;
      return;
    }
    const v: string = typed.trim();
    if (![...el.options].some((o) => o.value === v)) el.add(new Option(v === '' ? '(choose)' : v, v), 0);
    el.value = v;
    value = v;
    onCommit(v);
  });
  return el;
}

/** A <datalist> of suggestions attached to a text input. */
let listCounter = 0;
export function withSuggestions(input: HTMLInputElement, values: readonly string[]): HTMLElement {
  if (values.length === 0) return input;
  const id = `dl-${++listCounter}`;
  const dl = h('datalist', { id });
  for (const v of values) put(dl, new Option(v, v));
  input.setAttribute('list', id);
  return h('span', { class: 'grow' }, input, dl);
}

export interface DialogButton {
  label: string;
  primary?: boolean;
  /** Return false to keep the dialog open (for example after bad input). */
  onClick?: () => boolean | void;
}

/** Show a modal dialog. Escape or a button closes it. */
export function openDialog(title: string, body: HTMLElement, buttons: DialogButton[] = [{ label: 'Close', primary: true }]): HTMLDialogElement {
  const dlg = h('dialog', { class: 'dialog' });
  const bar = h('div', { class: 'dialog-buttons' });
  for (const b of buttons) {
    put(bar, 
      button(b.label, '', () => {
        if (b.onClick?.() !== false) dlg.close();
      }, b.primary ? 'primary' : ''),
    );
  }
  const x = button('', 'Close', () => dlg.close(), 'dialog-x');
  x.setAttribute('aria-label', 'Close');
  x.appendChild(icon('close'));
  put(dlg, h('h1', {}, h('span', {}, title), x), h('div', { class: 'dialog-body' }, body), bar);
  dlg.addEventListener('close', () => dlg.remove());
  document.body.appendChild(dlg);
  dlg.showModal();
  return dlg;
}

/** Start a file download from text. */
export function download(name: string, text: string): void {
  const a = h('a', { download: name });
  a.href = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}
