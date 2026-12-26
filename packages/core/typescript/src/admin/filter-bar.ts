import { composing } from '../composing.js';
import { isLate } from '../late.js';

type Control = HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement;

const wait = 300;
const typed =
  'input:is([type="search"], [type="text"], [type="number"], [type="email"], [type="tel"], :not([type]))';
// Several native controls can be one filter: both ends of a range, or the radios of a choice. A
// list of several is one control, but like a calendar it takes more than one press.
const together =
  '[data-fui="date-picker"], [data-fui="datetime-picker"], [data-fui="time-picker"], fieldset, ' +
  '[data-fui="select-menu"]:has(select[multiple])';
// These have a clear button of their own, which is not the one of the bar.
const clearable =
  '[data-fui="select-menu"], [data-fui="date-picker"], [data-fui="datetime-picker"], ' +
  '[data-fui="time-picker"], [data-fui="input-group"], [data-fui="rating"]';
// Where a control of the page keeps its value. A hidden input without the mark is no filter: it can
// be a token, a page number, an order, or what a checkbox sends while it is not checked.
const kept = 'input[type="hidden"][data-part="value"]';

/**
 * Filters over a list. The form stays a GET form that works without this. Here it counts the
 * filters in use, clears them, leaves the empty ones out of the address and, with
 * `data-auto-submit`, applies each one as it is chosen. A text applies after a pause, or with
 * `data-auto-submit="choices"` only with Enter, for a list that comes with a new page.
 */
