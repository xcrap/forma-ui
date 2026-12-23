import { enhanceCalendar } from './calendar.js';
import { bindFlyout, partId } from './flyout.js';
import { formScope, glyph } from './shared.js';

export function enhanceDatePicker(root) {
  const inputs = root.querySelectorAll('input[type="date"]');
  const start = inputs[0];
  if (!start) return () => {};
  const doc = root.ownerDocument;
  const trigger = doc.createElement('button');
  trigger.type = 'button';
  trigger.dataset.part = 'calendar-trigger';
  trigger.setAttribute('aria-haspopup', 'dialog');
  const name = inputs.length > 1 ? 'Choose date range' : 'Choose date';
  trigger.setAttribute('aria-label', name);
  trigger.title = name;
  const icon = glyph(doc, 'calendar');
  icon.dataset.part = 'calendar-icon';
  trigger.append(icon);
  const panel = doc.createElement('div');
  panel.id = partId('date-picker');
  panel.dataset.part = 'date-surface';
  panel.setAttribute('role', 'dialog');
  panel.setAttribute('aria-label', name);
  trigger.setAttribute('aria-expanded', 'false');
  trigger.setAttribute('aria-controls', panel.id);
  const month = doc.createElement('div');
  month.dataset.part = 'month';
  panel.append(month);
  // One calendar serves every field, so its trigger sits at the end of the last one.
  const last = inputs[inputs.length - 1];
  const fields = root.querySelector('[data-part="fields"]');
  const field = last.parentElement;
  (field.parentElement === fields ? field : root).append(trigger);
  root.append(panel);
  const flyout = bindFlyout(
    root,
    trigger,
    panel,
    (reason) => {
      if (reason === 'escape' || reason === 'pick') trigger.focus({ preventScroll: true });
    },
    { reference: fields ?? trigger },
  );
  const stop = enhanceCalendar(root, {
    onPick({ complete }) {
      if (complete) flyout.close('pick');
    },
  });
  function sync() {
    trigger.disabled = start.matches(':disabled') || start.readOnly;
  }
  const scope = formScope(root, start, sync);
  trigger.addEventListener(
    'click',
    () => {
      if (flyout.isOpen) flyout.close();
      else {
        flyout.open();
        month.querySelector('button[tabindex="0"]')?.focus({ preventScroll: true });
      }
    },
    scope.options,
  );
  sync();
  return () => {
    scope.dispose();
    flyout.close();
    stop();
    trigger.remove();
    panel.remove();
  };
}
