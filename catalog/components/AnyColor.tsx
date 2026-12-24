import { useEffect, useRef } from 'react';
import { ColorPicker } from '@forma-ui/react';
import { accentColors, type ThemeSettings } from '@forma-ui/core/theme';
import { useAppearance } from './ThemeControls';
import { changeTheme } from './theme-store';

/** Our own color picker for an accent that has no name. */
export function AnyColor({ theme }: { theme: ThemeSettings }) {
  const root = useRef<HTMLDivElement>(null);
  const { dark } = useAppearance();
  const [shown] = accentColors(theme.accent, theme.look)[dark ? 'dark' : 'light'];
  const value = theme.accent.startsWith('#') ? theme.accent : shown;
  // The picker keeps its own state while a color is mixed, and hears of a change from outside here.
  useEffect(() => {
    const input = root.current?.querySelector<HTMLInputElement>('input[type="color"]');
    if (!input || input.value === value) return;
    input.value = value;
    input.dispatchEvent(new Event('change', { bubbles: true }));
  }, [value]);
  return (
    <div className="any-color" ref={root}>
      <ColorPicker
        label="Any color"
        fullWidth
        defaultValue={value}
        mixer="expanded"
        onInput={(event) =>
          changeTheme({ accent: event.currentTarget.value as `#${string}` }, 'accent')
        }
      />
    </div>
  );
}
