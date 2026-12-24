import type { ComponentPropsWithRef } from 'react';
import type { Appearance, Density, Look } from '@forma-ui/core/theme';

export type { Appearance, Density, Look };

declare module 'react' {
  interface CSSProperties {
    // Our variables in a style prop: style={{ '--fui-button-radius': '1rem' }}
    [variable: `--fui-${string}`]: string | number | undefined;
  }
}

export interface ThemeProps extends ComponentPropsWithRef<'div'> {
  /** Load `@forma-ui/core/styles/themes/<look>.css` for every look but graphite. */
  look?: Look | (string & {});
  /** `invert` is the opposite of what is around the section. */
  appearance?: Appearance | 'invert';
  density?: Density;
}

/**
 * A section with a look, a mode or a density of its own. What is left out comes from the page, and
 * menus and dialogs opened inside it keep it. With a look or an appearance it paints its own
 * background and text color; `style={{ background: 'none' }}` leaves the page's.
 */
export function Theme({ look, appearance, density, ...props }: ThemeProps) {
  return (
    <div
      // Paints the background, so not for a density alone, which may stand inside a card.
      data-ui={look || appearance ? 'theme' : undefined}
      {...props}
      data-look={look}
      data-theme={appearance}
      data-density={density}
    />
  );
}
