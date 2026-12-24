import {
  lazy,
  Suspense,
  useDeferredValue,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type KeyboardEvent,
} from 'react';
import { Menu, Search, X } from 'lucide-react';
import { categories, entries, guides, isPattern, type EntryId } from '../registry';
import { handleSearchShortcut } from '../search-shortcut';
import { find, type Destination } from '../search';
import { Boundary } from './Boundary';

const Thumb = lazy(() => import('./thumbs'));
type Group = { title: string; items: readonly Destination[] };

const byName = (left: Destination, right: Destination) => left.name.localeCompare(right.name);
const components: Destination[] = entries.filter((entry) => !isPattern(entry)).sort(byName);
const patterns: Destination[] = entries.filter(isPattern).sort(byName);
const pages: Destination[] = guides.map((guide) => ({ ...guide, category: 'Guide' }));

const everything = [...components, ...pages, ...patterns];

const railGroups: Group[] = [
  { title: 'Guides', items: pages },
  ...categories.map((category) => ({
    title: category,
    items: components.filter((entry) => entry.category === category),
  })),
  { title: 'Pattern parts', items: patterns },
];

function showCurrentNavLink(pane: HTMLElement | null) {
  const active = pane?.querySelector<HTMLAnchorElement>('a[aria-current="page"]');
  if (!pane || !active || !pane.clientHeight) return;
  const page = pane.getBoundingClientRect();
  const item = active.getBoundingClientRect();
  // The name of the group sticks to the top of the list and takes a line of it.
  if (item.top < page.top + 40 || item.bottom > page.bottom) {
    // From the start of its group, or closer when the group is longer than the list is high.
    const group = active.closest('section')!.getBoundingClientRect().top;
    pane.scrollTop += Math.max(group, item.top - pane.clientHeight / 2) - page.top;
  }
}

