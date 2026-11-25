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
        card
          .querySelector('[data-move="up"]')
          ?.setAttribute('aria-disabled', String(!card.previousElementSibling));
        card
          .querySelector('[data-move="down"]')
          ?.setAttribute('aria-disabled', String(!card.nextElementSibling));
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
    root.querySelector('[data-drop-target]')?.removeAttribute('data-drop-target');
  }
  root.addEventListener(
    'dragover',
    (event) => {
      const lane = event.target.closest('[data-lane]');
      if (!dragging || !lane) return;
      event.preventDefault();
      event.dataTransfer.dropEffect = 'move';
      if (!lane.hasAttribute('data-drop-target')) {
        unhighlight();
        lane.setAttribute('data-drop-target', '');
      }
    },
    { signal },
  );
  root.addEventListener(
    'drop',
    (event) => {
      const lane = event.target.closest('[data-lane]');
      if (!dragging || !lane) return;
      event.preventDefault();
      unhighlight();
      const card = event.target.closest('[data-card]');
      const rect = card?.getBoundingClientRect();
      const before =
        card && event.clientY > rect.top + rect.height / 2 ? card.nextElementSibling : card;
      move(dragging, lane, before);
    },
    { signal },
  );
  root.addEventListener(
    'dragend',
    () => {
      unhighlight();
      dragging?.removeAttribute('data-dragging');
      dragging = null;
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
