'use client';
import { useSyncExternalStore } from 'react';
import {
  isDark,
  readAppearance,
  saveAppearance,
  watchAppearance,
  watchDark,
  type Appearance,
} from '@forma-ui/core/theme';

export interface AppearanceState {
  /** The visitor's choice, and until there is one what the page starts with. */
  appearance: Appearance;
  /** Whether the page is dark now. In the mode `system` that is up to the device. */
  dark: boolean;
  /** Saves the choice. `syncTheme()` shows it, on every open page. */
  setAppearance: (value: Appearance) => void;
}

const setAppearance = (value: Appearance) => saveAppearance(value);

/** The mode of the page. A server does not know it and says light, until the browser has started. */
export function useAppearance(): AppearanceState {
  const appearance = useSyncExternalStore<Appearance>(
    watchAppearance,
    () => readAppearance(),
    () => 'light',
  );
  const dark = useSyncExternalStore(
    watchDark,
    () => isDark(),
    () => false,
  );
  return { appearance, dark, setAppearance };
}
