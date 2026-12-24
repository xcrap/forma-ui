import { useState } from 'react';
import { looks, type Look } from '@forma-ui/core/theme';
import { Theme } from '@forma-ui/react';
import { Issue } from '../guides/look';
import { CodeBlock } from './CodeBlock';
import { Example, GuidePage, Snippet } from './GuidePage';

const accent = `:root {
  --fui-look-accent: #17674d;
  --fui-look-on-accent: #ffffff;
  --fui-look-accent-soft: #dff1e8;
  --fui-look-focus: #17674d;

  --fui-look-accent-dark: #8bcfad;
  --fui-look-on-accent-dark: #123524;
  --fui-look-accent-soft-dark: #1d3a2d;
  --fui-look-focus-dark: #8bcfad;
}`;
const values = `:root {
  --fui-radius: 0.25rem;
  --fui-control-height: 2.5rem;
  --fui-space-unit: 0.25rem;
  --fui-font: 'Your Sans', system-ui, sans-serif;
  --fui-motion-duration: 120ms;
}`;
const own = `.byline {
  padding: var(--fui-space-3);
  border: 1px solid var(--fui-border);
  border-radius: var(--fui-radius);
  color: var(--fui-muted);
  background: var(--fui-surface);
}`;

function Looks() {
  const [look, setLook] = useState<Look>('mist');
  const { label, detail } = looks[look];
  return (
    <>
      <fieldset className="guide-looks">
        <legend className="visually-hidden">Look</legend>
        {Object.entries(looks).map(([id, { label }]) => (
          <label key={id}>
            <input
              type="radio"
              name="guide-look"
              checked={look === id}
              onChange={() => setLook(id as Look)}
            />
            <span>{label}</span>
          </label>
        ))}
      </fieldset>
      <p className="guide-note" aria-live="polite">
        {detail}
      </p>
      <Example
        name="look"
        title={label + ' example'}
        rewrite={(source) => source.replaceAll('mist', look)}
      >
        <Theme look={look}>
          <Issue />
        </Theme>
      </Example>
    </>
  );
}

export function Theming() {
  return (
    <GuidePage
      id="theming"
      title="Theming"
      lead={
        <>
          Start from one of {Object.keys(looks).length} looks, then change what you need. To do it
          by eye, open <a href="#/themes">Themes</a> and take the CSS from there.
        </>
      }
      sections={[
        {
          id: 'looks',
          name: 'Choose a look',
          children: (
            <>
              <p>
                A look sets the light, the temperature, the corners and the accent. Type, space and
                sizes are the same in all of them. Each is one file on top of <code>index.css</code>
                . Set <code>data-look</code> on the <code>html</code> element for the whole page, or
                on any element for one part of it. Graphite is what you get without one.
              </p>
              <Looks />
            </>
          ),
        },
        {
          id: 'accent',
          name: 'Use your color',
          children: (
            <>
              <p>
                An accent has four colors for light and four for dark: itself, the text on it, a
                soft fill and the focus ring. Put them after the stylesheet.{' '}
                <a href="#/themes">Themes</a> works them out from one color, and shows the contrast
                of the accent in both modes.
              </p>
              <CodeBlock label="theme.css" collapsible={false} source={accent} />
            </>
          ),
        },
        {
          id: 'modes',
          name: 'Light and dark',
          children: (
            <>
              <p>
                <code>data-theme</code> takes <code>light</code>, <code>dark</code> or{' '}
                <code>system</code>, which follows the reader’s device and changes with it. On a
                part of the page it gives that part its own mode, and <code>invert</code> gives it
                the opposite of what is around it.
              </p>
              <Snippet
                html={[
                  'index.html',
                  `<html lang="en" data-theme="system">
  …
  <section data-ui="theme" data-theme="dark">…</section>
</html>`,
                ]}
                react={[
                  'App.tsx',
                  `<Theme appearance="dark">
  <Gallery />
</Theme>`,
                ]}
              />
            </>
          ),
        },
        {
          id: 'density',
          name: 'Density',
          children: (
            <>
              <p>
                <code>data-density</code> takes <code>compact</code> or <code>comfortable</code>.
                Compact makes controls 8 px lower and puts 16 px inside a card instead of 24.
                Comfortable leaves controls as high as they are and gives them more room, with 32 px
                inside a card. On a touch screen the area that answers a finger stays at least 44 px
                high.
              </p>
              <Snippet
                html={['desk.html', `<section data-density="compact">…</section>`]}
                react={[
                  'Desk.tsx',
                  `<Theme density="compact">
  <StoryTable />
</Theme>`,
                ]}
              />
            </>
          ),
        },
        {
          id: 'values',
          name: 'Change single values',
          children: (
            <>
              <p>
                Everything else follows from a few variables. Set them on <code>:root</code>, or on
                an element for the components inside it. The <a href="#/tokens">design tokens</a>{' '}
                page lists all of them.
              </p>
              <CodeBlock label="theme.css" collapsible={false} source={values} />
            </>
          ),
        },
        {
          id: 'own-css',
          name: 'In your own CSS',
          children: (
            <>
              <p>
                Read the same variables, and your part of the page follows the look, the mode and
                the density. For sizes read the steps, such as <code>--fui-space-3</code> and{' '}
                <code>--fui-control-md</code>, because only those follow the density.
              </p>
              <CodeBlock label="site.css" collapsible={false} source={own} />
            </>
          ),
        },
      ]}
      next={[
        { href: '#/control', name: 'Styling components', text: 'Options, variables, parts, sizes' },
        { href: '#/tokens', name: 'Design tokens', text: 'Every variable, ready to copy' },
      ]}
    />
  );
}
