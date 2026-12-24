import { composing } from './composing.js';

/*
  One protocol for every overlay. Before its own controls open or close it, a component asks with
  `fui:before-open-change`, which a listener refuses with preventDefault(). `fui:open-change` then
  reports what happened, whoever did it. React applies its `open` prop with `fui:set-open`.
  Both events say why with a `reason`, one of OpenReason in events.d.ts. A change that the page
  makes from a script has none.
*/
const stateEvent = (type, detail, cancelable) =>
  new CustomEvent(type, { bubbles: true, cancelable, detail });

const reasons = new WeakMap();
/** Keep the reason for a change that is about to happen, until it is reported. */
export function because(element, open, reason) {
  const kept = { open, reason };
  reasons.set(element, kept);
  // Something else can still stop the change, and the next one has a reason of its own.
  setTimeout(() => reasons.get(element) === kept && reasons.delete(element), 1000);
}

/** `about` is what else the event says, such as the row that a menu is for. */
export function askOpen(element, open, reason, about) {
  const detail = { open, reason, ...about };
  const allowed = element.dispatchEvent(stateEvent('fui:before-open-change', detail, true));
  if (allowed) because(element, open, reason);
  return allowed;
}

// What the pointer went down on, until the click that follows.
let pressed = [];
const notePress = (event) => (pressed = event.type === 'pointerdown' ? event.composedPath() : []);
if (typeof document !== 'undefined')
  for (const type of ['pointerdown', 'pointercancel', 'click'])
    document.addEventListener(type, notePress, true);

/**
 * The browser closes an auto popover for a press outside it, and asks nobody. Call this with its
 * `beforetoggle`, so the change still has a reason.
 */
export function noteOutside(element, { target: panel, newState }) {
  if (newState !== 'closed' || !pressed.length || pressed.includes(panel)) return;
  if (!reasons.has(element)) because(element, false, 'outside');
}

/*
  A menu opened with a key is there at once: the next key is often already on its way. This holds
  for the task of a key press, in which the browser also clicks, opens and closes.
*/
let keyed = false;
let unkeying;
function noteKey() {
  keyed = true;
  clearTimeout(unkeying);
  unkeying = setTimeout(() => (keyed = false));
}
if (typeof document !== 'undefined')
  for (const type of ['keydown', 'keyup']) document.addEventListener(type, noteKey, true);

/** Skip the transition of a surface that is about to open or close, if a key asked for it. */
export const followInput = (surface) => surface.toggleAttribute('data-instant', keyed);

// What is open now, in the order it opened.
const layers = new Set();
/** The open surfaces of a document, the top one last. */
export const openLayers = (doc) =>
  Array.from(layers)
    .filter(
      ({ element, isOpen }) => element.ownerDocument === doc && element.isConnected && isOpen(),
    )
    .map(({ element }) => element);

// Escape only closes a dialog that is modal.
const modal = 'dialog:modal';

/**
 * Whether an Escape is meant for this element, the one that trackOpen() follows: nothing opened
 * after it, nothing is open inside its surface, and the key does not come from a dialog above it.
 */
export function answersEscape(event, element, surface = element) {
  if (event.key !== 'Escape' || event.defaultPrevented) return false;
  // This one closes the list of an input method.
  if (composing(event)) return false;
  const top = openLayers(element.ownerDocument).findLast(
    (layer) => !layer.matches('dialog') || layer.matches(modal),
  );
  if (top && top !== element) return false;
  if (surface.querySelector(':popover-open, ' + modal)) return false;
  const dialog = event.composedPath().find((node) => node.matches?.(modal));
  return !dialog || around(surface).includes(dialog);
}

/** Returns a function that reports a change once and says whether there was one. */
export function trackOpen(element, { isOpen, floats = isOpen, show, hide, signal, about }) {
  const layer = { element, isOpen: floats };
  let known = isOpen();
  if (known) layers.add(layer);
  signal.addEventListener('abort', () => layers.delete(layer));
  element.addEventListener(
    'fui:set-open',
    (event) => {
      const { open, reason } = event.detail;
      if (event.target !== element || open === isOpen()) return;
      because(element, open, reason);
      if (open) show();
      else hide();
    },
    { signal },
  );
  return function report() {
    const open = isOpen();
    if (open === known) return false;
    known = open;
    if (open) layers.add(layer);
    else layers.delete(layer);
    const kept = reasons.get(element);
    reasons.delete(element);
    const reason = kept?.open === open ? kept.reason : undefined;
    element.dispatchEvent(stateEvent('fui:open-change', { open, reason, ...about?.() }, false));
    return true;
  };
}

/** The focused element as the tree around `node` sees it. A document only knows a shadow host. */
export const focusedIn = (node) => node.getRootNode().activeElement;

