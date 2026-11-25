import { enhanceCalendar } from './calendar.js';
import { bindFlyout, partId } from './flyout.js';

export function enhanceDatePicker(root) {
  const start = root.querySelector('input[type="date"]');
  if (!start) return () => {};
  const doc = root.ownerDocument;
  const trigger = doc.createElement('button');
  trigger.type = 'button';
  trigger.dataset.part = 'calendar-trigger';
  trigger.setAttribute('aria-haspopup', 'dialog');
  const icon = doc.createElement('span');
  icon.dataset.part = 'calendar-icon';
  icon.setAttribute('aria-hidden', 'true');
  trigger.append(
    icon,
    root.querySelectorAll('input[type="date"]').length > 1 ? 'Choose date range' : 'Choose date',
  );
  const panel = doc.createElement('div');
  panel.id = partId('date-picker');
  panel.dataset.part = 'date-surface';
  panel.setAttribute('role', 'dialog');
  panel.setAttribute('aria-label', trigger.textContent);
  trigger.setAttribute('aria-expanded', 'false');
  trigger.setAttribute('aria-controls', panel.id);
  const month = doc.createElement('div');
  month.dataset.part = 'month';
  panel.append(month);
  root.append(trigger, panel);
  const flyout = bindFlyout(root, trigger, panel, (reason) => {
    if (reason === 'escape' || reason === 'pick') trigger.focus({ preventScroll: true });
  });
  const stop = enhanceCalendar(root, {
    onPick({ complete }) {
      if (complete) flyout.close('pick');
    },
  });
  const controller = new AbortController();
  function sync() {
    trigger.disabled = start.matches(':disabled') || start.readOnly;
  }
  trigger.addEventListener(
    'click',
    () => {
      if (flyout.isOpen) flyout.close();
      else {
        flyout.open();
        month.querySelector('button[tabindex="0"]')?.focus({ preventScroll: true });
      }
    },
    { signal: controller.signal },
  );
  sync();
  root.addEventListener('ui:refresh', sync, { signal: controller.signal });
  return () => {
    controller.abort();
    flyout.close();
    stop();
    trigger.remove();
    panel.remove();
  };
}
