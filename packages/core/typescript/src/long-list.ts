interface Group {
  nodes: (HTMLElement | Text)[];
  parts: { node: HTMLElement | Text; kind: string }[];
  large: boolean;
}
interface Box extends Group {
  box: HTMLElement;
  style?: string;
}
interface Plan {
  shade: ShadowRoot;
  watch: MutationObserver;
  boxes?: Box[];
  renew: () => void;
}

/*
  With thousands of rows a browser is busy with the look of each of them, over and over, although a
  dozen is in view. So the rows of a long list stand in boxes of a few, and a box that is out of view
  is nothing but room of the right height, by `content-visibility`.

  The boxes are in a shadow root and only show the rows. These stay children of the list, in their
  order. For selectors, clicks, React and a server the list is what it was. A screen reader only
  knows the rows that are drawn, so each says its place and how many there are.
*/

/** With more rows than this a list is long. */
const LONG = 200;
/** The parts of a box: few to draw for a box that is half in view, but not a box for each. */
const SIZE = 12;
/** The height of a part before one like it has been measured. */
const GUESS = 36;

/** The lists and groups that have boxes, or had them once. */
const hosts = new WeakMap<HTMLElement, Plan>();

const styleOf = (element: HTMLElement) =>
  element.ownerDocument.defaultView!.getComputedStyle(element);
const margins = ['margin-block-start', 'margin-block-end'];
const frames = ['start', 'end'].flatMap((side) => [
  `padding-block-${side}`,
  `border-block-${side}-width`,
]);
/** The height of an element with its margins. Of a group, only what it adds around its parts. */
function heightOf(element: HTMLElement, kind: string) {
  const style = styleOf(element);
  // Not from its rectangle, because a panel that has just opened is still growing.
  const names = [...margins];
  if (kind === 'group') names.push(...frames);
  else names.push('block-size', ...(style.boxSizing === 'border-box' ? [] : frames));
  return names.reduce((sum, name) => sum + (parseFloat(style.getPropertyValue(name)) || 0), 0);
}
const median = (list: number[]) => list.sort((a, b) => a - b)[list.length >> 1];

/** Whether rows stand under each other without a gap, so the list can be cut between any two. */
function isPlain(host: HTMLElement, row: HTMLElement) {
  const { display, flexDirection, gridTemplateColumns, rowGap } = styleOf(host);
  if (parseFloat(rowGap) > 0 || styleOf(row).display.startsWith('inline')) return false;
  if (display.includes('flex')) return flexDirection.startsWith('column');
  return !/repeat|\s(?![^(]*\))/.test(gridTemplateColumns);
}

const shownIn = (host: HTMLElement) =>
  Array.from(host.childNodes).filter((node): node is HTMLElement | Text =>
    (node as HTMLElement).localName
      ? !(node as HTMLElement).hidden
      : node.nodeType === 3 && Boolean((node as Text).data.trim()),
  );
const sameNodes = (some: Node[], others: Node[]) =>
  some.length === others.length && some.every((node, index) => node === others[index]);

/** Show everything as if there were no shadow root. That itself cannot be taken away again. */
function flatten(known: Plan, host: HTMLElement) {
  const slot = host.ownerDocument.createElement('slot');
  known.shade.replaceChildren(slot);
  known.boxes = undefined;
  known.renew = () => slot.assign(...(host.childNodes as NodeListOf<HTMLElement | Text>));
  known.renew();
}

/**
 * Follow the rows of a list, which `selector` finds. They can also be in groups that have a title.
 * Call `arrange` after rows have come, gone or been hidden, and `measure` once the list is in view.
 * With `fits` the list is as wide as its longest row. Nothing happens to a short list.
 */
