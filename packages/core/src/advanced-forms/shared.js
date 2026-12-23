/** Bind derived views to form reset, React prop updates and the widget's lifecycle. */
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
      queueMicrotask(() => {
        if (!controller.signal.aborted && !event.defaultPrevented) refresh();
      });
    },
    { ...options, capture: true },
  );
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
