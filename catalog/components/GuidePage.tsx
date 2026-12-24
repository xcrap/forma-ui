import {
  createContext,
  use,
  useDeferredValue,
  useEffect,
  useState,
  type ComponentType,
  type ReactNode,
} from 'react';
import { ArrowRight, Link as LinkIcon } from 'lucide-react';
import { parametersIn } from '../playground/address';
import { CodeBlock } from './CodeBlock';
import { DocBar } from './DocBar';
import { NativePreview } from './NativePreview';
import { saveLanguage, useLanguage } from './language';
import '../styles/documentation.css';
import '../styles/guides.css';

/** Whether the site is dark, for the frames of the examples. */
export const Dark = createContext(false);

type Section = { id: string; name: string; children: ReactNode };

/** A page that explains something, section by section, with examples that run. */
export function GuidePage({
  id,
  title,
  lead,
  sections,
  next,
  languages = true,
}: {
  id: string;
  title: string;
  lead: ReactNode;
  sections: readonly Section[];
  next: readonly { href: string; name: string; text: string }[];
  /** False when there is only one version of the examples. */
  languages?: boolean;
}) {
  const chosen = useLanguage();
  const [active, setActive] = useState(sections[0].id);
  useEffect(() => {
    const follow = () => {
      const asked = parametersIn(location.hash).get('section');
      if (asked && sections.some((section) => section.id === asked))
        document
          .getElementById('doc-' + asked)
          ?.scrollIntoView({ block: 'start', behavior: 'instant' });
    };
    let tick = 0;
    const read = () => {
      tick = 0;
      let current = sections[0].id;
      for (const section of sections) {
        const node = document.getElementById('doc-' + section.id);
        if (!node || node.getBoundingClientRect().top > 180) break;
        current = section.id;
      }
      const page = document.documentElement;
      if (window.scrollY > 0 && window.scrollY + window.innerHeight >= page.scrollHeight - 2)
        current = sections[sections.length - 1].id;
      setActive(current);
    };
    const onScroll = () => {
      tick ||= requestAnimationFrame(read);
    };
    const frame = requestAnimationFrame(follow);
    window.addEventListener('hashchange', follow);
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      cancelAnimationFrame(frame);
      cancelAnimationFrame(tick);
      window.removeEventListener('hashchange', follow);
      window.removeEventListener('scroll', onScroll);
    };
  }, []);
  const hrefOf = (section: string) => '#/' + id + '?section=' + section;
  return (
    <article className="component-doc guide">
      <header className="doc-heading">
        <h1>{title}</h1>
        <p>{lead}</p>
      </header>
      <DocBar
        sections={sections.map((section) => ({ ...section, href: hrefOf(section.id) }))}
        active={active}
        language={languages ? chosen : undefined}
        onLanguage={saveLanguage}
      />
      <div className="doc-body">
        {sections.map((section) => (
          <section
            key={section.id}
            id={'doc-' + section.id}
            aria-labelledby={'title-' + section.id}
            className="guide-section"
          >
            <h2 id={'title-' + section.id}>
              <a href={hrefOf(section.id)}>
                {section.name}
                <LinkIcon aria-hidden="true" />
              </a>
            </h2>
            {section.children}
          </section>
        ))}
        <nav className="install-next" aria-label="Next steps">
          {next.map(({ href, name, text }) => (
            <a key={href} href={href}>
              <span>
                <strong>{name}</strong>
                <small>{text}</small>
              </span>
              <ArrowRight aria-hidden="true" />
            </a>
          ))}
        </nav>
      </div>
    </article>
  );
}

const sources = import.meta.glob<string>('../guides/*.{html,tsx}', {
  query: '?raw',
  import: 'default',
  eager: true,
});
const samples = import.meta.glob<ComponentType>('../guides/*.tsx', {
  import: 'default',
  eager: true,
});

/** An example at work above its source. Both come from the same file, so they cannot disagree. */
export function Example({
  name,
  title,
  rewrite = (source) => source,
  children,
}: {
  /** The name of the files in catalog/guides, without the ending. */
  name: string;
  title: string;
  /** Changes made to the source by a control on the page. */
  rewrite?: (source: string) => string;
  /** The same change in React, when there is one. */
  children?: ReactNode;
}) {
  const dark = use(Dark);
  const mode = useDeferredValue(useLanguage());
  const react = mode === 'react' && '../guides/' + name + '.tsx' in samples;
  const Sample = samples['../guides/' + name + '.tsx'];
  const file = name + (react ? '.tsx' : '.html');
  const source = rewrite(sources['../guides/' + file]);
  return (
    <div className="doc-example-frame" data-wide="">
      <div className="detail-stage">
        {react ? (
          <div className="react-example">
            <div data-preview-content="">{children ?? <Sample />}</div>
          </div>
        ) : (
          <NativePreview title={title} source={source} dark={dark} />
        )}
      </div>
      <CodeBlock source={source} label={file} />
    </div>
  );
}

/** Source without a stage, for what has nothing to show. */
export function Snippet({
  html,
  react,
}: Record<'html' | 'react', [label: string, source: string]>) {
  const [label, source] = useLanguage() === 'react' ? react : html;
  return <CodeBlock label={label} source={source} collapsible={false} />;
}
