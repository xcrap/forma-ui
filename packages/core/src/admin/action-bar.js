import { made, whenReady } from '../enhance.js';
import { addStop, KEY } from '../f6.js';
import { isLate } from '../late.js';
import { followChanges } from './changes.js';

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

  let changes;
  if (form) {
    changes = followChanges(form);
    let known = 0;
    let leaving = false;
    // What the page says of itself, such as an answer with what the server has refused.
    const stated = () => {
      const { changed } = bar.dataset;
      return changed === undefined || changed === '0' ? 0 : Number(changed) || 1;
    };
    const compare = () => {
      const count = Math.max(changes.count(), stated());
      const number = bar.querySelector('[data-part="count"]');
      if (number && !isLate(number)) number.textContent = String(count);
      if (count === known) return;
      known = count;
      bar.toggleAttribute('data-open', count > 0);
      bar.dispatchEvent(
        new CustomEvent('fui:changes', { bubbles: true, detail: { count, changed: count > 0 } }),
      );
    };
    // A picker writes to its field after the event that caused it.
    const soon = () => win.setTimeout(compare);
    const said = ['fui:editor-change', 'fui:color-change', 'fui:file-remove', 'fui:sort'];
    for (const type of ['input', 'change', 'reset', ...said])
      form.addEventListener(type, soon, { signal });
    // After saving without leaving the page.
    bar.addEventListener(
      'fui:saved',
      () => {
        bar.removeAttribute('data-changed');
        changes.save();
        compare();
      },
      { signal },
    );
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
      late. So the form begins with what it holds when all of them have, or when someone first
      touches it.
    */
    const begin = () => {
      changes.begin();
      compare();
    };
    const first = win.setTimeout(begin);
    const touch = () => {
      win.clearTimeout(first);
      if (changes.waits()) changes.bring();
      changes.touch();
      compare();
      for (const type of touches) form.removeEventListener(type, touch, true);
    };
    const touches = ['pointerdown', 'focusin'];
    for (const type of touches) form.addEventListener(type, touch, { signal, capture: true });
    const arrive = async () => {
      await whenReady(form);
      if (signal.aborted) return;
      if (changes.waits()) changes.bring();
      begin();
    };
    // Chrome fills a form in only now, and the components follow in this event. A page that was kept
    // as it was needs nothing.
    win.addEventListener(
      'pageshow',
      ({ persisted }) => {
        if (persisted) leaving = false;
        else win.setTimeout(arrive);
      },
      { signal },
    );
    if (doc.readyState === 'complete') win.setTimeout(arrive);
    win.addEventListener('pagehide', changes.note, { signal });
    doc.addEventListener('visibilitychange', () => doc.hidden && changes.note(), { signal });
    const stating = new win.MutationObserver(compare);
    stating.observe(bar, { attributeFilter: ['data-changed'] });
    signal.addEventListener('abort', () => stating.disconnect());
  }
  return () => {
    life.abort();
    observer.disconnect();
    status.remove();
    changes?.stop();
    if (form) bar.removeAttribute('data-open');
  };
}
