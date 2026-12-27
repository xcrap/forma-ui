import { createRoot } from 'react-dom/client';
import { useState, useEffect, useRef } from 'react';
import {
  Plus,
  Search,
  X,
  Pencil,
  Grid2X2,
  List,
  SlidersHorizontal,
  ArrowDownWideNarrow,
  ChevronDown,
  Sun,
  Moon,
  FolderOpen,
} from 'lucide-react';
import { notify as toast } from 'formafui/toast';
import {
  Button,
  ButtonGroup,
  Callout,
  Input,
  InputGroup,
  InputAddon,
  Kbd,
  Segmented,
  Dropdown,
  Popover,
  Checkbox,
  SelectMenu,
  Badge,
  EmptyState,
  ToastRegion,
} from 'formafui/react';
import { kinds, unique, type Kind, type Library, type Category, type Prompt } from './library';
import { Modal, message } from './ui';
import { load, loadPreviews, save, type Modify } from './store';
import { preference, remember } from './preferences';
import { PromptDial } from './PromptDial';
import { TypeIcon } from './TypeIcon';
import { Sidebar, type View } from './Sidebar';
import { Card } from './Card';
import { CategoryEditor, Editor, Viewer, Settings, Confirm } from './dialogs';

type Dialog =
  | { type: 'edit'; prompt?: Prompt; kind?: Kind }
  | { type: 'picker' }
  | { type: 'view' | 'delete'; prompt: Prompt }
  | { type: 'category'; category?: Category }
  | { type: 'settings' }
  | { type: 'reset'; revision?: string };

