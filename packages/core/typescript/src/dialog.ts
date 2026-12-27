import { followInput } from './by-key.js';
import type { OpenReason } from './events.js';
import { followHeight } from './dialog-height.js';
import { share } from './enhance.js';
import { isLeaving, leaveFirst, stopLeaving } from './leave.js';
import {
  answersEscape,
  askOpen,
  createFocusReturn,
  focusedIn,
  openLayers,
  trackOpen,
} from './overlay-state.js';
import { onSwipe } from './on-swipe.js';

// The value of the button that asked to close, kept for a close that is confirmed later.
const answers = new WeakMap<HTMLDialogElement, string | undefined>();
// Dialogs that wait for their page, with what had the focus in them.
const waiting = new WeakMap<HTMLDialogElement, HTMLElement | null | undefined>();
export const dialogBehavior: import('./enhance.js').Behavior = [
  'dialog[data-fui="dialog"]',
  enhanceDialog,
];

/** Follow a dialog. Each of its controls calls this, and it is mounted only once. */
export const followDialog = (dialog: HTMLDialogElement) => share(dialog, dialogBehavior);

export function openDialog(dialog: HTMLDialogElement) {
  if (dialog.open || !askOpen(dialog, true, 'trigger')) return;
  dialog.returnValue = '';
  dialog.showModal();
}

function askToClose(dialog: HTMLDialogElement, reason: OpenReason, value?: string) {
  answers.set(dialog, value);
  // One on its way out has asked already.
  return isLeaving(dialog) || askOpen(dialog, false, reason);
}

/** Whether a dialog that may close now has to be out before it does. */
const sendOut = (dialog: HTMLDialogElement, value?: string) =>
  leaveFirst(dialog, () => dialog.close(value));

export function closeDialog(
  dialog: HTMLDialogElement,
  value?: string,
  reason: OpenReason = 'close',
) {
  if (dialog.open && askToClose(dialog, reason, value) && !sendOut(dialog, value))
    dialog.close(value);
}

export function isOutside(
  dialog: HTMLDialogElement,
  { target, clientX: x, clientY: y }: Pick<MouseEvent, 'target' | 'clientX' | 'clientY'>,
) {
  if (target !== dialog) return false;
  const { top, right, bottom, left } = dialog.getBoundingClientRect();
  return x < left || x > right || y < top || y > bottom;
}

const sideOf = ({ dataset }: HTMLElement) => dataset.layout === 'sheet' && (dataset.side ?? 'end');

/**
 * Marks the dialogs that another one covers. The value tells a sheet that the one above came from
 * the same side, because it only makes room for that.
 */
function markCovered(doc: Document) {
  const open = openLayers(doc).filter(
    (layer) => layer.matches('dialog:modal') && !isLeaving(layer),
  );
  open.forEach((dialog, index) => {
    const above = open[index + 1];
    if (!above) return dialog.removeAttribute('data-behind');
    const same = sideOf(dialog) && sideOf(dialog) === sideOf(above);
    dialog.dataset.behind = same ? 'sheet' : '';
  });
}

/** A finger pushes a sheet back over the edge it came from, if a click outside may close it too. */
function enableSheetDrag(dialog: HTMLDialogElement, signal: AbortSignal) {
  const win = dialog.ownerDocument.defaultView!;
  // Dims with the distance. An animation, because a variable would restyle all that is in the sheet.
  let dim: Animation | undefined;
  function fade(progress: number) {
    dim ??= dialog.animate?.([{ opacity: 1 }, { opacity: 0 }], {
      pseudoElement: '::backdrop',
      duration: 1000,
      fill: 'both',
    });
    if (!dim) return;
    dim.pause();
    dim.currentTime = progress * 1000;
  }
  function reset() {
    dim?.cancel();
    dim = undefined;
    dialog.style.translate = dialog.style.transitionDuration = '';
    delete dialog.dataset.dragging;
  }
  const allowed = () => sideOf(dialog) && dialog.getAttribute('closedby') === 'any';
  onSwipe(dialog, {
    signal,
    edge({ target, changedTouches: [{ clientX, clientY }] }: TouchEvent) {
      if (!dialog.open || !allowed() || dialog.hasAttribute('data-behind')) return;
      if ((target as HTMLElement).closest<HTMLElement>('dialog, [popover]') !== dialog) return;
      // The backdrop belongs to the dialog too.
      if (isOutside(dialog, { target, clientX, clientY })) return;
      const selection = win.getSelection();
      if (selection!.type === 'Range' && dialog.contains(selection!.anchorNode)) return;
      const side = sideOf(dialog);
      if (side === 'top' || side === 'bottom')
        return { vertical: true, sign: side === 'top' ? -1 : 1 };
      const rtl = win.getComputedStyle(dialog).direction === 'rtl';
      return { vertical: false, sign: (side === 'end') === rtl ? -1 : 1 };
    },
    progress: fade,
    stay() {
      if (!dim?.currentTime) return reset();
      dim.playbackRate = Number(dim.currentTime) / -280;
      dim.play();
      dim.onfinish = reset;
    },
    async dismiss(time, release, agreed) {
      // A dialog that closes reads its styles at once, and by then they have to move the sheet.
      if (time) dialog.style.transitionDuration = time + 'ms';
      release(true);
      closeDialog(dialog, undefined, 'swipe');
      let left = await agreed(() => dialog.open);
      if (left) {
        release(!time);
        await Promise.allSettled(dialog.getAnimations().map(({ finished }) => finished));
        // The page can have opened it again on its way.
        left = !dialog.open;
      }
      if (left) reset();
      else dialog.style.transitionDuration = '';
      return left;
    },
  });
  // Opened again while it was on its way out.
  dialog.addEventListener(
    'fui:open-change',
    ({ target, detail }) => target === dialog && detail.open && reset(),
    { signal },
  );
}

