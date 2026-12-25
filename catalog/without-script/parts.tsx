import { createContext, type ReactNode } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { guideSections, type GuideWithSections } from '../guide-sections';
import { packageImports } from '../tailwind';

/*
  What the guides are drawn with where there is no JavaScript. scripts/build-pages.mjs puts these in
  the place of the parts with the same names, so the texts and the code have one source. Everything
  that a reader would choose between stands one below the other.
*/
export * from 'formafui/react';
export const Dark = createContext(false);

export const CodeBlock = ({ source, label }: { source: string; label: string }) => (
  <figure>
    <figcaption>{label}</figcaption>
    <pre tabIndex={0}>
      <code>{source.trim()}</code>
    </pre>
  </figure>
);

/** Headings inside a part are one level lower than its own. */
const lower = (children: ReactNode) =>
  renderToStaticMarkup(children).replace(
    /(<\/?h)([2-5])\b/g,
    (_, tag, level) => tag + (+level + 1),
  );

export const Tabs = ({
  items,
}: {
  items: readonly { value: string; label: string; content: ReactNode }[];
}) =>
  items.map(({ value, label, content }) => (
    <section key={value} id={value}>
      <h2>{label}</h2>
      <div dangerouslySetInnerHTML={{ __html: lower(content) }} />
    </section>
  ));

export function GuidePage<Id extends GuideWithSections>({
  id,
  sections,
  next,
}: {
  id: Id;
  sections: readonly { id: string; children: ReactNode }[];
  next: readonly { href: string; name: string; text: string }[];
}) {
  const names: Record<string, string> = guideSections[id];
  return (
    <>
      {sections.map((section) => (
        <section key={section.id} id={section.id}>
          <h2>{names[section.id]}</h2>
          {section.children}
        </section>
      ))}
      <h2>Next steps</h2>
      <ul>
        {next.map(({ href, name, text }) => (
          <li key={href}>
            <a href={href}>{name}</a>. {text}
          </li>
        ))}
      </ul>
    </>
  );
}

const sources = import.meta.glob<string>('../guides/*.{html,tsx}', {
  query: '?raw',
  import: 'default',
  eager: true,
});
export const Example = ({ name }: { name: string }) =>
  ['.html', '.tsx'].map((ending) => {
    const source = sources['../guides/' + name + ending];
    return source && <CodeBlock key={ending} label={name + ending} source={source} />;
  });

type Source = [label: string, source: string];
export function Snippet({
  html,
  tailwind,
  react,
}: {
  html: Source;
  tailwind?: Source;
  react: Source;
}) {
  const [label, source] = html;
  // With Tailwind the functions come from the package.
  const bundled: Source = [label, packageImports(source)];
  const all = [html, tailwind ?? bundled, react];
  return all
    .filter(([, source], index) => all.findIndex((other) => other[1] === source) === index)
    .map(([label, source]) => <CodeBlock key={source} label={label} source={source} />);
}

/** A result needs its behavior, and a choice has nothing to change. */
export const Result = () => null;
export const NativePreview = Result;
export const Segmented = Result;

// Which page is open, and where on it: nothing asks before there is a script.
export const onAddress = () => () => {};
export const sectionInAddress = () => '';
export const currentRoute = sectionInAddress;
export const isReturning = () => false;
/** The first of the three. Every version of an example is on the page. */
export const useLanguage = () => 'html';
export const saveLanguage = () => {};
