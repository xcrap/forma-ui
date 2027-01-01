import { byKey } from './by-key.js';
import { curveOf, play, timeOf } from './motion.js';

/*
  Rows slide from where they were seen to where they belong. A table or a list remembers the places
  of its rows from the last time the page was laid out, so it does not matter who opens, hides, adds
  or removes one: its own script, the page, or React.
*/
type Row = HTMLElement;
interface Place {
  top: number;
  height: number;
}
/** `off` is how far a row is from its place, `from` and `to` how much of it is in sight. */
interface Way extends Place {
  off: number;
  from: number;
  to: number;
}
interface Run {
  all: Animation[];
  rows: Map<Row, Way>;
  leaving: Row[];
  room: number;
}
interface Options {
  rowsOf: () => Row[];
  /** What scrolls around the rows, or the list itself. */
  box: HTMLElement;
  /** The part of a row that carries its color. */
  ground: (row: Row) => { element: Element; pseudoElement?: string };
  /**
   * With this, a row that is taken out of the page stays in sight until the others have closed over
   * it, with the mark `data-leaving`. The answer is how long they wait before they do. Without one
   * the row is gone at once, and nothing moves.
   */
  leaves?: (row: Row) => number | undefined;
  signal: AbortSignal;
}

/** A longer list just changes. */
const LONGEST = 200;
/** More rows than this are another content, and not a row that came or went. */
const MOST = 3;
/** For how long a row belongs to the click before it, and for how long it shows that it is new. */
const ASKED = 1000;
const SHOWN = 1200;

let asked = -Infinity;
const heard = new WeakSet<Document>();
function hearClicks(doc: Document) {
  if (heard.has(doc)) return;
  heard.add(doc);
  doc.addEventListener('click', () => (asked = performance.now()), true);
}
const isDetail = (row: Row) => row.dataset.part === 'detail';

