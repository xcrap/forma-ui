import { useState } from 'react';
import { looks, type Look } from 'formafui/theme';
import { Segmented, Theme } from 'formafui/react';
import { Issue } from '../guides/look';
import { CodeBlock } from './CodeBlock';
import { Example, GuidePage, Snippet } from './GuidePage';
import { ready, twoLines } from './setup';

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
const follows = `[data-fui] {
  --fui-hover: rgb(0 80 200 / 8%);
}`;
const own = `.byline {
  padding: var(--fui-space-3);
  border: 1px solid var(--fui-border);
  border-radius: var(--fui-radius);
  color: var(--fui-muted);
  background: var(--fui-surface);
}`;
// The showcase pages have this very script. check-site compares them.
const savedMode = `<html lang="en" data-theme="system">
  <head>
    <meta name="color-scheme" content="light dark" />
    <script>
      // Shows the saved mode before the first paint.
      try {
        const root = document.documentElement;
        // What the page starts with. It also lets syncTheme() change the mode.
        root.dataset.themeStart = root.dataset.theme ?? 'light';
        const saved = localStorage.getItem('forma-theme');
        if (saved) {
          root.dataset.theme = saved;
          // The empty page has it as well, before the styles arrive.
          document.querySelector('[name=color-scheme]').content =
            saved === 'system' ? 'light dark' : saved;
        }
      } catch {
        // Without storage the page stays as it is written.
      }
    </script>
    …
  </head>
  …
</html>`;

