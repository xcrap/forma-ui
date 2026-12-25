import { version } from '../../package.json';
import { Title } from '../intros';
import { use, useEffect, useLayoutEffect, type ReactNode } from 'react';
import { ArrowRight } from 'lucide-react';
import {
  ButtonLink,
  Cluster,
  Dialog,
  DialogClose,
  SettingsRow,
  Switch,
  Tabs,
} from '@forma-ui/react';
import { guideSections } from '../guide-sections';
import { isReturning } from '../place';
import { currentRoute, onAddress, sectionInAddress } from '../navigate';
import { CodeBlock } from './CodeBlock';
import { Dark } from './GuidePage';
import { Accessibility } from './GuidesAccess';
import { Control } from './GuidesControl';
import { Validation } from './GuidesForms';
import { ServerHtml } from './GuidesServer';
import { StackAndCluster } from './GuidesStack';
import { Theming } from './GuidesTheming';
import { NativePreview } from './NativePreview';
import { saveLanguage, useLanguage, type Language } from './language';

function Step({ title, children }: { title: string; children: ReactNode }) {
  return (
    <li>
      <h2>{title}</h2>
      {children}
    </li>
  );
}

function Result({ framed, children }: { framed?: boolean; children: ReactNode }) {
  return (
    <div className="install-result">
      <h2>Result</h2>
      <div data-framed={framed || undefined}>{children}</div>
    </div>
  );
}

/** The type and the colors of the theme for the page itself, which Forma leaves alone. */
const bodyRule = `body {
  background: var(--fui-bg);
  color: var(--fui-text);
  font: var(--fui-type-base) / 1.5 var(--fui-font);
}`;
const firstDialog = `<button type="button" data-fui="button" data-dialog-open="review">
  Review article
</button>

<dialog data-fui="dialog" id="review" aria-labelledby="review-title">
  <h2 id="review-title">Article review</h2>
  <p>Check the byline and photo credit before publishing.</p>
  <button type="button" data-fui="button" data-dialog-close>Done</button>
</dialog>`;
const layerNote = `<style>
  @layer reset, fui.tokens, fui.looks, fui.components;
  @layer reset {
    * { margin: 0; padding: 0; }
  }
</style>
<link rel="stylesheet" href="/forma/styles/index.css">`;

const tailwindLine = `@layer theme, base, fui.tokens, fui.looks, fui.components, components, utilities;`;
const tailwindDialog = firstDialog
  .replace('data-dialog-open', 'class="rounded-fui-full" data-dialog-open')
  .replace('<p>', '<p class="text-fui-muted">');
const pack = `bun install
bun run pack:release`;
const installArchives = (name: 'tailwind' | 'react') =>
  `bun pm pkg set overrides.@forma-ui/core=./forma-ui-core-${version}.tgz
bun add ./forma-ui-core-${version}.tgz ./forma-ui-${name}-${version}.tgz`;
const buildTarget = `import { defineConfig } from 'vite';

export default defineConfig({
  build: { cssTarget: ['chrome123', 'edge123', 'firefox125', 'safari17.5'] },
});`;

/** /guides/installation/#react opens on React, whatever was chosen before. */
function languageInAddress(): Language | undefined {
  const section = sectionInAddress();
  return section === 'html' || section === 'tailwind' || section === 'react' ? section : undefined;
}

// Only the release build ships the archives next to the documentation.
const hasArchives = import.meta.env.MODE === 'release';
function Downloads({ names }: { names: ('core' | 'tailwind' | 'react' | 'standalone')[] }) {
  if (!hasArchives) return null;
  return (
    <Cluster>
      {names.map((name) => (
        <ButtonLink
          key={name}
          href={`/release/forma-ui-${name}-${version}.${name === 'standalone' ? 'zip' : 'tgz'}`}
          download
          variant="secondary"
          size="sm"
        >
          {name === 'standalone' ? 'Download ZIP' : '@forma-ui/' + name}
        </ButtonLink>
      ))}
    </Cluster>
  );
}

