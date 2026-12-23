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

/**
 * Enhance current and future components under a Document, ShadowRoot or Element, using only
 * the behaviors listed. Every caller owns its own cleanup.
 */
export function enhanceWith(behaviors, root = document) {
  const selector = selectorFor(behaviors);
  const owned = new Map();
  function attach(element) {
    if (owned.has(element)) return;
    const mounts = behaviors.filter(([pattern]) => element.matches(pattern)).map(([, run]) => run);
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
