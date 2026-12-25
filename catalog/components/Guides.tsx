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
const fullImport = `${tailwindLine}
@import 'tailwindcss';
@import '@forma-ui/tailwind';`;
const tailwindDialog = firstDialog.replace(
  'data-dialog-open',
  'class="rounded-full" data-dialog-open',
);
const fromStyles = 'fui build -i ./sources/styles.css -o ./public/';
const fromTemplates = 'fui build -i "./templates/**/*.html" -o ./public/';
const nativeHead = `<link rel="stylesheet" href="/forma.min.css">
<script defer src="/forma.min.js"></script>`;
const installArchives = (name: 'tailwind' | 'react') =>
  `bun pm pkg set overrides.@forma-ui/core=./forma-ui-core-${version}.tgz
bun add ./forma-ui-core-${version}.tgz ./forma-ui-${name}-${version}.tgz`;

function BuildArchives() {
  return (
    <>
      <p>
        To build the archives yourself, run these commands in the Forma UI folder with Bun, Node.js
        22.18 or later, npm and the <code>zip</code> command.
      </p>
      <CodeBlock
        label="Terminal"
        collapsible={false}
        source={`bun install
bun run pack:release`}
      />
    </>
  );
}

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

function NativeSteps({ tailwind = false }: { tailwind?: boolean }) {
  const dark = use(Dark);
  const command = tailwind ? fromStyles : fromTemplates;
  return (
    <>
      <ol role="list" className="steps">
        <Step title="Install the CLI once">
          <p>
            Put the <code>fui</code> executable for your platform on your <code>PATH</code>. One
            copy works across projects. Check{' '}
            <a href="https://github.com/xcrap/forma-ui/releases">GitHub Releases</a> for available
            builds.
          </p>
          <p>
            To build it yourself, run this in the Forma UI folder with Bun, Node.js 22.18 or later
            and Rust 1.88 or later.
          </p>
          <CodeBlock
            label="Terminal"
            collapsible={false}
            source={`bun install
bun run install:cli`}
          />
          <p>
            Make sure <code>~/.local/bin</code> is on your <code>PATH</code>.
          </p>
        </Step>
        <Step title="Build the components you use">
          {tailwind ? (
            <p>
              Point Forma at your Tailwind stylesheet. It reads the <code>@source</code> paths for
              your templates. Keep running your usual Tailwind build for utilities.
            </p>
          ) : (
            <p>
              Point Forma at your templates. Keep the quotes around the pattern and change{' '}
              <code>.html</code> to <code>.php</code> if needed.
            </p>
          )}
          <CodeBlock label="Terminal" collapsible={false} source={command} />
          {tailwind && (
            <>
              <p>For example, these paths are relative to the stylesheet.</p>
              <CodeBlock
                label="sources/styles.css"
                collapsible={false}
                source={`@import 'tailwindcss' source(none);
@source '../templates/**/*.php';`}
              />
            </>
          )}
          <p>
            Add <code>--watch</code> to rebuild on edits. Each build selects styles and behavior
            together, so a button needs no JavaScript and a dialog gets its own behavior.
          </p>
        </Step>
        <Step title="Link the files">
          <p>
            Put these lines in the page head
            {tailwind ? ', before your compiled Tailwind stylesheet' : ''}. Skip the script for
            static components. Deploy <code>forma-assets/</code> beside the CSS.
          </p>
          <CodeBlock label="Page head" collapsible={false} source={nativeHead} />
        </Step>
        <Step title="Try a dialog">
          <p>
            Paste this into a template and rebuild if the watcher is off. The script starts
            automatically.
          </p>
          <CodeBlock
            label={tailwind ? 'templates/article.php' : 'templates/article.html'}
            collapsible={false}
            source={tailwind ? tailwindDialog : firstDialog}
          />
        </Step>
      </ol>
      {tailwind ? (
        <Result>
          <Dialog
            title="Article review"
            trigger="Review article"
            triggerProps={{ className: 'rounded-full' }}
            dismissButton={false}
          >
            <p>Check the byline and photo credit before publishing.</p>
            <DialogClose>Done</DialogClose>
          </Dialog>
        </Result>
      ) : (
        <Result framed>
          <NativePreview title="Result" source={firstDialog} dark={dark} />
        </Result>
      )}
      <div>
        <div className="install-notes">
          <h2>Automate the build</h2>
          <p>
            With Bun, use <code>bun run dev</code> to watch and <code>bun run build</code> to build
            once. If you already have scripts, add the commands to those and keep your existing
            build steps.
          </p>
          <CodeBlock
            label="package.json"
            collapsible={false}
            source={JSON.stringify(
              { scripts: { dev: command + ' --watch', build: command } },
              null,
              2,
            )}
          />
          <p>
            For separate bundles, run the command once per input with a different output folder each
            time.
          </p>
          <p>
            Use complete <code>data-fui</code> names in templates. If a CMS chooses a name at
            runtime, add it to the command with <code>--include dialog,toast</code>.
          </p>
        </div>
        {tailwind ? <TailwindIntegration /> : <StandaloneHtml />}
      </div>
    </>
  );
}