function TailwindSteps() {
  return (
    <>
      <ol role="list" className="steps">
        <Step title="Get the packages">
          <Downloads names={['core', 'tailwind', 'react']} />
          <p>
            Start with a project using Tailwind CSS 4.3.5 or later in the 4.x series. To build the
            archives yourself, run these commands in the Forma UI workspace with Bun and Node.js
            22.18 or later.
          </p>
          <CodeBlock label="Terminal" collapsible={false} source={pack} />
        </Step>
        <Step title="Install in your project">
          <p>
            Put the core and Tailwind archives from the download or <code>dist/release</code> next
            to your project’s <code>package.json</code>. Keep them there for future installs. The
            first command tells Bun to use the local core archive for all Forma packages.
          </p>
          <CodeBlock label="Terminal" collapsible={false} source={installArchives('tailwind')} />
          <p>
            For React 19, copy the React archive too and add{' '}
            <code>./forma-ui-react-{version}.tgz</code> to the <code>bun add</code> line.
          </p>
        </Step>
        <Step title="Add one import">
          <p>
            If you use the Tailwind CLI, add the Forma import immediately after Tailwind, before
            your <code>@source</code> and <code>@plugin</code> rules. Keep your own paths. This
            example scans PHP templates and files in <code>src/</code>.
          </p>
          <CodeBlock
            label="src/site.css"
            collapsible={false}
            source={`@import 'tailwindcss' source(none);
@import '@forma-ui/tailwind/auto.css';

@source '../templates/**/*.php';
@source './**/*.{html,js,tsx}';`}
          />
          <p>
            Keep using <code>bun run dev</code> and <code>bun run build</code>. With{' '}
            <code>--watch</code>, every component is available as you add templates. A regular build
            reads the same <code>@source</code> paths and keeps the styles for the components it
            finds.
          </p>
          <p>
            If PHP or a CMS fills in a component name at runtime, the build tells you the file and
            the line. Keep those styles with a safelist in this stylesheet. For dialogs and toasts,
            add <code>@source inline("fui-dialog fui-toast");</code>
          </p>
          <p>
            Forma copies fonts and icons to <code>forma-assets/</code> beside your output CSS.
            Deploy them together.
          </p>
        </Step>
        <Step title="Use a button">
          <p>
            This Save button submits a form without JavaScript. The <code>rounded-fui-full</code>{' '}
            utility rounds its ends.
          </p>
          <CodeBlock
            label="templates/form.php"
            collapsible={false}
            source={`<button type="submit" data-fui="button" class="rounded-fui-full">Save</button>`}
          />
        </Step>
        <Step title="Open a dialog">
          <p>For an interactive dialog, put the trigger and dialog in your template.</p>
          <CodeBlock label="src/index.html" collapsible={false} source={tailwindDialog} />
          <p>In the JavaScript entry that Bun builds, import only the dialog behavior.</p>
          <CodeBlock
            label="src/site.js"
            collapsible={false}
            source={`import { enhanceWith, dialogBehaviors } from '@forma-ui/core/behaviors';

enhanceWith(dialogBehaviors);`}
          />
          <p>
            For multiple components, combine their behavior lists in one call. For example, add{' '}
            <code>dropdownBehaviors</code> to the same import and use{' '}
            <code>enhanceWith([...dialogBehaviors, ...dropdownBehaviors]);</code>
          </p>
          <p>
            React components attach their own behavior. Use <code>className</code> for utilities.
          </p>
          <CodeBlock
            label="src/Review.tsx"
            collapsible={false}
            source={`import { Dialog, DialogClose } from '@forma-ui/react';

export function Review() {
  return (
    <Dialog
      title="Article review"
      trigger="Review article"
      triggerProps={{ className: 'rounded-fui-full' }}
      dismissButton={false}
    >
      <p className="text-fui-muted">Check the byline and photo credit before publishing.</p>
      <DialogClose>Done</DialogClose>
    </Dialog>
  );
}`}
          />
        </Step>
      </ol>
      <Result>
        <Dialog
          title="Article review"
          trigger="Review article"
          triggerProps={{ className: 'rounded-fui-full' }}
          dismissButton={false}
        >
          <p className="text-fui-muted">Check the byline and photo credit before publishing.</p>
          <DialogClose>Done</DialogClose>
        </Dialog>
      </Result>
    </>
  );
}

