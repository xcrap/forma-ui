import { useEffect, useState, type CSSProperties, type ReactNode } from 'react';
import { ArrowRight, ArrowUpRight, Play, RotateCcw } from 'lucide-react';
import {
  Badge,
  Button,
  Chart,
  Dialog,
  Field,
  Input,
  Select,
  Switch,
  Table,
  Tabs,
  Textarea,
} from '@forma-ui/react';
import {
  accents,
  defaultTheme,
  readTheme,
  saveTheme,
  themeCss,
  watchTheme,
  type ThemeSettings,
} from '@forma-ui/core/theme';
import stylesheet from '../../packages/core/styles/tokens.css?raw';
import { ThemeControls } from './ThemeControls';
import { CodeBlock } from './CodeBlock';

/** Values come from the stylesheet itself, so this page cannot fall behind it. */
function declarations(selector: string) {
  const css = stylesheet.replace(/\/\*[\s\S]*?\*\//g, '');
  const start = css.indexOf('{', css.indexOf(selector)) + 1;
  const block = css.slice(start, css.indexOf('}', start));
  return Object.fromEntries(
    Array.from(block.matchAll(/--ui-([\w-]+):\s*([^;]+);/g), ([, name, value]) => [
      name,
      value.replace(/\s+/g, ' ').trim(),
    ]),
  );
}
const base = declarations(':root {');
const derived = declarations(':where(:root, [data-theme], [data-ui]) {');
/** Both modes share one block, where each value reads var(--_light, …) var(--_dark, …). */
const modes = Object.entries(declarations("[data-theme='system'] {\n    --ui-")).map(
  ([name, value]) => {
    const pair = value.match(/^var\(\s*--_light, (.+?)\s*\)\s*var\(\s*--_dark, (.+?)\s*\)$/);
    return [name, pair?.[1] ?? value, pair?.[2] ?? value];
  },
);
const light = Object.fromEntries(modes.map(([name, value]) => [name, value]));
const dark = Object.fromEntries(modes.map(([name, , value]) => [name, value]));

const variable = (name: string) => '--ui-' + name;
const reference = (name: string) => 'var(--ui-' + name + ')';

const colors: [group: string, text: string, tokens: [label: string, name: string][]][] = [
  [
    'Surfaces',
    'From the page up to floating layers. Inset is for wells, raised for moving parts.',
    [
      ['Page', 'bg'],
      ['Surface', 'surface'],
      ['Field', 'field'],
      ['Raised', 'raised'],
      ['Overlay', 'overlay'],
      ['Inset', 'inset'],
      ['Subtle', 'subtle'],
    ],
  ],
  [
    'Text',
    'All three pass AA on every surface except raised, which holds no text.',
    [
      ['Text', 'text'],
      ['Muted', 'muted'],
      ['Faint', 'faint'],
    ],
  ],
  [
    'Lines',
    'From hairlines to outlines that must reach 3:1.',
    [
      ['Border', 'border'],
      ['Control border', 'control-border'],
      ['Control edge', 'control-edge'],
      ['Control strong', 'control-strong'],
    ],
  ],
  [
    'Accent',
    'Follows the theme. Set these four to use your brand color.',
    [
      ['Accent', 'accent'],
      ['On accent', 'on-accent'],
      ['Accent soft', 'accent-soft'],
      ['Focus', 'focus'],
    ],
  ],
  [
    'Status',
    'Each tone has an ink, a soft fill, a line around it and a solid fill.',
    ['success', 'warning', 'danger', 'info'].flatMap((tone): [string, string][] => {
      const label = tone[0].toUpperCase() + tone.slice(1);
      return [
        [label, tone],
        [label + ' soft', tone + '-soft'],
        [label + ' line', tone + '-line'],
        [label + ' solid', tone + '-solid'],
      ];
    }),
  ],
  [
    'Charts',
    'Up to four series, in this order. Each clears 3:1 on the surface, and they carry no status.',
    [1, 2, 3, 4].map((series) => ['Series ' + series, 'chart-series-' + series]),
  ],
];

const sections = [
  ['theme', 'Theme'],
  ['color', 'Color'],
  ['type', 'Type'],
  ['shape', 'Space and shape'],
  ['elevation', 'Elevation'],
  ['motion', 'Motion'],
  ['css', 'Theme CSS'],
  ['reference', 'Reference'],
] as const;
type SectionId = (typeof sections)[number][0];

function reveal(id: string) {
  document.getElementById('tokens-' + id)?.scrollIntoView();
}

function Section({ id, text, children }: { id: SectionId; text: ReactNode; children: ReactNode }) {
  return (
    <section className="tokens-section" id={'tokens-' + id} aria-labelledby={id + '-title'}>
      <header>
        <h2 id={id + '-title'}>{sections.find(([key]) => key === id)![1]}</h2>
        <p>{text}</p>
      </header>
      {children}
    </section>
  );
}

function Group({ name, text, children }: { name: string; text: string; children: ReactNode }) {
  return (
    <div className="token-row">
      <div>
        <h3>{name}</h3>
        <p>{text}</p>
      </div>
      {children}
    </div>
  );
}

export function Tokens() {
  const [theme, setTheme] = useState(readTheme);
  useEffect(() => watchTheme(setTheme), []);
  useEffect(() => {
    const section = new URLSearchParams(window.location.hash.split('?')[1]).get('section');
    if (section) reveal(section);
  }, []);
  return (
    <article className="tokens">
      <div className="page-intro">
        <h1>Design tokens</h1>
        <p>
          Every color, size, shadow and duration in the library is a CSS variable. Change a few and
          the rest follow.
        </p>
      </div>
      <nav className="tokens-nav" aria-label="On this page">
        {sections.map(([id, name]) => (
          <a key={id} href={'#/tokens?section=' + id} onClick={() => reveal(id)}>
            {name}
          </a>
        ))}
      </nav>
      <Workbench theme={theme} />
      <Section id="color" text="Light and dark values, side by side.">
        {colors.map(([name, text, tokens]) => (
          <Group key={name} name={name} text={text}>
            <ul className="swatches">
              {tokens.map(([label, token]) => (
                <Swatch key={token} label={label} token={token} theme={theme} />
              ))}
            </ul>
          </Group>
        ))}
      </Section>
      <TypeScale />
      <Shape theme={theme} />
      <Elevation />
      <Motion />
      <Section id="css" text="The theme you set above. Load it after the Forma stylesheet.">
        <CodeBlock label="theme.css" source={themeCss(theme)} collapsible={false} />
      </Section>
      <Reference />
    </article>
  );
}

function Workbench({ theme }: { theme: ThemeSettings }) {
  const update = (patch: Partial<ThemeSettings>) => saveTheme({ ...theme, ...patch });
  return (
    <Section
      id="theme"
      text="Four settings drive the whole library. They apply to this site and the showcase."
    >
      <div className="workbench">
        <div className="workbench-controls">
          <ThemeControls theme={theme} update={update} />
          <Button variant="secondary" size="sm" onClick={() => update(defaultTheme)}>
            <RotateCcw aria-hidden="true" /> Reset theme
          </Button>
        </div>
        <div className="workbench-stage">
          <div className="workbench-card">
            <Chart
              title="Stories published"
              labelHeading="Month"
              valueHeading="Stories"
              data={[
                { label: 'Jul', value: 11 },
                { label: 'Aug', value: 7 },
                { label: 'Sep', value: 14 },
                { label: 'Oct', value: 12 },
                { label: 'Nov', value: 18 },
              ]}
            />
          </div>
          <form className="workbench-card" onSubmit={(event) => event.preventDefault()}>
            <div className="workbench-heading">
              <h3>Article</h3>
              <Badge variant="warning" data-dot="">
                In review
              </Badge>
            </div>
            <Field>
              <label htmlFor="workbench-title">Title</label>
              <Input id="workbench-title" defaultValue="Field notes from Pico" />
            </Field>
            <Field>
              <label htmlFor="workbench-section">Section</label>
              <Select id="workbench-section">
                <option>Field notes</option>
                <option>Dispatches</option>
                <option>Culture</option>
              </Select>
            </Field>
            <Field>
              <label htmlFor="workbench-summary">Synopsis</label>
              <Textarea
                id="workbench-summary"
                rows={3}
                defaultValue="A morning with the growers who tend the vineyards."
              />
            </Field>
            <div className="workbench-actions">
              <Button type="submit">Publish</Button>
              <Button variant="secondary">Save draft</Button>
            </div>
          </form>
          <div className="workbench-card">
            <h3>Notifications</h3>
            {['Review requests', 'Mentions', 'Weekly summary'].map((name, index) => (
              <label key={name}>
                {name} <Switch defaultChecked={index < 2} />
              </label>
            ))}
          </div>
        </div>
      </div>
    </Section>
  );
}

const accentOrder = ['accent', 'on-accent', 'accent-soft', 'focus'];

function Swatch({ label, token, theme }: { label: string; token: string; theme: ThemeSettings }) {
  const index = accentOrder.indexOf(token);
  const palette = accents[theme.accent];
  const values =
    index < 0 ? [light[token], dark[token]] : [palette.light[index], palette.dark[index]];
  return (
    <li>
      <span className="swatch" aria-hidden="true">
        {values.map((value, side) => (
          <i key={side} style={{ background: value }} />
        ))}
      </span>
      <strong>{label}</strong>
      <code>{variable(token)}</code>
      <span className="swatch-values">
        {values.map((value, side) => (
          <span key={side}>
            <span className="visually-hidden">{side ? 'Dark' : 'Light'} </span>
            {value}
          </span>
        ))}
      </span>
    </li>
  );
}

/** "0.875rem" reads as 14 px; a clamp reads as the range between its ends. */
function pixels(value: string) {
  const sizes = Array.from(value.matchAll(/([\d.]+)rem(?!\s*\+)/g), ([, rem]) => Number(rem) * 16);
  return (sizes.length > 1 ? sizes[0] + ' to ' + sizes.at(-1) : sizes[0]) + ' px';
}

const typeSteps = [
  ['3xl', 'Page titles on wide screens', 'semibold', 'tight'],
  ['2xl', 'Page titles', 'semibold', 'tight'],
  ['xl', 'Figures and dialog titles', 'semibold', 'tight'],
  ['lg', 'Section headings', 'semibold', 'tight'],
  ['md', 'Card titles and long text', 'semibold', 'snug'],
  ['base', 'Controls and body text', 'regular', 'snug'],
  ['sm', 'Small controls and hints', 'regular', 'snug'],
  ['xs', 'Badges, captions and metadata', 'medium', 'snug'],
  ['2xs', 'Counters and avatars', 'medium', 'snug'],
];

function TypeScale() {
  return (
    <Section id="type" text="Nine sizes, three working weights and one family per job.">
      <Group name="Scale" text="The two largest steps grow with the window.">
        <ul className="type-scale">
          {typeSteps.map(([step, usage, weight, leading]) => (
            <li key={step}>
              <span
                className="type-sample"
                style={{
                  fontSize: reference('type-' + step),
                  fontWeight: reference('weight-' + weight),
                  lineHeight: reference('leading-' + leading),
                  letterSpacing: base['tracking-' + step] && reference('tracking-' + step),
                }}
              >
                {usage}
              </span>
              <code>{variable('type-' + step)}</code>
              <span>{pixels(base['type-' + step])}</span>
            </li>
          ))}
        </ul>
      </Group>
      <Group name="Weights" text="Body, controls and titles. Bold is for emphasis in long text.">
        <ul className="specimens">
          {['regular', 'medium', 'semibold', 'bold'].map((weight) => (
            <li key={weight}>
              <span style={{ fontWeight: reference('weight-' + weight) }}>Ag</span>
              <strong>{base['weight-' + weight]}</strong>
              <code>{variable('weight-' + weight)}</code>
            </li>
          ))}
        </ul>
      </Group>
      <Group name="Families" text="Numbers in columns use a face whose digits share one width.">
        <ul className="specimens" data-wide="">
          {[
            ['font', 'Interface', 'Island Journal'],
            ['font-mono', 'Code', 'enhance(root)'],
            ['font-numeric', 'Columns of numbers', '1,204.70'],
          ].map(([token, name, sample]) => (
            <li key={token}>
              <span
                style={{
                  fontFamily: reference(token),
                  fontVariantNumeric: token === 'font-numeric' ? 'tabular-nums' : undefined,
                }}
              >
                {sample}
              </span>
              <strong>{name}</strong>
              <code>{variable(token)}</code>
            </li>
          ))}
        </ul>
      </Group>
    </Section>
  );
}

const spaces: [string, number][] = [
  ['half', 0.5],
  ['1', 1],
  ['1-5', 1.5],
  ['2', 2],
  ['3', 3],
  ['4', 4],
  ['5', 5],
  ['6', 6],
  ['7', 7],
  ['8', 8],
];

function Shape({ theme: { radius, spacing, height } }: { theme: ThemeSettings }) {
  const px = (value: number) => Math.round(value * 10) / 10 + ' px';
  return (
    <Section
      id="shape"
      text="One unit, one radius and one height. Every other step derives from them."
    >
      <Group name="Spacing" text="Multiples of --ui-space-unit.">
        <ul className="space-scale">
          {spaces.map(([step, factor]) => (
            <li key={step}>
              <code>{variable('space-' + step)}</code>
              <span>{px(spacing * factor)}</span>
              <i aria-hidden="true" style={{ inlineSize: reference('space-' + step) }} />
            </li>
          ))}
        </ul>
      </Group>
      <Group
        name="Radius"
        text="Smaller parts take a smaller corner, so nested corners stay parallel."
      >
        <ul className="radii">
          {(
            [
              ['radius-xs', 'Inner parts', px(Math.max(0, radius - spacing))],
              ['radius-sm', 'Menu rows', px(radius * 0.75)],
              ['radius', 'Controls', px(radius)],
              ['radius-menu', 'Menus', px(radius * 0.75 + spacing)],
              ['radius-lg', 'Cards and dialogs', px(radius * 1.5)],
              ['radius-full', 'Badges and switches', 'Round'],
            ] as const
          ).map(([token, name, value]) => (
            <li key={token}>
              <i aria-hidden="true" style={{ borderStartStartRadius: reference(token) }} />
              <strong>{name}</strong>
              <code>{variable(token)}</code>
              <span>{value}</span>
            </li>
          ))}
        </ul>
      </Group>
      <Group name="Control height" text="Buttons, inputs and selects share these heights.">
        <ul className="heights">
          {(
            [
              ['control-sm', 'sm', 'Small', height * 0.8],
              ['control-height', undefined, 'Default', height],
              ['control-lg', 'lg', 'Large', height * 1.2],
            ] as const
          ).map(([token, size, name, value]) => (
            <li key={token}>
              <Button size={size} variant="secondary">
                {name}
              </Button>
              <code>{variable(token)}</code>
              <span>{px(value)}</span>
            </li>
          ))}
        </ul>
      </Group>
    </Section>
  );
}

function Elevation() {
  return (
    <Section id="elevation" text="Shadows say how far something floats, and nothing else.">
      <ul className="elevations">
        {[
          ['shadow-inset', 'Wells'],
          ['shadow-field', 'Inputs'],
          ['shadow-control', 'Solid buttons'],
          ['shadow-raised', 'Moving parts'],
          ['shadow-sm', 'Cards'],
          ['shadow', 'Menus and popovers'],
          ['shadow-lg', 'Dialogs and sheets'],
        ].map(([token, name]) => (
          <li key={token} data-level={token} style={{ boxShadow: reference(token) }}>
            <strong>{name}</strong>
            <code>{variable(token)}</code>
          </li>
        ))}
      </ul>
    </Section>
  );
}

const easings = [
  ['ease', 'Most changes: hover, open, close'],
  ['ease-spring', 'Parts that travel, such as a switch thumb'],
  ['ease-in-out', 'Loops and long moves'],
];

function Motion() {
  const [moved, setMoved] = useState(false);
  return (
    <Section
      id="motion"
      text="All durations derive from --ui-motion-duration. It becomes 0s when the reader prefers reduced motion, and only short fades stay."
    >
      <Group name="Easing" text="Played five times slower than in the interface.">
        <div className="motion">
          <ul className="easings" data-moved={moved || undefined}>
            {easings.map(([token, usage]) => (
              <li key={token} style={{ '--demo-ease': reference(token) } as CSSProperties}>
                <Curve value={base[token]} />
                <div>
                  <strong>{usage}</strong>
                  <code>{variable(token)}</code>
                  <span className="easing-track" aria-hidden="true">
                    <i />
                  </span>
                </div>
              </li>
            ))}
          </ul>
          <Button variant="secondary" size="sm" onClick={() => setMoved(!moved)}>
            <Play aria-hidden="true" /> Play
          </Button>
        </div>
      </Group>
      <Group name="Duration" text="Fast for color, slow for large surfaces.">
        <ul className="specimens">
          {(
            [
              ['duration-fast', 0.65],
              ['motion-duration', 1],
              ['duration-slow', 1.4],
            ] as const
          ).map(([token, factor]) => (
            <li key={token}>
              <span>{Math.round(parseFloat(base['motion-duration']) * factor)} ms</span>
              <code>{variable(token)}</code>
            </li>
          ))}
        </ul>
      </Group>
    </Section>
  );
}

function Curve({ value }: { value: string }) {
  const [x1, y1, x2, y2] = value.match(/-?[\d.]+/g)!.map(Number);
  return (
    <svg className="curve" viewBox="-4 -22 108 130" aria-hidden="true">
      <path d="M0 100H100M0 0H100" />
      <path d={`M0 100C${x1 * 100} ${100 - y1 * 100} ${x2 * 100} ${100 - y2 * 100} 100 0`} />
    </svg>
  );
}

const referenceRows = [
  ['radius', 'Corner of controls. Every other radius derives from it.'],
  ['space-unit', 'One step of padding and gaps.'],
  ['control-height', 'Height of buttons, inputs and selects.'],
  ['control-xs', 'Smallest rows, such as pills and chart details.'],
  ['leading-none', 'Line height of a single line, such as an avatar’s initials.'],
  ['leading-tight', 'Line height of titles.'],
  ['leading-snug', 'Line height of controls and short text.'],
  ['leading-relaxed', 'Line height of long text.'],
  ['tracking-md', 'Letter spacing of card titles and long text.'],
  ['tracking-lg', 'Letter spacing of section headings.'],
  ['tracking-xl', 'Letter spacing of figures and dialog titles.'],
  ['tracking-2xl', 'Letter spacing of page titles.'],
  ['tracking-3xl', 'Letter spacing of page titles on wide screens.'],
  ['motion-duration', 'Length of a state change. Set it to 0s to switch motion off.'],
  ['duration-fade', 'Opacity of things that appear. Reduced motion keeps a 0.1s fade.'],
  ['accent-hover', 'Hover fill of primary controls.'],
  ['accent-line', 'Outline around an accent-soft fill.'],
  ['on-danger', 'Text on a fill of the danger color itself.'],
  ['on-danger-solid', 'Text on danger-solid.'],
  ['danger-solid-hover', 'Hover fill of dangerous buttons.'],
  ['hover', 'Fill of a quiet control under the pointer.'],
  ['pressed', 'Fill of a quiet control while pressed.'],
  ['track-bg', 'Recessed strip behind segmented controls, tabs and counts.'],
  ['rail-bg', 'Unfilled part of sliders, meters and progress bars.'],
  ['ring-width', 'Focus ring width.'],
  ['ring-offset', 'Gap between a control and its focus ring.'],
  ['focus-halo', 'Soft ring around a focused field.'],
  ['danger-halo', 'The same ring on an invalid field.'],
  ['scrim', 'Layer behind a dialog.'],
  ['rim', 'Mixed into the edge of solid buttons.'],
  ['edge-light', 'Highlight along the top of solid buttons.'],
  ['edge-dark', 'Shadow under solid buttons and the outline of flags.'],
  ['disabled-opacity', 'Opacity of disabled controls.'],
  ['chevron-size', 'Size of disclosure arrows.'],
  ['chevron-gap', 'Space between a label and its arrow.'],
  ['chevron-mask', 'Shape of disclosure arrows.'],
  ['check-mask', 'Shape of check marks.'],
  ['select-indicator', 'Paired arrows of a select.'],
  ['z-raised', 'Parts that sit above their neighbors, such as a card being dragged.'],
  ['z-sticky', 'Sticky headers.'],
  ['z-overlay', 'Menus when the top layer is not available.'],
  ['z-toast', 'Toasts.'],
];

function Reference() {
  return (
    <Section id="reference" text="The remaining variables, with their values in the light theme.">
      <div
        className="tokens-table"
        data-ui="table-scroll"
        role="region"
        aria-label="Token values"
        tabIndex={0}
      >
        <Table>
          <thead>
            <tr>
              <th scope="col">Token</th>
              <th scope="col">Value</th>
              <th scope="col">Used for</th>
            </tr>
          </thead>
          <tbody>
            {referenceRows.map(([token, usage]) => (
              <tr key={token}>
                <th scope="row">
                  <code>{variable(token)}</code>
                </th>
                <td>
                  <code>{base[token] ?? derived[token] ?? light[token]}</code>
                </td>
                <td>{usage}</td>
              </tr>
            ))}
          </tbody>
        </Table>
      </div>
    </Section>
  );
}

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

export function Install() {
  return (
    <article className="install">
      <div className="page-intro">
        <h1>Installation</h1>
        <p>
          Forma UI is one stylesheet and one JavaScript module. Use them in any HTML page, or
          through the React package.
        </p>
      </div>
      <Tabs
        label="Installation method"
        items={[
          {
            value: 'html',
            label: 'HTML',
            content: (
              <>
                <ol className="steps">
                  <Step title="Add the files">
                    <p>
                      Copy the core package into the public folder of your site. There is nothing to
                      build.
                    </p>
                    <CodeBlock
                      label="Terminal"
                      collapsible={false}
                      source="cp -R packages/core public/forma"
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
                      source={`import { Switch } from '@forma-ui/react';

export function Preferences() {
  return (
    <label>
      <Switch name="email" defaultChecked /> Email notifications
    </label>
  );
}`}
                    />
                  </Step>
                </ol>
                <Result>
                  <label className="install-setting">
                    <Switch name="email" defaultChecked /> Email notifications
                  </label>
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
          dark block for it in a media query. <a href="#/tokens?section=css">The theme editor</a>{' '}
          writes all three for you.
        </p>
        <CodeBlock label="theme.css" collapsible={false} source={systemNote} />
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
        <a href="/examples/html/">
          <span>
            <strong>Editorial desk</strong>
            <small>A complete screen in plain HTML</small>
          </span>
          <ArrowUpRight aria-hidden="true" />
        </a>
      </nav>
    </article>
  );
}
