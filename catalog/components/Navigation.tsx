import { useEffect, useId, useRef, useState, type KeyboardEvent } from 'react';
import { ArrowUpRight, Menu, Search, X } from 'lucide-react';
import { entries, guides, isPattern } from '../registry';
import { handleSearchShortcut } from '../search-shortcut';
import { searchWords } from '../search-words';

type Destination = { id: string; name: string };

const componentLinks = entries
  .filter((entry) => !isPattern(entry))
  .sort((left, right) => left.name.localeCompare(right.name));
const sidebarGroups: { title: string; items: readonly Destination[] }[] = [
  { title: 'Getting started', items: guides.filter((item) => item.id !== 'patterns') },
  {
    title: 'Patterns',
    items: [{ id: 'patterns', name: 'All patterns' }, ...entries.filter(isPattern)],
  },
  { title: 'Components', items: componentLinks },
];

function showCurrentNavLink(pane: HTMLElement | null) {
  const active = pane?.querySelector<HTMLAnchorElement>('a[aria-current="page"]');
  if (!pane || !active || !pane.clientHeight) return;
  const page = pane.getBoundingClientRect();
  const item = active.getBoundingClientRect();
  if (item.top < page.top || item.bottom > page.bottom) {
    pane.scrollTop += item.top - page.top - pane.clientHeight / 3;
  }
}

function NavLinks({ route, onNavigate }: { route: string; onNavigate?: () => void }) {
  const scroller = useRef<HTMLDivElement>(null);
  useEffect(() => {
    showCurrentNavLink(scroller.current);
  }, [route]);
  return (
    <div className="rail-scroll" ref={scroller}>
      <nav aria-label="Library navigation">
        {sidebarGroups.map((group) => (
          <section key={group.title}>
            <h2>{group.title}</h2>
            <ul>
              {group.items.map((item) => (
                <li key={item.id}>
                  <a
                    href={'#/' + item.id}
                    aria-current={route === item.id ? 'page' : undefined}
                    onClick={onNavigate}
                  >
                    {item.name}
                  </a>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </nav>
    </div>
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
          {/* The header hides this link on narrow screens. */}
          <a className="drawer-showcase" href="/examples/html/">
            Showcase <ArrowUpRight aria-hidden="true" />
          </a>
        </div>
      </dialog>
    </div>
  );
}

const searchGroups = [
  { title: 'Guides', items: guides.map((item) => ({ ...item, category: '', description: '' })) },
  { title: 'Patterns', items: entries.filter(isPattern) },
  { title: 'Components', items: componentLinks },
];

function rank(
  item: { id: string; name: string; category: string; description: string },
  query: string,
) {
  const name = item.name.toLowerCase();
  if (name === query) return 0;
  if (name.startsWith(query)) return 1;
  if (name.includes(query)) return 2;
  const words = searchWords[item.id as keyof typeof searchWords] ?? '';
  if (words.split(' ').some((word) => word.startsWith(query))) return 3;
  const text = [name, words, item.category, item.description].join(' ').toLowerCase();
  return query.split(/\s+/).every((word) => text.includes(word)) ? 4 : Infinity;
}

/** The closest name leads, and the group that holds it comes first. */
function search(text: string) {
  const query = text.trim().toLowerCase();
  if (!query) return searchGroups;
  return searchGroups
    .map(({ title, items }) => {
      const ranked = items
        .map((item) => ({ item, score: rank(item, query) }))
        .filter(({ score }) => Number.isFinite(score))
        .sort((left, right) => left.score - right.score);
      return { title, items: ranked.map(({ item }) => item), best: ranked[0]?.score ?? Infinity };
    })
    .filter(({ items }) => items.length)
    .sort((left, right) => left.best - right.best);
}

export function SearchLibrary() {
  const dialog = useRef<HTMLDialogElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const results = useRef<HTMLDivElement>(null);
  const [query, setQuery] = useState('');
  const [shortcut, setShortcut] = useState('Ctrl K');
  const groupId = useId();
  function open() {
    if (dialog.current?.open) return;
    setQuery('');
    dialog.current?.showModal();
    results.current?.scrollTo({ top: 0 });
    input.current?.focus();
  }
  useEffect(() => {
    setShortcut(/Mac|iPhone|iPad/.test(navigator.platform) ? '⌘ K' : 'Ctrl K');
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
  const first = groups[0]?.items[0];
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
              placeholder="Search components and guides…"
              autoComplete="off"
              spellCheck={false}
              value={query}
              onChange={(event) => {
                setQuery(event.target.value);
                results.current?.scrollTo({ top: 0 });
              }}
              onKeyDown={(event) => {
                if (event.nativeEvent.isComposing) return;
                if (event.key === 'ArrowDown') {
                  event.preventDefault();
                  // The first result is already marked, so the first press moves past it.
                  const list = links();
                  (list[1] ?? list[0])?.focus();
                }
                if (event.key === 'Enter' && first) {
                  window.location.hash = '/' + first.id;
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
          <div className="search-results" ref={results}>
            {groups.map((group) => (
              <div
                key={group.title}
                role="group"
                aria-labelledby={groupId + group.title}
                className="search-group"
              >
                <span id={groupId + group.title}>{group.title}</span>
                {group.items.map((item) => (
                  <a
                    key={item.id}
                    href={'#/' + item.id}
                    data-active={item === first ? '' : undefined}
                    onClick={() => dialog.current?.close()}
                    onKeyDown={onResultKey}
                  >
                    <item.icon aria-hidden="true" />
                    {item.name}
                    {item.category && <small>{item.category}</small>}
                  </a>
                ))}
              </div>
            ))}
            {!first && (
              <p role="status">
                No results for “{query.trim()}”. Try a component name such as “button”.
              </p>
            )}
          </div>
          <div className="search-footer" aria-hidden="true">
            <span>
              <kbd>↑</kbd>
              <kbd>↓</kbd> Move
            </span>
            <span>
              <kbd>↵</kbd> Open
            </span>
          </div>
        </div>
      </dialog>
    </>
  );
}
