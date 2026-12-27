import { byKey } from '../by-key.js';
import { applyDirectionIcon } from '../direction-icon.js';
import { curveOf } from '../motion.js';
import { moveNode } from '../move.js';
import { focusedIn } from '../focus.js';
import { watchFade } from '../reveal.js';
import { word } from '../words.js';
import { enableCardDrag } from './card-drag.js';

interface Move {
  card: string;
  before: string | null;
  to: string;
  title?: string;
  list: HTMLElement;
}
interface Held {
  name?: string;
  stop: number;
  byKey: boolean;
  list?: HTMLElement | null;
  next?: Element | null;
}

export function enhanceKanban(root: HTMLElement) {
  const doc = root.ownerDocument;
  const win = doc.defaultView!;
  const life = new AbortController();
  const { signal } = life;
  // What has been asked for, by the name of each card.
  const pending = new Map<string, Move>();
  let held: Held | undefined;
  const lanes = () => Array.from(root.querySelectorAll<HTMLElement>('[data-lane]'));
  /**
   * What the theme and the person's settings allow, read from the first transition of a lane. What a
   * key does, such as Escape in the middle of a drag, is there at once.
   */
  const timing = () => {
    const style = win.getComputedStyle(lanes()[0] ?? root);
    return {
      duration: byKey() ? 0 : parseFloat(style.transitionDuration) * 1000 || 0,
      easing: curveOf(style, 'ease-settle'),
    };
  };

  function refresh() {
    const columns = lanes();
    for (const [index, lane] of columns.entries()) {
      const cards = Array.from(lane.querySelectorAll<HTMLElement>('[data-card]'));
      const count = lane.querySelector<HTMLElement>('[data-part="count"]');
      const limit = Number(lane.dataset.limit);
      const text = cards.length + (limit ? ' / ' + limit : '');
      if (count && count.textContent !== text) count.textContent = text;
      lane.toggleAttribute('data-over', limit > 0 && cards.length > limit);
      for (const [place, card] of cards.entries()) {
        const states = {
          previous: index === 0,
          next: index === columns.length - 1,
          up: place === 0,
          down: place === cards.length - 1,
        };
        for (const [direction, disabled] of Object.entries(states)) {
          const button = card.querySelector<HTMLElement>('[data-move="' + direction + '"]');
          applyDirectionIcon(button, direction);
          button?.setAttribute('aria-disabled', String(disabled));
        }
      }
    }
  }

  // React consumers can own the reorder, and render it later. Announce only after the requested
  // card is actually at its destination, whether moved natively or rendered.
  function arrive() {
    const said = Array.from(pending.values(), arrived).filter(Boolean);
    const status = root.querySelector<HTMLElement>('[data-part="announcement"]');
    if (said.length && status) status.textContent = said.join(' ');
  }
  /** The sentence about a card that is where it was asked to be. */
  function arrived({ card, before, to, title, list }: Move) {
    const moved = Array.from(list.children as HTMLCollectionOf<HTMLElement>).find(
      (item) => item.dataset.card === card,
    );
    let after = moved?.nextElementSibling as HTMLElement | null;
    // Another one can have come after it in the meantime.
    while (after && after.dataset.card !== before && pending.has(after.dataset.card!))
      after = after.nextElementSibling as HTMLElement | null;
    if (!moved || (after?.dataset.card ?? null) !== before) return;
    pending.delete(card);
    const name =
      moved.getAttribute('aria-label') ??
      moved.querySelector<HTMLElement>('[data-part="title"]')?.textContent ??
      card;
    refresh();
    const lane = list.closest<HTMLElement>('[data-over]');
    const over = lane ? ', ' + word(root, 'overLabel', { limit: lane.dataset.limit }) : '';
    const cards = Array.from(list.querySelectorAll<HTMLElement>('[data-card]'));
    const place = { name, place: cards.indexOf(moved) + 1, count: cards.length, lane: title || to };
    return word(root, 'movedLabel', place) + over;
  }

  const cardNamed = (name: string) =>
    Array.from(root.querySelectorAll<HTMLElement>('[data-card]')).find(
      (card) => card.dataset.card === name,
    );

  /** What can hold the focus in a card, in an order that a new drawing of the card has as well. */
  const stops = (card: HTMLElement) =>
    Array.from(card.querySelectorAll<HTMLElement>('a[href], button, summary, input'));

  /**
   * The focus stays in a card that was moved with its buttons. An app may take the card out of the
   * page and draw a new one in the other lane, at once or after its server has answered. The page
   * only scrolls after a key, and no further than it must.
   */
  function keepFocus() {
    if (!held) return;
    const card = cardNamed(held.name!);
    if (!card) return void (held = undefined);
    const active = focusedIn(root);
    if (!active || active === doc.body) stops(card)[held.stop]?.focus({ preventScroll: true });
    if (card.parentElement === held.list && card.nextElementSibling === held.next) return;
    held.list = card.parentElement;
    held.next = card.nextElementSibling;
    if (held.byKey)
      card.scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: 'instant' });
  }
  function hold(card: HTMLElement, button: HTMLElement, byKey: boolean) {
    // Safari leaves a clicked button without focus, and Tab would start from the top of the page.
    if (focusedIn(root) !== button) button.focus({ preventScroll: true });
    held = { name: card.dataset.card, stop: stops(card).indexOf(button), byKey };
    held.list = card.parentElement;
    held.next = card.nextElementSibling;
  }
  // Whoever goes on to something else is not called back.
  doc.addEventListener('pointerdown', () => (held = undefined), { signal, capture: true });
  doc.addEventListener(
    'focusin',
    (event) => {
      if (!held) return;
      const [target] = event.composedPath();
      const card = (target as HTMLElement).closest?.<HTMLElement>('[data-card]');
      if (card?.dataset.card === held.name && root.contains(card))
        held.stop = stops(card!).indexOf(target as HTMLElement);
      else held = undefined;
    },
    { signal, capture: true },
  );

  /** Ask for a move. False when the card already is at that place. */
  function move(card: HTMLElement, lane: HTMLElement, before?: Element | null) {
    const from = card.closest<HTMLElement>('[data-lane]');
    const list = lane?.querySelector<HTMLElement>('[data-part="cards"]');
    if (!list || before === card || (from === lane && card.nextElementSibling === before))
      return false;
    const detail = {
      card: card.dataset.card!,
      from: from!.dataset.lane!,
      to: lane.dataset.lane!,
      before: (before as HTMLElement | null)?.dataset.card ?? null,
    };
    pending.set(detail.card, {
      ...detail,
      title: lane.querySelector<HTMLElement>('header > :is(h2, h3, h4)')?.textContent,
      list,
    });
    const event = new CustomEvent('fui:kanban-move', { bubbles: true, cancelable: true, detail });
    if (root.dispatchEvent(event)) {
      const active = focusedIn(root);
      const focus = card.contains(active) ? (active as HTMLElement) : undefined;
      // Chrome scrolls the page to a focused element that moves this way.
      focus?.blur();
      moveNode(list, card, before);
      focus?.focus({ preventScroll: true });
      refresh();
    }
    arrive();
    return true;
  }

  const drag = enableCardDrag(root, {
    signal,
    timing,
    drop: ({ card, lane, before }) => move(card, lane, before),
  });

  root.addEventListener(
    'click',
    (event) => {
      const button = (event.target as HTMLElement).closest<HTMLElement>('[data-move]');
      const card = (event.target as HTMLElement).closest<HTMLElement>('[data-card]');
      if (!card || button?.getAttribute('aria-disabled') === 'true') return;
      if (!button) {
        // The title is what opens a card. The rest of the card is a larger place to press.
        if (
          !(event.target as HTMLElement).closest<HTMLElement>(
            'a, button, summary, input, select, textarea, label',
          )
        )
          card.querySelector<HTMLElement>(':scope > :is(a, button)[data-part="title"]')?.click();
        return;
      }
      const columns = lanes();
      const lane = card.closest<HTMLElement>('[data-lane]')!;
      const direction = button.dataset.move;
      const change = () => {
        if (direction === 'up') return move(card, lane, card.previousElementSibling);
        if (direction === 'down')
          return move(card, lane, card.nextElementSibling?.nextElementSibling ?? null);
        return move(card, columns[columns.indexOf(lane) + (direction === 'next' ? 1 : -1)], null);
      };
      // A click from the keyboard has no count, and repeats too fast to be followed by motion.
      const keyed = !event.detail;
      hold(card, button, keyed);
      if (keyed) change();
      else drag.animate(change);
      keepFocus();
    },
    { signal },
  );

  const observer = new win.MutationObserver(() => {
    refresh();
    arrive();
    keepFocus();
  });
  observer.observe(root, { childList: true, subtree: true });
  refresh();
  const row = root.querySelector<HTMLElement>('[data-part="lanes"]');
  const stopFade = row && watchFade(row);
  return () => {
    life.abort();
    observer.disconnect();
    stopFade?.();
  };
}
