import { useEffect, useId, useState } from 'react';
import { Check, Monitor, Moon, Sun } from 'lucide-react';
import { Slider } from '@forma-ui/react';
import {
  accents,
  appearances,
  dimensions,
  readAppearance,
  saveAppearance,
  watchAppearance,
  type Accent,
  type Dimension,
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

export function AccentPicker({
  value,
  onChange,
}: {
  value: Accent;
  onChange: (value: Accent) => void;
}) {
  const name = useId();
  return (
    <fieldset className="accent-picker">
      <legend>
        Accent <span aria-hidden="true">{accents[value].label}</span>
      </legend>
      <div>
        {(Object.keys(accents) as Accent[]).map((key) => {
          const { label, light, dark } = accents[key];
          return (
            <label
              key={key}
              title={label}
              style={{
                backgroundColor: `light-dark(${light[0]}, ${dark[0]})`,
                color: `light-dark(${light[1]}, ${dark[1]})`,
              }}
            >
              <input
                type="radio"
                name={name}
                value={key}
                aria-label={label}
                checked={value === key}
                onChange={() => onChange(key)}
              />
              {key === value && <Check aria-hidden="true" />}
            </label>
          );
        })}
      </div>
    </fieldset>
  );
}

export function DimensionSlider({
  dimension,
  label = dimensions[dimension].label,
  theme,
  update,
}: {
  dimension: Dimension;
  label?: string;
  theme: ThemeSettings;
  update: (value: Partial<ThemeSettings>) => void;
}) {
  return (
    <Slider
      label={label}
      unit=" px"
      min={dimensions[dimension].min}
      max={dimensions[dimension].max}
      value={theme[dimension]}
      onChange={(event) => update({ [dimension]: event.currentTarget.valueAsNumber })}
    />
  );
}

export function ThemeControls({
  theme,
  update,
}: {
  theme: ThemeSettings;
  update: (value: Partial<ThemeSettings>) => void;
}) {
  return (
    <div className="theme-controls">
      <AccentPicker value={theme.accent} onChange={(accent) => update({ accent })} />
      {(Object.keys(dimensions) as Dimension[]).map((key) => (
        <DimensionSlider key={key} dimension={key} theme={theme} update={update} />
      ))}
    </div>
  );
}