export function followSubmit(
  dialog: HTMLDialogElement,
  signal: AbortSignal,
  allow: (value?: string) => boolean,
) {
  // On the root of the tree, so the page's own submit handlers have their say first.
  dialog.getRootNode().addEventListener(
    'submit',
    (event) => {
      const { target: form, submitter } = event as SubmitEvent & { target: HTMLFormElement };
      const method = submitter?.getAttribute('formmethod') ?? form.getAttribute('method');
      if (event.defaultPrevented || method?.toLowerCase() !== 'dialog') return;
      if (form.closest('dialog') !== dialog || !dialog.open) return;
      if (!allow(submitter?.getAttribute('value') ?? undefined)) event.preventDefault();
    },
    { signal },
  );
}

function enhanceDialog(dialog: HTMLDialogElement) {
  const doc = dialog.ownerDocument;
  const win = doc.defaultView!;
  const life = new AbortController();
  const { signal } = life;
  const focus = createFocusReturn(dialog, signal);
  if (dialog.open) focus.remember();
  let refused = false;
  let pressedOutside = false;
  let escaped = false;
  const report = trackOpen(dialog, {
    isOpen: () => dialog.open && !isLeaving(dialog),
    floats: () => dialog.open,
    show() {
      // Asked for again on its way out.
      if (!dialog.isConnected || (stopLeaving(dialog) && dialog.open)) return;
      focus.remember();
      dialog.returnValue = '';
      dialog.showModal();
      waiting.get(dialog)?.focus({ preventScroll: true });
      waiting.delete(dialog);
    },
    hide() {
      const value = answers.get(dialog);
      if (!sendOut(dialog, value)) dialog.close(value);
    },
    signal,
  });
  // The sheets and the full window have a height of their own.
  const room = dialog.matches('[data-layout], [data-part]') ? undefined : followHeight(dialog);
  let isOpen = false;
  function follow() {
    if (dialog.open === isOpen) return;
    isOpen = dialog.open;
    if (isOpen) room?.start();
    else room?.end();
  }
  follow();
  // What a key does is there at once. A browser without this event lets it play.
  dialog.addEventListener(
    'beforetoggle',
    ({ target }) => target === dialog && followInput(dialog),
    { signal },
  );
  // Observed because older browsers have no event for an opening dialog.
  const observer = new win.MutationObserver((changes) => {
    // What a sheet covers comes back while that is still on its way out.
    if (!changes.some(({ attributeName }) => attributeName === 'open')) return markCovered(doc);
    follow();
    if (dialog.open) focus.remember();
    else {
      stopLeaving(dialog);
      refused = false;
      answers.delete(dialog);
      if (!waiting.has(dialog)) focus.restoreLost();
      dialog.removeAttribute('data-behind');
    }
    report();
    markCovered(doc);
  });
  observer.observe(dialog, { attributeFilter: ['open', 'data-leaving'] });

  dialog.addEventListener(
    'fui:put-away',
    ({ target }) =>
      target === dialog &&
      dialog.open &&
      // One on its way out was closed before that, so it does not come back with its page.
      (isLeaving(dialog) ? sendOut(dialog) && report() : putAway(dialog)),
    { signal },
  );

  // Escape, the back gesture and a click outside arrive here.
  function cancel(event: Event) {
    refused = event.defaultPrevented;
    // The page can have closed it itself by now, so there is nothing left to ask.
    if (refused || !dialog.open) return;
    const allowed = askToClose(dialog, pressedOutside ? 'outside' : 'escape');
    // A script can ask with a value for the dialog, and only the browser knows that one.
    if (allowed && !((pressedOutside || escaped) && sendOut(dialog))) return;
    event.preventDefault();
    refused = !allowed;
  }
  // After all the listeners of the page, also those that came later, because each can refuse.
  dialog.addEventListener(
    'cancel',
    ({ target }) => target === dialog && dialog.addEventListener('cancel', cancel, { once: true }),
    { signal, capture: true },
  );
  // Chrome honors one refusal per interaction, so a second Escape in a row stops here instead.
  win.addEventListener(
    'keydown',
    (event) => {
      escaped = event.key === 'Escape';
      if (!escaped) refused = false;
      if (!refused || !dialog.open || !answersEscape(event, dialog)) return;
      event.preventDefault();
      // Asks everybody again, also those who listen for the event of the browser.
      if (dialog.requestClose) dialog.requestClose();
      else closeDialog(dialog, undefined, 'escape');
    },
    { signal },
  );
  win.addEventListener('keyup', () => (escaped = false), { signal });
  win.addEventListener(
    'pointerdown',
    (event) => {
      refused = false;
      pressedOutside = isOutside(dialog, event);
    },
    { signal },
  );
  // The browser has closed what this click was outside of by now.
  win.addEventListener('click', () => (pressedOutside = false), { signal });
  if (!('closedBy' in win.HTMLDialogElement.prototype)) closeOutside(dialog, signal);
  enableSheetDrag(dialog, signal);
  followSubmit(
    dialog,
    signal,
    (value) => askToClose(dialog, 'close', value) && !sendOut(dialog, value),
  );
  return () => {
    observer.disconnect();
    room?.end();
    life.abort();
    if (dialog.isConnected && dialog.open && !dialog.checkVisibility()) putAway(dialog);
    markCovered(doc);
    // The browser does not return focus when a dialog is removed, open or while it closes.
    if (!dialog.isConnected) focus.restoreLost();
  };
}