const focusable =
  'button:not(:disabled), a[href], input:not(:disabled), select:not(:disabled), textarea:not(:disabled), summary, [tabindex]';
// A closing surface keeps its boxes until its exit has finished, and so do the rows inside it.
const closing = '[popover]:not(:popover-open), dialog:not([open])';
// An open dialog can be used even when the panel around it has closed.
const inClosed = (node) => node.closest(closing + ', dialog[open]')?.matches(closing);
const canHold = (node) =>
  node.matches(focusable) && node.getClientRects().length > 0 && !inClosed(node);

/** A node and all that contains it, also outside its shadow root. */
export function around(node) {
  const path = [];
  for (; node; node = node.parentElement ?? node.getRootNode().host) path.push(node);
  return path;
}
/** Nodes with their neighbors, which are out of reach once a node has left the page. */
const withNeighbors = (path) =>
  path.map((node) => [node, node.nextElementSibling, node.previousElementSibling]);

let clicked = [];
let clearing;
/** One for all surfaces: a document takes the same listener only once. */
function noteClick(event) {
  clicked = event.composedPath();
  clearTimeout(clearing);
  clearing = setTimeout(() => (clicked = []), 1000);
}
// From the start, because the first overlay of a page may only be made by the click that opens it.
if (typeof document !== 'undefined') document.addEventListener('click', noteClick, true);

/** Where each open surface came from. Outlives a mount, because StrictMode repeats that. */
const origins = new WeakMap();

/**
 * Finds a place for focus when a surface closes. Browsers go back to the element that had it,
 * which fails when Safari never focused the clicked button, when the opener was an item of a
 * closed menu, or when it has left the page. The nearest control around the opener is next best.
 */
export function createFocusReturn(surface, signal) {
  const doc = surface.ownerDocument;
  const win = doc.defaultView;
  // Kept, because a surface that has been removed no longer knows where it was.
  let tree = surface.getRootNode();
  // What focus went back to, for as long as it stays there.
  let given;
  const active = () => tree.activeElement ?? doc.activeElement;
  const nowhere = () => !active() || active() === doc.body;

  doc.addEventListener('click', noteClick, true);
  signal.addEventListener('abort', recheck);

  function remember() {
    if (origins.has(surface)) return;
    tree = surface.getRootNode();
    const held = active();
    let path = clicked.includes(doc) ? clicked : [];
    // What was clicked says more than something around it that holds focus.
    if (!nowhere() && !surface.contains(held) && !path.includes(held)) path = around(held);
    // The opener and what is around it, and what had focus back then.
    origins.set(surface, { trail: withNeighbors(path), held });
  }

  function nearest(path) {
    for (const [node, next, previous] of path) {
      if (node === doc.body) return;
      // Where a row has gone, the ones beside it are closer than the start of the list.
      for (const place of node.isConnected ? [node] : [next, previous]) {
        const target =
          place?.matches && [place, ...place.querySelectorAll(focusable)].find(canHold);
        if (target) return target;
      }
    }
  }

  const forget = () => origins.delete(surface);
  /** Back to `first`, or to the nearest control around the opener. */
  function restore(first) {
    const path = origins.get(surface)?.trail ?? [];
    forget();
    settle(first && canHold(first) ? first : nearest(path));
  }
  function settle(target) {
    if (!target) return;
    target.focus({ preventScroll: true });
    follow(target);
  }

  /** What has focus can leave the page next, like a button in the row that was just deleted. */
  function follow(target) {
    given = { target, path: withNeighbors(around(target)) };
    target.addEventListener('blur', moved, { signal });
    win.requestAnimationFrame(() => win.setTimeout(recheck));
  }
  // Blur also comes when the window loses focus, or when the element is being removed.
  const moved = () =>
    queueMicrotask(() => {
      if (given?.target.isConnected && active() !== given.target) given = undefined;
      else recheck();
    });
  function recheck() {
    if (!given || given.target.isConnected) return;
    const { path } = given;
    given = undefined;
    if (nowhere()) settle(nearest(path));
  }

  return {
    remember,
    restore,
    forget,
    /** Leaves focus alone when the person or the page has already moved it somewhere else. */
    restoreLost(first) {
      const now = active();
      const { trail, held } = origins.get(surface) ?? {};
      const opener = trail?.[0]?.[0];
      const inside = surface.contains(now);
      if (inside || nowhere() || inClosed(now) || (now === held && now !== opener))
        // A panel that opened on its own, like on hover, took focus from nobody.
        return restore(inside || opener ? first : undefined);
      forget();
      // Without an opener the surface was open before this script, and only the browser knew it.
      if (!opener || now === opener) follow(now);
    },
  };
}
