// First, so it hears about a new address before any page does.
import { settle } from './place';
import { lazy, Suspense, useEffect, useLayoutEffect, useRef, useState, useTransition } from 'react';
import { createRoot } from 'react-dom/client';
import { Moon, Sun } from 'lucide-react';
import { Boundary, PageNotLoaded } from './components/Boundary';
import { Brand } from './components/Brand';
import {
  readTheme,
  saveAppearance,
  syncTheme,
  themeCss,
  watchTheme,
  type ThemeSettings,
} from '@forma-ui/core/theme';
import { useAppearance } from './components/ThemeControls';
import { ThemeEditor } from './components/ThemeEditor';
import { Overview } from './components/Overview';
import { Footer } from './components/Footer';
import { Showcase } from './components/Showcase';
import { MobileNav, SearchLibrary, Sidebar } from './components/Navigation';
import { entries, guides, isPattern } from './registry';

const pages = {
  detail: () => import('./components/Detail'),
  guides: () => import('./components/Guides'),
  tokens: () => import('./components/Tokens'),
  patterns: () => import('./components/Patterns'),
};
const Detail = lazy(() => pages.detail().then((module) => ({ default: module.Detail })));
const Install = lazy(() => pages.guides().then((module) => ({ default: module.Install })));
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
  const route = window.location.hash.split('?')[0].replace(/^#\/?/, '') || 'overview';
  if (route === 'modal') return 'dialog';
  if (route === 'phone') return 'phone-input';
  return route;
};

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
  const asked = entries.find((item) => item.id === target);
  const wide = route === 'overview' || route === 'showcase';
  const title = entry?.name ?? guides.find((guide) => guide.id === route)?.name ?? 'Page not found';
  const tab =
    target === 'tokens' || target === 'installation'
      ? 'Guides'
      : target === 'patterns' || (asked && isPattern(asked))
        ? 'Patterns'
        : target === 'showcase'
          ? 'Showcase'
          : 'Components';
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
      <header className="masthead">
        <div className="brand-group">
          <MobileNav route={target} />
          <Brand />
          <span className="version">v0.1</span>
        </div>
        <nav className="top-links" aria-label="Sections">
          {[
            ['Components', 'overview'],
            ['Patterns', 'patterns'],
            ['Guides', 'installation'],
            ['Showcase', 'showcase'],
          ].map(([name, id]) => (
            <a key={id} href={'#/' + id} aria-current={tab === name ? 'true' : undefined}>
              {name}
            </a>
          ))}
        </nav>
        <div className="header-actions">
          <SearchLibrary />
          <ThemeEditor />
          <button
            type="button"
            className="icon-button"
            aria-label={dark ? 'Use light theme' : 'Use dark theme'}
            onClick={() => saveAppearance(dark ? 'light' : 'dark')}
          >
            {dark ? <Moon /> : <Sun />}
          </button>
        </div>
      </header>
      {!wide && <Sidebar route={target} />}
      <main
        id="main-content"
        tabIndex={-1}
        ref={main}
        data-wide={wide || undefined}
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
              ) : route === 'patterns' ? (
                <Patterns />
              ) : route === 'tokens' ? (
                <Tokens />
              ) : route === 'showcase' ? (
                <Showcase />
              ) : route === 'installation' ? (
                <Install />
              ) : (
                <article className="page-intro">
                  <h1>Page not found</h1>
                  <a href="#/overview">Browse the component library</a>
                </article>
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
    localStorage.setItem('forma-docs-theme-css', JSON.stringify(css));
  } catch {
    // Then the saved theme arrives with the script.
  }
};
keepCss(readTheme());
watchTheme(keepCss);
// index.html draws the header and the headline. If they are on screen, the opening leaves them there.
const still = document.querySelector('.still .copy');
if (still?.checkVisibility({ visibilityProperty: true }))
  document.documentElement.dataset.opening = 'seen';
createRoot(document.getElementById('root')!).render(<App />);
