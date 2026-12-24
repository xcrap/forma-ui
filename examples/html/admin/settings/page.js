import { saveSettings, settings } from '../data.js';
import { countMenu, find, say, title } from '../admin.js';

const form = find('#settings');
const bar = find('[data-fui="action-bar"]');
/** What is saved is what the form starts from, so Discard is the reset button of the browser. */
function set() {
  for (const control of form.elements) {
    if (!(control.name in settings)) continue;
    const value = settings[control.name];
    if (control.type === 'checkbox') control.checked = control.defaultChecked = value;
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
  /** The name of the shop and the figures in the menu follow as well. */
  const show = () => {
    set();
    title();
    countMenu();
    bar.dispatchEvent(new Event('fui:saved'));
  };
  show();
  say('Settings saved', {
    undo() {
      undo();
      show();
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
