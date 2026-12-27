import {
  useId,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent,
  type MouseEvent,
  type ReactNode,
} from 'react';
import {
  Button,
  Dialog,
  Dropdown,
  EmptyState,
  Icon,
  Input,
  InputGroup,
  Item,
  Skeleton,
  type IconProps,
} from 'formafui/react';
import { composing } from '../../packages/core/src/composing.js';
import { version } from '../../package.json';
import { categories, entries } from '../registry';
import type { DownloadData } from './download';
import { countOf, ResultStatus } from './ResultStatus';

type Option = { id: string; name: string; group: string; icon: ReactNode };

const everything = 'All';
const helpers = 'Helpers';
const groupNames: readonly string[] = [...categories, helpers];

/** Helpers that stand on their own. Any other one has the icon of the component it belongs to. */
const helperIcons = new Map<string, IconProps['name']>([
  ['busy', 'loader-circle'],
  ['cluster', 'columns-2'],
  ['copy', 'copy'],
  ['image', 'image'],
  ['page', 'file'],
  ['settings-group', 'settings'],
  ['settings-row', 'sliders-horizontal'],
  ['stack', 'layers'],
  ['theme', 'sun'],
  ['tips', 'info'],
]);

/** An id that has no page of its own, such as `avatar-group`, stands beside its component. */
function describe(id: string): Option {
  const own = entries.find((entry) => entry.id === id);
  const entry = own ?? entries.find((parent) => id.startsWith(parent.id + '-'));
  const name = own?.name ?? id[0].toUpperCase() + id.slice(1).replaceAll('-', ' ');
  if (!entry)
    return { id, name, group: helpers, icon: <Icon name={helperIcons.get(id) ?? 'package'} /> };
  const { icon: Mark, category } = entry;
  return { id, name, group: category, icon: <Mark aria-hidden="true" /> };
}

/** So “date picker” and “date-picker” find the same. */
const plain = (text: string) => text.trim().toLowerCase().replaceAll('-', ' ');
const size = (content: string) =>
  (new TextEncoder().encode(content).length / 1000).toFixed(1) + ' kB';

async function loadKit() {
  const [response, builder] = await Promise.all([
    fetch(import.meta.env.BASE_URL + 'component-downloads.json'),
    import('./download'),
  ]);
  if (!response.ok) throw new Error('Missing component files');
  const data: DownloadData = await response.json();
  if (!data.components?.includes('button') || !data.scripts || !data.rules)
    throw new Error('Invalid component files');
  return { data, ...builder };
}

/** The installation example is ready to take away. Loading the guide itself
 * must never download the library just to show a button. */
