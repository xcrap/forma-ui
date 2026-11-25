import { useEffect, useState } from 'react';
import { ArrowRight, ArrowUpRight, Check, FileCode2, Layers2 } from 'lucide-react';
import { Badge, Button, Field, Input, Tabs } from '@forma-ui/react';
import { readTheme, saveTheme, themeCss, watchTheme } from '@forma-ui/core/theme';
import { ThemeControls } from './ThemeControls';
import { CodeBlock } from './CodeBlock';

const tokens = [
  ['Success', '--ui-success'],
  ['Warning', '--ui-warning'],
  ['Info', '--ui-info'],
  ['Accent', '--ui-accent'],
  ['Accent surface', '--ui-accent-soft'],
  ['Text', '--ui-text'],
  ['Muted text', '--ui-muted'],
  ['Background', '--ui-bg'],
  ['Surface', '--ui-surface'],
  ['Border', '--ui-border'],
  ['Control outline', '--ui-control-border'],
  ['Control edge', '--ui-control-edge'],
  ['Field', '--ui-field'],
  ['Focus ring', '--ui-focus'],
  ['Danger', '--ui-danger'],
];
export function Tokens() {
  const [theme, setTheme] = useState(readTheme);
  const [title, setTitle] = useState('Field notes');
  const [saved, setSaved] = useState(false);
  useEffect(() => watchTheme(setTheme), []);
  return (
    <article className="guide foundation-guide">
      <div className="page-intro">
        <h1>Design tokens</h1>
        <p>
          Adjust the global accent, corner radius, padding scale and control height. Your changes
          apply to the catalog and the HTML example.
        </p>
      </div>
      <div className="token-workbench">
        <div className="token-controls">
          <ThemeControls theme={theme} update={(patch) => saveTheme({ ...theme, ...patch })} />
        </div>
        <div className="token-preview">
          <form
            className="sample-sheet"
            onSubmit={(event) => {
              event.preventDefault();
              setSaved(true);
            }}
          >
            <div className="token-preview-heading">
              <h2>Article settings</h2>
              <Badge>Draft</Badge>
            </div>
            <Field>
              <label htmlFor="token-title">Article title</label>
              <Input
                id="token-title"
                value={title}
                required
                onChange={(event) => {
                  setTitle(event.currentTarget.value);
                  setSaved(false);
                }}
              />
            </Field>
            <Button type="submit">
              {saved ? (
                <>
                  <Check aria-hidden="true" /> Saved
                </>
              ) : (
                'Save changes'
              )}
            </Button>
          </form>
        </div>
      </div>
      <h2>Theme CSS</h2>
      <p>
        Copy these values into a stylesheet loaded after the Forma styles. The code updates as you
        change the controls.
      </p>
      <CodeBlock label="theme.css" source={themeCss(theme)} />
      <h2>Layout and motion</h2>
      <div className="foundation-table" data-ui="table-scroll">
        <table data-ui="table">
          <thead>
            <tr>
              <th scope="col">Token</th>
              <th scope="col">Default</th>
              <th scope="col">Used by</th>
            </tr>
          </thead>
          <tbody>
            {[
              ['--ui-radius', '0.5rem', 'Buttons, panels, menus and input corners'],
              ['--ui-space-unit', '0.25rem', 'Padding, gaps and the eight-step spacing scale'],
              ['--ui-control-height', '2.5rem', 'Form controls and button sizes'],
              ['--ui-motion-duration', '180ms', 'Interactive state transitions'],
              ['--ui-chevron-size', '1em', 'Disclosure indicator size'],
              ['--ui-chevron-gap', '0.5em', 'Space between a disclosure label and indicator'],
              [
                '--ui-ease',
                'cubic-bezier(.22,.75,.25,1)',
                'Tab indicators, state changes and feedback motion',
              ],
              [
                '--ui-ease-spring',
                'cubic-bezier(.3,1.36,.5,1)',
                'Parts that travel, such as a switch thumb or a radio dot',
              ],
              ['--ui-font', 'DM Sans Variable', 'Component typography'],
            ].map(([token, value, usage]) => (
              <tr key={token}>
                <th scope="row">
                  <code>{token}</code>
                </th>
                <td>{value}</td>
                <td>{usage}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <h2>Color palette</h2>
      <div className="token-grid">
        {tokens.map(([label, token]) => (
          <div className="token" key={token}>
            <i style={{ background: 'var(' + token + ')' }} />
            <strong>{label}</strong>
            <code>{token}</code>
          </div>
        ))}
      </div>
    </article>
  );
}

export function Install() {
  return (
    <article className="guide foundation-guide">
      <div className="page-intro">
        <h1>Installation</h1>
        <p>
          Add the stylesheet and the JavaScript module to an HTML page, or use the same controls
          through the React package.
        </p>
      </div>
      <Tabs
        className="install-methods"
        label="Installation method"
        items={[
          {
            value: 'html',
            label: (
              <>
                <FileCode2 aria-hidden="true" /> HTML + JavaScript
              </>
            ),
            content: (
              <>
                <h2>Use Forma in HTML</h2>
                <p>
                  Copy <code>packages/core</code> into your site’s public directory as{' '}
                  <code>forma</code> and serve the page over HTTP. The shared stylesheet styles
                  buttons, inputs and switches directly.
                </p>
                <CodeBlock
                  label="index.html"
                  source={`<link rel="stylesheet" href="/forma/styles/index.css">

<button data-ui="button" type="button" data-dialog-open="review">
  Review article
</button>
<dialog data-ui="dialog" id="review" aria-labelledby="review-heading">
  <h2 id="review-heading">Article review</h2>
  <p>Check the byline and photo credit before publishing.</p>
  <button type="button" data-ui="button" data-dialog-close>Done</button>
</dialog>

<script type="module">
  import { enhance } from '/forma/src/index.js';
  enhance();
</script>`}
                />
                <a className="back-link" href="/examples/html/">
                  Open the plain HTML demo <ArrowUpRight />
                </a>
              </>
            ),
          },
          {
            value: 'react',
            label: (
              <>
                <Layers2 aria-hidden="true" /> React
              </>
            ),
            content: (
              <>
                <h2>Add React to an existing app</h2>
                <p>
                  In this workspace, build the library with <code>npm run build:library</code>. To
                  use it in another project, pack and install both packages locally.
                </p>
                <CodeBlock
                  label="Terminal"
                  source={`# From the Forma UI workspace
npm install
npm run build:library
npm pack --workspace @forma-ui/core
npm pack --workspace @forma-ui/react

# From your React 19 app, supply the paths to both tarballs
npm install /path/to/forma-ui-core-0.1.0.tgz /path/to/forma-ui-react-0.1.0.tgz`}
                />
                <CodeBlock
                  label="Preferences.tsx"
                  source={`import '@forma-ui/core/styles.css';
import { Switch } from '@forma-ui/react';

export function Preferences() {
  return <label><Switch defaultChecked /> Email notifications</label>;
}`}
                />
              </>
            ),
          },
        ]}
      />
      <a className="guide-next" href="#/tokens">
        <span>
          <small>Foundations</small>
          <strong>Design tokens</strong>
        </span>
        <ArrowRight aria-hidden="true" />
      </a>
    </article>
  );
}
