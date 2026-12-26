export type Cell = [text: string, value: string | number, open: boolean, on: boolean | 'near'];
export interface Unit {
  name: string;
  label: string;
  across?: number;
  cells: Cell[];
}

/** Whether a click came from a key. */
export const byKey = (event: MouseEvent) => event.detail === 0;

/** The names of the parts of a date in the language of the page, such as Hour or Year. */
export function fieldNames(locale: string | undefined) {
  const names = new Intl.DisplayNames(locale, { type: 'dateTimeField' });
  return (field: string) => {
    const name = names.of(field)!;
    return name.charAt(0).toLocaleUpperCase(locale) + name.slice(1);
  };
}

/**
 * Columns of cells beside each other, such as hours and minutes or months and years. Each has one
 * chosen cell, which is its only stop for the Tab key. The arrow keys move in a column and from
 * one to the next. `lead` stands before the columns, and `onPick` gets the button that was
 * pressed, the place of its column and the event.
 */
export function bindColumns(
  view: HTMLElement,
  {
    lead = [],
    onPick,
  }: {
    lead?: HTMLElement[];
    onPick: (cell: HTMLButtonElement, index: number, event: MouseEvent) => void;
  },
) {
  const doc = view.ownerDocument;
  let columns: (ReturnType<typeof column> & { words?: string })[] = [];

  function column({ name, label, across = 1 }: Unit) {
    const element = doc.createElement('div');
    element.dataset.part = 'time-column';
    element.dataset.unit = name;
    element.setAttribute('role', 'group');
    element.setAttribute('aria-label', label);
    const heading = doc.createElement('small');
    heading.dataset.part = 'column-label';
    heading.textContent = label;
    heading.setAttribute('aria-hidden', 'true');
    const list = doc.createElement('div');
    list.dataset.part = 'times';
    element.append(heading, list);
    return { name, element, list, across };
  }

  /**
   * Each unit has a name, a label and cells: [text, the value it stands for, whether it can be
   * picked, whether it is on]. A cell that is only 'near' takes the keys and is not marked.
   */
  function draw(units: Unit[]) {
    if (units.map(({ name }) => name).join() !== columns.map(({ name }) => name).join()) {
      columns = units.map(column);
      view.replaceChildren(...lead, ...columns.map(({ element }) => element));
      view.toggleAttribute('data-single', columns.length === 1);
      view.style.setProperty('--_time-columns', String(columns.length));
    }
    for (const [place, { cells }] of units.entries()) {
      const column = columns[place];
      const { list } = column;
      const words = cells.map(([text]) => text).join();
      if (words !== column.words) {
        column.words = words;
        list.replaceChildren(
          ...cells.map(([text]) => {
            const button = doc.createElement('button');
            button.type = 'button';
            button.textContent = text;
            return button;
          }),
        );
      }
      // The Tab key stops at the chosen cell, or at the closest one that can be picked.
      const wanted = cells.findIndex(([, , , on]) => on);
      let stop = -1;
      for (const [index, [, , open]] of cells.entries())
        if (open && (stop < 0 || Math.abs(index - wanted) < Math.abs(stop - wanted))) stop = index;
      if (stop < 0) stop = Math.max(0, wanted);
      cells.forEach(([, value, open, on], index) => {
        const button = list.children[index] as HTMLButtonElement;
        button.dataset.time = String(value);
        button.disabled = !open;
        button.setAttribute('aria-pressed', String(on === true));
        button.tabIndex = index === stop ? 0 : -1;
      });
    }
  }

  const current = (list: HTMLElement) => list.querySelector<HTMLElement>('[tabindex="0"]');
  /**
   * To the place where the first cell stands before anybody scrolls: the stylesheet leaves room
   * there, and after the last one. Without that room, to the middle, with whole rows above it.
   */
  function center(list: HTMLElement) {
    const cell = current(list);
    if (!cell) return;
    const first = list.firstElementChild as HTMLButtonElement;
    const row = cell.offsetHeight + (parseFloat(getComputedStyle(list).rowGap) || 0);
    const above = Math.trunc((list.clientHeight - cell.offsetHeight) / 2 / row) * row;
    list.scrollTop = cell.offsetTop - (first.offsetTop || above);
    list.scrollLeft =
      cell.offsetLeft - (first.offsetLeft || (list.clientWidth - cell.offsetWidth) / 2);
  }
  function focus(index: number) {
    const { list } = columns[index];
    current(list)?.focus({ preventScroll: true });
    center(list);
  }

  const placeOf = (cell: Node) => columns.findIndex(({ list }) => list.contains(cell));
  view.addEventListener('click', (event) => {
    const cell = (event.target as HTMLElement).closest('button');
    if (cell) onPick(cell, placeOf(cell), event);
  });
  view.addEventListener('keydown', (event) => {
    const { target: cell, key } = event as typeof event & { target: HTMLElement };
    const index = placeOf(cell);
    if (index < 0 || event.altKey || event.ctrlKey || event.metaKey) return;
    const { list, across } = columns[index];
    const sides = ['ArrowLeft', 'ArrowRight'];
    if (view.ownerDocument.defaultView!.getComputedStyle(view).direction === 'rtl') sides.reverse();
    // On a narrow screen the columns lie on their side.
    const flat = list.scrollWidth > list.clientWidth;
    const [back, on, up, down] = flat
      ? ['ArrowUp', 'ArrowDown', ...sides]
      : [...sides, 'ArrowUp', 'ArrowDown'];
    const cells = Array.from(list.querySelectorAll<HTMLButtonElement>('button:enabled'));
    const place = cells.indexOf(cell as HTMLButtonElement);
    let target = {
      [up]: cells.at((place - across) % cells.length),
      [down]: cells[(place + across) % cells.length],
      PageUp: cells[Math.max(0, place - 10)],
      PageDown: cells[Math.min(cells.length - 1, place + 10)],
      Home: cells[0],
      End: cells.at(-1),
    }[key];
    if (key === back || key === on) {
      const step = key === on ? 1 : -1;
      const beside = (Array.from(list.children).indexOf(cell) % across) + step;
      if (beside >= 0 && beside < across) target = cells[place + step];
      else if (columns[index + step]) {
        event.preventDefault();
        focus(index + step);
      }
    }
    if (!target) return;
    event.preventDefault();
    cell.tabIndex = -1;
    target.tabIndex = 0;
    focus(index);
  });

  return {
    draw,
    focus,
    /** Bring the chosen cells into the middle of their columns. */
    reveal: () => columns.forEach(({ list }) => center(list)),
    get count() {
      return columns.length;
    },
  };
}
