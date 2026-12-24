import { localeOf } from '../locale.js';
import { standFor } from '../validation.js';
import { word } from '../words.js';
import { bindCalendar } from './calendar.js';
import { bindPicker, pickerFooter } from './picker.js';
import {
  civilToday,
  dayNotes,
  dayOf,
  daysOf,
  enhanceRange,
  glyph,
  noteOn,
  onStep,
  parseDay,
  updateInput,
} from './shared.js';

/** One button in the place of the fields, for a toolbar: a name, then the days in words. */
function rangeButton(root, inputs) {
  const doc = root.ownerDocument;
  const make = (tag, part, text = '') => {
    const element = doc.createElement(tag);
    element.dataset.part = part;
    element.textContent = text;
    return element;
  };
  const trigger = make('button', 'trigger');
  trigger.dataset.fui = 'select';
  const name = make('span', 'name', root.dataset.label);
  const value = make('span', 'value');
  const icon = glyph(doc, 'calendar');
  icon.dataset.part = 'symbol';
  trigger.append(icon, name, value);
  const format = new Intl.DateTimeFormat(localeOf(root), {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    calendar: 'gregory',
    timeZone: 'UTC',
  });
  return {
    trigger,
    draw() {
      const days = inputs.map((input) => dayOf(input.value));
      const [from, to = from] = days.filter(Boolean);
      const preset = Array.from(root.querySelectorAll('button[data-preset]')).find((button) =>
        days.every((day, index) => day && day === daysOf(button.dataset)[index]),
      );
      name.textContent = root.dataset.label ?? '';
      value.textContent = !from
        ? word(root, 'emptyLabel')
        : (preset?.textContent ?? format.formatRange(...[from, to].sort().map(parseDay)));
      trigger.toggleAttribute('data-active', Boolean(from));
    },
  };
}

export function enhanceDatePicker(root) {
  const inputs = Array.from(root.querySelectorAll('input[type="date"]'));
  if (!inputs.length) return () => {};
  const doc = root.ownerDocument;
  const fields = root.querySelector('[data-part="fields"]');
  const face = root.dataset.layout === 'button' ? rangeButton(root, inputs) : undefined;
  const picker = bindPicker(root, {
    inputs,
    // One calendar serves every field, so its button sits at the end of the last one.
    field: inputs.at(-1),
    name: word(root, inputs.length > 1 ? 'chooseRangeLabel' : 'chooseLabel'),
    icon: 'calendar',
    trigger: face?.trigger,
    reference: face?.trigger ?? fields ?? inputs.at(-1),
    refresh,
    focus: () => calendar.focus(),
  });
  const { panel, flyout } = picker;
  // Problems with a date show on the button that people see.
  const stands = face ? inputs.map((input) => standFor(input, face.trigger)) : [];
  const month = doc.createElement('div');
  month.dataset.part = 'month';
  const calendar = bindCalendar(root, {
    inputs,
    view: month,
    onPick({ complete }) {
      if (complete) flyout.close('pick');
    },
  });
  const { bar, today, clear } = pickerFooter(root, {
    onToday() {
      const day = civilToday();
      if (inputs.length < 2) {
        updateInput(inputs[0], day);
        flyout.close('pick');
      } else calendar.show(day);
    },
    onClear() {
      for (const input of inputs.toReversed()) updateInput(input, '');
      flyout.close('pick');
    },
  });
  // The sentence about a range shares its row with the way to undo it.
  bar.prepend(calendar.status);
  // The shortcuts are out of the way in the panel. A copy, because the page owns the others.
  const presets = root.querySelector('[data-part="presets"]');
  const body = doc.createElement('div');
  body.dataset.part = 'picker-body';
  body.append(month);
  panel.append(body, bar);
  if (presets && (face || root.dataset.presets === 'panel')) {
    const copy = presets.cloneNode(true);
    body.prepend(copy);
    body.append(bar);
    root.dataset.presets = 'panel';
    copy.addEventListener('click', ({ target }) => {
      if (target.closest('button')) flyout.close('pick');
    });
  }
  const stopRange = enhanceRange(root);
  function refresh(shown) {
    face?.draw();
    if (!shown) return;
    clear.hidden = inputs.some((input) => input.required) || !inputs.some((input) => input.value);
    bar.hidden = clear.hidden && !calendar.noted && !today;
    // Only a day that can be chosen.
    if (!today || inputs.length > 1) return;
    const [{ min, max }] = inputs;
    const day = civilToday();
    today.disabled =
      day < min ||
      (max && day > max) ||
      !onStep(inputs[0], day) ||
      Boolean(noteOn(dayNotes(root), day)?.blocked);
  }
  picker.sync();
  return () => {
    stopRange();
    stands.forEach((stop) => stop());
    calendar.dispose();
    picker.dispose();
  };
}
