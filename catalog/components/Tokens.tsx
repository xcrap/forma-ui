import {
  createContext,
  use,
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
} from 'react';
import { ChevronDown, RotateCcw, Search } from 'lucide-react';
import { Button, Field, Input, Select } from '@forma-ui/react';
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
import { isReturning } from '../place';
import { uses } from './token-uses';
import { CodeBlock } from './CodeBlock';
import { ThemeControls } from './ThemeControls';
import '../styles/documentation.css';
import '../styles/tokens.css';

/* Names and values come from the stylesheet itself, so this page cannot fall behind it. */
type Value = { light: string; dark: string };
const values = new Map<string, Value>();
// What stands in a media query is an exception to these values.
const css = stylesheet
  .replace(/\/\*[\s\S]*?\*\//g, '')
  .replace(/@media[^{]*\{(?:[^{}]*\{[^{}]*\})*[^{}]*\}/g, '');
for (const [, name, raw] of css.matchAll(/--ui-([\w-]+):\s*([^;]+);/g)) {
  const value = raw.replace(/\s+/g, ' ').trim();
  const pair = value.match(/^var\(\s*--_light, (.+?)\s*\)\s*var\(\s*--_dark, (.+?)\s*\)$/);
  if (!values.has(name)) values.set(name, { light: pair?.[1] ?? value, dark: pair?.[2] ?? value });
}
// The one general variable that the stylesheet reads and leaves to you.
values.set('select-indicator', { light: 'Not set', dark: 'Not set' });
const token = (name: string) => 'var(--ui-' + name + ')';
const accentOrder = ['accent', 'on-accent', 'accent-soft', 'focus'];
const lengths: Record<string, 'radius' | 'spacing' | 'height'> = {
  radius: 'radius',
  'space-unit': 'spacing',
  'control-height': 'height',
};

/** The value in the current theme: an accent and three lengths are the reader's own choice. */
function valueOf(name: string, side: 'light' | 'dark', theme: ThemeSettings) {
  const accent = accentOrder.indexOf(name);
  if (accent >= 0) return accents[theme.accent][side][accent];
  if (name in lengths) return theme[lengths[name]] / 16 + 'rem';
  return values.get(name)?.[side] ?? '';
}

const Clipboard = createContext<{ copied: string; copy: (name: string) => void }>({
  copied: '',
  copy: () => {},
});
const Theme = createContext<ThemeSettings>(defaultTheme);

/** The name of a variable. Pressing it copies the variable, and the name says so where it stands. */
function Token({
  name,
  short,
  children,
  value,
  ...props
}: {
  name: string;
  /** Leaves out the --ui- that every name starts with, where the names stand close together. */
  short?: boolean;
  children?: ReactNode;
  value?: string;
  className?: string;
  style?: CSSProperties;
}) {
  const { copied, copy } = use(Clipboard);
  return (
    <button
      type="button"
      {...props}
      className={'token ' + (props.className ?? '')}
      data-copied={copied === name || undefined}
      onClick={() => copy(name)}
    >
      {children}
      <code>
        {copied === name ? (
          'Copied'
        ) : (
          <>
            <span className={short ? 'visually-hidden' : undefined}>--ui-</span>
            {name}
          </>
        )}
      </code>
      {value && <small>{value}</small>}
    </button>
  );
}

const sections = [
  ['theme', 'Theme'],
  ['color', 'Color'],
  ['type', 'Type'],
  ['shape', 'Shape and space'],
  ['depth', 'Depth and motion'],
  ['all', 'All variables'],
] as const;
type SectionId = (typeof sections)[number][0];

function reveal(id: string) {
  document.getElementById('tokens-' + id)?.scrollIntoView({ behavior: 'instant' });
}

function Section({ id, text, children }: { id: SectionId; text: string; children: ReactNode }) {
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

export function Tokens() {
  const [theme, setTheme] = useState(readTheme);
  const [copied, setCopied] = useState('');
  const [active, setActive] = useState<string>('theme');
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => watchTheme(setTheme), []);
  useEffect(() => {
    const section = new URLSearchParams(window.location.hash.split('?')[1]).get('section');
    if (section && !isReturning()) reveal(section);
    function read() {
      let current = 'theme';
      for (const [id] of sections) {
        const top = document.getElementById('tokens-' + id)?.getBoundingClientRect().top ?? 0;
        if (top < 200) current = id;
      }
      const page = document.documentElement;
      if (window.scrollY > 0 && window.scrollY + window.innerHeight >= page.scrollHeight - 2)
        current = 'all';
      setActive(current);
    }
    window.addEventListener('scroll', read, { passive: true });
    return () => {
      window.removeEventListener('scroll', read);
      clearTimeout(timer.current);
    };
  }, []);
  function copy(name: string) {
    navigator.clipboard?.writeText('var(--ui-' + name + ')').then(
      () => {
        setCopied(name);
        clearTimeout(timer.current);
        timer.current = setTimeout(() => setCopied(''), 1400);
      },
      () => {},
    );
  }
  return (
    <Theme value={theme}>
      <Clipboard value={{ copied, copy }}>
        <article className="component-doc tokens">
          <header className="doc-heading">
            <h1>Design tokens</h1>
            <p>
              Every color, size, shadow and duration is a CSS variable. Press a name to copy it.
            </p>
          </header>
          <div className="doc-bar">
            <nav className="doc-index" aria-label="On this page">
              <div>
                {sections.map(([id, name]) => (
                  <a
                    key={id}
                    href={'#/tokens?section=' + id}
                    aria-current={active === id ? 'location' : undefined}
                    onClick={() => reveal(id)}
                  >
                    {name}
                  </a>
                ))}
              </div>
            </nav>
          </div>
          <p className="visually-hidden" role="status">
            {copied && 'Copied var(--ui-' + copied + ')'}
          </p>
          <Workbench />
          <Color />
          <Type />
          <Shape />
          <Depth />
          <All />
        </article>
      </Clipboard>
    </Theme>
  );
}

/** One small screen with the variables that draw it at its sides. */
function Workbench() {
  const theme = use(Theme);
  const update = (patch: Partial<ThemeSettings>) => saveTheme({ ...theme, ...patch });
  return (
    <Section
      id="theme"
      text="Four settings change the whole library, and this site with it. Most other variables follow from them."
    >
      <div className="lab-frame">
        <div className="anatomy">
          <div className="anatomy-paper" />
          <h3>Correct the byline</h3>
          <Token name="type-md" data-side="start" />
          <Token name="surface" data-side="end" />
          <p>It appears under the headline and in the archive.</p>
          <Token name="muted" data-side="start" />
          <Token name="radius-lg" data-side="end" />
          <Field>
            <label htmlFor="token-name">Name</label>
            <Input id="token-name" defaultValue="Leonor Melo" autoComplete="off" />
          </Field>
          <Token name="control-border" data-side="start" />
          <Token name="control-height" data-side="end" />
          <Field>
            <label htmlFor="token-role">Role</label>
            <Select id="token-role">
              <option>Writer</option>
              <option>Photographer</option>
              <option>Editor</option>
            </Select>
          </Field>
          <Token name="field" data-side="start" />
          <Token name="radius" data-side="end" />
          <div className="anatomy-actions">
            <Button>Save</Button>
            <Button variant="secondary">Cancel</Button>
          </div>
          <Token name="accent" data-side="start" />
          <Token name="space-2" data-side="end" />
        </div>
        <div className="lab-controls">
          <ThemeControls theme={theme} update={update} />
          <button
            type="button"
            className="lab-reset"
            disabled={JSON.stringify(theme) === JSON.stringify(defaultTheme)}
            onClick={() => update(defaultTheme)}
          >
            <RotateCcw aria-hidden="true" /> Reset
          </button>
        </div>
        <details className="lab-code" open>
          <summary>Theme CSS</summary>
          <CodeBlock label="theme.css" source={themeCss(theme)} live />
        </details>
      </div>
    </Section>
  );
}

/** Each name is written in, or on, the color that it names. */
function Palette({ side }: { side: 'light' | 'dark' }) {
  const theme = use(Theme);
  const color = (name: string, style: CSSProperties, className = '') => (
    <Token
      key={name}
      name={name}
      short
      value={valueOf(name, side, theme)}
      className={className}
      style={style}
    />
  );
  const on = (name: string, ink = 'text') => ({ background: token(name), color: token(ink) });
  return (
    <div className="palette" data-theme={side} role="group" aria-label={side + ' theme'}>
      <h3>{side === 'light' ? 'Light' : 'Dark'}</h3>
      {color('bg', on('bg'), 'palette-page')}
      <div className="palette-surface">
        {color('surface', on('surface'))}
        <div className="palette-row">
          {['text', 'muted', 'faint'].map((name) => color(name, { color: token(name) }))}
        </div>
        <div className="palette-row" data-kind="line">
          {['border', 'control-border', 'control-edge', 'control-strong'].map((name) =>
            color(name, { borderColor: token(name) }),
          )}
        </div>
        <div className="palette-row" data-kind="fill">
          {['inset', 'subtle', 'field', 'raised', 'overlay'].map((name) => color(name, on(name)))}
        </div>
        <div className="palette-row" data-kind="tone">
          {color('accent', on('accent', 'on-accent'))}
          {color('on-accent', on('on-accent', 'accent'))}
          {color('accent-soft', on('accent-soft'))}
          {color('focus', { boxShadow: 'inset 0 0 0 2px ' + token('focus') })}
        </div>
        {['success', 'warning', 'danger', 'info'].map((tone) => (
          <div className="palette-row" data-kind="tone" key={tone}>
            {color(tone, { color: token(tone) })}
            {color(tone + '-soft', on(tone + '-soft', tone))}
            {color(tone + '-line', {
              ...on(tone + '-soft', tone),
              borderColor: token(tone + '-line'),
            })}
            {color(tone + '-solid', {
              background: token(tone + '-solid'),
              color: (side === 'light' ? tone !== 'warning' : tone === 'danger') ? '#fff' : '#111',
            })}
          </div>
        ))}
        <div className="palette-row" data-kind="series">
          {[1, 2, 3, 4].map((series) =>
            color('chart-series-' + series, { borderColor: token('chart-series-' + series) }),
          )}
        </div>
      </div>
    </div>
  );
}

function Color() {
  return (
    <Section
      id="color"
      text={
        'Both themes, side by side. Every name is written in the color it names, or on it. What you copy starts with\u00a0--ui.'
      }
    >
      <div className="palettes">
        <Palette side="light" />
        <Palette side="dark" />
      </div>
    </Section>
  );
}

/** "0.875rem" reads as 14 px; a clamp reads as the range between its ends. */
function pixels(value: string) {
  const sizes = Array.from(value.matchAll(/([\d.]+)rem(?!\s*\+)/g), ([, rem]) => Number(rem) * 16);
  return (sizes.length > 1 ? sizes[0] + ' to ' + sizes.at(-1) : sizes[0]) + ' px';
}

const steps = ['3xl', '2xl', 'xl', 'lg', 'md', 'base', 'sm', 'xs', '2xs'];

function Type() {
  return (
    <Section
      id="type"
      text="Nine sizes, four weights and three families. The two largest sizes grow with the window."
    >
      <div className="type-steps">
        {steps.map((step) => {
          const heading = steps.indexOf(step) < 5;
          return (
            <Token
              key={step}
              name={'type-' + step}
              value={pixels(values.get('type-' + step)?.light ?? '')}
            >
              <span
                style={{
                  fontSize: token('type-' + step),
                  fontWeight: token(heading ? 'weight-semibold' : 'weight-regular'),
                  letterSpacing: values.has('tracking-' + step)
                    ? token('tracking-' + step)
                    : undefined,
                }}
              >
                Seven months in the cheese cellar
              </span>
            </Token>
          );
        })}
      </div>
      <div className="type-faces">
        {['regular', 'medium', 'semibold', 'bold'].map((weight) => (
          <Token
            key={weight}
            name={'weight-' + weight}
            value={values.get('weight-' + weight)?.light}
          >
            <span style={{ fontWeight: token('weight-' + weight) }}>Ferry</span>
          </Token>
        ))}
        <Token name="font" value="Interface and text">
          <span style={{ fontFamily: token('font') }}>High water</span>
        </Token>
        <Token name="font-mono" value="Code">
          <span style={{ fontFamily: token('font-mono') }}>data-ui</span>
        </Token>
        <Token name="font-numeric" value="Numbers in columns">
          <span style={{ fontFamily: token('font-numeric'), fontVariantNumeric: 'tabular-nums' }}>
            1.24 m
          </span>
        </Token>
      </div>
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

function Shape() {
  const { radius, spacing, height } = use(Theme);
  const px = (value: number) => Math.round(value * 10) / 10 + ' px';
  return (
    <Section
      id="shape"
      text="One radius, one unit of space and one height. Every other step is a multiple, so nested corners stay parallel."
    >
      <div className="token-grid" data-kind="corner">
        {(
          [
            ['radius-xs', px(Math.max(0, radius - spacing))],
            ['radius-sm', px(radius * 0.75)],
            ['radius', px(radius)],
            ['radius-menu', px(radius && radius * 0.75 + spacing)],
            ['radius-lg', px(radius * 1.5)],
            ['radius-full', 'Round'],
          ] as const
        ).map(([name, value]) => (
          <Token key={name} name={name} value={value}>
            <i aria-hidden="true" style={{ borderStartStartRadius: token(name) }} />
          </Token>
        ))}
      </div>
      <div className="space-steps">
        {spaces.map(([step, factor]) => (
          <Token key={step} name={'space-' + step} value={px(spacing * factor)}>
            <i aria-hidden="true" style={{ inlineSize: token('space-' + step) }} />
          </Token>
        ))}
      </div>
      <div className="token-grid" data-kind="height">
        {(
          [
            ['control-xs', 0.7],
            ['control-sm', 0.8],
            ['control-height', 1],
            ['control-lg', 1.2],
          ] as const
        ).map(([name, factor]) => (
          <Token key={name} name={name} value={px(height * factor)}>
            <i aria-hidden="true" style={{ blockSize: token(name) }} />
          </Token>
        ))}
        <Token name="touch-target" value={pixels(values.get('touch-target')?.light ?? '')}>
          <i aria-hidden="true" data-touch="" style={{ blockSize: token('touch-target') }} />
        </Token>
      </div>
    </Section>
  );
}

function Curve({ value }: { value: string }) {
  const [x1, y1, x2, y2] = value.match(/-?[\d.]+/g)!.map(Number);
  return (
    <svg viewBox="-4 -24 108 132" aria-hidden="true">
      <path d="M0 100H100M0 0H100" />
      <path d={`M0 100C${x1 * 100} ${100 - y1 * 100} ${x2 * 100} ${100 - y2 * 100} 100 0`} />
    </svg>
  );
}

function Depth() {
  const [played, setPlayed] = useState<Record<string, number>>({});
  const base = parseFloat(values.get('motion-duration')!.light);
  const eases = [...values.keys()].filter((name) => /^ease(-|$)/.test(name));
  const play = (name: string) => setPlayed((all) => ({ ...all, [name]: (all[name] ?? 0) + 1 }));
  return (
    <Section
      id="depth"
      text="Shadows say how far something floats, and curves how it gets there. Point at a curve to play it."
    >
      <div className="token-depth">
        {['inset', 'field', 'control', 'raised', 'sm', '', 'lg'].map((level) => {
          const name = level ? 'shadow-' + level : 'shadow';
          return (
            <Token key={name} name={name} style={{ boxShadow: token(name) }} value={uses[name]} />
          );
        })}
      </div>
      <div className="token-motion">
        {eases.map((name) => (
          // Pointing or tabbing to a curve plays it once. Its button copies it.
          <div key={name} onPointerEnter={() => play(name)} onFocus={() => play(name)}>
            <Token name={name} value={uses[name]}>
              <Curve value={values.get(name)!.light} />
            </Token>
            <span className="motion-track" aria-hidden="true">
              <i
                key={played[name] ?? 0}
                data-played={played[name] ? '' : undefined}
                style={{ animationTimingFunction: token(name) }}
              />
            </span>
          </div>
        ))}
      </div>
      <div className="token-times">
        {(
          [
            ['duration-fast', 0.65],
            ['motion-duration', 1],
            ['duration-slow', 1.4],
          ] as const
        ).map(([name, factor]) => (
          <Token key={name} name={name} value={uses[name]}>
            <span>{Math.round(base * factor)} ms</span>
          </Token>
        ))}
      </div>
    </Section>
  );
}

function All() {
  const theme = use(Theme);
  const [text, setText] = useState('');
  const [open, setOpen] = useState(false);
  const words = text.trim().toLowerCase().split(/\s+/);
  const found = [...values.keys()].filter((name) =>
    words.every((word) => ('--ui-' + name + ' ' + (uses[name] ?? '')).toLowerCase().includes(word)),
  );
  const folded = !open && !text.trim() && found.length > 12;
  const shown = folded ? found.slice(0, 10) : found;
  return (
    <Section id="all" text={'All ' + values.size + ', with their values in the current theme.'}>
      <label className="token-filter">
        <Search aria-hidden="true" />
        <input
          type="search"
          aria-label="Filter variables"
          placeholder="Filter by name or use, such as shadow or focus"
          autoComplete="off"
          spellCheck={false}
          value={text}
          onChange={(event) => setText(event.target.value)}
        />
        <span role="status">{text.trim() && found.length + ' of ' + values.size}</span>
      </label>
      <ul className="token-list" data-folded={folded || undefined}>
        {shown.map((name) => {
          const light = valueOf(name, 'light', theme);
          const dark = valueOf(name, 'dark', theme);
          return (
            <li key={name}>
              <Token name={name} />
              <span>{uses[name]}</span>
              <code>
                {light}
                {dark !== light && (
                  <>
                    <span className="visually-hidden">, in the dark theme</span>
                    <span>{dark}</span>
                  </>
                )}
              </code>
            </li>
          );
        })}
      </ul>
      {!found.length && <p className="token-none">No variable matches “{text.trim()}”.</p>}
      {folded && (
        <button type="button" className="token-more" onClick={() => setOpen(true)}>
          Show all {found.length} variables <ChevronDown aria-hidden="true" />
        </button>
      )}
    </Section>
  );
}
