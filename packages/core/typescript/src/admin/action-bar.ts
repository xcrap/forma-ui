import { byKey } from '../by-key.js';
import { made, whenReady } from '../enhance.js';
import { addStop, KEY } from '../f6.js';
import { isLate } from '../late.js';
import { word } from '../words.js';
import { followChanges, holdBases } from './changes.js';

/**
 * The stylesheet places the bar. This says aloud that it has come, and with `data-show="changes"`
 * it comes and goes with the unsaved changes of the form around it.
 */
export function enhanceActionBar(bar: HTMLElement) {
  const doc = bar.ownerDocument;
  const win = doc.defaultView!;
  const life = new AbortController();
  const { signal } = life;
  addStop(doc, { holder: bar }, signal);
  const named = bar.hasAttribute('aria-keyshortcuts');
  if (!named) bar.setAttribute('aria-keyshortcuts', KEY);
  signal.addEventListener('abort', () => named || bar.removeAttribute('aria-keyshortcuts'));
  // The table counts its rows and says so itself.
  if (bar.dataset.part === 'selection') return () => life.abort();
  const form = bar.dataset.show === 'changes' ? bar.closest('form') : null;
  const tree = bar.getRootNode() as Document | ShadowRoot;
  const status = doc.createElement('span');
  status.dataset.part = 'announcement';
  status.dataset.for = 'action-bar';
  status.setAttribute('role', 'status');
  bar.after(made(status));

  const isShown = () => !bar.hidden && (!form || 'open' in bar.dataset);
  let shown = isShown();
  let last: HTMLElement | undefined;
  /** Before the bar goes, so the focus can go back to the field it came from. */
  function follow() {
    if (shown === isShown()) return;
    shown = !shown;
    const message =
      bar
        .querySelector<HTMLElement>('[data-part="message"]:not([hidden], [aria-hidden="true"])')
        ?.textContent.trim() ?? '';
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
      if (!bar.contains(target as Node)) last = target as HTMLElement;
    },
    { signal },
  );

  let changes: ReturnType<typeof followChanges>;
  if (form) {
    changes = followChanges(form);
    let known = 0;
    let open = false;
    // The form as it was sent last, until the page is left, and the changes that went with it.
    let submitted: SubmitEvent | undefined;
    let gone;
    const sentNote = made(doc.createElement('p'));
    sentNote.dataset.part = 'message';
    // What the page says of itself, such as an answer with what the server has refused.
    const stated = () => {
      const { changed } = bar.dataset;
      return changed === undefined || changed === '0' ? 0 : Number(changed) || 1;
    };
    // Only when it changes, so a page can show the bar for a reason of its own.
    const show = (shown: boolean) => {
      if (open !== shown) bar.toggleAttribute('data-open', (open = shown));
    };
    const compare = (atOnce = byKey()) => {
      bar.toggleAttribute('data-instant', atOnce);
      const now = changes.count();
      const count = Math.max(now.count, stated());
      const quiet = !count && now.isSent;
      const number = bar.querySelector<HTMLElement>('[data-part="count"]');
      if (number && !isLate(number)) number.textContent = String(count);
      if (quiet) {
        sentNote.textContent = word(bar, 'sentLabel');
        if (!sentNote.isConnected) bar.prepend(sentNote);
      } else sentNote.remove();
      bar.toggleAttribute('data-sent', quiet);
      show(quiet || count > 0);
      if (count === known) return;
      known = count;
      bar.dispatchEvent(
        new CustomEvent('fui:changes', { bubbles: true, detail: { count, changed: count > 0 } }),
      );
    };
    // A picker writes to its field after the event that caused it.
    const soon = () => win.setTimeout(compare, 0, byKey());
    const said = ['fui:editor-change', 'fui:color-change', 'fui:file-remove', 'fui:sort'];
    for (const type of ['input', 'change', ...said] as const)
      form.addEventListener(type, soon, { signal });
    form.addEventListener(
      'reset',
      (event) => {
        holdBases(form);
        win.setTimeout(() => {
          if (!event.defaultPrevented) {
            holdBases(form, true);
            changes.reset();
          }
          compare();
        });
      },
      { signal },
    );
    // A page with React that listens for a reset renders in between.
    win.addEventListener('reset', ({ target }) => target === form && holdBases(form), { signal });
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
        submitted = event;
        gone = undefined;
        // Somebody can go on writing until the answer comes.
        win.setTimeout(() => (gone ??= changes.changed()));
      },
      { signal },
    );
    /** The changes that leave with the form, if the page is left that way. */
    const leaving = () => {
      const { submitter: button, defaultPrevented = true } = submitted ?? {};
      const read = (name: string) =>
        button?.getAttribute('form' + name) ?? form.getAttribute(name) ?? '';
      submitted = undefined;
      // A page that answers by itself has prevented it by now. Others open a window for the answer.
      const stays = defaultPrevented || /^dialog$/i.test(read('method'));
      if (stays || !/^(_self|_parent|_top)?$/i.test(read('target'))) return undefined;
      return (gone ??= changes.changed());
    };
    let sending;
    win.addEventListener(
      'beforeunload',
      (event) => {
        sending = leaving();
        if (known && !sending && 'confirmLeave' in bar.dataset) event.preventDefault();
        changes.note();
      },
      { signal },
    );
    win.addEventListener(
      'pagehide',
      () => {
        // An iPhone does not say before that the page is left.
        sending ??= leaving();
        if (sending) {
          changes.send(sending);
          compare();
        }
        sending = undefined;
        changes.note();
      },
      { signal },
    );
    bar.addEventListener('fui:refresh', () => compare(), { signal });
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
    // as it was has all of it.
    win.addEventListener(
      'pageshow',
      ({ persisted }) => (persisted ? compare() : win.setTimeout(arrive)),
      { signal },
    );
    if (doc.readyState === 'complete') win.setTimeout(arrive);
    doc.addEventListener('visibilitychange', () => doc.hidden && changes.note(), { signal });
    const stating = new win.MutationObserver(() => compare());
    stating.observe(bar, { attributeFilter: ['data-changed'] });
    signal.addEventListener('abort', () => stating.disconnect());
  }
  return () => {
    life.abort();
    observer.disconnect();
    status.remove();
    changes?.stop();
    if (form) for (const name of ['data-open', 'data-sent'] as const) bar.removeAttribute(name);
  };
}
