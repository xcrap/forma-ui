import { exits } from './on-swipe.js';

interface Side {
  vertical: boolean;
  sign: number;
}
interface Drag extends Side {
  id: number;
  x: number;
  y: number;
  from: number;
  size: number;
  target: HTMLElement;
  trail: { out: number; time: number }[];
  held?: boolean;
  out?: number;
}
export interface SwipeOptions {
  signal?: AbortSignal;
  edge: (event: TouchEvent) => Side | false | undefined | null;
  dismiss: (
    time: number,
    release: (inPlace?: boolean) => void,
    leave: (isOpen: () => boolean, close: () => void) => Promise<boolean>,
  ) => boolean | Promise<boolean>;
  progress?: (share: number) => void;
  stay?: () => void;
}

/*
  Lets one finger push a surface off the edge that it came from. While the finger is down the
  surface is the finger. Once it lifts, distance or speed decides, and the surface leaves or
  returns with the transition that its stylesheet has for it.
*/

/** Pulled the wrong way a surface gives way less and less, up to this many pixels. */
const GIVE = 24;
/** A flick this fast, in pixels per millisecond, is enough whatever the distance. */
const FLICK = 0.4;

const still = (win: Window) => win.matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Whether an element between the finger and the surface moves by itself along this axis. */
function claims(node: Element, vertical: boolean, toward: number) {
  if (node.matches('input[type="range"]')) return true;
  const style = node.ownerDocument.defaultView!.getComputedStyle(node);
  const [own, other] = vertical ? ['pan-y', 'pan-x'] : ['pan-x', 'pan-y'];
  if (style.touchAction === 'none') return true;
  if (style.touchAction.includes(other) && !style.touchAction.includes(own)) return true;
  if (!/auto|scroll/.test(vertical ? style.overflowY : style.overflowX)) return false;
  const room = vertical
    ? node.scrollHeight - node.clientHeight
    : node.scrollWidth - node.clientWidth;
  if (room <= 1) return false;
  const at = vertical ? node.scrollTop : node.scrollLeft;
  // A right-to-left page counts from zero down.
  const start = !vertical && style.direction === 'rtl' ? -room : 0;
  return toward > 0 ? at > start + 1 : at < start + room - 1;
}

/**
 * `edge` returns the side to leave by, as { vertical, sign }, or nothing to leave the finger to the
 * browser. `dismiss` gets the time the exit should take, zero when motion is off, a function that lets
 * go of the surface, and one that waits until what was asked to close has done so. It returns whether
 * the surface left, or a promise of that. `progress` hears how far out it is, from 0 to 1, and `stay`
 * that it goes back.
 */
