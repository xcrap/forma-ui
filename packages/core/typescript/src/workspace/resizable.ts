import { focusedIn } from '../focus.js';
import { offerSteps, SLIP } from '../steps.js';

/*
  The size a panel starts with, and the one it opens at. They belong to the panel and not to one
  run of the script, which starts again when a panel is added or React mounts twice.
*/
const memory = new WeakMap<HTMLElement, { size: number; last: number }>();

const sum = (list: number[]) => list.reduce((total, size) => total + size, 0);
const share = (list: number[]) => {
  const total = sum(list);
  return list.map((size) => (size / total) * 100);
};

/** Panels without a size divide what is left, or take an even part when nothing is. */
function divide(list: (number | undefined)[]) {
  const left = 100 - sum(list.map((size) => size ?? 0));
  const empty = list.filter((size) => size === undefined).length;
  const part = left > 0 ? left / empty : 100 / list.length;
  return share(list.map((size) => size ?? part));
}

const partsNamed = (root: HTMLElement, name: string) =>
  Array.from(root.querySelectorAll<HTMLElement>(`:scope > [data-part="${name}"]`));
export const resizableParts = (root: HTMLElement) => [
  ...partsNamed(root, 'panel'),
  ...partsNamed(root, 'handle'),
];

/** Panels share 100 points. Each separator trades points between the two panels it touches. */
export function enhanceResizable(root: HTMLElement) {
  const win = root.ownerDocument.defaultView!;
  const panels = partsNamed(root, 'panel');
  const handles = partsNamed(root, 'handle');
  // The others have gone, so a panel that was closed is all there is to see.
  if (panels.length === 1 && panels[0].hasAttribute('data-collapsed')) {
    panels[0].removeAttribute('data-collapsed');
    panels[0].style.setProperty('--fui-panel-size', '100');
  }
  if (panels.length < 2 || handles.length !== panels.length - 1) return () => {};
  const life = new AbortController();
  const { signal } = life;
  const vertical = () => root.dataset.orientation === 'vertical';
  const canCollapse = (index: number) => panels[index].hasAttribute('data-collapsible');
  const isMarked = (index: number) => panels[index].hasAttribute('data-collapsed');
  // A size of 0 means closed, so an open panel keeps at least 1.
  const minOf = (index: number) => Math.max(1, Number(panels[index].dataset.min ?? 10));
  const maxOf = (index: number) => Number(panels[index].dataset.max ?? 100);
  let sizes = start();
  let dragging = false;
  // Whether the last press went anywhere. The click that follows a drag is not one.
  let moved: boolean | undefined;
  // What the drag has asked for, so crossing a limit asks once and not on every move.
  let asked: string | undefined;

  function start() {
    let given = panels.map((panel) => {
      const size = win.getComputedStyle(panel).getPropertyValue('--fui-panel-size').trim();
      return size && Number.isFinite(Number(size)) ? Number(size) : undefined;
    });
    const known = panels.map((panel) => memory.has(panel));
    // A saved size of 0 is a closed panel.
    const closed = given.map((size, index) => isMarked(index) || (!known[index] && size === 0));
    if (known.includes(true)) {
      // Panels that were here before make room for a new one and keep their proportions.
      const even = 100 / panels.length;
      const added = given.map((size, index) =>
        known[index] || closed[index] ? 0 : (size ?? even),
      );
      const before = sum(given.filter((_, index) => known[index]) as number[]);
      const room = Math.max(0, 100 - sum(added)) / before || 1;
      given = given.map((size, index) => (known[index] ? size! * room : (size ?? even)));
    }
    const open = divide(given.map((size) => size || undefined));
    panels.forEach((panel, index) => {
      if (!known[index]) memory.set(panel, { size: open[index], last: open[index] });
    });
    // Something has to fill the room: the largest panel, or the last of several.
    if (!closed.includes(false)) closed[open.lastIndexOf(Math.max(...open))] = false;
    return settle(divide(given.map((size, index) => (closed[index] ? 0 : size || undefined))));
  }

  /** Holds open panels to their limits. What that adds or frees goes to the ones with room. */
  function settle(list: number[]) {
    const clamp = (size: number, index: number) =>
      size && Math.max(minOf(index), Math.min(size, maxOf(index)));
    const next = list.map(clamp);
    next.forEach((size, index) => {
      if (size) next[index] = clamp(100 - sum(next) + size || 1, index);
    });
    // Limits that do not add up to the whole give way.
    return share(next);
  }

  function limits(index: number) {
    const total = sizes[index] + sizes[index + 1];
    const min = Math.max(minOf(index), total - maxOf(index + 1));
    const max = Math.min(maxOf(index), total - minOf(index + 1));
    // Without room for both minimums the separator stays where it is.
    return min > max ? { total, min: sizes[index], max: sizes[index] } : { total, min, max };
  }

  function render() {
    handles.forEach((handle, index) => {
      const { total, min, max } = limits(index);
      const canEmpty = canCollapse(index) || !sizes[index];
      const canFill = canCollapse(index + 1) || !sizes[index + 1];
      handle.tabIndex = 0;
      handle.setAttribute('aria-valuenow', String(Math.round(sizes[index])));
      handle.setAttribute('aria-valuemin', String(canEmpty ? 0 : Math.round(min)));
      handle.setAttribute('aria-valuemax', String(Math.round(canFill ? total : max)));
    });
    panels.forEach((panel, index) => {
      const collapsed = !sizes[index];
      if (collapsed && panel.contains(focusedIn(root)))
        handles[Math.min(index, handles.length - 1)].focus();
      panel.style.setProperty('--fui-panel-size', String(Math.round(sizes[index] * 100) / 100));
      panel.toggleAttribute('data-collapsed', collapsed);
      // Nothing inside a closed panel can take focus.
      panel.inert = collapsed;
    });
  }

  function emit(name: string, detail: unknown, cancelable: boolean = false) {
    return root.dispatchEvent(new CustomEvent(name, { bubbles: true, cancelable, detail }));
  }

  function commit(next: number[]) {
    sizes = next;
    render();
    emit('fui:resize', { sizes: sizes.map(Math.round) });
  }

  /** Says whether a panel may open or close. */
  function ask(index: number) {
    const collapsed = Boolean(sizes[index]);
    const question = index + (collapsed ? ' closes' : ' opens');
    if (dragging && asked === question) return false;
    asked = question;
    return emit('fui:panel-change', { index, collapsed }, true);
  }

  // A panel opens at the size it had before the drag or the key that closed it.
  function remember(index: number) {
    if (sizes[index]) memory.get(panels[index])!.last = sizes[index];
  }

  /** Trades points across a separator, and says whether it was allowed. */
  function set(index: number, size: number, total: number) {
    if (Math.abs(size - sizes[index]) < 0.005) return true;
    const next = sizes.with(index, size).with(index + 1, total - size);
    const pair = [index, index + 1];
    if (!pair.every((at) => !next[at] === !sizes[at] || ask(at))) return false;
    if (!dragging) pair.forEach(remember);
    commit(next);
    return true;
  }

  function move(index: number, wanted: number, mayCollapse: boolean = false) {
    const { total, min, max } = limits(index);
    const held = Math.max(min, Math.min(wanted, max));
    let size = held;
    if (mayCollapse && canCollapse(index) && wanted < min / 2) size = 0;
    if (mayCollapse && canCollapse(index + 1) && total - wanted < (total - max) / 2) size = total;
    if (size === held && sizes[index] && sizes[index + 1]) asked = undefined;
    // A panel that may not close stops at its limit.
    if (!set(index, size, total) && size !== held) set(index, held, total);
  }

  /** Opens or closes a panel. The nearest open one takes its points, and gives them back. */
  function fold(
    index: number,
    other: number | undefined = [1, -1, 2, -2].map((step) => index + step).find((at) => sizes[at]),
  ) {
    // The last open panel cannot close.
    if (other === undefined) return render();
    if (!dragging) remember(index);
    const size = sizes[index] ? 0 : memory.get(panels[index])!.last;
    const next = sizes.with(index, size).with(other, sizes[other] + sizes[index] - size || 1);
    commit(size ? settle(next) : next);
  }

  /** A closed neighbor opens first. With both open, the one that can close does. */
  function toggle(index: number) {
    const pair = [index, index + 1];
    const at = pair.find((side) => !sizes[side]) ?? pair.find(canCollapse);
    if (at !== undefined && ask(at))
      fold(
        at,
        pair.find((side) => side !== at && sizes[side]),
      );
  }

  function press(event: PointerEvent, handle: HTMLElement, index: number) {
    // A second finger waits until the first one has let go.
    if (event.button !== 0 || dragging) return;
    const along = (e: PointerEvent) => (vertical() ? e.clientY : e.clientX);
    const reach = sum(panels.map((panel) => (vertical() ? panel.offsetHeight : panel.offsetWidth)));
    const rtl = !vertical() && win.getComputedStyle(root).direction === 'rtl';
    const origin = along(event);
    const before = sizes;
    const drag = new AbortController();
    // The press focuses it again, and without the ring that a key may have left.
    handle.blur();
    handle.setPointerCapture(event.pointerId);
    root.setAttribute('data-dragging', '');
    [index, index + 1].forEach(remember);
    dragging = true;
    moved = false;
    asked = undefined;
    const stop = () => {
      drag.abort();
      dragging = false;
      root.removeAttribute('data-dragging');
    };
    const options = { signal: drag.signal };
    signal.addEventListener('abort', stop, options);
    handle.addEventListener(
      'pointermove',
      (e) => {
        if (e.pointerId !== event.pointerId) return;
        moved ||= Math.abs(along(e) - origin) > SLIP;
        if (!moved) return;
        const travel = ((along(e) - origin) / reach) * 100;
        move(index, before[index] + (rtl ? -travel : travel), true);
      },
      options,
    );
    handle.addEventListener(
      'lostpointercapture',
      (e) => {
        if (e.pointerId === event.pointerId) stop();
      },
      options,
    );
    handle.addEventListener(
      'keydown',
      (e) => {
        if (e.key !== 'Escape') return;
        e.preventDefault();
        stop();
        set(index, before[index], before[index] + before[index + 1]);
        handle.releasePointerCapture(event.pointerId);
      },
      options,
    );
  }

  /** One press of a button. At its limit, a panel that can close does. */
  function step(index: number, way: number) {
    const { total, min, max } = limits(index);
    const size = sizes[index];
    if (way < 0 ? !size : !sizes[index + 1]) return;
    const atLimit = way < 0 ? size <= min + 0.005 : size >= max - 0.005;
    move(index, atLimit ? (way < 0 ? 0 : total) : size + way * 5, atLimit);
  }

  function keydown(event: KeyboardEvent, index: number) {
    if (event.altKey || event.ctrlKey || event.metaKey) return;
    const rtl = win.getComputedStyle(root).direction === 'rtl';
    const [less, more] = vertical()
      ? ['ArrowUp', 'ArrowDown']
      : rtl
        ? ['ArrowRight', 'ArrowLeft']
        : ['ArrowLeft', 'ArrowRight'];
    const step = event.shiftKey ? 10 : 2;
    const { min, max } = limits(index);
    // A closed panel has no smaller size: only the keys that open it do anything.
    if (event.key === less) sizes[index] && move(index, sizes[index] - step);
    else if (event.key === more) sizes[index + 1] && move(index, sizes[index] + step);
    else if (event.key === 'Home') sizes[index] && move(index, min);
    else if (event.key === 'End') sizes[index + 1] && move(index, max);
    else if (event.key === 'Enter') toggle(index);
    else return;
    event.preventDefault();
  }

  // The app can open and close a panel with `data-collapsed`, and change its limits.
  const observer = new win.MutationObserver((changes) => {
    panels.forEach((_, index) => {
      if (isMarked(index) !== !sizes[index]) fold(index);
    });
    if (changes.every((change) => change.attributeName === 'data-collapsed')) return;
    const next = settle(sizes);
    if (next.some((size, index) => Math.abs(size - sizes[index]) > 0.005)) commit(next);
    else render();
  });

  handles.forEach((handle, index) => {
    handle.addEventListener('pointerdown', (event) => press(event, handle, index), { signal });
    handle.addEventListener('keydown', (event) => keydown(event, index), { signal });
    handle.addEventListener('dblclick', () => move(index, memory.get(panels[index])!.size), {
      signal,
    });
    handle.addEventListener(
      'click',
      (event) => {
        if (moved) return;
        const options = { root, vertical: vertical(), signal };
        offerSteps(event, handle, { ...options, step: (way) => step(index, way) });
      },
      { signal },
    );
  });
  // Puts back what a page has saved. A size of 0 closes its panel.
  root.addEventListener(
    'fui:set-sizes',
    ({ target, detail }) => {
      if (target !== root || detail.sizes.length !== panels.length) return;
      const next = settle(divide([...detail.sizes]));
      if (next.some((size, index) => Math.abs(size - sizes[index]) > 0.5)) commit(next);
    },
    { signal },
  );
  render();
  for (const panel of panels)
    observer.observe(panel, {
      attributes: true,
      attributeFilter: ['data-collapsed', 'data-min', 'data-max'],
    });
  return () => {
    life.abort();
    observer.disconnect();
    root.removeAttribute('data-dragging');
    for (const panel of panels) panel.inert = false;
    for (const handle of handles) handle.removeAttribute('tabindex');
  };
}
