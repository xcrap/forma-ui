import { formScope } from './form-scope.js';
import { isLate } from './late.js';

const group = '[data-fui="checkbox-group"]';

/**
 * What the box that stands for all of them shows: on, off or mixed. One that is disabled has nothing
 * to say, and `some` tells when it is mixed all the same.
 */
export function showAll(all, boxes, some) {
  const own = boxes.filter((box) => !box.disabled);
  const free = own.filter((box) => !box.matches(':disabled'));
  // A form that is off as a whole, such as while it is sent, goes on showing what it has.
  const open = free.length ? free : own;
  all.checked = open.length > 0 && open.every((box) => box.checked);
  all.indeterminate = !all.checked && (some ?? open.some((box) => box.checked));
  // The group observes disabled changes, including this one. Only write a change.
  all.toggleAttribute('disabled', !open.length);
}

const watched = new WeakMap();
/** A script that sets `checked` sends no event, so the property says it. */
function watch(box, run) {
  let runs = watched.get(box);
  if (!runs) {
    watched.set(box, (runs = new Set()));
    // React has put a property of its own on the element by now, which goes on working.
    const { get, set } =
      Object.getOwnPropertyDescriptor(box, 'checked') ??
      Object.getOwnPropertyDescriptor(Object.getPrototypeOf(box), 'checked');
    Object.defineProperty(box, 'checked', {
      configurable: true,
      enumerable: true,
      get,
      set(value) {
        set.call(box, value);
        for (const tell of runs) tell();
      },
    });
  }
  runs.add(run);
}

/**
 * A box with `data-select-all` turns the others of its group on and off, and shows by itself whether
 * all, some or none of them are on. They stay the state, so a form sends them and not this one.
 */
export function enhanceSelectAll(root) {
  // A group in this one can have a box for its own.
  const all = Array.from(root.querySelectorAll('[data-select-all]')).find(
    (box) => box.closest(group) === root,
  );
  if (!all || isLate(all)) return () => {};
  const boxes = () =>
    Array.from(root.querySelectorAll('input[type="checkbox"]:not([data-select-all])'));
  const { options, dispose } = formScope(root, all, sync);
  let pressing = false;
  let waiting = false;
  function sync() {
    const now = boxes();
    for (const box of now) if (!isLate(box)) watch(box, later);
    showAll(all, now);
  }
  function later() {
    if (waiting || pressing) return;
    waiting = true;
    queueMicrotask(() => {
      waiting = false;
      if (!options.signal.aborted) sync();
    });
  }
  root.addEventListener(
    'change',
    ({ target }) => {
      if (pressing) return;
      // Where React has the values, it turns the boxes on and off itself.
      if (target === all && !('controlled' in all.dataset)) {
        const { checked } = all;
        pressing = true;
        // As if a person did it, so everyone who listens to one of them hears of it.
        for (const box of boxes()) if (box.checked !== checked) box.click();
        pressing = false;
      }
      sync();
    },
    options,
  );
  // Boxes that come and go, or that are switched off and on.
  const observer = new MutationObserver(later);
  observer.observe(root, {
    childList: true,
    subtree: true,
    attributes: true,
    attributeFilter: ['disabled'],
  });
  sync();
  return () => {
    dispose();
    observer.disconnect();
    for (const box of boxes()) watched.get(box)?.delete(later);
  };
}
