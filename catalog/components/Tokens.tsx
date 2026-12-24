import { Title } from '../intros';
import {
  createContext,
  use,
  useEffect,
  useMemo,
  useState,
  type CSSProperties,
  type ReactNode,
} from 'react';
import { ArrowRight, ChevronDown, RotateCcw, Search } from 'lucide-react';
import { Button, Field, Input, InputGroup, Select } from '@forma-ui/react';
import { defaultTheme, loadLook, themeCss, type ThemeSettings } from '@forma-ui/core/theme';
import stylesheet from '../../packages/core/styles/tokens.css?raw';
import { isReturning } from '../place';
import { uses } from './token-uses';
import { CopyStatus, useCopy } from './copying';
import { SourceFold } from './SourceFold';
import { DensityColumns, LookStrips } from './TokenLooks';
import { LookPicker } from './LookPicker';
import { DensityPicker, ThemeControls } from './ThemeControls';
import { changeTheme, isFactory, setTheme, useThemeState, wearLook } from './theme-store';
import '../styles/tokens.css';

/*
  Names come from the stylesheet itself, and values from the browser, so this page cannot fall behind
  either: what it shows is what a component gets in the theme that is set.
*/
// These have a value and no component reads them, so setting one would change nothing.
const unread = ['accent-hover', 'danger-solid-hover', 'on-danger', 'shadow-inset', 'weight-bold'];
const names = [
  ...new Set(
    Array.from(stylesheet.matchAll(/^\s*--fui-(?!look-)([\w-]+):/gm), ([, name]) => name).concat(
      // The one general variable that the stylesheet reads and leaves to you.
      'select-indicator',
    ),
  ),
]
  .filter((name) => !unread.includes(name))
  .sort();
