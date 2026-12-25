import { isLate } from '../late.js';

const wait = 300;
const typed =
  'input:is([type="search"], [type="text"], [type="number"], [type="email"], [type="tel"], :not([type]))';
// Several native controls can be one filter: both ends of a range, or the radios of a choice. A
// list of several is one control, but like a calendar it takes more than one press.
const together =
  '[data-fui="date-picker"], [data-fui="datetime-picker"], [data-fui="time-picker"], fieldset, ' +
  '[data-fui="select-menu"]:has(select[multiple])';

/**
 * Filters over a list. The form stays a GET form that works without this. Here it counts the
 * filters in use, clears them, leaves the empty ones out of the address and, with
 * `data-auto-submit`, applies each one as it is chosen.
 */
export function enhanceFilterBar(form) {
  const win = form.ownerDocument.defaultView;
  const life = new AbortController();
  const { signal } = life;
  const more = form.querySelector('[data-part="more"]');
  const panel = more?.querySelector('[popover]');
  const controls = () =>
    Array.from(form.elements).filter(
      (control) =>
        control.name &&
        !control.disabled &&
        !/^(hidden|submit|button|reset|fieldset)$/.test(control.type),
    );
  const isIn = (control) => !!panel?.contains(control);
  const isBox = ({ type }) => type === 'checkbox' || type === 'radio';
  const isList = ({ type }) => type === 'select-multiple';
  const isUsed = (control) =>
    isBox(control) ? control.checked && !!control.value : !!control.value;
  /** One entry for each filter in use, however many controls it is made of. */
  const used = (test = () => true) =>
    new Set(
      controls()
        .filter((control) => test(control) && isUsed(control))
        .map((control) => control.closest(together) ?? control.name),
    ).size;
  const paramsOf = () => {
    const params = new URLSearchParams();
    for (const [name, value] of new win.FormData(form))
      if (typeof value === 'string' && value) params.append(name, value);
    return params;
  };

  function mark(scope, count) {
    scope.toggleAttribute('data-active', count > 0);
    for (const number of scope.querySelectorAll('[data-part="count"]')) {
      if ((scope === form && more?.contains(number)) || isLate(number)) continue;
      number.textContent = String(count);
      number.hidden = !count;
    }
  }
  function sync() {
    const count = used();
    mark(form, count);
    if (more && !isLate(more)) mark(more, used(isIn));
    for (const clear of form.querySelectorAll('[data-part="clear"]'))
      if (!clear.closest('[data-fui="select-menu"], [data-fui="date-picker"]') && !isLate(clear))
        clear.hidden = panel?.contains(clear) ? !used(isIn) : !count;
  }
  /** The components around the native controls draw what a script wrote into them. */
  function redraw(list) {
    const roots = new Set(
      list.map((control) => control.closest('[data-fui]:not(input, select, form)')),
    );
    for (const root of roots)
      if (root && root !== more && form.contains(root))
        root.dispatchEvent(new Event('fui:refresh'));
  }

  let timer;
  let applied = String(paramsOf());
  function apply() {
    win.clearTimeout(timer);
    // What waits in the open panel is not asked for yet.
    if (String(paramsOf()) !== applied) form.requestSubmit();
  }
  const isAuto = () => 'autoSubmit' in form.dataset;
  form.addEventListener(
    'input',
    ({ target }) => {
      sync();
      if (!isAuto() || isIn(target) || !target.matches(typed)) return;
      win.clearTimeout(timer);
      timer = win.setTimeout(apply, wait);
    },
    { signal },
  );
  form.addEventListener(
    'change',
    ({ target }) => {
      sync();
      if (!isAuto() || !target.name || isIn(target)) return;
      const group = target.closest(together);
      if (group) settle(group);
      else apply();
    },
    { signal },
  );
  /*
    Both ends of a range arrive one after the other, and so do several choices from a list. The
    filter waits until the calendar or the list has closed, so the first one does not apply alone.
  */
  function settle(group) {
    win.clearTimeout(timer);
    timer = win.setTimeout(() => {
      if (!group.querySelector('[aria-expanded="true"]')) apply();
    });
  }
  const closing = new win.MutationObserver((changes) => {
    for (const { target } of changes) {
      const group = target.getAttribute('aria-expanded') === 'false' && target.closest(together);
      if (group && form.contains(group) && !isIn(target) && isAuto()) settle(group);
    }
  });
  closing.observe(form, { subtree: true, attributeFilter: ['aria-expanded'] });

  /* More filters: chosen together, applied with one button. Closed without it, they go back. */
  const read = () =>
    controls()
      .filter(isIn)
      .map((control) => {
        if (isList(control)) return [control, Array.from(control.selectedOptions)];
        return [control, isBox(control) ? control.checked : control.value];
      });
  let before = [];
  let sent = false;
  panel?.addEventListener(
    'toggle',
    (event) => {
      if (event.target !== panel) return;
      if (event.newState === 'open') {
        before = read();
        sent = false;
        return;
      }
      if (sent) return;
      for (const [control, value] of before)
        if (isBox(control)) control.checked = value;
        else if (isList(control))
          for (const option of control.options) option.selected = value.includes(option);
        else control.value = value;
      redraw(before.map(([control]) => control));
      sync();
    },
    { signal },
  );

  function empty(list) {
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
      const clear = event.target.closest('[data-part="clear"]');
      if (!clear || clear.closest('[data-fui="select-menu"], [data-fui="date-picker"]')) return;
      if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      const inside = !!panel?.contains(clear);
      const hadFocus = clear.contains(form.getRootNode().activeElement);
      empty(controls().filter((control) => !inside || isIn(control)));
      // The button is gone now, so the focus goes to the first filter.
      if (hadFocus)
        (inside ? panel : form)
          .querySelector('input:not([type="hidden"]), button, select')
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
  sync();
  return () => {
    life.abort();
    closing.disconnect();
    win.clearTimeout(timer);
  };
}