export function ComponentDownload() {
  const [kit, setKit] = useState<Awaited<ReturnType<typeof loadKit>>>();
  const [chosen, setChosen] = useState(['button', 'dialog']);
  // Not there before the first press, so the page has one h1 until somebody asks for the other.
  const [opened, setOpened] = useState<boolean>();
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState(everything);
  const [pointed, setPointed] = useState('');
  const [failed, setFailed] = useState(false);
  const [error, setError] = useState('');
  const loading = useRef(false);
  const heading = useRef<HTMLHeadingElement>(null);
  const search = useRef<HTMLInputElement>(null);
  const list = useRef<HTMLDivElement>(null);
  const picked = useRef<HTMLUListElement>(null);
  const groupId = useId();

  async function prepare() {
    if (kit || loading.current) return;
    loading.current = true;
    try {
      setKit(await loadKit());
      setFailed(false);
      // The button that asked again goes away with the message.
      if (failed)
        requestAnimationFrame(() => {
          if (heading.current?.closest('dialog[open]'))
            (heading.current.autofocus ? heading : search).current?.focus();
        });
    } catch {
      setFailed(true);
    } finally {
      loading.current = false;
    }
  }
  function open(event: MouseEvent<HTMLButtonElement>) {
    // Safari doesn't focus a button when tapped. Give the dialog a place to return to.
    event.currentTarget.focus({ preventScroll: true });
    show('', everything);
    setError('');
    setFailed(false);
    setOpened(true);
    void prepare();
  }
  async function save() {
    if (!kit || !bundle) return;
    setError('');
    try {
      await kit.downloadZip(kit.data, chosen, bundle, version);
    } catch {
      setError('The ZIP could not be made. Please try again.');
    }
  }

  const bundle = useMemo(
    () => (kit && chosen.length ? kit.assemble(kit.data, chosen) : null),
    [kit, chosen],
  );
  const options = useMemo(
    () =>
      (kit?.data.components ?? [])
        .map(describe)
        .sort((left, right) => left.name.localeCompare(right.name)),
    [kit],
  );
  const asked = plain(query);
  const found = options.filter(
    ({ id, name, group }) =>
      (category === everything || group === category) &&
      (plain(id).includes(asked) || plain(name).includes(asked)),
  );
  const groups = groupNames
    .map((title) => ({ title, items: found.filter(({ group }) => group === title) }))
    .filter(({ items }) => items.length);
  // The list is one stop for Tab. The arrow keys move inside it.
  const stop = found.some(({ id }) => id === pointed) ? pointed : groups[0]?.items[0].id;

  function show(text: string, group: string) {
    setQuery(text);
    setCategory(group);
    list.current?.scrollTo({ top: 0 });
  }
  function toggle(id: string) {
    // The newest leads, so it is in sight however many there are.
    setChosen((current) =>
      current.includes(id) ? current.filter((item) => item !== id) : [id, ...current],
    );
  }
  const rows = () =>
    Array.from(list.current?.querySelectorAll<HTMLElement>('button[data-id]') ?? []);
  /** What was pressed is gone, so the focus goes to the next one, or back to the list. */
  function follow(place: number) {
    requestAnimationFrame(() => {
      const left = picked.current?.querySelectorAll<HTMLElement>('button');
      const next = left?.[Math.min(place, left.length - 1)];
      const row = rows().find(({ tabIndex }) => tabIndex === 0);
      (next ?? row ?? search.current)?.focus({ preventScroll: !next });
    });
  }
  function onListKey(event: KeyboardEvent<HTMLDivElement>) {
    const all = rows();
    const at = all.findIndex((row) => row === event.target);
    if (at < 0 || event.metaKey || event.ctrlKey || event.altKey) return;
    const { key } = event;
    // Typing always continues the search, whichever row has the focus.
    if ((key.length === 1 && key !== ' ') || key === 'Backspace') return search.current?.focus();
    const { left } = all[at].getBoundingClientRect();
    const isBelow = (row: HTMLElement) => Math.abs(row.getBoundingClientRect().left - left) < 1;
    const isRtl = getComputedStyle(all[at]).direction === 'rtl';
    let next: HTMLElement | null | undefined;
    if (key === 'Home') next = all[0];
    else if (key === 'End') next = all[all.length - 1];
    else if (key === 'ArrowDown') next = all.slice(at + 1).find(isBelow) ?? all[all.length - 1];
    else if (key === 'ArrowUp') next = all.slice(0, at).reverse().find(isBelow) ?? search.current;
    else if (key === 'ArrowLeft' || key === 'ArrowRight')
      next = all[at + ((key === 'ArrowRight') === isRtl ? -1 : 1)] ?? all[at];
    if (!next) return;
    event.preventDefault();
    next.focus();
  }

  return (
    <>
      <Button
        className="kit-trigger"
        variant="secondary"
        size="sm"
        aria-haspopup="dialog"
        onClick={open}
      >
        <Icon name="download" />
        Choose components
      </Button>
      {opened !== undefined && (
        <Dialog
          className="kit-dialog"
          size="lg"
          title="Choose components"
          // Keep the keyboard out of the way until a touch user asks to search.
          parts={{
            title: {
              ref: (node) => {
                heading.current = node;
                if (node) node.autofocus = matchMedia('(pointer: coarse)').matches;
              },
              tabIndex: matchMedia('(pointer: coarse)').matches ? -1 : undefined,
            },
          }}
          description="Required styles and scripts come with them."
          open={opened}
          onOpenChange={setOpened}
        >
          <div className="kit-tools">
            <InputGroup appearance="soft" clearable>
              <Icon name="search" />
              <Input
                ref={search}
                type="search"
                aria-label="Find a component"
                placeholder="Find a component"
                autoComplete="off"
                autoCapitalize="none"
                enterKeyHint="search"
                spellCheck={false}
                value={query}
                onChange={(event) => show(event.target.value, category)}
                onKeyDown={(event) => {
                  if (composing(event.nativeEvent)) return;
                  if (event.key !== 'ArrowDown' && event.key !== 'Enter') return;
                  event.preventDefault();
                  rows()[0]?.focus();
                }}
              />
            </InputGroup>
            <Dropdown
              label={category}
              align="end"
              triggerProps={{ variant: 'secondary', 'aria-label': 'Category: ' + category }}
              items={[everything, ...groupNames].map((value) => ({
                value,
                label: value,
                kind: 'radio',
                checked: value === category,
              }))}
              onSelect={(value) => show(query, value)}
            />
            <ResultStatus
              text={
                kit
                  ? asked && (found.length ? countOf(found.length) : 'No results')
                  : failed
                    ? ''
                    : 'Loading components'
              }
            />
          </div>

          <div
            className="kit-list"
            ref={list}
            aria-busy={!kit && !failed}
            onKeyDown={onListKey}
            onFocus={({ target }) => {
              if (target.dataset.id) setPointed(target.dataset.id);
            }}
          >
            {groups.map(({ title, items }) => (
              <div
                key={title}
                className="kit-group"
                role="group"
                aria-labelledby={groupId + title.replace(' ', '')}
              >
                <span id={groupId + title.replace(' ', '')}>{title}</span>
                <div className="kit-rows">
                  {items.map(({ id, name, icon }) => (
                    <Item
                      key={id}
                      data-id={id}
                      size="sm"
                      appearance="ghost"
                      selected={chosen.includes(id)}
                      tabIndex={id === stop ? 0 : -1}
                      onClick={() => toggle(id)}
                      leading={icon}
                      trailing={
                        <>
                          {/* Says why the row is here when its name does not. */}
                          {asked && !plain(name).includes(asked) && <span>{id}</span>}
                          <Icon name={chosen.includes(id) ? 'check' : 'plus'} />
                        </>
                      }
                    >
                      {name}
                    </Item>
                  ))}
                </div>
              </div>
            ))}
            {kit && !found.length && (
              <EmptyState
                className="kit-note"
                kind="no-results"
                size="sm"
                level={2}
                title={`No results for “${query.trim()}”`}
                description={
                  category === everything ? 'Try another word.' : `This only looks in ${category}.`
                }
                actions={
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => {
                      show('', everything);
                      search.current?.focus();
                    }}
                  >
                    Show all
                  </Button>
                }
              />
            )}
            {!kit && failed && (
              <div role="alert">
                <EmptyState
                  className="kit-note"
                  kind="error"
                  size="sm"
                  level={2}
                  title="The components did not load"
                  description="Check your connection and try again."
                  actions={
                    <Button variant="secondary" size="sm" onClick={prepare}>
                      Try again
                    </Button>
                  }
                />
              </div>
            )}
            {!kit && !failed && (
              <div className="kit-rows">
                {Array.from({ length: 16 }, (_, row) => (
                  <Skeleton key={row} />
                ))}
              </div>
            )}
          </div>

          <section className="kit-chosen" aria-label="Your selection">
            <strong className="kit-count">
              {chosen.length ? chosen.length + ' selected' : 'Nothing selected'}
            </strong>
            {chosen.length ? (
              <ul className="kit-picked" role="list" ref={picked}>
                {chosen.map(describe).map(({ id, name, icon }, place) => (
                  <li key={id}>
                    <Item
                      size="sm"
                      appearance="ghost"
                      leading={icon}
                      actions={
                        <Button
                          variant="ghost"
                          size="sm"
                          iconOnly
                          aria-label={'Remove ' + name}
                          onClick={() => {
                            toggle(id);
                            follow(place);
                          }}
                        >
                          <Icon name="x" />
                        </Button>
                      }
                    >
                      {name}
                    </Item>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="kit-empty">What you choose is listed here.</p>
            )}
            <p className="kit-size" role="status" aria-atomic="true">
              {bundle && (
                <bdi dir="ltr">{`${size(bundle.css)} CSS · ${bundle.js ? size(bundle.js) + ' JS' : 'No JS'}`}</bdi>
              )}
            </p>
            <div className="kit-actions">
              {error && <p role="alert">{error}</p>}
              {chosen.length > 0 && (
                <Button
                  variant="ghost"
                  onClick={() => {
                    setChosen([]);
                    follow(0);
                  }}
                >
                  Clear
                </Button>
              )}
              {/* It is busy by itself until the promise of save() is over. */}
              <Button className="kit-download" disabled={!bundle} onClick={save}>
                Download ZIP
              </Button>
            </div>
          </section>
        </Dialog>
      )}
    </>
  );
}
