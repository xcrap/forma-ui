import { asAsked, byHeldKey, byKey } from '../by-key.js';
import { showHint } from '../copy.js';
import { made } from '../enhance.js';
import { curveOf, isStill, timeOf } from '../motion.js';
import { part } from '../part.js';
import { clearTick, finish, HINT, say } from '../tick.js';
import { word } from '../words.js';

/*
  A button for what cannot be undone. It stops every click, and makes a real one itself when it was
  held to the end. So a page listens as with any other button, and without this script it is one.

  Who cannot hold presses twice: a short press, or the click of a screen reader, of voice control or
  of a switch, asks for a second one.
*/

/** How long to hold, in milliseconds, unless the button says it. */
const TIME = 1000;
/** Let go sooner than this, it was a press. Later, somebody has thought better of it. */
const TAP = 250;
/** Two presses closer to each other are a double click, and no answer. */
const APART = 400;
/** How long it waits for the second press of a key, or of somebody without a hand on it. */
const PATIENT = 20_000;

type State = 'ready' | 'holding' | 'again' | 'busy' | 'done';
const notes = ['holding', 'again', 'done'];
const lineOf = (root: Element, state: string) =>
  root.querySelector<HTMLElement>(`[data-when="${state}"]`)!;

/** The parts that React writes by itself. Returns how to bring them up to date and take them away. */
function build(button: HTMLButtonElement) {
  if (button.querySelector(':scope > [data-part="fill"]')) return;
  const doc = button.ownerDocument;
  // It holds what the page has written, so a saved page comes back with it.
  let words = button.querySelector<HTMLElement>(':scope > [data-part="words"]')!;
  if (!words) {
    words = part(doc, 'span', 'words');
    for (const state of ['ready', ...notes]) {
      const line = part(doc, 'span', 'line');
      line.dataset.when = state;
      if (state === 'ready') line.append(...button.childNodes);
      words.append(line);
    }
    button.append(words);
  }
  const plate = made(part(doc, 'span', 'plate'));
  const fill = made(part(doc, 'span', 'fill'));
  const drawing = <K extends keyof SVGElementTagNameMap>(tag: K) =>
    doc.createElementNS('http://www.w3.org/2000/svg', tag);
  const ring = made(drawing('svg'));
  ring.dataset.part = 'ring';
  ring.append(drawing('circle'), drawing('circle'));
  ring.lastElementChild!.setAttribute('pathLength', '100');
  for (const element of [plate, ring, fill]) element.setAttribute('aria-hidden', 'true');
  button.prepend(plate, ring);
  button.append(fill);
  return {
    write() {
      for (const state of notes) lineOf(words, state).textContent = word(button, state + 'Label');
      const icon = words.querySelector('[data-fui="icon"], svg');
      plate.replaceChildren(...(icon ? [icon.cloneNode(true)] : []));
      const copy = words.cloneNode(true) as HTMLElement;
      for (const named of copy.querySelectorAll('[id]')) named.removeAttribute('id');
      fill.replaceChildren(copy);
    },
    undo() {
      for (const element of [plate, ring, fill]) element.remove();
      if (words.parentNode === button) words.replaceWith(...lineOf(words, 'ready').childNodes);
    },
  };
}

/** The key is still down. What has the focus by now would take it for a press of its own. */
function hushKey(win: Window) {
  const life = new AbortController();
  const options = { signal: life.signal, capture: true };
  const hush = (event: KeyboardEvent) => {
    if (event.type === 'keydown' && !event.repeat) return life.abort();
    event.preventDefault();
    event.stopImmediatePropagation();
    if (event.type === 'keyup') life.abort();
  };
  for (const type of ['keydown', 'keyup'] as const) win.addEventListener(type, hush, options);
}

