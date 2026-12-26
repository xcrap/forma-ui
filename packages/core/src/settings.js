import { formScope } from './form-scope.js';
import { onWrite } from './on-write.js';

export const settingsControl = ':scope > :is([type="checkbox"], [type="radio"])';

/**
 * A row says that it is off, which hides the settings that depend on it. The styles can see that by
 * themselves, but in Safari such a rule makes long tables slow.
 */
export function enhanceSettings(row) {
  const control = row.querySelector(settingsControl);
  if (!control) return () => {};
  const say = (row, { checked }) => row.toggleAttribute('data-options-off', !checked);
  const show = () => say(row, control);
  const { options, dispose } = formScope(row, control, show);
  const root = row.getRootNode();
  root.addEventListener('change', show, options);
  // A radio that a script chooses turns another one off, which hears nothing of it.
  const stop = onWrite(control, 'checked', () => {
    show();
    if (control.type !== 'radio') return;
    for (const other of root.querySelectorAll('[data-fui="settings-row"] > [type="radio"]'))
      if (other.name === control.name && other.form === control.form)
        say(other.parentElement, other);
  });
  show();
  return () => {
    dispose();
    stop();
    row.removeAttribute('data-options-off');
  };
}
