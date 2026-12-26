import type { ComponentType } from 'react';
import { accents, looks, themeCss, type Accent, type Look } from 'formafui/theme';
import { addressOf, guideIds } from '../addresses';
import { GuideList } from '../components/GuideList';
import Guide from '../components/Guides';
import { ready } from '../components/setup';
import { behind, names, written } from '../components/token-names';
import { uses } from '../components/token-uses';
import { dayInWords, releases, type Release } from '../changelog';
import { Changes, Words } from '../components/Changes';
import { recipes } from '../recipes';
import { entries } from '../registry';
import { CodeBlock } from './parts';

export { intros } from '../intros';
export { guides } from '../registry';

const patterns = import.meta.glob<string>('../patterns/*.tsx', {
  query: '?raw',
  import: 'default',
  eager: true,
});

const Patterns = () =>
  recipes.map(({ id, name, text, uses }) => (
    <section key={id} id={id}>
      <h2>{name}</h2>
      <p>{text}</p>
      <p>
        Made of{' '}
        {uses.map((part, index) => (
          <span key={part}>
            {index > 0 && ', '}
            <a href={addressOf(part)}>{entries.find((entry) => entry.id === part)!.name}</a>
          </span>
        ))}
        .
      </p>
      <CodeBlock label={id + '.tsx'} source={patterns[`../patterns/${id}.tsx`]} />
    </section>
  ));

const Themes = () => (
  <>
    <h2>Looks</h2>
    <p>
      Graphite is what you get without a look. Each of the others is one more file after the main
      stylesheet, and its name in <code>data-look</code> on the page or on a part of it.
    </p>
    <dl>
      {Object.entries(looks).map(([look, { label, detail }]) => (
        <div key={look}>
          <dt>{label}</dt>
          <dd>
            {detail} <code>data-look="{look}"</code>
          </dd>
        </div>
      ))}
    </dl>
    <CodeBlock
      label="Page head"
      source={Object.keys(looks)
        .filter((look) => look !== 'graphite')
        .map((look) => `<link rel="stylesheet" href="${ready}/styles/themes/${look}.css">`)
        .join('\n')}
    />
    <h2>Accents</h2>
    <p>
      An accent goes with every look. Put its lines after the stylesheet. For another color, an
      accent has the same eight variables.
    </p>
    {Object.entries(accents)
      .filter(([accent]) => accent !== 'graphite')
      .map(([accent]) => (
        <CodeBlock key={accent} label={accent + '.css'} source={accentCss(accent as Accent)} />
      ))}
  </>
);
/** Only the lines of the accent. The others say what the look has anyway. */
const accentCss = (accent: Accent) =>
  [
    ':root {',
    ...themeCss({ look: 'graphite' as Look, accent }).match(/^ +--fui-look-.*$/gm)!,
    '}',
  ].join('\n');

const Tokens = () => (
  <>
    <p>
      Set a variable on <code>:root</code>, or on an element for the components inside it. The
      values are those of Graphite. <a href="/guides/theming/#values">Change single values</a> says
      more.
    </p>
    <table>
      <thead>
        <tr>
          <th scope="col">Variable</th>
          <th scope="col">What it is for</th>
          <th scope="col">Light</th>
          <th scope="col">Dark, if different</th>
        </tr>
      </thead>
      <tbody>
        {names.map((name) => {
          const follows = behind('fui-' + name);
          const [light, dark] = written(name);
          return (
            <tr key={name}>
              <th scope="row">
                <code>--fui-{name}</code>
              </th>
              <td>
                {uses[name]} {follows && `Follows --fui-${follows}.`}
              </td>
              <td>{light && <code>{light}</code>}</td>
              <td>{dark && dark !== light && <code>{dark}</code>}</td>
            </tr>
          );
        })}
      </tbody>
    </table>
  </>
);

const ReleaseText = ({ release, short = false }: { release: Release; short?: boolean }) => {
  const { id, day, about, groups } = release;
  return (
    <section id={id}>
      <h2>{id === 'next' ? 'Next, not on npm yet' : id}</h2>
      {day && <p>{dayInWords(day)}</p>}
      {about.map((line) => (
        <p key={line}>
          <Words text={line} />
        </p>
      ))}
      {groups.map(({ title, items }) => (
        <section key={title}>
          {title && <h3>{title}</h3>}
          {short && title.startsWith('Fixed') ? (
            <p>
              {items.length} fixes, all in the <a href="/changelog.md">text version</a>.
            </p>
          ) : (
            <Changes items={items} />
          )}
        </section>
      ))}
    </section>
  );
};
const Changelog = () =>
  releases.map((release) => <ReleaseText key={release.id} release={release} />);

/** The file of a page stays small, however many versions there are. */
const ShortChangelog = () => (
  <>
    <ReleaseText release={releases[0]} short />
    <p>
      The changes of{' '}
      {releases
        .slice(1)
        .map(({ id }) => id)
        .join(', ')}{' '}
      are in the <a href="/changelog.md">text version of this page</a>.
    </p>
  </>
);

/**
 * What follows the heading of a page while there is no JavaScript, from the texts, the examples and
 * the lists that the page itself is drawn from. scripts/build-pages.mjs writes it into the files,
 * and as Markdown beside them.
 */
export const pages: Record<string, ComponentType> = {
  guides: GuideList,
  patterns: Patterns,
  themes: Themes,
  tokens: Tokens,
  changelog: Changelog,
  ...Object.fromEntries(guideIds.map((id) => [id, () => <Guide id={id} dark={false} />])),
};

/** Pages that say less in their file than in their Markdown. */
export const shortPages: Record<string, ComponentType> = { changelog: ShortChangelog };