export function glideRows(root: HTMLElement, { rowsOf, box, ground, leaves, signal }: Options) {
  const doc = root.ownerDocument;
  const win = doc.defaultView!;
  hearClicks(doc);
  // Without registered properties the length would jump half way.
  const canGlide = 'CSSPropertyRule' in win;
  // Only a root that is positioned is what its rows measure from.
  const topOf = (row: Row) => row.offsetTop - (row.offsetParent === root ? 0 : root.offsetTop);
  const marks = new WeakMap<Row, Animation>();
  // Rows that are no longer part of the page, and which one stood below a row that has left.
  const ghosts = new Set<Row>();
  const below = new WeakMap<Row, Row | undefined>();
  let places = new Map<Row, Place>();
  // Of the last row, and where the first one begins, below the heading of a table.
  let end = 0;
  let head = 0;
  let isLong = false;
  // Of the page and everything else that scrolls around the rows.
  let scrolled = 0;
  // Before that nothing was seen, so nothing can come from anywhere.
  let isSeen = false;
  let run: Run | undefined;

  function look() {
    scrolled = 0;
    for (let at: Element | null = root; at; at = at.parentElement) scrolled += at.scrollTop;
  }
  function note() {
    look();
    const rows = rowsOf().filter((row) => !ghosts.has(row));
    places = new Map();
    end = head;
    isLong = rows.length > LONGEST;
    if (isLong) return;
    for (const row of rows) {
      const height = row.hidden ? 0 : row.offsetHeight;
      if (!height) continue;
      const top = topOf(row);
      if (!places.size) head = top;
      places.set(row, { top, height });
      end = top + height;
    }
  }
  function stop({ all, leaving }: Run) {
    run = undefined;
    for (const animation of all) animation.cancel();
    for (const row of leaving) {
      row.removeAttribute('data-leaving');
      row.inert = false;
      // The page can have put it into another list in the meantime.
      if (ghosts.delete(row) && row.parentNode === root) row.remove();
    }
  }

  function follow() {
    if (!isSeen) return;
    // All of it moves with one progress, so it can turn back from wherever it is seen right now.
    const last = run;
    const rest = last ? 1 - (last.all[0].effect?.getComputedTiming().progress ?? 1) : 0;
    const before = places;
    const wasLong = isLong;
    const stood = scrolled;
    let bottom = end + (last?.room ?? 0) * rest;
    const now = (row: Row) => {
      const { off = 0, from = 1, to = 1, height } = last?.rows.get(row) ?? ({} as Partial<Way>);
      return { off: off * rest, share: to + (from - to) * rest, height };
    };
    const fading = [...ghosts];
    // One that opens again has to be back in its place before anything is measured.
    if (last) stop(last);
    const known = head;
    note();
    if (isLong || wasLong) return;
    // Without rows it was not known yet where they would begin.
    if (!before.size) bottom += head - known;
    const kept = [...places.keys()].filter((row) => before.has(row));
    const came = [...places.keys()].filter((row) => !before.has(row));
    const news = came.filter((row) => !isDetail(row));
    const order = [...before.keys()];
    const gone = order.filter((row) => !places.has(row) && !isDetail(row));
    for (const row of gone) below.set(row, order[order.indexOf(row) + 1]);
    const waits = leaves ? gone.map(leaves) : [];
    // One that stands in another list now has not left.
    const ending = [...fading, ...(leaves ? gone : [])].filter(
      (row) => !row.isConnected && now(row).share > 0.01,
    );
    // What a row had opened stays in sight until the rows below have closed over it.
    const leaving = [...new Set([...before.keys(), ...(last?.leaving ?? [])])].filter(
      (row) =>
        row.hidden &&
        isDetail(row) &&
        row.isConnected &&
        places.has(row.previousElementSibling as Row) &&
        now(row).share > 0.01,
    );
    // What comes or goes says how long that takes, and the list itself how fast a gap closes.
    const style = win.getComputedStyle(came[0] ?? leaving[0] ?? root);
    const time = timeOf(style.transitionDuration);
    const easing = curveOf(style, 'ease-settle');
    const mixed = kept.some(
      (row, at) => at > 0 && before.get(row)!.top < before.get(kept[at - 1])!.top,
    );
    // Another page and another filter are there at once, as is another order.
    const isNew =
      news.length > MOST ||
      gone.length > MOST ||
      (!kept.length && before.size + places.size !== 1 && !leaving.length);
    if (canGlide && time > 0 && !byKey() && !waits.includes(undefined) && !mixed && !isNew) {
      const start = root.getBoundingClientRect().top;
      const inSight = (top: number, height: number) =>
        start + top + height > 0 && start + top < win.innerHeight;
      // The browser scrolls along when rows change above what is in sight, and when the page gets
      // too short for its place. By more than the rows have changed, it was somebody else.
      let room = bottom - end;
      let held = scrolled - stood;
      if (Math.abs(room + held) > Math.abs(room)) held = 0;
      // What stands above the rows cannot slide. So where the first row was in sight, all of them
      // stay with it, or they would lie over the heading.
      const isStill = box.scrollHeight > box.clientHeight;
      const edge = isStill ? Math.max(0, box.getBoundingClientRect().top) : 0;
      const [first] = kept;
      if (first && first === places.keys().next().value) {
        const { top, height } = before.get(first)!;
        const far = top + now(first).off - places.get(first)!.top + held;
        if (Math.abs(far) >= 0.5 && start + held + top + height > edge) held = 0;
      }
      // What follows the rows comes along, unless they scroll in a box of their own. This is
      // layout, but only of what stands around them.
      room += held;
      if (isStill || !inSight(Math.min(bottom, end), Math.abs(room))) room = 0;

      const rows = new Map<Row, Way>();
      // A new row hangs on the edge of the one above it.
      let above: Way | undefined;
      for (const [row, { top, height }] of places) {
        const { off, share } = now(row);
        const was = before.get(row);
        const from = was || last?.leaving.includes(row) ? share : 0;
        const under = above ? above.off - above.height * (1 - above.from) : 0;
        above = { top, height, off: was ? was.top + off - top + held : under, from, to: 1 };
        rows.set(row, above);
      }
      for (const row of leaving) {
        const { share, height = before.get(row)!.height } = now(row);
        const own = rows.get(row.previousElementSibling as Row)!;
        rows.set(row, { top: own.top + own.height, height, off: own.off, from: share, to: 0 });
      }
      for (const row of ending) {
        const { top: stood, height } = before.get(row) ?? last!.rows.get(row)!;
        const { off: far, share } = now(row);
        // It ends on the edge of the next row that is still there.
        let next = below.get(row);
        while (next && !places.has(next)) next = below.get(next);
        const top = next ? places.get(next)!.top : end;
        const off = stood + far - top + held;
        if (!inSight(top, height) && !inSight(top + off, height)) continue;
        rows.set(row, { top, height, off, from: share, to: 0 });
        leaving.push(row);
        ghosts.add(row);
        root.append(row);
      }
      // In the middle of a trip nobody waits.
      const delay = last ? 0 : Math.max(0, ...(waits as number[]));

      const all: Animation[] = [];
      const move = (
        element: Element,
        frames: PropertyIndexedKeyframes,
        composite?: CompositeOperation,
      ) => all.push(play(element, frames, time, easing, { fill: 'both', composite, delay }));
      const slide = (row: Row, from: number, to = 0) =>
        move(row, { '--_slide': [`0px ${from}px`, `0px ${to}px`] });
      for (const [row, { top, height, off, from, to }] of rows) {
        if (!inSight(top, height) && !inSight(top + off, height)) continue;
        if (!to) {
          row.setAttribute('data-leaving', '');
          row.inert = true;
          slide(row, top + off, top);
        } else if (Math.abs(off) >= 0.5) slide(row, off);
        if (from === to) continue;
        // The edge of the row below uncovers it. Its sides may reach out. One that leaves has no
        // height of its own any more, so that nothing scrolls because of it. Only a whole row does.
        const cut = (share: number) =>
          ghosts.has(row)
            ? `inset(0 0 ${height * (1 - share)}px round var(--_round))`
            : `inset(0 -2rem ${height * (to - share)}px)`;
        // Added to nothing, because Chrome draws it apart otherwise and finds no button in it.
        move(row, { clipPath: [cut(from), cut(to)] }, 'add');
        move(row, { opacity: [String(from), String(to)] });
      }
      if (room) {
        const side = room > 0 ? 'paddingBlockEnd' : 'marginBlockEnd';
        // Half a pixel too much, and the scrollbar of a table would blink.
        const quiet = box === root ? {} : { overflowY: ['hidden', 'hidden'] };
        move(box, { [side]: [room + 'px', '0px'], ...quiet }, 'add');
      }
      if (all.length) {
        const mine: Run = (run = { all, rows, leaving, room });
        void Promise.allSettled(all.map(({ finished }) => finished)).then(
          () => run === mine && stop(mine),
        );
      }
      // What came and went here was not the page.
      changes.takeRecords();
    }

    // Says where a row has landed that somebody asked for, also when nothing slides.
    if (gone.length || news.length > MOST || performance.now() - asked > ASKED) return;
    for (const row of news) {
      if (!row.firstElementChild || row.querySelector('[data-part="empty"]')) continue;
      marks.get(row)?.cancel();
      const { element, pseudoElement } = ground(row);
      const soft = { backgroundColor: 'var(--fui-accent-soft)' };
      marks.set(row, play(element, [soft, soft, {}], SHOWN, 'ease-in-out', { pseudoElement }));
    }
  }

  // New words in a cell are nothing to this, and neither is a table in a row that opened.
  const holds = (node: Node | null) =>
    node === root || (node?.parentElement === root && (node as Element).localName === 'tbody');
  const changes = new win.MutationObserver((all) => {
    // The page has taken one back that was on its way out.
    for (const { addedNodes } of all) for (const node of addedNodes) ghosts.delete(node as Row);
    if (all.some(({ type, target }) => holds(type === 'childList' ? target : target.parentElement)))
      follow();
  });
  changes.observe(root, { childList: true, subtree: true, attributeFilter: ['hidden'] });
  // A width that changes on the way has places of its own.
  const sizes = new win.ResizeObserver(() => {
    isSeen = true;
    note();
  });
  sizes.observe(root);
  // The document hears nothing of what scrolls inside of a shadow root.
  root.getRootNode().addEventListener('scroll', look, { signal, capture: true });
  signal.addEventListener('abort', () => {
    changes.disconnect();
    sizes.disconnect();
    if (run) stop(run);
  });
}
