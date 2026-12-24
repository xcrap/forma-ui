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

function enter() {
  letGo?.();
  const known: string | undefined = history.state?.place;
  returning = known ? places.get(known) : undefined;
  entry = known ?? Date.now().toString(36) + Math.random().toString(36).slice(2);
  drawn = false;
  if (!known) history.replaceState({ ...history.state, place: entry }, '');
}
function leave() {
  // The page that shows is still the one before it.
  if (!drawn) return;
  let nearest: HTMLElement | undefined;
  for (const node of document.querySelectorAll<HTMLElement>(landmarks)) {
    if (node.getBoundingClientRect().top > innerHeight / 3) break;
    nearest = node;
  }
  places.set(entry, {
    y: scrollY,
    landmark: nearest && selectorOf(nearest),
    top: nearest?.getBoundingClientRect().top,
  });
}

/** The reader is on the way back, so a section named in the address does not decide the place. */
export const isReturning = () => Boolean(returning);

/** The page of this entry is on screen. Puts the reader where they were, and says whether it did. */
export function settle() {
  drawn = true;
  if (!returning) return false;
  letGo?.();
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
enter();
// Registered first, so everything else that hears about a new address can ask isReturning().
window.addEventListener('hashchange', () => {
  leave();
  enter();
});
// A link to the address that is open already would do nothing. It starts over instead.
document.addEventListener('click', (event) => {
  if (!(event.target instanceof Element) || event.defaultPrevented) return;
  if (event.button || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
  const link = event.target.closest<HTMLAnchorElement>('a[href^="#/"]');
  if (!link || link.hash !== location.hash) return;
  history.replaceState({ ...history.state, place: undefined }, '');
  window.dispatchEvent(new HashChangeEvent('hashchange'));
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
