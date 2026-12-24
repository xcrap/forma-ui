import { useEffect, useId, useState, type ReactNode } from 'react';
import { Check, Monitor, Moon, RotateCcw, Sun } from 'lucide-react';
import { Slider } from '@forma-ui/react';
import {
  accentColors,
  accents,
  appearances,
  defaultTheme,
  densities,
  dimensions,
  looks,
  normalizeTheme,
  readAppearance,
  saveAppearance,
  watchAppearance,
  type Accent,
  type AccentValue,
  type Density,
  type Dimension,
  type Look,
  type ThemeSettings,
} from '@forma-ui/core/theme';
import '../styles/theme-editor.css';

const systemDark = window.matchMedia('(prefers-color-scheme: dark)');

/** The saved choice, and the mode it comes to on this screen right now. */
export function useAppearance() {
  const [appearance, setAppearance] = useState(() => readAppearance());
  const [prefersDark, setPrefersDark] = useState(systemDark.matches);
  useEffect(() => watchAppearance(setAppearance), []);
  useEffect(() => {
    const follow = () => setPrefersDark(systemDark.matches);
    systemDark.addEventListener('change', follow);
    return () => systemDark.removeEventListener('change', follow);
  }, []);
  return { appearance, dark: appearance === 'system' ? prefersDark : appearance === 'dark' };
}

const appearanceLabels = {
  light: { label: 'Light', Glyph: Sun },
  dark: { label: 'Dark', Glyph: Moon },
  system: { label: 'System', Glyph: Monitor },
};

export function AppearancePicker() {
  const name = useId();
  const { appearance } = useAppearance();
  return (
    <fieldset className="appearance-picker">
      <legend>Appearance</legend>
      <div>
        {appearances.map((value) => {
          const { label, Glyph } = appearanceLabels[value];
          return (
            <label key={value}>
              <input
                type="radio"
                name={name}
                value={value}
                checked={appearance === value}
                onChange={() => saveAppearance(value)}
              />
              <Glyph aria-hidden="true" />
              {label}
            </label>
          );
        })}
      </div>
    </fieldset>
  );
}

/** Colors to start from, beside the ones that the library names. */
const starts = [
  { value: '#a3521a', label: 'Rust' },
  { value: '#8a6410', label: 'Ochre' },
] as const;

export type AccentChoice = { value: AccentValue; label: string };

const ownAccent = (look: Look) => normalizeTheme({ look }).accent;

/** The look's own accent comes first, and the plain library's, where that is another one, last. */
export function accentChoices(look: Look): AccentChoice[] {
  const own = ownAccent(look);
  const plain = ownAccent(defaultTheme.look);
  const choice = (value: AccentValue): AccentChoice => ({
    value,
    label: value in accents ? accents[value as Accent].label : looks[look].label + '\u2019s own',
  });
  const rest = (Object.keys(accents) as Accent[]).filter(
    (value) => value !== own && value !== plain,
  );
  return [
    choice(own),
    ...rest.map(choice),
    ...starts,
    ...(own === plain || !(plain in accents) ? [] : [choice(plain)]),
  ];
}
export const accentName = (value: AccentValue, look: Look) =>
  accentChoices(look).find((choice) => choice.value === value)?.label ?? value.toUpperCase();

export function AccentPicker({
  value,
  look = defaultTheme.look,
  choices = accentChoices(look),
  onChange,
  children,
}: {
  value: AccentValue;
  look?: Look;
  choices?: readonly AccentChoice[];
  onChange: (value: AccentValue) => void;
  /** Stands at the end of the row, such as a button for any other color. */
  children?: ReactNode;
}) {
  const name = useId();
  return (
    <fieldset className="accent-picker">
      <legend>
        Accent <span aria-hidden="true">{accentName(value, look)}</span>
      </legend>
      <div>
        {choices.map((choice) => {
          const { light, dark } = accentColors(choice.value, look);
          return (
            <label
              key={choice.value}
              title={choice.label}
              style={{
                backgroundColor: `light-dark(${light[0]}, ${dark[0]})`,
                color: `light-dark(${light[1]}, ${dark[1]})`,
              }}
            >
              <input
                type="radio"
                name={name}
                value={choice.value}
                aria-label={choice.label}
                checked={value === choice.value}
                onChange={() => onChange(choice.value)}
              />
              {choice.value === value && <Check aria-hidden="true" />}
            </label>
          );
        })}
        {children}
      </div>
    </fieldset>
  );
}

/** One measure of the theme. Beside a value that is not the look's own stands the way back to it. */
export function DimensionSlider({
  dimension,
  label = dimensions[dimension].label,
  theme,
  update,
}: {
  dimension: Dimension;
  label?: string;
  theme: ThemeSettings;
  update: (value: Partial<ThemeSettings>, what: string) => void;
}) {
  const { min, max, step, unit } = dimensions[dimension];
  const own = looks[theme.look][dimension];
  const changed = theme[dimension] !== own;
  const what = label.toLowerCase();
  return (
    <div className="measure">
      <Slider
        label={label}
        unit={' ' + unit}
        min={min}
        max={max}
        step={step}
        value={theme[dimension]}
        onChange={(event) => update({ [dimension]: event.currentTarget.valueAsNumber }, what)}
      />
      <button
        type="button"
        className="measure-reset"
        hidden={!changed}
        aria-label={`Reset ${what} to ${own} ${unit}`}
        title={`${looks[theme.look].label} has ${own} ${unit}`}
        onClick={(event) => {
          // The button is about to leave, so the slider beside it takes the focus.
          event.currentTarget.parentElement?.querySelector('input')?.focus();
          update({ [dimension]: own }, what);
        }}
      >
        <RotateCcw aria-hidden="true" />
      </button>
    </div>
  );
}

const densityLabels: Record<Density, string> = {
  compact: 'Compact',
  default: 'Default',
  comfortable: 'Comfortable',
};

export function DensityPicker({
  value,
  onChange,
}: {
  value: Density;
  onChange: (value: Density) => void;
}) {
  const name = useId();
  return (
    <fieldset className="appearance-picker density-picker">
      <legend>Density</legend>
      <div>
        {densities.map((density) => (
          <label key={density}>
            <input
              type="radio"
              name={name}
              value={density}
              checked={value === density}
              onChange={() => onChange(density)}
            />
            {densityLabels[density]}
          </label>
        ))}
      </div>
    </fieldset>
  );
}

export const quickDimensions = ['radius', 'spacing', 'height'] as const;

export function ThemeControls({
  theme,
  update,
}: {
  theme: ThemeSettings;
  update: (value: Partial<ThemeSettings>, what: string) => void;
}) {
  return (
    <div className="theme-controls">
      <AccentPicker
        value={theme.accent}
        look={theme.look}
        onChange={(accent) => update({ accent }, 'accent')}
      />
      {quickDimensions.map((key) => (
        <DimensionSlider key={key} dimension={key} theme={theme} update={update} />
      ))}
    </div>
  );
}
