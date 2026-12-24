import { enhanceCalendar } from './calendar.js';
import { bindPicker, pickerFooter } from './picker.js';
import { updateInput, wordOf } from './shared.js';

export function enhanceDatePicker(root) {
  const inputs = Array.from(root.querySelectorAll('input[type="date"]'));
  if (!inputs.length) return () => {};
  const doc = root.ownerDocument;
  // One calendar serves every field, so its button sits at the end of the last one.
  const fields = root.querySelector('[data-part="fields"]');
  const last = inputs.at(-1);
  const field = last.parentElement;
  const picker = bindPicker(root, {
    inputs,
    home: field.parentElement === fields ? field : root,
    name: wordOf(root, 'chooseLabel', inputs.length > 1 ? 'Choose date range' : 'Choose date'),
    icon: 'calendar',
    reference: fields ?? last,
    refresh,
    focus: () => month.querySelector('button[tabindex="0"]')?.focus({ preventScroll: true }),
  });
  const month = doc.createElement('div');
  month.dataset.part = 'month';
  picker.panel.append(month);
  const stop = enhanceCalendar(root, {
    view: month,
    onPick({ complete }) {
      if (complete) picker.flyout.close('pick');
    },
  });
  const { bar, clear } = pickerFooter(root, {
    onClear() {
      for (const input of inputs.toReversed()) updateInput(input, '');
      picker.flyout.close('pick');
    },
  });
  // The sentence about a range shares its row with the way to undo it.
  bar.prepend(...month.querySelectorAll('[data-part="range-status"]'));
  picker.panel.append(bar);
  function refresh() {
    clear.hidden = inputs.some((input) => input.required) || !inputs.some((input) => input.value);
    bar.hidden = inputs.length < 2 && clear.hidden;
  }
  return () => {
    stop();
    picker.dispose();
  };
}
