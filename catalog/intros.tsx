import { createElement, type ReactNode } from 'react';
import { looks } from 'formafui/theme';
import { sites } from './components/sites';
import { components } from './destinations';
import { entries, guides, menuOf } from './registry';

/*
  The title of every page and the sentence below it. scripts/build-pages.mjs writes them
  into the file of the page, which shows them with its first paint. The page then draws the same in
  their place.
*/
const count = ['No', 'One', 'Two', 'Three', 'Four', 'Five'][sites.length];
const texts: Record<string, ReactNode> = {
  components: (
    <>
      All {components.length}, by what they are for. Each one has a page with its options, in HTML,
      Tailwind and React.
    </>
  ),
  guides: 'How to add Forma to a page, make it yours and send it from a server.',
  installation:
    'One package for Tailwind, plain HTML and React. Choose yours and start with the first line.',
  theming: (
    <>
      Start from one of {Object.keys(looks).length} looks, then change what you need. To do it by
      eye, open <a href="/themes/">Themes</a> and take the CSS from there.
    </>
  ),
  control:
    'Every component takes the same few options, and style variables of its own. Start with an option or a variable. When that is not enough, reach one part, put your own markup in, or change the words.',
  validation:
    'The rules are the browser’s own, such as required and max. Forma shows what is wrong under the control, in your words, in place of the browser’s bubble.',
  'server-html':
    'Send markup from any server. One script gives it behavior, and keeps doing so for whatever you add to the page later.',
  uploads:
    'A file can go to your server as soon as it is chosen, in parts that continue where they stopped. The form then sends a short name for each. Here is all that the server has to know.',
  stack:
    'Two plain elements that keep the space between components: a stack puts them one under the other, a cluster side by side. Many examples in these pages use them.',
  accessibility:
    'What the components do by themselves, what they need from you, and how both are checked.',
  themes:
    'Pick a look, change what you like and take the CSS. This whole site wears it while you try.',
  tokens: 'Every color, size, shadow and duration is a CSS variable. Press a name to copy it.',
  patterns: (
    <>
      Components put together for a job, at work and ready to copy in React. For whole pages, in
      plain HTML, see the <a href="/showcase/">showcase</a>.
    </>
  ),
  changelog: 'What is new in each version, and what to do when you update.',
  showcase: `${count} finished products in plain HTML. They share the same components, and each one is laid out for its own work.`,
};
/** The elements around a title, by page. They give it its place and its size. */
const frames: Record<string, string[]> = {
  components: ['section.gallery', 'header.doc-heading'],
  guides: ['section.gallery', 'header.doc-heading'],
  installation: ['article.install', 'div.install-heading', 'header.doc-heading'],
  themes: ['article.component-doc workshop-page', 'header.workshop-heading', 'div.doc-heading'],
  tokens: ['article.component-doc tokens', 'header.doc-heading'],
  patterns: ['div.patterns', 'header.doc-heading'],
  showcase: ['div.showcase', 'header'],
};
const wide = ['themes', 'showcase'];
const guide = ['article.component-doc guide', 'header.doc-heading'];
const detail = ['article.component-doc', 'header.doc-heading'];

export type Intro = {
  name: string;
  text: ReactNode;
  frame: string[];
  wide?: boolean;
  /** The page in the menu at the top that this one belongs to. */
  section?: string;
};
export const intros: Record<string, Intro> = {};
for (const { id, name } of guides) {
  if (!(id in texts)) continue;
  intros[id] = { name, text: texts[id], frame: frames[id] ?? guide, wide: wide.includes(id) };
}
for (const { id, name, description } of entries)
  intros[id] = { name, text: description, frame: detail };
for (const [id, intro] of Object.entries(intros)) intro.section = menuOf(id);

/** The title of a page as the page itself draws it. */
export function Title({ of, id }: { of: string; id?: string }) {
  const { name, text } = intros[of];
  return (
    <>
      <h1 id={id}>{name}</h1>
      <p>{text}</p>
    </>
  );
}

/** What stands on a page that is still on its way: the title, as index.html has drawn it already. */
export function TitleAlone({ of }: { of: string }) {
  if (!Object.hasOwn(intros, of)) return null;
  return intros[of].frame.reduceRight<ReactNode>(
    (inside, part) => {
      const [tag, className] = part.split('.');
      return createElement(tag, { className }, inside);
    },
    <Title of={of} />,
  );
}
