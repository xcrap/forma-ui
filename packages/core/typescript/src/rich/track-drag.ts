import { isStill } from '../motion.js';
interface DragOptions {
  signal: AbortSignal;
  land: (from: number, velocity: number) => { distance: number };
  position: () => number;
  settle: () => void;
}
interface Drag {
  id: number;
  x: number;
  start: number;
  from: number;
  trail: { x: number; time: number }[];
  shift: number;
  moved: boolean;
}

/*
  Lets a mouse or a pen drag a scrolling track the way a finger does. Touch keeps the scrolling of
  the browser, which is better than any script. The track stays a scroll container throughout, so
  keys, wheels and buttons work as before.
*/
const THRESHOLD = 4;
/** How far a throw travels: the distance a scroll view covers before friction stops it. */
const REACH = 320;
/** Pull past the end gives way less and less, up to this many pixels. */
const GIVE = 72;
/** Stiffness of the critically damped spring that brings a slide to rest, per second. */
const RATE = 16;

export function enableTrackDrag(
  track: HTMLElement,
  { signal, land, position, settle }: DragOptions,
) {
  const doc = track.ownerDocument;
  const win = doc.defaultView!;
  let drag: Drag | undefined;
  let frame: number | undefined;
  let thrown = false;

  const overflows = () => track.scrollWidth - track.clientWidth > 1;
  /** Beyond its ends a track cannot scroll, so its slides move instead. */
  const pull = (distance: number) => {
    const shift =
      distance && Math.sign(distance) * GIVE * (1 - Math.exp(-Math.abs(distance) / 240));
    for (const slide of track.children as HTMLCollectionOf<HTMLElement>)
      slide.style.translate = shift ? shift + 'px' : '';
    return shift;
  };

  function free(on: boolean) {
    track.toggleAttribute('data-free', on);
  }

  function stop() {
    if (frame === undefined) return;
    win.cancelAnimationFrame(frame);
    frame = undefined;
  }

  /** Brings the track to rest `distance` pixels on, starting at the speed it was let go. */
  function glide(distance: number, velocity: number, shift: number) {
    const start = track.scrollLeft;
    const began = win.performance.now();
    // x(t) = (a + b t) e^(-rate t) is how far there is still to go.
    const a = -distance;
    const b = velocity * 1000 + RATE * a;
    const step = (now: number) => {
      // Somebody has pressed a button on the way, and the browser goes there.
      if (!track.hasAttribute('data-free')) {
        frame = undefined;
        pull(0);
        return;
      }
      const time = Math.max(0, now - began) / 1000;
      const fade = Math.exp(-RATE * time);
      const left = (a + b * time) * fade;
      track.scrollLeft = start + distance + left;
      pull(0);
      if (shift)
        for (const slide of track.children as HTMLCollectionOf<HTMLElement>)
          slide.style.translate = shift * fade + 'px';
      if (Math.abs(left) > 0.5 || Math.abs(shift * fade) > 0.5) {
        frame = win.requestAnimationFrame(step);
        return;
      }
      frame = undefined;
      track.scrollLeft = start + distance;
      pull(0);
      free(false);
      settle();
    };
    frame = win.requestAnimationFrame(step);
  }

  function finish(event: PointerEvent) {
    if (!drag || event.pointerId !== drag.id) return;
    const { moved, trail, from, shift } = drag;
    drag = undefined;
    if (!moved) return;
    track.removeAttribute('data-dragging');
    // The speed of the last moments, and none after a rest.
    const recent = trail.filter(({ time }) => event.timeStamp - time < 80);
    const [first, last] = [recent[0], recent.at(-1)];
    const span = last && last.time - first.time;
    const velocity = span! > 0 ? (first.x - last!.x) / span! : 0;
    // Where to go is measured without the pull. The glide puts it back before anybody sees that.
    pull(0);
    const { distance } = land(from, event.type === 'pointerup' ? velocity * REACH : 0);
    if (!isStill(track)) return glide(distance, velocity, shift);
    track.scrollLeft += distance;
    pull(0);
    free(false);
    settle();
  }

  track.addEventListener(
    'pointerdown',
    (event) => {
      thrown = false;
      if (event.pointerType === 'touch') {
        // A finger takes over from the glide where it is.
        if (frame !== undefined) {
          stop();
          pull(0);
          free(false);
        }
        return;
      }
      if (event.button || drag || !overflows()) return;
      if (
        (event.target as HTMLElement).closest<HTMLElement>(
          'button, input, select, textarea, label, [contenteditable]',
        )
      )
        return;
      // Catches a track that is still moving.
      const caught = frame !== undefined;
      stop();
      drag = {
        id: event.pointerId,
        x: event.clientX,
        start: track.scrollLeft,
        from: position(),
        trail: [],
        shift: 0,
        moved: false,
      };
      if (caught) thrown = true;
    },
    { signal },
  );
  function lift(event: PointerEvent) {
    if (drag?.moved || thrown) thrown = true;
    const idle = drag && !drag.moved && track.hasAttribute('data-free');
    finish(event);
    // Caught and let go without a move: carry on to the nearest slide.
    if (idle) glide(land(position(), 0).distance, 0, 0);
    // The click comes at once, or not at all.
    win.setTimeout(() => (thrown = false));
  }
  track.addEventListener(
    'pointermove',
    (event) => {
      if (!drag || event.pointerId !== drag.id) return;
      // The button went up somewhere else.
      if (!event.buttons) return lift(event);
      const travel = event.clientX - drag.x;
      if (!drag.moved) {
        if (Math.abs(travel) < THRESHOLD) return;
        drag.moved = true;
        // The slide stays under the pointer from here, without a jump over the threshold.
        drag.x = event.clientX;
        track.setPointerCapture(event.pointerId);
        track.setAttribute('data-dragging', '');
        free(true);
      }
      drag.trail.push({ x: event.clientX, time: event.timeStamp });
      if (drag.trail.length > 12) drag.trail.shift();
      const wanted = drag.start - (event.clientX - drag.x);
      track.scrollLeft = wanted;
      const rest = track.scrollLeft - wanted;
      drag.shift = pull(Math.abs(rest) > 1 ? rest : 0);
    },
    { signal },
  );
  for (const type of ['pointerup', 'pointercancel'] as const)
    track.addEventListener(type, lift, { signal });
  // The end of a drag is not a click on the link it ended over.
  track.addEventListener(
    'click',
    (event) => {
      // One of a key has no count. On a busy page it can come before the timer.
      if (!thrown || !event.detail) return;
      thrown = false;
      event.preventDefault();
      event.stopPropagation();
    },
    { signal, capture: true },
  );
  track.addEventListener('selectstart', (event) => drag && event.preventDefault(), { signal });
  track.addEventListener(
    'dragstart',
    (event) => {
      if (overflows()) event.preventDefault();
    },
    { signal },
  );
  const watch = new win.ResizeObserver(() => track.toggleAttribute('data-draggable', overflows()));
  watch.observe(track);
  signal.addEventListener('abort', () => {
    watch.disconnect();
    stop();
    pull(0);
    for (const name of ['data-free', 'data-dragging', 'data-draggable'] as const)
      track.removeAttribute(name);
  });
}
