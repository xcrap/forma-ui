import { moveNode } from './move.js';

export interface ColumnOptions {
  /** Remember this table's order and visibility in this browser. */
  storageKey?: string | undefined;
  /** True when a fixed heading remains even with all optional columns hidden. */
  allowEmpty?: boolean | undefined;
  narrowHidden?: readonly string[] | undefined;
  /** Switch to the narrow settings below this many rem. The default matches Table cards. */
  narrowAt?: number | undefined;
}

interface Layout<Key extends string> {
  order: readonly Key[];
  visible: readonly Key[];
}

export interface Columns<Key extends string> extends Layout<Key> {
  readonly changed: boolean;
  canToggle(key: Key): boolean;
  toggle(key: Key): void;
  move(key: Key, step: -1 | 1): void;
  reset(): void;
  subscribe(listener: () => void): () => void;
}

interface ColumnStore<Key extends string> extends Columns<Key> {
  initial(): Layout<Key>;
  snapshot(): Layout<Key>;
  restore(): void;
  setNarrow(phone: boolean): void;
}

export function columnState<Key extends string>(
  keys: readonly Key[],
  { storageKey, allowEmpty, narrowHidden = [] }: ColumnOptions = {},
): ColumnStore<Key> {
  const known = new Set(keys);
  if (known.size !== keys.length || keys.some((key) => !key))
    throw new TypeError('Expected a unique, nonempty key for each column');
  const name = storageKey && 'fui:columns:' + storageKey;
  const initial = { order: keys, visible: keys, changed: false };
  let order = keys;
  let narrow = false;
  const defaults = (phone: boolean) => {
    const hidden = keys.filter((key) => phone && narrowHidden.includes(key));
    if (!allowEmpty && hidden.length === keys.length) hidden.shift();
    return hidden;
  };
  const wide = new Set<Key>();
  const small = new Set(defaults(true));
  const off = () => (narrow ? small : wide);
  function restore() {
    if (!name) return;
    try {
      const saved = JSON.parse(localStorage.getItem(name) ?? 'null');
      if (Array.isArray(saved?.order) && Array.isArray(saved.wide) && Array.isArray(saved.small)) {
        // Forget retired columns and leave new ones at their defaults.
        const kept = new Set<Key>(saved.order.filter((key: Key) => known.has(key)));
        order = [...kept, ...keys.filter((key) => !kept.has(key))];
        for (const key of kept)
          for (const [mode, hidden] of [
            [saved.wide, wide],
            [saved.small, small],
          ] as const) {
            if (mode.includes(key)) hidden.add(key);
            else hidden.delete(key);
          }
      } else {
        return;
      }
    } catch {
      // Storage can be blocked or the saved format out of date.
      return;
    }
    update(false);
  }
  function layout() {
    const hidden = off();
    if (!allowEmpty && hidden.size === keys.length) hidden.delete(order[0]);
    const original = defaults(narrow);
    return {
      order,
      visible: order.filter((key) => !hidden.has(key)),
      changed: order.some(
        (key, index) => keys[index] !== key || hidden.has(key) !== original.includes(key),
      ),
    };
  }
  let state = layout();
  const listeners = new Set<() => void>();
  function update(save = true) {
    state = layout();
    if (save && name) {
      try {
        localStorage.setItem(name, JSON.stringify({ order, wide: [...wide], small: [...small] }));
      } catch {
        // Keep the choices for this visit.
      }
    }
    for (const listener of listeners) listener();
  }
  return {
    get order() {
      return state.order;
    },
    get visible() {
      return state.visible;
    },
    get changed() {
      return state.changed;
    },
    snapshot: () => state,
    initial: () => initial,
    restore,
    setNarrow(phone: boolean) {
      if (phone === narrow) return;
      narrow = phone;
      update(false);
    },
    subscribe(listener: () => void) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    canToggle: (key: Key) => !!allowEmpty || state.visible.length > 1 || off().has(key),
    toggle(key: Key) {
      if (!known.has(key)) return;
      if (!off().delete(key)) {
        if (!allowEmpty && state.visible.length === 1) return;
        off().add(key);
      }
      update();
    },
    move(key: Key, step: -1 | 1) {
      const index = order.indexOf(key);
      const to = index + step;
      if (index < 0 || to < 0 || to >= order.length) return;
      const next = [...order];
      next.splice(index, 1);
      next.splice(to, 0, key);
      order = next;
      update();
    },
    reset() {
      order = keys;
      off().clear();
      for (const key of defaults(narrow)) off().add(key);
      update();
    },
  };
}

export interface ColumnWords {
  title?: string | undefined;
  reset?: string | undefined;
  done?: string | undefined;
  up?: ((label: string) => string) | undefined;
  down?: ((label: string) => string) | undefined;
  moved?: ((label: string, place: number, count: number) => string) | undefined;
}

