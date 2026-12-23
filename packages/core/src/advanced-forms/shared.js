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
      end.setCustomValidity(reversed ? 'Choose an end on or after the start.' : '');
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
