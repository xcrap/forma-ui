import { followInput } from '../by-key.js';
import { composing } from '../composing.js';
import { made } from '../enhance.js';
import type { OpenReason } from '../events.js';
import { focusAfter, focusedIn } from '../focus.js';
import { curveOf, play, timeOf } from '../motion.js';
import { onSwipe } from '../on-swipe.js';
import { word } from '../words.js';

/** A mouse that only passes by opens nothing, and one that slips off for a moment closes nothing. */
const ENTERS = 70;
const LEAVES = 180;
const CONTROLS = 'a[href], button, input, select, textarea, label, summary';

/**
 * Notices that lie on each other. A mouse fans them out while it is there, and a press keeps them
 * open. The styles move them, and this tells them how tall each one is. It asks with a cancelable
 * `fui:before-open-change` and reports with `fui:open-change`. A notice that is dismissed sends a
 * cancelable `fui:dismiss` from its `<li>`, and is then hidden.
 */
export function enhanceCardPile(pile: HTMLElement) {
  const root = pile as HTMLDetailsElement;
  const list = root.querySelector<HTMLElement>(':scope > ul');
  const head = root.querySelector<HTMLElement>(':scope > summary');
  if (!list || !head) return () => {};
  const doc = root.ownerDocument;
  const win = doc.defaultView!;
  const life = new AbortController();
  const { signal } = life;
  const style = win.getComputedStyle(root);
  let rows: HTMLElement[] = [];
  let shown = root.open;
  let reason: OpenReason | undefined;
  // Safari may open it in a task of its own, when nobody knows any more that a key was behind it.
  let isKnown = false;
  let timer: number | undefined;
  let tapped = false;
  // When each of those that are hidden began to fade.
  const went = new Map<HTMLElement, number>();
  const swipes = new WeakSet<HTMLElement>();

  const less = made(doc.createElement('span'));
  less.dataset.part = 'less';
  // That it is open says the browser already.
  less.setAttribute('aria-hidden', 'true');
  less.textContent = word(root, 'lessLabel');
  head.append(less);

  const isSpread = () => root.open || root.hasAttribute('data-fan');
  const rowOf = (node: EventTarget | null) => rows.find((row) => row.contains(node as Node));
  const cardOf = (row: HTMLElement) => row.firstElementChild as HTMLElement;
  function settle({ style }: HTMLElement) {
    style.translate = style.transitionDuration = '';
  }

  function write(element: HTMLElement, values: Record<string, string | number>) {
    for (const name in values) element.style.setProperty('--_' + name, String(values[name]));
  }
  /** Says where each one lies. What is covered cannot be reached. */
  function arrange() {
    const heights = rows.map((row) => row.offsetHeight);
    const gap = parseFloat(win.getComputedStyle(list!).rowGap) || 0;
    let y = 0;
    for (const [at, row] of rows.entries()) {
      write(row, { i: at, n: rows.length, y: y + 'px', h: heights[at] + 'px' });
      y += heights[at] + gap;
    }
    write(list!, {
      n: rows.length,
      front: (heights[0] ?? 0) + 'px',
      all: Math.max(0, y - gap) + 'px',
    });
    cover();
    less.hidden = rows.length < 2;
    root.toggleAttribute('data-empty', !rows.length);
    // In place, because the text belongs to React there.
    const count = head!.querySelector(':scope > [data-part="count"]')?.firstChild as Text | null;
    if (count && count.data !== String(rows.length)) count.data = String(rows.length);
  }
  function cover() {
    const focus = focusedIn(root);
    for (const [at, row] of rows.entries()) {
      row.inert = at > 0 && !isSpread();
      if (row.inert && row.contains(focus)) head!.focus({ preventScroll: true });
    }
  }
  function look() {
    for (const row of rows) sizes.unobserve(row);
    rows = (Array.from(list!.children) as HTMLElement[]).filter(
      (row) => !row.hidden && !row.hasAttribute('data-made'),
    );
    for (const row of rows) {
      sizes.observe(row);
      // It is back, also from where a finger had pushed it.
      if (went.delete(row)) settle(cardOf(row));
      if (swipes.has(row) || !row.querySelector(':scope > [data-part="dismiss"]')) continue;
      swipes.add(row);
      followFinger(row);
    }
    arrange();
  }

  // ---- Open and closed
  function ask(open: boolean, why?: OpenReason) {
    reason = why;
    followInput(root);
    const detail = { open, reason: why };
    return (isKnown = root.dispatchEvent(
      new CustomEvent('fui:before-open-change', { bubbles: true, cancelable: true, detail }),
    ));
  }
  function follow() {
    if (!isKnown) followInput(root);
    isKnown = false;
  }
  function fan(on: boolean) {
    if (on === root.hasAttribute('data-fan')) return;
    root.removeAttribute('data-instant');
    root.toggleAttribute('data-opening', on);
    root.toggleAttribute('data-fan', on);
    cover();
  }
  const later = (on: boolean, wait: number) => {
    win.clearTimeout(timer);
    timer = win.setTimeout(fan, wait, on);
  };
  list.addEventListener(
    'pointerover',
    ({ pointerType, buttons }) => pointerType === 'mouse' && !buttons && later(true, ENTERS),
    { signal },
  );
  list.addEventListener('pointerleave', () => later(false, LEAVES), { signal });
  head.addEventListener(
    'click',
    (event) => {
      win.clearTimeout(timer);
      if (!event.defaultPrevented && !ask(!root.open, 'trigger')) event.preventDefault();
    },
    { signal },
  );
  root.addEventListener(
    'keydown',
    (event) => {
      if (event.key !== 'Escape' || event.defaultPrevented || !isSpread()) return;
      // It belongs to what has opened from a notice, and to an input method.
      if (composing(event) || root.querySelector(':popover-open, dialog:modal')) return;
      event.preventDefault();
      fan(false);
      followInput(root);
      if (root.open && ask(false, 'escape')) root.open = false;
      if (focusedIn(root) !== head && !root.open) head.focus({ preventScroll: true });
    },
    { signal },
  );

  // ---- One that is dismissed
  function dismiss(row: HTMLElement) {
    followInput(root);
    const allowed = row.dispatchEvent(
      new CustomEvent('fui:dismiss', { bubbles: true, cancelable: true }),
    );
    if (allowed) isKnown = row.hidden = true;
    return allowed;
  }
  list.addEventListener(
    'click',
    (event) => {
      const target = event.target as HTMLElement;
      const row = rowOf(target);
      tapped = (event as PointerEvent).pointerType === 'touch';
      if (row && target.closest('[data-part="dismiss"]')?.parentElement === row) dismiss(row);
      // Keys press the title. A hand may press anywhere on the pile.
      else if (!root.open && rows.length > 1 && !target.closest(CONTROLS) && ask(true, 'trigger'))
        root.open = true;
    },
    { signal },
  );
  /** A finger pushes one out, against the way of the text. */
  function followFinger(row: HTMLElement) {
    const card = cardOf(row);
    let sign = -1;
    onSwipe(card, {
      signal,
      edge() {
        sign = style.direction === 'rtl' ? 1 : -1;
        return { vertical: false, sign };
      },
      dismiss(time, release) {
        release(true);
        if (time) {
          card.style.transitionDuration = time + 'ms';
          card.style.translate = sign * 110 + '%';
        }
        const isGone = dismiss(row);
        if (!isGone) settle(card);
        return isGone;
      },
    });
  }
  /** The page has taken it away, and a copy still fades where it was. The page may put it back. */
  function fade(row: HTMLElement) {
    const past = performance.now() - (went.get(row) ?? performance.now());
    went.delete(row);
    row.hidden = false;
    const copy = made(row.cloneNode(true) as HTMLElement);
    settle(cardOf(row));
    const time = timeOf(style.transitionDuration);
    if (past >= time) return;
    copy.inert = true;
    list!.append(copy);
    const run = play(copy, { opacity: [1, 0] }, time, curveOf(style, 'ease'), { fill: 'both' });
    run.currentTime = past;
    run.onfinish = () => copy.remove();
  }

  // The notice that has the focus, or had it when it was taken out of the page.
  let held: HTMLElement | undefined;
  list.addEventListener('focusin', ({ target }) => (held = rowOf(target)), { signal });
  list.addEventListener(
    'focusout',
    () =>
      queueMicrotask(() => {
        if (held?.isConnected && !held.contains(focusedIn(root))) held = undefined;
      }),
    { signal },
  );
  /** The focus goes to the next one, and after the last one on in the page. */
  function handFocusOn(at: number) {
    held = undefined;
    // A tap would open the keyboard of a phone if that is a text field.
    if (tapped) return;
    if (!rows.length) return focusAfter(root);
    const next = rows[at] ?? rows.at(-1)!;
    const control = next.inert ? null : next.querySelector<HTMLElement>(CONTROLS);
    (control ?? head!).focus({ preventScroll: true });
  }
  const changes = new win.MutationObserver((all) => {
    const isList = all.some(({ type, target }) =>
      type === 'childList' ? target === list : target.parentElement === list,
    );
    if (isList) {
      const before = rows;
      follow();
      root.removeAttribute('data-opening');
      const isInstant = root.hasAttribute('data-instant');
      if (!isInstant) for (const row of before) if (row.hidden) went.set(row, performance.now());
      look();
      const gone = all.flatMap(({ removedNodes }) => Array.from(removedNodes) as HTMLElement[]);
      for (const row of isInstant ? [] : gone)
        if (!row.isConnected && (before.includes(row) || went.has(row))) fade(row);
      if (held && !rows.includes(held)) handFocusOn(before.indexOf(held));
    }
    if (root.open === shown) return;
    shown = root.open;
    follow();
    root.toggleAttribute('data-opening', shown);
    // From here on it is open, or the press that closed it still has the pointer on it.
    root.removeAttribute('data-fan');
    win.clearTimeout(timer);
    cover();
    const detail = { open: shown, reason };
    reason = undefined;
    root.dispatchEvent(new CustomEvent('fui:open-change', { bubbles: true, detail }));
  });
  // Another width or other words, which the page has laid out anew already.
  const sizes = new win.ResizeObserver(() => {
    if (rows.every((row) => row.offsetHeight + 'px' === row.style.getPropertyValue('--_h'))) return;
    root.setAttribute('data-instant', '');
    arrange();
  });
  // Nothing moves because the script has come. Before it, the ones below the first have no height.
  root.setAttribute('data-instant', '');
  root.setAttribute('data-ready', '');
  look();
  changes.observe(root, { childList: true, subtree: true, attributeFilter: ['open', 'hidden'] });

  return () => {
    life.abort();
    changes.disconnect();
    sizes.disconnect();
    win.clearTimeout(timer);
    less.remove();
    for (const name of ['ready', 'instant', 'fan', 'opening', 'empty'])
      root.removeAttribute('data-' + name);
    for (const row of [list, ...rows]) {
      row.inert = false;
      for (const name of ['i', 'n', 'y', 'h', 'front', 'all'])
        row.style.removeProperty('--_' + name);
    }
  };
}
