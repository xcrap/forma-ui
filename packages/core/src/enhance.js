// Shared by every caller, so overlapping roots and behavior lists mount each behavior once.
const mounted = new WeakMap();
const selectors = new WeakMap();

function selectorFor(behaviors) {
  let selector = selectors.get(behaviors);
  if (!selector) {
    selector = behaviors.map(([pattern]) => pattern).join(',');
    selectors.set(behaviors, selector);
  }
  return selector;
}

// One component that cannot start is reported and stays plain HTML. The others still mount.
function start(mount, element) {
  try {
    return mount(element);
  } catch (error) {
    reportError(error);
    return () => {};
  }
}

function acquire(element, mount) {
  let instances = mounted.get(element);
  if (!instances) mounted.set(element, (instances = new Map()));
  let instance = instances.get(mount);
  if (!instance) {
    instance = { users: 0, dispose: start(mount, element) };
    instances.set(mount, instance);
  }
  instance.users++;
}

function release(element, mount) {
  const instances = mounted.get(element);
  const instance = instances.get(mount);
  if (--instance.users === 0) {
    instance.dispose();
    instances.delete(mount);
  }
}

const mountsFor = (behaviors, element) =>
  behaviors.filter(([pattern]) => element.matches(pattern)).map(([, mount]) => mount);

/**
 * Enhance current and future components under a Document, ShadowRoot or Element, using only
 * the behaviors listed. Every caller owns its own cleanup.
 */
export function enhanceWith(behaviors, root = document) {
  const selector = selectorFor(behaviors);
  const owned = new Map();
  function attach(element) {
    if (owned.has(element)) return;
    const mounts = mountsFor(behaviors, element);
    owned.set(element, mounts);
    for (const mount of mounts) acquire(element, mount);
  }
  function detach(element) {
    for (const mount of owned.get(element)) release(element, mount);
    owned.delete(element);
  }

  function visit(node) {
    if (node.matches?.(selector)) attach(node);
    node.querySelectorAll?.(selector).forEach(attach);
  }

  visit(root);
  const observer = new MutationObserver((changes) => {
    let removed = false;
    for (const change of changes) {
      removed ||= change.removedNodes.length > 0;
      for (const node of change.addedNodes) {
        if (root.contains(node)) visit(node);
      }
    }
    if (removed) {
      for (const element of owned.keys()) if (!root.contains(element)) detach(element);
    }
  });
  observer.observe(root, { childList: true, subtree: true });
  return () => {
    observer.disconnect();
    for (const element of owned.keys()) detach(element);
  };
}

// The components whose code is on its way.
const pending = new Set();

/** `whenReady` waits for this too: the start of a component that fetches a part by itself. */
export function starting(promise) {
  const settled = promise.catch(reportError).then(() => pending.delete(settled));
  pending.add(settled);
}

/**
 * A behavior whose code comes with the first element that needs it. `load` imports a file with
 * lists of behaviors.
 */
export function onDemand(selector, load) {
  // The code, once it has arrived. The next component of its kind then starts with the others, and
  // not a frame later.
  let here;
  const fetch = () => load().then((lists) => (here = lists));
  function mount(element) {
    let mounts = [];
    let gone = false;
    function start(lists) {
      if (gone) return;
      mounts = mountsFor(Object.values(lists).flat(), element);
      for (const run of mounts) acquire(element, run);
    }
    if (here) start(here);
    else starting(fetch().then(start));
    return () => {
      gone = true;
      for (const run of mounts) release(element, run);
    };
  }
  mount.load = fetch;
  return [selector, mount];
}

/** Fetches what the components under a root need to start, and starts nothing. */
export async function prepareWith(behaviors, root) {
  const needed = behaviors.filter(
    ([selector, { load }]) => load && (root.matches?.(selector) || root.querySelector(selector)),
  );
  await Promise.all(needed.map(([, { load }]) => load()));
}

/** Resolves when every component on the page has started, also those whose code comes later. */
export async function whenReady() {
  // What was added a moment ago is only found once this task is over.
  do await Promise.all(pending);
  while (pending.size);
}
