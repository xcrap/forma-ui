import { handleSearchShortcut } from '../search-shortcut';
import { useEffect, useId, useRef, useState } from 'react';
import { ArrowUpRight, Box, ChevronRight, CornerDownLeft, Menu, Search, X } from 'lucide-react';
import { entries, guides, isPattern } from '../registry';

const componentLinks = entries
  .filter((entry) => !isPattern(entry))
  .sort((left, right) => left.name.localeCompare(right.name));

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
  const links = (items: readonly { id: string; name: string }[]) => (
    <ul>
      {items.map((item) => (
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
  );
  return (
    <>
      <div className="rail-scroll" ref={scroller}>
        <nav aria-label="Library navigation">
          <h2>Getting started</h2>
          {links(guides.filter((item) => item.id !== 'patterns'))}
          <h2>Patterns</h2>
          {links([
            ...guides.filter((item) => item.id === 'patterns'),
            ...entries.filter(isPattern),
          ])}
          <h2>Components</h2>
          {links(componentLinks)}
        </nav>
      </div>
      <a className="html-demo-link" href="/examples/html/">
        <Box /> Plain HTML demo <ArrowUpRight />
      </a>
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
          <div className="overlay-heading">
            <strong>Library navigation</strong>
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

const documents = [
  ...guides.map((item) => ({ ...item, group: 'Guide' })),
  ...entries.map((item) => ({ ...item, group: isPattern(item) ? 'Pattern' : 'Component' })),
];

export function SearchLibrary() {
  const dialog = useRef<HTMLDialogElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const [query, setQuery] = useState('');
  const [shortcut, setShortcut] = useState('Ctrl K');
  function open() {
    if (dialog.current?.open) return;
    setQuery('');
    dialog.current?.showModal();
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
  const words = query.trim().toLowerCase().split(/\s+/);
  const matches = documents.filter((item) =>
    words.every((word) =>
      (item.name + ' ' + item.group + ('category' in item ? ' ' + item.category : ''))
        .toLowerCase()
        .includes(word),
    ),
  );
  return (
    <>
      <button
        type="button"
        className="search-trigger"
        onClick={open}
        aria-label={'Search library ' + shortcut}
      >
        <Search />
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
            <Search />
            <input
              ref={input}
              aria-label="Search components and guides"
              placeholder="Search components and guides…"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === 'ArrowDown') {
                  event.preventDefault();
                  dialog.current?.querySelector<HTMLAnchorElement>('.search-results a')?.focus();
                }
                if (event.key === 'Enter' && matches[0]) {
                  window.location.hash = '/' + matches[0].id;
                  dialog.current?.close();
                }
              }}
            />
            <button
              type="button"
              className="icon-button"
              aria-label="Close search"
              onClick={() => dialog.current?.close()}
            >
              <X />
            </button>
          </div>
          <div className="search-results">
            {matches.map((item) => (
              <a
                key={item.id}
                href={'#/' + item.id}
                onClick={() => dialog.current?.close()}
                onKeyDown={(event) => {
                  if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
                    event.preventDefault();
                    const neighbor =
                      event.key === 'ArrowDown'
                        ? event.currentTarget.nextElementSibling
                        : event.currentTarget.previousElementSibling;
                    if (neighbor instanceof HTMLElement) neighbor.focus();
                    else if (event.key === 'ArrowUp') input.current?.focus();
                  }
                }}
              >
                <item.icon />
                <span>{item.name}</span>
                <small>{item.group}</small>
                <ChevronRight />
              </a>
            ))}
            {!matches.length && (
              <p role="status">No matches for “{query}”. Try a component name like “button”.</p>
            )}
          </div>
          <div className="search-footer">
            <CornerDownLeft /> Open result <kbd>Esc</kbd> Close
          </div>
        </div>
      </dialog>
    </>
  );
}
