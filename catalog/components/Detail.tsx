import {
  lazy,
  Suspense,
  use,
  useDeferredValue,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from 'react';
import { ArrowLeft, ArrowRight, Check, Link as LinkIcon } from 'lucide-react';
import { entries, isPattern, type Entry } from '../registry';
import { examplePath, reactExampleFor, sourceFor, variantsFor } from '../examples';
import { isReturning } from '../place';
import { Boundary, ExampleNotLoaded } from './Boundary';
import { CodeBlock } from './CodeBlock';
import { LayoutStyles } from './LayoutStyles';
import { NativePreview } from './NativePreview';
import { ApiReference, Keyboard } from './ApiReference';
import { keyboard } from './keyboard';
import { saveLanguage, useLanguage, type Language } from './language';
import '../styles/documentation.css';

const Playground = lazy(() => import('./Playground'));

const overviewNames: Record<string, string> = {
  button: 'Button actions',
  tabs: 'Article views',
  checkbox: 'Select all',
  composer: 'Message composer',
  select: 'Option groups',
  input: 'With a prefix',
  badge: 'Status colors',
  avatar: 'Team members',
  accordion: 'Content sections',
  switch: 'Notification settings',
  card: 'Cover story',
  textarea: 'Character count',
  dialog: 'Review dialog',
  radio: 'Choice cards',
  chart: 'Line chart',
  table: 'Editorial queue',
  'file-upload': 'Drop zone',
  kanban: 'Editorial board',
  progress: 'Issue checklist',
  slider: 'Percentage slider',
  'date-picker': 'Date range',
  calendar: 'Single date',
  tooltip: 'Button tooltip',
  popover: 'Reading settings',
  editor: 'Formatting toolbar',
  command: 'Search commands',
  carousel: 'Collection slides',
  'filter-bar': 'Filter stories',
  'file-picker': 'Photo attachments',
  toast: 'Draft notification',
  separator: 'Section divider',
  field: 'Label and hint',
  autocomplete: 'Island suggestions',
  brand: 'Logo and wordmark',
  breadcrumbs: 'Page hierarchy',
  callout: 'Review reminder',
  'color-picker': 'Swatch palette',
  context: 'Article actions',
  'datetime-picker': 'Publishing date',
  dropdown: 'Navigation menu',
  flag: 'Edition locations',
  heading: 'Page heading',
  icon: 'Interface icons',
  item: 'Linked item',
  navbar: 'Workspace navigation',
  'otp-input': 'Verification code',
  pagination: 'Page numbers',
  'phone-input': 'Country selector',
  pillbox: 'Topic selection',
  profile: 'Author profile',
  skeleton: 'Profile placeholder',
  text: 'Supporting text',
  'time-picker': 'Opening time',
  timeline: 'Publication history',
  toggle: 'Bookmark',
};
/** Too wide to share a row with their source. */
const wide = new Set<string>([
  'banner',
  'chart',
  'editor',
  'filter-bar',
  'heatmap',
  'kanban',
  'navbar',
  'resizable',
  'sidebar',
  'stat',
  'stepper',
  'table',
]);
/** Samples that fill about half a row. The rest are smaller and leave more of it to their source. */
const roomy = new Set<string>([
  'carousel',
  'checkbox',
  'composer',
  'context',
  'description-list',
  'dropdown',
  'heading',
  'hover-card',
  'kbd',
  'meter',
  'rating',
  'segmented',
  'text',
]);
const titleFor = (id: string) =>
  (id[0].toUpperCase() + id.slice(1).replaceAll('-', ' '))
    .replace(/^Uk\b/, 'UK')
    .replace(/\bpin\b/, 'PIN');

// One line on when to reach for an example. Keys are the family and variant slug.
const notes: Record<string, string> = {
  'switch/': 'Inside a card, rows separated by a rule make a self-contained preferences panel.',
  'switch/initially-off':
    'With a title and no description, the switch sits beside its label as one inline field.',
  'switch/leading-switch':
    'Place the switch first when a list of settings should read like a checklist.',
  'switch/mixed-settings':
    'A settings row accepts any small control. Switches and checkboxes align with the title; a select centers against the text.',
  'switch/read-only-preference':
    'A disabled switch keeps showing its state when a policy has made the decision.',
  'checkbox/':
    'A select-all checkbox shows a dash while only some of the options below it are checked.',
  'checkbox/checkbox-cards': 'Cards give each option a larger target and room for a description.',
  'checkbox/checkbox-pills':
    'Pills suit short labels. The whole pill is the target and a tick marks each selection.',
  'checkbox/inline-options': 'Short, related choices can share a single wrapping row.',
  'tabs/': 'The default tabs share one track, so they sit comfortably inside a card.',
  'tabs/pill-tabs': 'Pills carry the accent tint and suit filters above a list.',
  'tabs/underline-tabs':
    'Underline tabs span their container and mark the selected view on a shared rule.',
  'tabs/vertical-navigation':
    'A vertical list places the panel beside it. Up and Down move between tabs.',
  'select/': 'Option groups label related choices.',
  'select/compact-select': 'The small size matches small buttons in toolbars and filter rows.',
  'select/clearable-choice': 'A clear action appears once an optional choice has been made.',
  'select/multiple-sections': 'A list box keeps several selections visible at once.',
  'select/required-selection':
    'A required select marks a missing choice and links its error message.',
  'select/searchable-list': 'Type to filter long lists. Arrow keys move through the matches.',
  'select/with-icons-and-descriptions': 'Icons and descriptions help tell similar options apart.',
  'field/checked-before-sending':
    'Each message appears once its control is left with a mistake, or when the form is sent. It clears as soon as the mistake is fixed.',
  'tooltip/names-of-icon-buttons':
    'One attribute on the toolbar shows the name of each icon button. The first hint waits, the next ones do not.',
  'dialog/closes-after-saving':
    'The dialog opens and closes from your own state, and stays open while the request is running.',
  'dialog/opened-from-a-menu':
    'A dialog needs no button of its own. Here a menu item opens it, and focus returns to the menu button.',
  'dialog/confirm-discard':
    'For a question that must be answered, use an alert dialog. It cannot be closed by a click outside.',
  'dropdown/row-actions':
    'Build the menu from a list of items. Each can be an action, a link, a checkbox or a radio choice.',
  'toast/progress-and-result':
    'One message follows a request from start to finish, so results never pile up.',
};
// Every other family exports one component named after its id.
const exportNames: Partial<Record<Entry['id'], string>> = {
  command: 'CommandPalette',
  context: 'ContextMenu',
  toast: 'ToastTrigger, ToastRegion',
  radio: 'RadioGroup, Radio',
  card: 'Card, CardHeader, CardTitle, CardBody, CardFooter',
  checkbox: 'Checkbox, CheckboxGroup, CheckboxOption',
  dialog: 'Dialog, DialogClose',
  field: 'FormField, Field',
  switch: 'Switch, SettingsGroup, SettingsRow',
  table: 'Table, TableScroll',
  timeline: 'Timeline, TimelineItem',
  select: 'Select, SelectMenu',
};
const exportsFor = (id: Entry['id']) =>
  exportNames[id] ??
  id
    .split('-')
    .map((word) => word[0].toUpperCase() + word.slice(1))
    .join('');

function Pager({ entry }: { entry: Entry }) {
  const siblings = entries
    .filter((item) => isPattern(item) === isPattern(entry))
    .sort((left, right) => left.name.localeCompare(right.name));
  const index = siblings.findIndex((item) => item.id === entry.id);
  const previous = siblings[index - 1];
  const next = siblings[index + 1];
  return (
    <nav className="doc-pager" aria-label={isPattern(entry) ? 'More patterns' : 'More components'}>
      {previous && (
        <a href={'#/' + previous.id} rel="prev">
          <ArrowLeft aria-hidden="true" />
          <span>
            <small>Previous</small> {previous.name}
          </span>
        </a>
      )}
      {next && (
        <a href={'#/' + next.id} rel="next">
          <span>
            <small>Next</small> {next.name}
          </span>
          <ArrowRight aria-hidden="true" />
        </a>
      )}
    </nav>
  );
}

const sectionFromHash = () =>
  new URLSearchParams(location.hash.split('?')[1]).get('section') || 'playground';

function ExampleContent({
  id,
  file,
  slug,
  name,
  mode,
  dark,
}: {
  id: string;
  file: string;
  slug: string;
  name: string;
  mode: Language;
  dark: boolean;
}) {
  const source = use(sourceFor(file + (mode === 'html' ? '.html' : '.tsx')));
  const Component = reactExampleFor(file);
  // Both formats share their data attributes, so the HTML finds the rules for either.
  const markup = use(sourceFor(file + '.html'));
  return (
    <div
      className="doc-example-frame"
      data-wide={wide.has(id) || undefined}
      data-roomy={roomy.has(id) || undefined}
    >
      <div className="detail-stage" data-example={id}>
        {mode === 'html' ? (
          <NativePreview title={name + ' HTML example'} source={source} dark={dark} />
        ) : (
          <div className="react-example">
            <div data-preview-content="">
              <Suspense fallback="Loading example…">
                <Component />
              </Suspense>
            </div>
          </div>
        )}
      </div>
      <CodeBlock source={source} label={(slug || id) + (mode === 'html' ? '.html' : '.tsx')} />
      <LayoutStyles markup={markup} name={slug || id} />
    </div>
  );
}
function ExampleSection({
  id,
  slug,
  name,
  mode,
  dark,
}: {
  id: string;
  slug: string;
  name: string;
  mode: Language;
  dark: boolean;
}) {
  const ref = useRef<HTMLElement>(null);
  // The first example is what people come for. The others follow as the reader gets near them.
  const [mounted, setMounted] = useState(!slug);
  useEffect(() => {
    const node = ref.current;
    if (!node || !slug) return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setMounted(true);
          observer.disconnect();
        }
      },
      { rootMargin: '500px' },
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, [slug]);
  const key = slug || 'introduction';
  const note = notes[id + '/' + slug];
  return (
    <section
      ref={ref}
      id={'doc-' + key}
      data-doc-section={key}
      data-doc-example={slug || 'overview'}
      className="doc-example"
    >
      <h2>
        <a href={'#/' + id + '?section=' + key}>
          {name}
          <LinkIcon aria-hidden="true" />
        </a>
      </h2>
      {note && <p className="doc-note">{note}</p>}
      {mounted ? (
        <Boundary fallback={<ExampleNotLoaded />}>
          <Suspense fallback={<div className="example-loading" />}>
            <ExampleContent
              id={id}
              file={examplePath(id, slug)}
              slug={slug}
              name={name}
              mode={mode}
              dark={dark}
            />
          </Suspense>
        </Boundary>
      ) : (
        <div className="example-loading" />
      )}
    </section>
  );
}
/** What to write to get the component. Pressing it copies it. */
function Import({ text }: { text: string }) {
  const [copied, setCopied] = useState(false);
  useEffect(() => {
    if (!copied) return;
    const timer = setTimeout(() => setCopied(false), 1600);
    return () => clearTimeout(timer);
  }, [copied]);
  return (
    <button
      type="button"
      className="doc-import"
      data-copied={copied || undefined}
      title="Copy"
      onClick={() => {
        navigator.clipboard?.writeText(text).then(
          () => setCopied(true),
          () => {},
        );
      }}
    >
      <code>{text}</code>
      <span role="status">
        {copied && (
          <>
            <Check aria-hidden="true" /> Copied
          </>
        )}
      </span>
    </button>
  );
}

