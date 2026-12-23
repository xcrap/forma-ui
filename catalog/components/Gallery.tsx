import { lazy, startTransition, Suspense, useEffect, useRef, useState } from 'react';
import { ArrowRight } from 'lucide-react';
import { entries, categories, isPattern, type Category, type Entry } from '../registry';
import { QuickTheme } from './QuickTheme';
import { Wall } from './Wall';

const Thumb = lazy(() => import('./thumbs'));
const components = entries
  .filter((entry) => !isPattern(entry))
  .sort((left, right) => left.name.localeCompare(right.name));

function Tile({ entry, live }: { entry: Entry; live: boolean }) {
  return (
    <div className="tile" data-catalog-entry={entry.id}>
      {/* A picture of the component. The link below names it and covers the tile. */}
      <div className="tile-stage" data-thumb={entry.id} inert aria-hidden="true">
        {live && (
          <Suspense>
            <div className="thumb">
              <Thumb id={entry.id} />
            </div>
          </Suspense>
        )}
      </div>
      <h3>
        <a href={'#/' + entry.id}>{entry.name}</a>
      </h3>
    </div>
  );
}

export function Gallery() {
  const [filter, setFilter] = useState<Category | 'All'>('All');
  const [live, setLive] = useState(false);
  const heading = useRef<HTMLHeadingElement>(null);
  // The hero and the wall paint first. The miniatures follow in an interruptible render.
  useEffect(() => startTransition(() => setLive(true)), []);
  const shown = components.filter((entry) => filter === 'All' || entry.category === filter);
  function browse() {
    heading.current?.scrollIntoView({
      behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth',
    });
    heading.current?.focus({ preventScroll: true });
  }
  return (
    <div className="overview">
      <div className="overview-top">
        <header className="hero">
          <h1>Component library for HTML and React</h1>
          <p>
            {components.length} components built on native elements and themed with a handful of CSS
            variables. The same markup, from plain HTML or React.
          </p>
          <div className="hero-actions">
            <a href="#/installation" data-ui="button">
              Get started <ArrowRight aria-hidden="true" />
            </a>
            <a
              href="#/overview"
              data-ui="button"
              data-variant="secondary"
              onClick={(event) => {
                event.preventDefault();
                browse();
              }}
            >
              Browse components
            </a>
          </div>
        </header>
        <div className="hero-theme">
          <QuickTheme />
        </div>
      </div>
      <Wall />
      <section className="directory" aria-labelledby="collection-title">
        <div className="directory-heading">
          <h2 id="collection-title" tabIndex={-1} ref={heading}>
            Components
          </h2>
          <span role="status">
            {shown.length === components.length
              ? components.length + ' in total'
              : shown.length + ' of ' + components.length}
          </span>
        </div>
        <div className="category-list" role="group" aria-label="Filter by category">
          {(['All', ...categories] as const).map((category) => (
            <button
              key={category}
              type="button"
              aria-pressed={filter === category}
              onClick={() => setFilter(category)}
            >
              {category}
            </button>
          ))}
        </div>
        <div className="tiles">
          {shown.map((entry) => (
            <Tile entry={entry} live={live} key={entry.id} />
          ))}
        </div>
      </section>
    </div>
  );
}
