import { composing } from '../composing.js';
import { made } from '../enhance.js';
import { focusedIn } from '../focus.js';
import { localeOf } from '../locale.js';

const arrows: Record<string, number[]> = {
  ArrowUp: [0, -1],
  ArrowDown: [0, 1],
  ArrowLeft: [-1, 0],
  ArrowRight: [1, 0],
};
const dayCells = 'td[data-level]';

/** Name the day under the pointer or the focus, and let arrow keys walk the table. */
export function enhanceHeatmap(root: HTMLElement) {
  const table = root.querySelector('table')!;
  const scroller = root.querySelector<HTMLElement>('[data-part="scroll"]');
  if (!table?.tHead || !table.tBodies[0] || !scroller) return () => {};
  const doc = root.ownerDocument;
  const win = doc.defaultView!;
  const life = new AbortController();
  const { signal } = life;
  let fullDate: Intl.DateTimeFormat;
  const readout = made(doc.createElement('div'));
  readout.dataset.part = 'readout';
  readout.setAttribute('aria-hidden', 'true');
  readout.hidden = true;
  root.append(readout);
  let shown: HTMLTableCellElement | undefined;
  // The day whose value was closed with Escape, until the pointer goes somewhere else.
  let dismissed: HTMLTableCellElement | undefined;
  // The day with the focus, for a page that draws all of them again.
  let held: string | undefined;
  const role = table.getAttribute('role');
  function restoreRole() {
    if (role == null) table.removeAttribute('role');
    else table.setAttribute('role', role);
  }

  const rows = () => Array.from(table.tBodies[0].rows);
  /** Nothing for a week whose heading has no date yet. */
  function dayOf(cell: HTMLTableCellElement) {
    const weeks = table.tHead!.querySelector<HTMLTableRowElement>('tr:has(time)');
    const week = weeks?.cells[cell.cellIndex]?.querySelector('time');
    const date = new Date(week?.dateTime + 'T12:00:00Z');
    date.setUTCDate(
      date.getUTCDate() + (cell.parentElement as HTMLTableRowElement).sectionRowIndex,
    );
    return isNaN(+date) ? undefined : date;
  }
  function dateOf(cell: HTMLTableCellElement) {
    const date = dayOf(cell);
    return date ? fullDate.format(date) : '';
  }
  /** With `data-selectable`: a press or Enter chooses a day, such as to show what happened then. */
  function choose(cell: HTMLTableCellElement) {
    const date = 'selectable' in root.dataset && dayOf(cell);
    if (!date) return;
    const detail = { date: date.toISOString().slice(0, 10), value: cell.textContent.trim() };
    const event = new CustomEvent('fui:day-select', { bubbles: true, cancelable: true, detail });
    if (!root.dispatchEvent(event)) return;
    table
      .querySelector<HTMLTableCellElement>('td[aria-selected]')
      ?.removeAttribute('aria-selected');
    cell.setAttribute('aria-selected', 'true');
  }
  /** The first and the last day in time, which runs down the weeks and not along the rows. */
  function ends() {
    const order = (cell: HTMLTableCellElement) =>
      cell.cellIndex * 7 + (cell.parentElement as HTMLTableRowElement).sectionRowIndex;
    const days = Array.from(table.querySelectorAll<HTMLTableCellElement>('tbody ' + dayCells));
    days.sort((a, b) => order(a) - order(b));
    return [days[0], days.at(-1)];
  }

  function place() {
    const cell = shown!.getBoundingClientRect();
    const view = scroller!.getBoundingClientRect();
    const frame = root.getBoundingClientRect();
    const middle = cell.left + cell.width / 2;
    // Scrolled under the edge: there is nothing left to point at.
    if (middle < view.left || middle > view.right) return hide();
    const { offsetWidth: width, offsetHeight: height } = readout;
    const left = Math.min(middle - frame.left - width / 2, frame.width - width);
    const above = cell.top - height - 6;
    readout.style.left = Math.max(0, left) + 'px';
    readout.style.top = (above < 0 ? cell.bottom + 6 : above) - frame.top + 'px';
  }
  function show(cell: HTMLTableCellElement) {
    shown?.removeAttribute('data-active');
    shown = cell;
    cell.setAttribute('data-active', '');
    const day = doc.createElement('div');
    day.textContent = dateOf(cell);
    const line = doc.createElement('span');
    const value = doc.createElement('b');
    value.textContent = cell.textContent.trim();
    line.append(root.dataset.measure ?? '', value);
    readout.replaceChildren(day, line);
    readout.hidden = false;
    place();
  }
  function hide() {
    shown?.removeAttribute('data-active');
    shown = undefined;
    readout.hidden = true;
  }

  function makeCurrent(cell: HTMLTableCellElement) {
    for (const other of table.querySelectorAll<HTMLTableCellElement>('td[tabindex="0"]')) {
      other.tabIndex = -1;
      other.removeAttribute('aria-label');
    }
    cell.tabIndex = 0;
    cell.setAttribute(
      'aria-label',
      [dateOf(cell), root.dataset.measure, cell.textContent.trim()].filter(Boolean).join(', '),
    );
  }
  /** React and scripts may replace days, so name them again and check that one is a tab stop. */
  function sync() {
    // The date is a civil date, so it is read and written in UTC and never shifts with the visitor.
    fullDate = new Intl.DateTimeFormat(localeOf(root), { dateStyle: 'full', timeZone: 'UTC' });
    for (const cell of table.querySelectorAll<HTMLTableCellElement>('tbody td')) {
      cell.removeAttribute('aria-label');
      if (cell.matches(dayCells)) cell.tabIndex = cell.tabIndex === 0 ? 0 : -1;
      else cell.removeAttribute('tabindex');
    }
    const current =
      table.querySelector<HTMLTableCellElement>(dayCells + '[tabindex="0"]') ?? ends()[1];
    if (current) makeCurrent(current);
    const now = focusedIn(root);
    if (held && (!now || now === doc.body))
      Array.from(table.querySelectorAll<HTMLTableCellElement>('tbody ' + dayCells))
        .find((cell) => dateOf(cell) === held)
        ?.focus({ preventScroll: true });
    // A grid promises something to move through. Without a day this is a table with empty cells.
    if (current) table.setAttribute('role', 'grid');
    else restoreRole();
    if (shown?.isConnected && shown.matches(dayCells)) show(shown);
    else hide();
    nameMonths();
  }

  function neighbor(cell: HTMLTableCellElement, [across, down]: number[]) {
    const all = rows();
    let column = cell.cellIndex;
    let row = (cell.parentElement as HTMLTableRowElement).sectionRowIndex;
    let next;
    do {
      next = all[(row += down)]?.cells[(column += across)];
    } while (next && !next.matches(dayCells + ', th'));
    return next?.matches(dayCells) ? next : undefined;
  }
  function target(event: KeyboardEvent, cell: HTMLTableCellElement) {
    if (event.key in arrows) {
      const [across, down] = arrows[event.key];
      const rtl = win.getComputedStyle(table).direction === 'rtl';
      return neighbor(cell, [rtl ? -across : across, down]);
    }
    if (event.key !== 'Home' && event.key !== 'End') return;
    const [first, last] = event.ctrlKey
      ? ends()
      : [0, -1].map((at) =>
          Array.from(cell.parentElement!.querySelectorAll<HTMLTableCellElement>(dayCells)).at(at),
        );
    return event.key === 'Home' ? first : last;
  }
  // The value also opens on hover, where the focus can be anywhere.
  doc.addEventListener(
    'keydown',
    (event) => {
      if (event.key !== 'Escape' || event.defaultPrevented || composing(event) || !shown) return;
      // The next one is for the dialog around it.
      event.preventDefault();
      dismissed = shown;
      hide();
    },
    { signal },
  );
  table.addEventListener(
    'keydown',
    (event) => {
      const cell = event.target as HTMLTableCellElement;
      if (!cell.matches(dayCells) || event.altKey || event.metaKey || event.shiftKey) return;
      if ((event.key === 'Enter' || event.key === ' ') && 'selectable' in root.dataset) {
        event.preventDefault();
        return choose(cell);
      }
      const next = target(event, cell);
      // At the edge the key keeps its usual meaning and scrolls the page.
      if (!next) return;
      event.preventDefault();
      makeCurrent(next);
      next.focus();
    },
    { signal },
  );
  table.addEventListener(
    'focusin',
    ({ target }) => {
      if (!(target as HTMLElement).matches(dayCells)) return;
      makeCurrent(target as HTMLTableCellElement);
      show(target as HTMLTableCellElement);
      held = dateOf(target as HTMLTableCellElement);
    },
    { signal },
  );
  table.addEventListener(
    'focusout',
    () => {
      hide();
      // Chrome reports a day that is being removed like this too. The observer runs before the timer.
      win.setTimeout(() => {
        if (!table.contains(focusedIn(root))) held = undefined;
      });
    },
    { signal },
  );
  table.addEventListener(
    'click',
    ({ target }) => {
      const cell = (target as HTMLElement).closest<HTMLTableCellElement>(dayCells);
      if (cell) choose(cell);
    },
    { signal },
  );
  table.addEventListener(
    'pointerover',
    ({ target }) => {
      const cell = (target as HTMLElement).closest<HTMLTableCellElement>(dayCells);
      // Browsers enter a day again when its content changes under a pointer that rests on it.
      if (!cell || cell === shown || cell === dismissed) return;
      dismissed = undefined;
      show(cell);
    },
    { signal },
  );
  table.addEventListener(
    'pointerleave',
    (event) => {
      dismissed = undefined;
      // A lifted finger also leaves, and should not take the value with it.
      if (event.pointerType === 'touch') return;
      const focused = table.querySelector<HTMLTableCellElement>(dayCells + ':focus-visible');
      if (focused) show(focused);
      else hide();
    },
    { signal },
  );
  doc.addEventListener(
    'pointerdown',
    (event) => {
      if (!event.composedPath().includes(table)) hide();
    },
    { signal },
  );
  /** A month that scrolls away keeps its name only while there is room for all of it. */
  function nameMonths() {
    const rtl = win.getComputedStyle(table).direction === 'rtl';
    const corner = table.tHead!.rows[0].cells[0].getBoundingClientRect();
    for (const name of table.tHead!.querySelectorAll<HTMLSpanElement>('th > span')) {
      const box = name.getBoundingClientRect();
      const month = name.parentElement!.getBoundingClientRect();
      const [before, after] = [box.left - month.left, month.right - box.right];
      const covered = rtl ? box.right > corner.left + 0.5 : box.left < corner.right - 0.5;
      const leaves = rtl ? after > 1 && before < 6 : before > 1 && after < 6;
      name.style.opacity = covered || leaves ? '0' : '';
    }
  }
  scroller.addEventListener(
    'scroll',
    () => {
      nameMonths();
      if (shown) place();
    },
    { signal, passive: true },
  );

  sync();
  const observer = new MutationObserver(sync);
  let fitted = false;
  const resize = new win.ResizeObserver(() => {
    const scrolls = scroller.scrollWidth > scroller.clientWidth;
    root.toggleAttribute('data-scrolls', scrolls);
    // While every week fits, snapping would hold on to the oldest one, and go back to it as soon
    // as the window gets narrower.
    scroller.style.scrollSnapType = scrolls ? '' : 'none';
    // Firefox goes back to the oldest one all the same.
    if (fitted && scrolls) scroller.scrollLeft = 0;
    fitted = !scrolls;
    nameMonths();
  });
  resize.observe(scroller);
  resize.observe(table);
  observer.observe(table, {
    childList: true,
    subtree: true,
    characterData: true,
    attributes: true,
    attributeFilter: ['data-level', 'datetime'],
  });
  observer.observe(root, { attributes: true, attributeFilter: ['data-measure', 'data-locale'] });
  return () => {
    life.abort();
    observer.disconnect();
    resize.disconnect();
    root.removeAttribute('data-scrolls');
    scroller.style.scrollSnapType = '';
    for (const name of table.querySelectorAll<HTMLSpanElement>('thead th > span'))
      name.style.opacity = '';
    readout.remove();
    hide();
    restoreRole();
    for (const cell of table.querySelectorAll<HTMLTableCellElement>('tbody td')) {
      cell.removeAttribute('tabindex');
      cell.removeAttribute('aria-label');
    }
  };
}
