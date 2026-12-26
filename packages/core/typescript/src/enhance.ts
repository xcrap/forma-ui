type Scope = Document | Element | ShadowRoot;
type Lists = Record<string, BehaviorList>;
type Mount = ((element: Element) => (() => void) & { follow?: () => void }) & {
  load?: () => Promise<Lists>;
};
interface Instance {
  users: number;
  behavior: Behavior;
  dispose?: ReturnType<Mount>;
  parts?: (Element | null | undefined)[];
}
interface Selectors {
  selector: string;
  names: Set<string>;
  parts: Set<string>;
  deep: BehaviorList;
  match(element: Element): Behavior[];
}

export type { Behavior, BehaviorList } from '../../src/enhance.js';
import type { Behavior, BehaviorList } from '../../src/enhance.js';
import { isArrival, isLate } from './late.js';
import { retry } from './retry.js';

// Shared by every caller, so overlapping roots and behavior lists mount each behavior once.
const mounted = new WeakMap<Element, Map<Behavior[1], Instance>>();
// The copy of this file that started an element. Another copy, such as the ready-made files beside a
// bundle, has a `mounted` of its own and would start it a second time.
const owners = ((
  globalThis as typeof globalThis & { [key: symbol]: WeakMap<Element, typeof mounted> }
)[Symbol.for('forma-ui.owners')] ??= new WeakMap());
let warned = false;
const selectors = new WeakMap<BehaviorList, Selectors>();

/**
 * One selector for all of the behaviors, the attributes that decide who has which, those that only
 * name a part, and the behaviors that ask for something inside their element.
 */