function NavLinks({ route, onNavigate }: { route: string; onNavigate?: () => void }) {
  const scroller = useRef<HTMLDivElement>(null);
  const [text, setText] = useState('');
  const query = text.trim().toLowerCase();
  // While filtering, the list has the order of the search: the closest name first, in one group.
  const found = query ? find(everything, query).map(({ item }) => item) : [];
  const group = railGroups.find(({ title }) => query && title.toLowerCase().startsWith(query));
  const items = [...new Set([...found, ...(group?.items ?? [])])];
  const groups = query ? (items.length ? [{ title: 'Matches', items }] : []) : railGroups;
  useLayoutEffect(() => {
    if (!query) showCurrentNavLink(scroller.current);
    else scroller.current?.scrollTo({ top: 0 });
  }, [route, query]);
  return (
    <>
      <div className="rail-filter">
        <Search aria-hidden="true" />
        <input
          type="search"
          aria-label="Filter this list"
          placeholder="Filter"
          autoComplete="off"
          spellCheck={false}
          value={text}
          onChange={(event) => setText(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === 'Escape' && text) {
              // The first Escape empties the field. The next one closes the drawer around it.
              event.preventDefault();
              setText('');
            }
            if (event.key === 'Enter') {
              scroller.current?.querySelector<HTMLAnchorElement>('a')?.click();
            }
          }}
        />
      </div>
      <div className="rail-scroll" ref={scroller}>
        <nav aria-label="Library navigation">
          {groups.map((group) => (
            <section key={group.title}>
              <h2>{group.title}</h2>
              <ul>
                {group.items.map((item, index) => (
                  <li key={item.id}>
                    <a
                      href={'#/' + item.id}
                      aria-current={route === item.id ? 'page' : undefined}
                      // Enter in the field opens this one.
                      data-active={query && index === 0 ? '' : undefined}
                      onClick={() => {
                        setText('');
                        onNavigate?.();
                      }}
                    >
                      {item.name}
                    </a>
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </nav>
        {!groups.length && <p role="status">Nothing here is called “{text.trim()}”.</p>}
      </div>
    </>
  );
}

export function Sidebar({ route }: { route: string }) {
  return (
    <aside className="sidebar">
      <NavLinks route={route} />
    </aside>
  );
}

export function MobileNav({ route }: { route: string }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const id = useId();
  return (
    <div className="mobile-nav">
      <button
        type="button"
        className="icon-button"
        aria-label="Open navigation"
        aria-controls={id}
        aria-haspopup="dialog"
        onClick={() => {
          dialog.current?.showModal();
          showCurrentNavLink(dialog.current?.querySelector('.rail-scroll') ?? null);
        }}
      >
        <Menu />
      </button>
      <dialog
        className="drawer"
        id={id}
        ref={dialog}
        aria-label="Library navigation"
        onClick={(event) => {
          if (event.target === dialog.current) dialog.current.close();
        }}
      >
        <div className="drawer-body">
          <div className="drawer-heading">
            <strong>Menu</strong>
            <button
              type="button"
              className="icon-button"
              aria-label="Close navigation"
              onClick={() => dialog.current?.close()}
            >
              <X />
            </button>
          </div>
          <NavLinks route={route} onNavigate={() => dialog.current?.close()} />
        </div>
      </dialog>
    </div>
  );
}

const shortcut = /Mac|iPhone|iPad/.test(navigator.platform) ? '⌘ K' : 'Ctrl K';

const searchGroups: Group[] = [
  { title: 'Guides', items: pages },
  { title: 'Components', items: components },
  { title: 'Pattern parts', items: patterns },
];

/** The closest name leads, and the group that holds it comes first. */
function search(text: string) {
  if (!text.trim()) return searchGroups;
  const found = find(everything, text);
  return searchGroups
    .map(({ title, items }) => {
      const ranked = found.filter(({ item }) => items.includes(item));
      return { title, items: ranked.map(({ item }) => item), best: ranked[0]?.score ?? Infinity };
    })
    .filter(({ items }) => items.length)
    .sort((left, right) => left.best - right.best);
}

/** The highlighted result as it looks on a page, with the attribute that makes it. */
function Preview({ item }: { item: Destination }) {
  const component = components.includes(item);
  return (
    <div className="search-preview" aria-hidden="true">
      <div className="search-stage" inert>
        {component ? (
          <Boundary fallback={null}>
            <Suspense>
              <div className="specimen-stage" data-thumb={item.id} key={item.id}>
                <Thumb id={item.id as EntryId} />
              </div>
            </Suspense>
          </Boundary>
        ) : (
          <strong>{item.name}</strong>
        )}
      </div>
      <p>{item.description}</p>
      {component && <code>data-ui="{item.id}"</code>}
    </div>
  );
}

export function SearchLibrary() {
  const dialog = useRef<HTMLDialogElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const results = useRef<HTMLDivElement>(null);
  const [opened, setOpened] = useState(false);
  const [query, setQuery] = useState('');
  const [pointed, setPointed] = useState<string | null>(null);
  const groupId = useId();
  function open() {
    if (dialog.current?.open) return;
    setQuery('');
    setPointed(null);
    setOpened(true);
    dialog.current?.showModal();
    results.current?.scrollTo({ top: 0 });
    input.current?.focus();
  }
  useEffect(() => {
    function toggle() {
      if (dialog.current?.open) dialog.current.close();
      else open();
    }
    document.addEventListener('keydown', handleSearchShortcut);
    document.addEventListener('forma:toggle-search', toggle);
    return () => {
      document.removeEventListener('keydown', handleSearchShortcut);
      document.removeEventListener('forma:toggle-search', toggle);
    };
  }, []);
  const groups = search(query);
  const all = groups.flatMap((group) => group.items);
  // Without a query the first component leads, so the dialog opens on something to look at.
  const first = query.trim() ? all[0] : components[0];
  const active = all.find((item) => item.id === pointed) ?? first;
  // Typing and arrow keys never wait for a preview to render.
  const previewed = useDeferredValue(active);
  const links = () => Array.from(results.current?.querySelectorAll('a') ?? []);
  function onResultKey(event: KeyboardEvent<HTMLAnchorElement>) {
    const list = links();
    const index = list.indexOf(event.currentTarget);
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      const next = index + (event.key === 'ArrowDown' ? 1 : -1);
      if (next < 0) input.current?.focus();
      else list[next]?.focus();
    } else if (
      (event.key.length === 1 || event.key === 'Backspace') &&
      !(event.metaKey || event.ctrlKey || event.altKey)
    ) {
      // Typing always continues the query, whichever result has focus.
      input.current?.focus();
    }
  }
  return (
    <>
      <button
        type="button"
        className="search-trigger"
        onClick={open}
        aria-label={'Search library ' + shortcut}
      >
        <Search aria-hidden="true" />
        <span>Search library</span>
        <kbd aria-hidden="true">{shortcut}</kbd>
      </button>
      <dialog
        className="search-dialog"
        ref={dialog}
        aria-label="Search the library"
        onClose={() => setOpened(false)}
        onClick={(event) => {
          if (event.target === dialog.current) dialog.current.close();
        }}
      >
        <div className="search-panel">
          <div className="search-input">
            <Search aria-hidden="true" />
            <input
              ref={input}
              aria-label="Search components and guides"
              placeholder="Search components and guides"
              autoComplete="off"
              spellCheck={false}
              value={query}
              onChange={(event) => {
                setQuery(event.target.value);
                setPointed(null);
                results.current?.scrollTo({ top: 0 });
              }}
              onKeyDown={(event) => {
                if (event.nativeEvent.isComposing) return;
                if (event.key === 'ArrowDown') {
                  event.preventDefault();
                  // The marked result is already chosen, so the first press moves past it.
                  const list = links();
                  const marked = list.findIndex((link) => 'active' in link.dataset);
                  (list[marked + 1] ?? list[marked])?.focus();
                }
                if (event.key === 'Enter' && active) {
                  window.location.hash = '/' + active.id;
                  dialog.current?.close();
                }
              }}
            />
            <kbd aria-hidden="true">Esc</kbd>
            <button
              type="button"
              className="icon-button search-close"
              aria-label="Close search"
              onClick={() => dialog.current?.close()}
            >
              <X />
            </button>
          </div>
          <div className="search-body">
            <div className="search-results" ref={results}>
              {groups.map((group) => (
                <div
                  key={group.title}
                  role="group"
                  aria-labelledby={groupId + group.title.replace(' ', '')}
                  className="search-group"
                >
                  <span id={groupId + group.title.replace(' ', '')}>{group.title}</span>
                  {group.items.map((item) => (
                    <a
                      key={item.id}
                      href={'#/' + item.id}
                      data-active={item === active ? '' : undefined}
                      onClick={() => dialog.current?.close()}
                      onFocus={() => setPointed(item.id)}
                      // Move, not enter: a list that scrolls under a still pointer keeps its place.
                      onPointerMove={(event) => {
                        if (event.pointerType === 'mouse') setPointed(item.id);
                      }}
                      onKeyDown={onResultKey}
                    >
                      {item.name}
                      <small>{item.description}</small>
                    </a>
                  ))}
                </div>
              ))}
              {!all.length && (
                <p role="status">
                  No results for “{query.trim()}”. Try a component name such as “button”.
                </p>
              )}
            </div>
            {opened && previewed && all.length > 0 && <Preview item={previewed} />}
          </div>
        </div>
      </dialog>
    </>
  );
}
