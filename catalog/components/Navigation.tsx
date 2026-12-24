import { useEffect, useLayoutEffect, useRef, useState, type KeyboardEvent } from 'react';
import { Menu, Moon, Search, Sun } from 'lucide-react';
import { Button, Dialog, DialogBody, Input, InputGroup } from '@forma-ui/react';
import { saveAppearance } from '@forma-ui/core/theme';
import { composing } from '../../packages/core/src/composing.js';
import { categories, entries, guides, isPattern } from '../registry';
import { components, everything, pages, patterns } from '../destinations';
import { keepRecent } from '../recent';
import { find, type Destination } from '../search';
import { Brand, Wordmark } from './Brand';
import { Matched } from './Matched';
import { countOf, ResultStatus } from './ResultStatus';
import { SearchLibrary } from './Search';
import { ThemeEditor } from './ThemeEditor';
import { addressOf } from '../addresses';

type Group = { title: string; items: readonly Destination[] };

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
  const field = useRef<HTMLInputElement>(null);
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

  /** Arrow keys walk from the field into the list and back. Tab still stops at every link. */
  function onKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    if (composing(event.nativeEvent)) return;
    if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return;
    const links = [...scroller.current!.querySelectorAll('a')];
    const at = links.indexOf(document.activeElement as HTMLAnchorElement);
    // The first match is marked already, so the first press moves past it.
    const from = at < 0 && query ? 0 : at;
    const next = from + (event.key === 'ArrowDown' ? 1 : -1);
    if (at < 0 && event.key === 'ArrowUp') return;
    event.preventDefault();
    if (next < 0) field.current?.focus();
    else (links[next] ?? links[from])?.focus();
  }
  return (
    <div className="rail" onKeyDown={onKeyDown}>
      <InputGroup className="rail-filter" appearance="soft" clearable>
        <Search aria-hidden="true" />
        <Input
          ref={field}
          type="search"
          aria-label="Filter this list"
          placeholder="Filter"
          autoComplete="off"
          autoCapitalize="none"
          enterKeyHint="go"
          spellCheck={false}
          value={text}
          onChange={(event) => setText(event.target.value)}
          onKeyDown={(event) => {
            if (composing(event.nativeEvent)) return;
            if (event.key === 'Escape' && text) {
              // The first Escape empties the field. The next one closes the menu around it.
              event.preventDefault();
              setText('');
            }
            if (event.key === 'Enter' && query) {
              scroller.current?.querySelector<HTMLAnchorElement>('a')?.click();
            }
          }}
        />
      </InputGroup>
      <div className="rail-scroll" ref={scroller} tabIndex={-1}>
        <nav aria-label="Library navigation">
          {groups.map((group) => (
            <section key={group.title}>
              <h2>{group.title}</h2>
              <ul>
                {group.items.map((item, index) => (
                  <li key={item.id}>
                    <a
                      href={addressOf(item.id)}
                      aria-current={route === item.id ? 'page' : undefined}
                      // Enter in the field opens this one.
                      data-active={query && index === 0 ? '' : undefined}
                      onClick={() => {
                        setText('');
                        onNavigate?.();
                      }}
                    >
                      <span>
                        <Matched text={item.name} query={query} />
                      </span>
                    </a>
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </nav>
        {!groups.length && <p>Nothing here is called “{text.trim()}”.</p>}
      </div>
      <ResultStatus
        text={query && (items.length ? countOf(items.length) : 'No results') + ` for “${query}”`}
      />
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

/** The sidebar as a sheet of the library itself, so a finger can push it back over its edge. */
function PhoneMenu({ route }: { route: string }) {
  const sheet = useRef<HTMLDialogElement>(null);
  const [open, setOpen] = useState(false);
  useEffect(() => {
    const list = sheet.current?.querySelector<HTMLElement>('.rail-scroll') ?? null;
    // The list takes the focus. In the field it would bring up the keyboard and hide half the menu.
    list?.setAttribute('autofocus', '');
    if (open) showCurrentNavLink(list);
  }, [open]);
  return (
    <div className="mobile-nav">
      <Button
        variant="ghost"
        iconOnly
        aria-label="Open navigation"
        aria-haspopup="dialog"
        onClick={() => setOpen(true)}
      >
        <Menu />
      </Button>
      <Dialog
        ref={sheet}
        className="phone-menu"
        title={
          <>
            <Wordmark />
            <span className="visually-hidden">Menu</span>
          </>
        }
        closeLabel="Close navigation"
        layout="sheet"
        side="start"
        open={open}
        onOpenChange={setOpen}
      >
        <DialogBody>
          <NavLinks route={route} onNavigate={() => setOpen(false)} />
        </DialogBody>
      </Dialog>
    </div>
  );
}

const sections = [
  ['Components', 'components'],
  ['Patterns', 'patterns'],
  ['Guides', 'installation'],
  ['Themes', 'themes'],
  ['Showcase', 'showcase'],
] as const;

/** The section of the header that a page belongs to. */
function sectionOf(route: string): (typeof sections)[number][0] | undefined {
  if (route === 'overview') return;
  const own = sections.find(([, id]) => id === route);
  if (own) return own[0];
  const entry = entries.find(({ id }) => id === route);
  if (entry) return isPattern(entry) ? 'Patterns' : 'Components';
  // An unknown address belongs to none of them.
  return guides.some(({ id }) => id === route) ? 'Guides' : undefined;
}

export function Masthead({ route, dark }: { route: string; dark: boolean }) {
  const current = sectionOf(route);
  useEffect(() => {
    if (entries.some(({ id }) => id === route)) keepRecent(route);
  }, [route]);
  return (
    <header className="masthead">
      <div className="brand-group">
        <PhoneMenu route={route} />
        <Brand />
        <span className="version">v0.1</span>
      </div>
      <nav className="top-links" aria-label="Sections">
        {sections.map(([name, id]) => (
          <a key={id} href={addressOf(id)} aria-current={current === name ? 'true' : undefined}>
            {name}
          </a>
        ))}
      </nav>
      <div className="header-actions">
        <SearchLibrary />
        <ThemeEditor />
        <Button
          variant="ghost"
          size="sm"
          iconOnly
          aria-label={dark ? 'Use light theme' : 'Use dark theme'}
          onClick={() => saveAppearance(dark ? 'light' : 'dark')}
        >
          {dark ? <Moon /> : <Sun />}
        </Button>
      </div>
    </header>
  );
}
