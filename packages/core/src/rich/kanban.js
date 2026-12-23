import { applyDirectionIcon } from '../direction-icon.js';

const holdTime = 350;
/** A finger that moves this far before the hold is over is scrolling. */
const slack = 8;
/** How close to the top or bottom of the window a held card starts to scroll the page. */
const edge = 56;

function scrollParent(element) {
  const { defaultView, scrollingElement } = element.ownerDocument;
  for (let box = element.parentElement; box; box = box.parentElement)
    if (
      box.scrollHeight > box.clientHeight &&
      /auto|scroll/.test(defaultView.getComputedStyle(box).overflowY)
    )
      return box;
  return scrollingElement;
}

/** Carry a card from where it was to where it is now. */
function glide(card, origin) {
  const { left, top } = card.getBoundingClientRect();
  const style = card.ownerDocument.defaultView.getComputedStyle(card);
  const duration = parseFloat(style.transitionDuration) * 1000;
  if (!duration || !card.animate) return;
  card.animate(
    [
      { transform: `translate(${origin.left - left}px, ${origin.top - top}px)` },
      { transform: 'none' },
    ],
    { duration, easing: style.getPropertyValue('--ui-ease').trim() || 'ease-out' },
  );
}

export function enhanceKanban(root) {
  const win = root.ownerDocument.defaultView;
  const life = new AbortController();
  const { signal } = life;
  let dragging;
  let hold;
  let pending;
  const lanes = () => Array.from(root.querySelectorAll('[data-lane]'));
  function refresh() {
    const columns = lanes();
    for (const [index, lane] of columns.entries()) {
      const cards = lane.querySelectorAll('[data-card]');
      const count = lane.querySelector('[data-part="count"]');
      if (count && count.textContent !== String(cards.length)) count.textContent = cards.length;
      for (const card of cards) {
        const previous = card.querySelector('[data-move="previous"]');
        const next = card.querySelector('[data-move="next"]');
        applyDirectionIcon(previous, 'previous');
        applyDirectionIcon(next, 'next');
        const up = card.querySelector('[data-move="up"]');
        const down = card.querySelector('[data-move="down"]');
        applyDirectionIcon(up, 'up');
        applyDirectionIcon(down, 'down');
        up?.setAttribute('aria-disabled', String(!card.previousElementSibling));
        down?.setAttribute('aria-disabled', String(!card.nextElementSibling));
        previous?.setAttribute('aria-disabled', String(index === 0));
        next?.setAttribute('aria-disabled', String(index === columns.length - 1));
      }
    }
  }
  // React consumers can own the reorder, and render it later. Announce only after the requested
  // card is actually at its destination, whether moved natively or rendered.
  function arrive() {
    if (!pending) return;
    const { card, before, to, title, list, origin, at } = pending;
    const moved = Array.from(list.children).find((item) => item.dataset.card === card);
    if (!moved || (moved.nextElementSibling?.dataset.card ?? null) !== before) return;
    pending = null;
    const status = root.querySelector('[data-part="announcement"]');
    if (status)
      status.textContent =
        (moved.querySelector('[data-part="title"]')?.textContent ?? card) + ' → ' + (title || to);
    // An answer that took its time finds a page that may have scrolled.
    if (Date.now() - at < 200) glide(moved, origin);
  }
  /** Ask for a move. False when the card already is at that place. */
  function move(card, lane, before, origin = card.getBoundingClientRect()) {
    const from = card.closest('[data-lane]');
    const list = lane?.querySelector('[data-part="cards"]');
    if (!list || before === card || (from === lane && card.nextElementSibling === before))
      return false;
    const detail = {
      card: card.dataset.card,
      from: from.dataset.lane,
      to: lane.dataset.lane,
      before: before?.dataset.card ?? null,
    };
    pending = {
      ...detail,
      title: lane.querySelector('h3')?.textContent,
      list,
      origin,
      at: Date.now(),
    };
    const event = new CustomEvent('ui:kanban-move', { bubbles: true, cancelable: true, detail });
    if (root.dispatchEvent(event)) {
      const focus = root.ownerDocument.activeElement;
      if (list.moveBefore) list.moveBefore(card, before);
      else {
        list.insertBefore(card, before);
        if (card.contains(focus)) focus.focus({ preventScroll: true });
      }
      refresh();
    }
    arrive();
    return true;
  }
  root.addEventListener(
    'click',
    (event) => {
      const button = event.target.closest('[data-move]');
      if (!button || button.getAttribute('aria-disabled') === 'true') return;
      const card = button.closest('[data-card]');
      if (!card) return;
      const columns = lanes();
      const lane = card.closest('[data-lane]');
      if (button.dataset.move === 'up' || button.dataset.move === 'down') {
        move(
          card,
          lane,
          button.dataset.move === 'up'
            ? card.previousElementSibling
            : (card.nextElementSibling?.nextElementSibling ?? null),
        );
        return;
      }
      const index = columns.indexOf(lane);
      move(card, columns[index + (button.dataset.move === 'next' ? 1 : -1)], null);
    },
    { signal },
  );
  root.addEventListener(
    'dragstart',
    (event) => {
      dragging = event.target.closest('[data-card]');
      if (!dragging) return;
      event.dataTransfer.effectAllowed = 'move';
      event.dataTransfer.setData('text/plain', dragging.dataset.card);
      dragging.setAttribute('data-dragging', '');
    },
    { signal },
  );
  function unhighlight() {
    for (const name of ['data-drop-target', 'data-drop-before', 'data-drop-after'])
      root.querySelectorAll('[' + name + ']').forEach((element) => element.removeAttribute(name));
  }
  /** The card that would follow the dragged one, or null for the end of the lane. */
  function following(lane, pointerY) {
    const cards = Array.from(lane.querySelectorAll('[data-card]'));
    return (
      cards.find((card) => {
        const { top, height } = card.getBoundingClientRect();
        return card !== dragging && pointerY < top + height / 2;
      }) ?? null
    );
  }
  function preview(lane, pointerY) {
    const before = following(lane, pointerY);
    const last = Array.from(lane.querySelectorAll('[data-card]')).at(-1);
    unhighlight();
    lane.setAttribute('data-drop-target', '');
    // No marker where dropping would leave the card in its place.
    if (before ? before.previousElementSibling === dragging : last === dragging) return;
    if (before) before.setAttribute('data-drop-before', '');
    else last?.setAttribute('data-drop-after', '');
  }
  function drop(lane, pointerY) {
    const card = dragging;
    const before = following(lane, pointerY);
    const origin = card.getBoundingClientRect();
    settle();
    if (!move(card, lane, before, origin)) glide(card, origin);
  }
  root.addEventListener(
    'dragover',
    (event) => {
      const lane = event.target.closest('[data-lane]');
      if (!dragging || !lane) return;
      event.preventDefault();
      event.dataTransfer.dropEffect = 'move';
      preview(lane, event.clientY);
    },
    { signal },
  );
  root.addEventListener(
    'drop',
    (event) => {
      const lane = event.target.closest('[data-lane]');
      if (!dragging || !lane) return;
      event.preventDefault();
      drop(lane, event.clientY);
    },
    { signal },
  );
  // A rendered move can replace the dragged element, which then never reports its own end.
  function settle() {
    unhighlight();
    dragging?.removeAttribute('data-dragging');
    dragging = null;
    if (!hold) return;
    win.clearTimeout(hold.timer);
    hold.card.removeAttribute('data-lifted');
    hold.card.style.removeProperty('translate');
    hold.card.draggable = true;
    hold = null;
  }
  root.addEventListener('dragend', settle, { signal });
  root.addEventListener(
    'dragleave',
    (event) => {
      // This also fires between children, and not every browser names the element entered.
      const { top, right, bottom, left } = root.getBoundingClientRect();
      const { clientX: x, clientY: y } = event;
      if (x <= left || x >= right || y <= top || y >= bottom) unhighlight();
    },
    { signal },
  );

  // Browsers disagree on whether a finger can start a native drag. Here a finger that rests on
  // a card picks it up, and one that moves right away scrolls the page as usual.
  const laneUnder = ({ x, y }) => {
    const lane = root.getRootNode().elementFromPoint(x, y)?.closest('[data-lane]');
    return root.contains(lane) ? lane : null;
  };
  function follow() {
    const { card, x, y, gripX, gripY } = hold;
    const { left, top } = card.getBoundingClientRect();
    hold.shiftX += x - gripX - left;
    hold.shiftY += y - gripY - top;
    card.style.translate = hold.shiftX + 'px ' + hold.shiftY + 'px';
    const lane = laneUnder(hold);
    if (lane) preview(lane, y);
    else unhighlight();
  }
  function scrollNearEdge() {
    if (!hold) return;
    // The finger's events go to the card, so they are lost once that has left the page.
    if (!hold.card.isConnected) return settle();
    const step = hold.y < edge ? -8 : hold.y > win.innerHeight - edge ? 8 : 0;
    if (step) {
      hold.scroller.scrollBy({ top: step, behavior: 'instant' });
      follow();
    }
    win.requestAnimationFrame(scrollNearEdge);
  }
  function lift() {
    const { card, x, y } = hold;
    const { left, top } = card.getBoundingClientRect();
    dragging = card;
    Object.assign(hold, { gripX: x - left, gripY: y - top, shiftX: 0, shiftY: 0 });
    hold.scroller = scrollParent(root);
    card.setAttribute('data-dragging', '');
    card.setAttribute('data-lifted', '');
    follow();
    scrollNearEdge();
  }
  root.addEventListener(
    'touchstart',
    (event) => {
      settle();
      const card = event.target.closest('[data-card]');
      if (!card?.draggable || event.touches.length > 1) return;
      if (event.target.closest('a, button, input, select, textarea')) return;
      const { clientX: x, clientY: y } = event.touches[0];
      card.draggable = false;
      hold = { card, x, y, timer: win.setTimeout(lift, holdTime) };
    },
    { signal, passive: true },
  );
  root.addEventListener(
    'touchmove',
    (event) => {
      if (!hold) return;
      const { clientX: x, clientY: y } = event.touches[0];
      if (!dragging) {
        if (Math.hypot(x - hold.x, y - hold.y) > slack) settle();
        return;
      }
      event.preventDefault();
      Object.assign(hold, { x, y });
      follow();
    },
    { signal, passive: false },
  );
  root.addEventListener(
    'touchend',
    (event) => {
      if (!dragging || !hold) return settle();
      // The card was held, not tapped.
      event.preventDefault();
      const lane = laneUnder(hold);
      if (lane) drop(lane, hold.y);
      else putBack();
    },
    { signal },
  );
  function putBack() {
    const card = dragging;
    const origin = card?.getBoundingClientRect();
    settle();
    if (card) glide(card, origin);
  }
  root.addEventListener('touchcancel', putBack, { signal });
  root.addEventListener('contextmenu', (event) => hold && event.preventDefault(), { signal });

  const observer = new MutationObserver(() => {
    refresh();
    arrive();
  });
  observer.observe(root, { childList: true, subtree: true });
  refresh();
  return () => {
    settle();
    life.abort();
    observer.disconnect();
  };
}
