import { byKey } from '../by-key.js';
import { made } from '../enhance.js';
import type { Detail } from '../events.js';
import { addStop } from '../f6.js';
import { focusedIn } from '../focus.js';
import { glideRows } from '../glide.js';
import { isLate } from '../late.js';
import { localeOf } from '../locale.js';
import { moveNode } from '../move.js';
import { standIn } from '../overlay-state.js';
import { showAll } from '../select-all.js';
import { offerSteps, SLIP } from '../steps.js';
import { word } from '../words.js';

type TableEvent = 'fui:table-select' | 'fui:table-sort' | 'fui:table-expand' | 'fui:table-resize';
type Row = HTMLTableRowElement;
type Cell = HTMLTableCellElement;
type Grip = HTMLElement & { parentElement: Cell };
interface Group {
  rows: Row[];
  value: number | string;
}

const box = '[data-fui="checkbox"]';
const frameSelector = '[data-fui="table-frame"]';
const expandSelector = 'button[data-part="expand"]';
const gripSelector = '[data-part="grip"]';
const gripOf = (element: Element) => element.closest<Grip>(gripSelector);
const textOf = (cell?: Element | null) => cell?.textContent.trim() ?? '';
const least = 48;

/**
 * What a table does beyond its markup. Each part is asked for by the author: `data-selectable`,
 * `data-sortable`, `data-resizable`, `data-narrow="cards"` and a button with `data-part="expand"`.
 */
