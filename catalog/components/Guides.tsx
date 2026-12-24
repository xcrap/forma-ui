import { useLayoutEffect, type ReactNode } from 'react';
import { ArrowRight } from 'lucide-react';
import { Button, Dialog, SettingsRow, Switch, Tabs } from '@forma-ui/react';
import { CodeBlock } from './CodeBlock';
import { saveLanguage, useLanguage, type Language } from './language';
import '../styles/documentation.css';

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
  @layer reset, ui.tokens, ui.components;
  @layer reset {
    * { margin: 0; padding: 0; }
  }
</style>
<link rel="stylesheet" href="/forma/styles/index.css">`;

const partNote = `/* Every component in the panel is tighter. */
.side-panel {
  --ui-space-unit: 0.1875rem;
}
/* Its cards are rounder. */
.side-panel [data-ui='card'] {
  --ui-radius-lg: 1.25rem;
}`;

const systemNote = `:root,
[data-theme='light'],
[data-theme='system'] {
  --ui-accent: #17674d;
  --ui-on-accent: #fff;
}
[data-theme='dark'] {
  --ui-accent: #8bcfad;
  --ui-on-accent: #123524;
}
@media (prefers-color-scheme: dark) {
  [data-theme='system'] {
    --ui-accent: #8bcfad;
    --ui-on-accent: #123524;
  }
}`;

/** #/installation?section=react opens on React, whatever was chosen before. */
function languageFromHash(): Language | undefined {
  const section = new URLSearchParams(location.hash.split('?')[1]).get('section');
  return section === 'html' || section === 'react' ? section : undefined;
}

export function Install() {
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
        <h1>Installation</h1>
        <p>
          Forma UI is one stylesheet and one JavaScript module. Use them in any HTML page, or
          through the React package.
        </p>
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
                <ol className="steps">
                  <Step title="Add the files">
                    <p>
                      Run this in the Forma UI folder, with the path to your own site. It copies the
                      core package into the public folder. There is nothing to build.
                    </p>
                    <CodeBlock
                      label="Terminal"
                      collapsible={false}
                      source={`mkdir -p ../my-site/public/forma
cp -R packages/core/styles packages/core/src packages/core/admin ../my-site/public/forma/`}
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
                <ol className="steps">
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
        <h3>Dark mode</h3>
        <p>
          Set <code>data-theme</code> to <code>dark</code>, <code>light</code> or{' '}
          <code>system</code> on the <code>html</code> element, or on any part of the page. System
          follows the reader’s device, and changes with it.
        </p>
        <p>
          System has to know your own colors as well. Name it in your light block, and repeat your
          dark block for it in a media query. <a href="#/tokens?section=theme">The token guide</a>{' '}
          writes all three for you.
        </p>
        <CodeBlock label="theme.css" collapsible={false} source={systemNote} />
        <h3>A theme for part of a page</h3>
        <p>
          Set <code>--ui-radius</code>, <code>--ui-space-unit</code>, a color or a font on any
          element, and the components inside follow. The steps in between, such as{' '}
          <code>--ui-space-4</code> or <code>--ui-radius-lg</code>, are worked out again on every
          component, so set those on the component itself. If your own CSS inside that element reads
          them too, add an empty <code>data-theme</code> to it: the steps follow and the colors
          stay.
        </p>
        <CodeBlock label="theme.css" collapsible={false} source={partNote} />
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
        <a href="#/tokens">
          <span>
            <strong>Design tokens</strong>
            <small>Set your color, radius and spacing</small>
          </span>
          <ArrowRight aria-hidden="true" />
        </a>
        <a href="#/showcase">
          <span>
            <strong>Showcase</strong>
            <small>Four finished pages in plain HTML</small>
          </span>
          <ArrowRight aria-hidden="true" />
        </a>
      </nav>
    </article>
  );
}
