import { byKey } from './by-key.js';
import { curveOf, play, timeOf } from './motion.js';

/*
  A field opens the room for its message, so what is below glides down, and closes it once the value
  is right. All fields of one press are read before one is written, so many cost no more than one.
*/
interface Change {
  came?: HTMLElement;
  went?: HTMLElement;
}
/** Nobody follows more than eight, and a half moving form looks broken. */
const MOST = 8;
/** The room of a field that is on its way, and the message in it that is on its way out. */
const rooms = new WeakMap<Element, Animation>();
const going = new WeakMap<Element, HTMLElement>();
let changes: Map<HTMLElement, Change> | undefined;
let quick = false;

/** What a key asks for is there at once, also when it is said a task after the key. */
export function sayFor(keyed: boolean, run: () => void) {
  quick = keyed;
  run();
  quick = false;
}

const fieldOf = ({ parentElement }: HTMLElement) =>
  parentElement?.matches('[data-fui="field"]') ? parentElement : undefined;

function note(field: HTMLElement, change: Change) {
  if (!changes) {
    changes = new Map();
    const atOnce = quick || byKey();
    queueMicrotask(() => makeRoom(atOnce));
  }
  changes.set(field, { ...changes.get(field), ...change });
}

/** A message has just been put into the page. */
export function makeRoomFor(message: HTMLElement) {
  const field = fieldOf(message);
  if (field) note(field, { came: message });
}

/** Takes a message out of the page, once its room has closed. */
export function closeRoomOf(message: HTMLElement) {
  const field = fieldOf(message);
  // Behind it waits a message of the page, which has the same place.
  const isAlone =
    field && !field.querySelector(':scope > [data-part="error"]:not([data-generated])');
  const win = message.ownerDocument.defaultView;
  if (
    !isAlone ||
    !field.isConnected ||
    !(changes?.size || timeOf(win!.getComputedStyle(message).transitionDuration, -1))
  )
    return message.remove();
  message.setAttribute('data-leaving', '');
  message.setAttribute('aria-hidden', 'true');
  // Nobody may find it by the name that the next message can have.
  message.removeAttribute('id');
  note(field, { went: message });
}

function makeRoom(atOnce: boolean) {
  const all = Array.from(changes!, ([field, change]) => ({ field, ...change }));
  changes = undefined;
  const styleOf = (element: Element) =>
    element.ownerDocument.defaultView!.getComputedStyle(element);
  const heightOf = (field: Element) => parseFloat(styleOf(field).blockSize);

  // How it was, also half way.
  for (const { came } of all) if (came) came.style.display = 'none';
  const before = all.map(({ field, came, went }) => {
    const old = came && (went ?? going.get(field));
    return {
      old,
      shown: old && styleOf(old).opacity,
      height: heightOf(field),
      box: field.getBoundingClientRect(),
    };
  });
  // How it will be. A message that comes takes the place of the one that was leaving.
  all.forEach(({ field, came, went }, at) => {
    rooms.get(field)?.cancel();
    going.delete(field);
    before[at].old?.remove();
    if (came) came.removeAttribute('style');
    else went!.style.position = 'absolute';
  });
  const after = all.map(({ field, came, went }) => {
    const style = styleOf(came ?? went!);
    return {
      height: heightOf(field),
      fade: [timeOf(style.transitionDuration), curveOf(style, 'ease')] as const,
      time: timeOf(style.transitionDuration, -1),
      easing: curveOf(style, 'ease-settle'),
    };
  });

  const isSeen = ({ box }: (typeof before)[0]) => box.bottom > 0 && box.top < innerHeight;
  const few = before.filter(isSeen).length <= MOST;
  all.forEach(({ field, came, went }, at) => {
    const { height, shown } = before[at];
    const { fade, time, easing } = after[at];
    const moves =
      few && isSeen(before[at]) && time > 0 && height !== after[at].height && !(came && atOnce);
    const room =
      moves && play(field, { blockSize: [height + 'px', after[at].height + 'px'] }, time, easing);
    if (room) rooms.set(field, room);
    if (came) {
      if (atOnce) for (const move of came.getAnimations()) move.finish();
      else if (shown) play(came, { opacity: [shown, '1'] }, ...fade);
      return;
    }
    if (!room) return went!.remove();
    went!.removeAttribute('style');
    going.set(field, went!);
    Promise.allSettled([room.finished]).then(() => {
      went!.remove();
      if (going.get(field) === went) going.delete(field);
    });
  });
}
