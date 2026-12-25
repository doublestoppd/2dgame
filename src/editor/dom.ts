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
  put(dlg, h('h1', {}, title), h('div', { class: 'dialog-body' }, body), bar);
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