export function enhanceFilterBar(form: HTMLFormElement) {
  const win = form.ownerDocument.defaultView!;
  const life = new AbortController();
  const { signal } = life;
  const more = form.querySelector<HTMLElement>('[data-part="more"]');
  const panel = more?.querySelector<HTMLElement>('[popover]');
  const controls = () =>
    Array.from(form.elements as HTMLCollectionOf<Control>).filter(
      (control) =>
        control.name &&
        !control.disabled &&
        (control.matches(kept) || !/^(hidden|submit|button|reset|fieldset)$/.test(control.type)),
    );
  const isIn = (control: EventTarget | null) => !!panel?.contains(control as Node | null);
  const isBox = (control: Control): control is HTMLInputElement =>
    control.type === 'checkbox' || control.type === 'radio';
  const isList = (control: Control): control is HTMLSelectElement =>
    control.type === 'select-multiple';
  const isUsed = (control: Control) =>
    isBox(control) ? control.checked && !!control.value : !!control.value;
  /** One entry for each filter in use, however many controls it is made of. */
  const used = (test: (control: Control) => boolean = () => true) =>
    new Set(
      controls()
        .filter((control) => test(control) && isUsed(control))
        .map((control) => control.closest<HTMLElement>(together) ?? control.name),
    ).size;
  const paramsOf = () => {
    const params = new URLSearchParams();
    for (const [name, value] of new win.FormData(form))
      if (typeof value === 'string' && value) params.append(name, value);
    return params;
  };

  function mark(scope: HTMLElement, count: number) {
    scope.toggleAttribute('data-active', count > 0);
    for (const number of scope.querySelectorAll<HTMLElement>('[data-part="count"]')) {
      if ((scope === form && more?.contains(number)) || isLate(number)) continue;
      number.textContent = String(count);
      number.hidden = !count;
    }
  }
  function sync() {
    const count = used();
    mark(form, count);
    if (more && !isLate(more)) mark(more, used(isIn));
    for (const clear of form.querySelectorAll<HTMLButtonElement>('[data-part="clear"]'))
      if (!clear.closest<HTMLElement>(clearable) && !isLate(clear))
        clear.hidden = panel?.contains(clear) ? !used(isIn) : !count;
  }
  /** The components around the native controls draw what a script wrote into them. */
  function redraw(list: Control[]) {
    const roots = new Set(
      list.map((control) => control.closest<HTMLElement>('[data-fui]:not(input, select, form)')),
    );
    for (const root of roots)
      if (root && root !== more && form.contains(root))
        root.dispatchEvent(new Event('fui:refresh'));
    for (const control of list)
      if (control.matches(kept)) control.dispatchEvent(new Event('fui:refresh'));
  }

  let timer: number | undefined;
  let applied = String(paramsOf());
  function apply() {
    win.clearTimeout(timer);
    // What waits in the open panel is not asked for yet.
    if (String(paramsOf()) !== applied) form.requestSubmit();
  }
  const isAuto = () => 'autoSubmit' in form.dataset;
  const waits = () => form.dataset.autoSubmit === 'choices';
  function applySoon({ target }: Event) {
    if (!isAuto() || waits() || isIn(target) || !(target as HTMLElement).matches(typed)) return;
    win.clearTimeout(timer);
    timer = win.setTimeout(apply, wait);
  }
  form.addEventListener(
    'input',
    (event) => {
      const { target } = event as typeof event & { target: HTMLElement };
      sync();
      // An input method has half a word there, until it is done.
      if (event.isComposing) win.clearTimeout(timer);
      // Without a type it was not a key that emptied the text, but its button.
      else if (
        waits() &&
        (target as HTMLElement).matches(typed) &&
        !(target as HTMLInputElement).value &&
        !event.inputType
      )
        choose(target);
      else applySoon(event);
    },
    { signal },
  );
  form.addEventListener('compositionend', applySoon, { signal });
  function choose(target: EventTarget | null) {
    sync();
    if (!isAuto() || !(target as HTMLInputElement).name || isIn(target)) return;
    const group = (target as HTMLElement).closest<HTMLElement>(together);
    if (group) settle(group);
    else apply();
  }
  form.addEventListener(
    'change',
    ({ target, isTrusted }) => {
      // The browser sends this when somebody leaves a text. A component sends it for a choice, such
      // as a suggestion or its clear button.
      if (waits() && isTrusted && (target as HTMLElement).matches(typed)) sync();
      else choose(target);
    },
    { signal },
  );
  // Without a submit button the browser does this only for a form with a single text.
  form.addEventListener(
    'keydown',
    (event) => {
      if (event.key !== 'Enter' || event.defaultPrevented || composing(event)) return;
      if (
        !isAuto() ||
        !(event.target as HTMLInputElement).name ||
        !(event.target as HTMLElement).matches(typed)
      )
        return;
      if (
        Array.from(form.elements as HTMLCollectionOf<Control>).some(({ type }) => type === 'submit')
      )
        return;
      event.preventDefault();
      form.requestSubmit();
    },
    { signal },
  );
  /*
    Both ends of a range arrive one after the other, and so do several choices from a list. The
    filter waits until the calendar or the list has closed, so the first one does not apply alone.
  */
  function settle(group: HTMLElement) {
    win.clearTimeout(timer);
    timer = win.setTimeout(() => {
      if (!group.querySelector<HTMLElement>('[aria-expanded="true"]')) apply();
    });
  }
  const watched = new win.MutationObserver((changes) => {
    for (const { target, attributeName } of changes as (MutationRecord & {
      target: HTMLElement;
    })[]) {
      if (attributeName === 'value') {
        // Only a script writes here, so no event says it.
        if (target.matches(kept)) choose(target);
        continue;
      }
      const group =
        target.getAttribute('aria-expanded') === 'false' && target.closest<HTMLElement>(together);
      if (group && form.contains(group) && !isIn(target) && isAuto()) settle(group);
    }
  });
  watched.observe(form, { subtree: true, attributeFilter: ['aria-expanded', 'value'] });

  /* More filters: chosen together, applied with one button. Closed without it, they go back. */
  const read = () =>
    controls()
      .filter(isIn)
      .map((control): [Control, HTMLOptionElement[] | boolean | string] => {
        if (isList(control)) return [control, Array.from(control.selectedOptions)];
        return [control, isBox(control) ? control.checked : control.value];
      });
  let before: ReturnType<typeof read> = [];
  let sent = false;
  // `toggle` comes later, when a script can have written into the panel already.
  panel?.addEventListener(
    'beforetoggle',
    (event) => {
      if (event.target !== panel || event.newState !== 'open') return;
      before = read();
      sent = false;
    },
    { signal },
  );
  panel?.addEventListener(
    'toggle',
    (event) => {
      if (event.target !== panel || event.newState === 'open' || sent) return;
      for (const [control, value] of before)
        if (isBox(control)) control.checked = value as boolean;
        else if (isList(control))
          for (const option of control.options)
            option.selected = (value as HTMLOptionElement[]).includes(option);
        else control.value = value as string;
      redraw(before.map(([control]) => control));
      sync();
    },
    { signal },
  );

  function empty(list: Control[]) {
    for (const control of list) {
      if (isBox(control)) control.checked = control.type === 'radio' && !control.value;
      else if (isList(control)) control.selectedIndex = -1;
      else control.value = '';
    }
    redraw(list);
    sync();
  }
  form.addEventListener(
    'click',
    (event) => {
      const clear = (event.target as HTMLElement).closest<HTMLButtonElement>('[data-part="clear"]');
      if (!clear || clear.closest<HTMLElement>(clearable)) return;
      if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      const inside = !!panel?.contains(clear);
      const hadFocus = clear.contains((form.getRootNode() as Document | ShadowRoot).activeElement);
      empty(controls().filter((control) => !inside || isIn(control)));
      // The button is gone now, so the focus goes to the first filter.
      if (hadFocus)
        (inside ? panel! : form)
          .querySelector<HTMLElement>('input:not([type="hidden"]), button, select')
          ?.focus({ preventScroll: true });
      if (!inside) apply();
    },
    { signal },
  );

  form.addEventListener(
    'submit',
    (event) => {
      win.clearTimeout(timer);
      const params = paramsOf();
      const count = used();
      const ask = new CustomEvent('fui:filter-change', {
        bubbles: true,
        cancelable: true,
        detail: { params, count },
      });
      applied = String(params);
      sent = true;
      if (!form.dispatchEvent(ask)) event.preventDefault();
      if (panel?.matches(':popover-open')) panel.hidePopover();
      sync();
    },
    { signal },
  );
  form.addEventListener(
    'formdata',
    ({ formData }) => {
      if (form.method !== 'get') return;
      for (const name of new Set(formData.keys())) {
        const values = formData.getAll(name).filter((value) => value !== '');
        formData.delete(name);
        for (const value of values) formData.append(name, value);
      }
    },
    { signal },
  );
  form.addEventListener('reset', () => win.setTimeout(sync), { signal });
  // After a page has written into the filters, as it does when the reader goes back.
  form.addEventListener(
    'fui:refresh',
    (event) => {
      if (event.target !== form) return;
      redraw(controls());
      applied = String(paramsOf());
      sync();
    },
    { signal },
  );
  // After the Back button Chrome fills the filters in without an event, when the page has loaded.
  win.addEventListener('pageshow', sync, { signal });
  sync();
  return () => {
    life.abort();
    watched.disconnect();
    win.clearTimeout(timer);
  };
}
