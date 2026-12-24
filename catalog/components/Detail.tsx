import { Title } from '../intros';
import {
  startTransition,
  useDeferredValue,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { ArrowLeft, ArrowRight, Link as LinkIcon } from 'lucide-react';
import { ButtonLink, Cluster } from '@forma-ui/react';
import { exportsFor } from '../exports';
import { tailwindCode, tailwindFrame } from '../tailwind';
import { addressOf } from '../addresses';
import { onAddress, sectionInAddress } from '../navigate';
import { useSharedSetup } from '../playground/address';
import { attributeOf, entries, isPattern, type Entry } from '../registry';
import { useExamples, variantsFor, type Examples } from '../examples';
import { isReturning } from '../place';
import { Boundary, ExampleNotLoaded } from './Boundary';
import { CodeBlock } from './CodeBlock';
import { CopyCode } from './CopyCode';
import { DocBar } from './DocBar';
import { LayoutStyles, useStylesFor } from './LayoutStyles';
import { NativePreview } from './NativePreview';
import Playground from './Playground';
import { ApiReference, Keyboard } from './ApiReference';
import { keyboard } from './keyboard';
import { saveLanguage, useLanguage, type Language } from './language';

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
  'phone-input': 'Contact number',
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
  'action-bar',
  'banner',
  'chart',
  'editor',
  'filter-bar',
  'heatmap',
  'kanban',
  'navbar',
  'pagination',
  'resizable',
  'sidebar',
  'stat',
  'stepper',
  'table',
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
  'button/busy-while-saving':
    'Each button is busy by itself while its request runs. It keeps its width and the focus.',
  'button/lined-up-with-the-edge':
    'What is seen of a quiet button lines up with the text around it. The button keeps its size.',
  'input/copy-a-key': 'The button copies the value, and selects it where copying is not allowed.',
  'tabs/': 'The default tabs share one track, so they sit comfortably inside a card.',
  'tabs/pill-tabs': 'Pills carry the accent tint and suit filters above a list.',
  'tabs/underline-tabs':
    'Underline tabs span their container and mark the selected view on a shared rule.',
  'tabs/vertical-navigation':
    'A vertical list places the panel beside it. Up and Down move between tabs.',
  'radio/picture-tiles':
    'For a choice that is easier to see than to read. The whole tile is the target, and arrow keys move between them.',
  'segmented/many-choices':
    'Without a track the words can go on in the next line, so a dense panel shows every choice.',
  'select/': 'Option groups label related choices.',
  'select/compact-select': 'The small size matches small buttons in toolbars and filter rows.',
  'select/choosing-a-person':
    'A picture helps to find a person. Someone who cannot be chosen now stays in the list, with the reason.',
  'select/clearable-choice': 'A clear action appears once an optional choice has been made.',
  'select/multiple-sections': 'A list box keeps several selections visible at once.',
  'select/required-selection':
    'A required select marks a missing choice and links its error message.',
  'select/searchable-list': 'Type to filter long lists. Arrow keys move through the matches.',
  'select/several-choices':
    'The list stays open while you tick its rows, and the button says how many there are.',
  'select/with-icons-and-descriptions': 'Icons and descriptions help tell similar options apart.',
  'phone-input/': 'Paste a number from another country, and the list follows its calling code.',
  'phone-input/a-few-countries': 'Up to eight countries need no search.',
  'phone-input/joined-fields':
    'A list that you write yourself also works before the script is there. The number then stands in its international form.',
  'phone-input/short-list-first': 'Put the countries of most visitors on top, and keep the others.',
  'field/checked-before-sending':
    'Each message appears once its control is left with a mistake, or when the form is sent. It clears as soon as the mistake is fixed.',
  'editor/in-a-form-field':
    'The label, the hint and the message belong to the text, as in every other field. An empty paragraph does not count as an answer.',
  'editor/more-formats':
    'Underline, strikethrough, highlight and alignment come one by one, each with its name in the toolbar.',
  'date-picker/guesthouse-stay':
    'For a stay with a shortest and a longest length. Once one day is chosen, the days out of reach are off.',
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
        <a href={addressOf(previous.id)} rel="prev">
          <ArrowLeft aria-hidden="true" />
          <span>
            <small>Previous</small> {previous.name}
          </span>
        </a>
      )}
      {next && (
        <a href={addressOf(next.id)} rel="next">
          <span>
            <small>Next</small> {next.name}
          </span>
          <ArrowRight aria-hidden="true" />
        </a>
      )}
    </nav>
  );
}

/** A link to a section keeps what is set in the playground, so nothing is lost on the way. */
const addressIn = (id: string, setup: string, section: string) =>
  addressOf(id + '?' + setup + '&section=' + section);

