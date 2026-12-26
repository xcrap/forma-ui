import {
  lazy,
  Suspense,
  useDeferredValue,
  useEffect,
  useLayoutEffect,
  useId,
  useRef,
  useState,
  type KeyboardEvent,
  type PointerEvent,
} from 'react';
import { Search as Glass, X } from 'lucide-react';
import { Button, Dialog, Input, Kbd } from 'formafui/react';
import { composing } from '../../packages/core/src/composing.js';
import { handleSearchShortcut } from '../search-shortcut';
import { find, findExamples, type Destination } from '../search';
import { components, everything, pages, patterns, sections } from '../destinations';
import { readRecent } from '../recent';
import { Boundary } from './Boundary';
import { Matched } from './Matched';
import { New } from './New';
import { countOf, ResultStatus } from './ResultStatus';
import { addressOf } from '../addresses';
import { currentRoute } from '../navigate';

const loadPreview = () => import('./SearchPreview');
const SearchPreview = lazy(loadPreview);

type Group = { title: string; items: readonly Destination[] };
const allGroups: Group[] = [
  { title: 'Guides', items: pages },
  { title: 'Components', items: components },
  { title: 'Pattern parts', items: patterns },
];

const searched: Group[] = [...allGroups, { title: 'In the guides', items: sections }];

/** The closest name leads, and the group that holds it comes first. Examples come after all names. */
function search(text: string, examples: readonly Destination[]): Group[] {
  const found = find([...everything, ...sections], text);
  const groups = searched
    .map(({ title, items }) => {
      const ranked = found.filter(({ item }) => items.includes(item));
      return { title, items: ranked.map(({ item }) => item), best: ranked[0]?.score ?? Infinity };
    })
    .filter(({ items }) => items.length)
    .sort((left, right) => left.best - right.best);
  const inside = findExamples(examples, text).slice(0, 8);
  return inside.length ? [...groups, { title: 'Examples', items: inside }] : groups;
}

/** Before anything is typed: where the reader was, then the whole library. */
function start(): Group[] {
  const here = currentRoute();
  const recent = readRecent()
    .filter((id) => id !== here)
    .map((id) => everything.find((item) => item.id === id))
    .filter((item) => item !== undefined)
    .slice(0, 4);
  return recent.length ? [{ title: 'Recent', items: recent }, ...allGroups] : allGroups;
}

const shortcut = /Mac|iPhone|iPad/.test(navigator.platform) ? '⌘ K' : 'Ctrl K';

