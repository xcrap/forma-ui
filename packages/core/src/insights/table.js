import { localeOf } from '../locale.js';
import { moveNode } from '../move.js';
import { word } from '../words.js';

const box = '[data-ui="checkbox"]';
const textOf = (cell) => cell?.textContent.trim() ?? '';
const least = 48;

/**
 * What a table does beyond its markup. Each part is asked for by the author: `data-selectable`,
 * `data-sortable`, `data-resizable`, `data-narrow="cards"` and a button with `data-part="expand"`.
 */
export function enhanceTable(table) {
  const doc = table.ownerDocument;
  const win = doc.defaultView;
  const life = new AbortController();
  const { signal } = life;
  const frame = table.closest('[data-ui="table-frame"]');
  const on = (name) => name in table.dataset;
  const listen = (type, run) => table.addEventListener(type, run, { signal });
  const send = (name, detail) =>
    table.dispatchEvent(new CustomEvent(name, { bubbles: true, cancelable: true, detail }));

  const heads = () => Array.from(Array.from(table.tHead?.rows ?? []).at(-1)?.cells ?? []);
  const rowsOf = (body) => Array.from(body.rows);
  const rtl = () => win.getComputedStyle(table).direction === 'rtl';

  let status;
  /** Said once, for those who do not see what changed. */
  function say(words) {
    if (!status?.isConnected) {
      status = doc.createElement('span');
      status.dataset.part = 'announcement';
      status.setAttribute('role', 'status');
      (frame ?? table.parentElement).append(status);
    }
    status.textContent = words;
  }

  /* Selection. The checkboxes are the state, so a form sends them and a script can set them. */
  const boxes = () => Array.from(table.querySelectorAll('tbody > tr > :first-child > ' + box));
  const chosen = () =>
    boxes()
      .filter((input) => input.checked)
      .map((input) => input.value);
  let last;
  let known = '';
  function count(tell) {
    if (!on('selectable')) return;
    const values = chosen();
    const open = boxes().filter((input) => !input.disabled);
    const all = table.tHead?.querySelector(box);
    if (all) {
      all.checked = open.length > 0 && open.every((input) => input.checked);
      all.indeterminate = !all.checked && values.length > 0;
      all.disabled = !open.length;
    }
    const bar = frame?.querySelector('[data-part="selection"]');
    const number = bar?.querySelector('[data-part="count"]');
    // Safari does not look at :has(:checked) again when checked rows leave the page.
    bar?.toggleAttribute('data-empty', !values.length);
    // While the bar fades out it keeps the last number.
    if (number && values.length && number.textContent !== String(values.length))
      number.textContent = values.length;
    const now = JSON.stringify(values);
    if (now === known) return;
    known = now;
    if (!tell) return;
    send('ui:table-select', { values });
    say(values.length ? textOf(bar?.firstElementChild) || String(values.length) : '0');
  }
  function check(inputs, checked) {
    for (const input of inputs) if (!input.disabled) input.checked = checked;
  }
  function press(input, event) {
    if (input.closest('thead')) return check(boxes(), input.checked);
    const all = boxes();
    const [from, to] = [all.indexOf(last), all.indexOf(input)];
    if (event.shiftKey && from >= 0)
      check(all.slice(Math.min(from, to), Math.max(from, to) + 1), input.checked);
    last = input;
  }

  /* Order. Empty cells stay at the end, and a row that was opened takes its details along. */
  function sort(head) {
    const direction = head.getAttribute('aria-sort') === 'ascending' ? 'descending' : 'ascending';
    const column = head.cellIndex;
    if (!send('ui:table-sort', { column, key: head.dataset.key, direction })) return;
    for (const other of heads()) if (other !== head) other.removeAttribute('aria-sort');
    head.setAttribute('aria-sort', direction);
    const locale = localeOf(table);
    const { compare } = new Intl.Collator(locale, { numeric: true });
    const point = new Intl.NumberFormat(locale).format(1.5).match(/1(.)/)?.[1] ?? '.';
    const numeric = 'numeric' in head.dataset;
    const read = (row) => {
      const cell = row.cells[column];
      const text = cell?.dataset.value ?? textOf(cell);
      if (!text || !numeric || cell.dataset.value) return numeric && text ? Number(text) : text;
      const digits = text
        .replace(/[\u2212–]/g, '-')
        .replace(new RegExp(`[^\\d\\-${point}]`, 'g'), '');
      return digits ? Number(digits.replace(point, '.')) : '';
    };
    const turn = direction === 'ascending' ? 1 : -1;
    for (const body of table.tBodies) {
      const groups = [];
      for (const row of rowsOf(body)) {
        if (row.dataset.part === 'detail') groups.at(-1)?.rows.push(row);
        else if (!row.querySelector('[scope="rowgroup"], [data-part="empty"]'))
          groups.push({ rows: [row], value: read(row) });
      }
      groups.sort(({ value: a }, { value: b }) => {
        if (a === '' || b === '') return (a === '') - (b === '');
        return turn * (numeric ? a - b : compare(a, b));
      });
      for (const { rows } of groups) for (const row of rows) moveNode(body, row);
    }
  }

  /* Rows that open. */
  const detailOf = (button) => doc.getElementById(button.getAttribute('aria-controls'));
  function toggle(button) {
    const detail = detailOf(button);
    if (!detail || !send('ui:table-expand', { id: detail.id, open: detail.hidden })) return;
    detail.hidden = !detail.hidden;
    button.setAttribute('aria-expanded', String(!detail.hidden));
  }

  /* Widths. Until someone sets one, the browser finds them. */
  let tail;
  function measure() {
    if ('sized' in table.dataset) return;
    const all = heads();
    const widths = all.map((head) => head.getBoundingClientRect().width);
    all.forEach((head, index) => (head.style.inlineSize = widths[index] + 'px'));
    tail = Math.min(widths.at(-1), least * 2);
    table.dataset.sized = '';
    fill();
  }
  /** The last column takes what is left, and a table that is wider than its frame scrolls. */
  function fill() {
    const all = heads();
    all.at(-1).style.inlineSize = 'auto';
    const wide = all.slice(0, -1).reduce((sum, head) => sum + parseFloat(head.style.inlineSize), 0);
    table.style.minInlineSize = Math.ceil(wide + tail) + 'px';
  }
  function resize(grip, width) {
    const head = grip.parentElement;
    head.style.inlineSize = Math.max(least, Math.round(width)) + 'px';
    grip.setAttribute('aria-valuenow', parseInt(head.style.inlineSize));
    fill();
  }
  /** As wide as the longest text in the column. */
  function fit(grip) {
    const head = grip.parentElement;
    const range = doc.createRange();
    const { paddingInlineStart, paddingInlineEnd } = win.getComputedStyle(head);
    const room = parseFloat(paddingInlineStart) + parseFloat(paddingInlineEnd);
    const widths = Array.from(table.rows, (row) => {
      const cell = row.cells[head.cellIndex];
      if (!cell || cell.colSpan > 1) return 0;
      range.selectNodeContents(cell);
      if (cell === head) range.setEndBefore(grip);
      return range.getBoundingClientRect().width;
    });
    resize(grip, Math.max(...widths) + room + 2);
  }
  function resized(grip) {
    const head = grip.parentElement;
    const { cellIndex: column, dataset, offsetWidth: width } = head;
    send('ui:table-resize', { column, key: dataset.key, width });
  }
  function addGrips() {
    for (const head of heads().slice(0, -1)) {
      if (head.querySelector(':scope > [data-part="grip"], :scope > ' + box)) continue;
      const name = textOf(head);
      // The handle has the name of its column, which must not be read twice with every cell.
      if (name && !head.hasAttribute('aria-label')) head.setAttribute('aria-label', name);
      const grip = doc.createElement('span');
      const marks = { role: 'separator', tabindex: 0, 'aria-orientation': 'vertical' };
      marks['aria-label'] = name;
      marks['aria-valuemin'] = least;
      marks['aria-valuenow'] = Math.round(head.offsetWidth);
      for (const [key, value] of Object.entries(marks)) grip.setAttribute(key, value);
      grip.dataset.part = 'grip';
      head.append(grip);
    }
  }
  listen('pointerdown', (event) => {
    const grip = event.target.closest('[data-part="grip"]');
    if (!grip || event.button) return;
    // Without this the drag selects the names of the columns.
    event.preventDefault();
    grip.focus({ preventScroll: true });
    measure();
    const from = grip.parentElement.getBoundingClientRect().width;
    const way = rtl() ? -1 : 1;
    const drag = new AbortController();
    const options = { signal: AbortSignal.any([drag.signal, signal]) };
    let moved;
    grip.setPointerCapture(event.pointerId);
    grip.style.setProperty('--_through', table.offsetHeight + 'px');
    grip.toggleAttribute('data-active', true);
    grip.addEventListener(
      'pointermove',
      (move) => {
        moved = true;
        resize(grip, from + way * (move.clientX - event.clientX));
      },
      options,
    );
    const done = () => {
      drag.abort();
      grip.removeAttribute('data-active');
      if (moved) resized(grip);
    };
    grip.addEventListener('pointerup', done, options);
    grip.addEventListener('pointercancel', done, options);
  });
  listen('dblclick', (event) => {
    const grip = event.target.closest('[data-part="grip"]');
    if (!grip) return;
    measure();
    fit(grip);
    resized(grip);
  });
  listen('keydown', (event) => {
    const grip = event.target.closest('[data-part="grip"]');
    if (!grip || !/^(Arrow(Left|Right)|Enter)$/.test(event.key)) return;
    event.preventDefault();
    measure();
    if (event.key === 'Enter') fit(grip);
    else {
      const way = (event.key === 'ArrowRight') === rtl() ? -1 : 1;
      resize(
        grip,
        parseFloat(grip.parentElement.style.inlineSize) + way * (event.shiftKey ? 64 : 16),
      );
    }
    resized(grip);
  });

  // A press with Shift would select the text between the two rows.
  listen('mousedown', (event) => {
    if (event.shiftKey && on('selectable') && event.target.closest('td, th')?.querySelector(box))
      event.preventDefault();
  });
  listen('click', (event) => {
    const { target } = event;
    const expander = target.closest('button[data-part="expand"]');
    if (expander) return toggle(expander);
    if (on('selectable')) {
      if (target.matches(box)) return press(target, event);
      const input = target.matches('td, th') && target.querySelector(':scope > ' + box);
      if (input) {
        const { shiftKey } = event;
        input.focus({ preventScroll: true });
        return input.dispatchEvent(
          new MouseEvent('click', { bubbles: true, cancelable: true, shiftKey }),
        );
      }
    }
    const head = on('sortable') && target.closest('button')?.closest('thead th');
    if (head) sort(head);
  });
  listen('change', () => count(true));
  frame?.addEventListener(
    'click',
    (event) => {
      if (!event.target.closest('[data-select="none"]')) return;
      check(boxes(), false);
      count(true);
      // The button goes with the bar, so the focus returns to the box that rules all rows.
      table.tHead?.querySelector(box)?.focus({ preventScroll: true });
    },
    { signal },
  );
  // A form that is reset changes the boxes after it has said so.
  doc.addEventListener('reset', () => win.setTimeout(() => count(true)), { signal });

  /** The names of the columns inside every cell, and the roles that a new layout takes away. */
  function label() {
    const names = heads().map((head) => head.getAttribute('aria-label') ?? textOf(head));
    const roles = { TABLE: 'table', THEAD: 'rowgroup', TBODY: 'rowgroup', TFOOT: 'rowgroup' };
    for (const part of [table, table.tHead, ...table.tBodies, table.tFoot])
      part?.setAttribute('role', roles[part.tagName]);
    for (const row of table.rows) {
      row.setAttribute('role', 'row');
      const head = row.parentElement === table.tHead;
      for (const cell of row.cells) {
        const kind = cell.tagName === 'TD' ? 'cell' : head ? 'columnheader' : 'rowheader';
        cell.setAttribute('role', kind);
        const name = names[cell.cellIndex];
        const plain = !head && cell.colSpan === 1 && !cell.dataset.part && !cell.querySelector(box);
        if (plain && name && kind === 'cell' && cell.dataset.label !== name)
          cell.dataset.label = name;
      }
    }
  }
  function sync() {
    if (table.dataset.narrow === 'cards') label();
    if (on('resizable')) addGrips();
    for (const button of table.querySelectorAll('thead th > button:not([data-ui])'))
      button.setAttribute('aria-description', word(table, 'sortLabel'));
    for (const button of table.querySelectorAll('button[data-part="expand"]')) {
      const open = String(!detailOf(button)?.hidden);
      if (button.getAttribute('aria-expanded') !== open) button.setAttribute('aria-expanded', open);
    }
  }
  const observer = new MutationObserver((changes) => {
    const [sorted] = changes
      .filter((change) => change.attributeName === 'aria-sort')
      .map((change) => change.target)
      .filter((head) => /ing$/.test(head.getAttribute('aria-sort')));
    if (sorted) {
      const name = sorted.getAttribute('aria-label') ?? textOf(sorted);
      say(word(table, sorted.getAttribute('aria-sort') + 'Label', { name }));
    }
    if (changes.some((change) => change.type === 'childList')) {
      sync();
      // Rows can leave with their checkboxes, or arrive with checked ones.
      count(true);
    } else if (!sorted) sync();
  });
  sync();
  count(false);
  observer.observe(table, {
    childList: true,
    subtree: true,
    attributes: true,
    attributeFilter: ['aria-sort', 'data-narrow', 'data-resizable', 'data-selectable'],
  });
  table.addEventListener('ui:refresh', () => count(false), { signal });
  return () => {
    life.abort();
    observer.disconnect();
    status?.remove();
    for (const grip of table.querySelectorAll('[data-part="grip"]')) grip.remove();
  };
}

