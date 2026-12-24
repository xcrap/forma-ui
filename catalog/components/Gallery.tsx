import { lazy, startTransition, Suspense, useEffect, useRef, useState } from 'react';
import { entries, categories, isPattern, type Category, type Entry } from '../registry';
import { isReturning } from '../place';
import { Boundary } from './Boundary';
import { perform } from './perform';

const Thumb = lazy(() => import('./thumbs'));
const components = entries
  .filter((entry) => !isPattern(entry))
  .sort((left, right) => left.name.localeCompare(right.name));

/*
  How each group is set on the sheet: columns out of twelve, in an order that fills its rows. A
  third number is how many rows an entry stands beside. An entry missing here still appears, at the
  end of its group.
*/
const sheet: Partial<Record<Entry['id'], [order: number, columns: number, rows?: number]>> = {
  button: [1, 5],
  'button-group': [2, 3],
  toggle: [3, 4],
  command: [4, 6],
  dropdown: [5, 3],
  context: [6, 3],

  field: [1, 4],
  input: [2, 4],
  'password-input': [3, 4],
  select: [4, 4],
  autocomplete: [5, 4],
  'phone-input': [6, 4],
  checkbox: [7, 3],
  radio: [8, 3],
  switch: [9, 3],
  rating: [10, 3],
  calendar: [11, 4, 3],
  'date-picker': [12, 4],
  'datetime-picker': [13, 4],
  'time-picker': [14, 4],
  'otp-input': [15, 4],
  'color-picker': [16, 4],
  pillbox: [17, 4],
  segmented: [18, 4],
  slider: [19, 4],
  'number-input': [20, 4],
  editor: [21, 6],
  composer: [22, 6],
  textarea: [23, 6],
  'file-upload': [24, 6],

  badge: [1, 4],
  toast: [2, 4],
  tooltip: [3, 4],
  callout: [4, 6],
  banner: [5, 6],
  dialog: [6, 4],
  'alert-dialog': [7, 4],
  'empty-state': [8, 4],
  progress: [9, 6],
  skeleton: [10, 6],

  accordion: [1, 5],
  card: [2, 4],
  popover: [3, 3],
  resizable: [4, 6, 2],
  heading: [5, 3],
  separator: [6, 3],
  text: [7, 6],

  navbar: [1, 6],
  breadcrumbs: [2, 3],
  brand: [3, 3],
  sidebar: [4, 7],
  carousel: [5, 5],
  stepper: [6, 5],
  tabs: [7, 4],
  pagination: [8, 3],

  chart: [1, 8, 2],
  stat: [2, 4],
  meter: [3, 4],
  table: [4, 6],
  kanban: [5, 6],
  heatmap: [6, 7],
  compare: [7, 5],
  timeline: [8, 4],
  tree: [9, 4],
  'description-list': [10, 4],
  'hover-card': [11, 4],
  profile: [12, 4],
  item: [13, 4],
  avatar: [14, 3],
  flag: [15, 3],
  icon: [16, 3],
  kbd: [17, 3],
};
/** Small enough to share a row on a phone, and placed next to each other in the sheet. */
const halves = new Set<Entry['id']>([
  'button-group',
  'toggle',
  'dropdown',
  'context',
  'input',
  'password-input',
  'select',
  'autocomplete',
  'checkbox',
  'radio',
  'date-picker',
  'switch',
  'toast',
  'tooltip',
  'progress',
  'skeleton',
  'popover',
  'heading',
  'meter',
  'profile',
  'avatar',
  'flag',
  'icon',
  'kbd',
]);

function Specimen({ entry, live }: { entry: Entry; live: boolean }) {
  const [, columns = 4, rows = 1] = sheet[entry.id] ?? [];
  return (
    <div
      className="specimen"
      data-catalog-entry={entry.id}
      data-columns={columns}
      data-rows={rows > 1 ? rows : undefined}
      data-half={halves.has(entry.id) || undefined}
      onPointerEnter={(event) => {
        if (event.pointerType === 'mouse') perform(entry.id, event.currentTarget);
      }}
      onFocus={(event) => {
        if (event.target.matches(':focus-visible')) perform(entry.id, event.currentTarget);
      }}
    >
      <h4>
        <a href={'#/' + entry.id}>{entry.name}</a>
        <code aria-hidden="true">data-ui="{entry.id}"</code>
      </h4>
      {/* The component itself, at its own size. The link above names it and covers the specimen. */}
      <div className="specimen-stage" data-thumb={entry.id} inert aria-hidden="true">
        {live && (
          <Boundary fallback={null}>
            <Suspense>
              <Thumb id={entry.id} />
            </Suspense>
          </Boundary>
        )}
      </div>
    </div>
  );
}