export function SearchLibrary() {
  const dialog = useRef<HTMLDialogElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const body = useRef<HTMLDivElement>(null);
  const results = useRef<HTMLDivElement>(null);
  const [opened, setOpened] = useState(false);
  const [first, setFirst] = useState(allGroups);
  const [examples, setExamples] = useState<readonly Destination[]>([]);
  const [query, setQuery] = useState('');
  // A page can be listed twice, among the recent ones and in its group, so a row is group and page.
  const [pointed, setPointed] = useState<string | null>(null);
  const groupId = useId();
  function open() {
    if (dialog.current?.open) return;
    setQuery('');
    setPointed(null);
    setFirst(start());
    setOpened(true);
    loadPreview().then(
      (module) => setExamples(module.examples),
      () => {}, // The names are here already, so the search works without them.
    );
  }
  const close = () => setOpened(false);
  useEffect(() => {
    if (!opened) return;
    results.current?.scrollTo({ top: 0 });
    input.current?.focus();
  }, [opened]);
  // Before the first paint, so that a shortcut pressed at once is not lost.
  useLayoutEffect(() => {
    function toggle() {
      if (dialog.current?.open) close();
      else open();
    }
    document.addEventListener('keydown', handleSearchShortcut);
    document.addEventListener('forma:toggle-search', toggle);
    return () => {
      document.removeEventListener('keydown', handleSearchShortcut);
      document.removeEventListener('forma:toggle-search', toggle);
    };
  }, []);
  const asked = query.trim();
  const groups = asked ? search(asked, examples) : first;
  const rows = groups.flatMap(({ title, items }) =>
    items.map((item) => ({ item, key: title + '/' + item.id })),
  );
  // Without a query the first component leads, so the dialog opens on something to look at.
  const lead = asked
    ? rows[0]
    : (rows.find(({ key }) => /^(Recent|Components)\//.test(key)) ?? rows[0]);
  const active = rows.find(({ key }) => key === pointed) ?? lead;
  // Typing and arrow keys never wait for a preview to render.
  const previewed = useDeferredValue(active?.item);
  const links = () => Array.from(results.current?.querySelectorAll('a') ?? []);
  const marked = () => links().find((link) => 'active' in link.dataset);

  function onResultKey(event: KeyboardEvent<HTMLAnchorElement>) {
    const list = links();
    const index = list.indexOf(event.currentTarget);
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      const next = index + (event.key === 'ArrowDown' ? 1 : -1);
      if (next < 0) input.current?.focus();
      else list[next]?.focus();
    } else if (event.key === 'ArrowRight') {
      const action = body.current?.querySelector<HTMLElement>('.search-actions a');
      if (!action?.checkVisibility()) return;
      event.preventDefault();
      action.focus();
    } else if (
      (event.key.length === 1 || event.key === 'Backspace') &&
      !(event.metaKey || event.ctrlKey || event.altKey)
    ) {
      // Typing always continues the query, whichever result has focus.
      input.current?.focus();
    }
  }
  function onRowPointer(event: PointerEvent, key: string) {
    if (event.pointerType !== 'mouse') return;
    // On its way to the actions beside the list, the pointer crosses rows that nobody asked for.
    if (event.movementX > Math.abs(event.movementY)) return;
    setPointed(key);
  }
  return (
    <>
      <Button
        appearance="soft"
        size="sm"
        className="search-trigger"
        aria-haspopup="dialog"
        onClick={open}
        // The preview is a file of its own, asked for as soon as somebody reaches for the search.
        onPointerEnter={() => void loadPreview().catch(() => {})}
        onFocus={() => void loadPreview().catch(() => {})}
        aria-label={'Search library ' + shortcut}
      >
        <Glass aria-hidden="true" />
        <span>Search library</span>{' '}
        <Kbd appearance="ghost" aria-hidden="true">
          {shortcut}
        </Kbd>
      </Button>
      <Dialog
        className="search-dialog"
        ref={dialog}
        title="Search the library"
        parts={{ title: { className: 'visually-hidden' } }}
        dismissButton={false}
        open={opened}
        onOpenChange={setOpened}
      >
        <div>
          <div className="search-input">
            <Glass aria-hidden="true" />
            <Input
              ref={input}
              aria-label="Search components and guides"
              placeholder="Search components and guides"
              autoComplete="off"
              autoCapitalize="none"
              enterKeyHint="go"
              spellCheck={false}
              value={query}
              onChange={(event) => {
                setQuery(event.target.value);
                setPointed(null);
                results.current?.scrollTo({ top: 0 });
              }}
              onKeyDown={(event) => {
                if (composing(event.nativeEvent)) return;
                if (event.key === 'ArrowDown') {
                  event.preventDefault();
                  // The marked result is already chosen, so the first press moves past it.
                  const list = links();
                  const at = list.findIndex((link) => 'active' in link.dataset);
                  (list[at + 1] ?? list[at])?.focus();
                }
                if (event.key === 'Enter' && active) {
                  // Closing moves the focus to the search button, which the same key would press.
                  event.preventDefault();
                  location.assign(addressOf(active.item.id));
                  close();
                }
              }}
            />
            <Button
              variant="ghost"
              iconOnly
              className="search-close"
              aria-label="Close search"
              onClick={close}
            >
              <X />
            </Button>
          </div>
          <div className="search-body" ref={body}>
            <div className="search-results" ref={results}>
              {groups.map(({ title, items }) => (
                <div
                  key={title}
                  role="group"
                  aria-labelledby={groupId + title.replace(' ', '')}
                  className="search-group"
                >
                  <span id={groupId + title.replace(' ', '')}>{title}</span>
                  {items.map((item) => {
                    const key = title + '/' + item.id;
                    const isActive = key === active?.key;
                    return (
                      <a
                        key={item.id}
                        href={addressOf(item.id)}
                        data-active={isActive ? '' : undefined}
                        // Arrow keys move through the list, so Tab can go on to the actions.
                        tabIndex={isActive ? 0 : -1}
                        onClick={close}
                        onFocus={() => setPointed(key)}
                        // Move, not enter: a list that scrolls under a still pointer keeps its place.
                        onPointerMove={(event) => onRowPointer(event, key)}
                        onKeyDown={onResultKey}
                      >
                        <span>
                          <span>
                            <Matched text={item.name} query={asked} /> <New id={item.id} />
                          </span>
                          {/* A part of a page says of which one. */}
                          {item.id.includes('?') && <i>{item.category}</i>}
                        </span>
                        {title !== 'In the guides' && <small>{item.description}</small>}
                      </a>
                    );
                  })}
                </div>
              ))}
              {!rows.length && (
                <p>
                  No results for “{asked}”. Try another word, or see{' '}
                  <a href="/components/" onClick={close}>
                    all components
                  </a>
                  .
                </p>
              )}
            </div>
            {opened && previewed && rows.length > 0 && (
              <Boundary fallback={null}>
                <Suspense fallback={<div className="search-preview" />}>
                  <SearchPreview
                    item={previewed}
                    onLeave={close}
                    onBack={() => (marked() ?? input.current)?.focus()}
                  />
                </Suspense>
              </Boundary>
            )}
          </div>
          <ResultStatus
            text={asked && (rows.length ? countOf(rows.length) : 'No results') + ` for “${asked}”`}
          />
          <p className="search-keys" aria-hidden="true">
            <span>
              <Kbd appearance="soft">↑</Kbd>
              <Kbd appearance="soft">↓</Kbd> Choose
            </span>
            <span>
              <Kbd appearance="soft">Enter</Kbd> Open
            </span>
            <span>
              <Kbd appearance="soft">Tab</Kbd> Actions
            </span>
            <span>
              <Kbd appearance="soft">Esc</Kbd> Close
            </span>
          </p>
        </div>
      </Dialog>
    </>
  );
}