/*
  Every component works these out again, so that they follow what is set on any part of the page. A
  value on :root never arrives there: it is the variable behind them that has to be set.
*/
const derived = new Map(
  Array.from(
    (/\[data-fui\]\)[^{]*\{([^}]*--fui-space-half:[^}]*)\}/.exec(stylesheet)?.[1] ?? '').matchAll(
      /^\s*--([\w-]+):([^;]*);/gm,
    ),
    ([, name, value]) => [name, value] as const,
  ),
);
function source(name: string): string | undefined {
  for (const [, next] of (derived.get(name) ?? '').matchAll(/var\(--((?!fui-look-)[\w-]+)/g)) {
    const found = derived.has(next) ? source(next) : next.startsWith('fui-') && next.slice(4);
    if (found) return found;
  }
}
type Side = 'light' | 'dark';
type Values = Record<Side, Map<string, string>> & {
  /** In pixels. */
  size: (name: string) => number;
  /** In milliseconds. */
  time: (name: string) => number;
};
const token = (name: string) => 'var(--fui-' + name + ')';

function readValues(): Values {
  const probe = document.createElement('div');
  probe.hidden = true;
  const read = (side: Side) => {
    const node = document.createElement('i');
    node.dataset.theme = side;
    probe.append(node);
    return node;
  };
  const [light, dark] = [read('light'), read('dark')];
  document.body.append(probe);
  const texts = (node: HTMLElement) => {
    const style = getComputedStyle(node);
    return new Map(
      names.map((name) => {
        const text = style
          .getPropertyValue('--fui-' + name)
          .replace(/\s+/g, ' ')
          .trim();
        // What is worked out from others reads better as the color or the length it comes to.
        if (text.startsWith('color-mix(')) {
          node.style.color = token(name);
          return [name, colorText(style.color) ?? text];
        }
        if (!/^(calc|max|min)\(/.test(text)) return [name, text || 'Not set'];
        node.style.inlineSize = '';
        node.style.inlineSize = token(name);
        const size = parseFloat(style.inlineSize);
        return [name, Number.isNaN(size) ? text : tidy(size) + 'px'];
      }),
    );
  };
  const sizes = new Map(
    names.map((name) => {
      light.style.inlineSize = '';
      light.style.inlineSize = token(name);
      return [name, parseFloat(getComputedStyle(light).inlineSize) || 0];
    }),
  );
  const times = new Map(
    ['duration-fast', 'motion-duration', 'duration-slow'].map((name) => {
      light.style.transitionDuration = token(name);
      return [name, parseFloat(getComputedStyle(light).transitionDuration) * 1000 || 0];
    }),
  );
  const values = { light: texts(light), dark: texts(dark) };
  probe.remove();
  return {
    ...values,
    size: (name) => sizes.get(name) ?? 0,
    time: (name) => times.get(name) ?? 0,
  };
}
/** `color(srgb 0.1 0.1 0.12 / 0.06)` as a hex color, with how much of it there is. */
function colorText(color: string) {
  const numbers = color.match(/-?[\d.]+(?:e-?\d+)?/g)?.map(Number);
  if (!numbers || !/^(rgb|color\(srgb )/.test(color)) return;
  const [red, green, blue, alpha = 1] = numbers;
  const scale = color.startsWith('rgb') ? 1 : 255;
  const hex = [red, green, blue]
    .map((part) =>
      Math.round(Math.min(255, Math.max(0, part * scale)))
        .toString(16)
        .padStart(2, '0'),
    )
    .join('');
  return '#' + hex + (alpha < 1 ? ' at ' + tidy(alpha * 100) + '%' : '');
}
const tidy = (size: number) => String(Math.round(size * 100) / 100);

const Clipboard = createContext<ReturnType<typeof useCopy>>({
  copied: '',
  failed: '',
  copy: async () => false,
});
/** What a name says in its place after it was pressed. */
function useAnswer(name: string) {
  const { copied, failed } = use(Clipboard);
  return copied === name ? 'Copied' : failed === name && 'Not copied';
}
const Theme = createContext<ThemeSettings>(defaultTheme);
const Values = createContext<Values>({
  light: new Map(),
  dark: new Map(),
  size: () => 0,
  time: () => 0,
});

/** The name of a variable. Pressing it copies the variable, and the name says so where it stands. */
function Token({
  name,
  short,
  children,
  value,
  ...props
}: {
  name: string;
  /** Leaves out the --fui- that every name starts with, where the names stand close together. */
  short?: boolean;
  children?: ReactNode;
  value?: string;
  className?: string;
  style?: CSSProperties;
}) {
  const { copied, copy } = use(Clipboard);
  const said = useAnswer(name);
  return (
    <Button
      appearance="frameless"
      {...props}
      className={'token ' + (props.className ?? '')}
      data-copied={copied === name || undefined}
      onClick={() => copy('var(--fui-' + name + ')', name)}
    >
      {children}
      <code>
        {said || (
          <>
            <span className={short ? 'visually-hidden' : undefined}>--fui-</span>
            {name}
          </>
        )}
      </code>
      {value && <small>{value}</small>}
    </Button>
  );
}

/** An attribute to put on a page or a section. Pressing it copies it, as with a variable. */
function Attribute({ text }: { text: string }) {
  const { copied, copy } = use(Clipboard);
  return (
    <Button
      appearance="frameless"
      className="token"
      data-copied={copied === text || undefined}
      onClick={() => copy(text, text)}
    >
      <code>{useAnswer(text) || text}</code>
    </Button>
  );
}
const attribute = (text: string) => <Attribute text={text} />;

const sections = [
  ['theme', 'Theme'],
  ['looks', 'Looks and density'],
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
  const { theme } = useThemeState();
  const clipboard = useCopy();
  const [active, setActive] = useState<string>('theme');
  // The file of a look can arrive after the choice of it.
  const [arrived, setArrived] = useState('');
  const values = useMemo(readValues, [theme, arrived]);
  useEffect(() => {
    let current = true;
    loadLook(theme.look).then(
      () => current && setArrived(theme.look),
      () => {},
    );
    return () => {
      current = false;
    };
  }, [theme.look]);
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
    return () => window.removeEventListener('scroll', read);
  }, []);
  return (
    <Theme value={theme}>
      <Values value={values}>
        <Clipboard value={clipboard}>
          <article className="component-doc tokens">
            <header className="doc-heading">
              <Title of="tokens" />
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
            <CopyStatus copied={clipboard.copied} failed={clipboard.failed} />
            <Workbench />
            <Looks />
            <Color />
            <Type />
            <Shape />
            <Depth />
            <All />
          </article>
        </Clipboard>
      </Values>
    </Theme>
  );
}

/** One small screen with the variables that draw it at its sides. */
function Workbench() {
  const theme = use(Theme);
  return (
    <Section
      id="theme"
      text="A few settings change the whole library, and this site with it. Most other variables follow from them."
    >
      <div className="workbench">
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
        <div className="workbench-controls">
          <LookPicker value={theme.look} onChange={(look) => setTheme(wearLook(look), 'look')}>
            <a className="look-more" href="#/themes">
              All settings
              <ArrowRight aria-hidden="true" />
            </a>
          </LookPicker>
          <DensityPicker
            value={theme.density}
            onChange={(density) => changeTheme({ density }, 'density')}
          />
          <ThemeControls theme={theme} update={changeTheme} />
          <Button
            variant="ghost"
            size="sm"
            disabled={isFactory(theme)}
            onClick={() => setTheme(defaultTheme, 'reset')}
          >
            <RotateCcw aria-hidden="true" /> Reset
          </Button>
        </div>
        <SourceFold
          className="workbench-code"
          title="Theme CSS"
          label="theme.css"
          source={themeCss(theme)}
          open
          live
        />
      </div>
    </Section>
  );
}

function Looks() {
  return (
    <Section
      id="looks"
      text="A look sets every variable on this page at once, and a density the spaces and heights. Put either on the page, or on any part of it."
    >
      <LookStrips mark={attribute} />
      <DensityColumns mark={attribute} />
    </Section>
  );
}

/** Each name is written in, or on, the color that it names. */
function Palette({ side }: { side: Side }) {
  const values = use(Values);
  const color = (name: string, style: CSSProperties, className = '') => (
    <Token
      key={name}
      name={name}
      short
      value={values[side].get(name)}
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
        'Both themes, side by side. Every name is written in the color it names, or on it. What you copy starts with\u00a0--fui.'
      }
    >
      <div className="palettes">
        <Palette side="light" />
        <Palette side="dark" />
      </div>
    </Section>
  );
}

