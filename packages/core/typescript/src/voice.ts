import { made } from './enhance.js';
import { around } from './focus.js';

/** After the name of a control that has just taken focus. */
const WAIT = 500;
const STAYS = 5000;
const voices = new WeakMap<Element, HTMLDivElement>();

/**
 * Reads words out, for a change somewhere else than the focus. Safari and Firefox cannot be told
 * directly. There a live region says them, which has to be on the page before its words are, and
 * inside of the open dialog, because everything outside of it is silent.
 */
export function speak(node: Element & { ariaNotify?: (words: string) => void }, words: string) {
  if ('ariaNotify' in node) return node.ariaNotify!(words);
  const doc = node.ownerDocument;
  const host = around(node).find((place) => place.matches?.('dialog:modal')) ?? doc.body;
  let voice = voices.get(host);
  if (!voice?.isConnected) {
    voice = made(doc.createElement('div'));
    voice.dataset.part = 'speaker';
    voice.setAttribute('aria-live', 'polite');
    voice.style.cssText =
      'position:fixed;inline-size:1px;block-size:1px;overflow:hidden;clip-path:inset(50%)';
    voices.set(host, voice);
    host.append(voice);
  }
  // A line for each, so that two at the same time are both read.
  const line = doc.createElement('p');
  line.textContent = words;
  setTimeout(() => {
    voice.append(line);
    setTimeout(() => line.remove(), STAYS);
  }, WAIT);
}