function Group({ category, live }: { category: Category; live: boolean }) {
  const items = components.filter((entry) => entry.category === category);
  const placed = [...items].sort(
    (left, right) => (sheet[left.id]?.[0] ?? 99) - (sheet[right.id]?.[0] ?? 99),
  );
  return (
    <section className="group" aria-labelledby={'group-' + category.replace(' ', '-')}>
      <div className="group-index">
        <h3 id={'group-' + category.replace(' ', '-')}>{category}</h3>
        {/* The same links again for the eye: every name in the group, in alphabetical order. */}
        <ul aria-hidden="true">
          {items.map((entry) => (
            <li key={entry.id}>
              <a
                href={'#/' + entry.id}
                tabIndex={-1}
                onPointerEnter={(event) => point(event.currentTarget, entry.id, true)}
                onPointerLeave={(event) => point(event.currentTarget, entry.id, false)}
              >
                {entry.name}
              </a>
            </li>
          ))}
        </ul>
      </div>
      <div className="group-sheet">
        {placed.map((entry) => (
          <Specimen entry={entry} live={live} key={entry.id} />
        ))}
      </div>
    </section>
  );
}

/** A name in the margin points at its component on the sheet. */
function point(link: Element, id: Entry['id'], on: boolean) {
  const specimen = link.closest('.group')?.querySelector(`[data-catalog-entry='${id}']`);
  specimen?.toggleAttribute('data-pointed', on);
}

export function Gallery() {
  // The choice belongs to the page in the history, so Back shows the same list again.
  const [filter, setFilter] = useState<Category | 'All'>(() => history.state?.filter ?? 'All');
  const [live, setLive] = useState(false);
  const top = useRef<HTMLElement>(null);
  function choose(next: Category | 'All') {
    setFilter(next);
    history.replaceState({ ...history.state, filter: next }, '');
    // The buttons follow the page down, so a new choice starts at the top of the list again.
    const start = top.current!.getBoundingClientRect().top;
    if (start < 0) window.scrollBy({ top: start, behavior: 'instant' });
  }
  // The first screen paints first. The specimens follow in an interruptible render.
  useEffect(() => startTransition(() => setLive(true)), []);
  useEffect(() => {
    // Another address of this page keeps the list as it is, or has one of its own.
    const keep = () => {
      if (history.state?.filter) setFilter(history.state.filter);
      else history.replaceState({ ...history.state, filter }, '');
    };
    window.addEventListener('hashchange', keep);
    return () => window.removeEventListener('hashchange', keep);
  }, [filter]);
  useEffect(() => {
    const show = () => {
      if (!location.hash.endsWith('?section=components') || isReturning()) return;
      top.current!.scrollIntoView({ block: 'start', behavior: 'instant' });
      top.current!.querySelector('h2')!.focus({ preventScroll: true });
    };
    show();
    window.addEventListener('hashchange', show);
    return () => window.removeEventListener('hashchange', show);
  }, []);
  const shown = categories.filter((category) => filter === 'All' || category === filter);
  const count = components.filter((entry) => shown.includes(entry.category)).length;
  return (
    <section className="gallery" ref={top} aria-labelledby="collection-title">
      <div className="gallery-heading">
        <h2 id="collection-title" tabIndex={-1}>
          Components
        </h2>
        <span role="status">
          {count === components.length ? count + ' in total' : count + ' of ' + components.length}
        </span>
      </div>
      <div className="category-list" role="group" aria-label="Filter by category">
        {(['All', ...categories] as const).map((category) => (
          <button
            key={category}
            type="button"
            aria-pressed={filter === category}
            onClick={() => choose(category)}
          >
            {category}
          </button>
        ))}
      </div>
      {shown.map((category) => (
        <Group category={category} live={live} key={category} />
      ))}
    </section>
  );
}
