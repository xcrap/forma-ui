import { bindFlyout, partId } from './flyout.js';
import { formScope, glyph, markEmpty, replacePopup, wordOf } from './shared.js';

/**
 * Give date and time fields a button and a panel of our own. The fields keep their value, their
 * typing and their validation, and lose every way to open the browser's popup.
 * `home` holds the button, on top of the end of its field.
 */
export function bindPicker(root, { inputs, home, name, icon, reference, refresh, focus }) {
  const doc = root.ownerDocument;
  const [first] = inputs;
  const trigger = doc.createElement('button');
  trigger.type = 'button';
  trigger.dataset.part = 'calendar-trigger';
  trigger.setAttribute('aria-haspopup', 'dialog');
  trigger.setAttribute('aria-expanded', 'false');
  trigger.setAttribute('aria-label', name);
  const symbol = glyph(doc, icon);
  symbol.dataset.part = 'calendar-icon';
  trigger.append(symbol);
  const panel = doc.createElement('div');
  panel.id = partId('picker');
  panel.dataset.part = 'date-surface';
  panel.setAttribute('role', 'dialog');
  panel.setAttribute('aria-label', name);
  trigger.setAttribute('aria-controls', panel.id);
  home.append(trigger);
  root.append(panel);
  // Where the keys go back to: the field that asked for the panel, or its button.
  let origin = trigger;
  const flyout = bindFlyout(
    root,
    trigger,
    panel,
    (reason) => {
      if (reason === 'escape' || reason === 'pick') origin.focus({ preventScroll: true });
    },
    { reference, end: true },
  );
  function open(from) {
    if (trigger.disabled) return;
    origin = from;
    refresh?.();
    flyout.open();
    focus();
  }
  function sync() {
    trigger.disabled = first.matches(':disabled') || first.readOnly;
    markEmpty(inputs);
    if (trigger.disabled) flyout.close();
    else if (flyout.isOpen) refresh?.();
  }
  const scope = formScope(root, first, sync);
  const listen = (node, type, handler) => node.addEventListener(type, handler, scope.options);
  listen(trigger, 'click', () => (flyout.isOpen ? flyout.close() : open(trigger)));
  for (const input of inputs) {
    for (const type of ['input', 'change', 'blur']) listen(input, type, sync);
    replacePopup(input, listen, (event) => {
      if (!flyout.isOpen) open(event.type === 'keydown' ? input : trigger);
    });
  }
  sync();
  return {
    panel,
    flyout,
    listen,
    dispose() {
      flyout.close();
      scope.dispose();
      for (const input of inputs) input.removeAttribute('data-empty');
      trigger.remove();
      panel.remove();
    },
  };
}

/** The last row of a panel: what is chosen, and the ways to undo it and to finish. */
export function pickerFooter(root, { onClear, onDone }) {
  const doc = root.ownerDocument;
  const bar = doc.createElement('div');
  bar.dataset.part = 'picker-footer';
  const action = (text, run) => {
    const button = doc.createElement('button');
    button.type = 'button';
    button.textContent = text;
    button.addEventListener('click', run);
    bar.append(button);
    return button;
  };
  const clear = action(wordOf(root, 'clearLabel', 'Clear'), onClear);
  clear.dataset.part = 'clear';
  const done = onDone && action(wordOf(root, 'doneLabel', 'Done'), onDone);
  return { bar, clear, done };
}