/** The heading of a note. /guides/installation/#reset leads to it. */
function NoteTitle({ id }: { id: keyof typeof guideSections.installation }) {
  return <h3 id={'doc-' + id}>{guideSections.installation[id]}</h3>;
}

const guides = {
  installation: Install,
  theming: Theming,
  control: Control,
  stack: StackAndCluster,
  validation: Validation,
  'server-html': ServerHtml,
  accessibility: Accessibility,
};
export type GuideId = keyof typeof guides;

export default function Guide({ id, dark }: { id: GuideId; dark: boolean }) {
  const Page = guides[id];
  return (
    <Dark value={dark}>
      <Page />
    </Dark>
  );
}

function Install() {
  const language = useLanguage();
  const dark = use(Dark);
  useEffect(() => {
    const follow = () => {
      const asked = sectionInAddress();
      if (asked && asked in guideSections.installation && !isReturning())
        document.getElementById('doc-' + asked)?.scrollIntoView({ behavior: 'instant' });
    };
    const frame = requestAnimationFrame(follow);
    const stop = onAddress(follow);
    return () => {
      cancelAnimationFrame(frame);
      stop();
    };
  }, []);
  useLayoutEffect(() => {
    const follow = () => {
      const linked = languageInAddress();
      if (linked) {
        saveLanguage(linked);
        if (!isReturning()) window.scrollTo({ top: 0, behavior: 'instant' });
      }
    };
    follow();
    return onAddress(follow);
  }, []);
  return (
    <article className="install">
      <header className="doc-heading">
        <Title of="installation" />
      </header>
      <Tabs
        label="Installation method"
        value={language}
        onValueChange={(value) => {
          saveLanguage(value as Language);
          // The address says which guide is open, so it can be sent to somebody.
          if (currentRoute() === 'installation')
            history.replaceState(history.state, '', '/guides/installation/#' + value);
        }}
        items={[
          {
            value: 'html',
            label: 'HTML',
            content: (
              <>
                <ol role="list" className="steps">
                  <Step title="Add the files">
                    <Downloads names={['standalone']} />
                    <p>
                      Unzip the standalone archive into your site’s public folder. Keep the whole{' '}
                      <code>forma</code> folder together so the fonts, icons and scripts can load.
                      To build the files yourself, run this in the Forma UI folder.
                    </p>
                    <CodeBlock
                      label="Terminal"
                      collapsible={false}
                      source={`bun install
bun run build:forma
cp -R dist/forma ../my-site/public/`}
                    />
                  </Step>
                  <Step title="Link the stylesheet">
                    <p>
                      Put it in the head of the page. The fonts, icons and both themes come with it.
                      The page itself stays as it is, so give its body the type and the colors too.
                    </p>
                    <CodeBlock
                      label="index.html"
                      collapsible={false}
                      source={`<link rel="stylesheet" href="/forma/styles/index.css">
<style>
${bodyRule.replace(/^/gm, '  ')}
</style>`}
                    />
                  </Step>
                  <Step title="Add markup">
                    <p>
                      Components are native elements with a <code>data-fui</code> attribute.
                    </p>
                    <CodeBlock label="index.html" collapsible={false} source={firstDialog} />
                  </Step>
                  <Step title="Call enhance()">
                    <p>
                      One call adds behavior to dialogs, menus, tabs and the rest, including markup
                      you add later. Serve the page over HTTP, because browsers do not load modules
                      from <code>file://</code>.
                    </p>
                    <p>
                      Large ones, such as calendars and charts, load with the first of their kind.
                      If your script needs them, <code>await whenReady()</code> from the same file.
                      For markup you add later, <code>await prepare(fragment)</code> fetches them
                      first, so they are complete when they appear.
                    </p>
                    <CodeBlock
                      label="index.html"
                      collapsible={false}
                      source={`<script type="module">
  import { enhance } from '/forma/src/index.js';
  enhance();
</script>`}
                    />
                  </Step>
                </ol>
                <Result framed>
                  <NativePreview title="Result" source={firstDialog} dark={dark} />
                </Result>
                <div className="install-notes">
                  <h3>Optional smaller CSS for HTML or PHP</h3>
                  <p>
                    Install the core and Tailwind archives using the{' '}
                    <a href="/guides/installation/#tailwind">same Bun commands</a>. Run this in your
                    project to scan templates without compiling Tailwind.
                  </p>
                  <CodeBlock label="Terminal" collapsible={false} source="bun run fui" />
                  <p>
                    This writes <code>public/forma.css</code> and <code>public/forma-assets/</code>.
                    Use <code>bun run fui --watch</code> to rebuild on edits. Replace the original
                    stylesheet link and keep the <code>enhance()</code> script.
                  </p>
                  <CodeBlock
                    label="index.html"
                    collapsible={false}
                    source={`<link rel="stylesheet" href="/forma.css">`}
                  />
                </div>
              </>
            ),
          },
          {
            value: 'tailwind',
            label: 'Tailwind',
            content: <TailwindSteps />,
          },
          {
            value: 'react',
            label: 'React',
            content: (
              <>
                <ol role="list" className="steps">
                  <Step title="Get the packages">
                    <Downloads names={['core', 'react']} />
                    <p>
                      To build the archives yourself, run these commands in the Forma UI workspace
                      with Bun and Node.js 22.18 or later.
                    </p>
                    <CodeBlock label="Terminal" collapsible={false} source={pack} />
                  </Step>
                  <Step title="Install both packages">
                    <p>
                      Put the core and React archives from the download or <code>dist/release</code>{' '}
                      next to your React 19 app’s <code>package.json</code>. Keep them there for
                      future installs. The first command tells Bun to use the local core archive.
                    </p>
                    <CodeBlock
                      label="Terminal"
                      collapsible={false}
                      source={installArchives('react')}
                    />
                  </Step>
                  <Step title="Import the stylesheet">
                    <p>
                      Once, where your app starts. The page itself stays as it is, so give its body
                      the type and the colors in a stylesheet of your own.
                    </p>
                    <CodeBlock
                      label="main.tsx"
                      collapsible={false}
                      source={`import '@forma-ui/core/styles.css';
import './site.css';`}
                    />
                    <CodeBlock label="site.css" collapsible={false} source={bodyRule} />
                  </Step>
                  <Step title="Use a component">
                    <p>
                      React components set up their own behavior, so you do not call{' '}
                      <code>enhance()</code>.
                    </p>
                    <CodeBlock
                      label="Preferences.tsx"
                      collapsible={false}
                      source={`import { SettingsRow, Switch } from '@forma-ui/react';

export function Preferences() {
  return (
    <SettingsRow>
      <span>
        <strong>Weekly digest</strong>
        <small>A summary each Friday morning.</small>
      </span>
      <Switch name="digest" defaultChecked />
    </SettingsRow>
  );
}`}
                    />
                  </Step>
                </ol>
                <Result>
                  <SettingsRow>
                    <span>
                      <strong>Weekly digest</strong>
                      <small>A summary each Friday morning.</small>
                    </span>
                    <Switch name="digest" defaultChecked />
                  </SettingsRow>
                </Result>
              </>
            ),
          },
        ]}
      />
      <section className="install-notes" aria-labelledby="notes-title">
        <h2 id="notes-title">Good to know</h2>
        <NoteTitle id="page" />
        <p>
          Forma styles only what has a <code>data-fui</code> attribute. Put{' '}
          <code>data-fui="page"</code> on the <code>html</code> element to give your theme to what
          the browser draws by itself as well: selected text, scrollbars, the caret, list markers,
          focus rings and native controls.
        </p>
        <CodeBlock
          label="index.html"
          collapsible={false}
          source={`<html lang="en" data-fui="page" data-theme="system">`}
        />
        <NoteTitle id="reset" />
        <p>
          Forma’s styles are in cascade layers. CSS outside a layer overrides them, so put your
          reset in an earlier layer.
        </p>
        <CodeBlock label="index.html" collapsible={false} source={layerNote} />
        <p>When combining stylesheets, put the reset before Forma and utilities after it.</p>
        <CodeBlock label="site.css" collapsible={false} source={tailwindLine} />
        <p>
          With a bundler that handles CSS assets, you can include every component by using the full
          CSS import below in place of the{' '}
          <a href="/guides/installation/#tailwind">automatic import</a>.
        </p>
        <CodeBlock
          label="src/site.css"
          collapsible={false}
          source={`${tailwindLine}
@import 'tailwindcss';
@import '@forma-ui/tailwind';`}
        />
        <p>
          Tailwind Preflight can change unstyled elements inside a component. To match the catalog’s
          browser defaults with the full import, use the theme and utility layers without Preflight.
        </p>
        <CodeBlock
          label="site.css"
          collapsible={false}
          source={`${tailwindLine}
@import 'tailwindcss/theme.css' layer(theme);
@import 'tailwindcss/utilities.css' layer(utilities);
@import '@forma-ui/tailwind';`}
        />
        <NoteTitle id="browsers" />
        <p>
          Forma works in Chrome and Edge 123, Firefox 125, Safari 17.5 and all later ones. The React
          package needs React 19 and brings its types.
        </p>
        <p>
          In Next.js, import the stylesheet in <code>app/layout.tsx</code>. What needs the browser
          is marked with <code>'use client'</code>, so a server component can use it. Our checks
          render the components on a server and hydrate them, but do not run Next.js.
        </p>
        <p>
          A build for older browsers rewrites <code>:dir(rtl)</code> as a list of languages, and
          then <code>dir="rtl"</code> alone does nothing. In Vite, add <code>build.cssTarget</code>
          to your existing configuration and keep your plugins.
        </p>
        <CodeBlock label="vite.config.js" collapsible={false} source={buildTarget} />
        <NoteTitle id="files" />
        <p>
          When copying examples, replace links under <code>/examples/html/</code> with your own
          destinations. The demo photos live in <code>examples/html/art/</code> in the repository.
          Use your own images or copy that folder to the same path under your public directory.
        </p>
        <p>
          A host other than the one of your page, such as a CDN, has to send{' '}
          <code>Access-Control-Allow-Origin</code> with the files. Without it the script does not
          start, and ticks, arrows and icons are missing. A page opened from <code>file://</code>{' '}
          has the same problem.
        </p>
        <NoteTitle id="policy" />
        <p>
          Forma works with <code>default-src 'self'</code>, if your own script and style are in
          files and not in the page. File upload shows its pictures with{' '}
          <code>img-src 'self' blob:</code>. With Trusted Types, the text editor needs the policy{' '}
          <code>forma-editor</code>.
        </p>
      </section>
      <nav className="install-next" aria-label="Next steps">
        <a href="/guides/theming/">
          <span>
            <strong>Theming</strong>
            <small>Choose a look, your color and dark mode</small>
          </span>
          <ArrowRight aria-hidden="true" />
        </a>
        <a href="/guides/control/">
          <span>
            <strong>Styling components</strong>
            <small>Options, sizes, variables and parts</small>
          </span>
          <ArrowRight aria-hidden="true" />
        </a>
      </nav>
    </article>
  );
}
