import { byKey, followInput } from '../by-key.js';
import { doneClosing, pressSection } from '../closing.js';
import { made } from '../enhance.js';
import type { OpenReason } from '../events.js';
import { focusedIn } from '../focus.js';
import { isDrawn } from '../late.js';
import { curveOf, play, timeOf } from '../motion.js';
import { part } from '../part.js';
import { speak } from '../voice.js';
import { word } from '../words.js';

/** How long the last tick can be seen before the steps fold. */
const REST = 520;
const LABEL = '[data-part="label"]';
const active = ['working', 'waiting'];

// Outlives a mount, because StrictMode repeats that.
const said = new WeakMap<Element, string>();

const wordsOf = (node: Element | null | undefined) =>
  node?.textContent.replace(/\s+/g, ' ').trim() ?? '';
const labelOf = (row: Element | undefined) => row?.querySelector(':scope > ' + LABEL);

/**
 * The steps of an assistant. The page sets `data-state` on the section and on its steps. This says
 * the large changes aloud, tells in one line what goes on, and folds the steps when they are done.
 */
export function enhanceWorkSteps(root: HTMLElement) {
  const details = root.querySelector<HTMLDetailsElement>(':scope > details');
  const summary = details?.querySelector('summary');
  const label = summary?.querySelector<HTMLElement>(LABEL);
  const doc = root.ownerDocument;
  const life = new AbortController();
  const { signal } = life;
  const stateOf = (node: HTMLElement) => node.dataset.state ?? '';
  const find = (name: string) => root.querySelector<HTMLElement>(`:scope > [data-part="${name}"]`);
  const rows = () => Array.from(details?.querySelectorAll('li') ?? []);
  const now = made(part(doc, 'span', 'now'));
  label?.after(now);

  // ---- What can be read
  const wordFor = (state: string) => word(root, (state || 'next') + 'Label');
  function write(node: HTMLElement, text: string) {
    if (node.textContent === text) return;
    node.textContent = text;
    soften(node);
  }
  /** The line says what goes on while the steps are folded, and every step says how it stands. */
  function sync() {
    const all = rows();
    details?.toggleAttribute('data-empty', !all.length);
    const current = all.findLast((row) => active.includes(stateOf(row)));
    write(now, wordsOf(labelOf(current) ?? label));
    for (const row of all) {
      let state = row.querySelector<HTMLElement>(':scope > [data-part="state"]');
      if (!state) labelOf(row)?.after((state = made(part(doc, 'span', 'state'))));
      else if (!state.matches('[data-made]')) continue;
      if (state) state.textContent = wordFor(stateOf(row));
    }
  }

  // ---- What a screen reader hears: the large changes, and never the words of an answer
  function question() {
    const row = rows().findLast((row) => stateOf(row) === state);
    return [labelOf(row), find('ask')?.querySelector('p')].map(wordsOf).filter(Boolean).join(' ');
  }
  function say(words: string) {
    said.set(root, words);
    if (words) speak(root, words);
  }
  const hasAnswer = () => {
    const answer = find('answer');
    return (
      answer?.getAttribute('aria-busy') !== 'true' &&
      !['stopped', 'failed'].includes(answer?.dataset.state ?? state) &&
      Boolean(answer?.firstElementChild || wordsOf(answer))
    );
  };
  function announce() {
    if (state === 'waiting') say(question() || wordsOf(label) || wordFor(state));
    // The answer speaks for itself, when it is there.
    else if (state !== 'done' || !find('answer')) say(wordsOf(label) || wordFor(state));
  }

  // ---- Movement
  /** The time of a fade, and the one in which something settles. */
  const timeFor = (at: 0 | 1) => timeOf(getComputedStyle(now).transitionDuration, at);
  // Only its words, because the mark moves by itself.
  function soften(node: HTMLElement) {
    if (byKey() || !node.checkVisibility()) return;
    play(
      node,
      [{ color: 'color-mix(in srgb, currentColor 50%, transparent)' }, {}],
      timeFor(0),
      'ease-out',
    );
  }
  function arrive(row: HTMLElement) {
    if (byKey() || !details?.open) return;
    const time = timeFor(1);
    const curve = curveOf(getComputedStyle(root), 'ease-settle');
    const options = { delay: time && 90 };
    const from = { opacity: 0, ...(time && { translate: '0 -4px' }) };
    play(row, [from, {}], time || timeFor(0), curve, options);
    if (time)
      for (const [node, pseudoElement] of [
        [labelOf(row), '::before'],
        [row, '::before'],
      ] as const)
        if (node) play(node, [{ scale: 0.2 }, {}], time, curve, { ...options, pseudoElement });
  }

  // ---- Open and closed
  let known = details?.open;
  let reason: OpenReason | undefined;
  let isChosen = false; // Somebody has opened it by hand, so it stays as they want it.
  let hasFolded = false;
  let folding: number | undefined;
  let frame = 0;
  function report() {
    if (!details || details.open === known) return;
    known = details.open;
    root.dispatchEvent(
      new CustomEvent('fui:open-change', { bubbles: true, detail: { open: known, reason } }),
    );
    reason = undefined;
  }
  const isAllowed = (open: boolean) =>
    root.dispatchEvent(
      new CustomEvent('fui:before-open-change', {
        bubbles: true,
        cancelable: true,
        detail: { open, reason },
      }),
    );
  function setOpen(open: boolean) {
    if (!details || details.open === open) return;
    if (open) doneClosing(details);
    else pressSection(details);
    details.open = open;
    report();
  }
  function endFold() {
    clearTimeout(folding);
    cancelAnimationFrame(frame);
    root.removeAttribute('data-folding');
  }
  /** Ends it after two frames that are alike. On a busy page that is later than its times say. */
  function settle(before?: number) {
    const { height } = details!.getBoundingClientRect();
    if (height === before || doc.hidden) endFold();
    else frame = requestAnimationFrame(() => settle(height));
  }
  /** Nobody has opened the steps by hand, and nobody has the focus in them. */
  function isFree() {
    const focused = focusedIn(root);
    const isUsed = focused !== summary && details?.contains(focused);
    return details?.open && !isChosen && !isUsed && rows().length > 0;
  }
  /** An answer waits for this, so that no word moves which somebody has begun to read. */
  function fold() {
    endFold();
    if (!isFree()) return;
    root.setAttribute('data-folding', '');
    folding = setTimeout(() => {
      // Somebody may have gone into them since.
      if (!isFree()) return endFold();
      root.removeAttribute('data-instant');
      if (isAllowed(false)) setOpen(false);
      hasFolded = true;
      folding = setTimeout(settle, details!.open ? 0 : timeFor(1));
    }, REST);
  }
  summary?.addEventListener(
    'click',
    (event) => {
      if (event.defaultPrevented) return;
      const open = !details!.open;
      reason = 'trigger';
      endFold();
      followInput(root);
      isChosen = open;
      hasFolded = false;
      if (isAllowed(open)) pressSection(details!);
      else event.preventDefault();
    },
    { signal },
  );
  // Also when the browser opens it, for a word that somebody searches on the page.
  details?.addEventListener('toggle', report, { signal });
  root.addEventListener(
    'fui:set-open',
    (event) => {
      if (event.target === root) setOpen((event as CustomEvent<{ open: boolean }>).detail.open);
    },
    { signal },
  );

  // ---- Changes of the page
  let state = stateOf(root);
  let asked = question();
  let isReady = hasAnswer();
  /** The app can leave the line to the library, and can write its own at any time. */
  function name(before: string) {
    if (label && !isDrawn(root) && [wordFor(before), ''].includes(wordsOf(label)))
      write(label, wordFor(state));
  }
  function change(before: string) {
    name(before);
    const ask = find('ask');
    followInput(root);
    // The button that had the focus goes away.
    if (ask?.contains(focusedIn(root)) && !['waiting', 'failed'].includes(state))
      summary?.focus({ preventScroll: true });
    if (state === 'done') fold();
    else {
      endFold();
      if (active.includes(state) && !active.includes(before)) {
        isChosen = false;
        if (hasFolded && isAllowed(true)) setOpen(true);
        hasFolded = false;
      }
    }
  }
  const observer = new MutationObserver((records) => {
    const before = state;
    state = stateOf(root);
    const changed = new Set<HTMLElement>();
    for (const { type, target, addedNodes } of records) {
      // The words of an answer come many times a second.
      if (type === 'attributes' || !details?.contains(target)) continue;
      const element = target.nodeType === 1 ? (target as HTMLElement) : target.parentElement;
      const host = element?.closest<HTMLElement>(LABEL);
      if (host) changed.add(host);
      else if (element?.matches('ol'))
        for (const node of addedNodes) if (node.nodeType === 1) arrive(node as HTMLElement);
    }
    if (state !== before) change(before);
    for (const node of changed) soften(node);
    if (details && records.some(({ target }) => target === root || details.contains(target)))
      sync();
    const words = question();
    if (state !== before || (state === 'waiting' && words !== asked)) announce();
    asked = words;
    const wasReady = isReady;
    isReady = hasAnswer();
    if (isReady && !wasReady) say(wordFor('answer'));
    // What was written here is no news.
    observer.takeRecords();
  });
  name(state);
  sync();
  // Steps that came with the page are read with it. Those that somebody has asked for are news.
  const isNews = doc.defaultView?.navigator.userActivation?.hasBeenActive !== false;
  if (isNews && active.includes(state) && !said.has(root)) announce();
  observer.observe(root, {
    subtree: true,
    childList: true,
    characterData: true,
    attributeFilter: ['data-state', 'aria-busy'],
  });
  return () => {
    life.abort();
    observer.disconnect();
    endFold();
    if (details) {
      doneClosing(details);
      details.removeAttribute('data-empty');
    }
    for (const node of [now, ...root.querySelectorAll('li > [data-part="state"][data-made]')])
      node.remove();
  };
}
