import { useEffect, useRef, useState, type ReactNode } from 'react';
import {
  Brand,
  Button,
  Dropdown,
  Editor,
  Icon,
  Navbar,
  Pagination,
  Sidebar,
  Stack,
  Stepper,
} from '@forma-ui/react';

/*
  Specimens that need a little state to live on the sheet. They are the components themselves, or
  their own markup where the component would open over the page.
*/

/** The address of a component's page. Links inside a specimen lead there, as its name does. */
export const page = (id: string) => '#/' + id;

/** A surface that stands open. Closed by hand, it comes back once the pointer has left the cell. */
export function useOpen() {
  const [open, setOpen] = useState(true);
  const root = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const cell = root.current?.closest('.specimen');
    const again = () => setOpen(true);
    cell?.addEventListener('pointerleave', again);
    return () => cell?.removeEventListener('pointerleave', again);
  }, []);
  return { open, setOpen, root };
}

/** A dialog, a panel or a message without its trigger: what is dismissed returns after a moment. */
export function Returning({ children }: { children: (leave: () => void) => ReactNode }) {
  const { open, setOpen, root } = useOpen();
  useEffect(() => {
    if (open) return;
    const timer = setTimeout(() => setOpen(true), 700);
    return () => clearTimeout(timer);
  }, [open, setOpen]);
  return (
    <div className="specimen-returning" data-away={!open || undefined} ref={root}>
      {children(() => setOpen(false))}
    </div>
  );
}

const lists = ['Published', 'Drafts', 'Scheduled'];
export function OpenDropdown() {
  const { open, setOpen, root } = useOpen();
  const [list, setList] = useState(lists[0]);
  return (
    <div data-ui="dropdown" className="specimen-menu" ref={root}>
      <Button
        variant="secondary"
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => setOpen(!open)}
      >
        {list}
      </Button>
      <div data-part="panel" role="menu" aria-label="Stories" data-open={open ? '' : undefined}>
        {lists.map((name) => (
          <button
            key={name}
            type="button"
            role="menuitemradio"
            aria-checked={list === name}
            onClick={() => {
              setList(name);
              setOpen(false);
            }}
          >
            {name}
          </button>
        ))}
      </div>
    </div>
  );
}

export function OpenContextMenu() {
  return (
    <Returning>
      {(leave) => (
        <div data-ui="context">
          <div data-part="surface" role="menu" aria-label="Story" data-open="">
            {(['Open', 'Rename', 'Duplicate'] as const).map((name, index) => (
              <button type="button" role="menuitem" key={name} onClick={leave}>
                {name}
                <kbd data-part="shortcut">{['↵', 'F2', '⌘D'][index]}</kbd>
              </button>
            ))}
            <div role="separator" />
            <button type="button" role="menuitem" data-tone="danger" onClick={leave}>
              Delete
              <kbd data-part="shortcut">⌫</kbd>
            </button>
          </div>
        </div>
      )}
    </Returning>
  );
}

export function PublishGroupMenu() {
  return (
    <Dropdown
      label={<Icon name="chevron-down" />}
      menuLabel="More ways to publish"
      triggerProps={{ iconOnly: true, 'aria-label': 'More ways to publish' }}
      items={[
        { value: 'later', label: 'Publish later' },
        { value: 'review', label: 'Ask for a review' },
      ]}
    />
  );
}

const desk = ['Stories', 'Issues', 'Photographs', 'People'];
export function LiveNavbar() {
  const [current, setCurrent] = useState(desk[0]);
  return (
    <Navbar
      label="Desk"
      brand={
        <Brand href={page('navbar')} mark={<Icon name="layers" />}>
          Edition
        </Brand>
      }
    >
      {desk.map((name) => (
        <a
          key={name}
          href={page('navbar')}
          aria-current={current === name ? 'page' : undefined}
          onClick={(event) => {
            event.preventDefault();
            setCurrent(name);
          }}
        >
          {name}
        </a>
      ))}
    </Navbar>
  );
}

export function LivePagination() {
  const [current, setCurrent] = useState(2);
  return (
    <Pagination
      current={current}
      previousLabel={<Icon name="chevron-left" label="Previous page" />}
      nextLabel={<Icon name="chevron-right" label="Next page" />}
      pages={[1, 2, 3, 4].map((number) => ({ href: page('pagination') + '?page=' + number }))}
      onClickCapture={(event) => {
        const link = (event.target as Element).closest('a');
        if (!link) return;
        event.preventDefault();
        const step = { prev: current - 1, next: current + 1 }[link.rel];
        setCurrent(Math.min(4, Math.max(1, step ?? Number(link.dataset.page))));
      }}
    />
  );
}

