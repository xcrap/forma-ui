type Runs = Set<() => void>;
const watched = new WeakMap<Element, Map<string, Runs>>();

/** What a page can call or set to change a date or a time. */
export const dateWrites = ['value', 'valueAsDate', 'valueAsNumber', 'stepUp', 'stepDown'] as const;

/** Tells `runs` when a property of a node is set, or when it is a method, after each call. */
function watch(node: Element, property: string, runs: Runs) {
  // React has put a property of its own on the element by now, which goes on working.
  const { get, set, value } =
    Object.getOwnPropertyDescriptor(node, property) ??
    Object.getOwnPropertyDescriptor(Object.getPrototypeOf(node), property)!;
  const after =
    (write: (...args: unknown[]) => unknown) =>
    (...given: unknown[]) => {
      write.apply(node, given);
      for (const tell of runs) tell();
    };
  Object.defineProperty(node, property, {
    configurable: true,
    enumerable: true,
    ...(value ? { writable: true, value: after(value) } : { get, set: after(set!) }),
  });
}

/**
 * Runs when a script sets one of these properties, such as `value` or `checked`, which sends no
 * event. Returns how to stop.
 */
export function onWrite<T extends Element>(
  node: T,
  properties: (keyof T & string) | readonly (keyof T & string)[],
  run: () => void,
) {
  const known = watched.get(node) ?? new Map<string, Runs>();
  watched.set(node, known);
  const names = [properties].flat();
  for (const name of names) {
    if (!known.has(name)) {
      known.set(name, new Set());
      watch(node, name, known.get(name)!);
    }
    known.get(name)!.add(run);
  }
  return () => names.forEach((name) => known.get(name)!.delete(run));
}
