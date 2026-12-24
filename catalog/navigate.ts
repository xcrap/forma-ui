import { addressOf, routeIn } from './addresses';
import { isPage } from './pages';

/*
  Every page is a file, so a link works without any of this. Where the browser can hand a click on
  such a link to the page (the Navigation API), the next page is drawn here instead of loaded.
*/
const listeners = new Set<() => void>();
/** Hears about each new address, once it is in the address bar. Gives back how to stop. */
export function onAddress(listener: () => void) {
  listeners.add(listener);
  return () => void listeners.delete(listener);
}
const tell = () => {
  for (const listener of [...listeners]) listener();
};

export const currentRoute = () => routeIn(location.pathname);
/** The part of the page that the address names. */
export const sectionInAddress = () => location.hash.slice(1);
/** Changes the address of the page that is open, and tells nobody. */
export const rewriteAddress = (address: string) => history.replaceState(history.state, '', address);

/** Addresses were written as #/button once, all on the start page. index.html sends them on too. */
function followOld() {
  if (location.hash.startsWith('#/')) location.replace(addressOf(location.hash.slice(2)));
}

// Back and Forward between pages drawn here, and links to a part of the open page.
window.addEventListener('popstate', () => {
  followOld();
  tell();
});
window.navigation?.addEventListener('navigate', (event) => {
  const { canIntercept, destination, downloadRequest, formData, navigationType } = event;
  if (!canIntercept || destination.sameDocument || downloadRequest !== null || formData) return;
  if (navigationType !== 'push' && navigationType !== 'replace') return;
  const { pathname } = new URL(destination.url);
  const route = routeIn(pathname);
  if (!isPage(route) || pathname !== addressOf(route)) return;
  // The page moves the focus and the scroll place itself, when it has been drawn.
  event.intercept({ focusReset: 'manual', scroll: 'manual', handler: async () => tell() });
});
let again = false;
// A link to the address that is open already would do nothing or load it again. It starts over.
document.addEventListener('click', (event) => {
  if (!(event.target instanceof Element) || event.defaultPrevented) return;
  if (event.button || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
  const link = event.target.closest<HTMLAnchorElement>('a[href]');
  if (!link || link.href !== location.href || !isPage(currentRoute())) return;
  event.preventDefault();
  again = true;
  tell();
  again = false;
});
/** The reader asked for the open page once more, so where they were on it does not count. */
export const isAgain = () => again;

// One spelling for each page, also when somebody leaves out the last slash or uses an old name.
if (isPage(currentRoute()) && location.pathname !== addressOf(currentRoute()))
  rewriteAddress(addressOf(currentRoute()) + location.search + location.hash);
// One that was typed while this was still loading.
followOld();
