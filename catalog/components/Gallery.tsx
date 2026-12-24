import { startTransition, useEffect, useRef, useState } from 'react';
import { Link as LinkIcon } from 'lucide-react';
import { components } from '../destinations';
import { isReturning } from '../place';
import { parametersIn } from '../playground/address';
import { categories, type EntryId } from '../registry';
import { lineFor } from './gallery-lines';
import Thumb from './thumbs';

/** The groups of the sidebar, each in the order it has there. */
const groups = categories.map((name) => ({
  id: name.toLowerCase().replaceAll(' ', '-'),
  name,
  items: components.filter((entry) => entry.category === name),
}));
/** What the first screen shows arrives with the page. */
const first = groups.flatMap(({ items }) => items.map(({ id }) => id)).slice(0, 9);

/*
  The name is the link, and it covers the whole tile. The component above it is a picture of itself:
  nothing in it can be pressed or reached. Its stage has the same height before it is drawn.
*/
function Tile({ id, name, drawn }: { id: EntryId; name: string; drawn: boolean }) {
  return (
    <li className="gallery-tile" data-catalog-entry={id}>
      <div className="gallery-stage" inert aria-hidden="true">
        {drawn && (
          <div className="specimen-stage" data-thumb={id}>
            <Thumb id={id} />
          </div>
        )}
      </div>
      <h3>
        <a href={'#/' + id} aria-describedby={'line-' + id}>
          {name}
        </a>
      </h3>
      <p id={'line-' + id}>{lineFor(id)}</p>
    </li>
  );
}

/** The page of all components. */
export function Gallery() {
  const page = useRef<HTMLElement>(null);
  const [drawn, setDrawn] = useState<ReadonlySet<string>>(() => new Set(first));
  // The others are drawn before they come into view, all that are near in one go.
  useEffect(() => {
    const watch = new IntersectionObserver(
      (seen) => {
        const near = seen
          .filter(({ isIntersecting }) => isIntersecting)
          .map(({ target }) => target as HTMLElement);
        if (!near.length) return;
        near.forEach((tile) => watch.unobserve(tile));
        const ids = near.map((tile) => tile.dataset.catalogEntry!);
        startTransition(() => setDrawn((last) => new Set([...last, ...ids])));
      },
      { rootMargin: '1000px 0px' },
    );
    for (const tile of page.current!.querySelectorAll('.gallery-tile')) watch.observe(tile);
    return () => watch.disconnect();
  }, []);
  useEffect(() => {
    // #/components?section=forms
    const follow = () => {
      const asked = parametersIn(location.hash).get('section');
      if (!isReturning() && groups.some(({ id }) => id === asked))
        document.getElementById('group-' + asked)?.scrollIntoView({ behavior: 'instant' });
    };
    follow();
    window.addEventListener('hashchange', follow);
    return () => window.removeEventListener('hashchange', follow);
  }, []);
  return (
    <section className="gallery" ref={page} aria-labelledby="collection-title">
      <header className="doc-heading">
        <h1 id="collection-title">Components</h1>
        <p>
          All {components.length}, by what they are for. Each one has a page with its options, in
          HTML and in React.
        </p>
      </header>
      {groups.map(({ id, name, items }) => (
        <section className="group" id={'group-' + id} aria-labelledby={'title-' + id} key={id}>
          <h2 id={'title-' + id}>
            <a href={'#/components?section=' + id}>
              {name}
              <LinkIcon aria-hidden="true" />
            </a>
          </h2>
          <ul role="list">
            {items.map((entry) => (
              <Tile
                key={entry.id}
                id={entry.id as EntryId}
                name={entry.name}
                drawn={drawn.has(entry.id)}
              />
            ))}
          </ul>
        </section>
      ))}
    </section>
  );
}