export function enhanceHoldButton(button: HTMLButtonElement) {
  const win = button.ownerDocument.defaultView!;
  const parts = build(button);
  const plate = button.querySelector(':scope > [data-part="plate"]')!;
  const life = new AbortController();
  const { signal } = life;
  // Of an event its own time counts: a page that is busy hears two presses long after they were made.
  const now = () => performance.now();
  const is = (...states: State[]) => states.includes(button.dataset.state as State);
  const isOff = () => button.matches(':disabled') || button.ariaDisabled === 'true';

  let run: { move: Animation; from: number; to: number } | undefined;
  let held: AbortController | undefined;
  let waiting: number | undefined;
  let began = 0;
  let ended = -Infinity;
  let asked = -Infinity;
  // Whether a key is behind it, it answers "Press again", and nobody can take it back any more.
  let keyed = false;
  let second = false;
  let sure = false;
  let passing = false;
  let stays = false;
  let locks = false;

  /** How full it is, from 0 to 1. The styles do not know it inside a shadow root. */
  function level() {
    const way = run?.move.effect!.getComputedTiming().progress;
    return way == null ? 0 : run!.from + (run!.to - run!.from) * way;
  }
  function stand() {
    run?.move.cancel();
    run = undefined;
  }
  function go(from: number, to: number, duration: number, easing: string, then: () => void) {
    stand();
    const move = button.animate({ '--_level': [from, to] }, { duration, easing, fill: 'forwards' });
    move.onfinish = then;
    run = { move, from, to };
  }
  /** A short way, which takes no time with less motion and after a key. */
  function glide(to: number, then: () => void) {
    const style = win.getComputedStyle(plate);
    const time = timeOf(style.transitionDuration);
    if (time) return go(level(), to, time, curveOf(style, 'ease-settle'), then);
    stand();
    then();
  }

  function show(state: State, went = false) {
    clearTimeout(waiting);
    held?.abort();
    button.dataset.state = state;
    button.toggleAttribute('data-went', went);
  }
  const follow = (key: boolean) => button.toggleAttribute('data-instant', (keyed = key));
  const isSecond = (at: number) => is('again') && at - asked > APART;

  function press(event: PointerEvent | KeyboardEvent, key: boolean) {
    if (isOff() || !is('ready', 'again')) return;
    second = isSecond(event.timeStamp);
    sure = false;
    began = event.timeStamp;
    parts?.write();
    follow(key);
    show('holding');
    // Time goes by evenly. Where nothing may travel it comes in steps, and is not full before the end.
    const from = level();
    const time = (Number(button.dataset.duration) || TIME) * (1 - from);
    const due = now() + time;
    const { clientX, clientY, pointerId, pointerType } = event as PointerEvent;
    go(from, 1, time, isStill(button) ? 'steps(4, jump-both)' : 'linear', () => {
      // Something can have come over the button, and a finger that rests hears nothing of it.
      const scope = button.getRootNode() as Document | ShadowRoot;
      const isCovered =
        pointerType === 'touch' && !button.contains(scope.elementFromPoint(clientX, clientY));
      // The page stood still, as behind an alert(), and nobody knows who has let go meanwhile.
      if (isCovered || now() - due > TIME) letGo(true);
      else act();
    });
    // Safari forgets what AbortSignal.any() returns, and Escape would stay with the button.
    held = new AbortController();
    const options = { signal: held.signal };
    win.addEventListener('blur', () => letGo(true), options);
    button.ownerDocument.addEventListener('visibilitychange', () => letGo(true), options);
    // On the window, because the page can move the button away from the pointer.
    win.addEventListener(
      'pointerup',
      (up) => {
        if (up.pointerId === pointerId) letGo(!up.composedPath().includes(button), up.timeStamp);
      },
      { ...options, capture: true },
    );
    win.addEventListener(
      'keydown',
      (event) => {
        if (event.key !== 'Escape') return;
        // It belongs to the button in the hand, and not to a dialog around it.
        event.preventDefault();
        event.stopImmediatePropagation();
        letGo(true);
      },
      { ...options, capture: true },
    );
  }
  function letGo(gaveUp = false, at = now()) {
    if (!is('holding') || sure) return;
    ended = at;
    const wasPress = !gaveUp && ended - began < TAP;
    if (wasPress && second) return fillUp();
    if (wasPress) ask(keyed ? PATIENT : HINT, at);
    else show('ready');
    // A press on the way back goes on from where it is.
    glide(0, stand);
  }
  function ask(patience: number, at: number) {
    asked = at;
    show('again');
    const words = lineOf(button, 'again').textContent!;
    say(button, words);
    if (button.matches('[data-icon-only]')) showHint(button, words);
    waiting = win.setTimeout(show, patience, 'ready');
  }
  /** The second press. Nobody has to hold any more, so it only shows that it was heard. */
  function fillUp() {
    sure = true;
    show('holding');
    glide(1, act);
  }

  async function act() {
    held?.abort();
    if (isOff() || !button.checkVisibility()) return rest();
    if (keyed && !sure) hushKey(win);
    // Only Android can answer the finger that covers the button.
    if (button.matches('[data-touch]')) win.navigator.vibrate?.(10);
    sure = true;
    const click = new MouseEvent('click', {
      bubbles: true,
      cancelable: true,
      composed: true,
      view: win,
      // As the browser counts it, and as our React button tells a key from a pointer.
      detail: keyed ? 0 : 1,
    });
    let went = false;
    let failed = false;
    const fail = () => (failed = true);
    win.addEventListener('error', fail);
    passing = true;
    asAsked(keyed, () => (went = button.dispatchEvent(click) && !failed));
    passing = false;
    win.removeEventListener('error', fail);
    // React says a moment later that it is busy.
    await undefined;
    if (signal.aborted) return;
    look();
    if (!is('holding')) return;
    // A form without data-busy is on its way, and nobody knows yet whether it went well.
    const isSent = button.type === 'submit' && button.form;
    const ticks = (button.dataset.doneTick ?? 'false') !== 'false';
    // React knows of a promise that shows no ring, and gives the tick when that is over.
    if (went && ticks && !isSent && !('waits' in click)) finish(button, button.textContent, keyed);
    if (button.dataset.tick !== 'on') rest();
  }
  /** The tick of a Button, with words beside it, so it stays as long as words do. */
  function end() {
    const key = button.hasAttribute('data-instant');
    clearTick(button);
    follow(key);
    show('done');
    stand();
    // The page may have done so itself, and then it stays.
    locks = button.ariaDisabled !== 'true';
    button.ariaDisabled = 'true';
    stays = button.dataset.doneTick === 'stay';
    if (!stays) waiting = win.setTimeout(rest, HINT);
  }
  /** Ready for the next time. The level fades where it is, because running back is for letting go. */
  function rest() {
    if (is('done') && locks) button.ariaDisabled = null;
    stays = false;
    show('ready', true);
    stand();
  }

  /** What the page and the code of a Button say with its attributes. */
  function look() {
    if (button.ariaBusy === 'true') {
      if (!is('busy')) show('busy');
      stand();
    } else if (button.dataset.tick === 'on') end();
    else if (is('busy') || (stays && button.dataset.doneTick !== 'stay')) rest();
    else if (button.matches(':disabled')) {
      letGo(true);
      if (is('again')) show('ready');
    }
  }
  /** The finger lifts from a page that may have changed, and would press what is under it by now. */
  function hushFinger(event: Event) {
    if (event.cancelable && event.timeStamp - began > TAP) event.preventDefault();
  }

  const observer = new MutationObserver(look);
  const attributeFilter = ['aria-busy', 'data-tick', 'data-done-tick', 'disabled'];
  observer.observe(button, { attributeFilter });

  button.addEventListener(
    'pointerdown',
    (event) => {
      if (event.button || !event.isPrimary) return;
      const target = event.target as Element;
      // A finger that slides off the button lets go of it, as a mouse does.
      if (target.hasPointerCapture(event.pointerId)) target.releasePointerCapture(event.pointerId);
      const isTouch = event.pointerType === 'touch';
      button.toggleAttribute('data-touch', isTouch);
      // Not with the others, because the page can take the button away before the finger lifts.
      if (isTouch) button.addEventListener('touchend', hushFinger, { once: true, passive: false });
      press(event, false);
    },
    { signal },
  );
  button.addEventListener('pointerup', (event) => (ended = event.timeStamp), { signal });
  for (const type of ['pointerleave', 'pointercancel'] as const)
    button.addEventListener(type, () => letGo(true), { signal });
  button.addEventListener(
    'blur',
    () => {
      // Safari takes the focus away from a button that a mouse presses.
      if (keyed) letGo(true);
      if (is('again')) show('ready');
    },
    { signal },
  );
  // A finger at rest is never quite at rest, and the page would begin to scroll.
  button.addEventListener(
    'touchmove',
    (event) =>
      is('holding') && event.timeStamp - began > TAP && event.cancelable && event.preventDefault(),
    { signal, passive: false },
  );
  // A long press asks for a menu.
  button.addEventListener('contextmenu', (event) => is('holding') && event.preventDefault(), {
    signal,
  });
  for (const type of ['keydown', 'keyup'] as const)
    button.addEventListener(
      type,
      (event) => {
        if (event.key !== 'Enter' && event.key !== ' ') return;
        event.preventDefault();
        if (type === 'keyup') letGo(false, event.timeStamp);
        else if (!event.repeat) press(event, true);
      },
      { signal },
    );
  button.addEventListener(
    'click',
    (event) => {
      if (passing) return;
      event.preventDefault();
      event.stopImmediatePropagation();
      // The end of a press that was heard already, or a click without a hand or a key behind it.
      if (event.timeStamp - ended < APART || isOff() || !is('ready', 'again')) return;
      // Enter that stays down in a field of the form clicks again and again.
      if (byHeldKey()) return;
      parts?.write();
      follow(byKey());
      if (isSecond(event.timeStamp)) fillUp();
      else ask(PATIENT, event.timeStamp);
    },
    { signal, capture: true },
  );

  if (is('done')) button.ariaDisabled = null;
  parts?.write();
  show('ready');
  look();
  return () => {
    life.abort();
    held?.abort();
    observer.disconnect();
    clearTimeout(waiting);
    clearTick(button);
    stand();
    if (is('done') && locks) button.ariaDisabled = null;
    for (const name of ['state', 'went', 'instant', 'touch']) delete button.dataset[name];
    parts?.undo();
  };
}
