import { atRest } from './at-rest.js';
import { made } from './enhance.js';
import { focusedIn } from './focus.js';
import { followPlace } from './overlay-origin.js';
import { hideOnEscape, isWarm, noteHidden, noteShowing } from './tip-clock.js';
import { placeHint } from './tooltip.js';

interface TipOptions {
  selector?: string;
  label?: (element: HTMLElement) => string | undefined | null;
  count?: (element: HTMLElement) => string | number | undefined;
  side?: string;
  outside?: boolean;
}

const NAMED = 'button[aria-label], a[href][aria-label]';
const symbols: Record<string, string> = {
  Meta: '⌘',
  Control: '⌃',
  Alt: '⌥',
  Shift: '⇧',
  Enter: '↵',
  Escape: 'Esc',
};

/** The key to print: `data-keys` as it is written, or the one from `aria-keyshortcuts`. */
export function keysOf(element: HTMLElement) {
  if (element.dataset.keys) return element.dataset.keys;
  const choices = element.getAttribute('aria-keyshortcuts')?.trim().split(/\s+/);
  if (!choices) return '';
  const { platform } = element.ownerDocument.defaultView!.navigator;
  const mac = /Mac|iP/.test(platform);
  const wanted = choices.find((keys) => keys.includes('Meta') === mac) ?? choices[0];
  const parts = wanted.split('+').map((key) => (key.length === 1 ? key.toUpperCase() : key));
  return mac
    ? parts.map((key) => symbols[key] ?? key).join('')
    : parts.map((key) => (key === 'Control' ? 'Ctrl' : key)).join('+');
}

/**
 * Beside the theme it takes its colors from, and never between the children of a layout. What is
 * outside an open dialog cannot be reached with the pointer, so there it stays inside.
 */
export function hostFor(root: HTMLElement) {
  const doc = root.ownerDocument;
  const tree = root.getRootNode() as Document | ShadowRoot;
  const themed = root.closest<HTMLElement>(
    '[data-theme], [data-look], [data-density], dialog:modal',
  );
  if (themed && themed !== doc.documentElement) return themed;
  return tree === doc ? doc.body : tree;
}

/**
 * Show the names of icon buttons to the eye. One element serves all of them, so a button needs
 * nothing but its `aria-label`. It stays out of the accessibility tree, which has the name already.
 *
 * `label` returns other words for an element, or nothing to leave it out, and `count` a number to
 * print in place of the keys. `side` is top, bottom, left or right. With `outside` the hint stands
 * beside the whole root instead, where the pointer can go on to it. Returns the cleanup.
 */