function TailwindIntegration() {
  return (
    <div className="install-notes">
      <h2>Optional Tailwind integration</h2>
      <p>
        The CLI works with standard Tailwind utilities. For catalog classes like{' '}
        <code>text-fui-muted</code>, install the packages below and add{' '}
        <code>@import '@forma-ui/tailwind/tokens.css';</code> after the Tailwind import.
      </p>
      <h3>Install the packages</h3>
      <Downloads names={['core', 'tailwind', 'react']} />
      <p>Use Tailwind CSS 4.3.5 or later in the 4.x series.</p>
      <BuildArchives />
      <p>
        Put the core and Tailwind archives from the download or <code>dist/release</code> next to
        your project’s <code>package.json</code>. Keep them there for future installs.
      </p>
      <CodeBlock label="Terminal" collapsible={false} source={installArchives('tailwind')} />
      <p>
        For React 19, copy the React archive too and add <code>./forma-ui-react-{version}.tgz</code>{' '}
        to the <code>bun add</code> line.
      </p>
      <h3>Build with the Tailwind CLI alone</h3>
      <p>
        To bundle Forma CSS into your existing stylesheet in place of the native build, use the
        automatic import. It includes the theme utilities. Remove the separate Forma links. With
        Vite or another bundler, use the <a href="/guides/installation/#reset">full import</a>,
        which lets the bundler bring the fonts and icons.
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
        With this import, watch mode includes every component. A regular build keeps the styles your
        templates use. For dynamic names, add <code>@source inline("fui-dialog fui-toast");</code>
      </p>
      <p>
        In this setup, import the behavior you need in your own JavaScript entry. React components
        attach their own behavior.
      </p>
      <CodeBlock
        label="src/site.js"
        collapsible={false}
        source={`import { enhanceWith, dialogBehaviors } from '@forma-ui/core/behaviors';

enhanceWith(dialogBehaviors);`}
      />
    </div>
  );
}

function StandaloneHtml() {
  return (
    <div className="install-notes">
      <h2>Standalone HTML without a build step</h2>
      <p>
        To use the full library in place of the CLI output, unzip the standalone archive into your
        public directory. Keep the <code>forma</code> folder together.
      </p>
      <Downloads names={['standalone']} />
      <p>To build the archive contents yourself, run this in the Forma UI folder.</p>
      <CodeBlock
        label="Terminal"
        collapsible={false}
        source={`bun install
bun run build:forma
cp -R dist/forma ../my-site/public/`}
      />
      <h3>Link the full stylesheet</h3>
      <p>The body rule applies the theme to the rest of the page.</p>
      <CodeBlock
        label="index.html"
        collapsible={false}
        source={`<link rel="stylesheet" href="/forma/styles/index.css">
<style>
${bodyRule.replace(/^/gm, '  ')}
</style>`}
      />
      <h3>Enable interactive components</h3>
      <p>
        Use the same dialog markup as above. Call <code>enhance()</code> once and serve the page
        over HTTP so the browser can load modules.
      </p>
      <CodeBlock
        label="index.html"
        collapsible={false}
        source={`<script type="module">
  import { enhance } from '/forma/src/index.js';
  enhance();
</script>`}
      />
    </div>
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
            content: <NativeSteps />,
          },
          {
            value: 'tailwind',
            label: 'Tailwind',
            content: <NativeSteps tailwind />,
          },
          {
            value: 'react',
            label: 'React',
            content: (
              <>
                <ol role="list" className="steps">
                  <Step title="Get the packages">
                    <Downloads names={['core', 'react']} />
                    <BuildArchives />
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
                    <p>
                      With Tailwind, add the Tailwind archive to the command above and leave the
                      Forma import out of <code>main.tsx</code>. Tailwind’s reset would come after
                      it and undo parts of the components. Put these lines at the top of{' '}
                      <code>site.css</code> instead.
                    </p>
                    <CodeBlock label="site.css" collapsible={false} source={fullImport} />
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
        <NoteTitle id="agents" />
        <p>
          Find a working example without leaving your project. The native CLI includes the reference
          for its release. Search and lookup work offline.
        </p>
        <CodeBlock
          label="Terminal"
          collapsible={false}
          source={`fui search "confirm delete"
fui docs alert-dialog --format ${language}
fui check -i ${language === 'tailwind' ? './sources/styles.css' : language === 'react' ? './src' : '"./templates/**/*.html"'} --json`}
        />
        <p>
          Use the same input as your build. The check reports problems and lists the behaviors the
          build would include. It writes no files. For React props, use your TypeScript checks too.
        </p>
        <p>
          To share these steps with a coding agent, run <code>fui skill install</code> in your
          project. Add <code>--claude</code> for Claude Code. You can also read the{' '}
          <a href="/skills/forma-ui/SKILL.md">skill</a> and the{' '}
          <a href="/llms.txt">Markdown index</a> without installing anything.
        </p>
        {hasArchives && (
          <ButtonLink
            href={`/release/forma-ui-docs-${version}.zip`}
            download
            variant="secondary"
            size="sm"
          >
            Download offline docs
          </ButtonLink>
        )}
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
        <p>
          When combining stylesheets, put the reset before Forma and utilities after it. This line
          sets that order, so it has to come before every other stylesheet of the page.
        </p>
        <CodeBlock label="site.css" collapsible={false} source={tailwindLine} />
        <p>
          With a bundler that handles CSS assets, you can include every component by using the full
          CSS import below in place of the{' '}
          <a href="/guides/installation/#tailwind">automatic import</a>.
        </p>
        <CodeBlock label="src/site.css" collapsible={false} source={fullImport} />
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
          In the Next.js App Router, import the stylesheet in <code>app/layout.tsx</code>. Forma
          marks its interactive components with <code>'use client'</code>. When a Server Component
          directly imports a copied example that uses state, event handlers or browser APIs, put{' '}
          <code>'use client'</code> before the example’s imports. Our checks cover server rendering
          and hydration. They do not run Next.js.
        </p>
        <p>
          The native CLI preserves <code>:dir(rtl)</code>. If you process the CSS again, target the
          browsers listed above so that <code>dir="rtl"</code> still works independently of the page
          language.
        </p>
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