/** The contents of a Forma Popover. React uses the same controls as HTML. */
export function columnPanel<Key extends string>(
  parent: HTMLElement,
  columns: Columns<Key>,
  labels: Record<Key, string>,
  words: ColumnWords = {},
) {
  const doc = parent.ownerDocument;
  function add<K extends keyof HTMLElementTagNameMap>(to: HTMLElement, tag: K, fui?: string) {
    const node = doc.createElement(tag);
    if (fui) node.dataset.fui = fui;
    to.append(node);
    return node;
  }
  function button(to: HTMLElement, label: string, icon?: string) {
    const control = add(to, 'button', 'button');
    control.type = 'button';
    control.dataset.variant = 'ghost';
    control.dataset.size = 'sm';
    if (icon) {
      control.dataset.iconOnly = '';
      control.setAttribute('aria-label', label);
      const mark = add(control, 'span', 'icon');
      mark.dataset.icon = icon;
      mark.setAttribute('aria-hidden', 'true');
    } else control.textContent = label;
    return control;
  }
  const box = add(parent, 'div');
  box.dataset.part = 'columns';
  const header = add(box, 'div', 'cluster');
  const title = add(header, 'strong');
  const reset = button(header, words.reset ?? 'Reset');
  reset.dataset.inset = 'block end';
  const list = add(box, 'ul', 'item-list');
  list.role = 'list';
  const status = add(box, 'span');
  status.dataset.part = 'announcement';
  status.role = 'status';
  const rows = new Map(
    columns.order.map((key) => {
      const li = add(list, 'li');
      const item = add(li, 'div', 'item');
      item.dataset.size = 'sm';
      const label = add(item, 'span');
      label.dataset.part = 'content';
      const up = button(item, '', 'arrow-up');
      const down = button(item, '', 'arrow-down');
      const visibility = add(item, 'label');
      visibility.dataset.part = 'visibility';
      const field = add(visibility, 'input', 'switch');
      field.type = 'checkbox';
      field.role = 'switch';
      field.setAttribute('switch', '');
      field.onchange = () => {
        columns.toggle(key);
        field.checked = columns.visible.includes(key);
      };
      function move(step: -1 | 1) {
        columns.move(key, step);
        const name = labels[key] ?? key;
        const place = columns.order.indexOf(key) + 1;
        const count = columns.order.length;
        const main = step < 0 ? up : down;
        const alternate = step < 0 ? down : up;
        (main.disabled ? alternate : main).focus({ preventScroll: true });
        status.textContent =
          words.moved?.(name, place, count) ?? name + ', ' + place + ' of ' + count;
      }
      up.onclick = () => move(-1);
      down.onclick = () => move(1);
      return [key, { li, label, up, down, field }] as const;
    }),
  );
  const done = button(box, words.done ?? 'Done');
  done.dataset.popoverClose = '';
  done.dataset.variant = 'secondary';
  delete done.dataset.size;
  reset.onclick = () => {
    columns.reset();
    list.querySelector<HTMLInputElement>('input:enabled')?.focus({ preventScroll: true });
  };
  function translate(names: Record<Key, string>, copy: ColumnWords = {}) {
    labels = names;
    words = copy;
    title.textContent = words.title ?? 'Columns';
    reset.textContent = words.reset ?? 'Reset';
    done.textContent = words.done ?? 'Done';
    for (const [key, { label, up, down, field }] of rows) {
      const name = labels[key] ?? key;
      label.textContent = name;
      field.setAttribute('aria-label', name);
      up.setAttribute('aria-label', words.up?.(name) ?? 'Move ' + name + ' up');
      down.setAttribute('aria-label', words.down?.(name) ?? 'Move ' + name + ' down');
    }
  }
  function render() {
    reset.disabled = !columns.changed;
    columns.order.forEach((key, index) => {
      const { li, up, down, field } = rows.get(key)!;
      if (list.children[index] !== li) moveNode(list, li, list.children[index]);
      up.disabled = index === 0;
      down.disabled = index === columns.order.length - 1;
      field.defaultChecked = field.checked = columns.visible.includes(key);
      field.disabled = !columns.canToggle(key);
    });
  }
  translate(labels, words);
  render();
  const stop = columns.subscribe(render);
  return {
    translate,
    destroy() {
      stop();
      box.remove();
    },
  };
}

type Row = HTMLTableRowElement;
type Cell = HTMLTableCellElement;

