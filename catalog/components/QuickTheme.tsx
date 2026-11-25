import { useEffect, useId, useState } from 'react';
import { SlidersHorizontal } from 'lucide-react';
import { dimensions, readTheme, saveTheme, watchTheme } from '@forma-ui/core/theme';
import { AccentPicker } from './ThemeControls';

export function QuickTheme() {
  const [theme, setTheme] = useState(readTheme);
  const id = useId();
  useEffect(() => watchTheme(setTheme), []);
  return (
    <div className="quick-theme">
      <div className="quick-header">
        <SlidersHorizontal aria-hidden="true" />
        <strong>Appearance</strong>
      </div>
      <AccentPicker
        compact
        value={theme.accent}
        onChange={(accent) => saveTheme({ ...theme, accent })}
      />
      <label className="quick-radius" htmlFor={id}>
        Radius <output>{theme.radius}px</output>
      </label>
      <input
        id={id}
        type="range"
        min={dimensions.radius.min}
        max={dimensions.radius.max}
        value={theme.radius}
        onChange={(event) => saveTheme({ ...theme, radius: event.currentTarget.valueAsNumber })}
      />
    </div>
  );
}
