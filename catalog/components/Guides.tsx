import { Title } from '../intros';
import { use, useEffect, useLayoutEffect, type ReactNode } from 'react';
import { ArrowRight } from 'lucide-react';
import { SettingsRow, Switch, Tabs } from '@forma-ui/react';
import { guideSections } from '../guide-sections';
import { isReturning } from '../place';
import { parametersIn } from '../playground/address';
import { routeIn } from '../pages';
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
const buildTarget = `export default defineConfig({
  build: { cssTarget: ['chrome123', 'edge123', 'firefox125', 'safari17.5'] },
});`;

const sectionInHash = () => parametersIn(location.hash).get('section');
/** #/installation?section=react opens on React, whatever was chosen before. */
function languageFromHash(): Language | undefined {
  const section = sectionInHash();
  return section === 'html' || section === 'react' ? section : undefined;
}

/** The heading of a note. #/installation?section=reset leads to it. */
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
      const asked = sectionInHash();
      if (asked && asked in guideSections.installation && !isReturning())
        document.getElementById('doc-' + asked)?.scrollIntoView({ behavior: 'instant' });
    };
    const frame = requestAnimationFrame(follow);
    window.addEventListener('hashchange', follow);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('hashchange', follow);
    };
  }, []);
  useLayoutEffect(() => {
    const follow = () => {
      const linked = languageFromHash();
      if (linked) saveLanguage(linked);
    };
    follow();
    window.addEventListener('hashchange', follow);
    return () => window.removeEventListener('hashchange', follow);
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
          if (routeIn(location.hash) === 'installation')
            history.replaceState(history.state, '', '#/installation?section=' + value);
        }}
        items={[
          {
            value: 'html',
            label: 'HTML',
            content: (
              <>
                <ol role="list" className="steps">
                  <Step title="Add the files">
                    <p>
                      Run this in the Forma UI folder, with the path to your own site. It makes the
                      script and the stylesheet, and copies them with the fonts and icons.
                    </p>
                    <CodeBlock
                      label="Terminal"
                      collapsible={false}
                      source={`npm install
npm run build:forma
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
              </>
            ),
          },
          {
            value: 'react',
            label: 'React',
            content: (
              <>
                <ol role="list" className="steps">
                  <Step title="Pack the library">
                    <p>The packages are not on npm yet. Build them once from this workspace.</p>
                    <CodeBlock
                      label="Terminal"
                      collapsible={false}
                      source={`npm install
npm run build:library
npm pack --workspace @forma-ui/core
npm pack --workspace @forma-ui/react`}
                    />
                  </Step>
                  <Step title="Install both packages">
                    <p>Run this in your React 19 app, with the paths to the two files.</p>
                    <CodeBlock
                      label="Terminal"
                      collapsible={false}
                      source={`npm install ./forma-ui-core-0.1.0.tgz ./forma-ui-react-0.1.0.tgz`}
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
        <p>
          Tailwind 4 has layers of its own. With this line above both stylesheets its reset leaves
          Forma alone, and its classes still change a component.
        </p>
        <CodeBlock label="site.css" collapsible={false} source={tailwindLine} />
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
          then <code>dir="rtl"</code> alone does nothing. In Vite, name the browsers.
        </p>
        <CodeBlock label="vite.config.js" collapsible={false} source={buildTarget} />
        <NoteTitle id="files" />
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
        <a href="#/theming">
          <span>
            <strong>Theming</strong>
            <small>Choose a look, your color and dark mode</small>
          </span>
          <ArrowRight aria-hidden="true" />
        </a>
        <a href="#/control">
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
