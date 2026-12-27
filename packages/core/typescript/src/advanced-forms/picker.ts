import type { Listen } from '../events.js';
import type { FlyoutReason } from '../events.js';
import { made } from '../enhance.js';
import { askOpen, trackOpen } from '../overlay-state.js';
import { word } from '../words.js';
import { faceOf, textOf } from './date-faces.js';
import { bindFlyout, partId } from './flyout.js';
import { dateLocked, markEmpty, replacePopup, unmarkEmpty, updateDate } from './dates-shared.js';
import { formScope, glyph } from './shared.js';

interface PickerOptions {
  inputs: HTMLInputElement[];
  field: HTMLInputElement;
  name: string;
  icon: string;
  reference?: HTMLElement;
  refresh: (shown: boolean) => void;
  focus: () => void;
  settle?: () => void;
  trigger?: HTMLButtonElement;
}

// The button that asked for its panel last. A page that decides itself answers later, and a root
// can have more than one.
let asked: HTMLButtonElement | undefined;

/**
 * Give date and time fields a button and a panel of our own. The fields keep their value, their
 * typing and their validation, and lose every way to open the browser's popup.
 * The button lies on top of the end of `field`, or of the text in front of it, unless the root
 * already has one as `trigger`.
 * `refresh` gets whether the panel is on screen, or about to be. `settle` can still change the
 * values of a panel that has closed, before the page hears of it.
 */
export function bindPicker(
  root: HTMLElement,
  {
    inputs,
    field,
    name,
    icon,
    reference,
    refresh,
    focus,
    settle,
    trigger = undefined,
  }: PickerOptions,
) {
  const doc = root.ownerDocument;
  const [first] = inputs;
  if (!trigger) {
    trigger = doc.createElement('button');
    trigger.dataset.part = 'calendar-trigger';
    trigger.setAttribute('aria-label', name);
    const symbol = glyph(doc, icon);
    symbol.dataset.part = 'calendar-icon';
    trigger.append(symbol);
    const home = faceOf(field).parentElement!;
    (home.parentElement!.matches('[data-part="fields"]') ? home : root).append(trigger);
  } else root.append(trigger);
  made(trigger);
  trigger.type = 'button';
  trigger.setAttribute('aria-haspopup', 'dialog');
  trigger.setAttribute('aria-expanded', 'false');
  const panel = made(doc.createElement('div'));
  panel.id = partId('picker');
  panel.dataset.part = 'date-surface';
  panel.setAttribute('role', 'dialog');
  panel.setAttribute('aria-label', name);
  trigger.setAttribute('aria-controls', panel.id);
  root.append(panel);
  // Where the keys go back to: the field that asked for the panel, or its button.
  let origin: HTMLElement = trigger;
  let why: FlyoutReason | undefined;
  const flyout = bindFlyout(
    root,
    trigger,
    panel,
    (reason) => {
      settle?.();
      if (reason === 'escape' || reason === 'pick') origin.focus({ preventScroll: true });
      report();
    },
    {
      reference,
      end: true,
      mayClose(reason) {
        why = reason;
        return askOpen(root, false, reason);
      },
    },
  );
  // One end of a range can wait for the other. The panel is of use as long as one of them is free.
  const locked = () => inputs.every(dateLocked);
  function show() {
    asked = undefined;
    if (trigger!.disabled || locked()) return;
    refresh(true);
    flyout.open();
    focus();
    report();
  }
  function open(from: HTMLElement) {
    if (trigger!.disabled || locked()) return;
    origin = from;
    asked = trigger;
    if (askOpen(root, true, 'trigger')) show();
  }
  function sync() {
    trigger!.disabled = locked();
    markEmpty(inputs);
    if (trigger!.disabled) flyout.close('dismiss', true);
    refresh(flyout.isOpen);
  }
  const scope = formScope(root, first, sync, inputs);
  const report = trackOpen(root, {
    isOpen: () => flyout.isOpen,
    show() {
      const own = root.contains(asked!)
        ? asked
        : root.querySelector<HTMLElement>('[aria-haspopup="dialog"]');
      if (own === trigger) show();
    },
    hide: () => flyout.close(why, true),
    signal: scope.options.signal,
  });
  const listen: Listen = (node, type, handler) =>
    node.addEventListener(type, handler as EventListener, scope.options);
  listen(trigger, 'click', () => (flyout.isOpen ? flyout.close('trigger') : open(trigger)));
  for (const input of inputs) {
    for (const type of ['input', 'change', 'blur'] as const) listen(input, type, sync);
    replacePopup(input, listen, (event) => {
      if (!flyout.isOpen && !dateLocked(input))
        open(event.type === 'keydown' ? faceOf(input) : trigger);
    });
  }
  return {
    trigger,
    panel,
    flyout,
    listen,
    sync,
    dispose() {
      flyout.close('dismiss', true);
      scope.dispose();
      unmarkEmpty(inputs);
      trigger.remove();
      panel.remove();
    },
  };
}

/** Empties a field, also of a text that is no date. */
export function emptyDate(input: HTMLInputElement) {
  if (textOf(input)?.trouble(input) && !dateLocked(input)) textOf(input)!.clear();
  else updateDate(input, '');
}
/** Whether there is something to take out of a field. */
export const holdsDate = (input: HTMLInputElement) =>
  Boolean(input.value || textOf(input)?.trouble(input)) && !dateLocked(input);

/** The last row of a panel: what is chosen, and the ways to go to today, to undo and to finish. */
export function pickerFooter(
  root: HTMLElement,
  {
    onToday,
    onClear,
    onDone,
  }: { onToday?: false | (() => void); onClear?: () => void; onDone?: () => void },
) {
  const doc = root.ownerDocument;
  const bar = doc.createElement('div');
  bar.dataset.part = 'picker-footer';
  const action = (part: string, run?: false | (() => void)) => {
    if (!run) return undefined;
    const button = doc.createElement('button');
    button.type = 'button';
    button.dataset.part = part;
    button.textContent = word(root, part + 'Label');
    button.addEventListener('click', run);
    bar.append(button);
    return button;
  };
  const today = action('today', root.hasAttribute('data-today') && onToday);
  return { bar, today, clear: action('clear', onClear), done: action('done', onDone) };
}
