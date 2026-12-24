import { composing } from '../composing.js';
import { closeDialog, followDialog } from '../dialog.js';

// A phrase is often a name someone else typed. Extra spaces and the way an accent is stored do
// not show on the page, so nobody can be asked to match them.
const plain = (text) => text.normalize('NFC').replace(/\s+/g, ' ').trim();

/**
 * A decision to make before anything else. dialog.js opens and cancels it. Confirming dispatches
 * a cancelable `fui:confirm` from the root: pass promises to `detail.waitUntil()` to hold the
 * dialog open and busy until all the work is done, and open with its error if any of it fails.
 */
export function enhanceAlertDialog(root) {
  const dialog = root.querySelector('dialog');
  if (!dialog) return () => {};
  const life = new AbortController();
  const { signal } = life;
  // The content can hold a dialog with parts of its own.
  const own = (selector) =>
    Array.from(dialog.querySelectorAll(selector)).find((node) => node.closest('dialog') === dialog);
  const part = (name) => own(`[data-part="${name}"]`);
  const phrase = () => own('input[data-phrase]');
  let busy = false;
  // Counts the times it opened or closed. Work that began before the last one answers nothing here.
  let turn = 0;

  function showError(shown) {
    const error = part('error');
    if (error) error.hidden = !shown;
  }
  function checkPhrase() {
    const field = phrase();
    if (field) part('confirm').disabled = plain(field.value) !== plain(field.dataset.phrase);
  }
  function setBusy(value) {
    if (value === busy) return;
    busy = value;
    const confirm = part('confirm');
    for (const name of ['aria-busy', 'aria-disabled']) {
      if (value) confirm.setAttribute(name, 'true');
      else confirm.removeAttribute(name);
    }
    const cancel = part('cancel');
    if (cancel) cancel.disabled = value;
  }

  function begin() {
    turn += 1;
    setBusy(false);
    if (!dialog.open) return;
    dialog.returnValue = '';
    const field = phrase();
    if (field) field.value = '';
    checkPhrase();
    showError(false);
    (field ?? part('cancel'))?.focus();
  }
  // Attributes are observed because older browsers have no event for an opening dialog.
  const observer = new MutationObserver(begin);
  observer.observe(dialog, { attributes: true, attributeFilter: ['open'] });
  // It can be open already, and the phrase guards it from the start.
  if (dialog.open) begin();

  async function finish(work) {
    const asked = turn;
    showError(false);
    setBusy(true);
    const results = await Promise.allSettled(work);
    const failures = results.filter(({ status }) => status === 'rejected');
    const waiting = !signal.aborted && asked === turn;
    if (waiting) {
      setBusy(false);
      if (!failures.length) closeDialog(dialog, 'confirm');
      else if (part('error')) return showError(true);
    }
    // With nowhere to show it, a failure still has to reach someone.
    for (const { reason } of failures) reportError(reason);
  }
  function confirm() {
    checkPhrase();
    if (busy || part('confirm').disabled) return;
    const work = [];
    const event = new CustomEvent('fui:confirm', {
      bubbles: true,
      cancelable: true,
      detail: {
        waitUntil(promise) {
          work.push(promise);
        },
      },
    });
    if (!root.dispatchEvent(event)) return;
    if (work.length) finish(work);
    else closeDialog(dialog, 'confirm');
  }

  dialog.addEventListener(
    'click',
    (event) => {
      if (part('confirm')?.contains(event.target)) confirm();
    },
    { signal },
  );
  dialog.addEventListener('input', checkPhrase, { signal });
  dialog.addEventListener(
    'keydown',
    (event) => {
      // Enter must not submit a form around the dialog.
      if (event.key !== 'Enter' || composing(event) || event.target !== phrase()) return;
      event.preventDefault();
      confirm();
    },
    { signal },
  );
  // Caught on the way down, so an owner is not even asked to close while the work runs.
  root.addEventListener(
    'fui:before-open-change',
    (event) => {
      if (!busy || event.target !== dialog || event.detail.open) return;
      event.preventDefault();
      event.stopPropagation();
    },
    { signal, capture: true },
  );
  const unfollow = followDialog(dialog);
  return () => {
    observer.disconnect();
    unfollow();
    if (busy) setBusy(false);
    life.abort();
  };
}
