import { Title } from '../intros';
import { useLayoutEffect, type ReactNode } from 'react';
import { ArrowRight } from 'lucide-react';
import { Button, Dialog, SettingsRow, Switch, Tabs } from '@forma-ui/react';
import { CodeBlock } from './CodeBlock';
import { Dark } from './GuidePage';
import { Accessibility } from './GuidesAccess';
import { Control } from './GuidesControl';
import { Validation } from './GuidesForms';
import { ServerHtml } from './GuidesServer';
import { Theming } from './GuidesTheming';
import { saveLanguage, useLanguage, type Language } from './language';

function Step({ title, children }: { title: string; children: ReactNode }) {
  return (
    <li>
      <h2>{title}</h2>
      {children}
    </li>
  );
}

function Result({ children }: { children: ReactNode }) {
  return (
    <div className="install-result">
      <h2>Result</h2>
      <div>{children}</div>
    </div>
  );
}

const layerNote = `<style>
  @layer reset, fui.tokens, fui.looks, fui.components;
  @layer reset {
    * { margin: 0; padding: 0; }
  }
</style>
<link rel="stylesheet" href="/forma/styles/index.css">`;

/** #/installation?section=react opens on React, whatever was chosen before. */
function languageFromHash(): Language | undefined {
  const section = new URLSearchParams(location.hash.split('?')[1]).get('section');
  return section === 'html' || section === 'react' ? section : undefined;
}

const guides = {
  installation: Install,
  theming: Theming,
  control: Control,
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
                      Run this in the Forma UI folder, with the path to your own site. It makes one
                      script and one stylesheet, and copies them with the fonts and icons.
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
                    </p>
                    <CodeBlock
                      label="index.html"
                      collapsible={false}
                      source={`<link rel="stylesheet" href="/forma/styles/index.css">`}
                    />
                  </Step>
                  <Step title="Add markup">
                    <p>
                      Components are native elements with a <code>data-ui</code> attribute.
                    </p>
                    <CodeBlock
                      label="index.html"
                      collapsible={false}
                      source={`<button type="button" data-ui="button" data-dialog-open="review">
  Review article
</button>

<dialog data-ui="dialog" id="review" aria-labelledby="review-title">
  <h2 id="review-title">Article review</h2>
  <p>Check the byline and photo credit before publishing.</p>
  <button type="button" data-ui="button" data-dialog-close>Done</button>
</dialog>`}
                    />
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
                <Result>
                  <Dialog title="Article review" trigger="Review article">
                    <p>Check the byline and photo credit before publishing.</p>
                    <Button data-dialog-close="">Done</Button>
                  </Dialog>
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
                    <p>Once, where your app starts.</p>
                    <CodeBlock
                      label="main.tsx"
                      collapsible={false}
                      source={`import '@forma-ui/core/styles.css';`}
                    />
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
        <h3>The rest of the page</h3>
        <p>
          Forma styles only what has a <code>data-ui</code> attribute. Put{' '}
          <code>data-ui="page"</code> on the <code>html</code> element to give your theme to what
          the browser draws by itself as well: selected text, scrollbars, the caret, list markers,
          focus rings and native controls.
        </p>
        <CodeBlock
          label="index.html"
          collapsible={false}
          source={`<html lang="en" data-ui="page" data-theme="system">`}
        />
        <h3>If your site has a CSS reset</h3>
        <p>
          Forma’s styles are in cascade layers. CSS outside a layer overrides them, so put your
          reset in an earlier layer.
        </p>
        <CodeBlock label="index.html" collapsible={false} source={layerNote} />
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
