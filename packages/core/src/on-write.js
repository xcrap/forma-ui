const watched = new WeakMap();

/**
 * Runs when a script sets a property such as `value` or `checked`, which sends no event. Returns how
 * to stop.
 */
export function onWrite(node, property, run) {
  let runs = watched.get(node);
  if (!runs) {
    watched.set(node, (runs = new Set()));
    // React has put a property of its own on the element by now, which goes on working.
    const { get, set } =
      Object.getOwnPropertyDescriptor(node, property) ??
      Object.getOwnPropertyDescriptor(Object.getPrototypeOf(node), property);
    Object.defineProperty(node, property, {
      configurable: true,
      enumerable: true,
      get,
      set(value) {
        set.call(node, value);
        for (const tell of runs) tell();
      },
    });
  }
  runs.add(run);
  return () => runs.delete(run);
}