export function enhanceTable(table: HTMLTableElement) {
  const doc = table.ownerDocument;
  const win = doc.defaultView!;
  const life = new AbortController();
  const { signal } = life;
  const around = table.closest(frameSelector);
  // The frame of a table in an opened row is that of the table around it.
  const isInner = around?.contains(table.parentElement!.closest('[data-fui="table"]'));
  const frame = isInner ? null : around;
  const on = (name: string) => name in table.dataset;
  // A row that was opened can hold a table too, which looks after itself.
  const isMine = ({ target }: { target: EventTarget | null }) =>
    (target as Element).closest('[data-fui="table"]') === table;
  const listen = <K extends keyof HTMLElementEventMap>(
    type: K,
    run: (event: HTMLElementEventMap[K] & { target: HTMLElement }) => void,
  ) =>
    table.addEventListener(
      type,
      (event) => isMine(event) && run(event as HTMLElementEventMap[K] & { target: HTMLElement }),
      { signal },
    );
  const send = <K extends TableEvent>(name: K, detail: Detail<K>, cancelable = false) =>
    table.dispatchEvent(new CustomEvent(name, { bubbles: true, cancelable, detail }));

  const heads = () => Array.from(Array.from(table.tHead?.rows ?? []).at(-1)?.cells ?? []);
  const shown = () => heads().filter((head) => !head.hidden);
  // A fixed heading can cover multiple cells, for example a picture and its title.
  const columnOf = (head: Cell) => {
    let column = 0;
    let width = 0;
    for (const cell of (head.parentElement as Row).cells) {
      if (cell === head) column = width;
      width += cell.colSpan;
    }
    return (row: Row) => {
      const { cells } = row;
      if (cells.length === width) return cells[column];
      let end = 0;
      for (const cell of cells) {
        end += cell.colSpan;
        if (column < end) return cell;
      }
    };
  };
  const rowsOf = (body: HTMLTableSectionElement) => Array.from(body.rows);
  const rtl = () => win.getComputedStyle(table).direction === 'rtl';

  let status: HTMLSpanElement | undefined;
  /** Said once, for those who do not see what changed. */
  function say(words: string) {
    if (!status?.isConnected) {
      status = made(doc.createElement('span'));
      status.dataset.part = 'announcement';
      status.setAttribute('role', 'status');
      (frame ?? table.parentElement!).append(status);
    }
    status.textContent = words;
  }

  /* Selection. The checkboxes are the state, so a form sends them and a script can set them. */
  const boxIn = (row: Row) =>
    row.firstElementChild?.querySelector<HTMLInputElement>(':scope > ' + box);
  const rows = () => Array.from(table.tBodies).flatMap(rowsOf);
  const selectAll = () => table.tHead?.querySelector<HTMLInputElement>(box);
  const boxes = () =>
    rows()
      .map(boxIn)
      .filter((input) => input != null);
  /** Read each checkbox once per update. Chosen neighbors look like one block. */
  function join() {
    if (!table.querySelector('tbody > tr > :first-child > ' + box)) return [];
    const inputs = [];
    const chosen = new Set<Element | null>();
    const all = rows();
    for (const row of all) {
      const input = boxIn(row);
      if (input) inputs.push(input);
      if (input?.checked || row.matches('[aria-selected="true"], [data-selected]')) chosen.add(row);
    }
    for (const row of all)
      if (!isLate(row))
        row.toggleAttribute('data-joined', chosen.has(row) && chosen.has(row.nextElementSibling));
    return inputs;
  }
  let last: HTMLInputElement | undefined;
  let known = '';
  let across: number | undefined;
  function count(tell: boolean) {
    const inputs = join();
    const bar = Array.from(frame?.querySelectorAll('[data-part="selection"]') ?? []).find(
      (part) => part.closest(frameSelector) === frame,
    );
    if (!bar && !on('selectable')) return;
    const values = inputs.filter((input) => input.checked).map((input) => input.value);
    // The master checkbox still belongs to this page. The bar can cover other pages too.
    const total = frame?.getAttribute('data-selection-count');
    const acrossPages = total != null && /^\d+$/.test(total);
    const amount = acrossPages ? Number(total) : values.length;
    // Safari does not tell the bar when a row is checked, or the last one of them leaves the page.
    bar?.toggleAttribute('data-instant', byKey());
    bar?.toggleAttribute('data-empty', !amount);
    bar?.toggleAttribute('data-chosen', amount > 0);
    if (!on('selectable')) return;
    const all = selectAll();
    if (bar) standIn(bar, selectAll);
    // The buttons go with the bar, so the focus goes to the box that rules all rows.
    if (!amount && bar?.contains(focusedIn(bar))) all?.focus({ preventScroll: true });
    // A row that is chosen for good counts as well.
    if (all && !isLate(all)) showAll(all, inputs, values.length > 0);
    const number = bar?.querySelector('[data-part="count"]');
    // While the bar fades out it keeps the last number.
    if (number && amount && !isLate(number) && number.textContent !== String(amount))
      number.textContent = String(amount);
    const announce = () =>
      say(amount ? textOf(bar?.firstElementChild) || String(amount) : word(table, 'noneLabel'));
    if (acrossPages && across !== undefined && amount !== across) announce();
    across = acrossPages ? amount : undefined;
    const now = JSON.stringify(values);
    if (now === known) return;
    known = now;
    if (!tell) return;
    // A paginated table can announce its own total across pages.
    if (send('fui:table-select', { values }, true) && !acrossPages) announce();
  }
  function check(inputs: HTMLInputElement[], checked: boolean) {
    // Every box draws its tick. Thousands of them at once would hold up the page for seconds.
    if (inputs.length > 500) {
      table.setAttribute('data-instant', '');
      win.requestAnimationFrame(() => win.setTimeout(() => table.removeAttribute('data-instant')));
    }
    for (const input of inputs) if (!input.disabled) input.checked = checked;
  }
  function press(input: HTMLInputElement, event: MouseEvent) {
    if (input.closest('thead')) return check(boxes(), input.checked);
    if (event.shiftKey && last) {
      const all = boxes();
      const from = all.indexOf(last);
      const to = all.indexOf(input);
      if (from >= 0 && to >= 0)
        check(all.slice(Math.min(from, to), Math.max(from, to) + 1), input.checked);
    }
    last = input;
  }

  /* Order. Empty cells stay at the end, and a row that was opened takes its details along. */
  let sortedBy: Cell | undefined;
  // A move queues a removal and an insertion. Other changes in that same turn,
  // even another move of the same row, still need sorting.
  const moves = new Map<Node, number>();
  function sort(head: Cell) {
    const direction = head.getAttribute('aria-sort') === 'ascending' ? 'descending' : 'ascending';
    const column = head.cellIndex;
    if (!send('fui:table-sort', { column, key: head.dataset.key, direction }, true)) return;
    for (const other of heads()) if (other !== head) other.removeAttribute('aria-sort');
    head.setAttribute('aria-sort', direction);
    sortedBy = head;
    order(true);
  }
  function order(remember?: boolean) {
    if (!sortedBy?.isConnected) return;
    const direction = sortedBy.getAttribute('aria-sort');
    if (!direction || !on('sortable')) return;
    const column = columnOf(sortedBy);
    const locale = localeOf(table);
    const { compare } = new Intl.Collator(locale, { numeric: true });
    const point = new Intl.NumberFormat(locale).format(1.5).match(/1(.)/)?.[1] ?? '.';
    const numeric = 'numeric' in sortedBy.dataset;
    const digits = new RegExp(`[^\\d\\-${point}]`, 'g');
    const read = (row: Row) => {
      const cell = column(row);
      const text = cell?.dataset.value ?? textOf(cell);
      if (!cell || !text || !numeric) return text;
      const number = cell.dataset.value
        ? Number(text)
        : parseFloat(
            text
              .replace(/[\u2212–]/g, '-')
              .replace(digits, '')
              .replace(point, '.'),
          );
      // A dash or a word in a column of numbers is no value.
      return Number.isNaN(number) ? '' : number;
    };
    const turn = direction === 'ascending' ? 1 : -1;
    for (const body of table.tBodies) {
      const groups: Group[] = [];
      const current = rowsOf(body);
      for (const row of current) {
        if (row.dataset.part === 'detail') groups.at(-1)?.rows.push(row);
        else if (!row.querySelector('[scope="rowgroup"], [data-part="empty"]'))
          groups.push({ rows: [row], value: read(row) });
      }
      // They find their places once all of them are there.
      if (current.some(isLate)) continue;
      const before = [...groups];
      groups.sort(({ value: a }, { value: b }) => {
        if (a === '' || b === '') return Number(a === '') - Number(b === '');
        // Every nonempty value returned by read() uses the same column type.
        return turn * (numeric ? (a as number) - (b as number) : compare(a as string, b as string));
      });
      if (groups.every((group, at) => group === before[at])) continue;
      const sorted = groups.flatMap(({ rows }) => rows);
      const moving = new Set(sorted);
      const next = [...current.filter((row) => !moving.has(row)), ...sorted];
      // Safari looks at all rows again for each one that moves, which takes a long table seconds.
      // Out and in together, it does that once.
      if (remember && next.length > 200 && !(body as { moveBefore?: unknown }).moveBefore) {
        const all = [...new Set<Node>([...next, ...body.childNodes])];
        body.replaceChildren();
        for (const node of all) moves.set(body.appendChild(node), 2);
        continue;
      }
      let place = body.firstElementChild;
      // Rows without a place of their own stay in front. Of the others only the ones that are not
      // where they belong move, because a long table is slow to lay out again.
      for (const row of next) {
        // The one that stands here belongs further down, and moves when it is its turn.
        if (row !== place && place?.nextElementSibling === row) place = row;
        if (row === place) place = place.nextElementSibling;
        else {
          moveNode(body, row, place);
          if (remember) moves.set(row, (moves.get(row) ?? 0) + 2);
        }
      }
    }
  }

  /* Rows that open. */
  const detailOf = (button: HTMLButtonElement) =>
    (button.getRootNode() as Document | ShadowRoot).getElementById?.(
      button.getAttribute('aria-controls')!,
    ) as (HTMLElement & { hidden: boolean }) | null | undefined;
  function toggle(button: HTMLButtonElement) {
    const detail = detailOf(button);
    if (!detail || !send('fui:table-expand', { id: detail.id, open: detail.hidden }, true)) return;
    detail.hidden = !detail.hidden;
    button.setAttribute('aria-expanded', String(!detail.hidden));
  }

  /* Widths. Until someone sets one, the browser finds them. */
  let tail: number;
  function fixWidths(all: Cell[]) {
    const widths = all.map((head) => head.getBoundingClientRect().width);
    all.forEach((head, index) => (head.style.inlineSize = widths[index] + 'px'));
    return widths;
  }
  function measure() {
    if ('sized' in table.dataset) return;
    const widths = fixWidths(shown());
    tail = Math.min(widths.at(-1)!, least * 2);
    table.dataset.sized = '';
    fill();
  }
  /** The last column takes what is left, and a table that is wider than its frame scrolls. */
  function fill() {
    const all = shown();
    if (!all.length) return;
    all.at(-1)!.style.inlineSize = 'auto';
    const wide = all.slice(0, -1).reduce((sum, head) => sum + parseFloat(head.style.inlineSize), 0);
    table.style.minInlineSize = Math.ceil(wide + tail) + 'px';
  }
  function resize(grip: Grip, width: number) {
    const head = grip.parentElement;
    head.style.inlineSize = Math.max(least, Math.round(width)) + 'px';
    tell(grip, parseInt(head.style.inlineSize));
    fill();
  }
  const stepBy = (grip: Grip, pixels: number) => {
    measure();
    resize(grip, parseFloat(grip.parentElement.style.inlineSize) + pixels);
    resized(grip);
  };
  /** A column has no upper limit, but without one the value would count as a part of 100. */
  function tell(
    grip: Grip,
    width = grip.parentElement.offsetWidth,
    room = table.parentElement?.clientWidth ?? 0,
  ) {
    grip.setAttribute('aria-valuenow', String(width));
    grip.setAttribute('aria-valuemax', String(Math.max(width, room)));
    grip.setAttribute('aria-valuetext', width + ' px');
  }
  /** As wide as the longest text in the column. */
  function fit(grip: Grip) {
    measure();
    const head = grip.parentElement;
    const range = doc.createRange();
    const { paddingInlineStart, paddingInlineEnd } = win.getComputedStyle(head);
    const room = parseFloat(paddingInlineStart) + parseFloat(paddingInlineEnd);
    const column = columnOf(head);
    const widths = Array.from(table.rows, (row) => {
      const cell = column(row);
      if (!cell || cell.colSpan > 1) return 0;
      range.selectNodeContents(cell);
      if (cell === head) range.setEndBefore(grip);
      return range.getBoundingClientRect().width;
    });
    resize(grip, Math.max(...widths) + room + 2);
    resized(grip);
  }
  function resized(grip: Grip) {
    const head = grip.parentElement;
    const { cellIndex: column, dataset, offsetWidth: width } = head;
    send('fui:table-resize', { column, key: dataset.key, width });
  }
  let previous: Cell[] = [];
  function addGrips() {
    const all = shown();
    let changed = all.length !== previous.length || all.some((head, i) => head !== previous[i]);
    previous = all;
    // A column can become the last when a neighbor moves or leaves.
    all
      .at(-1)
      ?.querySelector(':scope > [data-made]' + gripSelector)
      ?.remove();
    const columns = all.slice(0, -1);
    const grips: Grip[] = [];
    for (const head of columns) {
      const existing = head.querySelector<Grip>(':scope > ' + gripSelector);
      if (existing) {
        grips.push(existing);
        continue;
      }
      if (head.querySelector(':scope > ' + box) || isLate(head)) continue;
      const name = textOf(head);
      // The handle has the name of its column, which must not be read twice with every cell.
      if (name && !head.hasAttribute('aria-label')) head.setAttribute('aria-label', name);
      const grip = made(doc.createElement('span'));
      const marks: Record<string, string> = {
        role: 'separator',
        tabindex: '0',
        'aria-orientation': 'vertical',
        'aria-label': name,
        'aria-valuemin': String(least),
      };
      for (const [key, value] of Object.entries(marks)) grip.setAttribute(key, value);
      grip.dataset.part = 'grip';
      head.append(grip);
      grips.push(grip as Grip);
      changed = true;
    }
    if (!changed) return;
    if ('sized' in table.dataset) {
      if (!all.length) {
        delete table.dataset.sized;
        table.style.removeProperty('min-inline-size');
        return;
      }
      // Keep the widths the reader set. Only the new last column takes the space left over.
      fixWidths(columns.filter((head) => !head.style.inlineSize.endsWith('px')));
      fill();
    }
    // A new column can change every width. Read them all before writing any.
    if (!grips.length) return;
    const room = table.parentElement?.clientWidth ?? 0;
    const widths = grips.map((grip) => grip.parentElement.offsetWidth);
    grips.forEach((grip, index) => tell(grip, widths[index], room));
  }
  listen('focusin', ({ target }) => {
    if (target.dataset.part === 'grip') tell(target as Grip);
  });
  // Whether the last press on a grip went anywhere. The click that follows a drag is not one.
  let moved: boolean | undefined;
  listen('pointerdown', (event) => {
    const grip = gripOf(event.target);
    if (!grip || event.button) return;
    // Without this the drag selects the names of the columns.
    event.preventDefault();
    grip.focus({ preventScroll: true });
    let from: number;
    const way = rtl() ? -1 : 1;
    const drag = new AbortController();
    const options = { signal: drag.signal };
    // Safari forgets what AbortSignal.any() returns, and the column would stay with the pointer.
    signal.addEventListener('abort', () => drag.abort(), options);
    moved = false;
    grip.setPointerCapture(event.pointerId);
    grip.style.setProperty('--_through', table.offsetHeight + 'px');
    grip.toggleAttribute('data-active', true);
    grip.addEventListener(
      'pointermove',
      (move) => {
        if (move.pointerId !== event.pointerId) return;
        const travel = move.clientX - event.clientX;
        if (!moved) {
          if (Math.abs(travel) <= SLIP) return;
          moved = true;
          measure();
          from = grip.parentElement.getBoundingClientRect().width;
        }
        resize(grip, from + way * travel);
      },
      options,
    );
    const done = ({ pointerId }: PointerEvent) => {
      if (pointerId !== event.pointerId) return;
      drag.abort();
      grip.removeAttribute('data-active');
      if (moved) resized(grip);
    };
    grip.addEventListener('pointerup', done, options);
    grip.addEventListener('pointercancel', done, options);
  });
  listen('dblclick', (event) => {
    const grip = gripOf(event.target);
    if (grip) fit(grip);
  });
  listen('keydown', (event) => {
    const grip = gripOf(event.target);
    if (!grip || !/^(Arrow(Left|Right)|Enter)$/.test(event.key)) return;
    event.preventDefault();
    const way = (event.key === 'ArrowRight') === rtl() ? -1 : 1;
    if (event.key !== 'Enter') return stepBy(grip, way * (event.shiftKey ? 64 : 16));
    fit(grip);
  });

  // A press with Shift would select the text between the two rows.
  listen('mousedown', (event) => {
    if (event.shiftKey && on('selectable') && event.target.closest('td, th')?.querySelector(box))
      event.preventDefault();
  });
  listen('click', (event) => {
    const { target } = event;
    const grip = gripOf(target);
    if (grip && !moved)
      offerSteps(event, grip, { root: table, step: (way) => stepBy(grip, way * 16), signal });
    if (grip) return;
    const expander = target.closest<HTMLButtonElement>(expandSelector);
    if (expander) return toggle(expander);
    if (on('selectable')) {
      if (target.matches(box)) return press(target as HTMLInputElement, event);
      const input =
        target.matches('td, th') && target.querySelector<HTMLInputElement>(':scope > ' + box);
      if (input) {
        const { shiftKey } = event;
        input.focus({ preventScroll: true });
        return input.dispatchEvent(
          new MouseEvent('click', { bubbles: true, cancelable: true, shiftKey }),
        );
      }
    }
    const head = on('sortable') && target.closest('button')?.closest<Cell>('thead th');
    if (head) sort(head);
  });
  listen('change', () => count(true));
  frame?.addEventListener(
    'click',
    (event) => {
      const none = (event.target as Element).closest('[data-select="none"]');
      if (none?.closest(frameSelector) !== frame) return;
      check(boxes(), false);
      count(true);
      // The button goes with the bar, so the focus returns to the box that rules all rows.
      selectAll()?.focus({ preventScroll: true });
    },
    { signal },
  );
  // An action bar does this by itself.
  const plainBar = () => frame!.querySelector(':scope > [data-part="selection"]:not([data-fui])');
  if (frame) addStop(doc, { holder: plainBar }, signal);
  // A form that is reset changes the boxes after it has said so.
  doc.addEventListener('reset', () => win.setTimeout(() => count(true)), { signal });

  /** The names of the columns inside every cell, and the roles that a new layout takes away. */
  function label() {
    // A heading can cover several columns, even when the cells below it do not.
    const names = heads().flatMap((head) =>
      Array<string>(head.colSpan).fill(head.getAttribute('aria-label') ?? textOf(head)),
    );
    const roles: Record<string, string> = {
      TABLE: 'table',
      THEAD: 'rowgroup',
      TBODY: 'rowgroup',
      TFOOT: 'rowgroup',
    };
    const assign = (node: Element, role: string) => {
      if (node.getAttribute('role') !== role) node.setAttribute('role', role);
    };
    for (const part of [table, table.tHead, ...table.tBodies, table.tFoot])
      if (part && !isLate(part)) assign(part, roles[part.tagName]);
    for (const row of table.rows) {
      if (isLate(row)) continue;
      assign(row, 'row');
      const head = row.parentElement === table.tHead;
      let column = 0;
      for (const cell of row.cells) {
        const kind = cell.tagName === 'TD' ? 'cell' : head ? 'columnheader' : 'rowheader';
        assign(cell, kind);
        const name = names[column];
        const span = cell.colSpan;
        column += span;
        const plain = !head && span === 1 && !cell.dataset.part && !cell.querySelector(box);
        if (plain && name && kind === 'cell' && cell.dataset.label !== name)
          cell.dataset.label = name;
      }
    }
  }
  function sync() {
    if (table.dataset.narrow === 'cards') label();
    if (on('resizable')) addGrips();
    for (const button of table.tHead?.querySelectorAll('th > button:not([data-fui])') ?? [])
      if (!isLate(button)) button.setAttribute('aria-description', word(table, 'sortLabel'));
    for (const button of table.querySelectorAll<HTMLButtonElement>(expandSelector)) {
      if (!isMine({ target: button }) || isLate(button)) continue;
      const open = String(!detailOf(button)?.hidden);
      if (button.getAttribute('aria-expanded') !== open) button.setAttribute('aria-expanded', open);
    }
  }
  const counted = box + ', ' + expandSelector;
  const holds = (node: Node) =>
    (node as Element).matches?.(counted) || (node as Element).querySelector?.(counted);
  /** New words in a cell are nothing to this script, and a live table has many. */
  function matters({ type, target, addedNodes, removedNodes, attributeName }: MutationRecord) {
    if (attributeName === 'hidden') return on('resizable') && table.tHead?.contains(target);
    const cell = type === 'childList' && (target as Element).closest('td, th');
    if (!cell || !table.contains(cell) || !cell.closest('tbody')) return true;
    return [...addedNodes, ...removedNodes].some(holds);
  }
  const observer = new MutationObserver((all) => {
    if (frame && all.some((change) => change.target === frame)) count(false);
    const changes = all.filter((change) => isMine(change) && matters(change));
    if (!changes.length) return;
    const [sorted] = changes
      .filter((change) => change.attributeName === 'aria-sort')
      .map((change) => change.target as Element)
      .filter((head) => /ing$/.test(head.getAttribute('aria-sort') ?? ''));
    if (sorted) {
      const name = sorted.getAttribute('aria-label') ?? textOf(sorted);
      say(word(table, sorted.getAttribute('aria-sort') + 'Label', { name }));
    }
    if (changes.some((change) => change.type === 'childList')) {
      // Rows that come later go where they belong. What that moves is no news.
      const external = changes.some(({ target, addedNodes, removedNodes }) => {
        // A column manager may have put cells in the new order after the rows arrived.
        if ((target as Element).localName === 'tr') return true;
        if ((target as Element).localName !== 'tbody') return false;
        for (const row of [...addedNodes, ...removedNodes]) {
          const left = moves.get(row);
          if (!left) return true;
          moves.set(row, left - 1);
        }
        return false;
      });
      moves.clear();
      if (external) {
        order();
        observer.takeRecords();
      }
      sync();
      // Rows can leave with their checkboxes, or arrive with checked ones.
      count(!frame?.hasAttribute('data-selection-count'));
    } else if (!sorted) sync();
  });
  sync();
  count(false);
  // A foot that sticks stays where it is.
  const still = table.closest('[data-sticky="head"], [data-sticky="both"]');
  glideRows(table, {
    rowsOf: () =>
      (still ? rows() : Array.from(table.rows)).filter((row) => row.parentElement !== table.tHead),
    box: table.closest<HTMLElement>('[data-fui="table-scroll"]') ?? table,
    ground: (row) => ({ element: row.firstElementChild!, pseudoElement: '::before' }),
    signal,
  });
  observer.observe(table, {
    childList: true,
    subtree: true,
    attributes: true,
    attributeFilter: ['aria-sort', 'data-narrow', 'data-resizable', 'data-selectable', 'hidden'],
  });
  if (frame) observer.observe(frame, { attributeFilter: ['data-selection-count'] });
  table.addEventListener('fui:refresh', () => count(false), { signal });
  // After the Back button Chrome checks the boxes again without an event, when the page has loaded.
  win.addEventListener('pageshow', () => count(false), { signal });
  return () => {
    life.abort();
    observer.disconnect();
    status?.remove();
    for (const grip of table.tHead?.querySelectorAll(gripSelector) ?? []) grip.remove();
  };
}

/** A table that is wider or higher than its frame gets a stop for the keys, which scroll it there. */
export function enhanceTableScroll(frame: HTMLElement) {
  // What the author wrote stays.
  const named = frame.matches('[aria-label], [aria-labelledby]');
  const ours = ['tabindex', 'role', ...(named ? [] : ['aria-label', 'aria-labelledby'])].filter(
    (name) => !frame.hasAttribute(name),
  );
  function write(values: Record<string, string | undefined | null>) {
    for (const name of ours)
      if (values[name]) frame.setAttribute(name, values[name]);
      else frame.removeAttribute(name);
  }
  const observer = new ResizeObserver(() => {
    const { scrollWidth, clientWidth, scrollHeight, clientHeight } = frame;
    if (scrollWidth <= clientWidth + 1 && scrollHeight <= clientHeight + 1) return write({});
    const table = frame.querySelector<HTMLTableElement>('[data-fui="table"]');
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