export function longList(list: HTMLElement, selector: string, { fits = false } = {}) {
  const heights: Record<string, number> = { text: GUESS };
  const own = new Set<HTMLElement>();
  let seen = false;

  /** What takes room in a child of the list: itself, or a group with its title and its rows. */
  function partsOf(node: HTMLElement | Text): Group['parts'] {
    if (!(node as HTMLElement).localName) return [{ node, kind: 'text' }];
    if ((node as HTMLElement).matches(selector))
      return [{ node, kind: (node as HTMLElement).querySelector('small') ? 'tall' : 'row' }];
    if (!(node as HTMLElement).querySelector<HTMLElement>(selector))
      return [{ node, kind: 'title' }];
    return [{ node, kind: 'group' }, ...shownIn(node as HTMLElement).flatMap(partsOf)];
  }
  /** What each box shows. A large group stands between the boxes, and has its own. */
  function planOf(host: HTMLElement) {
    const plan: Group[] = [];
    let room = 0;
    for (const node of shownIn(host)) {
      const parts = partsOf(node);
      const large = parts.length > SIZE * 2;
      if (large || own.has(node as HTMLElement)) fill(node as HTMLElement);
      if (large || room < parts.length) {
        plan.push({ nodes: [], parts: [], large });
        room = SIZE;
      }
      plan.at(-1)!.nodes.push(node);
      plan.at(-1)!.parts.push(...parts);
      room = large ? 0 : room - parts.length;
    }
    return plan;
  }

  /** An element that cannot have a shadow root, or has one of the page, stays as it is. */
  function open(host: HTMLElement) {
    let known = hosts.get(host);
    if (!known) {
      try {
        known = { shade: host.attachShadow({ mode: 'open', slotAssignment: 'manual' }) } as Plan;
      } catch {
        return;
      }
      hosts.set(host, known);
      // For as long as the element lives: a child that is in no slot would not show.
      known.watch = new MutationObserver(() => known!.renew());
      known.watch.observe(host, { childList: true });
    }
    known.shade.replaceChildren();
    known.boxes = [];
    known.renew = arrange;
  }
  function fill(host: HTMLElement) {
    if (!own.has(host)) {
      own.add(host);
      open(host);
    }
    const known = hosts.get(host);
    if (!known?.boxes) return;
    const { shade, boxes } = known;
    known.boxes = planOf(host).map((next, index) => {
      const old = boxes[index];
      // One with the same rows stays, because the browser remembers its height.
      if (old?.large === next.large && sameNodes(old.nodes, next.nodes))
        return Object.assign(old, { parts: next.parts });
      const box = host.ownerDocument.createElement('div');
      const slot = host.ownerDocument.createElement('slot');
      box.append(slot);
      if (old) old.box.replaceWith(box);
      else shade.append(box);
      slot.assign(...next.nodes);
      return Object.assign(next, { box });
    });
    for (const { box } of boxes.slice(known.boxes.length)) box.remove();
    known.watch.takeRecords();
  }

  const boxesIn = (host: HTMLElement): Box[] =>
    (hosts.get(host)?.boxes ?? []).flatMap((one) =>
      one.large ? one.nodes.flatMap((node) => boxesIn(node as HTMLElement)) : one,
    );
  /** Give every box the height that its parts would take. */
  function size(boxes: Box[]) {
    let widest;
    if (fits) {
      const lengths = boxes.map(({ parts }) =>
        Math.max(
          ...parts.map(({ node, kind }) => (kind === 'group' ? 0 : node.textContent.length)),
        ),
      );
      widest = boxes[lengths.indexOf(Math.max(...lengths))];
    }
    for (const one of boxes) {
      const height = one.parts.reduce((sum, { kind }) => sum + (heights[kind] ?? GUESS), 0);
      const style =
        one === widest
          ? 'display:block'
          : `content-visibility:auto;overflow-clip-margin:4px;contain-intrinsic-block-size:auto ${height}px`;
      if (one.style !== style) one.box.style.cssText = one.style = style;
    }
  }
  /** Tell a screen reader the place of each row among those that are shown. */
  function count(rows: HTMLElement[]) {
    const shown = rows.filter((row) => {
      const hidden = row.closest<HTMLElement>('[hidden]');
      // A list is filled before it shows.
      return row.getAttribute('role') === 'option' && (hidden === list || !list.contains(hidden));
    });
    for (const [index, row] of shown.entries()) {
      const place = { 'aria-posinset': index + 1, 'aria-setsize': shown.length };
      for (const [name, value] of Object.entries(place))
        if (row.getAttribute(name) !== String(value)) row.setAttribute(name, String(value));
    }
  }
  function arrange() {
    const rows = Array.from(list.querySelectorAll<HTMLElement>(selector));
    if (!hosts.has(list) && rows.length <= LONG) return;
    count(rows);
    for (const host of own) if (!list.contains(host)) own.delete(host);
    fill(list);
    const boxes = boxesIn(list);
    size(boxes);
    // Rows of a kind that was not there when the list came into view.
    if (seen && boxes.some(({ parts }) => parts.some(({ kind }) => !(kind in heights)))) measure();
  }
  function measure() {
    seen = true;
    if (!own.has(list) || !list.checkVisibility()) return;
    for (const host of own) {
      const row = host.querySelector<HTMLElement>(selector);
      if (hosts.get(host)?.boxes && row && !isPlain(host, row)) flatten(hosts.get(host)!, host);
    }
    const boxes = boxesIn(list);
    for (const kind of ['row', 'tall', 'title', 'group']) {
      // The first group has nothing above it to keep a distance from.
      const isOne = (part: Group['parts'][number]) =>
        part.kind === kind && (kind !== 'group' || part.node.previousElementSibling);
      const all = boxes.find(({ parts }) => parts.some(isOne))?.parts.filter(isOne) ?? [];
      if (all.length)
        heights[kind] = median(all.map(({ node }) => heightOf(node as HTMLElement, kind)));
    }
    size(boxes);
  }
  function dispose() {
    for (const host of own) if (hosts.has(host)) flatten(hosts.get(host)!, host);
    if (own.size)
      for (const row of list.querySelectorAll<HTMLElement>('[aria-posinset]'))
        for (const name of ['aria-posinset', 'aria-setsize'] as const) row.removeAttribute(name);
    own.clear();
  }
  return { arrange, measure, dispose };
}