/** A table that is wider or higher than its frame gets a stop for the keys, which scroll it there. */
export function enhanceTableScroll(frame) {
  // What the author wrote stays.
  const named = frame.matches('[aria-label], [aria-labelledby]');
  const ours = ['tabindex', 'role', ...(named ? [] : ['aria-label', 'aria-labelledby'])].filter(
    (name) => !frame.hasAttribute(name),
  );
  function write(values) {
    for (const name of ours)
      if (values[name]) frame.setAttribute(name, values[name]);
      else frame.removeAttribute(name);
  }
  const observer = new ResizeObserver(() => {
    const { scrollWidth, clientWidth, scrollHeight, clientHeight } = frame;
    if (scrollWidth <= clientWidth + 1 && scrollHeight <= clientHeight + 1) return write({});
    const table = frame.querySelector('[data-ui="table"]');
    const title = table?.getAttribute('aria-labelledby');
    const label = title ? '' : (table?.getAttribute('aria-label') ?? textOf(table?.caption));
    write({
      tabindex: '0',
      role: (named || title || label) && 'region',
      'aria-label': label,
      'aria-labelledby': title,
    });
  });
  for (const element of [frame, ...frame.children]) observer.observe(element);
  return () => {
    observer.disconnect();
    write({});
  };
}