/** Configure only keyed columns. Fixed headings may span several cells, such as a photo and title. */
export function createColumns(
  table: HTMLTableElement,
  options: ColumnOptions & {
    panel?: HTMLElement | undefined;
    words?: ColumnWords | undefined;
  } = {},
): Columns<string> & { destroy(): void } {
  const head = Array.from(table.tHead?.rows ?? []).at(-1);
  if (!head) throw new TypeError('Expected a table with a header row');
  const slots = new Map<number, string>();
  const names: Record<string, string> = Object.create(null);
  let width = 0;
  let fixed = false;
  for (const cell of head.cells) {
    const key = cell.dataset.key;
    if (!cell.hidden && key && !cell.hasAttribute('data-fixed') && cell.colSpan === 1) {
      slots.set(width, key);
      names[key] = cell.getAttribute('aria-label') || cell.textContent.trim() || key;
    } else if (
      !cell.hidden &&
      cell.localName === 'th' &&
      !cell.querySelector('input[type=checkbox]')
    )
      fixed = true;
    width += cell.colSpan;
  }
  const keys = [...slots.values()];
  const columns = columnState(keys, { allowEmpty: fixed, ...options });
  columns.restore();
  // Rows arrive in the order of the original markup, even after the reader moved the headers.
  const sources = new WeakMap<Row, { source: Cell[]; drawn: Cell[] }>();
  const concealed = new WeakSet<Cell>();
  function draw(row: Row, { order, visible }: Layout<string> = columns) {
    const cells = row.cells;
    if (row !== head && row.parentElement === table.tHead) return;
    const previous = sources.get(row);
    let source: Cell[];
    if (!previous || previous.source.length !== cells.length) {
      source = Array.from(cells);
    } else if (previous.source.some((cell) => cell.parentNode !== row)) {
      // An inline replacement inherits its displayed slot. A fresh row uses the markup order.
      source = previous.source.some((cell) => cell.parentNode === row)
        ? previous.source.map((cell) => cells[previous.drawn.indexOf(cell)])
        : Array.from(cells);
    } else source = previous.source;
    const original = new Map<string, Cell>();
    let start = 0;
    for (const cell of source) {
      const key = slots.get(start);
      if (key && cell.colSpan === 1) original.set(key, cell);
      start += cell.colSpan;
    }
    // A detail or empty row already spans the whole table.
    if (original.size !== keys.length || start !== width) return;
    const drawn = previous?.drawn ?? [];
    if (source !== previous?.source) sources.set(row, { source, drawn });
    start = 0;
    let next = 0;
    for (const [index, cell] of source.entries()) {
      let wanted = cell;
      if (slots.has(start)) {
        const key = order[next++];
        wanted = original.get(key)!;
        const hidden = !visible.includes(key);
        if (hidden && !wanted.hidden) {
          wanted.hidden = true;
          concealed.add(wanted);
        } else if (!hidden && concealed.delete(wanted)) wanted.hidden = false;
      }
      drawn[index] = wanted;
      if (cells[index] !== wanted) moveNode(row, wanted, cells[index]);
      start += cell.colSpan;
    }
  }
  const observer = new MutationObserver((changes) => {
    const rows = new Set<Row>();
    for (const { target, addedNodes } of changes) {
      if (!addedNodes.length) continue;
      const parent = target as Element;
      if (parent.closest('table') !== table) continue;
      if (parent.localName === 'tr') rows.add(parent as Row);
      else if (parent === table || parent.matches('tbody, tfoot')) {
        for (const node of addedNodes) {
          if (node.nodeName === 'TR') rows.add(node as Row);
          if (node.nodeName === 'TBODY' || node.nodeName === 'TFOOT')
            for (const row of (node as HTMLTableSectionElement).rows) rows.add(row);
        }
      }
    }
    for (const row of rows) draw(row);
    observer.takeRecords();
  });
  const frame = table.closest('[data-fui="table-scroll"]') ?? table.parentElement;
  const win = table.ownerDocument.defaultView!;
  const measure = (width: number) => {
    if (!width) return;
    const rem = parseFloat(win.getComputedStyle(table.ownerDocument.documentElement).fontSize);
    columns.setNarrow(options.narrowAt ? width < options.narrowAt * rem : width <= 34 * rem);
  };
  let lastWidth = frame?.clientWidth ?? 0;
  measure(lastWidth);
  // Hiding a column can change row height. Never change it inside a resize notification.
  let next = 0;
  const resize = new win.ResizeObserver(([entry]) => {
    if (entry.contentRect.width === lastWidth) return;
    lastWidth = entry.contentRect.width;
    win.cancelAnimationFrame(next);
    next = win.requestAnimationFrame(() => measure(lastWidth));
  });
  if (frame) resize.observe(frame);
  function render() {
    for (const row of table.rows) draw(row);
    observer.takeRecords();
  }
  render();
  const stop = columns.subscribe(render);
  observer.observe(table, { subtree: true, childList: true });
  const { panel, words } = options;
  const wrapper = panel?.closest<HTMLElement>('[data-fui="popover"]');
  const hidden = wrapper?.hidden;
  const manager = panel && columnPanel(panel, columns, names, words);
  if (wrapper) wrapper.hidden = false;
  let destroyed = false;
  return Object.assign(columns, {
    destroy() {
      if (destroyed) return;
      destroyed = true;
      resize.disconnect();
      win.cancelAnimationFrame(next);
      observer.disconnect();
      stop();
      if (panel instanceof win.HTMLDialogElement && panel.open) panel.close();
      else if (panel?.popover && panel.matches(':popover-open')) panel.hidePopover();
      manager?.destroy();
      if (wrapper) wrapper.hidden = !!hidden;
      for (const row of table.rows) draw(row, columns.initial());
    },
  });
}
