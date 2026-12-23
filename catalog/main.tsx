import { lazy, Suspense, useEffect, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { Moon, Sun } from 'lucide-react';
import '@fontsource/instrument-serif/latin-400.css';
import '@forma-ui/core/styles.css';
import './styles/shell.css';
import './styles/gallery.css';
import './styles/pages.css';
import { Brand } from './components/Brand';
import { ThemeEditor } from './components/ThemeEditor';
import { Gallery } from './components/Gallery';
import { Patterns } from './components/Patterns';
import { MobileNav, SearchLibrary, Sidebar } from './components/Navigation';
import { entries, guides, isPattern } from './registry';

const Detail = lazy(() =>
  import('./components/Detail').then((module) => ({ default: module.Detail })),
);
const Install = lazy(() =>
  import('./components/Guides').then((module) => ({ default: module.Install })),
);
const Tokens = lazy(() =>
  import('./components/Guides').then((module) => ({ default: module.Tokens })),
);

const currentRoute = () => {
  const route = window.location.hash.split('?')[0].replace(/^#\/?/, '') || 'overview';
  if (route === 'modal') return 'dialog';
  if (route === 'phone') return 'phone-input';
  return route;
};

function App() {
  const [route, setRoute] = useState(currentRoute);
  const [dark, setDark] = useState(() => {
    try {
      return localStorage.getItem('forma-theme') === 'dark';
    } catch {
      return false;
    }
  });
  const main = useRef<HTMLElement>(null);
  useEffect(() => {
    function navigate() {
      const next = currentRoute();
      if (next === route) return;
      setRoute(next);
      window.scrollTo({ top: 0, behavior: 'instant' });
      main.current?.focus({ preventScroll: true });
    }
    window.addEventListener('hashchange', navigate);
    return () => window.removeEventListener('hashchange', navigate);
  }, [route]);
  useEffect(() => {
    document.documentElement.dataset.theme = dark ? 'dark' : 'light';
    try {
      localStorage.setItem('forma-theme', dark ? 'dark' : 'light');
    } catch {
      /* Theme works without storage. */
    }
    // Browser chrome follows the page rather than the system preference.
    const page = getComputedStyle(document.documentElement).getPropertyValue('--ui-bg').trim();
    if (page) document.querySelector<HTMLMetaElement>('meta[name="theme-color"]')!.content = page;
  }, [dark]);
  const entry = entries.find((item) => item.id === route);
  const title = entry?.name ?? guides.find((guide) => guide.id === route)?.name ?? 'Page not found';
  const tab =
    route === 'tokens' || route === 'installation'
      ? 'Guides'
      : route === 'patterns' || (entry && isPattern(entry))
        ? 'Patterns'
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
          <MobileNav route={route} />
          <Brand />
          <span className="version">v0.1</span>
        </div>
        <nav className="top-links" aria-label="Sections">
          {[
            ['Components', 'overview'],
            ['Patterns', 'patterns'],
            ['Guides', 'installation'],
          ].map(([name, id]) => (
            <a key={id} href={'#/' + id} aria-current={tab === name ? 'true' : undefined}>
              {name}
            </a>
          ))}
          <a className="showcase-link" href="/examples/html/">
            Showcase
          </a>
        </nav>
        <div className="header-actions">
          <SearchLibrary />
          <ThemeEditor />
          <button
            type="button"
            className="icon-button"
            aria-label={dark ? 'Use light theme' : 'Use dark theme'}
            onClick={() => setDark(!dark)}
          >
            {dark ? <Moon /> : <Sun />}
          </button>
        </div>
      </header>
      <Sidebar route={route} />
      <main id="main-content" tabIndex={-1} ref={main}>
        <div className="page-width">
          {entry && (
            <nav className="breadcrumb" aria-label="Breadcrumb">
              <a href={isPattern(entry) ? '#/patterns' : '#/overview'}>
                {isPattern(entry) ? 'Patterns' : 'Components'}
              </a>
              <span className="breadcrumb-divider" aria-hidden="true">
                /
              </span>
              <span aria-current="page">{title}</span>
            </nav>
          )}
          <Suspense fallback={<div role="status">Loading page…</div>}>
            {entry ? (
              <Detail key={entry.id} entry={entry} dark={dark} />
            ) : route === 'overview' ? (
              <Gallery />
            ) : route === 'patterns' ? (
              <Patterns />
            ) : route === 'tokens' ? (
              <Tokens />
            ) : route === 'installation' ? (
              <Install />
            ) : (
              <article className="page-intro">
                <h1>Page not found</h1>
                <a href="#/overview">Browse the component library</a>
              </article>
            )}
          </Suspense>
        </div>
      </main>
    </>
  );
}

createRoot(document.getElementById('root')!).render(<App />);
