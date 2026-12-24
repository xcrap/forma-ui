import { useEffect, useState, type ReactNode } from 'react';
import { Check, RotateCcw } from 'lucide-react';
import { Button, Cluster, FormField, Segmented, Slider } from '@forma-ui/react';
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
  type Appearance,
  type Density,
  type Dimension,
  type Look,
  type ThemeSettings,
} from '@forma-ui/core/theme';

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

const appearanceLabels = { light: 'Light', dark: 'Dark', system: 'System' };

export function AppearancePicker() {
  const { appearance } = useAppearance();
  return (
    <FormField className="theme-choice" label="Appearance">
      <Segmented
        size="sm"
        fullWidth
        options={appearances.map((value) => ({ value, label: appearanceLabels[value] }))}
        value={appearance}
        onValueChange={(value) => saveAppearance(value as Appearance)}
      />
    </FormField>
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
  return (
    <div className="accent-picker">
      <p aria-hidden="true">
        Accent <span>{accentName(value, look)}</span>
      </p>
      <Cluster tips>
        <Segmented
          className="swatches"
          legend="Accent"
          hideLegend
          size="sm"
          appearance="ghost"
          iconOnly
          options={choices.map((choice) => {
            const { light, dark } = accentColors(choice.value, look);
            return {
              value: choice.value,
              label: choice.label,
              icon: (
                <i
                  style={{
                    backgroundColor: `light-dark(${light[0]}, ${dark[0]})`,
                    color: `light-dark(${light[1]}, ${dark[1]})`,
                  }}
                >
                  {choice.value === value && <Check aria-hidden="true" />}
                </i>
              ),
            };
          })}
          value={value}
          onValueChange={(next) => onChange(next as AccentValue)}
        />
        {children}
      </Cluster>
    </div>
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
      <Cluster tips className="measure-reset" hidden={!changed}>
        <Button
          variant="ghost"
          size="sm"
          iconOnly
          aria-label={`Reset ${what} to ${own} ${unit}`}
          onClick={(event) => {
            // The button is about to leave, so the slider beside it takes the focus.
            event.currentTarget.closest('.measure')?.querySelector('input')?.focus();
            update({ [dimension]: own }, what);
          }}
        >
          <RotateCcw aria-hidden="true" />
        </Button>
      </Cluster>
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
  return (
    <FormField className="theme-choice" label="Density">
      <Segmented
        size="sm"
        fullWidth
        options={densities.map((density) => ({ value: density, label: densityLabels[density] }))}
        value={value}
        onValueChange={(density) => onChange(density as Density)}
      />
    </FormField>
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