const sorts = ['Last edited', 'Newest first', 'Oldest first', 'Title A to Z'] as const;
const all: View = { section: 'All prompts' };
function App({ initial }: { initial: Library }) {
  const [library, setLibrary] = useState(initial);
  const [view, setView] = useState<View>(all);
  const [layout, setLayout] = useState(() => (preference('layout') === 'list' ? 'list' : 'grid'));
  const [compactSearch, setCompactSearch] = useState(false);
  useEffect(() => {
    const input = search.current;
    if (!input) return;
    const resize = new ResizeObserver(() => setCompactSearch(input.clientWidth < 152));
    resize.observe(input);
    return () => resize.disconnect();
  }, []);
  const [light, setLight] = useState(document.documentElement.dataset.theme === 'light');
  const [dialog, show] = useState<Dialog | null>(null);
  const [query, setQuery] = useState('');
  const [model, setModel] = useState('');
  const [kind, setKind] = useState<Kind | ''>('');
  const [withFiles, setWithFiles] = useState(false);
  const [sort, setSort] = useState<(typeof sorts)[number]>('Last edited');
  const workspace = useRef<HTMLElement>(null);
  const search = useRef<HTMLInputElement>(null);
  const filters = Number(!!model) + Number(withFiles);
  const clearFilters = () => {
    setModel('');
    setWithFiles(false);
  };
  const go = (next: View) => {
    setView(next);
    setKind('');
    setQuery('');
    clearFilters();
    workspace.current?.parentElement?.scrollTo(0, 0);
  };
  const close = () => show(null);
  const create = (kind: Kind) => show({ type: 'edit', kind });
  const dismiss = useRef<ReturnType<typeof toast>>(null);
  useEffect(() => {
    if (dialog) dismiss.current?.();
  }, [dialog]);
  const notify = (text: string, undo?: () => void, temporary = false) => {
    dismiss.current = toast(temporary ? text + ' until you reload or close this page' : text, {
      id: 'library',
      duration: undo || temporary ? 5200 : 2400,
      action: undo ? { label: 'Undo', onClick: undo } : undefined,
    });
  };
  const modify: Modify = async (change) => {
    const next = await save(change);
    setLibrary(next);
    return next;
  };
  useEffect(() => {
    const keydown = (e: KeyboardEvent) => {
      if (
        e.isComposing ||
        e.defaultPrevented ||
        document.querySelector('dialog[open], [aria-modal="true"]')
      )
        return;
      const typing = (e.target as HTMLElement)?.matches('input,textarea,select');
      if ((e.key.toLowerCase() === 'k' && (e.metaKey || e.ctrlKey)) || (!typing && e.key === '/')) {
        e.preventDefault();
        search.current?.select();
      } else if (e.key === 'n' && !typing && !e.metaKey && !e.ctrlKey && !e.altKey) {
        e.preventDefault();
        show({ type: 'edit' });
      }
    };
    window.addEventListener('keydown', keydown);
    return () => window.removeEventListener('keydown', keydown);
  }, []);

  const { prompts, categories } = library;
  const active = prompts.filter((p) => !p.trashed);
  const labels = unique(active.flatMap((p) => p.labels));
  const models = unique(prompts.map((p) => p.model).filter(Boolean));
  const current = categories.find((c) => c.id === view.category);
  const title = current?.name || (view.label && '#' + view.label) || view.section;
  const scoped = !!(current || view.label || view.section !== 'All prompts');
  const trash = view.section === 'Trash';
  // An editor can open directly or from a viewer that predates the previews.
  // Keep the draft and revision frozen while its attachment names arrive.
  const editing = dialog?.type === 'edit' ? dialog.prompt : undefined;
  const editorPrompt = editing?.media.some((m) => !m.mime)
    ? (prompts.find((p) => p.id === editing.id && p.revision === editing.revision) ?? editing)
    : editing;
  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
    loadPreviews(library, trash, signal).then(
      (next) => {
        if (signal.aborted || next === library) return;
        setLibrary((latest) => (latest === library ? next : latest));
      },
      (error) => {
        if (!signal.aborted) notify(message(error));
      },
    );
    return () => controller.abort();
  }, [library, trash]);
  const term = query.trim().toLowerCase();
  const collection = (trash ? prompts.filter((p) => p.trashed) : active).filter((p) => {
    if (view.section === 'Favorites' && !p.favorite) return false;
    if (view.section === 'Recent' && p.updated < Date.now() - 7 * 86400000) return false;
    if (current && p.category !== current.id) return false;
    if (view.label && !p.labels.some((l) => l.toLowerCase() === view.label!.toLowerCase()))
      return false;
    if ((model && p.model.toLowerCase() !== model.toLowerCase()) || (withFiles && !p.media.length))
      return false;
    return (
      !term ||
      [
        p.title,
        p.body,
        p.notes,
        p.model,
        p.kind,
        ...p.labels.map((l) => '#' + l),
        categories.find((c) => c.id === p.category)?.name,
        ...p.media.map((m) => m.name),
      ]
        .join(' ')
        .toLowerCase()
        .includes(term)
    );
  });
  useEffect(() => {
    workspace.current?.parentElement?.scrollTo(0, 0);
  }, [kind, query, model, withFiles, sort]);
  const results = collection
    .filter((p) => !kind || p.kind === kind)
    .sort((a, b) => {
      switch (sort) {
        case 'Title A to Z':
          return a.title.localeCompare(b.title);
        case 'Newest first':
          return b.created - a.created;
        case 'Oldest first':
          return a.created - b.created;
        default:
          return (b.trashed || b.updated) - (a.trashed || a.updated);
      }
    });
  async function toggleTrash(p: Prompt, move = !p.trashed) {
    try {
      const next = await modify({ type: 'trash', id: p.id, revision: p.revision, trash: move });
      const changed = next.prompts.find((item) => item.id === p.id);
      notify(
        move ? 'Moved to Trash' : 'Prompt restored',
        move && changed ? () => toggleTrash(changed, false) : undefined,
      );
    } catch (e) {
      notify(message(e));
    }
  }

  const bar = (
    <>
      <h1 className={'heading ellipsis' + (scoped ? ' filtered' : '')}>{title}</h1>
      {current && (
        <Button
          className="edit-category"
          variant="ghost"
          iconOnly
          size="sm"
          aria-label="Edit category"
          onClick={() => show({ type: 'category', category: current })}
        >
          <Pencil size={15} />
        </Button>
      )}
      {scoped && (
        <Button
          className="clear-context"
          variant="ghost"
          size="sm"
          iconOnly
          aria-label="Back to all prompts"
          onClick={() => go(all)}
        >
          <X size={15} />
        </Button>
      )}
      <InputGroup className="search" appearance="soft">
        <InputAddon>
          <Search size={16} />
        </InputAddon>
        <Input
          ref={search}
          type="search"
          placeholder={compactSearch ? 'Search…' : 'Search prompts…'}
          aria-label="Search prompts"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Escape') {
              setQuery('');
              search.current?.blur();
            }
          }}
        />
        {query ? (
          <Button
            variant="ghost"
            iconOnly
            size="sm"
            aria-label="Clear search"
            onClick={() => setQuery('')}
          >
            <X size={14} />
          </Button>
        ) : (
          <InputAddon>
            <Kbd
              appearance="ghost"
              keys={[/Mac|iPad|iPhone/.test(navigator.platform) ? 'command' : 'control', 'K']}
            />
          </InputAddon>
        )}
      </InputGroup>
      <Button
        className="theme"
        iconOnly
        variant="ghost"
        aria-label={light ? 'Use dark mode' : 'Use light mode'}
        onClick={() => {
          const theme = light ? 'dark' : 'light';
          remember('theme', theme);
          applyTheme(theme);
          setLight(!light);
        }}
      >
        {light ? <Moon size={17} /> : <Sun size={18} />}
      </Button>
      <ButtonGroup className="create-set" label="Create prompt">
        <Button className="create" aria-label="New prompt" onClick={() => show({ type: 'edit' })}>
          <Plus size={17} />
          <span>New prompt</span>
        </Button>
        <Button iconOnly aria-label="Choose prompt type" onClick={() => show({ type: 'picker' })}>
          <ChevronDown size={15} />
        </Button>
      </ButtonGroup>
    </>
  );
  return (
    <>
      <Sidebar
        active={active}
        labels={labels}
        categories={categories}
        view={view}
        go={go}
        onCategory={(category) => show({ type: 'category', category })}
        onSettings={() => show({ type: 'settings' })}
        bar={bar}
      >
        <main ref={workspace}>
          <section className="content" aria-label="Prompts">
            {library.temporary && (
              <Callout tone="warning" size="sm">
                Browser storage is blocked. Changes will be lost when you reload or close this page.
              </Callout>
            )}
            <div className="toolbar">
              <Segmented
                className="quick-types"
                legend="Filter by prompt type"
                hideLegend
                value={kind || 'All'}
                onValueChange={(v) => setKind(v === 'All' ? '' : v)}
                options={(['All', ...kinds] as const).map((type) => ({
                  value: type,
                  label: type,
                  icon: <TypeIcon kind={type === 'All' ? '' : type} />,
                  count: collection.length
                    ? type === 'All'
                      ? collection.length
                      : collection.filter((p) => p.kind === type).length
                    : undefined,
                }))}
              />
              <div className="tools">
                <Popover
                  label="Filters"
                  align="end"
                  narrow="sheet"
                  triggerProps={{
                    variant: filters ? 'primary' : 'secondary',
                    'aria-label': 'Filters',
                  }}
                  trigger={
                    <>
                      <SlidersHorizontal size={15} />
                      <span className="tool-label">Filters</span>
                      {filters || null}
                    </>
                  }
                >
                  <div className="filters">
                    <div className="between">
                      <strong>Filters</strong>
                      <Button size="sm" variant="ghost" onClick={clearFilters}>
                        Reset
                      </Button>
                    </div>
                    <SelectMenu
                      label="Filter by model"
                      value={model}
                      onValueChange={setModel}
                      options={[
                        { value: '', label: 'All models' },
                        ...models.map((m) => ({ value: m, label: m })),
                      ]}
                    />
                    <label className="check">
                      <Checkbox
                        checked={withFiles}
                        onChange={(e) => setWithFiles(e.target.checked)}
                      />
                      With attachments
                    </label>
                  </div>
                </Popover>
                <Dropdown
                  label={
                    <>
                      <ArrowDownWideNarrow size={16} />
                      <span className="tool-label">{sort}</span>
                    </>
                  }
                  triggerProps={{ variant: 'ghost', 'aria-label': 'Sort prompts by ' + sort }}
                  align="end"
                  items={sorts.map((s) => ({
                    label: s,
                    value: s,
                    kind: 'radio',
                    checked: s === sort,
                  }))}
                  onSelect={(v) => setSort(sorts.find((s) => s === v) || sorts[0])}
                />
                <Segmented
                  className="layouts"
                  legend="Layout"
                  hideLegend
                  iconOnly
                  value={layout}
                  onValueChange={(v) => {
                    setLayout(v);
                    remember('layout', v);
                  }}
                  options={[
                    { value: 'grid', label: 'Grid view', icon: <Grid2X2 size={16} /> },
                    { value: 'list', label: 'List view', icon: <List size={17} /> },
                  ]}
                />
              </div>
            </div>

            {view.section === 'Recent' && (
              <p className="hint">Prompts edited in the past seven days</p>
            )}
            {filters > 0 && (
              <div className="active-filters">
                {model && <Badge onRemove={() => setModel('')}>{model}</Badge>}
                {withFiles && <Badge onRemove={() => setWithFiles(false)}>With attachments</Badge>}
              </div>
            )}
            <span className="sr-only" role="status">
              {results.length} prompts
            </span>
            {!!results.length ? (
              <div className={'cards ' + layout}>
                {results.map((p) => (
                  <Card
                    key={p.id}
                    prompt={p}
                    open={() => show({ type: 'view', prompt: p })}
                    edit={() => show({ type: 'edit', prompt: p })}
                    remove={() => show({ type: 'delete', prompt: p })}
                    favorite={() =>
                      modify({
                        type: 'favorite',
                        id: p.id,
                        revision: p.revision,
                        favorite: !p.favorite,
                      }).catch((e) => notify(message(e)))
                    }
                    trash={() => toggleTrash(p)}
                  />
                ))}
              </div>
            ) : !term && !filters && !trash && view.section !== 'Favorites' ? (
              <div className="blank-library">
                <h2>
                  {kind
                    ? 'No ' + kind.toLowerCase() + ' prompts here yet'
                    : active.length
                      ? 'No prompts here yet'
                      : 'Create your first prompt'}
                </h2>
                <PromptDial key={kind} initial={kind || 'Text'} create={create} />
              </div>
            ) : (
              <EmptyState
                className="empty"
                icon={<FolderOpen size={30} />}
                title={
                  term || filters || kind
                    ? 'No matching prompts'
                    : trash
                      ? 'Trash is empty'
                      : view.section === 'Favorites'
                        ? 'No favorites yet'
                        : 'No prompts yet'
                }
                actions={
                  filters || term || kind ? (
                    <Button variant="secondary" onClick={() => go(view)}>
                      Clear search and filters
                    </Button>
                  ) : undefined
                }
                description={
                  view.section === 'Favorites' && !filters && !term && !kind
                    ? 'Star a prompt to keep it here.'
                    : undefined
                }
              />
            )}
          </section>
        </main>
      </Sidebar>
      {dialog?.type === 'picker' && (
        <Modal title="New prompt" className="dial-picker" close={close}>
          <PromptDial initial={kind || 'Text'} create={create} modal />
        </Modal>
      )}
      {dialog?.type === 'edit' && (
        <Editor
          prompt={editorPrompt}
          categories={categories}
          labels={labels}
          models={models}
          modify={modify}
          close={close}
          initial={{
            category: current?.id || null,
            labels: view.label ? [view.label] : [],
            kind: dialog.kind || kind || 'Text',
            model,
          }}
          saved={(savedKind) => {
            if (kind && kind !== savedKind) setKind(savedKind);
            close();
            if (trash || (view.section === 'Favorites' && !dialog.prompt)) go(all);
            else {
              setQuery('');
              clearFilters();
            }
            notify('Prompt saved', undefined, library.temporary);
          }}
        />
      )}
      {dialog?.type === 'view' && (
        <Viewer
          prompt={dialog.prompt}
          category={categories.find((c) => c.id === dialog.prompt.category)}
          edit={() => show({ type: 'edit', prompt: dialog.prompt })}
          close={close}
          restore={() => {
            toggleTrash(dialog.prompt);
            close();
          }}
        />
      )}
      {dialog?.type === 'delete' && (
        <Confirm
          title="Delete forever?"
          description={
            '“' + dialog.prompt.title + '” and all its attachments will be permanently deleted.'
          }
          action="Delete forever"
          close={close}
          confirm={async () => {
            await modify({
              type: 'delete',
              id: dialog.prompt.id,
              revision: dialog.prompt.revision,
            });
            close();
            notify('Prompt deleted');
          }}
        />
      )}
      {dialog?.type === 'category' && (
        <CategoryEditor
          category={dialog.category}
          modify={modify}
          close={close}
          saved={(deleted) => {
            if (deleted && view.category === dialog.category?.id) go(all);
            close();
            notify(
              deleted ? 'Category deleted' : 'Category saved',
              undefined,
              !deleted && library.temporary,
            );
          }}
        />
      )}
      {dialog?.type === 'settings' && (
        <Settings
          temporary={library.temporary}
          reset={() => show({ type: 'reset', revision: library.revision })}
          close={close}
        />
      )}
      {dialog?.type === 'reset' && (
        <Confirm
          title="Reset the demo?"
          description="This replaces your edits and attachments in this browser with the original samples."
          cancelLabel="Keep changes"
          action="Reset demo"
          close={() => show({ type: 'settings' })}
          confirm={async () => {
            await modify({ type: 'reset', revision: dialog.revision });
            go(all);
            setSort(sorts[0]);
            close();
            notify('Demo reset');
          }}
        />
      )}
      <ToastRegion position="bottom" />
    </>
  );
}
function applyTheme(theme: string) {
  document.documentElement.dataset.theme = theme;
  document.querySelector('meta[name=color-scheme]')?.setAttribute('content', theme);
  document
    .querySelector('meta[name=theme-color]')
    ?.setAttribute('content', theme === 'light' ? '#fff' : '#111113');
}
const root = createRoot(document.getElementById('main')!);
load().then(
  (initial) => root.render(<App initial={initial} />),
  (error) =>
    root.render(
      <EmptyState
        title="Could not open the library"
        description={message(error)}
        actions={<Button onClick={() => location.reload()}>Retry</Button>}
      />,
    ),
);
