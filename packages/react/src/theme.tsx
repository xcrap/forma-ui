import type { ComponentPropsWithRef } from 'react';
import type { Appearance, Density, Look } from 'formafui/theme';

export type { Appearance, Density, Look };

export interface ThemeProps extends ComponentPropsWithRef<'div'> {
  /** Load `formafui/styles/themes/<look>.css` for every look but graphite. */
  look?: Look | (string & {}) | undefined;
  /** `invert` is the opposite of what is around the section. */
  appearance?: Appearance | 'invert' | undefined;
  density?: Density | undefined;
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
      data-fui={look || appearance ? 'theme' : undefined}
      {...props}
      data-look={look}
      data-theme={appearance}
      data-density={density}
    />
  );
}
