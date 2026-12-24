import { lazy, startTransition, Suspense, useEffect, useRef, useState } from 'react';
import { entries, categories, isPattern, type Category, type Entry } from '../registry';
import { Boundary } from './Boundary';
import { interrupt, perform } from './perform';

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
  command: [4, 6, 2],
  dropdown: [5, 3],
  context: [6, 3],
  'action-bar': [7, 6],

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
  'input',
  'password-input',
  'select',
  'autocomplete',
  'checkbox',
  'radio',
  'progress',
  'skeleton',
  'avatar',
  'flag',
  'icon',
  'kbd',
]);

/*
  A specimen lies still for the keyboard and for touch, where its name is a link to its page. Under
  a mouse it is the component itself, and the link covers only what is left of the cell.
*/
function Specimen({ entry, live }: { entry: Entry; live: boolean }) {
  const [, columns = 4, rows = 1] = sheet[entry.id] ?? [];
  const [inHand, setInHand] = useState(false);
  const stage = useRef<HTMLDivElement>(null);
  /** A list that gets shorter while someone uses it moves nothing below. */
  const hold = () => {
    stage.current!.style.minBlockSize = stage.current!.getBoundingClientRect().height + 'px';
  };
  /** It lies down again once neither the pointer nor the cursor is in it. */
  const settle = (cell: HTMLElement) => {
    if (cell.matches(':hover') || stage.current!.querySelector(':focus')) return;
    setInHand(false);
    stage.current!.style.minBlockSize = '';
  };
  return (
    <div
      className="specimen"
      data-catalog-entry={entry.id}
      data-columns={columns}
      data-rows={rows > 1 ? rows : undefined}
      data-half={halves.has(entry.id) || undefined}
      data-in-hand={inHand || undefined}
      onPointerEnter={({ pointerType, currentTarget }) => {
        if (pointerType !== 'mouse') return;
        setInHand(true);
        hold();
        perform(entry.id, currentTarget, 140);
      }}
      onPointerLeave={({ currentTarget }) => settle(currentTarget)}
      onBlur={({ currentTarget }) => requestAnimationFrame(() => settle(currentTarget))}
      onFocus={(event) => {
        if (!event.target.matches('.specimen-name a:focus-visible')) return;
        hold();
        perform(entry.id, event.currentTarget);
      }}
    >
      <h3 className="specimen-name">
        <a href={'#/' + entry.id}>{entry.name}</a>
      </h3>
      <div
        className="specimen-stage"
        ref={stage}
        data-thumb={entry.id}
        inert={!inHand}
        aria-hidden={!inHand || undefined}
        onPointerDownCapture={(event) => interrupt(event.currentTarget.parentElement!)}
        onSubmit={(event) => event.preventDefault()}
      >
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
  const placed = components
    .filter((entry) => entry.category === category)
    .sort((left, right) => (sheet[left.id]?.[0] ?? 99) - (sheet[right.id]?.[0] ?? 99));
  return (
    <section className="group" aria-labelledby={'group-' + category.replace(' ', '-')}>
      <h2 id={'group-' + category.replace(' ', '-')}>{category}</h2>
      <div className="group-sheet">
        {placed.map((entry) => (
          <Specimen entry={entry} live={live} key={entry.id} />
        ))}
      </div>
    </section>
  );
}

/** The page of all components. `live` draws the specimens. */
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
  const shown = categories.filter((category) => filter === 'All' || category === filter);
  const count = components.filter((entry) => shown.includes(entry.category)).length;
  return (
    <section className="gallery" ref={top} aria-labelledby="collection-title">
      <div className="gallery-heading">
        <h1 id="collection-title">Components</h1>
        <span role="status">
          {count === components.length ? count + ' in total' : count + ' of ' + components.length}
        </span>
        <p>
          Each one at its own size, ready to try. Its name opens the page with every option, in HTML
          and in React.
        </p>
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
