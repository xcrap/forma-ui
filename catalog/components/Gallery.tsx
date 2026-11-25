import { useState } from 'react';
import { ArrowRight, ArrowUpRight } from 'lucide-react';
import { entries, categories, isPattern, type Category } from '../registry';
import { DeskFeature, FeaturedComponents, PatternExamples } from './Specimen';

const components = entries
  .filter((entry) => !isPattern(entry))
  .sort((left, right) => left.name.localeCompare(right.name));

export function Gallery({ patterns = false }: { patterns?: boolean }) {
  const [filter, setFilter] = useState<Category | 'All'>('All');
  return (
    <div className="library-overview">
      <header className="library-intro">
        <h1>{patterns ? 'Admin patterns' : 'Component library'}</h1>
        <p>
          {patterns
            ? 'Working examples of the forms and workflows behind an editorial desk.'
            : 'Composable interface components for HTML and React, with shared CSS variables for color, spacing and motion.'}
        </p>
        {!patterns && (
          <div className="library-actions">
            <a href="#/installation" data-ui="button" data-size="sm">
              Get started <ArrowRight aria-hidden="true" />
            </a>
            <a className="library-text-link" href="/examples/html/">
              Open HTML demo <ArrowUpRight aria-hidden="true" />
            </a>
          </div>
        )}
      </header>
      {patterns ? (
        <>
          <DeskFeature />
          <section className="collection" aria-labelledby="collection-title">
            <h2 id="collection-title">Patterns</h2>
            <PatternExamples />
          </section>
        </>
      ) : (
        <>
          <FeaturedComponents />
          <section className="collection" aria-labelledby="collection-title">
            <div className="collection-heading">
              <h2 id="collection-title">Components</h2>
              <span>{components.length} components</span>
            </div>
            <div className="category-list" aria-label="Filter components">
              {(['All', ...categories] as const).map((category) => (
                <button
                  key={category}
                  type="button"
                  aria-pressed={filter === category}
                  onClick={() => setFilter(category)}
                >
                  {category === 'All' ? 'All components' : category}
                </button>
              ))}
            </div>
            <div className="component-directory" aria-label="Component directory">
              {components
                .filter((entry) => filter === 'All' || entry.category === filter)
                .map((entry) => (
                  <a data-catalog-entry={entry.id} href={'#/' + entry.id} key={entry.id}>
                    <span className="directory-icon">
                      <entry.icon aria-hidden="true" />
                    </span>
                    <div>
                      <h3>{entry.name}</h3>
                      <p>{entry.description}</p>
                    </div>
                    <ArrowRight aria-hidden="true" />
                  </a>
                ))}
            </div>
          </section>
        </>
      )}
      <a className="photo-credit-link" href="/examples/html/#photo-credits">
        Photograph credits
      </a>
    </div>
  );
}
