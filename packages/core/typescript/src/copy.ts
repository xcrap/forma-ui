import { part } from './part.js';
import { made } from './enhance.js';
import { hideOnEscape } from './tip-clock.js';
import { hostFor } from './tips.js';
import { placeHint } from './tooltip.js';
import { word } from './words.js';

/** How long the answer stays, in milliseconds. Words to read stay longer than a tick. */
const SHOWN = 2000;
const HINT = 4000;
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

const ticks = new WeakMap<HTMLElement, number>();

function clearTick(button: HTMLElement) {
  clearTimeout(ticks.get(button));
  ticks.delete(button);
  button.removeAttribute('data-tick');
  for (const side of ['left', 'top', 'size']) button.style.removeProperty('--_tick-' + side);
}

/** A tick in the place of the icon, or of the words where there is none. Nothing changes its size. */
function showTick(button: HTMLElement) {
  clearTimeout(ticks.get(button));
  const frame = button.getBoundingClientRect();
  const icon = button.querySelector(':scope > :is([data-fui="icon"], svg)');
  if (icon) {
    const box = icon.getBoundingClientRect();
    // The button can still be on its way back from the press, a little smaller than it is.
    const scale = frame.width / button.offsetWidth;
    const place = {
      left: (box.left - frame.left) / scale - button.clientLeft,
      top: (box.top - frame.top) / scale - button.clientTop,
      size: box.width / scale,
    };
    for (const [side, value] of Object.entries(place))
      button.style.setProperty('--_tick-' + side, value + 'px');
  }
  // Drawn once without the tick, so there is something to fade from.
  button.dataset.tick ??= 'off';
  void button.offsetWidth;
  button.dataset.tick = 'on';
  const leave = () => {
    button.dataset.tick = 'off';
    ticks.set(button, setTimeout(clearTick, FADE, button));
  };
  ticks.set(button, setTimeout(leave, SHOWN));
}

let last: string | undefined;
/** Says it to who listens. What changes inside of a button is not always read out. */
function say(button: HTMLElement, words: string) {
  const host = hostFor(button);
  let voice = host.querySelector<HTMLElement>(
    ':scope > [data-part="announcement"][data-for="copy"]',
  );
  if (!voice) {
    voice = made(part(button.ownerDocument, 'div', 'announcement'));
    voice.dataset.for = 'copy';
    voice.setAttribute('role', 'status');
    host.append(voice);
  }
  // The same words a second time are only read out when something about them is new.
  last = words === last ? words + '\u00a0' : words;
  const said = last;
  voice.textContent = '';
  setTimeout(() => (voice.textContent = said), 50);
  setTimeout(() => voice.textContent === said && (voice.textContent = ''), HINT);
}

/** The same words for the eye, over the button until something else happens. */
function showHint(button: HTMLElement, words: string, source?: HTMLElement | null) {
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
    showTick(button);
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