export function enableSwipe(
  surface: HTMLElement,
  { signal, edge, dismiss, progress, stay }: SwipeOptions,
) {
  const win = surface.ownerDocument.defaultView!;
  let drag: Drag | undefined;

  const write = (out: number) => {
    const { vertical, sign, size } = drag!;
    const px = out < 0 ? -GIVE * (1 - Math.exp(out / 90)) : out;
    surface.style.translate = vertical ? '0 ' + px * sign + 'px' : px * sign + 'px';
    progress?.(Math.max(0, px / size));
  };
  /** From here the stylesheet moves it. Without motion it fades where the finger left it. */
  function release(inPlace?: boolean) {
    delete surface.dataset.dragging;
    if (!inPlace) surface.style.translate = '';
  }
  /** Waits for the answer of the page, and moves the surface out if it is gone once it closes. */
  async function leave(
    { vertical, sign }: Side,
    time: number,
    isOpen: () => boolean,
    close: () => void,
  ) {
    // React closes it with its next render.
    for (let frame = 0; isOpen() && !exits.get(surface) && frame < 3; frame++)
      await new Promise((done) => win.requestAnimationFrame(done));
    if (!exits.get(surface)) return !isOpen();
    const { style } = surface;
    const far = `calc((100% + var(--_sheet-gap, 0px)) * ${sign})`;
    style.transitionDuration = time + 'ms';
    style.translate = vertical ? '0 ' + far : far;
    const dim = surface.animate?.([{ opacity: 0 }], {
      pseudoElement: '::backdrop',
      duration: time,
      fill: 'forwards',
    });
    await Promise.allSettled(travels().map(({ finished }) => finished));
    style.transitionDuration = '';
    if (exits.delete(surface)) {
      close();
      dim?.cancel();
      return true;
    }
    // The page has opened it again on its way, so the backdrop comes back with it.
    dim?.reverse();
    dim?.finished.finally(() => dim.cancel()).catch(() => {});
    return false;
  }
  const travels = () =>
    (surface.getAnimations?.() ?? []).filter(
      (run) => (run as CSSTransition).transitionProperty === 'translate',
    );
  /** How far out a surface is that has not arrived yet, so a finger can catch it there. */
  function outBy({ vertical, sign }: Side, box: DOMRect) {
    if (!travels().length) return 0;
    const parent = surface.offsetParent?.getBoundingClientRect() ?? { top: 0, left: 0 };
    const rest = vertical ? parent.top + surface.offsetTop : parent.left + surface.offsetLeft;
    return ((vertical ? box.top : box.left) - rest) * sign;
  }

  surface.addEventListener(
    'touchstart',
    (event) => {
      if (drag || exits.has(surface) || event.touches.length > 1) return;
      const side = edge(event);
      if (!side) return;
      const [touch] = event.changedTouches;
      const box = surface.getBoundingClientRect();
      drag = {
        ...side,
        id: touch.identifier,
        x: touch.clientX,
        y: touch.clientY,
        from: outBy(side, box),
        size: side.vertical ? box.height : box.width,
        target: event.target as HTMLElement,
        trail: [],
      };
      followLost(event.target as HTMLElement);
    },
    { signal, passive: true },
  );
  /** A finger stays with the element that it went down on, also when the page takes that away. */
  let follows: AbortController;
  function followLost(target: HTMLElement) {
    follows?.abort();
    follows = new AbortController();
    const signals = [follows.signal, signal].filter((value) => value !== undefined);
    const options = { signal: AbortSignal.any(signals), passive: false };
    const lost = (run: (event: TouchEvent) => void) => (event: TouchEvent) =>
      surface.contains(target) || run(event as TouchEvent);
    target.addEventListener('touchmove', lost(move), options);
    for (const type of ['touchend', 'touchcancel'] as const)
      target.addEventListener(type, lost(end), options);
  }

  function move(event: TouchEvent) {
    if (!drag) return;
    const touch = Array.from(event.touches).find(({ identifier }) => identifier === drag!.id);
    if (!touch) return;
    const { vertical, sign } = drag!;
    const x = touch.clientX - drag.x;
    const y = touch.clientY - drag.y;
    const travel = vertical ? y : x;
    if (!drag.held) {
      // The browser scrolls from the first move on, so this one decides whose gesture it is.
      let taken = Math.abs(vertical ? x : y) > Math.abs(travel) || event.touches.length > 1;
      for (let node: Element | null = drag.target; !taken && node; node = node.parentElement) {
        taken = !drag.from && claims(node, vertical, travel);
        if (node === surface) break;
      }
      if (taken || !event.cancelable) return void (drag = undefined);
      if (!travel) return;
      drag.held = true;
      surface.dataset.dragging = '';
    }
    event.preventDefault();
    drag.out = drag.from + travel * sign;
    drag.trail.push({ out: drag.out, time: event.timeStamp });
    if (drag.trail.length > 12) drag.trail.shift();
    write(drag.out);
  }
  surface.addEventListener('touchmove', move, { signal, passive: false });

  async function end(event: TouchEvent) {
    if (
      !drag ||
      !Array.from(event.changedTouches).some(({ identifier }) => identifier === drag!.id)
    )
      return;
    const side = drag!;
    const { held, trail, out, size } = side;
    drag = undefined;
    follows.abort();
    if (!held) return;
    // The speed of the last moments, and none after a rest. A busy page may report few of them.
    const last = trail.at(-1)!;
    const first =
      trail.find(({ time }) => last.time - time < 80 && time < last.time) ?? trail.at(-2);
    const rested = event.timeStamp - last.time > 80;
    const speed = first && !rested ? (last.out - first.out) / (last.time - first.time) : 0;
    const leaves =
      event.type === 'touchend' &&
      out! > 0 &&
      (speed > FLICK || (out! > size * 0.4 && speed > -0.1));
    if (leaves) {
      const time = still(win)
        ? 0
        : Math.round(Math.max(120, Math.min((size - out!) / Math.max(speed, 1.4), 260)));
      // Only `overlay` keeps a surface that has closed in sight. Safari and Firefox are without it.
      if (time && !win.CSS.supports('overlay', 'auto')) exits.set(surface, false);
      // The owner may need a moment to agree, so it waits under the finger's last place.
      const left = await dismiss(time, release, (...how) => leave(side, time, ...how));
      exits.delete(surface);
      if (left) return;
    }
    release();
    stay?.();
  }
  for (const type of ['touchend', 'touchcancel'] as const)
    surface.addEventListener(type, end, { signal });
}
