import { Title } from '../intros';
import { notes, overviewNames, titleFor } from '../example-descriptions';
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
import { ButtonLink, Cluster } from 'formafui/react';
import { exportsFor } from '../exports';
import { tailwindCode, tailwindFrame } from '../tailwind';
import { addressOf } from '../addresses';
import { onAddress, sectionInAddress } from '../navigate';
import { useSharedSetup } from '../playground/address';
import { attributeOf, entries, isPattern, type Entry } from '../registry';
import { useAbout } from '../about';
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
import { saveLanguage, useLanguage, type Language } from './language';

/** Too wide to share a row with their source. */
const wide = new Set<string>([
  'action-bar',
  'banner',
  'chart',
  'contents-rail',
  'dial',
  'editor',
  'filter-bar',
  'gallery',
  'heatmap',
  'kanban',
  'navbar',
  'page-header',
  'pagination',
  'resizable',
  'sidebar',
  'stat',
  'stepper',
  'table',
  'week-planner',
]);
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

// Only the links need to follow the playground. The examples below keep their state.
function ExampleHeading({ id, section, name }: { id: string; section: string; name: string }) {
  const setup = useSharedSetup();
  return (
    <h2>
      <a href={addressIn(id, setup, section)}>
        {name}
        <LinkIcon aria-hidden="true" />
      </a>
    </h2>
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
  const key = slug || 'introduction';
  const note = notes[id + '/' + slug];
  return (
    <section
      id={'doc-' + key}
      data-doc-section={key}
      data-doc-example={slug || 'overview'}
      className="doc-example"
    >
      <ExampleHeading id={id} section={key} name={name} />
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

function DetailBar({
  id,
  sections,
  chosen,
  mode,
}: {
  id: string;
  sections: readonly { id: string; name: string }[];
  chosen: Language;
  mode: Language;
}) {
  const [active, setActive] = useState(() => sectionInAddress() || 'playground');
  const setup = useSharedSetup();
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
  }, [id]);
  return (
    <DocBar
      sections={sections.map((section) => ({
        ...section,
        href: addressIn(id, setup, section.id),
      }))}
      active={active}
      language={chosen}
      onLanguage={choose}
    />
  );
}

export function Detail({ entry, dark }: { entry: Entry; dark: boolean }) {
  const chosen = useLanguage();
  // The buttons answer at once. The examples stay in place until their other version has loaded.
  const mode = useDeferredValue(chosen);
  const examples = useExamples(entry.id, mode);
  const about = useAbout(entry.id);
  // What shows first is on screen first. The rest follows right after it, below the window, unless
  // the reader is on the way to a place further down.
  const [whole, setWhole] = useState(() => Boolean(sectionInAddress()) || isReturning());
  useEffect(() => {
    const frame = requestAnimationFrame(() => startTransition(() => setWhole(true)));
    return () => cancelAnimationFrame(frame);
  }, []);
  const variants = variantsFor(entry.id);
  const sections = [
    { id: 'playground', name: 'Playground' },
    { id: 'introduction', name: overviewNames[entry.id] ?? entry.name },
    ...variants.map((id) => ({ id, name: titleFor(id) })),
    { id: 'reference', name: 'API reference' },
  ];
  const links = about.keyboard
    ? [...sections.slice(0, -1), { id: 'keyboard', name: 'Keyboard' }, ...sections.slice(-1)]
    : sections;
  return (
    <article className="component-doc">
      <header className="doc-heading">
        <Title of={entry.id} />
        {/* What to write to get the component. */}
        <Cluster className="doc-setup">
          <CopyCode
            className="doc-import"
            text={
              mode === 'react'
                ? 'import { ' + exportsFor(entry.id).join(', ') + " } from 'formafui/react';"
                : attributeOf(entry)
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
      <DetailBar id={entry.id} sections={links} chosen={chosen} mode={mode} />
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
            <Playground
              id={entry.id}
              lab={about.lab}
              knobs={about.knobs}
              name={entry.name}
              dark={dark}
              mode={mode}
            />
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
        <Keyboard rows={about.keyboard} />
        <ApiReference entry={entry} facts={about} mode={mode === 'react' ? 'react' : 'html'} />
        <Pager entry={entry} />
      </div>
    </article>
  );
}
