import { around, openLayers } from '../overlay-state.js';

/**
 * Bind derived views to form reset, React prop updates, a fieldset that is enabled or disabled
 * around the control, and the widget's lifecycle.
 * After a reset, refresh gets true.
 */
export function formScope(root, control, refresh) {
  const controller = new AbortController();
  const options = { signal: controller.signal };
  root.addEventListener(
    'ui:refresh',
    (event) => {
      if (event.target === root) refresh();
    },
    options,
  );
  root.getRootNode().addEventListener(
    'reset',
    (event) => {
      if (event.target !== control.form) return;
      // The values are restored after this event, and a click runs microtasks before that.
      setTimeout(() => {
        if (!controller.signal.aborted && !event.defaultPrevented) refresh(true);
      });
    },
    { ...options, capture: true },
  );
  const observer = new MutationObserver(() => refresh());
  for (let set = control.closest('fieldset'); set; set = set.parentElement?.closest('fieldset'))
    observer.observe(set, { attributeFilter: ['disabled'] });
  controller.signal.addEventListener('abort', () => observer.disconnect());
  return { options, dispose: () => controller.abort() };
}

/**
 * Words that a page can replace, for another language or another tone, with one attribute each on
 * the component or on its control: data-clear-label="Limpar" is `clearLabel` here.
 */
export function wordOf(root, name, fallback) {
  for (const holder of [root, root.querySelector('input, select')])
    if (holder?.dataset[name]) return holder.dataset[name];
  return fallback;
}

/**
 * Mark the date and time fields that hold nothing. Their letters stand in for a value, and look
 * like it.
 */
export function markEmpty(inputs) {
  for (const input of inputs)
    input.toggleAttribute('data-empty', !input.value && !input.validity.badInput);
}

/**
 * Let Escape close a panel in `root` and nothing behind it, until `signal` ends. Focus can be in
 * the panel, or on what is around it: a press on plain text leaves it there, and in Safari so does
 * a press on a button. The document hears the key before a dialog or a popover does.
 */
export function closeOnEscape(root, close, signal) {
  const doc = root.ownerDocument;
  // What is open now, or around the panel, is behind it.
  const behind = [...openLayers(doc), ...around(root)];
  const options = { capture: true, signal };
  let pressed = true;
  doc.addEventListener(
    'pointerdown',
    (event) => (pressed = event.composedPath().includes(root)),
    options,
  );
  doc.addEventListener(
    'keydown',
    (event) => {
      // The second half closes the list of an input method. Safari marks it with the old key code.
      if (event.key !== 'Escape' || event.defaultPrevented) return;
      if (event.isComposing || event.keyCode === 229) return;
      const path = event.composedPath();
      if (!path.includes(root) && !(pressed && around(root).includes(path[0]))) return;
      if (openLayers(doc).some((layer) => !behind.includes(layer))) return;
      event.preventDefault();
      close();
    },
    options,
  );
}

/** A glyph from the shared icon set, for controls that these behaviors create. */
export function glyph(doc, name) {
  const icon = doc.createElement('span');
  icon.dataset.ui = 'icon';
  icon.dataset.icon = name;
  icon.setAttribute('aria-hidden', 'true');
  return icon;
}

/**
 * Let the pointer move the highlight that the arrow keys also move, so only one row has it.
 * Rows that scroll under a resting pointer do not count, and neither does a scrolling finger.
 */
export function followPointer(list, highlight, options) {
  list.addEventListener(
    'pointermove',
    (event) => {
      if (event.pointerType === 'touch' || !(event.movementX || event.movementY)) return;
      const row = event.target.closest('[role="option"]');
      if (row) highlight(Number(row.dataset.index));
    },
    options,
  );
}

/** Whether the first pointer is a finger, which can neither hover nor type into a date. */
export const byFinger = (element) =>
  element.ownerDocument.defaultView.matchMedia('(pointer: coarse)').matches;

/**
 * Keep the browser's popup of a date or time field shut, whichever way it is asked for, and call
 * `open` instead. The icon that also opens it is hidden by the stylesheet.
 */
export function replacePopup(input, listen, open) {
  // Safari opens it for any click in the field. A finger has no other use for the field, and on
  // iOS the press has to be stopped as well, or the focus brings up the wheels.
  listen(input, 'mousedown', (event) => {
    if (byFinger(input)) event.preventDefault();
  });
  listen(input, 'click', (event) => {
    event.preventDefault();
    if (byFinger(input)) open(event);
  });
  listen(input, 'keydown', (event) => {
    const { key, altKey, ctrlKey, metaKey } = event;
    if (altKey ? key !== 'ArrowDown' : key !== 'F4' && (key !== ' ' || ctrlKey || metaKey)) return;
    event.preventDefault();
    open(event);
  });
}

/** Bring the row that the keys reached into view, clear of the fade at the edge of the list. */
export function scrollToRow(list, row) {
  const edge = 24;
  const top = row.offsetTop - edge;
  const bottom = row.offsetTop + row.offsetHeight + edge;
  if (top < list.scrollTop) list.scrollTop = top;
  else if (bottom > list.scrollTop + list.clientHeight) list.scrollTop = bottom - list.clientHeight;
}

export function emitChange(input) {
  input.dispatchEvent(new Event('input', { bubbles: true }));
  input.dispatchEvent(new Event('change', { bubbles: true }));
}

export function updateInput(input, value) {
  if (input.value === value) return;
  // Use the built-in setter so framework change tracking sees this as user input.
  const { set } = Object.getOwnPropertyDescriptor(
    input.ownerDocument.defaultView.HTMLInputElement.prototype,
    'value',
  );
  set.call(input, value);
  emitChange(input);
}

export function enhanceRange(root) {
  const [start, end] = root.querySelectorAll('input');
  const presets = root.querySelector('[data-part="presets"]');
  if (!start || (!end && !presets)) return () => {};
  function validate() {
    if (end) {
      const reversed = end.valueAsNumber < start.valueAsNumber;
      end.setCustomValidity(
        reversed ? wordOf(root, 'errorRange', 'Choose an end on or after the start.') : '',
      );
    }
    for (const button of presets?.querySelectorAll('button[data-preset]') || []) {
      button.setAttribute(
        'aria-pressed',
        String(
          start.value === button.dataset.preset &&
            (!end || end.value === (button.dataset.end ?? '')),
        ),
      );
      button.disabled =
        start.matches(':disabled') ||
        start.readOnly ||
        Boolean(end && (end.matches(':disabled') || end.readOnly));
    }
  }
  const scope = formScope(root, start, validate);
  root.addEventListener('input', validate, scope.options);
  root.addEventListener('change', validate, scope.options);
  presets?.addEventListener(
    'click',
    (event) => {
      const button = event.target.closest('button[data-preset]');
      if (!button || button.disabled) return;
      updateInput(start, button.dataset.preset);
      if (end) updateInput(end, button.dataset.end ?? '');
    },
    scope.options,
  );
  if (presets) presets.dataset.enhanced = '';
  validate();
  return () => {
    if (end) end.setCustomValidity('');
    if (presets) delete presets.dataset.enhanced;
    scope.dispose();
  };
}

/**
 * Whether focus moved to something else on the page. A press on plain text gives it to the nearest
 * focusable parent, such as `<main tabindex="-1">`, and in Safari so does a press on a button or
 * checkbox. That is still a press in here, so it does not count.
 */
export const focusLeft = (root, { relatedTarget: next }) =>
  Boolean(next) && !root.contains(next) && !next.contains(root);
