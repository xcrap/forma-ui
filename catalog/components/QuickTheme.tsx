import { useEffect, useState } from 'react';
import { readTheme, saveTheme, watchTheme } from '@forma-ui/core/theme';
import { AccentPicker, DimensionSlider } from './ThemeControls';

/** Accent and radius on one line. Whatever is on the page follows. */
export function QuickTheme() {
  const [theme, setTheme] = useState(readTheme);
  useEffect(() => watchTheme(setTheme), []);
  return (
    <div className="theme-strip" role="group" aria-label="Try a theme">
      <AccentPicker value={theme.accent} onChange={(accent) => saveTheme({ ...theme, accent })} />
      <DimensionSlider
        dimension="radius"
        label="Radius"
        theme={theme}
        update={(patch) => saveTheme({ ...theme, ...patch })}
      />
    </div>
  );
}