function Looks() {
  const [look, setLook] = useState<Look>('mist');
  const { label, detail } = looks[look];
  return (
    <>
      <Segmented
        className="guide-looks"
        legend="Look"
        hideLegend
        size="sm"
        appearance="ghost"
        options={Object.entries(looks).map(([id, { label }]) => ({ value: id, label }))}
        value={look}
        onValueChange={(id) => setLook(id as Look)}
      />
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
      sections={[
        {
          id: 'looks',
          children: (
            <>
              <p>
                A look sets the light, the temperature, the corners and the accent. Type, space and
                sizes are the same in all of them. Set <code>data-look</code> on the{' '}
                <code>html</code> element for the whole page, or on any element for one part of it.
                Graphite is what you get without one.
              </p>
              <Looks />
              <p>
                Every look except Graphite is a small file of its own. Load it after the main
                stylesheet. <code>fui build</code> does not add it, so link it from the CDN or from
                your own <code>forma</code> folder.
              </p>
              <Snippet
                html={[
                  'Page head',
                  `<link rel="stylesheet" href="${ready}/styles/themes/mist.css">`,
                ]}
                tailwind={['site.css', `${twoLines}\n@import 'formafui/styles/themes/mist.css';`]}
                react={[
                  'main.tsx',
                  `import 'formafui/styles.css';\nimport 'formafui/styles/themes/mist.css';`,
                ]}
              />
            </>
          ),
        },
        {
          id: 'font',
          children: (
            <>
              <p>
                Components inherit the font around them and keep their own sizes, weights and line
                heights. Forma loads no fonts by default. To choose another family for the
                components, set <code>--fui-font</code>. If your font lacks tabular figures, set{' '}
                <code>--fui-font-numeric</code> to one with digits of equal width.
              </p>
              <p>
                This site uses Waka Sans 1.0.7. Download the{' '}
                <a href="https://xcrap.github.io/waka-sans/#download">Waka Sans web kit</a> and keep{' '}
                <code>WakaSans.css</code> beside the <code>fonts</code> folder. Link that stylesheet
                in your page and set <code>--fui-font</code> to{' '}
                <code>'Waka Sans', system-ui, sans-serif</code> on <code>:root</code>.
              </p>
              <p>
                Forma also offers an optional stylesheet with DM Sans for text and DM Sans Figures
                for numbers in columns. To use DM Sans, add this stylesheet after the main
                stylesheet. In 0.2.2 and earlier, the main stylesheet already includes DM Sans.
              </p>
              <Snippet
                html={[
                  'Page head',
                  `<link rel="stylesheet" href="${ready}/styles/typography.css">`,
                ]}
                react={['main.tsx', `import 'formafui/styles/typography.css';`]}
              />
              <p>
                With a bundler such as Vite, you can use{' '}
                <code>@import 'formafui/styles/typography.css';</code> in your stylesheet. With{' '}
                <code>fui build</code> or the Tailwind CLI, link the file separately. To serve it
                yourself, copy the <code>forma</code> folder from the package and link{' '}
                <code>/forma/styles/typography.css</code>.
              </p>
            </>
          ),
        },
        {
          id: 'accent',
          children: (
            <>
              <p>
                An accent has four colors for light and four for dark: itself, the text on it, a
                soft fill and the focus ring. Put them after the stylesheet.{' '}
                <a href="/themes/">Themes</a> works them out from one color, and shows the contrast
                of the accent in both modes.
              </p>
              <CodeBlock label="theme.css" collapsible={false} source={accent} />
              <p>
                Fields use a thin focus line with a small gap. Set <code>--fui-field-focus</code> on
                a field or its container to change the color. If you already set{' '}
                <code>--fui-focus</code>, use <code>--fui-field-focus: var(--fui-focus)</code> to
                match it.
              </p>
            </>
          ),
        },
        {
          id: 'modes',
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
  <section data-fui="theme" data-theme="dark">…</section>
</html>`,
                ]}
                react={[
                  'App.tsx',
                  `<Theme appearance="dark">
  <Gallery />
</Theme>`,
                ]}
              />
              <p>
                To let readers choose, put this script in the head, above the stylesheet. It shows
                the choice they saved before the first paint, so the wrong mode never flashes. Until
                they choose, the page has the mode in its <code>data-theme</code>, or light without
                one.
              </p>
              <CodeBlock label="index.html" collapsible={false} source={savedMode} />
              <p>
                Then call <code>syncTheme()</code> once. It follows the choice, in every open tab.
                Without the script it leaves a <code>data-theme</code> on the page as it is. If a
                server renders your React app, call it in an effect, and put{' '}
                <code>suppressHydrationWarning</code> on the <code>html</code> element, because the
                script has changed it by then.
              </p>
              <Snippet
                html={[
                  'site.js',
                  `import { syncTheme } from '/forma/src/theme.js';
syncTheme();`,
                ]}
                react={[
                  'main.tsx',
                  `import { syncTheme } from 'formafui/theme';
syncTheme();`,
                ]}
              />
              <p>
                Among the settings a <a href="/components/segmented/">Segmented control</a> shows
                all three modes, and in a toolbar a <a href="/components/dropdown/">menu</a> takes
                less room. Try them: they change this site.
              </p>
              <Example name="mode" title="Appearance among the settings" />
              <Example name="mode-menu" title="Appearance in a toolbar" />
              <p>
                <code>isDark()</code> says whether the page is dark now, and{' '}
                <code>watchDark()</code> tells when that changes, for a map or a drawing with colors
                of its own. For a single button, use a <a href="/components/toggle/">Toggle</a>{' '}
                named “Dark mode” that is pressed while the page is dark. It has no way back to the
                reader’s device, so offer it only where there is no room for a menu.
              </p>
            </>
          ),
        },
        {
          id: 'density',
          children: (
            <>
              <p>
                <code>data-density</code> takes <code>compact</code> or <code>comfortable</code>.
                Compact makes controls 8 px lower and puts 16 px inside a card instead of 24.
                Comfortable leaves controls as high as they are and gives them more room, with 32 px
                inside a card. On a touch screen compact and comfortable controls have the same
                height, 48 px for a regular one, because a finger needs it.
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
          children: (
            <>
              <p>
                Everything else follows from a few variables. Set them on <code>:root</code>, or on
                an element for the components inside it. The <a href="/tokens/">design tokens</a>{' '}
                page lists all of them. On a touch screen a <code>--fui-control-height</code> below
                48 px has no effect.
              </p>
              <CodeBlock label="theme.css" collapsible={false} source={values} />
              <p>
                Some variables follow another one, and that page says which. Every component works
                them out again, so <code>--fui-hover</code> on <code>:root</code> changes nothing:
                set <code>--fui-text</code>, which it follows. To set only the one, name the
                components.
              </p>
              <CodeBlock label="theme.css" collapsible={false} source={follows} />
            </>
          ),
        },
        {
          id: 'own-css',
          children: (
            <>
              <p>
                Read the same variables, and your part of the page follows the look, the mode and
                the density. For sizes read the steps, such as <code>--fui-space-3</code> and{' '}
                <code>--fui-control-md</code>, because only those follow the density.
              </p>
              <Snippet
                html={['site.css', own]}
                react={['site.css', own]}
                tailwind={[
                  'byline.html',
                  `<p class="rounded-fui border border-fui-border bg-fui-surface p-fui-3 text-fui-muted">
  Photograph by Rui Melo
</p>`,
                ]}
              />
            </>
          ),
        },
      ]}
      next={[
        {
          href: '/guides/control/',
          name: 'Styling components',
          text: 'Options, variables, parts, sizes',
        },
        { href: '/tokens/', name: 'Design tokens', text: 'Every variable, ready to copy' },
      ]}
    />
  );
}