const steps = ['Write', 'Review', 'Publish'];
export function LiveStepper() {
  const [current, setCurrent] = useState('Review');
  return (
    <Stepper
      label="Publish a story"
      current={current}
      onStepSelect={setCurrent}
      steps={steps.map((name) => ({ value: name, label: name, selectable: true }))}
    />
  );
}

const shelves: Record<string, [title: string, author: string][]> = {
  Inbox: [
    ['The whaleboats race again', 'Rui Melo'],
    ['Letters from Flores', 'Leonor Melo'],
    ['Corvo in a day', 'João Costa'],
  ],
  Stories: [
    ['Working the black sand', 'Ana Freitas'],
    ['Tide tables from the harbor', 'Rui Melo'],
    ['A walking map of Flores', 'Marta Rocha'],
  ],
  Calendar: [
    ['Issue 12 closes', 'Friday, 18:00'],
    ['Cover meeting', 'Monday, 10:00'],
    ['Issue 13 opens', 'Tuesday, 09:00'],
  ],
  Photographs: [
    ['Harbor at first light', 'Leonor Melo'],
    ['Pico vineyards', 'Rui Melo'],
    ['The highlands of Flores', 'Marta Rocha'],
  ],
  People: [
    ['Ana Freitas', 'Editor'],
    ['Marta Rocha', 'Photographer'],
    ['João Costa', 'Writer'],
  ],
};
const shelfIcons = {
  Inbox: 'inbox',
  Stories: 'file-text',
  Calendar: 'calendar',
  Photographs: 'image',
  People: 'users',
} as const;
export function LiveSidebar() {
  const [shelf, setShelf] = useState('Stories');
  const link = (name: keyof typeof shelfIcons, count?: number) => ({
    label: name,
    href: page('sidebar') + '?view=' + name.toLowerCase(),
    icon: <Icon name={shelfIcons[name]} />,
    count,
  });
  return (
    <Sidebar
      label="Desk"
      variant="inset"
      className="specimen-shell"
      current={page('sidebar') + '?view=' + shelf.toLowerCase()}
      onClickCapture={(event) => {
        const chosen = (event.target as Element).closest('a')?.getAttribute('href');
        if (!chosen) return;
        event.preventDefault();
        setShelf(
          (last) =>
            Object.keys(shelves).find((name) => chosen.endsWith(name.toLowerCase())) ?? last,
        );
      }}
      groups={[
        { items: [link('Inbox', 3), link('Stories'), link('Calendar')] },
        { label: 'Library', items: [link('Photographs'), link('People')] },
      ]}
      bar={<strong>{shelf}</strong>}
    >
      <Stack className="specimen-rows">
        {shelves[shelf].map(([title, detail]) => (
          <p key={title}>
            {title}
            <span>{detail}</span>
          </p>
        ))}
      </Stack>
    </Sidebar>
  );
}

const story = {
  heading: 'Above the caldera',
  html: 'Morning light reaches the caldera <strong>before the first hikers</strong> arrive. By noon the cloud has closed the path again.',
};
const tools = [
  ['bold', 'B'],
  ['italic', 'I'],
  ['heading', 'H2'],
  ['list', '• List'],
  ['undo', '↶'],
  ['redo', '↷'],
];
/** Plain markup until it is pressed, because the component loads its document engine. */
export function EditorOnDemand() {
  const [state, setState] = useState<'still' | 'loading' | 'ready'>('still');
  const real = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (state !== 'loading') return;
    const watch = new MutationObserver(() => real.current!.dataset.ready != null && show());
    const show = () => {
      setState('ready');
      real.current!.querySelector<HTMLElement>('[data-part="document"] [contenteditable]')?.focus();
    };
    watch.observe(real.current!, { attributes: true, attributeFilter: ['data-ready'] });
    return () => watch.disconnect();
  }, [state]);
  return (
    <div className="specimen-editor" data-state={state}>
      {state !== 'still' && (
        <Editor
          ref={real}
          label="Story"
          defaultHTML={`<h2>${story.heading}</h2><p>${story.html}</p>`}
        />
      )}
      {state !== 'ready' && (
        <div data-ui="editor" data-ready="" onPointerDown={() => setState('loading')}>
          <div data-part="toolbar">
            {tools.map(([format, label]) => (
              <button type="button" data-format={format} key={format}>
                {label}
              </button>
            ))}
          </div>
          <div data-part="document" contentEditable={false}>
            <h2>{story.heading}</h2>
            <p dangerouslySetInnerHTML={{ __html: story.html }} />
          </div>
        </div>
      )}
    </div>
  );
}
