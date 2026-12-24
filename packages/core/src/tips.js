import { focusedIn } from './overlay-state.js';
import { isWarm, noteHidden, noteShowing } from './tip-clock.js';
import { placeHint } from './tooltip.js';

const NAMED = 'button[aria-label], a[href][aria-label]';
const symbols = { Meta: '⌘', Control: '⌃', Alt: '⌥', Shift: '⇧', Enter: '↵', Escape: 'Esc' };

/** The key to print: `data-keys` as it is written, or the one from `aria-keyshortcuts`. */
function keysOf(element) {
  if (element.dataset.keys) return element.dataset.keys;
  const choices = element.getAttribute('aria-keyshortcuts')?.trim().split(/\s+/);
  if (!choices) return '';
  const { platform } = element.ownerDocument.defaultView.navigator;
  const mac = /Mac|iP/.test(platform);
  const wanted = choices.find((keys) => keys.includes('Meta') === mac) ?? choices[0];
  const parts = wanted.split('+').map((key) => (key.length === 1 ? key.toUpperCase() : key));
  return mac
    ? parts.map((key) => symbols[key] ?? key).join('')
    : parts.map((key) => (key === 'Control' ? 'Ctrl' : key)).join('+');
}

/** Beside the theme it takes its colors from, and never between the children of a layout. */
function hostFor(root) {
  const doc = root.ownerDocument;
  const tree = root.getRootNode();
  const themed = root.closest('[data-theme], [data-look], [data-density]');
  if (themed && themed !== doc.documentElement) return themed;
  return tree === doc ? doc.body : tree;
}

/**
 * Show the names of icon buttons to the eye. One element serves all of them, so a button needs
 * nothing but its `aria-label`. It stays out of the accessibility tree, which has the name already.
 *
 * `label` returns other words for an element, or nothing to leave it out. `side` is top, bottom,
 * left or right. Returns the cleanup.
 */
export function attachTips(root, { selector = NAMED, label, side } = {}) {
  const doc = root.ownerDocument;
  const win = doc.defaultView;
  if (!('popover' in win.HTMLElement.prototype)) return () => {};
  const life = new AbortController();
  const { signal } = life;
  let tip;
  let anchor;
  let timer;
  // A press answers what the hint would have said, until the pointer has left the button.
  let pressed;

  const isOpen = () => Boolean(tip?.matches(':popover-open'));
  const wordsOf = (element) =>
    (label ? label(element) : element.getAttribute('aria-label'))?.trim() ?? '';
  const place = () => placeHint(tip, anchor, side ?? root.dataset.tipSide ?? 'top');
  function ownerOf(target) {
    const element = target.closest?.(selector);
    return element && root.contains(element) ? element : undefined;
  }

  function fill(words) {
    const keys = keysOf(anchor);
    tip.textContent = words;
    if (!keys) return;
    const key = doc.createElement('kbd');
    key.textContent = keys;
    tip.append(key);
  }

  function show(element, atOnce) {
    win.clearTimeout(timer);
    const words = wordsOf(element);
    // A menu that is open under the button would be covered.
    if (!words || !element.isConnected || element.getAttribute('aria-expanded') === 'true')
      return hide();
    if (!tip) {
      tip = doc.createElement('div');
      tip.dataset.part = 'tip';
      tip.popover = 'manual';
      tip.setAttribute('aria-hidden', 'true');
    }
    if (!tip.isConnected) hostFor(root).append(tip);
    anchor = element;
    tip.dir = win.getComputedStyle(element).direction;
    fill(words);
    noteShowing(tip, atOnce || isOpen());
    if (!isOpen()) tip.showPopover();
    place();
  }

  function hide() {
    win.clearTimeout(timer);
    anchor = undefined;
    if (!isOpen()) return;
    noteHidden(tip);
    tip.hidePopover();
  }

  function leave() {
    win.clearTimeout(timer);
    pressed = undefined;
    // Long enough to cross the gap to the next button.
    if (isOpen()) timer = win.setTimeout(hide, 120);
  }

  root.addEventListener(
    'pointerover',
    (event) => {
      if (event.pointerType === 'touch') return;
      const element = ownerOf(event.target);
      if (!element) return leave();
      if (element === pressed) return;
      pressed = undefined;
      win.clearTimeout(timer);
      if (element === anchor && isOpen()) return;
      if (isWarm()) show(element);
      else timer = win.setTimeout(show, 400, element);
    },
    { signal },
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
        if (element.matches(':focus-visible')) show(element, true);
      });
    },
    { signal },
  );
  root.addEventListener('focusout', hide, { signal });
  for (const type of ['pointerdown', 'click'])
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
  doc.addEventListener('keydown', (event) => event.key === 'Escape' && hide(), { signal });
  win.addEventListener('blur', hide, { signal });
  return () => {
    life.abort();
    hide();
    tip?.remove();
  };
}

/** Any toolbar can ask for hints with the attribute `data-tips`. */
export const enhanceTips = (root) => attachTips(root);