export function Detail({ entry, dark }: { entry: Entry; dark: boolean }) {
  const chosen = useLanguage();
  // The buttons answer at once. The examples stay in place until their other version has loaded.
  const mode = useDeferredValue(chosen);
  const [active, setActive] = useState(sectionFromHash);
  const bar = useRef<HTMLDivElement>(null);
  const variants = variantsFor(entry.id);
  const sections = [
    { id: 'playground', name: 'Playground' },
    { id: 'introduction', name: overviewNames[entry.id] ?? entry.name },
    ...variants.map((id) => ({ id, name: titleFor(id) })),
    { id: 'reference', name: 'API reference' },
  ];
  const links = keyboard[entry.id]
    ? [...sections.slice(0, -1), { id: 'keyboard', name: 'Keyboard' }, ...sections.slice(-1)]
    : sections;
  // React and HTML differ in length. The section being read stays where it is.
  const held = useRef<{ node: Element; top: number } | null>(null);
  function choose(value: Language) {
    const node = [...document.querySelectorAll('[data-doc-section]')].find(
      (section) => section.getBoundingClientRect().bottom > 160,
    );
    held.current = node ? { node, top: node.getBoundingClientRect().top } : null;
    saveLanguage(value);
  }
  useLayoutEffect(() => {
    if (!held.current || window.scrollY === 0) return;
    const { node, top } = held.current;
    held.current = null;
    window.scrollBy({ top: node.getBoundingClientRect().top - top, behavior: 'instant' });
  }, [mode]);
  // The link of the section being read is always in view in the bar.
  useEffect(() => {
    const list = bar.current?.querySelector<HTMLElement>('nav > div');
    const link = list?.querySelector<HTMLElement>('[aria-current]');
    if (!list || !link) return;
    const from = link.offsetLeft - 48;
    const to = link.offsetLeft + link.offsetWidth + 48 - list.clientWidth;
    if (list.scrollLeft > from) list.scrollTo({ left: from });
    else if (list.scrollLeft < to) list.scrollTo({ left: to });
  }, [active]);
  useEffect(() => {
    let anchorObserver: ResizeObserver | undefined;
    const releaseAnchor = () => anchorObserver?.disconnect();
    const scrollToSection = () => {
      releaseAnchor();
      const key = sectionFromHash();
      // Back returns to the place itself, which can be anywhere in a section.
      if (!location.hash.includes('?section=') || isReturning()) return;
      const node = document.getElementById('doc-' + key);
      if (node) {
        const align = () => node.scrollIntoView({ block: 'start', behavior: 'instant' });
        align();
        setActive(key);
        // Above-the-fold examples can grow after the jump as their fonts and previews load.
        // Keep the linked heading in place until the reader takes over navigation.
        const targetTop = node.getBoundingClientRect().top;
        let anchorScroll = window.scrollY;
        let documentTop = targetTop + anchorScroll;
        anchorObserver = new ResizeObserver(() => {
          const top = node.getBoundingClientRect().top;
          const nextDocumentTop = top + window.scrollY;
          if (Math.abs(nextDocumentTop - documentTop) <= 1) return;
          documentTop = nextDocumentTop;
          if (Math.abs(top - targetTop) > 1) {
            // A scroll to another control may precede its pointer or keyboard event.
            if (
              (top < 0 || top > window.innerHeight) &&
              Math.abs(window.scrollY - anchorScroll) > 2
            ) {
              releaseAnchor();
              return;
            }
            align();
          }
          anchorScroll = window.scrollY;
        });
        for (
          let previous = node.previousElementSibling;
          previous;
          previous = previous.previousElementSibling
        ) {
          anchorObserver.observe(previous);
        }
      }
    };
    const frame = requestAnimationFrame(scrollToSection);
    let tick = 0;
    function readPosition() {
      tick = 0;
      let current = 'playground';
      for (const el of document.querySelectorAll<HTMLElement>(
        '[data-doc-section], #doc-keyboard',
      )) {
        if (el.getBoundingClientRect().top > 180) break;
        current = el.id.slice('doc-'.length);
      }
      // The last section is often too short to reach the top of the window.
      const page = document.documentElement;
      if (window.scrollY > 0 && window.scrollY + window.innerHeight >= page.scrollHeight - 2)
        current = 'reference';
      setActive(current);
    }
    function onScroll() {
      if (!tick) tick = requestAnimationFrame(readPosition);
    }
    const listeners = new AbortController();
    for (const event of ['pointerdown', 'touchstart', 'wheel', 'keydown', 'blur']) {
      window.addEventListener(event, releaseAnchor, {
        capture: true,
        passive: true,
        signal: listeners.signal,
      });
    }
    window.addEventListener('hashchange', scrollToSection);
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      releaseAnchor();
      listeners.abort();
      cancelAnimationFrame(frame);
      cancelAnimationFrame(tick);
      window.removeEventListener('hashchange', scrollToSection);
      window.removeEventListener('scroll', onScroll);
    };
  }, [entry.id]);
  return (
    <article className="component-doc">
      <header className="doc-heading">
        <h1>{entry.name}</h1>
        <p>{entry.description}</p>
        <Import
          text={
            mode === 'html'
              ? 'data-ui="' + entry.id + '"'
              : 'import { ' + exportsFor(entry.id) + " } from '@forma-ui/react';"
          }
        />
      </header>
      <div className="doc-bar" ref={bar}>
        <nav className="doc-index" aria-label="On this page">
          <div>
            {links.map((section) => (
              <a
                key={section.id}
                href={'#/' + entry.id + '?section=' + section.id}
                aria-current={active === section.id ? 'location' : undefined}
                onClick={() => {
                  if (section.id === sectionFromHash())
                    document
                      .getElementById('doc-' + section.id)
                      ?.scrollIntoView({ block: 'start' });
                }}
              >
                {section.name}
              </a>
            ))}
          </div>
        </nav>
        <div
          className="doc-language"
          role="group"
          aria-label="Example language"
          data-language={chosen}
        >
          {(['html', 'react'] as const).map((value) => (
            <button
              key={value}
              type="button"
              aria-pressed={chosen === value}
              onClick={() => choose(value)}
            >
              {value === 'html' ? 'HTML' : 'React'}
            </button>
          ))}
        </div>
      </div>
      <div className="doc-body">
        <section
          id="doc-playground"
          data-doc-section="playground"
          aria-labelledby="playground-heading"
        >
          <h2 className="visually-hidden" id="playground-heading">
            Playground
          </h2>
          <Boundary fallback={<ExampleNotLoaded />}>
            <Suspense fallback={<div className="example-loading" data-lab="" />}>
              <Playground id={entry.id} name={entry.name} dark={dark} mode={mode} />
            </Suspense>
          </Boundary>
        </section>
        {sections.slice(1, -1).map((section) => (
          <ExampleSection
            key={section.id}
            id={entry.id}
            slug={section.id === 'introduction' ? '' : section.id}
            name={section.name}
            dark={dark}
            mode={mode}
          />
        ))}
        <Keyboard entry={entry} />
        <ApiReference entry={entry} mode={mode} />
        <Pager entry={entry} />
      </div>
    </article>
  );
}
