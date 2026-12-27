import { followInput } from './by-key.js';
import { formScope } from './form-scope.js';
import { onWrite } from './on-write.js';

export const settingsControl = ':scope > :is([type="checkbox"], [type="radio"])';

/**
 * A row says that it is off, which hides the settings that depend on it. The styles can see that by
 * themselves, but in Safari such a rule makes long tables slow.
 */
export function enhanceSettings(row: HTMLElement) {
  const control = row.querySelector<HTMLInputElement>(settingsControl);
  if (!control) return () => {};
  const say = (row: HTMLElement, { checked }: HTMLInputElement) => {
    // Every change on the page comes by here, and only a new state is worth saying.
    if (row.hasAttribute('data-options-off') !== checked) return;
    followInput(row);
    row.toggleAttribute('data-options-off', !checked);
    const options = row.nextElementSibling as HTMLElement | null;
    // They still go with the form, but while they close nothing in them can be reached.
    if (options?.dataset.part === 'options') options.inert = !checked;
  };
  const show = () => say(row, control);
  const { options, dispose } = formScope(row, control, show);
  const root = row.getRootNode() as Document | ShadowRoot;
  root.addEventListener('change', show, options);
  // A radio that a script chooses turns another one off, which hears nothing of it.
  const stop = onWrite(control, 'checked', () => {
    show();
    if (control.type !== 'radio') return;
    for (const other of root.querySelectorAll<HTMLInputElement>(
      '[data-fui="settings-row"] > [type="radio"]',
    ))
      if (other.name === control.name && other.form === control.form)
        say(other.parentElement!, other);
  });
  show();
  return () => {
    dispose();
    stop();
    row.removeAttribute('data-options-off');
    row.removeAttribute('data-instant');
    const options = row.nextElementSibling as HTMLElement | null;
    if (options?.dataset.part === 'options') options.inert = false;
  };
}
