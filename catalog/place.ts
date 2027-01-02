import { isAgain, onAddress } from './navigate';

/*
  Every page of this tab's history keeps the place it was left at, so Back returns to it. The
  browser's own memory is turned off: it scrolls the page that is still open, before the one that
  the reader goes back to has been drawn.
*/
type Place = { y: number; landmark?: string; top?: number };

const storageKey = 'forma-docs-places';
const places = new Map<string, Place>();
try {
  for (const [key, place] of JSON.parse(sessionStorage.getItem(storageKey) ?? '[]'))
    places.set(key, place);
} catch {
  // Without storage the places last until the page is reloaded.
}

/** What a place is measured from. Examples above it can still grow after a return. */
const landmarks = 'main :is([data-catalog-entry], [data-doc-section], .tokens-section)';
const selectorOf = ({ id, dataset }: HTMLElement) =>
  id ? '#' + CSS.escape(id) : `[data-catalog-entry="${dataset.catalogEntry}"]`;

let entry = '';
let drawn = false;
let returning: Place | undefined;
let letGo: (() => void) | undefined;
// Where the reader has seen the page. Safari is at the heading of a link before it tells of it.
let seen = 0;

function enter() {
  letGo?.();
  // Without the Navigation API every page is a document of its own, and its state keeps the name.
  const known: string | undefined = window.navigation?.currentEntry?.key ?? history.state?.place;
  entry = known ?? Date.now().toString(36) + Math.random().toString(36).slice(2);
  if (isAgain()) places.delete(entry);
  returning = places.get(entry);
  drawn = false;
  if (!known) history.replaceState({ ...history.state, place: entry }, '');
}
function leave() {
  // The page that shows is still the one before it.
  if (!drawn) return;
  const topOf = (node: HTMLElement) => node.getBoundingClientRect().top + scrollY - seen;
  let nearest: HTMLElement | undefined;
  for (const node of document.querySelectorAll<HTMLElement>(landmarks)) {
    if (topOf(node) > innerHeight / 3) break;
    nearest = node;
  }
  places.set(entry, {
    y: seen,
    landmark: nearest && selectorOf(nearest),
    top: nearest && topOf(nearest),
  });
}

/** The reader is on the way back, so a section named in the address does not decide the place. */
export const isReturning = () => Boolean(returning);

/** The page of this entry is on screen. Puts the reader where they were, and says whether it did. */
export function settle() {
  drawn = true;
  if (!returning) return false;
  // Only enter() changes the entry. A second call for this one keeps its observer.
  if (letGo) return true;
  const { y, landmark, top } = returning;
  const leaveIt = new AbortController();
  let timer: ReturnType<typeof setTimeout>;
  const put = () => {
    const node = landmark ? document.querySelector(landmark) : null;
    const target = node ? node.getBoundingClientRect().top + scrollY - top! : y;
    if (Math.abs(target - scrollY) > 1) window.scrollTo({ top: target, behavior: 'instant' });
    clearTimeout(timer);
    // Held while the examples above are drawn, and for longer while the page is not there yet.
    timer = setTimeout(() => letGo?.(), Math.abs(target - scrollY) > 1 ? 10_000 : 1500);
  };
  const observer = new ResizeObserver(put);
  letGo = () => {
    letGo = returning = undefined;
    clearTimeout(timer);
    observer.disconnect();
    leaveIt.abort();
  };
  for (const event of ['pointerdown', 'touchstart', 'wheel', 'keydown'])
    window.addEventListener(event, letGo, {
      capture: true,
      passive: true,
      signal: leaveIt.signal,
    });
  put();
  observer.observe(document.querySelector('main')!);
  return true;
}

history.scrollRestoration = 'manual';
// A busy page tells of a scroll late, and somebody may have pressed a link by then.
for (const event of ['scroll', 'click'])
  window.addEventListener(event, () => (seen = scrollY), { passive: true, capture: true });
enter();
// Registered first, so everything else that hears about a new address can ask isReturning().
onAddress(() => {
  leave();
  enter();
});
window.addEventListener('pagehide', () => {
  leave();
  try {
    // The latest hundred. Older ones are pages nobody walks back to.
    sessionStorage.setItem(storageKey, JSON.stringify([...places].slice(-100)));
  } catch {
    // As above.
  }
});
