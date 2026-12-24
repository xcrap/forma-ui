import { useId, useState, type CSSProperties } from 'react';
import { ArrowRight, Check, Plus } from 'lucide-react';
import { Button } from '@forma-ui/react';
import type { ThemeSettings } from '@forma-ui/core/theme';
import { AnyColor } from './AnyColor';
import { LookPicker } from './LookPicker';
import {
  accentChoices,
  AccentPicker,
  AppearancePicker,
  DensityPicker,
  DimensionSlider,
  quickDimensions,
} from './ThemeControls';
import { changeTheme, setTheme, wearLook } from './theme-store';

/** What the quick panel offers. The rest is in the workshop, one press away. */
export function ThemeQuick({ theme, onLeave }: { theme: ThemeSettings; onLeave: () => void }) {
  const mixer = useId();
  const [mixing, setMixing] = useState(false);
  // A color that has no name is shown by the button that mixes one.
  const own = !accentChoices(theme.look).some(({ value }) => value === theme.accent);
  return (
    <>
      <LookPicker value={theme.look} onChange={(look) => setTheme(wearLook(look), 'look')}>
        <a className="look-more" href="/themes/" onClick={onLeave}>
          All settings
          <ArrowRight aria-hidden="true" />
        </a>
      </LookPicker>
      <AppearancePicker />
      <DensityPicker
        value={theme.density}
        onChange={(density) => changeTheme({ density }, 'density')}
      />
      <div className="theme-accent">
        <AccentPicker
          value={theme.accent}
          look={theme.look}
          onChange={(accent) => changeTheme({ accent }, 'accent')}
        >
          <Button
            appearance="soft"
            size="sm"
            iconOnly
            className="accent-any"
            aria-label="Any color"
            aria-expanded={mixing}
            aria-controls={mixer}
            data-own={own || undefined}
            style={own ? ({ '--fui-button-bg': theme.accent } as CSSProperties) : undefined}
            onClick={() => setMixing(!mixing)}
          >
            {own ? <Check aria-hidden="true" /> : <Plus aria-hidden="true" />}
          </Button>
        </AccentPicker>
        <div id={mixer} hidden={!mixing}>
          {mixing && <AnyColor theme={theme} />}
        </div>
      </div>
      <div className="theme-controls">
        {quickDimensions.map((key) => (
          <DimensionSlider key={key} dimension={key} theme={theme} update={changeTheme} />
        ))}
      </div>
    </>
  );
}
