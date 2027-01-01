import { byKey } from './by-key.js';
import type { Detail } from './events.js';
import { clearTick, finish } from './tick.js';

interface Run {
  button?: HTMLButtonElement;
  leaves?: boolean;
  /** What the button said when it was pressed. */
  words?: string | null;
}

/** A button says that it is working. It keeps its width, its name and the focus. */
export function showBusy(button: Element, busy: boolean) {
  for (const name of ['aria-busy', 'aria-disabled'])
    if (busy) button.setAttribute(name, 'true');
    else button.removeAttribute(name);
}

/**
 * Asks the page with a cancelable event that takes promises in `detail.waitUntil()`. Returns those
 * promises, or nothing when the page has prevented the event.
 */
export function askForWork<Type extends 'fui:action' | 'fui:confirm' | 'fui:swipe-action'>(
  element: Element,
  type: Type,
  detail?: Omit<Detail<Type>, 'waitUntil'>,
) {
  const work: Promise<unknown>[] = [];
  const waitUntil: Detail<'fui:action'>['waitUntil'] = (promise) => void work.push(promise);
  const event = new CustomEvent(type, {
    bubbles: true,
    cancelable: true,
    detail: { ...detail, waitUntil },
  });
  return element.dispatchEvent(event) ? work : undefined;
}

/** Waits until all of the work is over, and returns what went wrong. */
export async function failuresOf(work: Promise<unknown>[]): Promise<unknown[]> {
  const results = await Promise.allSettled(work);
  return results.filter((result) => result.status === 'rejected').map(({ reason }) => reason);
}

// The answer to a form comes to this page, unless its target is another window.
const HERE = ['', '_self', '_parent', '_top'];

/**
 * A form or a button with `data-busy="auto"` is busy by itself: from a real submit until the next
 * page is here, or until the promises are over that a listener of `fui:action` hands to
 * `detail.waitUntil()`. Until then nothing is sent a second time. With `data-done-tick` the button
 * shows a tick for a moment when all of them went well. The page has to ask for it, because a
 * promise whose error it catches itself looks the same as one that went well.
 */
export function enhanceBusy(root: HTMLFormElement | HTMLButtonElement) {
  const { ownerDocument: doc } = root;
  const win = doc.defaultView!;
  const tree = root.getRootNode();
  const isForm = root.matches('form');
  const life = new AbortController();
  const { signal } = life;
  // A form can say it for all of its buttons, or one of them for itself.
  const ticks = (button: HTMLElement) =>
    [root, button].some(({ dataset }) => (dataset.doneTick ?? 'false') !== 'false');
  let running: Run | undefined;

  function begin(button?: HTMLButtonElement): Run {
    running = { button, words: button?.textContent };
    if (button) {
      // Pressed again while the tick is there.
      clearTick(button);
      button.toggleAttribute('data-instant', byKey());
      showBusy(button, true);
    }
    return running;
  }
  function end(run = running) {
    if (!run || run !== running) return;
    if (run.button) {
      showBusy(run.button, false);
      run.button.removeAttribute('data-instant');
    }
    running = undefined;
  }
  /** Lets the page do it. Says whether it leaves the work to the browser. */
  function ask(button?: HTMLButtonElement) {
    const work = askForWork(root, 'fui:action', { button });
    if (!work?.length) return Boolean(work);
    const run = begin(button);
    const atOnce = byKey();
    failuresOf(work).then((failures) => {
      const isMine = run === running;
      end(run);
      if (isMine && !failures.length && run.button && ticks(run.button))
        finish(run.button, run.words, atOnce);
      // Nobody else has heard of these.
      for (const reason of failures) reportError(reason);
    });
    return false;
  }

  // Caught on the way down, so nobody hears of a second press or a second submit.
  root.addEventListener(
    'click',
    (event) => {
      if (!running?.button?.contains(event.target as Node | null)) return;
      event.preventDefault();
      event.stopImmediatePropagation();
    },
    { signal, capture: true },
  );
  tree.addEventListener(
    'submit',
    (event) => {
      if (!running || event.target !== (isForm ? root : (root as HTMLButtonElement).form)) return;
      event.preventDefault();
      event.stopImmediatePropagation();
    },
    { signal, capture: true },
  );
  // Last in line, because everybody on the way may still stop it.
  (tree === doc ? win : tree).addEventListener(
    'submit',
    (event) => {
      const { target: form, submitter } = event as SubmitEvent & {
        target: HTMLFormElement;
        submitter: HTMLButtonElement | null;
      };
      if (event.defaultPrevented || (isForm ? form !== root : submitter !== root)) return;
      // The form around it takes care of this one.
      if (!isForm && form.matches('[data-busy="auto"]')) return;
      const button =
        submitter ??
        Array.from(form.elements as HTMLCollectionOf<HTMLButtonElement>).find(
          ({ type }) => type === 'submit',
        );
      if (!ask(button)) return event.preventDefault();
      const option = (name: string) =>
        (
          submitter?.getAttribute('form' + name) ??
          Element.prototype.getAttribute.call(form, name) ??
          ''
        ).toLowerCase();
      // This one closes a dialog, and nothing is on its way.
      if (option('method') === 'dialog' || !HERE.includes(option('target'))) return;
      const run = begin(button);
      run.leaves = true;
      // Someone who listens even later can still stop it.
      win.setTimeout(() => event.defaultPrevented && end(run));
    },
    { signal },
  );
  if (!isForm)
    root.addEventListener(
      'click',
      (event) => {
        if (
          !event.defaultPrevented &&
          !(root.type === 'submit' && (root as HTMLButtonElement).form)
        )
          ask(root as HTMLButtonElement);
      },
      { signal },
    );
  // Back on the page, which the browser has kept as it was.
  win.addEventListener('pageshow', ({ persisted }) => persisted && end(), { signal });
  // The reader has stopped it. After an answer that is a file, no browser says anything.
  win.navigation?.addEventListener('navigateerror', () => running?.leaves && end(), { signal });
  return () => {
    life.abort();
    if (running?.button) clearTick(running.button);
    end();
  };
}
