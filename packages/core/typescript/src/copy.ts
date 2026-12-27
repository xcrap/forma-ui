import { byKey } from './by-key.js';
import { part } from './part.js';
import { made } from './enhance.js';
import { clearTick, finish, HINT, say, showTick } from './tick.js';
import { hideOnEscape } from './tip-clock.js';
import { hostFor } from './tips.js';
import { placeHint } from './tooltip.js';
import { word } from './words.js';

const FADE = 300;

const textOf = (element: HTMLElement) =>
  element.matches('input, textarea, select')
    ? (element as HTMLInputElement).value
    : element.innerText.trim();

/** The field that a button stands beside. */
function fieldOf(button: HTMLElement) {
  const box =
    button.closest<HTMLElement>('[data-fui="input-group"], [data-fui="field"]') ??
    button.parentElement;
  return box?.querySelector<HTMLInputElement | HTMLTextAreaElement>(
    'input:not([type="hidden"]), textarea',
  );
}

async function write(win: Window & typeof globalThis, text: string | Promise<string>) {
  const { clipboard } = win.navigator;
  if (typeof text === 'string') return clipboard.writeText(text);
  // Safari has to be asked during the press, also for a text that is still on its way.
  if (!clipboard.write || !win.ClipboardItem) return clipboard.writeText(await text);
  const late = Promise.resolve(text).then((words) => new Blob([words], { type: 'text/plain' }));
  return clipboard.write([new win.ClipboardItem({ 'text/plain': late })]);
}

/** The same words for the eye, over the button until something else happens. */
/** @internal */
export function showHint(button: HTMLElement, words: string, source?: HTMLElement | null) {
  const doc = button.ownerDocument;
  const life = new AbortController();
  const { signal } = life;
  const tip = made(part(doc, 'div', 'tip', words));
  tip.popover = 'manual';
  tip.setAttribute('aria-hidden', 'true');
  // A sentence, where the others are a name, and it is longer in some languages.
  tip.style.whiteSpace = 'normal';
  tip.dir = doc.defaultView!.getComputedStyle(button).direction;
  hostFor(button).append(tip);
  tip.showPopover();
  // Clear of the field that it stands in, and of the text over it that is selected now.
  const field = button.closest<HTMLElement>('[data-fui="input-group"]') ?? button;
  const lines = field.getBoundingClientRect();
  const under = source?.getBoundingClientRect().bottom! <= lines.top;
  placeHint(tip, button, under ? 'bottom' : 'top', { lines });
  const hide = () => {
    if (signal.aborted) return;
    life.abort();
    if (tip.isConnected) tip.hidePopover();
    setTimeout(() => tip.remove(), FADE);
  };
  hideOnEscape(tip, hide, signal);
  for (const type of ['pointerdown', 'copy'] as const)
    doc.addEventListener(type, hide, { signal, capture: true });
  // Selecting a long text can scroll its field, which moves nothing else.
  doc.addEventListener(
    'scroll',
    ({ target }) => (target as HTMLElement).contains(button) && hide(),
    {
      signal,
      capture: true,
      passive: true,
    },
  );
  setTimeout(hide, HINT);
  // An app can take the button away, and the page with it.
  const gone = new MutationObserver(() => button.isConnected || hide());
  gone.observe(doc, { childList: true, subtree: true });
  signal.addEventListener('abort', () => gone.disconnect());
}

/** Selects what could not be copied, so that a key is enough. */
function select(source: HTMLElement) {
  if (source.matches('input, textarea')) {
    source.focus({ preventScroll: true });
    (source as HTMLInputElement).select();
  } else source.ownerDocument.getSelection()!.selectAllChildren(source);
}

/**
 * Copies a text, or the promise of one, and says so at the button. Without a text it takes the one
 * of the element `from`, given as itself or by its id, or else of the field beside the button. That
 * element is selected where the browser refuses. Returns whether it was copied.
 */
export async function copyText(
  button: HTMLElement,
  text?: string | Promise<string>,
  from: Element | string | null | undefined = text ? undefined : fieldOf(button),
) {
  const source =
    typeof from === 'string'
      ? (button.getRootNode() as Document | ShadowRoot).getElementById(from)
      : (from as HTMLElement | null | undefined);
  text ||= (source && textOf(source))!;
  if (!text) return false;
  const atOnce = byKey();
  let copied = true;
  try {
    await write(button.ownerDocument.defaultView!, text);
    text = await text;
  } catch {
    copied = false;
    // A text that never came is the fault of the page, and it hears of it.
    text = await text;
  }
  if (!button.isConnected) return copied;
  // A part of a component has its words from the whole.
  const owner = button.closest<HTMLElement>('[data-fui]') ?? button;
  if (copied) {
    showTick(button, { atOnce });
    say(button, word(owner, 'copiedLabel'));
  } else {
    if (source) select(source);
    const problem = word(owner, source ? 'copySelectedLabel' : 'copyFailedLabel');
    say(button, problem);
    showHint(button, problem, source);
  }
  button.dispatchEvent(new CustomEvent('fui:copy', { bubbles: true, detail: { text, copied } }));
  return copied;
}

/**
 * Shows the tick of a button after its work went well, and says so. `words` is what the button said
 * when it was pressed. It shows none when the button says something else by now, is switched off or
 * was in a dialog that has closed. `atOnce` is for a key: then nothing moves. With `null` for the
 * words it takes away a tick that is still there, because new work has begun.
 */
export function showDone(button: HTMLElement, words: string | null, atOnce = false) {
  if (words === null) clearTick(button);
  else finish(button, words, atOnce);
}

/**
 * A button with `data-copy` copies that text. Without one it copies from the element that
 * `data-copy-from` names, or from the field beside it.
 */
/** @internal */
export function enhanceCopy(button: HTMLButtonElement) {
  function press(event: MouseEvent) {
    if (event.defaultPrevented || button.getAttribute('aria-disabled') === 'true') return;
    copyText(button, button.dataset.copy, button.dataset.copyFrom);
  }
  button.addEventListener('click', press);
  return () => {
    button.removeEventListener('click', press);
    clearTick(button);
  };
}
