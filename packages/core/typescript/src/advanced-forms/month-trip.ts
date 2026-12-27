import { curveOf, play, timeOf } from '../motion.js';

/*
  The months lie side by side as one strip, which moves on by one place. A second press bends its
  way from wherever it is.
*/
interface Sheet {
  sheet: HTMLElement;
  /** How many places it lies away from the month that is drawn. */
  slot: number;
  ink: string;
}
interface Trip {
  leaving: Sheet[];
  away?: HTMLElement;
  runs: Animation[];
}
/** The new days end a little later. Between its end and the next frame Safari reports a run at its
 * start, and a press in that moment would miss. */
const REST = 100;

/** Moves the days of a calendar whose months turn. `view` holds all its panes. */
export function createMonthTrip(view: HTMLElement, signal: AbortSignal) {
  const win = view.ownerDocument.defaultView!;
  const trips = new Map<HTMLElement, Trip>();
  const tell = () => view.toggleAttribute('data-traveling', trips.size > 0);

  function stop(grid: HTMLElement) {
    const trip = trips.get(grid);
    trips.delete(grid);
    for (const run of trip?.runs ?? []) run.cancel();
    trip?.away?.remove();
  }
  function begin(grid: HTMLElement, trip: Trip, over: Animation[]) {
    trips.set(grid, trip);
    void Promise.allSettled(over.map(({ finished }) => finished)).then(() => {
      if (trips.get(grid) !== trip) return;
      stop(grid);
      tell();
    });
  }

  /** This only reads. What it returns writes, once every pane has been read. */
  function plan(grid: HTMLElement, days: Element[], way: number) {
    const style = win.getComputedStyle(grid);
    const time = timeOf(style.transitionDuration);
    const weeks = grid.parentElement!.querySelector(':scope > [data-part="weeks"]');
    if (!time || !grid.offsetWidth) return () => stop(grid);
    // Beside the numbers of the weeks there is no edge to pass behind, so the days change in place.
    if (weeks)
      return () => {
        stop(grid);
        const fade = timeOf(style.transitionDuration, 1);
        const runs = [grid, weeks].map((part) =>
          play(part, { opacity: ['0.3', '1'] }, fade, curveOf(style, 'ease')),
        );
        begin(grid, { leaving: [], runs }, runs);
      };
    const easing = curveOf(style, 'ease-settle');
    const gap = parseFloat(win.getComputedStyle(view).columnGap) || 0;
    const place = (grid.offsetWidth + gap) * (style.direction === 'rtl' ? -1 : 1);
    const from = (parseFloat(style.translate) || 0) + way * place;
    // The months that leave: the one of just now, and those that a quick press has overtaken.
    const sheet = grid.cloneNode() as HTMLElement;
    const months = (trips.get(grid)?.leaving ?? [])
      .map(({ sheet, slot }) => ({
        sheet,
        slot: slot - way,
        ink: win.getComputedStyle(sheet).opacity,
      }))
      .concat({ sheet, slot: -way, ink: style.opacity });
    // One that comes back is drawn as the new days, and one out of sight is not needed.
    const back = months.find(({ slot }) => !slot);
    const leaving = months.filter(({ slot }) => slot && Math.abs(from / place + slot) < 1);
    return () => {
      stop(grid);
      for (const day of days) {
        day.removeAttribute('data-date');
        day.removeAttribute('tabindex');
      }
      sheet.append(...days);
      const away = view.ownerDocument.createElement('div');
      away.dataset.part = 'away';
      away.inert = true;
      away.append(...leaving.map(({ sheet }) => sheet));
      grid.after(away);
      const go = (part: HTMLElement, slot: number, opacity: string[], endDelay = 0) =>
        play(
          part,
          { translate: [from + slot * place + 'px', slot * place + 'px'], opacity },
          time,
          easing,
          { fill: 'both', endDelay },
        );
      const runs = leaving.map(({ sheet, slot, ink }) => go(sheet, slot, [ink, '0.3']));
      const live = go(grid, 0, [back?.ink ?? '0.3', '1'], REST);
      begin(grid, { leaving, away, runs: [...runs, live] }, runs);
    };
  }

  // A day that moves on under the finger is still the one that was pressed.
  view.addEventListener(
    'pointerdown',
    (press) => {
      const day = press.target as HTMLElement;
      const grid = day.closest<HTMLElement>('[data-part="days"]');
      if (!grid || !trips.has(grid)) return;
      const hand = (click: MouseEvent) => {
        const isStill = Math.hypot(click.x - press.x, click.y - press.y) < 5;
        if (isStill && click.target === grid)
          day.dispatchEvent(new win.MouseEvent('click', { bubbles: true, detail: click.detail }));
      };
      win.addEventListener('click', hand, { capture: true, once: true });
    },
    { signal },
  );
  signal.addEventListener('abort', () => [...trips.keys()].forEach(stop));

  return {
    /** The days that were there before, for each grid, and one month on or back. */
    go(old: Map<HTMLElement, Element[]>, way: number) {
      const writes = Array.from(old, ([grid, days]) => plan(grid, days, way));
      for (const write of writes) write();
      tell();
    },
    /** What a key asks for is there at once. */
    end() {
      if (!trips.size) return;
      [...trips.keys()].forEach(stop);
      tell();
    },
  };
}
