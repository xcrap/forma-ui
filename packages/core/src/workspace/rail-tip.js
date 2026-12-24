import { focusedIn } from '../overlay-state.js';

/** The words the rail hides, beside the icon under the pointer or focus. */
export function createRailTip(root, panel, { isRail, owns }) {
  const doc = root.ownerDocument;
  const win = doc.defaultView;
  if (!('popover' in win.HTMLElement.prototype)) return () => {};
  const life = new AbortController();
  const { signal } = life;
  const tip = doc.createElement('div');
  tip.dataset.part = 'rail-tip';
  tip.popover = 'manual';
  // The link keeps its full accessible name, so the tip only serves the eye.
  tip.setAttribute('aria-hidden', 'true');
  root.append(tip);
  let anchor;
  let timer;
  let closedAt = -Infinity;
  // Keyboard focus can scroll the page under a pointer that rests. The words then stay with the
  // focus until the pointer really moves.
  let keyed = false;

  function wordsOf(row) {
    const label = row.querySelector(
      '[data-part="label"], [data-part="identity"] > strong, [data-part="mark"] + span',
    );
    return label?.textContent.trim();
  }

  function place() {
    const { top, height } = anchor.getBoundingClientRect();
    const rtl = win.getComputedStyle(root).direction === 'rtl';
    const edge = panel.getBoundingClientRect();
    tip.style.left = (rtl ? edge.left - tip.offsetWidth - 6 : edge.right + 6) + 'px';
    tip.style.top = top + (height - tip.offsetHeight) / 2 + 'px';
  }

  function show(row) {
    clearTimeout(timer);
    const words = wordsOf(row);
    if (!words || !isRail() || row.getAttribute('aria-expanded') === 'true') return hide();
    const count = row.querySelector('[data-part="count"]')?.textContent.trim();
    anchor = row;
    tip.textContent = words;
    if (count) {
      const small = doc.createElement('small');
      small.textContent = count;
      tip.append(small);
    }
    if (!tip.matches(':popover-open')) tip.showPopover();
    place();
  }

  function hide() {
    clearTimeout(timer);
    keyed = false;
    if (!tip.matches(':popover-open')) return;
    closedAt = performance.now();
    tip.hidePopover();
  }

  // Moving focus can scroll the page. The tip stays with the row it names. One that still waits goes
  // on waiting: if another row comes under the pointer, that row asks for its own.
  function follow() {
    if (!tip.matches(':popover-open')) return;
    if (anchor && anchor === focusedIn(root)) place();
    else hide();
  }

  function enter(event) {
    if (keyed || event.pointerType === 'touch' || !isRail()) return;
    if (tip.contains(event.target)) return clearTimeout(timer);
    const row = event.target.closest('a[href], button, summary');
    if (!row || !owns(row)) return leave();
    clearTimeout(timer);
    // The first tip waits for intent. While reading along the rail the next ones answer at once.
    const warm = tip.matches(':popover-open') || performance.now() - closedAt < 300;
    tip.toggleAttribute('data-instant', warm);
    if (warm) show(row);
    else timer = setTimeout(show, 350, row);
  }

  function leave() {
    if (keyed) return;
    clearTimeout(timer);
    timer = setTimeout(hide, 120);
  }

  root.addEventListener('pointerover', enter, { signal });
  root.addEventListener('pointerleave', leave, { signal });
  root.addEventListener(
    'pointermove',
    (event) => {
      if (!keyed || !(event.movementX || event.movementY)) return;
      keyed = false;
      enter(event);
    },
    { signal, passive: true },
  );
  panel.addEventListener(
    'focusin',
    (event) => {
      if (!isRail() || !owns(event.target) || !event.target.matches(':focus-visible')) return;
      tip.setAttribute('data-instant', '');
      keyed = true;
      show(event.target);
    },
    { signal },
  );
  panel.addEventListener('focusout', hide, { signal });
  panel.addEventListener('click', hide, { signal });
  panel.addEventListener('scroll', follow, { signal, capture: true, passive: true });
  doc.addEventListener('scroll', follow, { signal, passive: true });
  doc.addEventListener('keydown', (event) => event.key === 'Escape' && hide(), { signal });
  return () => {
    clearTimeout(timer);
    life.abort();
    tip.remove();
  };
}
