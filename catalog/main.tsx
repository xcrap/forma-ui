// First, so it hears about a new address before any page does.
import { settle } from './place';
import { Suspense, use, useEffect, useLayoutEffect, useRef, useState, useTransition } from 'react';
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
import { TitleAlone } from './intros';
import { entries, guides } from './registry';
import {
  currentRoute,
  fetchFile,
  fetchOthers,
  fetchPage,
  guideIds,
  isHere,
  pageFor,
  routeIn,
  type PageName,
} from './pages';

/** A page whose file comes on its own. It is drawn at once when the file is here already. */
function Page({ name, ...props }: { name: PageName; [prop: string]: unknown }) {
  const Drawn = use(fetchFile(name));
  return <Drawn {...props} />;
}

/**
 * Safari leaves a control where it is when Tab reaches it and part of it shows already, even if the
 * rest is behind the bars at the top.
 */
function keepFocusClear(event: KeyboardEvent) {
  if (event.key !== 'Tab') return;
  requestAnimationFrame(() => {
    const target = document.activeElement;
    if (!target?.closest('main') || target.closest('.doc-bar, dialog, [popover]')) return;
    const { top, height } = target.getBoundingClientRect();
    const bars = parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop);
    if (top < bars && height < window.innerHeight - bars)
      window.scrollBy({ top: top - bars - 8, behavior: 'instant' });
  });
}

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
      // The page that is open stays until the next one can be drawn whole. With everything here
      // already that is at once.
      if (isHere(next)) return setRoute(next);
      const show = () => currentRoute() === next && startTransition(() => setRoute(next));
      startTransition(async () => {
        // A page that does not arrive says so itself.
        await fetchPage(next).catch(() => {});
        show();
      });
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
    let gone = false;
    const timer = setTimeout(() => fetchOthers(() => gone), 1500);
    return () => {
      gone = true;
      clearTimeout(timer);
    };
  }, []);
  useEffect(() => {
    document.documentElement.dataset.theme = appearance;
    // Browser chrome follows the page rather than the system preference.
    const page = getComputedStyle(document.body).backgroundColor;
    if (page) document.querySelector<HTMLMetaElement>('meta[name="theme-color"]')!.content = page;
  }, [appearance, dark]);
  useEffect(() => {
    // On the way to a link its page is fetched, so it opens with the click.
    const ahead = ({ target }: Event) => {
      const link = target instanceof Element && target.closest('a[href^="#/"]');
      if (link) fetchPage(routeIn((link as HTMLAnchorElement).hash)).catch(() => {});
    };
    const events = ['pointerover', 'focusin', 'touchstart'] as const;
    for (const event of events) document.addEventListener(event, ahead, { passive: true });
    return () => {
      for (const event of events) document.removeEventListener(event, ahead);
    };
  }, []);
  useEffect(() => {
    document.addEventListener('keydown', keepFocusClear);
    return () => document.removeEventListener('keydown', keepFocusClear);
  }, []);
  const entry = entries.find((item) => item.id === route);
  const guide = guideIds.find((id) => id === route);
  const name = pageFor(route);
  const wide = ['overview', 'showcase', 'themes'].includes(route);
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
            fallback={
              <>
                <TitleAlone of={route} />
                <div className="page-loading" role="status" aria-label="Loading page" />
              </>
            }
          >
            <Boundary key={route} fallback={<PageNotLoaded />}>
              {route === 'overview' ? (
                <Overview />
              ) : route === 'showcase' ? (
                <Showcase />
              ) : name ? (
                <Page name={name} entry={entry} id={guide} dark={dark} />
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
/*
  The header stands since the first paint. The rest comes in one piece with the page, unless a slow
  line would keep the reader waiting for it.
*/
const root = createRoot(document.getElementById('root')!);
const wait = (time: number) => new Promise((resolve) => setTimeout(resolve, time));
// When all files are here already, the title would be replaced before it has been on the screen.
const painted = new Promise((resolve) => {
  new PerformanceObserver(resolve).observe({ type: 'paint', buffered: true });
});
// Digits of one width are a file of their own. An example that starts without them is as wide as its
// usual digits first, and changes when they arrive.
const digits = document.fonts.load('1em "DM Sans Figures"', '0');
const ready = Promise.allSettled([fetchPage(currentRoute()), digits]);
void Promise.all([Promise.race([ready, wait(1500)]), Promise.race([painted, wait(100)])]).then(() =>
  root.render(<App />),
);
