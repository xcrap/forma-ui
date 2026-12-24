import { useMemo, useRef, type PointerEvent, type ReactNode } from 'react';
import { ArrowRight, RotateCcw } from 'lucide-react';
import { Button } from '@forma-ui/react';
import {
  accentColors,
  accents,
  contrast,
  contrastReport,
  defaultTheme,
  looks,
  normalizeTheme,
  type Accent,
  type ThemeSettings,
} from '@forma-ui/core/theme';
import { AnyColor } from './AnyColor';
import { LookPicker } from './LookPicker';
import { AccentPicker, DensityPicker, DimensionSlider } from './ThemeControls';
import { changeTheme, setTheme, wearLook } from './theme-store';
import { ratio } from './theme-contrast';

const sides = ['light', 'dark'] as const;
type Side = (typeof sides)[number];

/** Reads the variables of a theme as a section of it would get them. */
function useTokens(theme: ThemeSettings, ready: boolean) {
  const { look, density, height, spacing, type } = theme;
  return useMemo(() => {
    const read = (side: Side) => {
      const node = document.createElement('i');
      node.hidden = true;
      node.dataset.look = look;
      node.dataset.theme = side;
      node.dataset.density = density;
      node.style.setProperty('--fui-control-height', height + 'px');
      node.style.setProperty('--fui-space-unit', spacing + 'px');
      node.style.setProperty('--fui-type-scale', String(type / 14));
      document.body.append(node);
      const style = getComputedStyle(node);
      const color = (name: string) => style.getPropertyValue('--fui-' + name).trim();
      const pairs = ['text', 'muted', 'faint'].flatMap((ink) =>
        ['bg', 'surface', 'field', 'overlay', 'inset'].map((on) => [ink, on]),
      );
      for (const tone of ['success', 'warning', 'danger', 'info'])
        pairs.push(
          [tone, tone + '-soft'],
          [tone, 'surface'],
          ['on-' + tone + '-solid', tone + '-solid'],
        );
      const lowest = Math.min(
        ...pairs.map(([ink, on]) => ratio(color(ink), color(on), color('surface'))),
      );
      const size = (name: string) => {
        node.style.inlineSize = `var(--fui-${name})`;
        return Math.round(parseFloat(style.inlineSize) * 10) / 10;
      };
      const sizes = {
        controls: ['sm', 'md', 'lg'].map((step) => size('control-' + step)),
        text: ['xs', 'base', 'xl'].map((step) => size('type-' + step)),
      };
      node.remove();
      return { lowest, pairs: pairs.length, ...sizes };
    };
    return { light: read('light'), dark: read('dark') };
    // The files of the looks arrive after the page.
  }, [look, density, height, spacing, type, ready]);
}

/** What the colors do to reading, measured, beside the control that caused it. */
function Contrast({ theme, lowest }: { theme: ThemeSettings; lowest: Record<Side, number> }) {
  const rows = [
    ...contrastReport(theme),
    ...sides.map((side) => ({
      side,
      label: 'All other text, at least',
      ratio: lowest[side],
      needs: 4.5,
      passes: lowest[side] >= 4.5,
    })),
  ];
  const labels = [...new Set(rows.map(({ label }) => label))];
  const low = rows.filter(({ passes }) => !passes).length;
  return (
    <table className="contrast">
      <caption>
        <strong>Contrast</strong>{' '}
        <span role="status" data-fails={low ? '' : undefined}>
          {low ? `${low} of ${rows.length} too low` : 'Everything passes'}
        </span>
      </caption>
      <thead>
        <tr>
          <td />
          <th scope="col">Light</th>
          <th scope="col">Dark</th>
        </tr>
      </thead>
      <tbody>
        {labels.map((label) => (
          <tr key={label} data-mark={label}>
            <th scope="row">{label}</th>
            {sides.map((side) => {
              const { ratio, needs, passes } = rows.find(
                (row) => row.label === label && row.side === side,
              )!;
              return (
                <td key={side} data-fails={passes ? undefined : ''}>
                  {(Math.floor(ratio * 10) / 10).toFixed(1)}:1
                  {passes ? <span className="visually-hidden">, passes</span> : `, needs ${needs}`}
                </td>
              );
            })}
          </tr>
        ))}
      </tbody>
    </table>
  );
}

