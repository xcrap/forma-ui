import { localeOf } from '../locale.js';
import { standFor } from '../validation.js';
import { word } from '../words.js';
import { bindCalendar } from './calendar.js';
import { faceOf } from './date-faces.js';
import { bindTexts } from './date-text.js';
import { daysText, isIso } from './day-text.js';
import { bindPicker, emptyDate, holdsDate, pickerFooter } from './picker.js';
import { civilToday, dayOf, daysOf, enhanceRange, updateDate } from './dates-shared.js';
import { glyph } from './shared.js';

/** One button in the place of the fields, for a toolbar: a name, then the days in words. */
function rangeButton(root: HTMLElement, inputs: HTMLInputElement[]) {
  const doc = root.ownerDocument;
  const make = <K extends keyof HTMLElementTagNameMap>(tag: K, part: string, text: string = '') => {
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
  let pressed: string | null;
  return {
    trigger,
    /** The preset that somebody pressed. On 1 January the year to date has the same days as today. */
    choose(name: string | null) {
      pressed = name;
      this.draw();
    },
    draw() {
      const days = inputs.map((input) => dayOf(input.value));
      const same = Array.from(
        root.querySelectorAll<HTMLButtonElement>('button[data-preset]'),
      ).filter((button) =>
        days.every((day, index) => day && day === daysOf(root, button.dataset)[index]),
      );
      const preset = same.find((button) => button.textContent === pressed) ?? same[0];
      name.textContent = root.dataset.label ?? '';
      const text = daysText(days, localeOf(root), isIso(root));
      value.textContent = (text && preset?.textContent) || text || word(root, 'emptyLabel');
      trigger.toggleAttribute('data-active', Boolean(text));
    },
  };
}

export function enhanceDatePicker(root: HTMLElement) {
  const inputs = Array.from(root.querySelectorAll<HTMLInputElement>('input[type="date"]'));
  if (!inputs.length) return () => {};
  const doc = root.ownerDocument;
  const fields = root.querySelector<HTMLElement>('[data-part="fields"]');
  const face = root.dataset.layout === 'button' ? rangeButton(root, inputs) : undefined;
  const stopTexts = bindTexts(root, face);
  const picker = bindPicker(root, {
    inputs,
    // One calendar serves every field, so its button sits at the end of the last one.
    field: inputs.at(-1)!,
    name: word(root, inputs.length > 1 ? 'chooseRangeLabel' : 'chooseLabel'),
    icon: 'calendar',
    trigger: face?.trigger,
    reference: face?.trigger ?? fields ?? faceOf(inputs.at(-1)!),
    refresh,
    focus: () => calendar.focus(),
    settle: () => calendar.restore(),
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
        updateDate(inputs[0], day);
        flyout.close('pick');
      } else calendar.show(day);
    },
    onClear() {
      for (const input of inputs.toReversed()) emptyDate(input);
      flyout.close('pick');
    },
  });
  // The sentence about a range shares its row with the way to undo it.
  bar.prepend(calendar.status);
  // The shortcuts are out of the way in the panel. A copy, because the page owns the others.
  const presets = root.querySelector<HTMLElement>('[data-part="presets"]');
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
      const button = (target as HTMLElement).closest('button');
      if (!button) return;
      face?.choose(button.textContent);
      flyout.close('pick');
    });
  }
  const stopRange = enhanceRange(root);
  function refresh(shown: boolean) {
    face?.draw();
    if (!shown) return;
    clear!.hidden = inputs.some((input) => input.required) || !inputs.some(holdsDate);
    bar.hidden = clear!.hidden && !calendar.noted && !today;
    // Only a day that can be chosen.
    if (today && inputs.length < 2) today.disabled = !calendar.takes(civilToday());
  }
  picker.sync();
  return () => {
    stopRange();
    stands.forEach((stop) => stop());
    calendar.dispose();
    picker.dispose();
    stopTexts();
  };
}