const px = (value: number) => tidy(value) + ' px';
const steps = ['3xl', '2xl', 'xl', 'lg', 'md', 'base', 'sm', 'xs', '2xs'];

function Type() {
  const values = use(Values);
  return (
    <Section
      id="type"
      text="Nine sizes, three weights and three families. The two largest sizes grow with the window."
    >
      <div className="type-steps">
        {steps.map((step) => {
          const heading = steps.indexOf(step) < 5;
          return (
            <Token key={step} name={'type-' + step} value={px(values.size('type-' + step))}>
              <span
                style={{
                  fontSize: token('type-' + step),
                  fontWeight: token(heading ? 'weight-medium' : 'weight-regular'),
                  letterSpacing: names.includes('tracking-' + step)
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
        {['regular', 'medium', 'semibold'].map((weight) => (
          <Token
            key={weight}
            name={'weight-' + weight}
            value={values.light.get('weight-' + weight)}
          >
            <span style={{ fontWeight: token('weight-' + weight) }}>Ferry</span>
          </Token>
        ))}
        <Token name="font" value="Interface and text">
          <span style={{ fontFamily: token('font') }}>High water</span>
        </Token>
        <Token name="font-mono" value="Code">
          <span style={{ fontFamily: token('font-mono') }}>data-fui</span>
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

const spaces = ['half', '1', '1-5', '2', '3', '4', '5', '6', '7', '8'];

function Shape() {
  const values = use(Values);
  return (
    <Section
      id="shape"
      text="One radius, one unit of space and one height. Every other step follows from them, so nested corners stay parallel."
    >
      <div className="token-grid" data-kind="corner">
        {['radius-xs', 'radius-sm', 'radius', 'radius-menu', 'radius-lg', 'radius-full'].map(
          (name) => (
            <Token
              key={name}
              name={name}
              value={name === 'radius-full' ? 'Round' : px(values.size(name))}
            >
              <i aria-hidden="true" style={{ borderStartStartRadius: token(name) }} />
            </Token>
          ),
        )}
      </div>
      <div className="space-steps">
        {spaces.map((step) => (
          <Token key={step} name={'space-' + step} value={px(values.size('space-' + step))}>
            <i aria-hidden="true" style={{ inlineSize: token('space-' + step) }} />
          </Token>
        ))}
      </div>
      <div className="token-grid" data-kind="height">
        {['control-xs', 'control-sm', 'control-md', 'control-lg', 'touch-target'].map((name) => (
          <Token key={name} name={name} value={px(values.size(name))}>
            <i
              aria-hidden="true"
              data-touch={name === 'touch-target' ? '' : undefined}
              style={{ blockSize: token(name) }}
            />
          </Token>
        ))}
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
  const values = use(Values);
  const eases = names.filter((name) => /^ease(-|$)/.test(name));
  const play = (name: string) => setPlayed((all) => ({ ...all, [name]: (all[name] ?? 0) + 1 }));
  return (
    <Section
      id="depth"
      text="Shadows say how far something floats, and curves how it gets there. Point at a curve to play it."
    >
      <div className="token-depth">
        {['field', 'control', 'button', 'raised', 'sm', '', 'lg'].map((level) => {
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
              <Curve value={values.light.get(name) ?? ''} />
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
        {['duration-fast', 'motion-duration', 'duration-slow'].map((name) => (
          <Token key={name} name={name} value={uses[name]}>
            <span>{Math.round(values.time(name))} ms</span>
          </Token>
        ))}
      </div>
      {!values.time('motion-duration') && (
        <p className="token-still">Your system asks for less motion, so all three are 0.</p>
      )}
    </Section>
  );
}

/** What a variable holds. A color is shown beside its value, and a shape in place of its source. */
function Value({ name, text }: { name: string; text: string }) {
  const [, hex, part] = /^(#[\da-f]{3,8})(?: at ([\d.]+%))?$/i.exec(text) ?? [];
  if (hex)
    return (
      <>
        <i
          className="token-dot"
          aria-hidden="true"
          style={{ background: part ? `color-mix(in srgb, ${hex} ${part}, transparent)` : hex }}
        />
        {text}
      </>
    );
  if (!text.startsWith('url(')) return text;
  return (
    <i className="token-glyph" role="img" aria-label="A shape" style={{ maskImage: token(name) }} />
  );
}

function All() {
  const values = use(Values);
  const [text, setText] = useState('');
  const [open, setOpen] = useState(false);
  const words = text.trim().toLowerCase().split(/\s+/);
  const found = names.filter((name) =>
    words.every((word) =>
      ('--fui-' + name + ' ' + (uses[name] ?? '')).toLowerCase().includes(word),
    ),
  );
  const folded = !open && !text.trim() && found.length > 12;
  const shown = folded ? found.slice(0, 10) : found;
  return (
    <Section
      id="all"
      text={
        'All ' +
        names.length +
        ', with their values in the current theme. What follows another variable is worked out in every component, so change the one that it follows.'
      }
    >
      <InputGroup className="token-filter">
        <Search aria-hidden="true" />
        <Input
          type="search"
          aria-label="Filter variables"
          placeholder="Filter by name or use, such as shadow or focus"
          autoComplete="off"
          spellCheck={false}
          value={text}
          onChange={(event) => setText(event.target.value)}
        />
        <span role="status">{text.trim() && found.length + ' of ' + names.length}</span>
      </InputGroup>
      {found.length > 0 && (
        <p className="token-sides" aria-hidden="true">
          <span>Light</span>
          <span>Dark</span>
        </p>
      )}
      <ul role="list" className="token-list" data-folded={folded || undefined}>
        {shown.map((name) => {
          const light = values.light.get(name) ?? '';
          const dark = values.dark.get(name) ?? '';
          const behind = source('fui-' + name);
          return (
            <li key={name}>
              <Token name={name} />
              <span>
                {uses[name]}
                {behind && (
                  <small>
                    Follows <code>--fui-{behind}</code>
                  </small>
                )}
              </span>
              <code data-two={dark !== light || undefined}>
                <span>
                  <Value name={name} text={light} />
                </span>
                {dark !== light && (
                  <span>
                    <span className="visually-hidden">In the dark theme </span>
                    <Value name={name} text={dark} />
                  </span>
                )}
              </code>
            </li>
          );
        })}
      </ul>
      {!found.length && <p className="token-none">No variable matches “{text.trim()}”.</p>}
      {folded && (
        <Button variant="ghost" className="token-more" onClick={() => setOpen(true)}>
          Show all {found.length} variables <ChevronDown aria-hidden="true" />
        </Button>
      )}
    </Section>
  );
}
