import { useId } from 'react';
import { Check } from 'lucide-react';
import {
  accents,
  dimensions,
  type Accent,
  type Dimension,
  type ThemeSettings,
} from '@forma-ui/core/theme';

export function AccentPicker({
  value,
  onChange,
  compact = false,
}: {
  value: Accent;
  onChange: (value: Accent) => void;
  compact?: boolean;
}) {
  const name = useId();
  return (
    <fieldset className={compact ? undefined : 'theme-accents'}>
      <legend>{compact ? 'Accent' : 'Accent color'}</legend>
      <div className={compact ? 'quick-swatches' : 'theme-color-options'}>
        {(Object.keys(accents) as Accent[]).map((key) => {
          const palette = accents[key];
          return (
            <label key={key} title={compact ? palette.label : undefined}>
              <input
                type="radio"
                name={name}
                value={key}
                aria-label={compact ? palette.label : undefined}
                checked={value === key}
                onChange={() => onChange(key)}
              />
              <span
                className="theme-swatch"
                aria-hidden="true"
                style={{
                  backgroundColor: `light-dark(${palette.light[0]}, ${palette.dark[0]})`,
                  color: `light-dark(${palette.light[1]}, ${palette.dark[1]})`,
                }}
              >
                {key === value && <Check />}
              </span>
              {!compact && <span>{palette.label}</span>}
            </label>
          );
        })}
      </div>
    </fieldset>
  );
}

export function ThemeControls({
  theme,
  update,
}: {
  theme: ThemeSettings;
  update: (value: Partial<ThemeSettings>) => void;
}) {
  const id = useId();
  return (
    <>
      <AccentPicker value={theme.accent} onChange={(accent) => update({ accent })} />
      <div className="theme-dimensions">
        {(Object.keys(dimensions) as Dimension[]).map((key) => {
          const inputId = id + '-' + key;
          const { label, min, max } = dimensions[key];
          return (
            <div className="theme-range" key={key}>
              <label htmlFor={inputId}>{label}</label>
              <span aria-hidden="true">{theme[key]} px</span>
              <input
                type="range"
                id={inputId}
                min={min}
                max={max}
                step="1"
                value={theme[key]}
                aria-valuetext={theme[key] + ' pixels'}
                onChange={(event) => update({ [key]: event.currentTarget.valueAsNumber })}
              />
            </div>
          );
        })}
      </div>
    </>
  );
}