export function attachTips(
  root: HTMLElement,
  { selector = NAMED, label, count, side, outside }: TipOptions = {},
) {
  const doc = root.ownerDocument;
  const win = doc.defaultView!;
  const life = new AbortController();
  const { signal } = life;
  let tip: HTMLDivElement | undefined;
  let anchor: HTMLElement | undefined;
  let timer: number | undefined;
  // A press answers what the hint would have said, until the pointer has left the button.
  let pressed: HTMLElement | null | undefined;
  // Keyboard focus can scroll the page under a pointer that rests. The words then stay with the
  // focus until the pointer really moves.
  let keyed = false;

  const isOpen = () => Boolean(tip?.matches(':popover-open'));
  const wordsOf = (element: HTMLElement) =>
    (label ? label(element) : element.getAttribute('aria-label'))?.trim() ?? '';
  function place() {
    if (!outside) return placeHint(tip!, anchor!, side ?? root.dataset.tipSide ?? 'top');
    const [row, edge] = [anchor!, root].map((element) => element.getBoundingClientRect());
    const left = (tip!.dir === 'rtl') !== (root.parentElement?.dataset.placement === 'end');
    const gap = 6 + (left ? row.left - edge.left : edge.right - row.right);
    placeHint(tip!, anchor!, left ? 'left' : 'right', { gap });
  }
  const follow = followPlace(root, place);
  function ownerOf(target: EventTarget | null) {
    const element = (target as HTMLElement).closest?.<HTMLElement>(selector);
    return element && root.contains(element) ? element : undefined;
  }

  function fill(words: string) {
    const more = count ? count(anchor!) : keysOf(anchor!);
    tip!.textContent = words;
    if (!more) return;
    const note = doc.createElement(count ? 'small' : 'kbd');
    note.textContent = String(more);
    tip!.append(note);
  }

  function show(element: HTMLElement, atOnce?: boolean) {
    win.clearTimeout(timer);
    const words = wordsOf(element);
    // A menu that is open under the button would be covered. A sidebar stands beside it.
    const covers =
      element.getAttribute('aria-expanded') === 'true' &&
      !element.hasAttribute('data-sidebar-toggle');
    if (!words || !element.isConnected || covers) return hide();
    if (!tip) {
      tip = made(doc.createElement('div'));
      tip.dataset.part = outside ? 'rail-tip' : 'tip';
      tip.popover = 'manual';
      tip.setAttribute('aria-hidden', 'true');
      // Whoever reads the words with a large pointer or a magnifier can go on to them.
      tip.addEventListener('pointerenter', () => win.clearTimeout(timer));
      tip.addEventListener('pointerleave', leave);
      hideOnEscape(tip, hide, signal);
    }
    if (!tip.isConnected) (outside ? root.parentElement! : hostFor(root)).append(tip);
    anchor = element;
    tip.dir = win.getComputedStyle(element).direction;
    fill(words);
    noteShowing(tip, atOnce || isOpen());
    if (!isOpen()) tip.showPopover();
    place();
    follow(tip, anchor);
  }

  function hide() {
    win.clearTimeout(timer);
    anchor = undefined;
    keyed = false;
    follow();
    if (!isOpen()) return;
    noteHidden(tip!);
    tip!.hidePopover();
  }

  function enter(event: PointerEvent) {
    if (keyed || event.pointerType === 'touch') return;
    const element = ownerOf(event.target);
    if (!element) return leave();
    if (element === pressed) return;
    pressed = undefined;
    win.clearTimeout(timer);
    if (element === anchor && isOpen()) return;
    if (isWarm()) show(element);
    else timer = win.setTimeout(show, 400, element);
  }

  function leave() {
    if (keyed) return;
    win.clearTimeout(timer);
    pressed = undefined;
    // Long enough to cross the gap to the next button, or to the hint itself.
    if (isOpen()) timer = win.setTimeout(hide, 160);
  }

  root.addEventListener('pointerover', enter, { signal });
  root.addEventListener(
    'pointermove',
    (event) => {
      if (!keyed || atRest(event)) return;
      keyed = false;
      enter(event);
    },
    { signal, passive: true },
  );
  root.addEventListener('pointerleave', leave, { signal });
  root.addEventListener(
    'focusin',
    (event) => {
      const element = ownerOf(event.target);
      // A panel that opens can focus the button before it is open itself, and no other popover may
      // open until then. It may also hand the focus on, and then there is nothing to say.
      win.queueMicrotask(() => {
        if (signal.aborted || !element || focusedIn(root) !== element) return;
        if (!element.matches(':focus-visible')) return;
        show(element, true);
        keyed = isOpen();
      });
    },
    { signal },
  );
  root.addEventListener('focusout', hide, { signal });
  for (const type of ['pointerdown', 'click'] as const)
    root.addEventListener(
      type,
      (event) => {
        pressed = ownerOf(event.target);
        hide();
      },
      { signal, capture: true },
    );
  doc.addEventListener(
    'scroll',
    () => {
      if (!isOpen()) return;
      // Moving focus can scroll the page. The hint stays with the button that has it.
      if (anchor === focusedIn(root)) place();
      else hide();
    },
    { signal, capture: true, passive: true },
  );
  doc.addEventListener(
    'keydown',
    (event) => event.key === 'Escape' && !isOpen() && win.clearTimeout(timer),
    { signal },
  );
  win.addEventListener('blur', hide, { signal });
  return () => {
    life.abort();
    hide();
    tip?.remove();
  };
}

/** Any toolbar can ask for hints with the attribute `data-tips`. */
export const enhanceTips = (root: HTMLElement) => attachTips(root);
