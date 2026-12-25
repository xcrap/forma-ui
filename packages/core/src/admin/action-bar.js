import { made } from '../enhance.js';
import { addStop, KEY } from '../f6.js';
import { isLate } from '../late.js';

/** What the form would send now. A file counts by its name and size. */
function valuesOf(form) {
  const values = new Map();
  for (const [name, value] of new FormData(form)) {
    const text = typeof value === 'string' ? value : [value.name, value.size].join('/');
    values.set(name, [...(values.get(name) ?? []), text]);
  }
  return new Map(Array.from(values, ([name, list]) => [name, JSON.stringify(list)]));
}

/**
 * The stylesheet places the bar. This says aloud that it has come, and with `data-show="changes"`
 * it comes and goes with the unsaved changes of the form around it.
 */
export function enhanceActionBar(bar) {
  const doc = bar.ownerDocument;
  const win = doc.defaultView;
  const life = new AbortController();
  const { signal } = life;
  addStop(doc, { holder: bar }, signal);
  const named = bar.hasAttribute('aria-keyshortcuts');
  if (!named) bar.setAttribute('aria-keyshortcuts', KEY);
  signal.addEventListener('abort', () => named || bar.removeAttribute('aria-keyshortcuts'));
  // The table counts its rows and says so itself.
  if (bar.dataset.part === 'selection') return () => life.abort();
  const form = bar.dataset.show === 'changes' ? bar.closest('form') : null;
  const tree = bar.getRootNode();
  const status = doc.createElement('span');
  status.dataset.part = 'announcement';
  status.dataset.for = 'action-bar';
  status.setAttribute('role', 'status');
  bar.after(made(status));

  const isShown = () => !bar.hidden && (!form || 'open' in bar.dataset);
  let shown = isShown();
  let last;
  /** Before the bar goes, so the focus can go back to the field it came from. */
  function follow() {
    if (shown === isShown()) return;
    shown = !shown;
    const message = bar.querySelector('[data-part="message"]')?.textContent.trim() ?? '';
    status.textContent = shown ? message.replace(/\s+/g, ' ') : '';
    if (!shown && bar.contains(tree.activeElement) && last?.isConnected)
      last.focus({ preventScroll: true });
  }
  const observer = new win.MutationObserver(follow);
  observer.observe(bar, { attributeFilter: ['hidden', 'data-open'] });
  const box = form ?? bar.parentElement;
  box?.addEventListener(
    'focusin',
    ({ target }) => {
      if (!bar.contains(target)) last = target;
    },
    { signal },
  );

  if (form) {
    let kept = valuesOf(form);
    let known = 0;
    let leaving = false;
    const compare = () => {
      const now = valuesOf(form);
      const names = new Set([...kept.keys(), ...now.keys()]);
      const count = [...names].filter((name) => kept.get(name) !== now.get(name)).length;
      const number = bar.querySelector('[data-part="count"]');
      if (number && !isLate(number)) number.textContent = String(count);
      if (count === known) return;
      known = count;
      bar.toggleAttribute('data-open', count > 0);
      bar.dispatchEvent(
        new CustomEvent('fui:changes', { bubbles: true, detail: { count, changed: count > 0 } }),
      );
    };
    const save = () => {
      kept = valuesOf(form);
      compare();
    };
    // A picker writes to its field after the event that caused it.
    const soon = () => win.setTimeout(compare);
    const said = ['fui:editor-change', 'fui:color-change', 'fui:file-remove', 'fui:sort'];
    for (const type of ['input', 'change', 'reset', ...said])
      form.addEventListener(type, soon, { signal });
    // After saving without leaving the page.
    bar.addEventListener('fui:saved', save, { signal });
    form.addEventListener(
      'submit',
      (event) => {
        // A page that answers by itself has called preventDefault() by then.
        win.queueMicrotask(() => (leaving = !event.defaultPrevented));
      },
      { signal },
    );
    win.addEventListener(
      'beforeunload',
      (event) => {
        if (known && !leaving && 'confirmLeave' in bar.dataset) event.preventDefault();
      },
      { signal },
    );
    bar.addEventListener('fui:refresh', compare, { signal });
    /*
      The components in the form write their first values while they start, and an editor starts
      late. So the form begins with what it holds when someone first touches it.
    */
    const first = win.setTimeout(save);
    const touch = () => {
      win.clearTimeout(first);
      if (!known) save();
      for (const type of touches) form.removeEventListener(type, touch, true);
    };
    const touches = ['pointerdown', 'focusin'];
    for (const type of touches) form.addEventListener(type, touch, { signal, capture: true });
  }
  return () => {
    life.abort();
    observer.disconnect();
    status.remove();
    if (form) bar.removeAttribute('data-open');
  };
}
