import { byKey } from '../by-key.js';
import { applyDirectionIcon } from '../direction-icon.js';
import { isStill } from '../motion.js';
import { retry } from '../retry.js';

const loadDrag = /* @__PURE__ */ retry(() => import('./track-drag.js'));

/** A slide can hold a carousel too, whose parts are its own. */
const own = (root: HTMLElement, selector: string) =>
  Array.from(root.querySelectorAll<HTMLElement>(selector)).filter(
    (part) => part.closest<HTMLElement>('[data-fui="carousel"]') === root,
  );
export const carouselParts = (root: HTMLElement) =>
  [
    '[data-part="track"]',
    '[data-part="position"]',
    '[data-step="previous"]',
    '[data-step="next"]',
  ].map((selector) => own(root, selector)[0]);

export function enhanceCarousel(root: HTMLElement) {
  const [track, status, previous, next] = carouselParts(root);
  if (!track) return () => {};
  const win = root.ownerDocument.defaultView!;
  const life = new AbortController();
  const { signal } = life;
  applyDirectionIcon(previous, 'previous');
  applyDirectionIcon(next, 'next');
  let pending: number | null = null;
  let shown: number | undefined;
  let timer: number | undefined;
  // Somebody moves the slides, and they are not at rest yet. No script pulls at them until then.
  let moving = false;
  let begun = false;
  const held = () => moving || track.hasAttribute('data-free');
  // The slide to go to after that.
  let owed: number | undefined;
  let back: number | undefined;
  // Whether they have been moved since a page last sent them back. It does so once for each move,
  // because a slide near the end cannot always come to its place.
  let strayed = true;
  const slides = () => Array.from(track.children as HTMLCollectionOf<HTMLElement>);
  const several = () => root.hasAttribute('data-per-view');
  function offset(slide: HTMLElement) {
    const bounds = track.getBoundingClientRect();
    const box = slide.getBoundingClientRect();
    // Several in view line up with the edge that reading starts at.
    if (several())
      return win.getComputedStyle(track).direction === 'rtl'
        ? box.right - bounds.right
        : box.left - bounds.left;
    return box.left + box.width / 2 - bounds.left - bounds.width / 2;
  }
  /** How many slides fit, so a step is a page of them. */
  function visible() {
    const [first, second] = slides();
    if (!several() || !second) return 1;
    const step = Math.abs(offset(second) - offset(first));
    const gap = step - first.getBoundingClientRect().width;
    return Math.max(1, Math.floor((track.clientWidth + gap + 1) / step));
  }
  const lastStop = () => Math.max(0, track.children.length - visible());
  function position() {
    const items = slides();
    if (!items.length) return -1;
    const nearest = items.reduce(
      (nearest, slide, i) =>
        Math.abs(offset(slide)) < Math.abs(offset(items[nearest])) ? i : nearest,
      0,
    );
    return Math.min(nearest, lastStop());
  }
  function paint(index: number) {
    const moved = shown !== undefined && shown !== index;
    shown = index;
    const count = track.children.length;
    const pages = visible();
    if (previous) previous.setAttribute('aria-disabled', String(index <= 0));
    if (next) next.setAttribute('aria-disabled', String(!count || index >= lastStop()));
    own(root, '[data-slide-to]').forEach((button) => {
      const slide = Number(button.dataset.slideTo);
      // A number or a dot stands for a stop, and the last ones have none when several are in view. A
      // picture or a button elsewhere stands for its slide, and is marked while that is in view.
      const stop = button.closest<HTMLElement>(
        '[data-part="markers"]:not([data-kind="thumbnails"])',
      );
      if (stop) button.hidden = pages > 1 && (slide > lastStop() || !lastStop());
      const current = slide === index || (!stop && slide > index && slide < index + pages);
      button.setAttribute('aria-current', String(current));
      if (current && moved) reveal(button);
    });
    const range = pages > 1 ? index + 1 + '–' + Math.min(count, index + pages) : index + 1;
    if (status) status.textContent = count ? range + ' / ' + count : '';
    if (moved)
      root.dispatchEvent(new CustomEvent('fui:slide-change', { bubbles: true, detail: { index } }));
  }
  /** Bring a thumbnail into its own row, and leave the page where it is. */
  function reveal(button: HTMLElement) {
    const row = button.parentElement!;
    const [box, frame] = [button.getBoundingClientRect(), row.getBoundingClientRect()];
    const by = Math.min(0, box.left - frame.left) + Math.max(0, box.right - frame.right);
    // It goes along with the slide. The browser knows its own pace.
    const still = byKey() || isStill(track);
    if (by) row.scrollTo({ left: row.scrollLeft + by, behavior: still ? 'instant' : 'smooth' });
  }
  function go(wanted: number, instant?: boolean) {
    const index = Math.max(0, Math.min(wanted, lastStop()));
    const target = slides()[index];
    if (!target) return;
    const free = track.hasAttribute('data-free');
    const dragging = track.hasAttribute('data-dragging');
    // Slides that were pulled past the end are in their place again before anything is measured.
    if (free && !dragging) for (const slide of slides()) slide.style.translate = '';
    const side = win.getComputedStyle(track).direction === 'rtl' ? -1 : 1;
    const from = side * track.scrollLeft;
    const end = track.scrollWidth - track.clientWidth;
    const left = Math.max(0, Math.min(end, from + side * offset(target)));
    // Without a way to go, nothing would tell that it is over.
    pending = Math.abs(left - from) < 1 ? null : index;
    paint(index);
    // A press takes over from a throw, in which the track has no pace of its own. The browser has to
    // be on its way before the slides catch again, or Safari would jump to the nearest one.
    const pace = instant || isStill(track) ? 'instant' : free ? 'smooth' : 'auto';
    // Not scrollBy(), which Safari counts from another place while the slides still move.
    track.scrollTo({ left: side * left, behavior: pace });
    if (!dragging) track.removeAttribute('data-free');
    // The last step of the throw still says that it is over, in the next frame. This has only begun.
    if (pace === 'smooth') {
      begun = true;
      win.requestAnimationFrame(() => (begun = false));
    }
  }
  function settle() {
    pending = null;
    moving = false;
    paint(position());
    if (owed !== undefined) goBack();
  }
  /** A moment after they rest, because a page can be slow to say that it agrees. */
  function goBack() {
    clearTimeout(back);
    back = setTimeout(() => {
      if (owed === undefined || pending !== null || held()) return;
      if (owed !== shown) go(owed);
      owed = undefined;
    }, 300);
  }
  // The count follows the slides while they move, and not only once they rest.
  track.addEventListener(
    'scroll',
    () => {
      if (pending !== null) return;
      moving = strayed = true;
      const index = position();
      if (index !== shown) paint(index);
    },
    { signal, passive: true },
  );
  const drag = {
    signal,
    /** The slide that a throw would reach, one at most from where the drag began. */
    land(from: number, distance: number) {
      const items = slides();
      // The page can take slides away during a drag.
      if (!items.length) return { index: -1, distance: 0 };
      const ahead = items.map((slide) => Math.abs(offset(slide) - distance));
      const nearest = ahead.indexOf(Math.min(...ahead));
      const most = visible();
      const index = Math.min(lastStop(), Math.max(from - most, Math.min(nearest, from + most)));
      return { index, distance: offset(items[index]) };
    },
    position,
    settle,
  };
  // A finger scrolls the track without a script. The rest is loaded for the first mouse or pen.
  function meet({ pointerType }: PointerEvent) {
    if (pointerType === 'touch') return;
    track.removeEventListener('pointerover', meet);
    loadDrag().then(
      ({ enableTrackDrag }) => signal.aborted || enableTrackDrag(track, drag),
      // Offline. The next time a mouse or a pen comes, it asks again.
      () => track.addEventListener('pointerover', meet, { signal }),
    );
  }
  track.addEventListener('pointerover', meet, { signal });
  root.addEventListener(
    'click',
    (event) => {
      const control = (event.target as HTMLElement).closest<HTMLElement>(
        '[data-step], [data-slide-to]',
      );
      if (control?.closest<HTMLElement>('[data-fui="carousel"]') !== root) return;
      if (control.getAttribute('aria-disabled') === 'true') return;
      const delta = control.dataset.step === 'next' ? visible() : -visible();
      strayed = true;
      go(
        control.hasAttribute('data-slide-to')
          ? Number(control.dataset.slideTo)
          : (pending ?? position()) + delta,
        byKey(),
      );
    },
    { signal },
  );
  if ('onscrollend' in (track as Element))
    track.addEventListener('scrollend', () => begun || settle(), { signal });
  else {
    let fingers = 0;
    const rest = () => {
      clearTimeout(timer);
      // A finger can hold them still for a while.
      timer = setTimeout(() => (fingers ? rest() : settle()), 120);
    };
    const options = { signal, passive: true };
    track.addEventListener('scroll', rest, options);
    for (const type of ['touchstart', 'touchend', 'touchcancel'] as const)
      track.addEventListener(type, ({ touches }) => (fingers = touches.length), options);
  }
  // React and other scripts choose a slide with this. `still` is from a page in React that has not
  // followed the slides: they finish their way, and go back.
  root.addEventListener(
    'fui:set-slide',
    ({ target, detail: { index, instant, still } }) => {
      if (target !== root) return;
      owed = undefined;
      if (index === (pending ?? shown) || (still && !strayed)) return;
      strayed = false;
      if (!still && !held()) return go(index, instant);
      owed = index;
      goBack();
    },
    { signal },
  );
  // Another number of slides may fit now. The styles of a page can say so while the track is as wide
  // as before, and then a slide has another size.
  const resized = new win.ResizeObserver(() => paint(Math.min(pending ?? position(), lastStop())));
  function measure() {
    resized.disconnect();
    for (const box of [track, track.children[0]]) if (box) resized.observe(box);
  }
  measure();
  const observer = new MutationObserver(() => {
    settle();
    measure();
  });
  observer.observe(track, { childList: true });
  observer.observe(root, { attributeFilter: ['data-per-view', 'style'] });
  paint(position());
  root.setAttribute('data-ready', '');
  return () => {
    life.abort();
    root.removeAttribute('data-ready');
    observer.disconnect();
    resized.disconnect();
    clearTimeout(timer);
    clearTimeout(back);
  };
}