function ExampleContent({
  id,
  slug,
  name,
  examples,
  tailwind,
  dark,
}: {
  id: string;
  slug: string;
  name: string;
  examples: Examples;
  tailwind: boolean;
  dark: boolean;
}) {
  const source = examples.source[slug];
  const Component = examples.components?.[slug];
  const frameClasses = useMemo(
    () => (tailwind ? tailwindFrame(source) : undefined),
    [tailwind, source],
  );
  // Both formats share their data attributes, so the HTML finds the rules for either.
  const styles = useStylesFor(examples.html[slug]);
  return (
    <div className="doc-example-frame" data-wide={wide.has(id) || undefined}>
      <div className="detail-stage" data-example={id}>
        {Component ? (
          <div className="react-example">
            <div data-preview-content="">
              <Component />
            </div>
          </div>
        ) : (
          <NativePreview
            key={frameClasses ? 'tailwind' : 'html'}
            title={name + (frameClasses ? ' Tailwind example' : ' HTML example')}
            source={examples.html[slug]}
            frameClasses={frameClasses}
            dark={dark}
          />
        )}
      </div>
      <CodeBlock
        source={frameClasses ? tailwindCode(source, frameClasses) : source}
        label={(slug || id) + (Component ? '.tsx' : '.html')}
        styles={Component ? undefined : styles}
      />
      <LayoutStyles styles={styles} name={slug || id} copied={!Component} />
    </div>
  );
}
function ExampleSection({
  id,
  slug,
  name,
  examples,
  tailwind,
  dark,
}: {
  id: string;
  slug: string;
  name: string;
  /** Not there yet for an example further down. It is drawn long before a reader gets to it. */
  examples?: Examples;
  tailwind: boolean;
  dark: boolean;
}) {
  const setup = useSharedSetup();
  const key = slug || 'introduction';
  const note = notes[id + '/' + slug];
  return (
    <section
      id={'doc-' + key}
      data-doc-section={key}
      data-doc-example={slug || 'overview'}
      className="doc-example"
    >
      <h2>
        <a href={addressIn(id, setup, key)}>
          {name}
          <LinkIcon aria-hidden="true" />
        </a>
      </h2>
      {note && <p className="doc-note">{note}</p>}
      {examples ? (
        <Boundary fallback={<ExampleNotLoaded />}>
          <ExampleContent
            id={id}
            slug={slug}
            name={name}
            examples={examples}
            tailwind={tailwind}
            dark={dark}
          />
        </Boundary>
      ) : (
        <div className="example-loading" />
      )}
    </section>
  );
}
export function Detail({ entry, dark }: { entry: Entry; dark: boolean }) {
  const chosen = useLanguage();
  // The buttons answer at once. The examples stay in place until their other version has loaded.
  const mode = useDeferredValue(chosen);
  const examples = useExamples(entry.id, mode);
  // What shows first is on screen first. The rest follows right after it, below the window, unless
  // the reader is on the way to a place further down.
  const [whole, setWhole] = useState(() => Boolean(sectionInAddress()) || isReturning());
  useEffect(() => {
    const frame = requestAnimationFrame(() => startTransition(() => setWhole(true)));
    return () => cancelAnimationFrame(frame);
  }, []);
  const [active, setActive] = useState(() => sectionInAddress() || 'playground');
  const setup = useSharedSetup();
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
  useEffect(() => {
    let anchorObserver: ResizeObserver | undefined;
    const releaseAnchor = () => anchorObserver?.disconnect();
    const scrollToSection = () => {
      releaseAnchor();
      const key = sectionInAddress();
      // Back returns to the place itself, which can be anywhere in a section.
      if (!key || isReturning()) return;
      // A place held for the other language would pull the page away from the chosen section.
      held.current = null;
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
    const stop = onAddress(scrollToSection);
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      releaseAnchor();
      listeners.abort();
      cancelAnimationFrame(frame);
      cancelAnimationFrame(tick);
      stop();
      window.removeEventListener('scroll', onScroll);
    };
  }, [entry.id]);
  return (
    <article className="component-doc">
      <header className="doc-heading">
        <Title of={entry.id} />
        {/* What to write to get the component. */}
        <Cluster className="doc-setup">
          <CopyCode
            className="doc-import"
            text={
              mode === 'tailwind'
                ? "@import '@forma-ui/tailwind';"
                : mode === 'html'
                  ? attributeOf(entry)
                  : 'import { ' + exportsFor(entry.id).join(', ') + " } from '@forma-ui/react';"
            }
          />
          {mode === 'tailwind' && (
            <ButtonLink
              href="/guides/installation/#tailwind"
              aria-label="Tailwind setup"
              appearance="frameless"
              size="sm"
            >
              Setup <ArrowRight aria-hidden="true" />
            </ButtonLink>
          )}
        </Cluster>
      </header>
      <DocBar
        sections={links.map((section) => ({
          ...section,
          href: addressIn(entry.id, setup, section.id),
        }))}
        active={active}
        language={chosen}
        onLanguage={choose}
      />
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
            <Playground id={entry.id} name={entry.name} dark={dark} mode={mode} />
          </Boundary>
        </section>
        {sections.slice(1, -1).map((section) => (
          <ExampleSection
            key={section.id}
            id={entry.id}
            slug={section.id === 'introduction' ? '' : section.id}
            name={section.name}
            tailwind={mode === 'tailwind'}
            examples={whole || section.id === 'introduction' ? examples : undefined}
            dark={dark}
          />
        ))}
        <Keyboard entry={entry} />
        <ApiReference entry={entry} mode={mode === 'react' ? 'react' : 'html'} />
        <Pager entry={entry} />
      </div>
    </article>
  );
}
