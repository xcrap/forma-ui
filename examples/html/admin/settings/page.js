import { saveSettings, settings } from '../data.js';
import { find, say } from '../admin.js';

const form = find('#settings');
const bar = find('[data-ui="action-bar"]');
/** What is saved is what the form starts from, so Discard is the reset button of the browser. */
function set() {
  for (const control of form.elements) {
    if (!(control.name in settings)) continue;
    const value = settings[control.name];
    if (control.type === 'checkbox') control.checked = control.defaultChecked = value;
    else if (control.tagName === 'SELECT')
      for (const option of control.options)
        option.selected = option.defaultSelected = option.value === value;
    else control.value = control.defaultValue = value;
  }
}
set();
form.addEventListener('submit', (event) => {
  event.preventDefault();
  const next = {};
  for (const control of form.elements)
    if (control.name in settings)
      next[control.name] =
        control.type === 'checkbox'
          ? control.checked
          : control.type === 'number'
            ? Number(control.value)
            : control.value;
  const undo = saveSettings(next);
  set();
  bar.dispatchEvent(new Event('ui:saved'));
  say('Settings saved', {
    undo() {
      undo();
      set();
      bar.dispatchEvent(new Event('ui:saved'));
    },
  });
});
// A field that is wrong can be on a tab that is not open.
form.addEventListener(
  'invalid',
  ({ target }) => {
    const panel = target.closest('[role="tabpanel"]');
    if (panel?.hidden) find('#' + panel.getAttribute('aria-labelledby')).click();
  },
  true,
);