/** A color that could not be read is replaced by the nearest one that can, and this says so. */
function Adjusted({ theme }: { theme: ThemeSettings }) {
  const { accent, look } = theme;
  const { light, dark, adjusted } = accentColors(accent, look);
  if (accent === 'look' || (!adjusted.light && !adjusted.dark)) return null;
  const asked = accent.startsWith('#')
    ? [accent, accent]
    : sides.map((side) => accents[accent as Accent][side][0]);
  const used = [light[0], dark[0]];
  return (
    <ul role="list" className="adjusted">
      {sides.map((side, index) => {
        if (!adjusted[side]) return null;
        const reach = Math.floor(contrast(asked[index], looks[look].paper[index]) * 10) / 10;
        const darker = contrast(used[index], '#ffffff') > contrast(asked[index], '#ffffff');
        return (
          <li key={side}>
            <span aria-hidden="true">
              <i style={{ background: asked[index] }} />
              <ArrowRight />
              <i style={{ background: used[index] }} />
            </span>
            <p>
              {darker ? 'Darker' : 'Lighter'} in the {side} theme.{' '}
              {reach < 4.5
                ? `As it was chosen it reaches ${reach.toFixed(1)}:1, and text needs 4.5:1.`
                : 'As it was chosen, text on it would be hard to read.'}
              {side === 'light' && (
                <Button
                  appearance="frameless"
                  onClick={() => changeTheme({ accent: used[index] as `#${string}` }, 'accent')}
                >
                  Make {used[index].toUpperCase()} my color
                </Button>
              )}
            </p>
          </li>
        );
      })}
    </ul>
  );
}

function Group({
  title,
  action,
  children,
}: {
  title: string;
  action?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section className="panel-group">
      <header>
        <h3>{title}</h3>
        {action}
      </header>
      {children}
    </section>
  );
}

export function ThemePanel({
  theme,
  ready,
  changed,
  onPoint,
}: {
  theme: ThemeSettings;
  ready: boolean;
  changed: boolean;
  /** The setting or result under the pointer, so the screen can show what it is about. */
  onPoint: (mark: string) => void;
}) {
  const { label, detail } = looks[theme.look];
  const tokens = useTokens(theme, ready);
  const { controls, text } = tokens.light;
  // A mark is there to find a thing, and in the way as soon as the thing is being changed.
  const busy = useRef('');
  function over(event: PointerEvent) {
    if (event.pointerType !== 'mouse') return;
    const mark = (event.target as Element).closest<HTMLElement>('[data-mark]')?.dataset.mark ?? '';
    if (busy.current && busy.current === mark) return;
    busy.current = '';
    onPoint(event.buttons ? '' : mark);
  }
  return (
    <div
      className="workshop-panel"
      role="group"
      aria-label="Theme settings"
      data-look={defaultTheme.look}
      data-density="default"
      onPointerOver={over}
      onPointerDown={(event) => {
        busy.current =
          (event.target as Element).closest<HTMLElement>('[data-mark]')?.dataset.mark ?? '';
        onPoint('');
      }}
      onPointerLeave={() => {
        busy.current = '';
        onPoint('');
      }}
    >
      <Group
        title={label}
        action={
          changed && (
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setTheme({ look: theme.look }, 'reset')}
            >
              <RotateCcw aria-hidden="true" /> Undo all changes
            </Button>
          )
        }
      >
        <p>{detail}</p>
        <LookPicker
          hideLegend
          value={theme.look}
          onChange={(look) => setTheme(wearLook(look), 'look')}
        />
      </Group>
      <Group title="Color">
        <div data-mark="accent" className="panel-color">
          <AccentPicker
            value={theme.accent}
            look={theme.look}
            onChange={(accent) => changeTheme({ accent }, 'accent')}
          />
          <AnyColor theme={theme} />
        </div>
        <Adjusted theme={theme} />
        <Contrast theme={theme} lowest={{ light: tokens.light.lowest, dark: tokens.dark.lowest }} />
        {theme.accent !== normalizeTheme({ look: theme.look }).accent && (
          <small>Charts keep the colors of the look, so their lines stay easy to tell apart.</small>
        )}
      </Group>
      <Group title="Shape">
        {(['radius', 'line'] as const).map((key) => (
          <div key={key} data-mark={key}>
            <DimensionSlider dimension={key} theme={theme} update={changeTheme} />
          </div>
        ))}
      </Group>
      <Group title="Space">
        <DensityPicker
          value={theme.density}
          onChange={(density) => changeTheme({ density }, 'density')}
        />
        <div data-mark="spacing">
          <DimensionSlider dimension="spacing" theme={theme} update={changeTheme} />
        </div>
        <div data-mark="height">
          <DimensionSlider dimension="height" theme={theme} update={changeTheme} />
          <small>
            Small {controls[0]}, default {controls[1]}, large {controls[2]} px
          </small>
        </div>
      </Group>
      <Group title="Text and motion">
        <div data-mark="type">
          <DimensionSlider dimension="type" theme={theme} update={changeTheme} />
          <small>
            Captions {text[0]}, text {text[1]}, titles {text[2]} px
          </small>
        </div>
        <div data-mark="motion">
          <DimensionSlider dimension="motion" theme={theme} update={changeTheme} />
          <small>
            {theme.motion === 0
              ? 'Off. Everything changes at once.'
              : theme.motion < 120
                ? 'Quick'
                : theme.motion > 240
                  ? 'Unhurried'
                  : 'Brisk'}
          </small>
        </div>
      </Group>
    </div>
  );
}
