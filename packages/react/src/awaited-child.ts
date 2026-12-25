import { use, type ReactElement } from 'react';

/**
 * The child of a component that reads its props. A server component can send one before the code of
 * it is there, and React only waits for that when it draws the child.
 */
export function awaitedChild<Child extends ReactElement>(child: Child): Child {
  const { $$typeof: kind, _payload: later } = Object(child) as {
    $$typeof?: symbol | undefined;
    _payload?: Promise<Child> | undefined;
  };
  const waits = kind === Symbol.for('react.lazy') && typeof later?.then === 'function';
  return waits ? use(later) : child;
}