/**
 * React keeps a page that it hides, with <Activity> or while a part of it is loading. A dialog that
 * is open in it cannot be seen any more, and would still stop every press on what is there instead.
 * It opens again with its page, so nobody is told that it has closed.
 */
function putAway(dialog: HTMLDialogElement) {
  // The focus can be in a dialog inside this one, which goes away after it.
  const held = focusedIn(dialog);
  const home = held?.closest('dialog');
  if (home && dialog.contains(home)) waiting.set(home, held as HTMLElement);
  if (!waiting.has(dialog)) waiting.set(dialog, undefined);
  const silence = (event: Event) => event.stopImmediatePropagation();
  dialog.addEventListener('close', silence, { capture: true, once: true });
  dialog.close();
  dialog.removeAttribute('data-behind');
}

export function enhanceDialogTrigger(button: HTMLButtonElement) {
  function target() {
    const dialog = (button.getRootNode() as Document | ShadowRoot).getElementById?.(
      button.getAttribute('data-dialog-open')!,
    ) as HTMLDialogElement | null;
    return dialog?.matches('dialog[data-fui="dialog"]') ? dialog : undefined;
  }
  function open() {
    const dialog = target();
    if (!dialog || dialog.open) return;
    // Safari does not focus a pointer-activated button by default. Focus
    // it before opening so the UA returns focus to this invoker on close.
    button.focus({ preventScroll: true });
    openDialog(dialog);
  }
  const dialog = target();
  const unfollow = dialog && followDialog(dialog);
  button.addEventListener('click', open);
  return () => {
    button.removeEventListener('click', open);
    unfollow?.();
  };
}

export function enhanceDialogClose(button: HTMLButtonElement) {
  const target = () => button.closest<HTMLDialogElement>('dialog[data-fui="dialog"]');
  function close() {
    const dialog = target();
    if (dialog) closeDialog(dialog, button.value);
  }
  const dialog = target();
  const unfollow = dialog && followDialog(dialog);
  button.addEventListener('click', close);
  return () => {
    button.removeEventListener('click', close);
    unfollow?.();
  };
}

/**
 * `closedby="any"` lets a click on the backdrop close the dialog. This gives browsers without the
 * attribute the same behavior. It is read at the click, because unsaved input can change it.
 */
function closeOutside(dialog: HTMLDialogElement, signal: AbortSignal) {
  let pressedOutside = false;
  const outside = (event: MouseEvent) =>
    dialog.getAttribute('closedby') === 'any' && isOutside(dialog, event);
  // Both ends of the click must be outside, so a text selection that ends there does not close it.
  dialog.addEventListener('pointerdown', (event) => (pressedOutside = outside(event)), { signal });
  dialog.addEventListener(
    'click',
    (event) => {
      if (pressedOutside && outside(event)) closeDialog(dialog, undefined, 'outside');
      pressedOutside = false;
    },
    { signal },
  );
}