function selectorFor(behaviors: BehaviorList) {
  let known = selectors.get(behaviors);
  if (!known) {
    const selector = behaviors.map(([pattern]) => pattern).join(',');
    const namesIn = (text: string) =>
      Array.from(text.matchAll(/\[(data-[\w-]+)/g), ([, name]) => name);
    const parts = behaviors.flatMap(([, , all]) => (Array.isArray(all) ? all : []));
    // Only plain component selectors can be ruled out by name. Keep the others
    // (including lists, ancestors and :has) in their original mounting order.
    const kinds = behaviors.map(([pattern]) => /^\[data-fui="([\w-]+)"\]$/.exec(pattern)?.[1]);
    const choices = new Map<string, Behavior[]>();
    const other = behaviors.filter((_, i) => !kinds[i]);
    for (const kind of new Set(kinds)) {
      if (kind)
        choices.set(
          kind,
          behaviors.filter((_, i) => !kinds[i] || kinds[i] === kind),
        );
    }
    known = {
      match(element: Element) {
        // A form field named getAttribute shadows the form's own method.
        const kind = Element.prototype.getAttribute.call(element, 'data-fui');
        return matching(choices.get(kind!) ?? other, element);
      },
      selector,
      names: new Set(namesIn(selector).filter((name) => name !== 'data-part')),
      parts: new Set(namesIn([selector, ...parts].join())),
      deep: behaviors.filter(([pattern]) => pattern.includes(':has(')),
    };
    selectors.set(behaviors, known);
  }
  return known;
}

/*
  A page changes under its components, in three ways that are settled here for all of them:

  - The server replaces a part. A behavior names the parts it holds on to in third place, as
    selectors, each for its first match, or as a function that finds them. When these are other
    elements than before, it mounts again. That can close what was open, so nothing else counts as a
    reason.
  - The server's markup is morphed into the page, as Turbo does when it refreshes. That takes away
    what scripts have added, and with it the mark that every mounted element has. It can also turn
    an element into another component, or give it the part that it was waiting for. Only what is
    around a change is looked at for that.
  - A page is saved and shown again, as Turbo and htmx do when the reader goes back. Its copy also
    has the parts that scripts have added. Those carry a mark, see made(), and leave before
    anything mounts.
*/
const mark = 'data-mounted';
const added = 'data-made';
// On the element and under a shared name, because a copy of the element must not have it and
// another copy of this file must know it.
const alive = Symbol.for('forma-ui.made');

/** Marks a part that a script adds beside the markup of the page. Returns the part. */
export function made<T extends Element>(part: T) {
  part.setAttribute(added, '');
  (part as Element & { [alive]?: boolean })[alive] = true;
  return part;
}

/** Takes away the parts that a script has added to an earlier version of this markup. */
function sweep(node: Scope) {
  for (const part of [node, ...node.querySelectorAll<HTMLElement>(`[${added}]`)])
    if (
      (part as Element).hasAttribute?.(added) &&
      !(part as Element & { [alive]?: boolean })[alive]
    )
      (part as Element).remove();
}

function partsOf(element: Element, [, , parts = []]: Behavior) {
  const found =
    typeof parts === 'function'
      ? Array.from((parts as (node: Element) => Iterable<Element | null | undefined>)(element))
      : parts.map((selector) => element.querySelector<HTMLElement>(selector));
  // One that is late counts as another part when it has come.
  return found.map((part) => (part && isLate(part) ? null : part));
}

// One component that cannot start is reported and stays plain HTML. The others still mount.
function start(instance: Instance, element: Element) {
  try {
    instance.dispose = (instance.behavior[1] as Mount)(element);
  } catch (error) {
    reportError(error);
    instance.dispose = () => {};
  }
  instance.parts = partsOf(element, instance.behavior);
}

/** One that cannot be cleaned up is reported, and the others still are. */
function stop(instance: Instance) {
  try {
    instance.dispose!();
  } catch (error) {
    reportError(error);
  }
}

function claim(element: Element) {
  if (!owners.has(element)) owners.set(element, mounted);
  if (warned || owners.get(element) === mounted) return;
  warned = true;
  console.warn(
    'Forma UI is on this page twice, and both copies start the same components. ' +
      'Load it from one place, the package or the ready-made files.',
    element,
  );
}

function acquire(element: Element, behavior: Behavior) {
  let instances = mounted.get(element);
  if (!instances) mounted.set(element, (instances = new Map()));
  if (!instances.size) claim(element);
  let instance = instances.get(behavior[1]);
  if (!instance) {
    instance = { users: 0, behavior };
    instances.set(behavior[1], instance);
    start(instance, element);
    element.setAttribute(mark, '');
  }
  instance.users++;
  return instance;
}

function release(
  element: Element,
  [, mount]: Behavior,
  instance = mounted.get(element)!.get(mount),
) {
  const instances = mounted.get(element);
  // It has ended already, when the element left the page.
  if (!instance || instances!.get(mount) !== instance) return;
  // Nobody holds on to what has left the page, such as the button that opened a dialog.
  if (--instance.users && element.isConnected) return;
  stop(instance);
  instances!.delete(mount);
  if (instances!.size) return;
  element.removeAttribute(mark);
  if (owners.get(element) === mounted) owners.delete(element);
}

/** Mounts one behavior on one element, shared with everybody else who needs it there. */
export function share(element: Element, behavior: Behavior) {
  const instance = acquire(element, behavior);
  return () => release(element, behavior, instance);
}

/** Starts again what has lost its parts, or everything on an element that has lost its mark. */
function renew(element: Element) {
  const morphed = !element.hasAttribute(mark);
  const lost = Array.from(mounted.get(element)!.values()).filter(({ behavior, parts }) => {
    // What it has loaded is mounted beside it.
    if ((behavior[1] as Mount).load) return false;
    const now = partsOf(element, behavior);
    return morphed || now.length !== parts!.length || now.some((part, at) => part !== parts![at]);
  });
  for (const instance of lost) stop(instance);
  for (const instance of lost) start(instance, element);
  element.setAttribute(mark, '');
}

const matching = (behaviors: BehaviorList, element: Element) =>
  behaviors.filter(([pattern]) => element.matches(pattern));

/**
 * Enhance current and future components under a Document, ShadowRoot or Element, using only
 * the behaviors listed. Every caller owns its own cleanup.
 */
export function enhanceWith(behaviors: BehaviorList, root: Scope = document) {
  const { selector, names, parts, deep, match } = selectorFor(behaviors);
  const owned = new Map<Element, Behavior[]>();
  function attach(element: Element) {
    if (owned.has(element) || isLate(element)) return;
    const wanted = match(element);
    owned.set(element, wanted);
    for (const behavior of wanted) acquire(element, behavior);
  }
  function detach(element: Element) {
    for (const behavior of owned.get(element)!) release(element, behavior);
    owned.delete(element);
  }

  /** Starts again on an element, and keeps only the behaviors that it still asks for. */
  function rematch(element: Element) {
    const before = owned.get(element)!;
    const wanted = match(element);
    const kept = before.filter((behavior) => wanted.includes(behavior));
    for (const behavior of before) if (!kept.includes(behavior)) release(element, behavior);
    if (kept.length) renew(element);
    for (const [, mount] of kept) mounted.get(element)!.get(mount)!.dispose!.follow?.();
    for (const behavior of wanted) if (!kept.includes(behavior)) acquire(element, behavior);
    if (wanted.length) owned.set(element, wanted);
    else owned.delete(element);
  }

  function visit(node: Node) {
    if (!(node as Partial<ParentNode>).querySelectorAll) return;
    sweep(node as Scope);
    if (!root.contains(node)) return;
    if ((node as Element).matches?.(selector)) attach(node as Element);
    (node as Scope).querySelectorAll<HTMLElement>(selector).forEach(attach);
  }

  /** Whether a pattern that asks for something inside has another answer now. */
  const isOther = (element: Element) =>
    deep.some(
      (behavior) =>
        element.matches?.(behavior[0]) !== Boolean(owned.get(element)?.includes(behavior)),
    );

  visit(root);
  const observer = new MutationObserver((changes) => {
    const removed = new Set<Element>();
    const arrivals = changes.filter(isArrival).map(({ target }) => target);
    // What has changed inside, and all that is around it.
    const touched = new Set<Element>();
    // What may be another component now.
    const turned = new Set<Element>();
    for (const {
      type,
      target,
      attributeName,
      addedNodes,
      removedNodes,
    } of changes as (MutationRecord & { target: Element })[]) {
      if (type === 'attributes') {
        if (names.has(attributeName!)) turned.add(target);
        else if (attributeName === mark) {
          if (target.hasAttribute(mark)) continue;
          if (owned.has(target)) turned.add(target);
        }
      }
      // Replacing a text node cannot take a mounted component out of the tree.
      for (const node of removedNodes) {
        if (node.nodeType === Node.ELEMENT_NODE) removed.add(node as Element);
      }
      for (
        let node: Node | null = target;
        node && !touched.has(node as Element);
        node = node.parentNode
      )
        touched.add(node as Element);
      // Some are only one in their parent, such as the picture of an avatar.
      if (attributeName === 'data-fui')
        for (const child of target.children) {
          turned.add(child);
          touched.add(child);
        }
      // One look at a list that has just been filled, and not one at each of its rows.
      if (addedNodes.length > 20 && addedNodes.length * 2 > target.childNodes.length) visit(target);
      else
        for (const node of addedNodes)
          if (node.nodeType === Node.ELEMENT_NODE && root.contains(node)) visit(node);
    }
    arrivals.forEach(visit);
    if (removed.size) {
      // For a small removal only inspect that subtree. After a page replacement
      // the list of mounted components is shorter. Moved elements stay mounted.
      for (const node of removed) {
        if (removed.size >= owned.size) break;
        if (root.contains(node)) continue;
        // A named form control can shadow form.children.
        if (node.localName === 'form') {
          for (const element of owned.keys()) removed.add(element);
          break;
        }
        for (const child of node.children) {
          removed.add(child);
          if (removed.size >= owned.size) break;
        }
      }
      const candidates = removed.size >= owned.size ? owned.keys() : removed;
      for (const element of candidates) {
        if (owned.has(element) && !root.contains(element)) detach(element);
      }
    }
    for (const node of touched)
      if ((node as Partial<Element>).matches && isOther(node)) turned.add(node);
    for (const node of turned)
      if (!owned.has(node) && root.contains(node) && node.matches(selector)) attach(node);
    for (const node of touched) {
      if (!owned.has(node)) continue;
      if (turned.has(node)) rematch(node);
      else renew(node);
      if (arrivals.some((place) => node.contains(place)))
        node.dispatchEvent(new Event('fui:refresh'));
    }
  });
  const attributeFilter = [mark, ...names, ...parts];
  observer.observe(root, { childList: true, subtree: true, attributeFilter });
  return () => {
    observer.disconnect();
    for (const element of owned.keys()) detach(element);
  };
}

// The components whose code is on its way.
const pending = new Set<Promise<boolean>>();
// What asks for the code of those that nobody sees yet, while the page is still loading, and where
// they are.
const held = new Map<() => void, Element>();

/** `whenReady` waits for this too: the start of a component that fetches a part by itself. */
export function starting(promise: Promise<unknown>) {
  const settled: Promise<boolean> = promise.catch(reportError).then(() => pending.delete(settled));
  pending.add(settled);
}

/** Goes on once, when the network is back or somebody uses the component. */
function atNextSign(element: Element, life: AbortSignal, go: () => void) {
  const once = new AbortController();
  const signal = AbortSignal.any([once.signal, life]);
  const again = () => {
    if (signal.aborted) return;
    once.abort();
    go();
  };
  element.ownerDocument.defaultView?.addEventListener('online', again, { signal });
  for (const type of ['pointerdown', 'keydown', 'focusin'] as const)
    element.addEventListener(type, again, { signal });
  return { signal, again };
}

/**
 * Starts a component, or a part of it, with code that is loaded for it. `load` comes from retry().
 * When it fails, it tries again once the network is back or someone uses the component.
 */
export function startWith<T>(
  element: Element,
  load: () => Promise<T>,
  signal: AbortSignal,
  begin: (code: T) => void,
) {
  const ask = () =>
    starting(
      load().then(
        (code) => signal.aborted || begin(code),
        (error) => {
          reportError(error);
          atNextSign(element, signal, ask);
        },
      ),
    );
  ask();
}

/**
 * The closed part of the page that an element is in. A palette is one by itself: its button and its
 * key work without the rest.
 */
const closedPart = (element: Element) =>
  element.closest<HTMLElement>('[hidden], dialog:not([open]), [popover]:not(:popover-open)') ??
  (element.querySelector<HTMLDialogElement>(':scope > dialog:not([open])') && element);

/**
 * A behavior whose code comes with the first element that needs it. `load` imports a file with
 * lists of behaviors. The first picture of a page does not wait for what is closed: its code comes
 * right after the page, or when someone opens or uses it before that.
 */
export function onDemand(selector: string, load: () => Promise<Lists>): Behavior {
  // The code, once it has arrived. The next component of its kind then starts with the others, and
  // not a frame later.
  let here: Lists | undefined;
  // All that wait for it share one request, so they start together as well.
  const coming = retry(load);
  const fetch = () => coming().then((lists) => (here = lists));
  function mount(element: Element) {
    const doc = element.ownerDocument;
    const win = doc.defaultView!;
    const life = new AbortController();
    let wanted: Behavior[] = [];
    function begin(lists: Lists) {
      const before = wanted;
      wanted = matching(Object.values(lists).flat(), element);
      for (const one of before) if (!wanted.includes(one)) release(element, one);
      for (const one of wanted) if (!before.includes(one)) acquire(element, one);
    }
    const request = () => startWith(element, fetch, life.signal, begin);
    /** Waits with it, in a closed part of a page that still loads. */
    function wait() {
      const { signal, again } = atNextSign(element, life.signal, request);
      held.set(again, element);
      win.addEventListener('load', () => win.setTimeout(again, 300), { signal });
      const seen = new win.IntersectionObserver((all) => {
        if (all.some((entry) => entry.isIntersecting)) again();
      });
      seen.observe(element.querySelector<HTMLDialogElement>(':scope > dialog') ?? element);
      signal.addEventListener('abort', () => {
        seen.disconnect();
        held.delete(again);
      });
    }
    if (here) begin(here);
    else if (win && doc.readyState !== 'complete' && closedPart(element)) wait();
    else request();
    const dispose = () => {
      life.abort();
      for (const behavior of wanted) release(element, behavior);
    };
    // The element has another attribute now, which can ask for more of what is loaded.
    dispose.follow = () => here && begin(here);
    return dispose;
  }
  mount.load = fetch;
  return [selector, mount];
}

/** Fetches what the components under a root need to start, and starts nothing. */
export async function prepareWith(
  behaviors: BehaviorList,
  root: Document | DocumentFragment | Element,
) {
  const needed = behaviors.filter(
    ([selector, mount]) =>
      (mount as Mount).load &&
      ((root as Element).matches?.(selector) || root.querySelector<HTMLElement>(selector)),
  );
  await Promise.all(needed.map(([, mount]) => (mount as Mount).load!()));
}

/**
 * Resolves when every component on the page has started, also those whose code comes later. With a
 * root, what is still closed or hidden in it is not waited for.
 */
export async function whenReady(root?: Node) {
  // Let the observer find new elements, even if all of them are hidden.
  await Promise.resolve();
  for (;;) {
    for (const [ask, element] of held) {
      if (root) {
        if (!root.contains(element)) continue;
        // A part may have opened or moved before its intersection observer runs.
        const place = closedPart(element);
        if (place && !place.contains(root)) continue;
      }
      ask();
    }
    if (!pending.size) return;
    await Promise.all(pending);
  }
}
