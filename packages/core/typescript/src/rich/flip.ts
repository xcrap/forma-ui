import { byKey } from '../by-key.js';
import { play, timeOf } from '../motion.js';

type Entry = readonly [string | HTMLElement | undefined, HTMLElement, HTMLElement?];
export type Places = Map<Entry[0], Pick<DOMRect, 'left' | 'top'>>;

/*
  Things that change place slide there from where they were last painted. One that is still on its
  way is measured where it is, so a new change bends its path and never makes it jump.
*/
const running = new WeakMap<Element, Animation>();

const styleOf = (element: Element) => element.ownerDocument.defaultView!.getComputedStyle(element);

/** How far a slide still has to carry an element. Layout, without it, is where the element is. */
export function shiftOf(element: Element) {
  if (!running.has(element)) return { x: 0, y: 0 };
  const [x = 0, y = 0] = styleOf(element).translate.split(' ').map(parseFloat);
  return { x: x || 0, y: y || 0 };
}

/** The places of elements as they look now, under the name each one keeps when it is replaced. */
export function placesOf(entries: Entry[]) {
  return new Map(
    entries.map(([name, element]) => {
      const { left, top, height } = element.getBoundingClientRect();
      return [name, { left, top, height }];
    }),
  );
}

/** Stop a slide where it is. */
export function rest(element: HTMLElement) {
  running.get(element)?.cancel();
  running.delete(element);
}

/** Hold a slide where it is, for as long as somebody presses on what slides, or let it go on. */
export function hold(element: Element, held: boolean) {
  const trip = running.get(element);
  if (!trip) return;
  if (held) return trip.pause();
  // play() would start one over that has just arrived.
  const { endTime } = trip.effect!.getComputedTiming();
  if (Number(trip.currentTime) < Number(endTime)) trip.play();
  else trip.finish();
}

/** Mark what slides until it has landed or is caught. Nothing slides where motion is off. */
export function land(element: HTMLElement) {
  const trip = running.get(element);
  if (!trip) return;
  const { dataset } = element;
  dataset.settling = '';
  trip.finished.catch(() => {}).then(() => delete dataset.settling);
}

/**
 * Slide every element from its old place to the one it has now. An entry can name the box that
 * carries it, whose own slide is then not counted twice.
 */
export function slide(entries: Entry[], before: Places, timing: KeyframeAnimationOptions) {
  for (const [, element] of entries) rest(element);
  if (!timing.duration) return;
  const now = placesOf(entries);
  const trips = new Map<HTMLElement, { x: number; y: number }>();
  for (const [name, element, carrier] of entries) {
    const from = before.get(name);
    const to = now.get(name)!;
    if (!from) continue;
    const carried = trips.get(carrier!) ?? { x: 0, y: 0 };
    const trip = { x: from.left - to.left - carried.x, y: from.top - to.top - carried.y };
    if (Math.hypot(trip.x, trip.y) < 0.5) continue;
    trips.set(element, trip);
  }
  for (const [element, { x, y }] of trips) {
    const trip = element.animate(
      [{ translate: x + 'px ' + y + 'px' }, { translate: '0px 0px' }],
      timing,
    );
    running.set(element, trip);
    trip.onfinish = () => running.get(element) === trip && running.delete(element);
  }
}

/**
 * Something leaves a list: what is behind it closes up, and so does the page below. The list says in
 * its styles how long that takes. `others` stand among its rows without being in it.
 */
export function closeUp(list: HTMLElement, leave: () => void, others: HTMLElement[] = []) {
  const style = styleOf(list);
  const duration = byKey() ? 0 : timeOf(style.transitionDuration);
  const easing = style.transitionTimingFunction;
  const all = () =>
    [...(list.children as HTMLCollectionOf<HTMLElement>), ...others].map(
      (part) => [part, part] as const,
    );
  const before = placesOf(all());
  const height = list.offsetHeight;
  leave();
  slide(all(), before, { duration, easing, fill: 'backwards' });
  const room = height - list.offsetHeight;
  if (duration && room > 0 && list.children.length)
    play(list, { marginBlockEnd: [room + 'px', '0px'] }, duration, easing, { composite: 'add' });
}
