import { applyDirectionIcon } from '../direction-icon.js';

export function enhanceKanban(root) {
  const life = new AbortController();
  const { signal } = life;
  let dragging;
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
  function move(card, lane, before) {
    const from = card.closest('[data-lane]');
    const list = lane?.querySelector('[data-part="cards"]');
    if (!list || before === card || (from === lane && card.nextElementSibling === before)) return;
    const detail = {
      card: card.dataset.card,
      from: from.dataset.lane,
      to: lane.dataset.lane,
      before: before?.dataset.card ?? null,
    };
    const origin = card.getBoundingClientRect();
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
    // React consumers can own the reorder. Announce only after the requested
    // card is actually at its destination, whether moved natively or rendered.
    root.ownerDocument.defaultView.requestAnimationFrame(() => {
      if (signal.aborted) return;
      const moved = Array.from(list.children).find((item) => item.dataset.card === detail.card);
      if (!moved || (moved.nextElementSibling?.dataset.card ?? null) !== detail.before) return;
      const status = root.querySelector('[data-part="announcement"]');
      const title = moved.querySelector('[data-part="title"]')?.textContent ?? detail.card;
      if (status)
        status.textContent = title + ' → ' + (lane.querySelector('h3')?.textContent || detail.to);
      const destination = moved.getBoundingClientRect();
      const style = root.ownerDocument.defaultView.getComputedStyle(moved);
      const duration = parseFloat(style.transitionDuration) * 1000;
      if (duration > 0 && moved.animate) {
        moved.animate(
          [
            {
              transform:
                'translate(' +
                (origin.x - destination.x) +
                'px,' +
                (origin.y - destination.y) +
                'px)',
            },
            { transform: 'none' },
          ],
          { duration, easing: style.getPropertyValue('--ui-ease').trim() || 'ease-out' },
        );
      }
    });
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
  root.addEventListener(
    'dragover',
    (event) => {
      const lane = event.target.closest('[data-lane]');
      if (!dragging || !lane) return;
      event.preventDefault();
      event.dataTransfer.dropEffect = 'move';
      const before = following(lane, event.clientY);
      const last = Array.from(lane.querySelectorAll('[data-card]')).at(-1);
      unhighlight();
      lane.setAttribute('data-drop-target', '');
      // No marker where dropping would leave the card in its place.
      if (before ? before.previousElementSibling === dragging : last === dragging) return;
      if (before) before.setAttribute('data-drop-before', '');
      else last?.setAttribute('data-drop-after', '');
    },
    { signal },
  );
  root.addEventListener(
    'drop',
    (event) => {
      const lane = event.target.closest('[data-lane]');
      if (!dragging || !lane) return;
      event.preventDefault();
      const card = dragging;
      const before = following(lane, event.clientY);
      settle();
      move(card, lane, before);
    },
    { signal },
  );
  // A rendered move can replace the dragged element, which then never reports its own end.
  function settle() {
    unhighlight();
    dragging?.removeAttribute('data-dragging');
    dragging = null;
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
  const observer = new MutationObserver(refresh);
  observer.observe(root, { childList: true, subtree: true });
  refresh();
  return () => {
    life.abort();
    observer.disconnect();
  };
}
