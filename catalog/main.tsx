// First, so it hears about a new address before any page does.
import { settle } from './place';
import { lazy, Suspense, useEffect, useLayoutEffect, useRef, useState, useTransition } from 'react';
import { createRoot } from 'react-dom/client';
import { Boundary, PageNotFound, PageNotLoaded } from './components/Boundary';
import {
  readTheme,
  syncTheme,
  themeCss,
  watchTheme,
  type ThemeSettings,
} from '@forma-ui/core/theme';
import { useAppearance } from './components/ThemeControls';
import { Overview } from './components/Overview';
import { Footer } from './components/Footer';
import { Showcase } from './components/Showcase';
import { Masthead, Sidebar } from './components/Navigation';
import { entries, guides } from './registry';

const pages = {
  components: () => import('./components/Gallery'),
  detail: () => import('./components/Detail'),
  guides: () => import('./components/Guides'),
  themes: () => import('./components/Themes'),
  tokens: () => import('./components/Tokens'),
  patterns: () => import('./components/Patterns'),
};
const Components = lazy(() => pages.components().then((module) => ({ default: module.Gallery })));
const Detail = lazy(() => pages.detail().then((module) => ({ default: module.Detail })));
const Guide = lazy(pages.guides);
const Themes = lazy(() => pages.themes().then((module) => ({ default: module.Themes })));
const Tokens = lazy(() => pages.tokens().then((module) => ({ default: module.Tokens })));
const Patterns = lazy(() => pages.patterns().then((module) => ({ default: module.Patterns })));
/** Once the first page is up, the others are fetched, so every link after it opens at once. */
function fetchPages() {
  const others = [
    ...Object.values(pages),
    () => import('./components/Playground'),
    () => import('./components/thumbs'),
  ];
  // One that does not arrive now is asked for again when its page is opened.
  for (const load of others) load().catch(() => {});
}

/**
 * Safari leaves a control where it is when Tab reaches it and part of it shows already, even if the
 * rest is behind the bars at the top.
 */
function keepFocusClear(event: KeyboardEvent) {
  if (event.key !== 'Tab') return;
  requestAnimationFrame(() => {
    const target = document.activeElement;
    if (!target?.closest('main') || target.closest('.doc-bar, .category-list, dialog, [popover]'))
      return;
    const { top, height } = target.getBoundingClientRect();
    const bars = parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop);
    if (top < bars && height < window.innerHeight - bars)
      window.scrollBy({ top: top - bars - 8, behavior: 'instant' });
  });
}

const currentRoute = () => {
  // The components were a part of the overview once. Links to them there lead to their page.
  if (window.location.hash === '#/overview?section=components')
    history.replaceState(history.state, '', '#/components');
  const route = window.location.hash.split('?')[0].replace(/^#\/?/, '') || 'overview';
  if (route === 'modal') return 'dialog';
  if (route === 'phone') return 'phone-input';
  return route;
};

const written = [
  'installation',
  'theming',
  'control',
  'validation',
  'server-html',
  'accessibility',
] as const;
const guideIn = (route: string) => written.find((id) => id === route);
const isComponent = (route: string) => entries.some((entry) => entry.id === route);

function App() {
  const [route, setRoute] = useState(currentRoute);
  // Where the reader asked to go. The navigation shows it at once, before the page has arrived.
  const [target, setTarget] = useState(route);
  const [waiting, startTransition] = useTransition();
  const { appearance, dark } = useAppearance();
  const main = useRef<HTMLElement>(null);
  useEffect(() => {
    function navigate() {
      const next = currentRoute();
      setTarget(next);
      if (next === route && !settle() && !location.hash.includes('?'))
        window.scrollTo({ top: 0, behavior: 'instant' });
      // From one component to another everything is here already, so the page changes at once.
      // Otherwise the page that is open stays until the next one can be drawn whole.
      if (isComponent(route) && isComponent(next)) setRoute(next);
      else startTransition(() => setRoute(next));
    }
    window.addEventListener('hashchange', navigate);
    return () => window.removeEventListener('hashchange', navigate);
  }, [route]);
  const arrived = useRef('');
  useLayoutEffect(() => {
    const first = !arrived.current;
    if (arrived.current === route) return;
    arrived.current = route;
    if (!settle() && !first) window.scrollTo({ top: 0, behavior: 'instant' });
    if (!first) main.current?.focus({ preventScroll: true });
  }, [route]);
  useEffect(() => {
    if ('requestIdleCallback' in window) {
      const idle = requestIdleCallback(fetchPages, { timeout: 4000 });
      return () => cancelIdleCallback(idle);
    }
    const timer = setTimeout(fetchPages, 1500);
    return () => clearTimeout(timer);
  }, []);
  useEffect(() => {
    document.documentElement.dataset.theme = appearance;
    // Browser chrome follows the page rather than the system preference.
    const page = getComputedStyle(document.body).backgroundColor;
    if (page) document.querySelector<HTMLMetaElement>('meta[name="theme-color"]')!.content = page;
  }, [appearance, dark]);
  useEffect(() => {
    document.addEventListener('keydown', keepFocusClear);
    return () => document.removeEventListener('keydown', keepFocusClear);
  }, []);
  const entry = entries.find((item) => item.id === route);
  const guide = guideIn(route);
  const wide = ['overview', 'components', 'showcase', 'themes'].includes(route);
  const title = entry?.name ?? guides.find((guide) => guide.id === route)?.name ?? 'Page not found';
  useEffect(() => {
    document.title = (route === 'overview' ? 'Component library' : title) + ' · Forma UI';
  }, [title, route]);
  return (
    <>
      <a
        className="skip-link"
        href="#main-content"
        onClick={(event) => {
          event.preventDefault();
          main.current?.focus();
        }}
      >
        Skip to content
      </a>
      <Masthead route={target} dark={dark} />
      {!wide && <Sidebar route={target} />}
      <main
        id="main-content"
        tabIndex={-1}
        ref={main}
        data-wide={wide || undefined}
        data-front={route === 'overview' || undefined}
        data-waiting={waiting || undefined}
      >
        <div className="page-width">
          <Suspense
            fallback={<div className="page-loading" role="status" aria-label="Loading page" />}
          >
            <Boundary key={route} fallback={<PageNotLoaded />}>
              {entry ? (
                <Detail entry={entry} dark={dark} />
              ) : route === 'overview' ? (
                <Overview />
              ) : route === 'components' ? (
                <Components />
              ) : route === 'patterns' ? (
                <Patterns />
              ) : route === 'themes' ? (
                <Themes />
              ) : route === 'tokens' ? (
                <Tokens />
              ) : route === 'showcase' ? (
                <Showcase />
              ) : guide ? (
                <Guide id={guide} dark={dark} />
              ) : (
                <PageNotFound route={route} />
              )}
            </Boundary>
          </Suspense>
        </div>
        <Footer />
      </main>
    </>
  );
}

// The saved theme comes first, because the overview measures its elements when it is drawn.
syncTheme(document, window, { appearance: false });
// index.html applies these rules before the first paint next time.
const keepCss = (theme: ThemeSettings) => {
  try {
    const css = [localStorage.getItem('forma-theme-settings-v1'), themeCss(theme)];
    localStorage.setItem('forma-docs-saved-css', JSON.stringify(css));
  } catch {
    // Then the saved theme arrives with the script.
  }
};
keepCss(readTheme());
watchTheme(keepCss);
createRoot(document.getElementById('root')!).render(<App />);
