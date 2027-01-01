import type { FlyoutReason as Reason, ContextAbout, Detail } from './events.js';
import { asAsked, byKey, hearKeys } from './by-key.js';
import { around } from './focus.js';
import { composing } from './composing.js';

type Change = Omit<Detail<'fui:open-change'>, 'reason'> & { reason?: Reason };
interface Layer {
  isOpen: () => boolean;
  floats?: () => boolean;
  show: () => void;
  hide: () => void;
  signal: AbortSignal;
  about?: () => ContextAbout | undefined;
}
type Trail = [Element, Element | null, Element | null, HTMLElement | null, number][];

export { around, focusedIn } from './focus.js';

/*
  One protocol for every overlay. Before its own controls open or close it, a component asks with
  `fui:before-open-change`, which a listener refuses with preventDefault(). `fui:open-change` then
  reports what happened, whoever did it. React applies its `open` prop with `fui:set-open`.
  Both events say why with a `reason`, one of OpenReason in events.d.ts. A change that the page
  makes from a script has none.
*/
const stateEvent = (type: string, detail: Change, cancelable: boolean) =>
  new CustomEvent(type, { bubbles: true, cancelable, detail });

const reasons = new WeakMap<Element, Change>();
/** Keep the reason for a change that is about to happen, until it is reported. */
export function because(element: Element, open: boolean, reason?: Reason) {
  const kept = { open, reason };
  reasons.set(element, kept);
  // Something else can still stop the change, and the next one has a reason of its own.
  setTimeout(() => reasons.get(element) === kept && reasons.delete(element), 1000);
}

// A page that decides by itself, as with `open` in React, answers a task after the key that asked.
const keyed = new WeakMap<Element, Change>();

/** `about` is what else the event says, such as the row that a menu is for. */
export function askOpen(element: Element, open: boolean, reason?: Reason, about?: ContextAbout) {
  const detail = { open, reason, ...about };
  const allowed = element.dispatchEvent(stateEvent('fui:before-open-change', detail, true));
  if (allowed) because(element, open, reason);
  else if (byKey()) {
    // An older request can expire while the page is answering a newer one.
    keyed.set(element, detail);
    setTimeout(() => keyed.get(element) === detail && keyed.delete(element), 1000);
  }
  return allowed;
}

// What the pointer went down on, until the click that follows.
let pressed: EventTarget[] = [];
const notePress = (event: Event) =>
  (pressed = event.type === 'pointerdown' ? event.composedPath() : []);

/**
 * The browser closes an auto popover for a press outside it, and asks nobody. Call this with its
 * `beforetoggle`, so the change still has a reason.
 */
export function noteOutside(element: Element, { target: panel, newState }: ToggleEvent) {
  if (newState !== 'closed' || !pressed.length || pressed.includes(panel!)) return;
  if (!reasons.has(element)) because(element, false, 'outside');
}

// What is open now, in the order it opened.
const layers = new Set<{ element: HTMLElement; isOpen: () => boolean }>();
/** The open surfaces of a document, the top one last. */
export const openLayers = (doc: Document) =>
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
export function answersEscape(event: KeyboardEvent, element: Element, surface: Element = element) {
  if (event.key !== 'Escape' || event.defaultPrevented) return false;
  // This one closes the list of an input method.
  if (composing(event)) return false;
  const top = openLayers(element.ownerDocument).findLast(
    (layer) => !layer.matches('dialog') || layer.matches(modal),
  );
  if (top && top !== element) return false;
  if (surface.querySelector<HTMLElement>(':popover-open, ' + modal)) return false;
  const dialog = event.composedPath().find((node) => (node as Element).matches?.(modal));
  return !dialog || around(surface).includes(dialog as Element);
}

/**
 * Says whether a key is meant for a part that is open, until `signal` ends. Focus can be in it, or
 * on what is around it: a press on plain text leaves it there, and in Safari so does a press on a
 * button.
 */
export function followKeys(part: Element, signal: AbortSignal) {
  // It has opened by a press on it, or by a key.
  let pressed = true;
  part.ownerDocument.addEventListener(
    'pointerdown',
    (event) => (pressed = event.composedPath().includes(part)),
    { capture: true, signal },
  );
  return (event: Event) => {
    const path = event.composedPath();
    return path.includes(part) || (pressed && around(part).includes(path[0] as Element));
  };
}

