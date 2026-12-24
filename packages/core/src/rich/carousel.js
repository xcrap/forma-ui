import { applyDirectionIcon } from '../direction-icon.js';
import { enableTrackDrag } from './track-drag.js';

export function enhanceCarousel(root) {
  const track = root.querySelector('[data-part="track"]');
  if (!track) return () => {};
  const life = new AbortController();
  const { signal } = life;
  const status = root.querySelector('[data-part="position"]');
  const previous = root.querySelector('[data-step="previous"]');
  const next = root.querySelector('[data-step="next"]');
  applyDirectionIcon(previous, 'previous');
  applyDirectionIcon(next, 'next');
  let pending = null;
  let shown;
  let timer;
  const slides = () => Array.from(track.children);
  function offset(slide) {
    const bounds = track.getBoundingClientRect();
    const box = slide.getBoundingClientRect();
    return box.left + box.width / 2 - bounds.left - bounds.width / 2;
  }
  function position() {
    const items = slides();
    if (!items.length) return -1;
    return items.reduce(
      (nearest, slide, i) =>
        Math.abs(offset(slide)) < Math.abs(offset(items[nearest])) ? i : nearest,
      0,
    );
  }
  function paint(index) {
    shown = index;
    const count = track.children.length;
    if (previous) previous.setAttribute('aria-disabled', String(index <= 0));
    if (next) next.setAttribute('aria-disabled', String(index >= count - 1));
    root.querySelectorAll('[data-slide-to]').forEach((button) => {
      button.setAttribute('aria-current', String(Number(button.dataset.slideTo) === index));
    });
    if (status) status.textContent = count ? index + 1 + ' / ' + count : '';
  }
  function go(index) {
    const target = slides()[index];
    if (!target) return;
    pending = index;
    paint(index);
    track.scrollBy({ left: offset(target) });
  }
  function settle() {
    pending = null;
    paint(position());
  }
  // The count follows the slides while they move, and not only once they rest.
  track.addEventListener(
    'scroll',
    () => {
      if (pending !== null) return;
      const index = position();
      if (index !== shown) paint(index);
    },
    { signal, passive: true },
  );
  enableTrackDrag(track, {
    signal,
    /** The slide that a throw would reach, one at most from where the drag began. */
    land(from, distance) {
      const items = slides();
      const ahead = items.map((slide) => Math.abs(offset(slide) - distance));
      const nearest = ahead.indexOf(Math.min(...ahead));
      const index = Math.max(from - 1, Math.min(nearest, from + 1, items.length - 1));
      return { index, distance: offset(items[index]) };
    },
    position,
    settle,
  });
  root.addEventListener(
    'click',
    (event) => {
      const control = event.target.closest('[data-step], [data-slide-to]');
      if (!control || control.getAttribute('aria-disabled') === 'true') return;
      const delta = control.dataset.step === 'next' ? 1 : -1;
      go(
        control.hasAttribute('data-slide-to')
          ? Number(control.dataset.slideTo)
          : (pending ?? position()) + delta,
      );
    },
    { signal },
  );
  if ('onscrollend' in track) track.addEventListener('scrollend', settle, { signal });
  else
    track.addEventListener(
      'scroll',
      () => {
        clearTimeout(timer);
        timer = setTimeout(settle, 120);
      },
      { signal, passive: true },
    );
  const observer = new MutationObserver(settle);
  observer.observe(track, { childList: true });
  paint(position());
  root.setAttribute('data-ready', '');
  return () => {
    life.abort();
    root.removeAttribute('data-ready');
    observer.disconnect();
    clearTimeout(timer);
  };
}