/** Returns a function that reports a change once and says whether there was one. */
export function trackOpen(
  element: HTMLElement,
  { isOpen, floats = isOpen, show, hide, signal, about }: Layer,
) {
  // One in a frame hears nothing of the page around it.
  attend(element.ownerDocument);
  const layer = { element, isOpen: floats };
  let known = isOpen();
  if (known) layers.add(layer);
  signal.addEventListener('abort', () => layers.delete(layer));
  element.addEventListener(
    'fui:set-open',
    (event) => {
      const { open, reason } = (event as CustomEvent<Change>).detail;
      if (event.target !== element) return;
      const wasKey = keyed.delete(element);
      if (open === isOpen()) return;
      because(element, open, reason);
      asAsked(wasKey, open ? show : hide);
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

const focusable =
  'button:not(:disabled), a[href], input:not(:disabled), select:not(:disabled), textarea:not(:disabled), summary, [tabindex], [contenteditable]:not([contenteditable="false"])';
// A closing surface keeps its boxes until its exit has finished, and so do the rows inside it. The
// bar for chosen rows fades out as well.
const closing =
  '[popover]:not(:popover-open), dialog:not([open]), [data-part="selection"][data-empty]';
// An open dialog can be used even when the panel around it has closed, and so can the button of a
// live activity, which stands in what it opens.
const inClosed = (node: Element) =>
  node.closest(closing + ', dialog[open], [data-part="activity"] > button')?.matches(closing);
const canHold = (node: Element) =>
  node.matches(focusable) && node.getClientRects().length > 0 && !inClosed(node);

/** Keep Tab at the ends of a modal panel from moving to the browser's own controls. */
export function wrapTab(panel: HTMLDialogElement, event: KeyboardEvent) {
  if (event.defaultPrevented || event.key !== 'Tab' || event.ctrlKey || event.metaKey) return;
  const active = event.target as Element;
  if (active.closest('dialog') !== panel) return;
  // A radio group has one Tab stop, even before anyone has made a selection.
  const stops = Array.from(panel.querySelectorAll<HTMLElement>(focusable)).filter(
    (node) =>
      node.tabIndex >= 0 &&
      canHold(node) &&
      !node.matches(':disabled, [inert] *') &&
      node.checkVisibility({ visibilityProperty: true }) &&
      (!node.matches('input[type="radio"][name]:not(:checked, [name=""])') ||
        node === active ||
        !((node as HTMLInputElement).form ?? panel).querySelector(
          `input[type="radio"][name="${CSS.escape((node as HTMLInputElement).name)}"]:is(:checked, :focus)`,
        )),
  );
  const first = stops[0] ?? panel;
  const last = stops.at(-1) ?? panel;
  if (active === panel || active === (event.shiftKey ? first : last)) {
    event.preventDefault();
    (event.shiftKey ? last : first).focus();
  }
}

/** Where the Tab key goes first in a part of the page, or next after a control in it. */
export const firstControl = (part: ParentNode, after?: Element | null) =>
  Array.from(part.querySelectorAll<HTMLElement>(focusable)).find(
    (node) =>
      node.tabIndex >= 0 &&
      canHold(node) &&
      (!after || after.compareDocumentPosition(node) & Node.DOCUMENT_POSITION_FOLLOWING),
  );

/** Nodes with their neighbors and place, which are out of reach once a node has left the page. */
const withNeighbors = (path: EventTarget[]): Trail =>
  // The composed path also contains shadow roots, the document and its window. When a
  // whole body has been replaced, the search can reach all the way to those last entries.
  path
    .filter((node): node is Element => (node as Node).nodeType === Node.ELEMENT_NODE)
    .map((node) => {
      const { nextElementSibling: next, previousElementSibling: previous, parentElement } = node;
      const at = parentElement ? Array.prototype.indexOf.call(parentElement.children, node) : 0;
      return [node, next, previous, parentElement, at];
    });

const nameOf = (node: Element) => node.getAttribute('aria-label') ?? node.textContent.trim();
/** What the page has drawn anew in place of a node: it says the same of itself, and alone does so. */
function drawnAnew(node: Element, tree: ParentNode) {
  if (node.isConnected || !node.matches) return;
  const alike = (rest = '') =>
    Array.from(tree.querySelectorAll<HTMLElement>(node.localName + rest));
  for (const key of ['id', 'data-id', 'data-value', 'value', 'href']) {
    const value = node.getAttribute(key);
    if (!value || value === '#') continue;
    const [same, another] = alike(`[${key}="${CSS.escape(value)}"]`);
    if (same && !another) return same;
  }
  const name = node.matches(focusable) && nameOf(node);
  const [same, another] = name ? alike().filter((other) => nameOf(other) === name) : [];
  return another ? undefined : same;
}

let clicked: EventTarget[] = [];
let clearing: number;
function noteClick(event: Event) {
  clicked = event.composedPath();
  clearTimeout(clearing);
  clearing = setTimeout(() => (clicked = []), 1000);
}
/** What people do in a document. It takes the same listener only once. */
function attend(doc: Document) {
  for (const type of ['pointerdown', 'pointercancel', 'click'] as const)
    doc.addEventListener(type, notePress, true);
  hearKeys(doc);
  doc.addEventListener('click', noteClick, true);
}
// From the start, because the first overlay of a page may only be made by the click that opens it.
if (typeof document !== 'undefined') attend(document);

const standIns = new WeakMap<Element, () => HTMLElement | null | undefined>();
/** What takes the focus in place of a part that goes without leaving the page. */
export const standIn = (part: Element, find: () => HTMLElement | null | undefined) =>
  standIns.set(part, find);

/** Where each open surface came from. Outlives a mount, because StrictMode repeats that. */
const origins = new WeakMap<HTMLElement, { held: Element | null; trail: Trail }>();

/**
 * Finds a place for focus when a surface closes. Browsers go back to the element that had it,
 * which fails when Safari never focused the clicked button, when the opener was an item of a
 * closed menu, or when it has left the page. The nearest control around the opener is next best.
 */
export function createFocusReturn(surface: HTMLElement, signal: AbortSignal) {
  const doc = surface.ownerDocument;
  const win = doc.defaultView!;
  // Kept, because a surface that has been removed no longer knows where it was.
  let tree = surface.getRootNode() as Document | ShadowRoot;
  // What focus went back to, for as long as it stays there.
  let given: { target: Element; path: Trail } | undefined;
  const active = () => tree.activeElement ?? doc.activeElement;
  const nowhere = () => !active() || active() === doc.body;

  signal.addEventListener('abort', recheck);

  /** A message is there before it gets the focus, so it says itself where that came `from`. */
  function remember(from?: Element | null) {
    if (origins.has(surface) && !from) return;
    tree = surface.getRootNode() as Document | ShadowRoot;
    const held = from ?? active();
    let path = clicked.includes(doc) && !from ? clicked : [];
    // What was clicked says more than something around it that holds focus.
    if (!nowhere() && !surface.contains(held) && !path.includes(held!)) path = around(held);
    // The opener and what is around it, and what had focus back then.
    origins.set(surface, { trail: withNeighbors(path), held });
  }

  function nearest(path: Trail) {
    for (const [node, next, previous, parent, at] of path) {
      if (node === doc.body) return;
      const other = inClosed(node) && standIns.get(node)?.();
      if (other && canHold(other)) return other;
      // Where a row has gone, the ones beside it are closer than the start of the list. A list that
      // was drawn anew has the same row again, or another one in its place.
      const same = parent?.isConnected ? (parent.children[at] ?? parent.lastElementChild) : null;
      const near = [drawnAnew(node, tree), next, previous, same];
      for (const place of node.isConnected ? [node] : near) {
        const target =
          place?.matches &&
          [place, ...place.querySelectorAll<HTMLElement>(focusable)].find(canHold);
        if (target) return target;
      }
    }
  }

  const forget = () => origins.delete(surface);
  /** Back to `first`, or to the nearest control around the opener. */
  function restore(first?: HTMLElement | null) {
    const path = origins.get(surface)?.trail ?? [];
    forget();
    settle(first && canHold(first) ? first : nearest(path));
  }
  function settle(target?: Element | null) {
    if (!target) return;
    (target as HTMLElement).focus({ preventScroll: true });
    follow(target);
  }

  /** What has focus can leave the page next, like a button in the row that was just deleted. */
  function follow(target: Element) {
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
    restoreLost(first?: HTMLElement | null) {
      const now = active();
      const { trail, held } = origins.get(surface) ?? {};
      // A dialog that was opened from this one, and closes after it, goes back to the same place.
      const home = trail && (nearest(trail) as HTMLElement | undefined);
      if (home) standIn(surface, () => home);
      const opener = trail?.[0]?.[0];
      const inside = surface.contains(now);
      if (inside || nowhere() || inClosed(now!) || (now === held && now !== opener))
        // A panel that opened on its own, like on hover, took focus from nobody.
        return restore(inside || opener ? first : undefined);
      forget();
      // Without an opener the surface was open before this script, and only the browser knew it.
      if (!opener || now === opener) follow(now!);
    },
  };
}
